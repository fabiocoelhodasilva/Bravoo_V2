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

/* =========================================================
   Distribuição coletiva da temporada.
   Consultada apenas quando a janela de classificações é aberta.
   O Supabase retorna somente categorias e totais agregados.
========================================================= */

export type DistribuicaoClassificacaoMandalas = ReadonlyMap<string, number>;

export async function buscarDistribuicaoClassificacaoMandalas(
  anoReferencia: number
): Promise<DistribuicaoClassificacaoMandalas> {
  if (!Number.isInteger(anoReferencia) || anoReferencia < 2026 || anoReferencia > 9998) {
    throw new Error("Ano da temporada inválido.");
  }

  const { data, error } = await supabase.rpc(
    "fn_next_distribuicao_classificacao_mandalas",
    { p_ano_referencia: anoReferencia }
  );

  if (error) throw error;

  if (!Array.isArray(data) || data.length === 0) {
    throw new Error("Distribuição da temporada não encontrada.");
  }

  // O PostgreSQL utiliza bigint para COUNT. Aceita também o retorno
  // como texto numérico, sem confundir ausência de dados com zero.
  const distribuicao = new Map<string, number>();

  for (const registro of data) {
    if (!registro || typeof registro !== "object") {
      throw new Error("Registro de distribuição inválido.");
    }

    const { categoria_id, quantidade_usuarios } = registro;

    const quantidade =
      typeof quantidade_usuarios === "number"
        ? quantidade_usuarios
        : typeof quantidade_usuarios === "string" &&
            /^\d+$/.test(quantidade_usuarios)
          ? Number(quantidade_usuarios)
          : NaN;

    if (
      typeof categoria_id !== "string" ||
      !categoria_id ||
      distribuicao.has(categoria_id) ||
      !Number.isSafeInteger(quantidade) ||
      quantidade < 0
    ) {
      throw new Error("Distribuição de usuários inconsistente.");
    }

    distribuicao.set(categoria_id, quantidade);
  }

  return distribuicao;
}
