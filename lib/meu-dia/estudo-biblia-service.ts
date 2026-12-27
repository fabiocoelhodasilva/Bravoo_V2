import { supabase } from "@/lib/supabase/client";

/* =========================================================
   Catálogo e histórico reutilizáveis no futuro mapa dos pais.
   O conteúdo bíblico é identificado pelos UUIDs do catálogo.
========================================================= */
export type LivroBiblia = {
  id: string;
  nome: string;
  abreviado: string;
  numero_ordem: number;
  testamento: "antigo" | "novo";
};

export type CapituloBiblia = {
  id: string;
  livro_id: string;
  numero: number;
};

export type VersiculoBiblia = { id: string; numero: number };

export type DuvidaBiblia = {
  capitulo_id: string;
  versiculo_id: string;
  texto_duvida: string | null;
  numero_versiculo?: number;
};

export type SelecaoEstudoBiblia = {
  capitulos: string[];
  duvidas: DuvidaBiblia[];
};

type Leitura = {
  id: string;
  tarefa_id: string;
  capitulo_id: string;
  data_referencia: string;
};

type RespostaPagina<T> = PromiseLike<{ data: T[] | null; error: unknown }>;

// O Supabase pode limitar cada consulta a 1.000 linhas.
async function paginar<T>(
  buscar: (inicio: number, fim: number) => RespostaPagina<T>
): Promise<T[]> {
  const tamanho = 500;
  const resultado: T[] = [];
  for (let inicio = 0; ; inicio += tamanho) {
    const { data, error } = await buscar(inicio, inicio + tamanho - 1);
    if (error) throw error;
    const linhas = data ?? [];
    resultado.push(...linhas);
    if (linhas.length < tamanho) return resultado;
  }
}

/* O último registro é do perfil, não apenas da tarefa ou do ano selecionado.
   A consulta retorna uma única linha e ignora leituras excluídas. */
export async function carregarUltimoCapituloLido(
  usuarioId: string,
  dataReferencia: string
): Promise<string | null> {
  const { data, error } = await supabase
    .from("next_biblia_leituras")
    .select("capitulo_id")
    .eq("usuario_id", usuarioId)
    .eq("excluida", false)
    .lte("data_referencia", dataReferencia)
    .order("data_referencia", { ascending: false })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data?.capitulo_id ?? null;
}

export async function carregarEstudoBiblico(
  usuarioId: string,
  tarefaId: string,
  dataReferencia: string
) {
  const ano = Number(dataReferencia.slice(0, 4));
  const [livros, capitulos, leituras, ultimoCapituloId] = await Promise.all([
    paginar<LivroBiblia>((a, b) =>
      supabase.from("next_biblia_livros")
        .select("id,nome,abreviado,numero_ordem,testamento")
        .order("numero_ordem").range(a, b)),
    paginar<CapituloBiblia>((a, b) =>
      supabase.from("next_biblia_capitulos")
        .select("id,livro_id,numero").order("id").range(a, b)),
    paginar<Leitura>((a, b) =>
      supabase.from("next_biblia_leituras")
        .select("id,tarefa_id,capitulo_id,data_referencia")
        .eq("usuario_id", usuarioId).eq("excluida", false)
        .gte("data_referencia", `${ano}-01-01`)
        .lt("data_referencia", `${ano + 1}-01-01`)
        .order("id").range(a, b)),
    carregarUltimoCapituloLido(usuarioId, dataReferencia),
  ]);

  if (livros.length !== 66 || capitulos.length !== 1189) {
    throw new Error("O catálogo bíblico está incompleto.");
  }

  const leiturasDia = leituras.filter(
    l => l.tarefa_id === tarefaId && l.data_referencia === dataReferencia
  );
  const idsLeitura = leiturasDia.map(l => l.id);
  const duvidas: DuvidaBiblia[] = [];
  // Divide os IDs para evitar URLs excessivamente grandes.
  for (let i = 0; i < idsLeitura.length; i += 80) {
    const lote = idsLeitura.slice(i, i + 80);
    duvidas.push(...await paginar<DuvidaBiblia>((a, b) =>
      supabase.from("next_biblia_duvidas")
        .select("capitulo_id,versiculo_id,texto_duvida")
        .eq("usuario_id", usuarioId).eq("excluida", false)
        .in("leitura_id", lote).order("id").range(a, b)));
  }

  // Resolve o número de cada dúvida existente sem carregar os 31 mil versículos.
  const idsVersiculo = [...new Set(duvidas.map(d => d.versiculo_id))];
  const numeros = new Map<string, number>();
  for (let i = 0; i < idsVersiculo.length; i += 80) {
    const lote = idsVersiculo.slice(i, i + 80);
    const itens = await paginar<VersiculoBiblia>((a, b) =>
      supabase.from("next_biblia_versiculos")
        .select("id,numero").in("id", lote).order("id").range(a, b));
    itens.forEach(v => numeros.set(v.id, v.numero));
  }

  return {
    livros,
    capitulos,
    ultimoCapituloId,
    lidosAntes: [...new Set(leituras.filter(
      l => l.tarefa_id !== tarefaId || l.data_referencia !== dataReferencia
    ).map(l => l.capitulo_id))],
    selecao: {
      capitulos: leiturasDia.map(l => l.capitulo_id),
      duvidas: duvidas.map(d => ({ ...d, numero_versiculo: numeros.get(d.versiculo_id) })),
    },
  };
}

export async function carregarVersiculos(capituloId: string) {
  return paginar<VersiculoBiblia>((a, b) =>
    supabase.from("next_biblia_versiculos")
      .select("id,numero").eq("capitulo_id", capituloId)
      .order("numero").range(a, b));
}

export async function salvarEstudoBiblico(
  usuarioId: string,
  tarefaId: string,
  dataReferencia: string,
  selecao: SelecaoEstudoBiblia
): Promise<boolean> {
  const { data, error } = await supabase.rpc(
    "fn_next_meu_dia_salvar_estudo_biblia", {
      p_usuario_id: usuarioId,
      p_tarefa_id: tarefaId,
      p_data: dataReferencia,
      p_capitulos: selecao.capitulos,
      p_duvidas: selecao.duvidas.map(({ capitulo_id, versiculo_id, texto_duvida }) =>
        ({ capitulo_id, versiculo_id, texto_duvida })
      ),
    }
  );
  if (error) throw error;
  if (typeof data !== "boolean") throw new Error("Resposta inesperada do banco.");
  return data;
}
