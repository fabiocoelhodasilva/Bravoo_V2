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
  usuarioId: string,
  anoReferencia?: number
): Promise<DadosClassificacaoMandalas> {
  if (anoReferencia !== undefined &&
      (!Number.isInteger(anoReferencia) || anoReferencia < 2026 || anoReferencia > 9998)) {
    throw new Error("Ano da temporada inválido.");
  }

  const parametros = anoReferencia === undefined
    ? { p_usuario_id: usuarioId }
    : { p_usuario_id: usuarioId, p_ano_referencia: anoReferencia };

  const { data: retorno, error: erroClassificacao } = await supabase.rpc(
    "fn_next_classificacao_mandalas",
    parametros
  );

  if (erroClassificacao) throw erroClassificacao;

  const classificacao = (
    Array.isArray(retorno) ? retorno[0] : retorno
  ) as ClassificacaoAnual | null;

  if (
    !classificacao ||
    !Number.isInteger(classificacao.ano_referencia) ||
    (anoReferencia !== undefined && classificacao.ano_referencia !== anoReferencia) ||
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
   Temporadas existentes e acessíveis ao perfil.
   Não mostra anos futuros ou anteriores ao cadastro do usuário.
   Consulta sob demanda, apenas ao abrir o modal.
========================================================= */

export async function buscarTemporadasClassificacaoMandalas(
  usuarioId: string,
  anoAtual: number
): Promise<number[]> {
  if (!Number.isInteger(anoAtual) || anoAtual < 2026 || anoAtual > 9998) {
    throw new Error("Ano da temporada inválido.");
  }

  // Primeira temporada da plataforma: não existe histórico anterior.
  if (anoAtual === 2026) return [anoAtual];

  const { data: perfil, error: erroPerfil } = await supabase
    .from("usuarios_next")
    .select("criado_em")
    .eq("id", usuarioId)
    .single();

  if (erroPerfil || !perfil) throw erroPerfil ?? new Error("Perfil não encontrado.");

  const anoCadastro = perfil.criado_em == null
    ? 2026
    : Number(String(perfil.criado_em).slice(0, 4));

  if (!Number.isInteger(anoCadastro) || anoCadastro < 1 || anoCadastro > anoAtual) {
    throw new Error("Data de cadastro inválida.");
  }

  const primeiroAno = Math.max(2026, anoCadastro);
  if (primeiroAno === anoAtual) return [anoAtual];

  const anos = new Set<number>([anoAtual]);
  const tamanhoPagina = 500;

  for (let inicio = 0; ; inicio += tamanhoPagina) {
    const { data, error } = await supabase
      .from("next_categorias_mandalas")
      .select("ano_referencia")
      .gte("ano_referencia", primeiroAno)
      .lte("ano_referencia", anoAtual)
      .order("ano_referencia", { ascending: true })
      .order("ordem", { ascending: true })
      .range(inicio, inicio + tamanhoPagina - 1);

    if (error) throw error;
    if (!Array.isArray(data)) throw new Error("Temporadas indisponíveis.");

    for (const registro of data) {
      if (Number.isInteger(registro.ano_referencia) &&
          registro.ano_referencia >= primeiroAno &&
          registro.ano_referencia <= anoAtual) {
        anos.add(registro.ano_referencia);
      }
    }

    if (data.length < tamanhoPagina) break;
  }

  return [...anos].sort((a, b) => a - b);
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
