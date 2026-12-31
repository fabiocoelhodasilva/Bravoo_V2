"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { REGIOES_CONFIG, type RegiaoConfig } from "@/lib/geografia/regioes-config";

/* =========================================================
   Tipos e configuração
========================================================= */

const MATERIA_GEOGRAFIA_ID = "d366c6de-2345-4bb2-ac1f-a88747a2248d";

export type LinhaHistoricoGeografia = {
  atividade_id: string;
  detalhe_id: string | null;
  total: number | string;
};

export type TotaisHistoricoGeografia = {
  americaDoSul: number;
  americaCentral: number;
  americaDoNorte: number;
  europa: number;
  brasil: number;
  porExercicio: Record<string, number>;
};

/* =========================================================
   Agrupamento de todo o histórico
========================================================= */

function lerTotal(valor: number | string) {
  const total = Number(valor);
  if (!Number.isSafeInteger(total) || total < 0) {
    throw new Error("Contagem de sessões inválida.");
  }
  return total;
}

function obterUltimaFaseEuropa(): RegiaoConfig {
  const fases = Object.values(REGIOES_CONFIG)
    .filter((config) => config.modoGlobo === "europa" && /^europa-fase-\d+$/.test(config.slug))
    .sort((a, b) => Number(b.slug.split("-").pop()) - Number(a.slug.split("-").pop()));

  if (fases.length === 0) {
    throw new Error("Nenhuma fase da Europa encontrada.");
  }

  return fases[0];
}

export function calcularTotaisGeografia(
  linhas: LinhaHistoricoGeografia[],
): TotaisHistoricoGeografia {
  const porAtividade = new Map<string, number>();
  const porDetalhe = new Map<string, number>();

  for (const linha of linhas) {
    const total = lerTotal(linha.total);
    porAtividade.set(
      linha.atividade_id,
      (porAtividade.get(linha.atividade_id) ?? 0) + total,
    );

    if (linha.detalhe_id) {
      const chave = `${linha.atividade_id}:${linha.detalhe_id}`;
      porDetalhe.set(chave, (porDetalhe.get(chave) ?? 0) + total);
    }
  }

  const contarExercicio = (config: RegiaoConfig) =>
    config.modoGlobo === "europa"
      // Todas as fases da Europa têm o mesmo atividade_id.
      // O detalhe_id diferencia cada uma, sem contar fases anteriores.
      ? porDetalhe.get(`${config.atividadeId}:${config.detalheId}`) ?? 0
      : porAtividade.get(config.atividadeId) ?? 0;

  const porExercicio: Record<string, number> = {};

  for (const config of Object.values(REGIOES_CONFIG)) {
    porExercicio[config.slug] = contarExercicio(config);
  }

  // Usa a última fase existente na configuração, atualmente a fase 6.
  const ultimaFaseEuropa = obterUltimaFaseEuropa();

  // Evita contar duas vezes caso uma atividade brasileira apareça
  // em mais de uma configuração no futuro.
  const atividadesBrasil = new Set(
    Object.values(REGIOES_CONFIG)
      .filter((config) => config.modoGlobo.startsWith("brasil-"))
      .map((config) => config.atividadeId),
  );

  const brasil = Array.from(atividadesBrasil).reduce(
    (soma, atividadeId) => soma + (porAtividade.get(atividadeId) ?? 0),
    0,
  );

  return {
    americaDoSul: porExercicio["america-do-sul"] ?? 0,
    americaCentral: porExercicio["america-central"] ?? 0,
    americaDoNorte: porExercicio["america-do-norte"] ?? 0,
    europa: contarExercicio(ultimaFaseEuropa),
    brasil,
    porExercicio,
  };
}

/* =========================================================
   Consulta consolidada — uma RPC para todos os cards
========================================================= */

export async function buscarHistoricoGeografia(
  perfilId: string,
): Promise<TotaisHistoricoGeografia> {
  const { data, error } = await supabase.rpc(
    "next_fn_sessoes_totais_por_atividade",
    {
      p_usuario_id: perfilId,
      p_materia_id: MATERIA_GEOGRAFIA_ID,
    },
  );

  if (error) throw error;
  if (!Array.isArray(data)) {
    throw new Error("Resposta inválida ao consultar o histórico de Geografia.");
  }

  return calcularTotaisGeografia(data as LinhaHistoricoGeografia[]);
}

/* =========================================================
   Hook por perfil ativo
   Sem exibir dados de outro perfil durante uma troca.
========================================================= */

export function useHistoricoGeografia(perfilId: string | null | undefined) {
  const [resultado, setResultado] = useState<{
    perfilId: string;
    totais: TotaisHistoricoGeografia | null;
  } | null>(null);

  useEffect(() => {
    if (!perfilId) return;
    const id = perfilId;
    let ativo = true;
    let ultimaConsulta = 0;

    async function carregar() {
      const consulta = ++ultimaConsulta;

      try {
        const totais = await buscarHistoricoGeografia(id);
        if (ativo && consulta === ultimaConsulta) {
          setResultado({ perfilId: id, totais });
        }
      } catch (error) {
        if (ativo && consulta === ultimaConsulta) {
          console.error("Erro ao consultar o histórico de Geografia:", error);
          // Falha na consulta não significa que o usuário fez zero exercícios.
          setResultado({ perfilId: id, totais: null });
        }
      }
    }

    function aoRestaurarPagina(event: PageTransitionEvent) {
      if (event.persisted) void carregar();
    }

    void carregar();
    window.addEventListener("pageshow", aoRestaurarPagina);

    return () => {
      ativo = false;
      window.removeEventListener("pageshow", aoRestaurarPagina);
    };
  }, [perfilId]);

  return resultado && resultado.perfilId === perfilId ? resultado.totais : null;
}
