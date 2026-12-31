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
  numeroCiclo: number;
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

/* =========================================================
   Progresso do ciclo vigente, independente do ano e da tarefa.
   Somente os capitulos e duvidas da ocorrencia vigente sao editaveis.
========================================================= */
export async function carregarProgressoBiblico(
  usuarioId: string,
  tarefaId: string,
  dataReferencia: string
) {
  const { data: ciclo, error: erroCiclo } = await supabase
    .from("next_biblia_ciclos_usuario")
    .select("id,numero_ciclo")
    .eq("usuario_id", usuarioId)
    .is("data_conclusao", null)
    .maybeSingle();

  if (erroCiclo) throw erroCiclo;

  // Para quem nunca leu, o banco criara o primeiro ciclo ao salvar.
  const numeroCiclo: number = ciclo?.numero_ciclo ?? 1;
  const cicloId: string | null = ciclo?.id ?? null;

  const [leituras, outrosCiclosHoje, ocorrencia] = await Promise.all([
    cicloId
      ? paginar<Leitura>((a, b) =>
          supabase.from("next_biblia_leituras")
            .select("id,tarefa_id,capitulo_id,data_referencia")
            .eq("usuario_id", usuarioId)
            .eq("ciclo_id", cicloId)
            .eq("excluida", false)
            .order("data_referencia", { ascending: false })
            .order("created_at", { ascending: false })
            .order("id", { ascending: false })
            .range(a, b))
      : Promise.resolve([] as Leitura[]),
    // Pode haver leitura em um ciclo encerrado HOJE, mas ela nao deve
    // preencher o mapa novo nem permitir desmarcar a tarefa concluida.
    cicloId
      ? supabase.from("next_biblia_leituras")
          .select("id", { count: "exact", head: true })
          .eq("usuario_id", usuarioId)
          .eq("tarefa_id", tarefaId)
          .eq("data_referencia", dataReferencia)
          .eq("excluida", false)
          .neq("ciclo_id", cicloId)
      : Promise.resolve({ count: 0, error: null }),
    supabase.from("next_meu_dia_tarefas_realizadas")
      .select("concluida")
      .eq("usuario_id", usuarioId)
      .eq("tarefa_id", tarefaId)
      .eq("data_referencia", dataReferencia)
      .eq("excluida", false)
      .maybeSingle(),
  ]);

  if (outrosCiclosHoje.error) throw outrosCiclosHoje.error;
  if (ocorrencia.error) throw ocorrencia.error;
  const totalOutrosCiclosHoje = outrosCiclosHoje.count ?? 0;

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
    numeroCiclo,
    cicloId,
    ultimoCapituloId: leituras[0]?.capitulo_id ?? null,
    totalOutrosCiclosHoje,
    concluidaHoje: Boolean(ocorrencia.data?.concluida)
      || leiturasDia.length > 0 || totalOutrosCiclosHoje > 0,
    lidosAntes: [...new Set(leituras.filter(
      l => l.tarefa_id !== tarefaId || l.data_referencia !== dataReferencia
    ).map(l => l.capitulo_id))],
    selecao: {
      numeroCiclo,
      capitulos: leiturasDia.map(l => l.capitulo_id),
      duvidas: duvidas.map(d => ({ ...d, numero_versiculo: numeros.get(d.versiculo_id) })),
    },
  };
}

/* =========================================================
   Carrega o catalogo na abertura do mapa. Durante um salvamento,
   somente o progresso e recarregado; nao repetimos o catalogo.
========================================================= */
export async function carregarEstudoBiblico(
  usuarioId: string,
  tarefaId: string,
  dataReferencia: string
) {
  const [livros, capitulos, progresso] = await Promise.all([
    paginar<LivroBiblia>((a, b) =>
      supabase.from("next_biblia_livros")
        .select("id,nome,abreviado,numero_ordem,testamento")
        .order("numero_ordem").range(a, b)),
    paginar<CapituloBiblia>((a, b) =>
      supabase.from("next_biblia_capitulos")
        .select("id,livro_id,numero").order("id").range(a, b)),
    carregarProgressoBiblico(usuarioId, tarefaId, dataReferencia),
  ]);

  if (livros.length !== 66 || capitulos.length !== 1189) {
    throw new Error("O catálogo bíblico está incompleto.");
  }

  return { livros, capitulos, ...progresso };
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
    "fn_next_meu_dia_salvar_estudo_biblia_ciclo", {
      p_usuario_id: usuarioId,
      p_tarefa_id: tarefaId,
      p_data: dataReferencia,
      p_capitulos: selecao.capitulos,
      p_numero_ciclo: selecao.numeroCiclo,
      p_duvidas: selecao.duvidas.map(({ capitulo_id, versiculo_id, texto_duvida }) =>
        ({ capitulo_id, versiculo_id, texto_duvida })
      ),
    }
  );
  if (error) throw error;
  if (typeof data !== "boolean") throw new Error("Resposta inesperada do banco.");
  return data;
}
