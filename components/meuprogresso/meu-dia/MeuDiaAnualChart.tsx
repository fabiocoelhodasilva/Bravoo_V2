"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { LinhaRelatorio, RelatorioMeuDia } from "@/lib/meuprogresso/meu-dia-progresso";

/* =========================================================
   Gráfico anual por grupo de tarefas.
   Cada série utiliza o percentual oficial calculado por mês.
   Não liga meses sem programação, futuros ou com histórico parcial.
========================================================= */

const LIMITE_INICIAL = 3;
const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const CORES = [
  "#F5A345", "#5DC6A1", "#66B7F2", "#B486EE", "#F28DAD", "#E8CF73",
  "#5DDCE3", "#EF7777", "#A8C971", "#D5A995", "#CCD0D8", "#8296F0",
];

type Props = {
  titulo: string;
  linhas: LinhaRelatorio[];
  meses: RelatorioMeuDia["meses"];
  onSelecionarMes: (inicio: string) => void;
};

type Serie = {
  id: string;
  rotulo: string;
  linha: LinhaRelatorio;
  cor: string;
  tracejado: string | undefined;
};

type RotuloPonto = {
  chave: string;
  x: number;
  y: number;
  texto: string;
  cor: string;
};

function formatarPercentual(valor: number): string {
  return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(valor) + "%";
}

function caminhoSerie(
  serie: Serie,
  x: (i: number) => number,
  y: (valor: number) => number
): string {
  let iniciou = false;
  return serie.linha.meses.map((mes, i) => {
    const valor = mes.futuro ? null : mes.resumo.percentual;
    if (valor === null) {
      iniciou = false;
      return "";
    }
    const comando = iniciou ? "L" : "M";
    iniciou = true;
    return comando + x(i) + " " + y(valor);
  }).join(" ");
}

/**
 * Percentuais nos vértices sempre que houver espaço legível.
 * Se duas tarefas coincidirem no mesmo mês/valor, evitamos repetir
 * rótulos idênticos. Os valores exatos de todas permanecem disponíveis
 * ao selecionar o mês (inclusive com o total realizado/avaliado).
 */
function posicionarRotulos(
  series: Serie[],
  x: (i: number) => number,
  y: (valor: number) => number,
  largura: number,
  altura: number,
  fonte: number,
  margemEsquerda: number
): RotuloPonto[] {
  const usados: { esquerda: number; direita: number; topo: number; base: number }[] = [];
  const vistos = new Set<string>();
  const rotulos: RotuloPonto[] = [];
  for (const serie of series) {
    serie.linha.meses.forEach((mes, i) => {
      const valor = mes.futuro ? null : mes.resumo.percentual;
      if (valor === null) return;
      const texto = formatarPercentual(valor);
      const chave = i + ":" + texto;
      if (vistos.has(chave)) return;
      const px = x(i);
      const py = y(valor);
      const fator = fonte / 10.5;
      const metade = texto.length * 3.25 * fator + 2;
      for (const deslocamento of [-10, 18, -25, 32]) {
        const posY = py + deslocamento * fator;
        const caixa = { esquerda: px - metade, direita: px + metade, topo: posY - 11 * fator, base: posY + 3 };
        if (caixa.esquerda < margemEsquerda - 20 || caixa.direita > largura - 3 || caixa.topo < 2 || caixa.base > altura - 28) continue;
        const sobrepoe = usados.some(r =>
          caixa.esquerda < r.direita + 3 && caixa.direita + 3 > r.esquerda &&
          caixa.topo < r.base + 2 && caixa.base + 2 > r.topo
        );
        if (sobrepoe) continue;
        usados.push(caixa);
        vistos.add(chave);
        rotulos.push({ chave: serie.id + ":" + i, x: px, y: posY, texto, cor: serie.cor });
        break;
      }
    });
  }
  return rotulos;
}

function descricaoMes(serie: Serie, i: number): string {
  const mes = serie.linha.meses[i];
  if (!mes || mes.futuro) return "Mês futuro";
  const resumo = mes.resumo;
  if (resumo.parcial) return "Histórico parcial";
  if (resumo.percentual === null) return resumo.emAberto > 0 ? "Em aberto" : "Sem programação";
  return formatarPercentual(resumo.percentual) + " · " + resumo.realizadas + "/" + resumo.avaliadas;
}

export default function MeuDiaAnualChart({ titulo, linhas, meses, onSelecionarMes }: Props) {
  // As séries já chegam em ordem decrescente de constância anual.
  // Por padrão, mostra as três primeiras; guarda apenas escolhas explícitas.
  const [visibilidade, setVisibilidade] = useState<Record<string, boolean>>({});
  const [mesSelecionado, setMesSelecionado] = useState<number | null>(null);
  const [larguraDisponivel, setLarguraDisponivel] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const graficoId = useId();

  const series = useMemo<Serie[]>(() => linhas.map((linha, i) => {
    const duplicado = linhas.some(outra => outra.tarefa.id !== linha.tarefa.id && outra.tarefa.titulo === linha.tarefa.titulo);
    const inicio = linha.tarefa.data_inicio?.split("-").reverse().join("/");
    return {
      id: linha.tarefa.id,
      rotulo: linha.tarefa.titulo + (duplicado && inicio ? " · " + inicio : ""),
      linha,
      cor: CORES[i % CORES.length],
      tracejado: i >= CORES.length ? (Math.floor(i / CORES.length) % 2 === 1 ? "6 4" : "2 4") : undefined,
    };
  }), [linhas]);

  const visiveis = useMemo(() => series.filter((serie, i) =>
    visibilidade[serie.id] ?? (i < LIMITE_INICIAL)
  ), [series, visibilidade]);
  const idsVisiveis = useMemo(() => new Set(visiveis.map(serie => serie.id)), [visiveis]);
  const quantidadeOcultas = series.length - visiveis.length;
  const temSeries = series.length > 0;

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
  }, [temSeries]);

  function alternarSerie(id: string) {
    const indice = series.findIndex(serie => serie.id === id);
    if (indice < 0) return;
    setVisibilidade(anterior => ({
      ...anterior,
      [id]: !(anterior[id] ?? (indice < LIMITE_INICIAL)),
    }));
  }

  function mostrarTodas() {
    setVisibilidade(Object.fromEntries(series.map(serie => [serie.id, true])));
  }

  // Usa o espaço real, sem uma largura mínima que esconda novembro/dezembro.
  const largura = larguraDisponivel || 684;
  const compacto = largura < 684;
  const altura = compacto ? 230 : largura >= 768 ? 280 : 252;
  const esquerda = compacto ? 36 : 54;
  const direita = compacto ? 22 : 29;
  const topo = compacto ? 29 : 35;
  const base = altura - (compacto ? 35 : 42);
  const fonteRotulo = compacto ? 8.5 : 10.5;
  const passoX = (largura - esquerda - direita) / 11;
  const x = (i: number) => esquerda + passoX * i;
  const y = (valor: number) => base - valor / 100 * (base - topo);
  const rotulos = posicionarRotulos(visiveis, x, y, largura, altura, fonteRotulo, esquerda);
  const temPontos = visiveis.some(serie => serie.linha.meses.some(mes => !mes.futuro && mes.resumo.percentual !== null));
  const mesDetalhe = mesSelecionado !== null ? meses[mesSelecionado] : undefined;
  const indiceDetalhe = mesDetalhe && !mesDetalhe.futuro ? mesSelecionado : null;

  return (
    <section className="bravoo-painel-tarefas-anuais min-w-0 rounded-[20px] border border-white/[0.11] bg-[#131619] px-3 py-4 sm:px-5 sm:py-5">
      <h3 className="text-center text-sm font-extrabold text-white/90 sm:text-lg">{titulo}</h3>

      {series.length === 0 ? (
        <p className="py-8 text-center text-xs text-white/45 sm:text-sm">Nenhuma tarefa neste grupo no período.</p>
      ) : (
        <>
          {/* Legenda clicável. Mesmo ocultas, as tarefas continuam disponíveis. */}
          <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5 sm:mt-4 sm:gap-2" role="group" aria-label={"Tarefas exibidas em " + titulo}>
            {series.map(serie => {
              const ativa = idsVisiveis.has(serie.id);
              return (
                <button
                  key={serie.id}
                  type="button"
                  aria-pressed={ativa}
                  aria-label={(ativa ? "Ocultar " : "Mostrar ") + serie.rotulo}
                  title={(ativa ? "Ocultar " : "Mostrar ") + serie.rotulo + " · " + serie.linha.frequenciaTexto}
                  onClick={() => alternarSerie(serie.id)}
                  className={`flex max-w-full items-center gap-1.5 rounded-lg border px-2 py-1.5 text-left text-[10px] font-medium leading-tight transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e9891d] sm:px-2.5 sm:text-xs ${ativa ? "border-white/15 bg-white/[0.04] text-white/90 hover:bg-white/[0.09]" : "border-white/[0.05] bg-transparent text-white/35 line-through hover:text-white/60"}`}
                >
                  <span aria-hidden="true" className="h-[8px] w-[8px] shrink-0 rounded-full" style={{ backgroundColor: serie.cor, opacity: ativa ? 1 : 0.35 }} />
                  <span className="min-w-0 break-words">{serie.rotulo}</span>
                </button>
              );
            })}
            {quantidadeOcultas > 0 && (
              <button type="button" onClick={mostrarTodas} className="px-2 py-1.5 text-[10px] font-semibold text-[#e9891d] underline-offset-2 hover:underline sm:text-xs">Mostrar todas</button>
            )}
          </div>

          <div ref={containerRef} className="mt-3 w-full min-w-0 pb-1 sm:mt-4">
            <svg width={largura} height={altura} viewBox={`0 0 ${largura} ${altura}`} className="block h-auto w-full max-w-full" role="group" aria-labelledby={graficoId}>
              <title id={graficoId}>{titulo} · Percentual de cumprimento por mês</title>
              {[0, 25, 50, 75, 100].map(valor => (
                <g key={valor} aria-hidden="true">
                  <line x1={esquerda} x2={largura - direita} y1={y(valor)} y2={y(valor)} stroke="rgba(255,255,255,.10)" strokeDasharray="4 4" />
                  <text x={esquerda - 7} y={y(valor) + 4} fontSize={compacto ? 9 : 11} fill="#9a9aa3" textAnchor="end">{valor}%</text>
                </g>
              ))}

              {indiceDetalhe !== null && (
                <line x1={x(indiceDetalhe)} x2={x(indiceDetalhe)} y1={topo - 9} y2={base + 5} stroke="#e9891d" strokeDasharray="3 4" strokeOpacity=".55" />
              )}

              {/* As linhas são desenhadas antes dos marcadores. */}
              {visiveis.map(serie => (
                <path key={serie.id} d={caminhoSerie(serie, x, y)} fill="none" stroke={serie.cor} strokeWidth={compacto ? 1.7 : 2.4} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={serie.tracejado} />
              ))}
              {visiveis.map(serie => (
                <g key={serie.id + ":vertices"}>
                  {serie.linha.meses.map((mes, i) => {
                    const valor = mes.futuro ? null : mes.resumo.percentual;
                    if (valor === null) return null;
                    return (
                      <circle key={mes.inicio} cx={x(i)} cy={y(valor)} r={compacto ? 2.8 : 3.8} fill={serie.cor} stroke="#131619" strokeWidth="1">
                        <title>{serie.rotulo + " · " + MESES[i] + " · " + descricaoMes(serie, i)}</title>
                      </circle>
                    );
                  })}
                </g>
              ))}

              {rotulos.map(rotulo => (
                <text key={rotulo.chave} x={rotulo.x} y={rotulo.y} fill={rotulo.cor} stroke="#131619" strokeWidth={compacto ? 1.7 : 2.5} paintOrder="stroke" fontSize={fonteRotulo} fontWeight="700" textAnchor="middle" aria-hidden="true" pointerEvents="none">{rotulo.texto}</text>
              ))}

              {!temPontos && (
                <text x={largura / 2} y={altura / 2} fill="#aaaab0" fontSize={compacto ? 9 : 12} textAnchor="middle">
                  {visiveis.length === 0 ? "Selecione uma tarefa na legenda." : "Sem percentuais para exibir no período."}
                </text>
              )}

              {/* Seleção acessível de qualquer mês, sem mudar o gráfico por hover. */}
              {meses.map((mes, i) => {
                const ativo = indiceDetalhe === i;
                const x1 = Math.max(esquerda - 5, x(i) - passoX / 2);
                const x2 = Math.min(largura - direita + 5, x(i) + passoX / 2);
                return (
                  <g key={mes.inicio} role={mes.futuro ? undefined : "button"} tabIndex={mes.futuro ? -1 : 0} aria-label={mes.futuro ? undefined : "Ver percentuais de " + MESES[i]} aria-pressed={mes.futuro ? undefined : ativo}
                    className={mes.futuro ? "" : "cursor-pointer focus-visible:outline-none focus-visible:[&>text]:fill-[#e9891d]"}
                    onClick={() => { if (!mes.futuro) setMesSelecionado(anterior => anterior === i ? null : i); }}
                    onKeyDown={event => {
                      if (!mes.futuro && (event.key === "Enter" || event.key === " ")) {
                        event.preventDefault();
                        setMesSelecionado(anterior => anterior === i ? null : i);
                      }
                    }}
                  >
                    <rect x={x1} y={topo - 12} width={x2 - x1} height={altura - topo + 12} fill="transparent" />
                    <text x={x(i)} y={altura - 8} fontSize={compacto ? 9 : 12} fontWeight={ativo ? "700" : "500"} fill={mes.futuro ? "#66666c" : ativo ? "#e9891d" : "#b9b9bf"} textAnchor="middle">{MESES[i]}</text>
                  </g>
                );
              })}
            </svg>
          </div>



          {/* Detalhe opcional: resolve cruzamentos e coincidências entre linhas. */}
          {indiceDetalhe !== null && mesDetalhe && (
            <div className="mt-3 rounded-xl border border-white/10 bg-black/20 p-3 sm:mt-4 sm:p-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-[#e9891d]">{MESES[indiceDetalhe]} de {mesDetalhe.inicio.slice(0, 4)}</h4>
                <button type="button" aria-label="Fechar detalhe do mês" onClick={() => setMesSelecionado(null)} className="text-xl leading-none text-[#e9891d]">×</button>
              </div>
              <div className="grid gap-x-5 gap-y-2 sm:grid-cols-2">
                {visiveis.map(serie => (
                  <div key={serie.id} className="flex items-start gap-2 text-xs">
                    <span className="mt-1 h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: serie.cor }} />
                    <span className="min-w-0 flex-1 break-words text-white/80">{serie.rotulo}</span>
                    <span className="shrink-0 text-right font-semibold tabular-nums text-white/75">{descricaoMes(serie, indiceDetalhe)}</span>
                  </div>
                ))}
                {visiveis.length === 0 && <p className="text-xs text-white/45">Selecione uma tarefa na legenda.</p>}
              </div>
              <button type="button" onClick={() => onSelecionarMes(mesDetalhe.inicio)} className="mt-3 text-xs font-semibold text-[#e9891d] underline-offset-2 hover:underline">Ver dias do mês →</button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
