import { supabase } from "@/lib/supabase/client";
import type { RealizacaoRelatorio, TarefaRelatorio } from "./meu-dia-progresso";

const TAMANHO_PAGINA = 500;

export type DadosMeuDiaRelatorio = {
  tarefas: TarefaRelatorio[];
  realizacoes: RealizacaoRelatorio[];
};

/* =========================================================
   Somente leitura, no perfil selecionado e com as RLS existentes.
   Não filtramos "ativa = true": isso poderia esconder o histórico.
   Lemos definições de tarefas e ocorrências, não fazemos uma RPC por dia.
========================================================= */
async function buscarTarefas(perfilId: string): Promise<TarefaRelatorio[]> {
  const tarefas: TarefaRelatorio[] = [];
  for (let inicio = 0; ; inicio += TAMANHO_PAGINA) {
    const { data, error } = await supabase
      .from("next_meu_dia_tarefas")
      .select("id, titulo, ativa, recorrente, frequencia, dias_semana, data_inicio, data_fim")
      .eq("usuario_id", perfilId)
      .order("id", { ascending: true })
      .range(inicio, inicio + TAMANHO_PAGINA - 1);
    if (error) throw error;
    if (!Array.isArray(data)) throw new Error("Resposta de tarefas inválida.");
    tarefas.push(...(data as TarefaRelatorio[]));
    if (data.length < TAMANHO_PAGINA) return tarefas;
  }
}

async function buscarRealizacoes(perfilId: string, inicioIso: string, fimIso: string): Promise<RealizacaoRelatorio[]> {
  const realizacoes: RealizacaoRelatorio[] = [];
  for (let inicio = 0; ; inicio += TAMANHO_PAGINA) {
    const { data, error } = await supabase
      .from("next_meu_dia_tarefas_realizadas")
      .select("tarefa_id, data_referencia, concluida, excluida")
      .eq("usuario_id", perfilId)
      .gte("data_referencia", inicioIso)
      .lte("data_referencia", fimIso)
      .order("data_referencia", { ascending: true })
      .order("tarefa_id", { ascending: true })
      .range(inicio, inicio + TAMANHO_PAGINA - 1);
    if (error) throw error;
    if (!Array.isArray(data)) throw new Error("Resposta de realizações inválida.");
    realizacoes.push(...(data as RealizacaoRelatorio[]));
    if (data.length < TAMANHO_PAGINA) return realizacoes;
  }
}

export async function buscarDadosMeuDiaRelatorio(
  perfilId: string,
  inicioIso: string,
  fimIso: string
): Promise<DadosMeuDiaRelatorio> {
  const [tarefas, realizacoes] = await Promise.all([
    buscarTarefas(perfilId),
    buscarRealizacoes(perfilId, inicioIso, fimIso),
  ]);
  return { tarefas, realizacoes };
}
