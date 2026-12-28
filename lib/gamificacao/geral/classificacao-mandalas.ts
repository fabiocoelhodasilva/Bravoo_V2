import { supabase } from "@/lib/supabase/client";

/* =========================================================
   Tipos da classificação anual de mandalas
========================================================= */

export type CategoriaMandala = {
  id: string;
  ano_referencia: number;
  nome: string;
  ordem: number;
  mandalas_minimas: number;
  mandalas_maximas: number | null;
};

export type ClassificacaoAnual = {
  ano_referencia: number;
  total_mandalas: number;
  categoria_id: string;
  categoria_nome: string;
  categoria_ordem: number;
  mandalas_minimas: number;
  mandalas_maximas: number | null;
};

export type DadosClassificacaoMandalas = {
  classificacao: ClassificacaoAnual;
  categorias: CategoriaMandala[];
};

export function obterAnoTemporadaMandalas() {
  return Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Sao_Paulo",
      year: "numeric",
    }).format(new Date())
  );
}

/* =========================================================
   Consulta a classificação oficial e o catálogo da temporada.
   A quantidade e a categoria são calculadas no Supabase.
========================================================= */

export async function buscarClassificacaoMandalas(
  usuarioId: string
): Promise<DadosClassificacaoMandalas> {
  const { data: retorno, error: erroClassificacao } = await supabase.rpc(
    "fn_next_classificacao_mandalas",
    { p_usuario_id: usuarioId }
  );

  if (erroClassificacao) throw erroClassificacao;

  const classificacao = (
    Array.isArray(retorno) ? retorno[0] : retorno
  ) as ClassificacaoAnual | null;

  if (
    !classificacao ||
    !Number.isInteger(classificacao.ano_referencia) ||
    !Number.isInteger(classificacao.categoria_ordem) ||
    !Number.isInteger(classificacao.total_mandalas) ||
    classificacao.total_mandalas < 0
  ) {
    throw new Error("Classificação anual não encontrada.");
  }

  // Usa o ano retornado pela RPC, inclusive se a consulta ocorrer na virada.
  const { data, error } = await supabase
    .from("next_categorias_mandalas")
    .select(
      "id, ano_referencia, nome, ordem, mandalas_minimas, mandalas_maximas"
    )
    .eq("ano_referencia", classificacao.ano_referencia)
    .order("ordem", { ascending: true });

  if (error) throw error;

  const categorias = (data ?? []) as CategoriaMandala[];

  if (
    !categorias.length ||
    !categorias.some(
      (categoria) =>
        categoria.id === classificacao.categoria_id &&
        categoria.ordem === classificacao.categoria_ordem
    )
  ) {
    throw new Error("Categorias da temporada inconsistentes.");
  }

  return { classificacao, categorias };
}
