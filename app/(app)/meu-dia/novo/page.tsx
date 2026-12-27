"use client";

import { encerrarSessao } from "@/lib/perfis/perfil-client";
import { buscarPerfilAtivo } from "@/lib/perfis/perfil-client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  NovaTarefaForm,
  type NovaTarefaFormValues,
  type SugestaoTarefa,
} from "@/components/meu-dia/NovaTarefaForm";
import HeaderInterno from "@/components/ui/HeaderInterno";
import { supabase } from "@/lib/supabase/client";

function obterDataHojeLocal(): string {
  const hoje = new Date();
  const ano = hoje.getFullYear();
  const mes = String(hoje.getMonth() + 1).padStart(2, "0");
  const dia = String(hoje.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

/* =========================================================
   Validação da data escolhida
========================================================= */
function dataInicioValida(data: string, hoje: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || data < hoje) return false;

  const dataUtc = new Date(`${data}T00:00:00Z`);
  return (
    !Number.isNaN(dataUtc.getTime()) &&
    dataUtc.toISOString().slice(0, 10) === data
  );
}

export default function NovaTarefaPage() {
  const router = useRouter();
  const [dataHoje, setDataHoje] = useState("");
  const [sugestoes, setSugestoes] = useState<SugestaoTarefa[]>([]);
  const [carregandoSugestoes, setCarregandoSugestoes] = useState(true);
  const [erroSugestoes, setErroSugestoes] = useState(false);

  // Usa o dia local do navegador, não o horário do servidor Next.js.
  useEffect(() => {
    setDataHoje(obterDataHojeLocal());
  }, []);

  /* =========================================================
     Catálogo de sugestões (não interfere nas tarefas livres)
  ========================================================= */
  useEffect(() => {
    let ativo = true;

    async function carregarSugestoes() {
      try {
        const { data, error } = await supabase
          .from("next_meu_dia_tarefas_sugestoes")
          .select("id, codigo, titulo")
          .eq("ativa", true)
          .order("ordem_exibicao", { ascending: true })
          .order("titulo", { ascending: true });

        if (error) throw error;
        if (ativo) setSugestoes((data ?? []) as SugestaoTarefa[]);
      } catch (error) {
        console.error("Erro ao carregar sugestões de tarefas:", error);
        if (ativo) setErroSugestoes(true);
      } finally {
        if (ativo) setCarregandoSugestoes(false);
      }
    }

    void carregarSugestoes();
    return () => {
      ativo = false;
    };
  }, []);

  async function handleLogout() {
    try {
      const { error } = await encerrarSessao();

      if (error) {
        console.error("Erro ao fazer logout:", error);
        return;
      }

      router.replace("/login");
    } catch (error) {
      console.error("Erro inesperado ao fazer logout:", error);
    }
  }

  async function handleSubmit(values: NovaTarefaFormValues) {
    try {
      const tituloLimpo = values.titulo.trim();
      const descricaoLimpa = values.descricao.trim();

      if (!tituloLimpo) {
        console.error("Título da tarefa vazio.");
        return;
      }

      const {
        data: { perfil },
        error: erroAuth,
      } = await buscarPerfilAtivo();

      if (erroAuth || !perfil) {
        console.error("Usuário não autenticado:", erroAuth);
        router.replace("/login");
        return;
      }

      // A data vem do formulário; hoje é apenas o valor inicial.
      const dataInicio = values.dataInicio;
      if (!dataInicioValida(dataInicio, obterDataHojeLocal())) {
        throw new Error("Escolha a data de hoje ou uma data futura.");
      }

      // A sugestão só é vinculada quando selecionada explicitamente.
      if (
        values.sugestaoId !== null &&
        !sugestoes.some((sugestao) => sugestao.id === values.sugestaoId)
      ) {
        throw new Error("Sugestão de tarefa inválida.");
      }

      const payload = {
        usuario_id: perfil.id,
        titulo: tituloLimpo,
        sugestao_id: values.sugestaoId,
        descricao: descricaoLimpa || null,
        recorrente: values.recorrente,
        frequencia: values.recorrente ? values.frequencia : null,
        dias_semana:
          values.recorrente && values.frequencia === "semanal"
            ? values.diasSemana
            : null,
        data_inicio: dataInicio,
        data_fim: values.recorrente ? null : dataInicio,
      };

      const { error } = await supabase
        .from("next_meu_dia_tarefas")
        .insert(payload);

      if (error) {
        console.error("Erro ao criar tarefa:", error);
        throw error;
      }

      router.push("/meu-dia");
    } catch (error) {
      console.error("Erro inesperado ao salvar nova tarefa:", error);
      throw error;
    }
  }

  function handleCancel() {
    router.back();
  }

  return (
    <main className="min-h-screen bg-black text-white flex flex-col">
      <HeaderInterno onLogout={handleLogout} />

      <div className="flex-1 w-full max-w-[1100px] mx-auto px-4 pt-[60px] pb-[90px]">
        <div className="mb-3">
          <h2 className="text-[1.2rem] sm:text-[1.5rem] font-semibold tracking-[-0.2px] text-[#f8f8f8]">
            Nova tarefa
          </h2>
        </div>

        {dataHoje && (
          <NovaTarefaForm
            dataHoje={dataHoje}
            sugestoes={sugestoes}
            carregandoSugestoes={carregandoSugestoes}
            erroSugestoes={erroSugestoes}
            onSubmit={handleSubmit}
            onCancel={handleCancel}
          />
        )}
      </div>
    </main>
  );
}
