"use client";

import { useEffect, useMemo, useState } from "react";
import { limitesPeriodo, type PeriodoProgresso } from "@/lib/meuprogresso/evolucao-mandalas";
import {
  calcularRelatorioMeuDia,
  type DiaRelatorio,
  type LinhaRelatorio,
  type RelatorioMeuDia,
  type ResumoTarefa,
} from "@/lib/meuprogresso/meu-dia-progresso";
import { buscarDadosMeuDiaRelatorio, type DadosMeuDiaRelatorio } from "@/lib/meuprogresso/meu-dia-service";
import MeuDiaAnualChart from "./MeuDiaAnualChart";

type Props = {
  perfilId: string;
  periodo: PeriodoProgresso;
  referencia: string;
  hoje: string;
  onSelecionarMes: (inicioMes: string) => void;
};

type Resultado =
  | { chave: string; status: "carregando" | "erro" }
  | { chave: string; status: "carregado"; dados: DadosMeuDiaRelatorio };

const DIAS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const LIMITE_INICIAL = 3;

function dataBr(data: string): string {
  return data.split("-").reverse().join("/");
}

function percentualTexto(resumo: ResumoTarefa): string {
  return resumo.percentual === null ? "—" : new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(resumo.percentual) + "%";
}

function corPercentual(resumo: ResumoTarefa): string {
  if (resumo.percentual === null) return "text-white/40";
  if (resumo.percentual === 100) return "text-[#75d7b2]";
  if (resumo.percentual === 0) return "text-[#e98a8a]";
  return "text-white/90";
}

function descricaoDia(dia: DiaRelatorio, hoje: string): string {
  if (dia.excluida) return "Ocorrência excluída";
  if (dia.estado === "realizada") return dia.inconsistente ? "Realizada (programação histórica incompleta)" : "Realizada";
  if (dia.estado === "nao_realizada") return "Prevista e não realizada";
  if (dia.estado === "em_aberto") return dia.data === hoje ? "Hoje, em aberto" : "Prevista para o futuro";
  if (dia.estado === "sem_historico") return "Histórico insuficiente";
  return "Não prevista";
}

function DiaCelula({ dia, hoje, titulo, compacta = false }: { dia: DiaRelatorio; hoje: string; titulo: string; compacta?: boolean }) {
  const rotulo = titulo + " · " + dataBr(dia.data) + " · " + descricaoDia(dia, hoje);
  const estilo = dia.estado === "realizada"
    ? "border-[#5dc6a1]/50 bg-[#398d69]"
    : dia.estado === "nao_realizada"
      ? "border-[#c94a4a]/40 bg-[#89454b] text-[#f4b0b0]"
      : dia.estado === "em_aberto"
        ? "border-white/30 bg-transparent"
        : dia.estado === "sem_historico"
          ? "border-[#e6b73f]/30 bg-[#e6b73f]/10 text-[#ccb875]"
          : "border-transparent bg-transparent text-white/25";

  return (
    <span title={rotulo} aria-label={rotulo} className={`bravoo-matriz-quadrinho mx-auto flex h-[22px] w-[22px] select-none items-center justify-center rounded-[4px] border sm:h-[24px] sm:w-[24px] ${compacta ? "md:aspect-square md:h-auto md:w-full md:max-w-[21px] md:text-[10px] md:leading-none" : ""} ${estilo}`}>
      {dia.estado === "nao_prevista" ? "–" : dia.estado === "nao_realizada" ? "×" : dia.estado === "sem_historico" ? "?" : ""}
    </span>
  );
}

function NomeTarefa({ linha, duplicado }: { linha: LinhaRelatorio; duplicado: boolean }) {
  return (
    <div className="bravoo-matriz-nome min-w-0 text-left">
      <p className="break-words text-[11px] font-semibold leading-snug text-white/95 sm:text-sm">{linha.tarefa.titulo}</p>
      <p className="mt-1 break-words text-[9px] leading-tight text-white/45 sm:text-[11px]">{linha.frequenciaTexto}</p>
      {duplicado && linha.tarefa.data_inicio && (
        <p className="mt-0.5 text-[9px] text-white/40 sm:text-[10px]">Desde {dataBr(linha.tarefa.data_inicio)}</p>
      )}
      {linha.resumo.parcial && <p className="mt-1 text-[9px] text-[#e6b73f]/80">Histórico parcial</p>}
    </div>
  );
}

function TotalTarefa({ resumo, compacta = false }: { resumo: ResumoTarefa; compacta?: boolean }) {
  return (
    <>
      <td className={`whitespace-nowrap px-2 py-3 text-center text-xs font-semibold tabular-nums text-white/85 sm:px-3 sm:text-sm ${compacta ? "md:px-1 md:text-[11px] lg:text-xs" : ""}`}>
        {resumo.avaliadas > 0 ? resumo.realizadas + "/" + resumo.avaliadas : "—"}
      </td>
      <td className={`whitespace-nowrap px-2 py-3 text-right text-xs font-bold tabular-nums sm:px-3 sm:text-sm ${compacta ? "md:px-1 md:text-[11px] lg:text-xs" : ""} ${corPercentual(resumo)}`}>
        {percentualTexto(resumo)}
      </td>
    </>
  );
}

/* O calendário compacto usa colunas proporcionais ao painel, em vez
   de impor uma largura mínima por dia. O desktop amplo fica intacto. */
const ESTILO_MATRIZ_COMPACTA = `
  .bravoo-matriz-dias { container-type: inline-size; container-name: bravoo-matriz; }
  .bravoo-matriz-dias .bravoo-matriz-real-curto { display: none; }
  @container bravoo-matriz (max-width: 900px) {
    .bravoo-matriz-dias .bravoo-matriz-scroll { overflow-x: visible; padding-bottom: 0; }
    .bravoo-matriz-dias .bravoo-matriz-tabela {
      width: 100%; min-width: 0; table-layout: fixed;
    }
    .bravoo-matriz-dias .bravoo-matriz-col-nome { width: 21%; }
    .bravoo-matriz-dias .bravoo-matriz-semana .bravoo-matriz-col-nome { width: 28%; }
    .bravoo-matriz-dias .bravoo-matriz-col-real { width: 34px; }
    .bravoo-matriz-dias .bravoo-matriz-col-percentual { width: 40px; }
    .bravoo-matriz-dias .bravoo-matriz-tabela th,
    .bravoo-matriz-dias .bravoo-matriz-tabela td {
      min-width: 0; max-width: none; padding: 5px 0.5px;
      font-size: 9px; line-height: 1.2;
    }
    .bravoo-matriz-dias .bravoo-matriz-tabela th.bravoo-matriz-data {
      font-size: clamp(7px, 1.6cqi, 9px);
      font-variant-numeric: tabular-nums;
      padding-left: 0; padding-right: 0;
    }
    .bravoo-matriz-dias .bravoo-matriz-tabela th:first-child {
      width: auto; padding: 5px 4px; position: static;
    }
    .bravoo-matriz-dias .bravoo-matriz-nome p:first-child {
      font-size: 10px; line-height: 1.15; overflow-wrap: anywhere;
    }
    .bravoo-matriz-dias .bravoo-matriz-nome p:not(:first-child) {
      font-size: 8px; line-height: 1.15; overflow-wrap: anywhere;
    }
    .bravoo-matriz-dias .bravoo-matriz-quadrinho {
      width: 100%; max-width: 12px; height: auto; aspect-ratio: 1;
      border-radius: 2px; font-size: 8px; line-height: 1;
    }
    .bravoo-matriz-dias .bravoo-matriz-semana .bravoo-matriz-quadrinho { max-width: 16px; }
    .bravoo-matriz-dias .bravoo-matriz-real-longo { display: none; }
    .bravoo-matriz-dias .bravoo-matriz-real-curto { display: inline; }
  }
`;

const COLUNA_TAREFA = "sticky left-0 z-10 w-[134px] min-w-[134px] max-w-[134px] border-r border-white/10 px-2 sm:w-[200px] sm:min-w-[200px] sm:max-w-[200px] sm:px-3";

function MatrizDiaria({ relatorio, periodo, hoje }: { relatorio: RelatorioMeuDia; periodo: PeriodoProgresso; hoje: string }) {
  // O relatório já vem em ordem decrescente de cumprimento, com desempate
  // por quantidade realizada. Guarda apenas escolhas explícitas do usuário.
  const [visibilidade, setVisibilidade] = useState<Record<string, boolean>>({});
  const mensal = periodo === "mes";
  // No mensal, o desktop usa uma tabela de largura fixa relativa ao painel.
  // Reservamos espaço para o nome e os dois totais; os dias dividem o restante.
  // Em painéis estreitos, a regra compacta substitui esses tamanhos.
  const colunaTarefa = COLUNA_TAREFA + (mensal ? " md:w-[17%] md:min-w-0 md:max-w-none md:px-2" : "");
  const linhasVisiveis = relatorio.linhas.filter((linha, i) =>
    visibilidade[linha.tarefa.id] ?? (i < LIMITE_INICIAL)
  );
  const idsVisiveis = new Set(linhasVisiveis.map(linha => linha.tarefa.id));

  function alternarTarefa(id: string, indice: number) {
    setVisibilidade(anterior => ({
      ...anterior,
      [id]: !(anterior[id] ?? (indice < LIMITE_INICIAL)),
    }));
  }

  return (
    <div className="bravoo-matriz-dias min-w-0">
      <style>{ESTILO_MATRIZ_COMPACTA}</style>
      <div className="mb-3 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2" role="group" aria-label="Tarefas exibidas no calendário">
        {relatorio.linhas.map((linha, i) => {
          const id = linha.tarefa.id;
          const ativa = idsVisiveis.has(id);
          const duplicado = relatorio.linhas.some(outra => outra.tarefa.id !== id && outra.tarefa.titulo === linha.tarefa.titulo);
          const rotulo = linha.tarefa.titulo + (duplicado && linha.tarefa.data_inicio ? " · " + dataBr(linha.tarefa.data_inicio) : "");
          return (
            <button key={id} type="button" aria-pressed={ativa}
              aria-label={(ativa ? "Ocultar " : "Mostrar ") + rotulo}
              title={(ativa ? "Ocultar " : "Mostrar ") + rotulo + " · " + linha.frequenciaTexto}
              onClick={() => alternarTarefa(id, i)}
              className={`flex max-w-full items-center gap-1.5 rounded-lg border px-2 py-1.5 text-left text-[10px] font-medium leading-tight transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e9891d] sm:px-2.5 sm:text-xs ${ativa ? "border-white/15 bg-white/[0.04] text-white/90 hover:bg-white/[0.09]" : "border-white/[0.05] bg-transparent text-white/35 line-through hover:text-white/60"}`}>
              <span className="min-w-0 break-words">{rotulo}</span>
            </button>
          );
        })}
        {linhasVisiveis.length < relatorio.linhas.length && (
          <button type="button" onClick={() => setVisibilidade(Object.fromEntries(relatorio.linhas.map(linha => [linha.tarefa.id, true])))}
            className="px-2 py-1.5 text-[10px] font-semibold text-[#e9891d] underline-offset-2 hover:underline sm:text-xs">Mostrar todas</button>
        )}
      </div>

      {linhasVisiveis.length === 0 ? (
        <p className="py-6 text-center text-xs text-white/55 sm:text-sm">Selecione uma tarefa na lista.</p>
      ) : (
        <div className={`bravoo-matriz-scroll w-full min-w-0 overflow-x-auto rounded-lg border border-white/[0.06] pb-1 ${mensal ? "md:overflow-visible md:pb-0" : ""}`} tabIndex={0} aria-label="Matriz de tarefas por dia">
          <table className={`bravoo-matriz-tabela w-max min-w-full border-separate border-spacing-0 text-left ${mensal ? "md:w-full md:table-fixed" : "bravoo-matriz-semana"}`}>
            <colgroup>
              <col className={`bravoo-matriz-col-nome ${mensal ? "md:w-[17%]" : ""}`} />
              {relatorio.datas.map(data => <col key={data} />)}
              <col className={`bravoo-matriz-col-real ${mensal ? "md:w-[64px]" : ""}`} />
              <col className={`bravoo-matriz-col-percentual ${mensal ? "md:w-[52px]" : ""}`} />
            </colgroup>
            <thead>
              <tr className="text-[10px] text-white/50 sm:text-xs">
                <th scope="col" className={colunaTarefa + " z-20 bg-[#191a1c] py-2 text-left"}>Tarefa</th>
                {relatorio.datas.map(data => (
                  <th key={data} scope="col" title={dataBr(data)} className={`bravoo-matriz-data min-w-[28px] px-[2px] py-2 text-center font-medium sm:min-w-[30px] ${mensal ? "md:min-w-0 md:px-0 md:text-[10px]" : ""} ${data === hoje ? "text-[#e9891d]" : ""}`}>
                    {periodo === "semana" && <span className="block text-[9px] sm:text-[10px]">{DIAS[new Date(data + "T00:00:00Z").getUTCDay()]}</span>}
                    {Number(data.slice(8, 10))}
                  </th>
                ))}
                <th scope="col" className={`px-2 py-2 text-center font-medium sm:px-3 ${mensal ? "md:px-1 md:text-[10px]" : ""}`} aria-label="Realizadas" title="Tarefas realizadas"><span className="bravoo-matriz-real-longo">Realizadas</span><span className="bravoo-matriz-real-curto" aria-hidden="true">Real.</span></th>
                <th scope="col" className={`px-2 py-2 text-right font-medium sm:px-3 ${mensal ? "md:px-1 md:text-[10px]" : ""}`}>%</th>
              </tr>
            </thead>
            <tbody>
              {linhasVisiveis.map((linha, i) => {
                const fundo = i % 2 === 0 ? "bg-[#202123]" : "bg-[#18191b]";
                const duplicado = relatorio.linhas.some(outra => outra !== linha && outra.tarefa.titulo === linha.tarefa.titulo);
                return (
                  <tr key={linha.tarefa.id} className={fundo}>
                    <th scope="row" className={colunaTarefa + " " + fundo + " py-2.5 font-normal"}>
                      <NomeTarefa linha={linha} duplicado={duplicado} />
                    </th>
                    {linha.dias.map(dia => (
                      <td key={dia.data} className={`px-[2px] py-2 text-center ${mensal ? "md:px-[1px]" : ""}`}>
                        <DiaCelula dia={dia} hoje={hoje} titulo={linha.tarefa.titulo} compacta={mensal} />
                      </td>
                    ))}
                    <TotalTarefa resumo={linha.resumo} compacta={mensal} />
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* A ordem das séries vem da constância anual, calculada pela regra existente. */
function GraficosAnuais({ relatorio, onSelecionarMes }: { relatorio: RelatorioMeuDia; onSelecionarMes: (inicio: string) => void }) {
  const diarias = relatorio.linhas.filter(linha => linha.tarefa.recorrente && linha.tarefa.frequencia === "diaria");
  const intervaladas = relatorio.linhas.filter(linha => linha.tarefa.recorrente && linha.tarefa.frequencia !== "diaria");
  const ano = relatorio.meses[0]?.inicio.slice(0, 4) ?? "";
  return (
    <div className="space-y-5 sm:space-y-7">
      <MeuDiaAnualChart key={ano + ":diarias"} titulo="Tarefas diárias" linhas={diarias} meses={relatorio.meses} onSelecionarMes={onSelecionarMes} />
      <MeuDiaAnualChart key={ano + ":intervaladas"} titulo="Tarefas semanais/mensais" linhas={intervaladas} meses={relatorio.meses} onSelecionarMes={onSelecionarMes} />
    </div>
  );
}

function Legenda({ parcial }: { parcial: boolean }) {
  return (
    <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-[10px] text-white/60 sm:text-xs">
      <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm bg-[#398d69]" />Realizada</span>
      <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm bg-[#89454b]" />Não realizada</span>
      <span className="inline-flex items-center gap-1.5"><span className="text-white/35">–</span>Não prevista</span>
      <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm border border-white/30" />Em aberto / futura</span>
      {parcial && <span className="inline-flex items-center gap-1.5"><span className="font-bold text-[#e6b73f]/80">?</span>Histórico parcial</span>}
    </div>
  );
}

export default function MeuDiaProgressoPanel({ perfilId, periodo, referencia, hoje, onSelecionarMes }: Props) {
  const integral = limitesPeriodo(periodo, referencia);
  const inicio = integral.inicio;
  const fim = integral.fim < hoje ? integral.fim : hoje;
  const chave = perfilId + ":" + inicio + ":" + fim;
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let cancelado = false;
    let versao = 0;
    let timer: number | undefined;

    async function carregar() {
      const atual = ++versao;
      setResultado(anterior => anterior?.chave === chave && anterior.status === "carregado" ? anterior : { chave, status: "carregando" });
      try {
        const dados = await buscarDadosMeuDiaRelatorio(perfilId, inicio, fim);
        if (!cancelado && atual === versao) setResultado({ chave, status: "carregado", dados });
      } catch (error) {
        if (cancelado || atual !== versao) return;
        console.error("Erro ao consultar relatório Meu Dia:", error);
        setResultado({ chave, status: "erro" });
      }
    }

    function atualizar() {
      versao++;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void carregar(), 150);
    }

    function aoMostrar() {
      if (document.visibilityState === "visible") atualizar();
    }

    void carregar();
    window.addEventListener("focus", atualizar);
    window.addEventListener("bravoo:joia-conquistada", atualizar);
    document.addEventListener("visibilitychange", aoMostrar);
    return () => {
      cancelado = true;
      window.clearTimeout(timer);
      window.removeEventListener("focus", atualizar);
      window.removeEventListener("bravoo:joia-conquistada", atualizar);
      document.removeEventListener("visibilitychange", aoMostrar);
    };
  }, [perfilId, inicio, fim, chave, tentativa]);

  const dadosAtuais = resultado?.chave === chave ? resultado : null;
  const calculo = useMemo(() => {
    if (dadosAtuais?.status !== "carregado") return null;
    try {
      return { relatorio: calcularRelatorioMeuDia(dadosAtuais.dados.tarefas, dadosAtuais.dados.realizacoes, periodo, referencia, hoje), erro: false };
    } catch (error) {
      console.error("Erro ao calcular relatório Meu Dia:", error);
      return { relatorio: null, erro: true };
    }
  }, [dadosAtuais, periodo, referencia, hoje]);

  return (
    <section className="bravoo-painel-meu-dia my-7 min-w-0 rounded-[24px] border border-white/10 bg-gradient-to-br from-[#17191b] via-[#101214] to-[#17130f] p-3 shadow-[0_12px_35px_rgba(0,0,0,.32)] sm:my-9 sm:p-5">
      <h2 className="mb-4 text-center text-base font-extrabold text-[#e9891d] sm:mb-5 sm:text-xl">Meu Dia</h2>
      {!dadosAtuais || dadosAtuais.status === "carregando" ? (
        <div className="flex min-h-[110px] items-center justify-center text-sm text-white/55" role="status">Carregando tarefas…</div>
      ) : dadosAtuais.status === "erro" || calculo?.erro || !calculo?.relatorio ? (
        <div className="flex min-h-[110px] flex-col items-center justify-center gap-3 text-sm text-white/65">
          <p role="alert">Não foi possível carregar o relatório do Meu Dia.</p>
          <button type="button" onClick={() => setTentativa(v => v + 1)} className="font-bold text-[#e9891d] underline underline-offset-2">Tentar novamente</button>
        </div>
      ) : calculo.relatorio.linhas.length === 0 ? (
        <p className="py-8 text-center text-sm text-white/55">Nenhuma tarefa recorrente prevista ou registrada neste período.</p>
      ) : (
        <>
          {periodo === "ano"
            ? <GraficosAnuais relatorio={calculo.relatorio} onSelecionarMes={onSelecionarMes} />
            : <MatrizDiaria key={perfilId + ":" + periodo + ":" + inicio} relatorio={calculo.relatorio} periodo={periodo} hoje={hoje} />}
          {periodo !== "ano" && <Legenda parcial={calculo.relatorio.possuiHistoricoParcial} />}
          <p className="mt-2 text-center text-[10px] leading-relaxed text-white/45 sm:text-xs">
            {periodo === "ano" ? "Toque na legenda para ocultar linhas ou em um mês para ver os percentuais. " : "Toque no nome da tarefa para mostrar ou ocultar. "}
            Hoje em aberto e dias futuros não entram no percentual.
          </p>
          {calculo.relatorio.possuiHistoricoParcial && (
            <p className="mt-1 text-center text-[10px] leading-relaxed text-[#e6b73f]/75 sm:text-xs">Há registros sem uma programação histórica confiável. As realizações conhecidas são preservadas, mas o percentual desses períodos não é calculado.</p>
          )}
        </>
      )}
    </section>
  );
}
