"use client";

/* =========================================================
   Imports
========================================================= */

import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";

import MandalaVooCalendario from "../gamification/MandalaVooCalendario";
import Header from "../ui/Header";
import HomeFeatureCard from "../ui/HomeFeatureCard";
import StudentDashboard_Resumo from "../gamification/StudentDashboard_Resumo";
import ClassificacaoUsuario from "../gamification/ClassificacaoUsuario";
import ClassificacoesModal from "../gamification/ClassificacoesModal";
import EstrelasBibliaModal from "../gamification/EstrelasBibliaModal";
import CelebracaoAnoNovo from "../gamification/CelebracaoAnoNovo";
import { useClassificacaoMandalas } from "@/lib/gamificacao/geral/use-classificacao-mandalas";
import { adicionarDiasIso, useHistoricoMandalas } from "@/lib/gamificacao/geral/use-historico-mandalas";
import { useEstrelasBiblia } from "@/lib/gamificacao/geral/use-estrelas-biblia";
import { supabase } from "@/lib/supabase/client";
import { obterPerfilAtivo } from "@/lib/perfis/perfil-client";

/* =========================================================
   Carregamento leve da mandala/resumo
========================================================= */

const JornadaResumo = dynamic(
  () => import("../gamification/JornadaResumo"),
  {
    ssr: false,
    loading: () => null,
  }
);

/* =========================================================
   IDs fixos das matérias
========================================================= */

const MATERIA_MEU_DIA_ID =
  "7f5e2d41-9c84-4d2a-b8c1-1f4e8a6b7001";

const MATERIA_ESPIRITUAL_ID =
  "a9f1c2b3-7e44-4d11-9f6a-3c2b8e7d1111";

const MATERIA_GEOGRAFIA_ID =
  "d366c6de-2345-4bb2-ac1f-a88747a2248d";

const MATERIA_MATEMATICA_ID =
  "24b7c418-81b4-47c2-b96f-f051786fa187";

const MATERIA_VIRTUDES_ID =
  "c9b9d5e2-3d8b-4d75-8c3d-6d2b7f9a4c11";

const MATERIAS_MANDALA = [
  MATERIA_MEU_DIA_ID,
  MATERIA_ESPIRITUAL_ID,
  MATERIA_GEOGRAFIA_ID,
  MATERIA_MATEMATICA_ID,
  MATERIA_VIRTUDES_ID,
] as const;

const LABELS_DIAS_CURTOS = [
  "Dom",
  "Seg",
  "Ter",
  "Qua",
  "Qui",
  "Sex",
  "Sáb",
];

/* =========================================================
   Eventos internos
========================================================= */

const EVENTO_JOIA_CONQUISTADA =
  "bravoo:joia-conquistada";

const DEZ_DIAS_EM_MS =
  10 * 24 * 60 * 60 * 1000;

/* =========================================================
   Tipos
========================================================= */

type DashboardState = {
  nomeUsuario: string;
  temJoiaMeuDiaHoje: boolean;
  temJoiaEspiritualHoje: boolean;
  temJoiaGeografiaHoje: boolean;
  temJoiaMatematicaHoje: boolean;
  temJoiaVirtudesHoje: boolean;
};

type ResultadoDashboard = {
  perfilId: string;
  dataReferencia: string;
  dados: DashboardState;
};

const DASHBOARD_VAZIO: DashboardState = {
  nomeUsuario: "",
  temJoiaMeuDiaHoje: false,
  temJoiaEspiritualHoje: false,
  temJoiaGeografiaHoje: false,
  temJoiaMatematicaHoje: false,
  temJoiaVirtudesHoje: false,
};

/* =========================================================
   Funções auxiliares
========================================================= */

function parseIsoDateLocal(iso: string) {
  const [ano, mes, dia] = iso.split("-").map(Number);

  return new Date(ano, mes - 1, dia);
}

function formatIsoDateLocal(data: Date) {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(
    2,
    "0"
  );
  const dia = String(data.getDate()).padStart(2, "0");

  return `${ano}-${mes}-${dia}`;
}

function addDays(data: Date, quantidade: number) {
  const novaData = new Date(data);

  novaData.setDate(
    novaData.getDate() + quantidade
  );

  return novaData;
}

function getStartOfWeekSunday(data: Date) {
  return addDays(data, -data.getDay());
}

function usuarioTemAteDezDias(
  dataCadastro: string | undefined
) {
  if (!dataCadastro) {
    return false;
  }

  const dataCadastroEmMs = new Date(
    dataCadastro
  ).getTime();

  if (Number.isNaN(dataCadastroEmMs)) {
    return false;
  }

  const tempoDesdeCadastro =
    Date.now() - dataCadastroEmMs;

  return tempoDesdeCadastro <= DEZ_DIAS_EM_MS;
}

/* =========================================================
   Componente principal
========================================================= */

export default function StudentDashboard() {
  const router = useRouter();
  const { contaId, perfilAtivoId } = useAuth();

  // Classificação anual compartilhada entre os layouts mobile e desktop.
  const classificacaoCarregada = useClassificacaoMandalas(perfilAtivoId);
  // Histórico vitalício compartilhado: persistência e ambos os calendários.
  const {
    hojeIso,
    historico: historicoMandalas,
    recarregar: recarregarHistorico,
  } = useHistoricoMandalas(perfilAtivoId);

  // Ano da temporada vigente, baseado na data de São Paulo do histórico.
  const anoTemporada = Number(hojeIso.slice(0, 4));

  // Não exibe o total de dezembro como se fosse o da temporada nova.
  const dadosClassificacao =
    classificacaoCarregada?.classificacao.ano_referencia === anoTemporada
      ? classificacaoCarregada
      : null;
  const totalMandalasTemporada = dadosClassificacao?.classificacao.total_mandalas ?? null;
  // Estrelas da Bíblia: ciclo vigente, sem vínculo com a temporada de mandalas.
  const estrelasBiblia = useEstrelasBiblia(perfilAtivoId);
  // Uma única janela de conquistas por vez, vinculada ao perfil ativo.
  const [janelaConquistas, setJanelaConquistas] = useState<{
    perfilId: string;
    tipo: "graduacoes" | "estrelas";
  } | null>(null);

  function abrirClassificacoes() {
    if (perfilAtivoId && dadosClassificacao) {
      setJanelaConquistas({ perfilId: perfilAtivoId, tipo: "graduacoes" });
    }
  }

  function abrirEstrelasBiblia() {
    if (perfilAtivoId && estrelasBiblia) {
      setJanelaConquistas({ perfilId: perfilAtivoId, tipo: "estrelas" });
    }
  }

  function fecharJanelaConquistas() {
    setJanelaConquistas(null);
  }

  // Fecha a janela ao trocar de perfil.
  useEffect(() => {
    setJanelaConquistas(null);
  }, [perfilAtivoId]);

  const [dashboardPronto, setDashboardPronto] = useState(false);
  const [resultadoDashboard, setResultadoDashboard] =
    useState<ResultadoDashboard | null>(null);

  // O perfil e a data fazem parte da identidade dos dados diários.
  const dashboardDoPerfil =
    resultadoDashboard?.perfilId === perfilAtivoId ? resultadoDashboard : null;
  const dashboard =
    dashboardDoPerfil?.dataReferencia === hojeIso
      ? dashboardDoPerfil.dados
      : { ...DASHBOARD_VAZIO, nomeUsuario: dashboardDoPerfil?.dados.nomeUsuario ?? "" };

  const [carregarResumo, setCarregarResumo] =
    useState(false);

  const [mostrarPopup, setMostrarPopup] =
    useState(false);

  const [dataSemana, setDataSemana] = useState(hojeIso);
  const diaAnteriorRef = useRef(hojeIso);

  // A semana atual acompanha a virada da data. Uma semana consultada
  // manualmente continua aberta até o usuário voltar à semana atual.
  useEffect(() => {
    const diaAnterior = diaAnteriorRef.current;
    if (diaAnterior !== hojeIso) {
      setDataSemana((data) => data === diaAnterior ? hojeIso : data);
      diaAnteriorRef.current = hojeIso;
    }
  }, [hojeIso]);

  const dataAtualSemana = useMemo(
    () => parseIsoDateLocal(dataSemana),
    [dataSemana]
  );

  const inicioSemana = useMemo(
    () => getStartOfWeekSunday(dataAtualSemana),
    [dataAtualSemana]
  );

  const diasDaSemana = useMemo(() => {
    return Array.from(
      { length: 7 },
      (_, index) => {
        const data = addDays(
          inicioSemana,
          index
        );

        return {
          iso: formatIsoDateLocal(data),
          diaNumero: data.getDate(),
          diaCurto:
            LABELS_DIAS_CURTOS[data.getDay()],
        };
      }
    );
  }, [inicioSemana]);

  const mandalasSemana = useMemo(() => {
    const resultado: Record<string, string> = {};
    if (historicoMandalas.status !== "carregado") return resultado;
    const datas = new Set(historicoMandalas.datasComMandala);
    for (const dia of diasDaSemana) {
      if (datas.has(dia.iso)) resultado[dia.iso] = "/imagens/joias/mandala_5.png";
    }
    return resultado;
  }, [historicoMandalas, diasDaSemana]);

  const {
    nomeUsuario,
    temJoiaMeuDiaHoje,
    temJoiaEspiritualHoje,
    temJoiaGeografiaHoje,
    temJoiaMatematicaHoje,
    temJoiaVirtudesHoje,
  } = dashboard;

  /* =========================================================
     Carrega dados mínimos do perfil ativo
  ========================================================= */

  useEffect(() => {
    setDashboardPronto(false);
    setMostrarPopup(false);
    if (!perfilAtivoId) return;

    const perfilId = perfilAtivoId;
    let cancelado = false;
    let versao = 0;
    let timer: number | undefined;

    async function carregarDashboard() {
      const versaoAtual = ++versao;
      try {
        const perfil = await obterPerfilAtivo();
        if (cancelado || versaoAtual !== versao || !perfil || perfil.id !== perfilId) return;

        // O banco armazena timestamp sem fuso, em horário de São Paulo.
        // Intervalo semiaberto evita incluir joias da temporada seguinte.
        const { data: joias, error } = await supabase
          .from("next_joias_usuario")
          .select("materia_id")
          .eq("usuario_id", perfilId)
          .in("materia_id", [...MATERIAS_MANDALA])
          .gte("data_conquista", `${hojeIso} 00:00:00`)
          .lt("data_conquista", `${adicionarDiasIso(hojeIso, 1)} 00:00:00`);
        if (error) throw error;
        if (cancelado || versaoAtual !== versao) return;

        const materias = new Set((joias ?? []).map((joia) => joia.materia_id));
        setResultadoDashboard({
          perfilId,
          dataReferencia: hojeIso,
          dados: {
            nomeUsuario: perfil.nome?.trim().split(/\s+/)[0] ?? "",
            temJoiaMeuDiaHoje: materias.has(MATERIA_MEU_DIA_ID),
            temJoiaEspiritualHoje: materias.has(MATERIA_ESPIRITUAL_ID),
            temJoiaGeografiaHoje: materias.has(MATERIA_GEOGRAFIA_ID),
            temJoiaMatematicaHoje: materias.has(MATERIA_MATEMATICA_ID),
            temJoiaVirtudesHoje: materias.has(MATERIA_VIRTUDES_ID),
          },
        });

        if (!usuarioTemAteDezDias(perfil.criado_em ?? undefined)) {
          setMostrarPopup(false);
          return;
        }

        // Popup original, uma vez por dia e por perfil.
        const chavePopup = `student_dashboard_popup_mandala_data:${perfilId}`;
        if (localStorage.getItem(chavePopup) !== hojeIso) {
          setMostrarPopup(true);
          localStorage.setItem(chavePopup, hojeIso);
        } else {
          setMostrarPopup(false);
        }
      } catch (error) {
        if (!cancelado && versaoAtual === versao) {
          console.error("Erro ao carregar dashboard do perfil:", error);
        }
      } finally {
        if (!cancelado && versaoAtual === versao) setDashboardPronto(true);
      }
    }

    function agendarAtualizacao() {
      versao += 1;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void carregarDashboard(), 150);
    }

    function aoMostrarPagina() {
      if (document.visibilityState === "visible") agendarAtualizacao();
    }

    void carregarDashboard();

    window.addEventListener("focus", agendarAtualizacao);
    window.addEventListener("pageshow", agendarAtualizacao);
    window.addEventListener(EVENTO_JOIA_CONQUISTADA, agendarAtualizacao);
    document.addEventListener("visibilitychange", aoMostrarPagina);

    return () => {
      cancelado = true;
      window.clearTimeout(timer);
      window.removeEventListener("focus", agendarAtualizacao);
      window.removeEventListener("pageshow", agendarAtualizacao);
      window.removeEventListener(EVENTO_JOIA_CONQUISTADA, agendarAtualizacao);
      document.removeEventListener("visibilitychange", aoMostrarPagina);
    };
  }, [perfilAtivoId, hojeIso]);

  useEffect(() => {
    if (!dashboardPronto || !contaId || !perfilAtivoId) return;
    let ativo = true;
    const preparar = () => {
      if (!ativo) return;
      void import("@/lib/gamificacao/jardim/jardim-estado-client").then(async ({ getEstadoJardimUsuario }) => {
        if (!ativo) return;
        await getEstadoJardimUsuario({ contaId, perfilId: perfilAtivoId });
      }).catch(() => { /* Best effort: a Home nunca depende do Jardim. */ });
      router.prefetch("/jardim");
    };
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(preparar);
      return () => { ativo = false; window.cancelIdleCallback(id); };
    }
    const timer = window.setTimeout(preparar, 1000);
    return () => { ativo = false; window.clearTimeout(timer); };
  }, [dashboardPronto, contaId, perfilAtivoId, router]);

  /* =========================================================
     Navegação entre as semanas
  ========================================================= */

  function navegarSemana(direcao: -1 | 1) {
    const novaData = addDays(
      dataAtualSemana,
      direcao * 7
    );

    setDataSemana(
      formatIsoDateLocal(novaData)
    );
  }

  /* =========================================================
     Atrasa o carregamento do resumo para aliviar a primeira tela
  ========================================================= */

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setCarregarResumo(true);
    }, 600);

    return () => {
      window.clearTimeout(timer);
    };
  }, []);

  /* =========================================================
     Lista de joias enviada para JornadaResumo
  ========================================================= */

  const joiasConquistadasHoje = useMemo(() => {
    return [
      ...(temJoiaMeuDiaHoje
        ? [MATERIA_MEU_DIA_ID]
        : []),

      ...(temJoiaEspiritualHoje
        ? [MATERIA_ESPIRITUAL_ID]
        : []),

      ...(temJoiaGeografiaHoje
        ? [MATERIA_GEOGRAFIA_ID]
        : []),

      ...(temJoiaMatematicaHoje
        ? [MATERIA_MATEMATICA_ID]
        : []),

      ...(temJoiaVirtudesHoje
        ? [MATERIA_VIRTUDES_ID]
        : []),
    ];
  }, [
    temJoiaMeuDiaHoje,
    temJoiaEspiritualHoje,
    temJoiaGeografiaHoje,
    temJoiaMatematicaHoje,
    temJoiaVirtudesHoje,
  ]);

  /* =========================================================
     Renderização auxiliar
  ========================================================= */

  function renderCalendarioSemanal(
    desktop = false
  ) {
    return (
      <section
        className={`w-full rounded-[22px] px-2 py-[3px] sm:px-3 sm:py-3 ${
          desktop
            ? "xl:rounded-[20px] xl:px-3 xl:py-2"
            : ""
        }`}
        style={{
          background:
            "radial-gradient(700px 220px at 0% 0%, rgba(255,255,255,0.05), transparent 60%), linear-gradient(180deg, rgba(255,255,255,0.04), rgba(255,255,255,0.015)), #0d0d0d",
          border:
            "1px solid rgba(255,255,255,0.08)",
          boxShadow:
            "0 10px 24px rgba(0,0,0,0.25), 0 0 0 1px rgba(255,255,255,0.02) inset",
        }}
      >
        <div className="flex items-center gap-1.5 sm:gap-3">
          <button
            type="button"
            onClick={() => navegarSemana(-1)}
            aria-label="Semana anterior"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border bg-[#103a30]/65 text-[1.25rem] text-white/80 transition hover:bg-white/[0.06] active:scale-[0.96] sm:h-9 sm:w-9 xl:h-11 xl:w-11 xl:text-[1.5rem]"
            style={{
              borderColor: "#7df2c299",
              boxShadow:
                "0 0 18px #7df2c255",
            }}
          >
            ‹
          </button>

          <div className="grid min-w-0 flex-1 grid-cols-7 gap-0.5 sm:gap-2">
            {diasDaSemana.map((dia) => {
              const ehHoje =
                dia.iso === hojeIso;

              const imagemMandalaDia =
                mandalasSemana[dia.iso];

              return (
                <div
                  key={dia.iso}
                  className={`flex min-w-0 flex-col items-center justify-center rounded-[14px] px-0.5 py-1 sm:py-2 ${
                    desktop ? "xl:py-1" : ""
                  }`}
                >
                  <span
                    className={`mb-1 text-[0.58rem] font-semibold sm:mb-2 sm:text-[0.72rem] ${
                      desktop ? "xl:mb-2 xl:text-[0.95rem]" : ""
                    } ${
                      ehHoje
                        ? "text-[var(--color-2)]"
                        : "text-white/42"
                    }`}
                  >
                    {dia.diaCurto}
                  </span>

                  <span
                    className={`flex h-8 w-8 items-center justify-center rounded-full border text-[0.78rem] font-bold transition sm:h-10 sm:w-10 sm:text-[0.95rem] ${
                      desktop
                        ? "xl:h-11 xl:w-11 xl:text-[1.2rem]"
                        : ""
                    } ${
                      ehHoje
                        ? "scale-[1.06] text-[var(--color-2)]"
                        : "text-white/88"
                    }`}
                    style={{
                      background: ehHoje
                        ? "rgba(233,137,29,0.18)"
                        : "transparent",
                      borderColor: ehHoje
                        ? "rgba(233,137,29,0.82)"
                        : "transparent",
                      boxShadow: ehHoje
                        ? "0 0 18px rgba(233,137,29,0.45)"
                        : "none",
                    }}
                  >
                    {dia.diaNumero}
                  </span>

                  <span
                    data-mandala-dia={dia.iso}
                    className={`mt-0.5 flex h-5 items-center justify-center sm:h-6 ${
                      desktop ? "xl:h-[26px]" : ""
                    }`}
                  >
                    {imagemMandalaDia && (
                      <img
                        src="/imagens/joias/mandala_5.png"
                        alt="Mandala conquistada"
                        className={`h-6 w-6 object-contain sm:h-7 sm:w-7 ${
                          desktop
                            ? "xl:h-[26px] xl:w-[26px]"
                            : ""
                        }`}
                        draggable={false}
                      />
                    )}
                  </span>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => navegarSemana(1)}
            aria-label="Próxima semana"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border bg-[#103a30]/65 text-[1.25rem] text-white/80 transition hover:bg-white/[0.06] active:scale-[0.96] sm:h-9 sm:w-9 xl:h-11 xl:w-11 xl:text-[1.5rem]"
            style={{
              borderColor: "#7df2c299",
              boxShadow:
                "0 0 18px #7df2c255",
            }}
          >
            ›
          </button>
        </div>
      </section>
    );
  }

  function renderBotoesMaterias() {
    return (
      <div className="grid w-full grid-cols-2 gap-2 xl:gap-2.5">
        <HomeFeatureCard
          title="Minha Jornada"
          href="/meu-dia"
          prefetch={true}
          compactMobile
          colorClass="bg-[var(--color-2)] hover:brightness-110"
          joiaCor={
            temJoiaMeuDiaHoje
              ? "laranja"
              : undefined
          }
        />

        <HomeFeatureCard
          title="Espiritual"
          href="/jardim"
          prefetch={false}
          compactMobile
          colorClass="bg-[var(--color-1)] hover:brightness-110"
          joiaCor={
            temJoiaEspiritualHoje
              ? "vermelha"
              : undefined
          }
        />

        <HomeFeatureCard
          title="Geografia"
          href="/geografia"
          prefetch={false}
          compactMobile
          colorClass="bg-[var(--color-5)] hover:brightness-110"
          joiaCor={
            temJoiaGeografiaHoje
              ? "azul"
              : undefined
          }
        />

        <HomeFeatureCard
          title="Matemática"
          href="/matematica"
          prefetch={false}
          compactMobile
          colorClass="bg-[var(--color-4)] hover:brightness-110"
          joiaCor={
            temJoiaMatematicaHoje
              ? "verde"
              : undefined
          }
        />

        <HomeFeatureCard
          title="Virtudes"
          href="/virtudes"
          prefetch={false}
          compactMobile
          colorClass="bg-[var(--color-6)] hover:brightness-110"
          joiaCor={
            temJoiaVirtudesHoje
              ? "roxa"
              : undefined
          }
        />

        <HomeFeatureCard
          title="Meu Progresso"
          href="/progresso"
          prefetch={false}
          compactMobile
          colorClass="border border-[#d8a44b]/35 bg-gradient-to-br from-[#303438] to-[#1f2225] !text-white hover:border-[#d8a44b]/65 hover:brightness-110"
        />


      </div>
    );
  }

  /* =========================================================
     Renderização
  ========================================================= */

  return (
    <div className="min-h-screen bg-black text-white font-sans">
      <Header />

      <MandalaVooCalendario />

      {/* Uma única celebração compartilhada pelos layouts mobile e desktop. */}
      {perfilAtivoId && (
        <CelebracaoAnoNovo
          key={perfilAtivoId}
          perfilId={perfilAtivoId}
          anoReferencia={anoTemporada}
        />
      )}

      {/* Janelas de conquistas compartilhadas pelos dois layouts. */}
      {dadosClassificacao &&
        perfilAtivoId &&
        janelaConquistas?.perfilId === perfilAtivoId &&
        janelaConquistas.tipo === "graduacoes" && (
          <ClassificacoesModal
            key={perfilAtivoId}
            perfilId={perfilAtivoId}
            dados={dadosClassificacao}
            onClose={fecharJanelaConquistas}
          />
        )}

      {perfilAtivoId &&
        janelaConquistas?.perfilId === perfilAtivoId &&
        janelaConquistas.tipo === "estrelas" && (
          <EstrelasBibliaModal
            key={perfilAtivoId}
            perfilId={perfilAtivoId}
            onClose={fecharJanelaConquistas}
          />
        )}

      {mostrarPopup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-5 backdrop-blur-sm">
          <div className="relative w-full max-w-md rounded-3xl border border-white/10 bg-[#111] px-6 py-8 text-center shadow-2xl">
            <button
              type="button"
              onClick={() =>
                setMostrarPopup(false)
              }
              className="absolute right-4 top-4 text-2xl font-bold text-white/70 hover:text-white"
              aria-label="Fechar mensagem da mandala"
            >
              ×
            </button>

            <h2 className="bg-gradient-to-r from-[var(--color-4)] via-[var(--color-2)] to-[var(--color-5)] bg-clip-text text-3xl font-extrabold leading-tight text-transparent">
              Faça as atividades por matéria para
              conquistar as joias!
            </h2>

            <p className="mt-5 text-lg font-semibold leading-relaxed text-white/90">
              Conquiste as joias e complete sua
              mandala de hoje.
            </p>
          </div>
        </div>
      )}

      {/* =====================================================
          MOBILE / TABLET
          Mantém a organização que já ficou boa.
      ===================================================== */}

      <main className="mx-auto flex min-h-screen w-full max-w-sm flex-col items-center px-4 pb-8 pt-1 sm:pt-2 xl:hidden">
        <div className="mb-4 mt-1 flex w-full flex-col items-center gap-1.5 sm:mb-6 sm:mt-2">
          <p className="-mb-0.5 text-center text-[10px] font-medium uppercase leading-none tracking-[0.18em] text-white/55 sm:text-[12px]">
            Temporada {anoTemporada}
          </p>
          <h1 className="text-center text-3xl font-extrabold leading-tight sm:text-4xl">
            <span className="bg-gradient-to-r from-[var(--color-2)] via-[#ffb347] to-[var(--color-2)] bg-clip-text text-transparent">
              Olá
            </span>

            {nomeUsuario && (
              <>
                {" "}
                <span className="bg-gradient-to-r from-[var(--color-2)] via-[#ffb347] to-[var(--color-2)] bg-clip-text text-transparent">
                  {nomeUsuario}
                </span>
              </>
            )}

            <span className="bg-gradient-to-r from-[var(--color-2)] via-[#ffb347] to-[var(--color-2)] bg-clip-text text-transparent">
              !
            </span>
          </h1>
          <ClassificacaoUsuario
            dados={dadosClassificacao}
            estrelasBiblia={estrelasBiblia}
            onAbrir={abrirClassificacoes}
            onAbrirEstrelas={abrirEstrelasBiblia}
          />
        </div>

        <div className="mb-4 w-full sm:mb-6">
          {renderCalendarioSemanal(false)}
        </div>

        <div className="mb-4 w-full sm:mb-6">
          <StudentDashboard_Resumo
            key={perfilAtivoId ?? "sem-perfil"}
            totalMandalasTemporada={totalMandalasTemporada}
            historico={historicoMandalas}
            onRecarregarHistorico={recarregarHistorico}
          />
        </div>

        {renderBotoesMaterias()}

        {carregarResumo && (
          <div className="mt-0 flex w-full justify-center sm:mt-8">
            <JornadaResumo
              joiasConquistadas={joiasConquistadasHoje}
            />
          </div>
        )}
      </main>

      {/* =====================================================
          DESKTOP
          Calendário, conquistas e acessos ocupam a largura da tela.
          Mobile permanece independente e inalterado.
      ===================================================== */}

      <main className="hidden min-h-[calc(100dvh-64px)] w-full xl:block">
        <div className="mx-auto flex w-full max-w-[1332px] flex-col gap-4 px-6 pb-8 pt-3 2xl:px-8">
          {/* Saudação centralizada no desktop */}
          <div className="flex w-full flex-col items-center gap-1.5">
            <p className="-mb-0.5 text-center text-[10px] font-medium uppercase leading-none tracking-[0.18em] text-white/55 sm:text-[12px]">
              Temporada {anoTemporada}
            </p>
            <h1 className="text-center text-[2.5rem] font-extrabold leading-tight">
              <span className="bg-gradient-to-r from-[var(--color-2)] via-[#ffb347] to-[var(--color-2)] bg-clip-text text-transparent">
                Olá
              </span>

              {nomeUsuario && (
                <>
                  {" "}
                  <span className="bg-gradient-to-r from-[var(--color-2)] via-[#ffb347] to-[var(--color-2)] bg-clip-text text-transparent">
                    {nomeUsuario}
                  </span>
                </>
              )}

              <span className="bg-gradient-to-r from-[var(--color-2)] via-[#ffb347] to-[var(--color-2)] bg-clip-text text-transparent">
                !
              </span>
            </h1>
            <ClassificacaoUsuario
              dados={dadosClassificacao}
              estrelasBiblia={estrelasBiblia}
              onAbrir={abrirClassificacoes}
              onAbrirEstrelas={abrirEstrelasBiblia}
            />
          </div>

          {/* Calendário em faixa horizontal ampla */}
          <div className="w-full">
            {renderCalendarioSemanal(true)}
          </div>

          {/* Conquistas em uma linha de largura total */}
          <div className="w-full">
            <StudentDashboard_Resumo
              key={perfilAtivoId ?? "sem-perfil"}
              totalMandalasTemporada={totalMandalasTemporada}
              historico={historicoMandalas}
              onRecarregarHistorico={recarregarHistorico}
              desktopEmLinha
              joiasMandalaHoje={joiasConquistadasHoje}
            />
          </div>

          {/* Acessos organizados em três colunas no desktop */}
          <div className="grid w-full grid-cols-3 gap-4 [&>*]:min-w-0 [&>a]:!h-[108px] [&>button]:!h-[108px] [&>a]:!text-[1.25rem] [&>button]:!text-[1.25rem] [&>a_span]:!text-[1.25rem] [&>button_span]:!text-[1.25rem]">
            <HomeFeatureCard
              title="Minha Jornada"
              href="/meu-dia"
              prefetch={true}
              compactMobile
              colorClass="bg-[var(--color-2)] hover:brightness-110"
              joiaCor={
                temJoiaMeuDiaHoje
                  ? "laranja"
                  : undefined
              }
            />

            <HomeFeatureCard
              title="Espiritual"
              href="/jardim"
              prefetch={false}
              compactMobile
              colorClass="bg-[var(--color-1)] hover:brightness-110"
              joiaCor={
                temJoiaEspiritualHoje
                  ? "vermelha"
                  : undefined
              }
            />

            <HomeFeatureCard
              title="Geografia"
              href="/geografia"
              prefetch={false}
              compactMobile
              colorClass="bg-[var(--color-5)] hover:brightness-110"
              joiaCor={
                temJoiaGeografiaHoje
                  ? "azul"
                  : undefined
              }
            />

            <HomeFeatureCard
              title="Matemática"
              href="/matematica"
              prefetch={false}
              compactMobile
              colorClass="bg-[var(--color-4)] hover:brightness-110"
              joiaCor={
                temJoiaMatematicaHoje
                  ? "verde"
                  : undefined
              }
            />

            <HomeFeatureCard
              title="Virtudes"
              href="/virtudes"
              prefetch={false}
              compactMobile
              colorClass="bg-[var(--color-6)] hover:brightness-110"
              joiaCor={
                temJoiaVirtudesHoje
                  ? "roxa"
                  : undefined
              }
            />

            <HomeFeatureCard
              title="Meu Progresso"
              href="/progresso"
              prefetch={false}
              compactMobile
              colorClass="border border-[#d8a44b]/35 bg-gradient-to-br from-[#303438] to-[#1f2225] !text-white hover:border-[#d8a44b]/65 hover:brightness-110"
            />
          </div>
        </div>
      </main>
    </div>
  );
}
