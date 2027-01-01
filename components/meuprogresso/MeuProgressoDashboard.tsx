"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase/client";
import BotaoVoltar from "@/components/ui/BotaoVoltar";
import CalendarioMandalasPanel from "@/components/gamification/CalendarioMandalasPanel";
import { useHistoricoMandalas } from "@/lib/gamificacao/geral/use-historico-mandalas";
import EvolucaoMandalasChart from "./conquistas/EvolucaoMandalasChart";
import MeuDiaProgressoPanel from "./meu-dia/MeuDiaProgressoPanel";
import {
  calcularComparativoMandalas,
  inicioPeriodo,
  intervaloSelecionado,
  limitesPeriodo,
  moverPeriodo,
  obterInicioHistorico,
  rotuloPeriodo,
  somarDias,
  type PeriodoProgresso,
} from "@/lib/meuprogresso/evolucao-mandalas";

type AreaProgresso = {
  id: string;
  nome: string;
  cor: string;
  joias: number;
};

type RegistroJoia = {
  materia_id: string;
  data_conquista: string;
};

const TAMANHO_PAGINA = 500;
const EVENTO_JOIA_CONQUISTADA = "bravoo:joia-conquistada";

const AREAS = [
  {
    id: "7f5e2d41-9c84-4d2a-b8c1-1f4e8a6b7001",
    nome: "Minha Jornada",
    cor: "#f39a28",
  },
  {
    id: "a9f1c2b3-7e44-4d11-9f6a-3c2b8e7d1111",
    nome: "Espiritual",
    cor: "#ed4e59",
  },
  {
    id: "d366c6de-2345-4bb2-ac1f-a88747a2248d",
    nome: "Geografia",
    cor: "#28a9e0",
  },
  {
    id: "24b7c418-81b4-47c2-b96f-f051786fa187",
    nome: "Matemática",
    cor: "#2bd1a0",
  },
  {
    id: "c9b9d5e2-3d8b-4d75-8c3d-6d2b7f9a4c11",
    nome: "Virtudes",
    cor: "#bd66ed",
  },
] as const;

function GraficoBarras({
  areas,
  maximoJoias,
  periodo,
}: {
  areas: AreaProgresso[];
  maximoJoias: number;
  periodo: PeriodoProgresso;
}) {
  const alturaMaximaBarra = 88;
  const nomePeriodo = periodo === "semana" ? "semana selecionada" : periodo === "mes" ? "mês selecionado" : "ano selecionado";

  return (
    <div
      role="img"
      aria-label={`Gráfico de barras com as joias conquistadas nas cinco áreas no período: ${nomePeriodo}. ${areas
        .map((area) => `${area.nome}: ${area.joias}`)
        .join(", ")}.`}
      className="mx-auto w-full max-w-[900px] px-1 pt-5 sm:px-3 sm:pt-7"
    >
      {/* Área do gráfico: as linhas de referência ajudam a comparar as alturas. */}
      <div className="relative h-[220px] sm:h-[252px]">
        {[0, 25, 50, 75, 100].map((posicao) => (
          <div
            key={posicao}
            aria-hidden="true"
            className="pointer-events-none absolute left-0 right-0 border-t border-white/[0.08]"
            style={{ bottom: `${posicao}%` }}
          />
        ))}

        <div className="relative z-10 grid h-full grid-cols-5 gap-1 sm:gap-3">
          {AREAS.map((configuracao) => {
            const area = areas.find((item) => item.id === configuracao.id);
            const quantidade = area?.joias ?? 0;
            const alturaBarra =
              (Math.min(quantidade, maximoJoias) / Math.max(1, maximoJoias)) *
              alturaMaximaBarra;

            return (
              <div key={configuracao.id} className="relative h-full min-w-0">
                <span
                  aria-hidden="true"
                  className="absolute left-1/2 z-20 -translate-x-1/2 text-sm font-extrabold leading-none text-white sm:text-base"
                  style={{ bottom: `calc(${alturaBarra}% + 9px)` }}
                >
                  {quantidade}
                </span>
                <div
                  aria-hidden="true"
                  className="absolute bottom-0 left-1/2 w-7 -translate-x-1/2 rounded-t-lg shadow-[0_0_18px_rgba(255,255,255,0.08)] sm:w-10 xl:w-12"
                  style={{
                    height: `${alturaBarra}%`,
                    background: `linear-gradient(180deg, ${configuracao.cor}, ${configuracao.cor}cc)`,
                    boxShadow: `0 0 18px ${configuracao.cor}35`,
                  }}
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Rótulos em cinco colunas; no celular, nomes longos quebram em duas linhas. */}
      <div className="mt-3 grid grid-cols-5 gap-1 sm:gap-3">
        {AREAS.map((area) => (
          <div
            key={area.id}
            className="min-w-0 break-words text-center text-[0.62rem] font-bold leading-tight text-white/90 sm:text-sm"
          >
            {area.nome}
          </div>
        ))}
      </div>

    </div>
  );
}

/* =========================================================
   Dados de joias para o gráfico de barras original.
   Usa timestamp sem fuso local e paginação para temporadas inteiras.
========================================================= */
async function buscarJoiasPeriodo(perfilId: string, inicio: string, fim: string): Promise<RegistroJoia[]> {
  const registros: RegistroJoia[] = [];
  for (let pagina = 0; ; pagina += TAMANHO_PAGINA) {
    const { data, error } = await supabase
      .from("next_joias_usuario")
      .select("materia_id, data_conquista")
      .eq("usuario_id", perfilId)
      .in("materia_id", AREAS.map((area) => area.id))
      .gte("data_conquista", inicio + " 00:00:00")
      .lt("data_conquista", somarDias(fim, 1) + " 00:00:00")
      .order("data_conquista", { ascending: true })
      .order("materia_id", { ascending: true })
      .range(pagina, pagina + TAMANHO_PAGINA - 1);

    if (error) throw error;
    if (!Array.isArray(data)) throw new Error("Resposta de joias inválida.");
    registros.push(...(data as RegistroJoia[]));
    if (data.length < TAMANHO_PAGINA) return registros;
  }
}

type DadosJoias =
  | { chave: string; status: "carregando" | "erro" }
  | { chave: string; status: "carregado"; registros: RegistroJoia[] };

type Cadastro =
  | { status: "carregando" | "erro" }
  | { status: "carregado"; criadoEm: string | null };

/* =========================================================
   O painel é reiniciado ao mudar de perfil, evitando exibir
   números ou calendários de um dependente para outro.
========================================================= */
export default function MeuProgressoDashboard() {
  const { perfilAtivoId } = useAuth();

  if (!perfilAtivoId) {
    return (
      <main className="min-h-[calc(100dvh-64px)] bg-black px-4 pt-12 text-center text-white">
        <h1 className="text-xl font-extrabold text-[#e9891d] sm:text-4xl">Meu Progresso</h1>
        <p className="my-8 text-sm text-white/60">Selecione um perfil para visualizar o progresso.</p>
        <BotaoVoltar />
      </main>
    );
  }

  return (
    <div className="w-full min-w-0">
      {/* Apenas celulares em modo retrato: mantém os filtros e relatórios montados. */}
      <style>{`
        #bravoo-progresso-retrato {
          display: none;
        }
        /* Celular deitado: recupera a largura consumida pelas margens
           dos cartões aninhados, sem alterar o desktop. */
        @media (orientation: landscape) and (max-height: 600px) and (any-pointer: coarse) {
          #bravoo-progresso-conteudo .bravoo-progresso-main {
            /* HeaderInterno é fixo e ocupa 48px no topo.
               Reserva mais 6px para que o seletor fique abaixo dele. */
            padding: 54px 8px 16px;
          }
          #bravoo-progresso-conteudo .bravoo-progresso-main > div > header h1 {
            font-size: 24px;
          }
          #bravoo-progresso-conteudo .bravoo-progresso-secao {
            padding: 6px;
            border-radius: 16px;
          }
          #bravoo-progresso-conteudo .bravoo-painel-mandalas,
          #bravoo-progresso-conteudo .bravoo-painel-joias,
          #bravoo-progresso-conteudo .bravoo-painel-meu-dia {
            padding: 8px;
            border-radius: 16px;
          }
          #bravoo-progresso-conteudo .bravoo-painel-tarefas-anuais {
            padding: 8px 6px;
            border-radius: 12px;
          }
        }
        @media (max-width: 767px) and (orientation: portrait) and (any-pointer: coarse) {
          #bravoo-progresso-retrato {
            display: flex;
          }
          #bravoo-progresso-conteudo {
            display: none;
          }
        }
      `}</style>

      <main
        id="bravoo-progresso-retrato"
        aria-labelledby="bravoo-progresso-girar-titulo"
        className="min-h-[calc(100dvh-64px)] flex-col items-center justify-center bg-black px-6 py-8 text-center text-white"
      >
        <div aria-hidden="true" className="relative mb-6 flex h-20 w-28 items-center justify-center">
          <span className="relative flex h-10 w-[72px] items-center justify-end rounded-[9px] border-2 border-[#e9891d] bg-[#e9891d]/10 px-1.5 shadow-[0_0_24px_rgba(233,137,29,.18)]">
            <span className="h-3 w-0.5 rounded-full bg-[#e9891d]" />
          </span>
          <span className="absolute right-0 top-0 text-3xl leading-none text-[#e9891d]">↻</span>
        </div>
        <h1 id="bravoo-progresso-girar-titulo" className="text-2xl font-extrabold text-[#e9891d]">
          Gire o celular
        </h1>
        <p className="mt-3 max-w-xs text-sm leading-relaxed text-white/85">
          Para visualizar os relatórios, coloque o celular na horizontal.
        </p>
        <p className="mt-3 max-w-xs text-xs leading-relaxed text-white/50">
          Se a tela não girar, ative a rotação automática do aparelho.
        </p>
        <BotaoVoltar />
      </main>

      <div id="bravoo-progresso-conteudo" className="w-full min-w-0">
        <MeuProgressoPerfil key={perfilAtivoId} perfilId={perfilAtivoId} />
      </div>
    </div>
  );
}

function MeuProgressoPerfil({ perfilId }: { perfilId: string }) {
  const { hojeIso, historico, recarregar } = useHistoricoMandalas(perfilId);
  const [periodo, setPeriodo] = useState<PeriodoProgresso>("ano");
  const [referenciaAnterior, setReferenciaAnterior] = useState<string | null>(null);
  const [cadastro, setCadastro] = useState<Cadastro>({ status: "carregando" });
  const [tentativaCadastro, setTentativaCadastro] = useState(0);
  const [dadosJoias, setDadosJoias] = useState<DadosJoias | null>(null);
  const [tentativaJoias, setTentativaJoias] = useState(0);
  const [mostrarAvisoDesenvolvimento, setMostrarAvisoDesenvolvimento] = useState(false);
  const avisoTimerRef = useRef<number | null>(null);
  const [mostrarCalendarioMandalas, setMostrarCalendarioMandalas] = useState(false);

  const referencia = referenciaAnterior && referenciaAnterior < hojeIso ? referenciaAnterior : hojeIso;
  const intervalo = useMemo(() => intervaloSelecionado(periodo, referencia, hojeIso), [periodo, referencia, hojeIso]);
  const { inicio: inicioIso, fim: fimIso } = intervalo;
  const chaveJoias = perfilId + ":" + inicioIso + ":" + fimIso;

  /* Data de criação: distingue ausência de histórico de zero conquistas. */
  useEffect(() => {
    let cancelado = false;
    setCadastro({ status: "carregando" });

    async function consultarCadastro() {
      try {
        const { data, error } = await supabase
          .from("usuarios_next")
          .select("criado_em")
          .eq("id", perfilId)
          .single();
        if (error || !data) throw error ?? new Error("Perfil não encontrado.");
        if (!cancelado) setCadastro({ status: "carregado", criadoEm: data.criado_em ?? null });
      } catch (error) {
        if (cancelado) return;
        console.error("Erro ao carregar data do perfil:", error);
        setCadastro({ status: "erro" });
      }
    }

    void consultarCadastro();
    return () => { cancelado = true; };
  }, [perfilId, tentativaCadastro]);

  /* Atualiza o gráfico de joias sem reutilizar dados de outro período. */
  useEffect(() => {
    let cancelado = false;
    let versao = 0;
    let timer: number | undefined;

    async function carregar() {
      const atual = ++versao;
      setDadosJoias({ chave: chaveJoias, status: "carregando" });
      try {
        const registros = await buscarJoiasPeriodo(perfilId, inicioIso, fimIso);
        if (!cancelado && atual === versao) setDadosJoias({ chave: chaveJoias, status: "carregado", registros });
      } catch (error) {
        if (cancelado || atual !== versao) return;
        console.error("Erro ao carregar joias do progresso:", error);
        setDadosJoias({ chave: chaveJoias, status: "erro" });
      }
    }

    function atualizar() {
      versao += 1;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void carregar(), 150);
    }

    void carregar();
    window.addEventListener("focus", atualizar);
    window.addEventListener(EVENTO_JOIA_CONQUISTADA, atualizar);
    return () => {
      cancelado = true;
      window.clearTimeout(timer);
      window.removeEventListener("focus", atualizar);
      window.removeEventListener(EVENTO_JOIA_CONQUISTADA, atualizar);
    };
  }, [perfilId, inicioIso, fimIso, chaveJoias, tentativaJoias]);

  const inicioHistorico = useMemo(() => {
    if (historico.status !== "carregado" || cadastro.status !== "carregado") return null;
    return obterInicioHistorico(cadastro.criadoEm, historico.datasComMandala, hojeIso);
  }, [historico, cadastro, hojeIso]);

  const comparativo = useMemo(() => {
    if (historico.status !== "carregado" || !inicioHistorico) return null;
    return calcularComparativoMandalas(historico.datasComMandala, periodo, referencia, hojeIso, inicioHistorico);
  }, [historico, periodo, referencia, hojeIso, inicioHistorico]);

  const statusComparativo = historico.status === "erro" || cadastro.status === "erro"
    ? "erro" : comparativo ? "carregado" : "carregando";

  const periodoAtual = inicioPeriodo(periodo, hojeIso);
  const periodoSelecionado = inicioPeriodo(periodo, referencia);
  const referenciaPrevia = moverPeriodo(periodo, referencia, -1);
  const podeVoltar = !!inicioHistorico && limitesPeriodo(periodo, referenciaPrevia).fim >= inicioHistorico;
  const podeAvancar = periodoSelecionado < periodoAtual;

  function alterarPeriodo(novo: PeriodoProgresso) {
    setPeriodo(novo);
    setReferenciaAnterior(null);
  }

  function navegar(direcao: -1 | 1) {
    if (direcao === -1 && !podeVoltar) return;
    if (direcao === 1 && !podeAvancar) return;
    const novo = moverPeriodo(periodo, referencia, direcao);
    setReferenciaAnterior(novo >= periodoAtual ? null : novo);
  }

  function tentarMandalasNovamente() {
    recarregar();
    setTentativaCadastro((valor) => valor + 1);
  }

  const joiasAtuais = dadosJoias?.chave === chaveJoias ? dadosJoias : null;
  const carregandoJoias = !joiasAtuais || joiasAtuais.status === "carregando";
  const erroJoias = joiasAtuais?.status === "erro";
  const areas: AreaProgresso[] = useMemo(() => {
    const registros = joiasAtuais?.status === "carregado" ? joiasAtuais.registros : [];
    return AREAS.map((area) => ({
      ...area,
      joias: registros.filter((registro) => registro.materia_id === area.id).length,
    }));
  }, [joiasAtuais]);

  const exibirAvisoDesenvolvimento = useCallback(() => {
    setMostrarAvisoDesenvolvimento(true);
    if (avisoTimerRef.current !== null) window.clearTimeout(avisoTimerRef.current);
    avisoTimerRef.current = window.setTimeout(() => {
      setMostrarAvisoDesenvolvimento(false);
      avisoTimerRef.current = null;
    }, 3200);
  }, []);

  useEffect(() => () => {
    if (avisoTimerRef.current !== null) window.clearTimeout(avisoTimerRef.current);
  }, []);

  return (
    <main className="bravoo-progresso-main min-h-[calc(100dvh-64px)] bg-black px-4 pb-8 pt-12 font-sans text-white sm:px-6 sm:pb-3 xl:px-8">
      <div className="mx-auto w-full max-w-[1180px]">
        <header className="mb-3 flex flex-col gap-3 sm:mb-5 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="whitespace-nowrap text-xl font-extrabold tracking-tight sm:text-4xl">
            <span className="bg-gradient-to-r from-[var(--color-2)] via-[#ffb347] to-[var(--color-2)] bg-clip-text text-transparent">Meu Progresso</span>
          </h1>
          <div className="grid w-full shrink-0 grid-cols-3 gap-1 rounded-[16px] border border-white/10 bg-black/20 p-1 sm:w-[285px]" role="group" aria-label="Período do relatório">
            <AbaPeriodo ativa={periodo === "semana"} onClick={() => alterarPeriodo("semana")}>Semana</AbaPeriodo>
            <AbaPeriodo ativa={periodo === "mes"} onClick={() => alterarPeriodo("mes")}>Mês</AbaPeriodo>
            <AbaPeriodo ativa={periodo === "ano"} onClick={() => alterarPeriodo("ano")}>Ano</AbaPeriodo>
          </div>
        </header>

        <div className="mx-auto mb-3 flex w-full max-w-[560px] items-center justify-between gap-2 px-1 sm:mb-4" aria-label="Navegação de períodos">
          <SetaPeriodo direcao={-1} desabilitado={!podeVoltar} onClick={() => navegar(-1)} />
          <p className="flex-1 text-center text-sm font-bold tabular-nums text-white sm:text-base" aria-live="polite">{rotuloPeriodo(periodo, referencia)}</p>
          <SetaPeriodo direcao={1} desabilitado={!podeAvancar} onClick={() => navegar(1)} />
        </div>

        <div className="space-y-6 sm:space-y-8">
          <SecaoProgresso id="progresso-geral" titulo="Progresso Geral" tema="geral">
            <EvolucaoMandalasChart
              periodo={periodo}
              comparativo={comparativo}
              datasComMandala={historico.status === "carregado" ? historico.datasComMandala : []}
              hoje={hojeIso}
              inicioHistorico={inicioHistorico}
              status={statusComparativo}
              onTentarNovamente={tentarMandalasNovamente}
              calendarioDisponivel={historico.status === "carregado"}
              onAbrirCalendario={() => setMostrarCalendarioMandalas(true)}
            />

            {/* Gráfico original de joias, preservado com o mesmo período global. */}
            <section className="bravoo-painel-joias rounded-[26px] border border-white/10 bg-gradient-to-br from-[#131719]/95 via-[#0d1113]/95 to-[#15120d]/95 p-3 shadow-[0_18px_50px_rgba(0,0,0,0.38)] sm:p-5 xl:p-6">
              <div className="mb-2 flex items-center justify-between gap-3 px-1 sm:px-2">
                <h2 className="text-base font-extrabold sm:text-lg">Joias conquistadas</h2>
              </div>
              {carregandoJoias ? (
                <div className="flex min-h-[260px] items-center justify-center text-sm text-white/55" role="status">Carregando seu progresso…</div>
              ) : erroJoias ? (
                <div className="flex min-h-[220px] flex-col items-center justify-center gap-3 text-sm text-white/65">
                  <p role="alert">Não foi possível carregar as joias.</p>
                  <button type="button" className="font-bold text-[#e9891d] underline" onClick={() => setTentativaJoias((valor) => valor + 1)}>Tentar novamente</button>
                </div>
              ) : (
                <GraficoBarras areas={areas} maximoJoias={Math.max(1, ...areas.map((area) => area.joias))} periodo={periodo} />
              )}
            </section>
          </SecaoProgresso>

          <SecaoProgresso id="progresso-minha-jornada" titulo="Progresso Minha Jornada" tema="jornada">
            {/* Relatório de todos os hábitos, seguindo o seletor global. */}
            <MeuDiaProgressoPanel
              perfilId={perfilId}
              periodo={periodo}
              referencia={referencia}
              hoje={hojeIso}
              onSelecionarMes={(inicioMes) => {
                if (inicioMes > hojeIso) return;
                setPeriodo("mes");
                setReferenciaAnterior(inicioMes === inicioPeriodo("mes", hojeIso) ? null : inicioMes);
              }}
            />
          </SecaoProgresso>
        </div>

        {/* Chamada para a análise detalhada Premium. */}
        <section className="mx-auto mt-4 w-full max-w-[900px]">
          <div className="flex flex-col items-center gap-3 pt-2 sm:flex-row sm:justify-between sm:gap-4">
            <p className="max-w-xl text-center text-sm leading-relaxed text-white/70 sm:text-left">
              Descubra tendências, pontos fortes e oportunidades de desenvolvimento.
            </p>
            <button
              type="button"
              onClick={exibirAvisoDesenvolvimento}
              className="inline-flex w-full max-w-[300px] shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#e9891d] to-[#e6b73f] px-4 py-3 text-sm font-extrabold text-[#21170b] shadow-[0_6px_18px_rgba(230,183,63,0.16)] transition hover:brightness-110 active:scale-[0.98] sm:w-auto sm:max-w-none"
            >
              <span>Raio X Bravoo (Premium)</span>
              <span aria-hidden="true" className="text-base leading-none">→</span>
            </button>
          </div>
        </section>

        <BotaoVoltar />
      </div>

      {mostrarCalendarioMandalas && historico.status === "carregado" && (
        <CalendarioMandalasPanel
          datasComMandala={historico.datasComMandala}
          onClose={() => setMostrarCalendarioMandalas(false)}
        />
      )}

      {mostrarAvisoDesenvolvimento && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-x-4 bottom-5 z-[120] mx-auto flex w-fit max-w-[calc(100vw-2rem)] items-center gap-3 rounded-xl border border-[#e9891d]/25 bg-[#151719]/95 px-4 py-3 text-sm font-semibold text-white shadow-[0_12px_35px_rgba(0,0,0,0.55)] backdrop-blur-md"
        >
          <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-[#e9891d]" />
          <span>Funcionalidade em desenvolvimento.</span>
        </div>
      )}
    </main>
  );
}

/* =========================================================
   Agrupamento dos relatórios por área.
   Os painéis existentes mantêm seus estilos, controles e cálculos.
   A borda externa e o espaço entre grupos definem a hierarquia.
========================================================= */
// As cores correspondem aos respectivos botões no StudentDashboard.
const TEMAS_SECAO = {
  geral: "border-[#d8a44b]/35 bg-gradient-to-br from-[#303438] to-[#1f2225]",
  jornada: "border-[#f7b15b]/60 bg-[var(--color-2)]",
} as const;

function SecaoProgresso({ id, titulo, tema, children }: { id: string; titulo: string; tema: keyof typeof TEMAS_SECAO; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className={`bravoo-progresso-secao min-w-0 rounded-[24px] border p-2.5 sm:rounded-[28px] sm:p-4 ${TEMAS_SECAO[tema]}`}>
      <h2 id={id} className="px-1 pb-3 pt-0.5 text-lg font-extrabold tracking-tight text-white sm:px-2 sm:pb-4 sm:pt-1 sm:text-2xl">
        {titulo}
      </h2>
      <div className="grid min-w-0 grid-cols-1 gap-3 sm:gap-4 [&>section]:m-0 [&>section]:min-w-0">
        {children}
      </div>
    </section>
  );
}

function AbaPeriodo({ ativa, onClick, children }: { ativa: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={ativa}
      className={`rounded-[12px] px-2 py-2 text-xs font-black transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e9891d] ${ativa ? "bg-[#e9891d] text-[#20150a] shadow-[0_5px_14px_rgba(233,137,29,.2)]" : "text-white/55 hover:bg-white/[.05]"}`}
    >
      {children}
    </button>
  );
}

function SetaPeriodo({ direcao, desabilitado, onClick }: { direcao: -1 | 1; desabilitado: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={direcao === -1 ? "Período anterior" : "Próximo período"}
      disabled={desabilitado}
      onClick={onClick}
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#5dc6a1]/40 bg-[#5dc6a1]/10 text-[#5dc6a1] transition hover:bg-[#5dc6a1]/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5dc6a1] disabled:cursor-not-allowed disabled:opacity-25"
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d={direcao === -1 ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}
