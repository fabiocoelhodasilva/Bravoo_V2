"use client";

/* =========================================================
   Imports
========================================================= */

import {
  useCallback,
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
import { useClassificacaoMandalas } from "@/lib/gamificacao/geral/use-classificacao-mandalas";
import { useEstrelasBiblia } from "@/lib/gamificacao/geral/use-estrelas-biblia";
import { supabase } from "@/lib/supabase/client";
import { obterPerfilAtivo, buscarPerfilAtivo } from "@/lib/perfis/perfil-client";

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

type JoiaSemanaRegistro = {
  materia_id: string;
  data_conquista: string;
};

/* =========================================================
   Funções auxiliares
========================================================= */

function obterDataLocalHoje() {
  const hoje = new Date();

  const ano = hoje.getFullYear();
  const mes = String(hoje.getMonth() + 1).padStart(
    2,
    "0"
  );
  const dia = String(hoje.getDate()).padStart(2, "0");

  return `${ano}-${mes}-${dia}`;
}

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
  const dadosClassificacao = useClassificacaoMandalas(perfilAtivoId);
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
  const componenteAtivoRef = useRef(true);
  const carregandoDashboardRef = useRef(false);

  const [dashboard, setDashboard] =
    useState<DashboardState>({
      nomeUsuario: "",
      temJoiaMeuDiaHoje: false,
      temJoiaEspiritualHoje: false,
      temJoiaGeografiaHoje: false,
      temJoiaMatematicaHoje: false,
      temJoiaVirtudesHoje: false,
    });

  const [carregarResumo, setCarregarResumo] =
    useState(false);

  const [mostrarPopup, setMostrarPopup] =
    useState(false);

  const [dataSemana, setDataSemana] =
    useState(obterDataLocalHoje());

  const [mandalasSemana, setMandalasSemana] =
    useState<Record<string, string>>({});

  const dataAtualSemana = useMemo(
    () => parseIsoDateLocal(dataSemana),
    [dataSemana]
  );

  const inicioSemana = useMemo(
    () => getStartOfWeekSunday(dataAtualSemana),
    [dataAtualSemana]
  );

  const fimSemana = useMemo(
    () => addDays(inicioSemana, 6),
    [inicioSemana]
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

  const hojeIso = useMemo(
    () => obterDataLocalHoje(),
    []
  );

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

  const carregarDashboard = useCallback(async () => {
    if (carregandoDashboardRef.current) {
      return;
    }

    carregandoDashboardRef.current = true;

    try {
      // A RPC antiga não recebe perfil: a leitura explícita evita usar o responsável.
      const perfil = await obterPerfilAtivo();
      const hojePerfil = obterDataLocalHoje();
      const { data: joias, error } = await supabase.from("next_joias_usuario")
        .select("materia_id")
        .eq("usuario_id", perfil.id)
        .gte("data_conquista", `${hojePerfil}T00:00:00-03:00`)
        .lte("data_conquista", `${hojePerfil}T23:59:59.999-03:00`);
      if (error) throw error;
      if (!componenteAtivoRef.current) return;
      const materias = new Set((joias ?? []).map((joia) => joia.materia_id));
      setDashboard({
        nomeUsuario: perfil.nome?.trim().split(/\s+/)[0] ?? "",
        temJoiaMeuDiaHoje: materias.has(MATERIA_MEU_DIA_ID),
        temJoiaEspiritualHoje: materias.has(MATERIA_ESPIRITUAL_ID),
        temJoiaGeografiaHoje: materias.has(MATERIA_GEOGRAFIA_ID),
        temJoiaMatematicaHoje: materias.has(MATERIA_MATEMATICA_ID),
        temJoiaVirtudesHoje: materias.has(MATERIA_VIRTUDES_ID),
      });
      const contaTemAteDezDias = usuarioTemAteDezDias(perfil.criado_em ?? undefined);

      if (!contaTemAteDezDias) {
        setMostrarPopup(false);
        return;
      }

      const hoje = obterDataLocalHoje();

      const chavePopup =
        `student_dashboard_popup_mandala_data:${perfil.id}`;

      const ultimaDataPopup =
        localStorage.getItem(chavePopup);

      if (ultimaDataPopup !== hoje) {
        setMostrarPopup(true);
        localStorage.setItem(chavePopup, hoje);
      } else {
        setMostrarPopup(false);
      }
    } catch (error) {
      console.error("Erro ao carregar dashboard do perfil:", error);
    } finally {
      carregandoDashboardRef.current = false;
      if (componenteAtivoRef.current) setDashboardPronto(true);
    }
  }, []);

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
     Carregamento inicial e atualização ao voltar para a tela
  ========================================================= */

  useEffect(() => {
    componenteAtivoRef.current = true;

    void carregarDashboard();

    function atualizarAoGanharFoco() {
      void carregarDashboard();
    }

    function atualizarAoMostrarPagina() {
      void carregarDashboard();
    }

    function atualizarAoConquistarJoia() {
      void carregarDashboard();
    }

    window.addEventListener(
      "focus",
      atualizarAoGanharFoco
    );

    window.addEventListener(
      "pageshow",
      atualizarAoMostrarPagina
    );

    window.addEventListener(
      EVENTO_JOIA_CONQUISTADA,
      atualizarAoConquistarJoia
    );

    return () => {
      componenteAtivoRef.current = false;

      window.removeEventListener(
        "focus",
        atualizarAoGanharFoco
      );

      window.removeEventListener(
        "pageshow",
        atualizarAoMostrarPagina
      );

      window.removeEventListener(
        EVENTO_JOIA_CONQUISTADA,
        atualizarAoConquistarJoia
      );
    };
  }, [carregarDashboard]);

  /* =========================================================
     Busca as Mandalas conquistadas na semana
  ========================================================= */

  useEffect(() => {
    let cancelado = false;

    async function carregarMandalasSemana() {
      try {
        const {
          data: { perfil },
          error: erroUsuario,
        } = await buscarPerfilAtivo();

        if (erroUsuario || !perfil) {
          if (!cancelado) {
            setMandalasSemana({});
          }

          return;
        }

        const dataInicio =
          formatIsoDateLocal(inicioSemana);

        const dataFim =
          formatIsoDateLocal(fimSemana);

        const { data, error } = await supabase
          .from("next_joias_usuario")
          .select("materia_id, data_conquista")
          .eq("usuario_id", perfil.id)
          .in(
            "materia_id",
            [...MATERIAS_MANDALA]
          )
          .gte(
            "data_conquista",
            `${dataInicio} 00:00:00`
          )
          .lte(
            "data_conquista",
            `${dataFim} 23:59:59.999`
          );

        if (error) {
          throw error;
        }

        const materiasPorData =
          new Map<string, Set<string>>();

        for (
          const registro of
          (data ?? []) as JoiaSemanaRegistro[]
        ) {
          const dataIso =
            registro.data_conquista.slice(0, 10);

          if (!materiasPorData.has(dataIso)) {
            materiasPorData.set(
              dataIso,
              new Set()
            );
          }

          materiasPorData
            .get(dataIso)
            ?.add(registro.materia_id);
        }

        const resultado:
          Record<string, string> = {};

        for (
          const [
            dataIso,
            materiasConquistadas,
          ] of materiasPorData.entries()
        ) {
          const completouMandala =
            MATERIAS_MANDALA.every(
              (materiaId) =>
                materiasConquistadas.has(
                  materiaId
                )
            );

          if (completouMandala) {
            resultado[dataIso] =
              "/imagens/joias/mandala_5.png";
          }
        }

        if (!cancelado) {
          setMandalasSemana(resultado);
        }
      } catch (error) {
        if (
          process.env.NODE_ENV ===
          "development"
        ) {
          console.error(
            "Erro ao carregar Mandalas da semana:",
            error
          );
        }

        if (!cancelado) {
          setMandalasSemana({});
        }
      }
    }

    void carregarMandalasSemana();

    return () => {
      cancelado = true;
    };
  }, [
    inicioSemana,
    fimSemana,
    temJoiaMeuDiaHoje,
    temJoiaEspiritualHoje,
    temJoiaGeografiaHoje,
    temJoiaMatematicaHoje,
    temJoiaVirtudesHoje,
  ]);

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

      {/* Janelas de conquistas compartilhadas pelos dois layouts. */}
      {dadosClassificacao &&
        perfilAtivoId &&
        janelaConquistas?.perfilId === perfilAtivoId &&
        janelaConquistas.tipo === "graduacoes" && (
          <ClassificacoesModal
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
          <StudentDashboard_Resumo />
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
