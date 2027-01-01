/* =========================================================
   Relatório do Meu Dia: regras de calendário e constância.
   Nenhuma função aqui altera tarefas, leituras, joias ou mandalas.
========================================================= */

import { limitesPeriodo, moverPeriodo, somarDias, type PeriodoProgresso } from "./evolucao-mandalas";

export type TarefaRelatorio = {
  id: string;
  titulo: string;
  ativa: boolean;
  recorrente: boolean;
  frequencia: string | null;
  dias_semana: number[] | null;
  data_inicio: string | null;
  data_fim: string | null;
};

export type RealizacaoRelatorio = {
  tarefa_id: string;
  data_referencia: string;
  concluida: boolean;
  excluida: boolean;
};

export type EstadoDia = "realizada" | "nao_realizada" | "nao_prevista" | "em_aberto" | "sem_historico";

export type DiaRelatorio = {
  data: string;
  estado: EstadoDia;
  excluida: boolean;
  inconsistente: boolean;
};

export type ResumoTarefa = {
  realizadas: number;
  naoRealizadas: number;
  avaliadas: number;
  emAberto: number;
  parcial: boolean;
  percentual: number | null;
};

export type MesRelatorio = {
  inicio: string;
  futuro: boolean;
  resumo: ResumoTarefa;
};

export type LinhaRelatorio = {
  tarefa: TarefaRelatorio;
  frequenciaTexto: string;
  dias: DiaRelatorio[];
  meses: MesRelatorio[];
  resumo: ResumoTarefa;
};

export type RelatorioMeuDia = {
  datas: string[];
  meses: { inicio: string; futuro: boolean }[];
  linhas: LinhaRelatorio[];
  possuiHistoricoParcial: boolean;
};

const DIAS_CURTOS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

function dataValida(valor: string | null): valor is string {
  if (!valor || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const data = new Date(valor + "T00:00:00Z");
  return !Number.isNaN(data.getTime()) && data.toISOString().slice(0, 10) === valor;
}

function diasValidos(tarefa: TarefaRelatorio): number[] {
  return Array.from(new Set((tarefa.dias_semana ?? []).filter(d => Number.isInteger(d) && d >= 0 && d <= 6))).sort((a, b) => a - b);
}

export function textoFrequencia(tarefa: TarefaRelatorio): string {
  if (!tarefa.recorrente) return "Tarefa única";
  if (tarefa.frequencia === "diaria") return "Diária";
  if (tarefa.frequencia === "semanal") {
    const dias = diasValidos(tarefa);
    if (!dias.length) return "Sem dias definidos";
    return (dias.length === 1 ? "1 vez/semana" : dias.length + " vezes/semana") +
      " · " + dias.map(d => DIAS_CURTOS[d]).join(", ");
  }
  return "Frequência não definida";
}

function dentroDosLimites(tarefa: TarefaRelatorio, data: string): boolean {
  return (!dataValida(tarefa.data_inicio) || data >= tarefa.data_inicio) &&
    (!dataValida(tarefa.data_fim) || data <= tarefa.data_fim);
}

function programacaoValida(tarefa: TarefaRelatorio): boolean {
  if (!dataValida(tarefa.data_inicio)) return false;
  if (tarefa.data_fim !== null && (!dataValida(tarefa.data_fim) || tarefa.data_fim < tarefa.data_inicio)) return false;
  if (!tarefa.recorrente) return true;
  if (tarefa.frequencia === "diaria") return true;
  return tarefa.frequencia === "semanal" && diasValidos(tarefa).length > 0 &&
    (tarefa.dias_semana ?? []).every(d => Number.isInteger(d) && d >= 0 && d <= 6);
}

function prevista(tarefa: TarefaRelatorio, data: string): boolean {
  if (!programacaoValida(tarefa) || !dentroDosLimites(tarefa, data)) return false;
  if (!tarefa.recorrente) return data === tarefa.data_inicio;
  return tarefa.frequencia === "diaria" ||
    (tarefa.frequencia === "semanal" &&
      diasValidos(tarefa).includes(new Date(data + "T00:00:00Z").getUTCDay()));
}

/* =========================================================
   Estados diários.
   - Excluída: deixa de fazer parte da programação.
   - Data de fim: inclusiva, preserva todas as ocorrências anteriores.
   - Hoje em aberto e futuro: não reduzem a constância.
   - Tarefas inativas sem histórico: excluídas do painel.
   - Históricos antigos contraditórios: não inventa faltas nem porcentagem.
========================================================= */
function avaliarDia(
  tarefa: TarefaRelatorio,
  registro: RealizacaoRelatorio | undefined,
  data: string,
  hoje: string,
  possuiRegistrosValidos: boolean
): DiaRelatorio {
  const resultado = (estado: EstadoDia, inconsistente = false, excluida = false): DiaRelatorio => ({ data, estado, excluida, inconsistente });
  if (registro?.excluida) return resultado("nao_prevista", false, true);

  const temProgramacao = programacaoValida(tarefa);
  const eraPrevista = prevista(tarefa, data);
  const programacaoConhecida = tarefa.ativa && temProgramacao;

  if (data > hoje) {
    // Mesmo que exista um registro futuro incoerente, não o conta como conquista.
    return resultado(programacaoConhecida && eraPrevista ? "em_aberto" : "nao_prevista");
  }

  if (registro) {
    // A realização registrada é evidência histórica, mesmo quando a
    // programação atual não consegue mais explicar aquela ocorrência.
    const inconsistente = !programacaoConhecida || !eraPrevista;
    if (registro.concluida) return resultado("realizada", inconsistente);
    if (inconsistente) return resultado("sem_historico", true);
    return resultado(data === hoje ? "em_aberto" : "nao_realizada");
  }

  if (programacaoConhecida) {
    if (!eraPrevista) return resultado("nao_prevista");
    return resultado(data === hoje ? "em_aberto" : "nao_realizada");
  }

  const possivelProgramacao = temProgramacao ? eraPrevista : dentroDosLimites(tarefa, data);
  // Uma tarefa cancelada antes de iniciar pode não ter nenhum registro
  // válido. Não se deve transformá-la em faltas.
  if ((tarefa.ativa || possuiRegistrosValidos) && possivelProgramacao) {
    return resultado("sem_historico", true);
  }
  return resultado("nao_prevista");
}

export function resumirDias(dias: readonly DiaRelatorio[]): ResumoTarefa {
  let realizadas = 0;
  let naoRealizadas = 0;
  let emAberto = 0;
  let parcial = false;
  for (const dia of dias) {
    if (dia.estado === "realizada") realizadas++;
    else if (dia.estado === "nao_realizada") naoRealizadas++;
    else if (dia.estado === "em_aberto") emAberto++;
    if (dia.estado === "sem_historico" || dia.inconsistente) parcial = true;
  }
  const avaliadas = realizadas + naoRealizadas;
  return {
    realizadas, naoRealizadas, avaliadas, emAberto, parcial,
    percentual: avaliadas > 0 && !parcial ? realizadas / avaliadas * 100 : null,
  };
}

export function calcularRelatorioMeuDia(
  tarefas: readonly TarefaRelatorio[],
  realizacoes: readonly RealizacaoRelatorio[],
  periodo: PeriodoProgresso,
  referencia: string,
  hoje: string
): RelatorioMeuDia {
  const intervalo = limitesPeriodo(periodo, referencia);
  const datas: string[] = [];
  for (let dia = intervalo.inicio; dia <= intervalo.fim; dia = somarDias(dia, 1)) datas.push(dia);

  const meses = periodo === "ano"
    ? Array.from({ length: 12 }, (_, i) => {
      const inicio = moverPeriodo("mes", intervalo.inicio, i);
      return { inicio, futuro: inicio > hoje };
    })
    : [];

  const porTarefa = new Map<string, Map<string, RealizacaoRelatorio>>();
  for (const registro of realizacoes) {
    if (registro.data_referencia < intervalo.inicio || registro.data_referencia > intervalo.fim) continue;
    if (!porTarefa.has(registro.tarefa_id)) porTarefa.set(registro.tarefa_id, new Map());
    const registros = porTarefa.get(registro.tarefa_id)!;
    if (registros.has(registro.data_referencia)) {
      throw new Error("Ocorrência de tarefa duplicada no histórico.");
    }
    registros.set(registro.data_referencia, registro);
  }

  const ids = new Set(tarefas.map(t => t.id));
  if (Array.from(porTarefa.keys()).some(id => !ids.has(id))) {
    throw new Error("Há realizações sem a definição de sua tarefa.");
  }

  const linhas: LinhaRelatorio[] = [];
  for (const tarefa of tarefas) {
    // Este relatório mede hábitos: tarefas únicas ficam fora de todos os períodos.
    // Os registros continuam intactos no Meu Dia e no banco.
    if (!tarefa.recorrente) continue;

    const registros = porTarefa.get(tarefa.id);
    const possuiRegistrosValidos = Array.from(registros?.values() ?? []).some(r => !r.excluida && r.data_referencia <= hoje);
    if (!tarefa.ativa && !possuiRegistrosValidos) continue;
    const dias = datas.map(data => avaliarDia(tarefa, registros?.get(data), data, hoje, possuiRegistrosValidos));

    // Não apresenta tarefas sem qualquer programação ou histórico no
    // período escolhido. Não consolida tarefas distintas pelo título.
    if (dias.every(dia => dia.estado === "nao_prevista")) continue;

    linhas.push({
      tarefa,
      frequenciaTexto: textoFrequencia(tarefa),
      dias,
      meses: meses.map(mes => ({
        ...mes,
        resumo: resumirDias(dias.filter(dia => dia.data.slice(0, 7) === mes.inicio.slice(0, 7))),
      })),
      resumo: resumirDias(dias),
    });
  }

  // Ordem decrescente pela taxa real, sem arredondamento.
  // Empate: maior volume realizado; sem taxa confiável fica por último.
  linhas.sort((a, b) => {
    const taxaA = a.resumo.percentual ?? -1;
    const taxaB = b.resumo.percentual ?? -1;
    return taxaB - taxaA ||
      b.resumo.realizadas - a.resumo.realizadas ||
      a.tarefa.titulo.localeCompare(b.tarefa.titulo, "pt-BR") ||
      a.tarefa.id.localeCompare(b.tarefa.id);
  });

  return {
    datas,
    meses,
    linhas,
    possuiHistoricoParcial: linhas.some(linha => linha.resumo.parcial),
  };
}
