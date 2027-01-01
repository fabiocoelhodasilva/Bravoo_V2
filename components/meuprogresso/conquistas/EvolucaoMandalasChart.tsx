"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  formatarIntervalo,
  limitesPeriodo,
  somarDias,
  type ComparativoMandalas,
  type PeriodoProgresso,
} from "@/lib/meuprogresso/evolucao-mandalas";

const COR_ATUAL = "#e9891d";
const COR_ANTERIOR = "#a1a1aa";
const COR_MENSAL = "#5dc6a1";
const IMAGEM_MANDALA = "/imagens/joias/mandala_5.png";
const DIAS_SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

type Props = {
  periodo: PeriodoProgresso;
  comparativo: ComparativoMandalas | null;
  datasComMandala: readonly string[];
  hoje: string;
  inicioHistorico: string | null;
  status: "carregando" | "carregado" | "erro";
  onTentarNovamente: () => void;
  calendarioDisponivel?: boolean;
  onAbrirCalendario?: () => void;
};

function formatarPercentual(valor: number): string {
  return (valor > 0 ? "+" : "") +
    new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(valor) + "%";
}

/* =========================================================
   Gráfico combinado de mandalas: mês e ano.
   Barras: conquistas do dia (mês) ou do mês (ano).
   Linhas: acumulado do período até o dia/mês (ou até hoje).
   Eixos distintos e identificados para não achatar as barras.
========================================================= */
function obterMandalasPorPonto(pontos: ComparativoMandalas["pontos"]): (number | null)[] {
  let acumuladoAnterior = 0;
  return pontos.map(ponto => {
    // Antes do cadastro ou depois da data atual: não inventar zeros.
    if (ponto.atual === null) return null;
    const quantidade = ponto.atual - acumuladoAnterior;
    acumuladoAnterior = ponto.atual;
    return quantidade;
  });
}

/**
 * A comparação mensal original agrupa dias em blocos de sete.
 * Para o gráfico combinado, montamos os pontos diários a partir
 * das próprias datas oficiais, sem consultas adicionais.
 */
type DadosGraficoMandalas = Pick<ComparativoMandalas, "atual" | "anterior" | "pontos">;

function obterComparativoMensalDiario(
  comparativo: ComparativoMandalas,
  datasComMandala: readonly string[],
  hoje: string,
  inicioHistorico: string | null
): DadosGraficoMandalas {
  const intervalo = limitesPeriodo("mes", comparativo.atual.inicio);
  const datas: string[] = [];
  for (let dia = intervalo.inicio; dia <= intervalo.fim; dia = somarDias(dia, 1)) datas.push(dia);
  const conquistadas = new Set(datasComMandala.filter(dia => dia <= hoje));
  // Se o mês anterior for mais longo, comparamos apenas os dias
  // que também existem no mês escolhido. Nunca criamos dias fictícios.
  const ultimoDiaEquivalente = somarDias(comparativo.anterior.inicio, datas.length - 1);
  const anterior = {
    inicio: comparativo.anterior.inicio,
    fim: comparativo.anterior.fim < ultimoDiaEquivalente ? comparativo.anterior.fim : ultimoDiaEquivalente,
  };
  const inicioValido = inicioHistorico ?? comparativo.atual.inicio;
  let totalAtual = 0;
  let totalAnterior = 0;
  const pontos = datas.map((data, i) => {
    const diaAnterior = somarDias(anterior.inicio, i);
    const atualValido = data >= inicioValido && data <= comparativo.atual.fim && data <= hoje;
    const anteriorValido = diaAnterior >= inicioValido && diaAnterior <= anterior.fim && diaAnterior <= hoje;
    if (atualValido && conquistadas.has(data)) totalAtual++;
    if (anteriorValido && conquistadas.has(diaAnterior)) totalAnterior++;
    return {
      rotulo: String(i + 1),
      atual: atualValido ? totalAtual : null,
      anterior: anteriorValido ? totalAnterior : null,
    };
  });
  return { atual: comparativo.atual, anterior, pontos };
}

function escalaAcumulada(maximo: number) {
  const alvo = Math.max(4, maximo) / 4;
  const passo = [1, 2, 5, 10, 20, 25, 30, 40, 50, 75, 100, 200].find(valor => valor >= alvo) ?? Math.ceil(alvo);
  return { limite: passo * 4, marcas: Array.from({ length: 5 }, (_, i) => i * passo) };
}

/** Mantém os três números de um mesmo mês legíveis, mesmo quando as séries se cruzam. */
function posicionarRotulosMandalas(
  itens: { valor: number; y: number; cor: string; preferencia: number }[],
  topo: number,
  base: number
) {
  const usados: number[] = [];
  return itens.map(item => {
    const alvo = Math.max(topo - 13, Math.min(base + 17, item.y + item.preferencia));
    const candidatos = [alvo, item.y - 11, item.y + 17, alvo - 17, alvo + 17, alvo - 34, alvo + 34];
    for (let pos = topo - 13; pos <= base + 17; pos += 15) candidatos.push(pos);
    const posY = candidatos.find(pos => pos >= topo - 13 && pos <= base + 17 &&
      usados.every(outro => Math.abs(outro - pos) >= 15)) ?? alvo;
    usados.push(posY);
    return { ...item, y: posY };
  });
}

function GraficoCombinado({ comparativo, periodo, mostrarAnterior }: { comparativo: DadosGraficoMandalas; periodo: "mes" | "ano"; mostrarAnterior: boolean }) {
  const mensal = periodo === "mes";
  const unidade = mensal ? "dia" : "mês";
  const nomePeriodo = mensal ? "mês" : "ano";
  const containerRef = useRef<HTMLDivElement>(null);
  const tituloId = useId();
  const descricaoId = useId();
  const gradienteId = useId();
  const [larguraDisponivel, setLarguraDisponivel] = useState(0);

  useEffect(() => {
    const elemento = containerRef.current;
    if (!elemento) return;
    const atualizar = () => setLarguraDisponivel(Math.floor(elemento.clientWidth));
    atualizar();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(atualizar) : null;
    observer?.observe(elemento);
    window.addEventListener("resize", atualizar);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", atualizar);
    };
  }, []);

  // A largura real do painel define o eixo X. Todos os pontos cabem,
  // inclusive em celulares na horizontal e em janelas estreitas.
  const largura = larguraDisponivel || 760;
  const compacto = largura < (mensal ? 900 : 760);
  const altura = largura >= 760 ? 310 : compacto ? 252 : 282;
  const margemEixo = compacto ? 30 : 46;
  const esquerda = margemEixo;
  const direita = largura - margemEixo;
  const topo = compacto ? 34 : 43;
  const base = altura - (compacto ? 31 : 39);
  const { pontos } = comparativo;
  const quantidades = obterMandalasPorPonto(pontos);
  const maximo = Math.max(0, ...pontos.flatMap(p => [p.atual ?? 0, p.anterior ?? 0]));
  // No mensal, a escala acumulada vai de 0 a 45, em passos de 15.
  // Uma mandala diária equivale visualmente a 3 na escala acumulada:
  // 20% do primeiro intervalo (0–15).
  const { limite, marcas } = mensal
    ? { limite: 45, marcas: [0, 15, 30, 45] }
    : escalaAcumulada(Math.max(31, maximo));
  // No ano, a barra mensal e a linha acumulada usam a mesma escala.
  // Mantemos espaço para até 31 conquistas, mesmo no começo do ano.
  const limiteBarras = mensal ? limite / (15 * 0.2) : limite;
  const passoX = (direita - esquerda) / Math.max(1, pontos.length);
  const larguraBarra = Math.min(mensal ? 17 : 36, passoX * 0.56);
  const fonteEixo = compacto ? 9 : 10.5;
  // No mensal, dois dígitos precisam caber em cada um dos 31 intervalos.
  const fonteX = compacto ? (mensal ? Math.min(10, Math.max(6, passoX * 0.65)) : 10) : 11;
  const fonteValor = compacto ? (mensal ? Math.min(9.5, fonteX) : 9.5) : mensal ? 10.5 : 11.5;
  const raioVertice = compacto ? (mensal ? 2.25 : 3.2) : mensal ? 3.5 : 4.4;
  const x = (i: number) => esquerda + (i + 0.5) * passoX;
  const y = (valor: number) => base - valor / limite * (base - topo);
  const yBarra = (valor: number) => base - valor / limiteBarras * (base - topo);

  // O eixo direito anual repete apenas os valores relevantes até 30,
  // alinhados às mesmas coordenadas da escala acumulada. Evita rótulos
  // muito próximos quando o acumulado anual aumenta.
  const marcasDireita = mensal ? [0, 1] : [
    0,
    ...marcas.filter(valor => valor > 0 && valor < 30 &&
      Math.abs(y(valor) - y(0)) >= 14 && Math.abs(y(valor) - y(30)) >= 14),
    30,
  ];

  // Interrompe a linha nos pontos sem informação (não confunde ausência com 0).
  function caminho(chave: "atual" | "anterior") {
    let iniciado = false;
    return pontos.map((ponto, i) => {
      const valor = ponto[chave];
      if (valor === null) {
        iniciado = false;
        return "";
      }
      const comando = iniciado ? "L" : "M";
      iniciado = true;
      return comando + x(i) + " " + y(valor);
    }).join(" ");
  }

  return (
    <>
      <div ref={containerRef} className="mx-auto w-full min-w-0 max-w-[1000px] pb-1">
        <svg width={largura} height={altura} viewBox={`0 0 ${largura} ${altura}`} className="block h-auto w-full max-w-full" role="img" aria-labelledby={`${tituloId} ${descricaoId}`}>
          <title id={tituloId}>{mensal ? "Mandalas por dia e acumulado mensal" : "Mandalas por mês e acumulado anual"}</title>
          <desc id={descricaoId}>
            {pontos.map((p, i) => `${p.rotulo}: no ${unidade} ${quantidades[i] ?? "sem dados"}, acumulado ${p.atual ?? "sem dados"}${mostrarAnterior ? `, acumulado anterior ${p.anterior ?? "sem dados"}` : ""}`).join("; ")}
          </desc>
          <defs>
            <linearGradient id={gradienteId} x1="0" y1="0" x2="0" y2="1" gradientUnits="objectBoundingBox">
              <stop offset="0%" stopColor={COR_MENSAL} stopOpacity={mensal ? ".36" : ".75"} />
              <stop offset="100%" stopColor="#286d65" stopOpacity={mensal ? ".23" : ".64"} />
            </linearGradient>
          </defs>
          <text x={esquerda} y={12} fill="#f6aa4b" fontSize={compacto ? 9 : 11} fontWeight="600">Acumulado</text>
          <text x={direita} y={12} fill={COR_MENSAL} fontSize={compacto ? 9 : 11} fontWeight="600" textAnchor="end">Por {unidade}</text>
          {marcas.map(valor => (
            <g key={valor}>
              <line x1={esquerda} x2={direita} y1={y(valor)} y2={y(valor)} stroke="rgba(255,255,255,.09)" strokeDasharray="4 4" />
              <text x={esquerda - 8} y={y(valor) + 4} fill="#c7a371" textAnchor="end" fontSize={fonteEixo}>{valor}</text>
            </g>
          ))}
          {marcasDireita.map(valor => (
            <text key={"escala-barras-" + valor} x={direita + 8} y={yBarra(valor) + 4} fill="#84bfae" textAnchor="start" fontSize={fonteEixo}>{valor}</text>
          ))}
          {/* Primeiro as barras, para que as linhas permaneçam acima delas. */}
          {quantidades.map((valor, i) => valor === null || valor === 0 ? null : (
            <g key={pontos[i].rotulo + "-barra"}>
              <rect x={x(i) - larguraBarra / 2} y={yBarra(valor)} width={larguraBarra} height={base - yBarra(valor)} rx="4" fill={`url(#${gradienteId})`}>
                <title>{pontos[i].rotulo}: {valor} {valor === 1 ? "mandala" : "mandalas"} no {unidade}</title>
              </rect>
            </g>
          ))}
          {pontos.map((p, i) => (
            <text key={p.rotulo} x={x(i)} y={altura - 6} fill={p.atual === null && (!mostrarAnterior || p.anterior === null) ? "#66666d" : "#b5b5bc"} fontSize={fonteX} textAnchor="middle">{p.rotulo}</text>
          ))}
          {mostrarAnterior && (
            <path d={caminho("anterior")} stroke={COR_ANTERIOR} strokeWidth={compacto ? 1.5 : 2.1} strokeDasharray="6 4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          )}
          <path d={caminho("atual")} stroke={COR_ATUAL} strokeWidth={compacto ? 2 : 3} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          {pontos.map((p, i) => {
            const quantidade = quantidades[i];
            const itens: { valor: number; y: number; cor: string; preferencia: number }[] = [];
            if (p.atual !== null) itens.push({ valor: p.atual, y: y(p.atual), cor: "#f6aa4b", preferencia: -11 });
            if (mostrarAnterior && p.anterior !== null) itens.push({ valor: p.anterior, y: y(p.anterior), cor: COR_ANTERIOR, preferencia: 17 });
            if (!mensal && quantidade !== null) itens.push({ valor: quantidade, y: yBarra(quantidade), cor: "#8fe3c6", preferencia: -8 });
            return (
              <g key={p.rotulo + "-vertices"}>
                {mostrarAnterior && p.anterior !== null && (
                  <circle cx={x(i)} cy={y(p.anterior)} r={compacto ? raioVertice : mensal ? 3 : 4.4} fill={COR_ANTERIOR} stroke="#141619" strokeWidth="1.2">
                    <title>{p.rotulo}: {p.anterior} acumuladas no {nomePeriodo} anterior</title>
                  </circle>
                )}
                {p.atual !== null && (
                  <circle cx={x(i)} cy={y(p.atual)} r={mostrarAnterior && p.atual === p.anterior ? Math.min(2.8, raioVertice) : raioVertice} fill={COR_ATUAL} stroke="#141619" strokeWidth={mostrarAnterior && p.atual === p.anterior ? 0 : 1.2}>
                    <title>{p.rotulo}: {p.atual} acumuladas no {nomePeriodo} selecionado</title>
                  </circle>
                )}
                {posicionarRotulosMandalas(itens, topo, base).map((rotulo, indice) => (
                  <text key={indice} x={x(i)} y={rotulo.y} fontSize={fonteValor} fontWeight="700" textAnchor="middle" fill={rotulo.cor} stroke="#111315" strokeWidth={compacto ? 1.8 : 2.8} paintOrder="stroke" pointerEvents="none">{rotulo.valor}</text>
                ))}
              </g>
            );
          })}
        </svg>
      </div>

    </>
  );
}

/* A comparação começa oculta a cada período selecionado. */
function GraficoComLegenda({ comparativo, periodo }: { comparativo: DadosGraficoMandalas; periodo: "mes" | "ano" }) {
  const [mostrarAnterior, setMostrarAnterior] = useState(false);

  return (
    <>
      <div className="mx-auto mb-3 flex max-w-[900px] flex-wrap items-start justify-center gap-x-5 gap-y-2 sm:gap-x-9">
        <div className="text-center">
          <div className="flex items-center justify-center gap-1.5 text-[11px] font-semibold text-[#5dc6a1] sm:text-sm">
            <span className="h-3 w-2.5 shrink-0 rounded-t-sm bg-[#5dc6a1]/70" /> Mandalas por {periodo === "ano" ? "mês" : "dia"}
          </div>
          <p className="mt-0.5 text-[10px] text-white/45 sm:text-xs">{periodo === "ano" ? "Ano selecionado" : "Mês selecionado"}</p>
        </div>
        <div className="text-center">
          <div className="flex items-center justify-center gap-1.5 text-[11px] font-semibold text-[#f0a24a] sm:text-sm">
            <span className="h-[3px] w-4 shrink-0 rounded-full bg-[#e9891d]" /> Acumulado do {periodo === "ano" ? "ano" : "mês"}
          </div>
          <p className="mt-0.5 text-[10px] tabular-nums text-white/55 sm:text-xs">{formatarIntervalo(comparativo.atual)}</p>
        </div>
        <button
          type="button"
          aria-pressed={mostrarAnterior}
          aria-label={(mostrarAnterior ? "Ocultar" : "Mostrar") + " acumulado anterior"}
          title={(mostrarAnterior ? "Ocultar" : "Mostrar") + " comparação com o período anterior"}
          onClick={() => setMostrarAnterior(valor => !valor)}
          className="rounded-md text-center transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e9891d]"
        >
          <span className={`flex items-center justify-center gap-1.5 text-[11px] font-semibold sm:text-sm ${mostrarAnterior ? "text-[#a1a1aa]" : "text-white/35 line-through hover:text-white/60"}`}>
            <span aria-hidden="true" className={`w-4 shrink-0 border-t-2 border-dashed border-[#a1a1aa] ${mostrarAnterior ? "" : "opacity-40"}`} /> Acumulado anterior
          </span>
          <span className={`mt-0.5 block text-[10px] tabular-nums sm:text-xs ${mostrarAnterior ? "text-white/55" : "text-white/30"}`}>{formatarIntervalo(comparativo.anterior)}</span>
        </button>
      </div>

      <GraficoCombinado comparativo={comparativo} periodo={periodo} mostrarAnterior={mostrarAnterior} />
      {periodo === "mes" && mostrarAnterior && !comparativo.pontos.some(ponto => ponto.anterior !== null) && (
        <p className="mt-1 text-center text-xs text-white/45">Sem histórico no período anterior.</p>
      )}
    </>
  );
}

/* =========================================================
   Semana: uma única faixa de dias, sem gráfico de linhas.
   As imagens vêm das conquistas oficiais, não de valores acumulados.
   Dias futuros e anteriores ao histórico ficam visualmente neutros.
========================================================= */
function FaixaMandalas({
  comparativo,
  datasComMandala,
  hoje,
  inicioHistorico,
}: {
  comparativo: ComparativoMandalas;
  datasComMandala: readonly string[];
  hoje: string;
  inicioHistorico: string | null;
}) {
  const intervalo = limitesPeriodo("semana", comparativo.atual.inicio);
  const datas: string[] = [];
  for (let dia = intervalo.inicio; dia <= intervalo.fim; dia = somarDias(dia, 1)) datas.push(dia);
  const conquistadas = new Set(datasComMandala);

  return (
    <div className="mx-auto w-full min-w-0">
      <div
        className="w-full min-w-0"
        aria-label="Mandalas da semana"
      >
        <div
          role="list"
          aria-label="Uma mandala por dia da semana"
          className="mx-auto grid w-full max-w-[540px] grid-cols-7 gap-1 sm:gap-2"
        >
          {datas.map(dia => {
            const futuro = dia > hoje || dia > comparativo.atual.fim;
            const semHistorico = inicioHistorico !== null && dia < inicioHistorico;
            const conquistada = !futuro && !semHistorico && conquistadas.has(dia);
            const atual = dia === hoje;
            const diaSemana = DIAS_SEMANA[new Date(dia + "T00:00:00Z").getUTCDay()];
            const descricao = dia.split("-").reverse().join("/") + " · " +
              (conquistada ? "Mandala conquistada" : futuro ? "Dia futuro" : semHistorico ? "Sem histórico" : atual ? "Hoje, ainda sem mandala" : "Sem mandala");
            const fundo = conquistada
              ? "bg-[linear-gradient(150deg,#163a47,#10222a)] border-[#4595a8]/65 shadow-[inset_0_0_10px_rgba(59,162,187,.17)]"
              : futuro || semHistorico
                ? "bg-[#101417] border-white/[0.06] text-white/35"
                : "bg-[#111a1e] border-white/10";
            return (
              <div
                key={dia}
                role="listitem"
                aria-label={descricao}
                title={descricao}
                className="min-w-0 text-center"
              >
                <span className="mb-1 block text-[9px] font-medium leading-none text-white/45 sm:text-[10px]">
                  {diaSemana}
                </span>
                <div className={`flex items-center justify-start gap-0.5 rounded-lg border px-0.5 py-1 flex-col h-[53px] sm:h-[64px] ${fundo} ${atual ? "!border-[#e6b73f] ring-1 ring-[#e6b73f]/30" : ""}`}>
                  <span className={`text-[11px] font-extrabold leading-none tabular-nums sm:text-xs ${futuro || semHistorico ? "text-white/30" : "text-white/90"}`}>{Number(dia.slice(8, 10))}</span>
                  {conquistada && (
                    <img
                      src={IMAGEM_MANDALA}
                      alt=""
                      className="mt-0.5 h-6 w-6 shrink-0 object-contain drop-shadow-[0_0_5px_rgba(255,196,46,.28)] sm:h-8 sm:w-8"
                      draggable={false}
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default function EvolucaoMandalasChart({ periodo, comparativo, datasComMandala, hoje, inicioHistorico, status, onTentarNovamente, calendarioDisponivel, onAbrirCalendario }: Props) {
  // Dias do intervalo selecionado que já fazem parte do histórico.
  const inicioDias = comparativo && inicioHistorico && inicioHistorico > comparativo.atual.inicio
    ? inicioHistorico : comparativo?.atual.inicio;
  const diasTranscorridos = comparativo && inicioDias
    ? Math.max(0, Math.round((Date.parse(comparativo.atual.fim + "T00:00:00Z") - Date.parse(inicioDias + "T00:00:00Z")) / 86_400_000) + 1)
    : 0;
  const comparativoGrafico = comparativo && periodo === "mes"
    ? obterComparativoMensalDiario(comparativo, datasComMandala, hoje, inicioHistorico)
    : comparativo;
  const evolucao = comparativo?.evolucaoPercentual ?? null;
  const variacaoCor = evolucao === null || evolucao === 0 ? "text-white/60" : evolucao > 0 ? "text-[#5dc6a1]" : "text-[#ed7676]";

  return (
    <section className="bravoo-painel-mandalas mb-4 rounded-[24px] border border-white/10 bg-gradient-to-br from-[#17191b] via-[#101214] to-[#17130f] p-3 shadow-[0_12px_35px_rgba(0,0,0,.32)] sm:mb-5 sm:p-5">
      {/* O cabeçalho também preserva o acesso ao antigo calendário de conquistas. */}
      <h2 className="mb-3 flex justify-center text-center text-base font-extrabold text-white sm:mb-4 sm:text-xl">
        <button
          type="button"
          onClick={onAbrirCalendario}
          disabled={!calendarioDisponivel || !onAbrirCalendario}
          title={calendarioDisponivel ? "Abrir calendário de mandalas" : undefined}
          aria-label="Evolução de Mandalas — abrir calendário de conquistas"
          className="inline-flex items-center justify-center gap-2 rounded-lg px-1 text-white transition enabled:hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5dc6a1] sm:gap-3"
        >
          <img
            src={IMAGEM_MANDALA}
            alt=""
            className="h-10 w-10 shrink-0 object-contain drop-shadow-[0_0_9px_rgba(255,196,46,.38)] sm:h-12 sm:w-12"
            draggable={false}
          />
          <span>Evolução de Mandalas</span>
        </button>
      </h2>

      {status === "carregando" ? (
        <div className={`flex items-center justify-center text-sm text-white/55 ${periodo !== "semana" ? "min-h-[240px]" : "min-h-[100px]"}`} role="status">Carregando histórico…</div>
      ) : status === "erro" || !comparativo ? (
        <div className={`flex flex-col items-center justify-center gap-3 text-sm text-white/70 ${periodo !== "semana" ? "min-h-[200px]" : "min-h-[100px]"}`}>
          <p role="alert">Não foi possível carregar o histórico de mandalas.</p>
          <button type="button" onClick={onTentarNovamente} className="font-bold text-[#e9891d] underline underline-offset-2">Tentar novamente</button>
        </div>
      ) : (
        <>
          {periodo !== "semana" && comparativoGrafico ? (
            <GraficoComLegenda
              key={periodo + ":" + comparativoGrafico.atual.inicio}
              comparativo={comparativoGrafico}
              periodo={periodo}
            />
          ) : (
            <FaixaMandalas
              comparativo={comparativo}
              datasComMandala={datasComMandala}
              hoje={hoje}
              inicioHistorico={inicioHistorico}
            />
          )}

          {/* Em todos os períodos, primeiro as conquistas e depois os dias. */}
          <div className={`mx-auto mt-3 grid w-full divide-x divide-white/10 border-t border-white/10 pt-2.5 text-center sm:mt-4 sm:pt-3 ${periodo === "ano" ? "max-w-[830px] grid-cols-2 gap-y-4 sm:grid-cols-4" : "max-w-[285px] grid-cols-2"}`}>
            <div className="min-w-0 px-2">
              <p className="text-[10px] text-white/55 sm:text-xs">Mandalas</p>
              <strong className="text-xl font-black tabular-nums text-[#e9891d] sm:text-2xl">{comparativo.totalAtual ?? "—"}</strong>
            </div>
            <div className="min-w-0 px-2">
              <p className="text-[10px] text-white/55 sm:text-xs">Dias</p>
              <strong className="text-xl font-black tabular-nums text-white/90 sm:text-2xl">{diasTranscorridos}</strong>
            </div>
            {periodo === "ano" && (
              <>
                <div className="min-w-0 px-2">
                  <p className="text-[10px] text-white/55 sm:text-xs">Anterior</p>
                  <strong className="text-xl font-black tabular-nums text-[#a1a1aa] sm:text-2xl">{comparativo.totalAnterior ?? "—"}</strong>
                </div>
                <div className="min-w-0 px-2">
                  <p className="text-[10px] text-white/55 sm:text-xs">Evolução</p>
                  <strong className={`text-xl font-black tabular-nums sm:text-2xl ${variacaoCor}`}>{evolucao === null ? "—" : formatarPercentual(evolucao)}</strong>
                </div>
              </>
            )}
          </div>

          {periodo === "ano" && (
            <>
              {comparativo.totalAnterior === null ? (
                <p className="mt-3 text-center text-xs text-white/50">Ainda não há histórico para comparar com o período anterior.</p>
              ) : comparativo.historicoParcial ? (
                <p className="mt-3 text-center text-xs text-white/50">Histórico parcial a partir do cadastro ou primeiro registro. Sem comparação percentual.</p>
              ) : comparativo.totalAnterior === 0 ? (
                <p className="mt-3 text-center text-xs text-white/50">Não houve mandalas no período anterior; não há base para calcular a variação percentual.</p>
              ) : comparativo.duracoesDiferentes ? (
                <p className="mt-3 text-center text-xs text-white/50">Comparação de totais; os períodos têm quantidades de dias diferentes.</p>
              ) : null}
            </>
          )}
        </>
      )}
    </section>
  );
}
