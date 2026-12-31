"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";

export type ResumoEstrelasBiblia = {
  numero_ciclo: number;
  tipo_estrela: string;
  cor: string;
  total_estrelas: number;
};

type ResultadoPerfil = {
  perfilId: string;
  resumo: ResumoEstrelasBiblia;
};

/* =========================================================
   Fonte oficial: consulta compacta, sem trazer as leituras.
   Não usa o ano nem calcula estrelas a partir da graduação.
========================================================= */

export async function buscarResumoEstrelasBiblia(
  perfilId: string
): Promise<ResumoEstrelasBiblia> {
  const { data, error } = await supabase.rpc("fn_next_resumo_estrelas_biblia", {
    p_usuario_id: perfilId,
  });
  if (error) throw error;

  const resumo = Array.isArray(data) ? data[0] : data;

  if (
    !resumo ||
    !Number.isSafeInteger(resumo.numero_ciclo) ||
    resumo.numero_ciclo < 1 ||
    typeof resumo.tipo_estrela !== "string" ||
    !resumo.tipo_estrela.trim() ||
    typeof resumo.cor !== "string" ||
    !/^#[0-9a-f]{6}$/i.test(resumo.cor) ||
    !Number.isSafeInteger(resumo.total_estrelas) ||
    resumo.total_estrelas < 0 ||
    resumo.total_estrelas > 66
  ) {
    throw new Error("Resumo de estrelas bíblicas inválido.");
  }

  return resumo as ResumoEstrelasBiblia;
}

/* =========================================================
   Uma consulta compartilhada pelos layouts mobile e desktop.
   Recarrega ao entrar/voltar à home e ao recuperar o foco.
   Não faz polling e nunca reaproveita estrelas de outro perfil.
========================================================= */

export function useEstrelasBiblia(perfilId: string | null | undefined) {
  const [resultado, setResultado] = useState<ResultadoPerfil | null>(null);

  useEffect(() => {
    if (!perfilId) {
      setResultado(null);
      return;
    }

    const id = perfilId;
    let vigente = true;
    let versao = 0;
    let timer: number | undefined;

    async function atualizar() {
      const chamada = ++versao;
      try {
        const resumo = await buscarResumoEstrelasBiblia(id);
        if (vigente && chamada === versao) {
          setResultado({ perfilId: id, resumo });
        }
      } catch (erro) {
        if (vigente && chamada === versao) {
          // Falha não é zero estrelas. Mantém a graduação operando normalmente.
          setResultado(null);
          if (process.env.NODE_ENV === "development") {
            console.error("Erro ao carregar estrelas da Bíblia:", erro);
          }
        }
      }
    }

    function agendarAtualizacao() {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void atualizar(), 150);
    }

    function aoMostrarPagina() {
      if (document.visibilityState === "visible") {
        agendarAtualizacao();
      }
    }

    setResultado(null);
    void atualizar();

    window.addEventListener("focus", agendarAtualizacao);
    window.addEventListener("pageshow", agendarAtualizacao);
    window.addEventListener("bravoo:joia-conquistada", agendarAtualizacao);
    document.addEventListener("visibilitychange", aoMostrarPagina);

    return () => {
      vigente = false;
      window.clearTimeout(timer);
      window.removeEventListener("focus", agendarAtualizacao);
      window.removeEventListener("pageshow", agendarAtualizacao);
      window.removeEventListener("bravoo:joia-conquistada", agendarAtualizacao);
      document.removeEventListener("visibilitychange", aoMostrarPagina);
    };
  }, [perfilId]);

  return resultado?.perfilId === perfilId ? resultado?.resumo ?? null : null;
}


/* =========================================================
   Detalhamento sob demanda, somente ao abrir o modal.
   O resumo e a lista vêm da mesma consulta do banco.
========================================================= */

export type LivroEstrelaBiblia = {
  livro_id: string;
  nome: string;
  numero_ordem: number;
  testamento: "antigo" | "novo";
  conquistada: boolean;
};

export type DetalheEstrelasBiblia = ResumoEstrelasBiblia & {
  livros: LivroEstrelaBiblia[];
};

function registroObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor);
}

export function validarDetalheEstrelasBiblia(
  valor: unknown
): DetalheEstrelasBiblia {
  if (
    !registroObjeto(valor) ||
    typeof valor.numero_ciclo !== "number" ||
    !Number.isSafeInteger(valor.numero_ciclo) ||
    valor.numero_ciclo < 1 ||
    typeof valor.tipo_estrela !== "string" ||
    !valor.tipo_estrela.trim() ||
    typeof valor.cor !== "string" ||
    !/^#[0-9a-f]{6}$/i.test(valor.cor) ||
    typeof valor.total_estrelas !== "number" ||
    !Number.isSafeInteger(valor.total_estrelas) ||
    valor.total_estrelas < 0 ||
    valor.total_estrelas > 66 ||
    !Array.isArray(valor.livros) ||
    valor.livros.length !== 66
  ) {
    throw new Error("Detalhamento de estrelas bíblicas inválido.");
  }

  const livros: LivroEstrelaBiblia[] = valor.livros.map((item: unknown) => {
    if (
      !registroObjeto(item) ||
      typeof item.livro_id !== "string" ||
      !item.livro_id ||
      typeof item.nome !== "string" ||
      !item.nome.trim() ||
      typeof item.numero_ordem !== "number" ||
      !Number.isSafeInteger(item.numero_ordem) ||
      (item.testamento !== "antigo" && item.testamento !== "novo") ||
      typeof item.conquistada !== "boolean"
    ) {
      throw new Error("Catálogo de livros bíblicos inválido.");
    }
    return {
      livro_id: item.livro_id,
      nome: item.nome,
      numero_ordem: item.numero_ordem,
      testamento: item.testamento,
      conquistada: item.conquistada,
    };
  });

  if (
    new Set(livros.map((livro) => livro.livro_id)).size !== 66 ||
    new Set(livros.map((livro) => livro.numero_ordem)).size !== 66 ||
    livros.filter((livro) => livro.testamento === "antigo").length !== 39 ||
    livros.filter((livro) => livro.testamento === "novo").length !== 27 ||
    livros.filter((livro) => livro.conquistada).length !== valor.total_estrelas
  ) {
    throw new Error("Conquistas bíblicas inconsistentes.");
  }

  return {
    numero_ciclo: valor.numero_ciclo,
    tipo_estrela: valor.tipo_estrela,
    cor: valor.cor,
    total_estrelas: valor.total_estrelas,
    livros: livros.sort((a, b) => a.numero_ordem - b.numero_ordem),
  };
}

export async function buscarDetalheEstrelasBiblia(
  perfilId: string
): Promise<DetalheEstrelasBiblia> {
  const { data, error } = await supabase.rpc(
    "fn_next_detalhe_estrelas_biblia",
    { p_usuario_id: perfilId }
  );
  if (error) throw error;
  return validarDetalheEstrelasBiblia(data);
}
