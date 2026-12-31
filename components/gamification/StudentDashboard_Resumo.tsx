"use client";

import { useState } from "react";
import type { HistoricoMandalas } from "@/lib/gamificacao/geral/use-historico-mandalas";
import MateriaResumoDashboardPadrao from "@/components/gamification/MateriaResumoDashboardPadrao";
import CalendarioMandalasPanel from "@/components/gamification/CalendarioMandalasPanel";

const IMAGEM_MANDALA = "/imagens/joias/mandala_5.png";

type StudentDashboardResumoProps = {
  desktopEmLinha?: boolean;
  joiasMandalaHoje?: string[];
  totalMandalasTemporada: number | null;
  historico: HistoricoMandalas;
  onRecarregarHistorico: () => void;
};

function DashboardMandalaSkeleton({ desktopEmLinha = false }: { desktopEmLinha?: boolean }) {
  return (
    <div
      className={`w-full animate-pulse ${
        desktopEmLinha
          ? "max-w-sm xl:max-w-none"
          : "max-w-sm"
      }`}
    >
      <div className="grid w-full grid-cols-2 gap-2 sm:hidden">
        <div className="h-[66px] rounded-[18px] bg-white/10" />
        <div className="h-[66px] rounded-[18px] bg-white/10" />
      </div>

      <div className="hidden rounded-[26px] border border-white/10 bg-white/[0.04] p-4 sm:block">
        <div className="mb-4 h-4 w-32 rounded-full bg-white/10" />

        <div
          className={
            desktopEmLinha
              ? "flex flex-col gap-3 xl:grid xl:grid-cols-2"
              : "flex flex-col gap-3"
          }
        >
          <div className="h-[106px] rounded-2xl bg-white/10 xl:h-[86px]" />
          <div className="h-[106px] rounded-2xl bg-white/10 xl:h-[86px]" />
        </div>
      </div>
    </div>
  );
}

export default function StudentDashboard_Resumo({
  desktopEmLinha = false,
  joiasMandalaHoje = [],
  totalMandalasTemporada,
  historico,
  onRecarregarHistorico,
}: StudentDashboardResumoProps) {
  const [calendarioMandalasAberto, setCalendarioMandalasAberto] = useState(false);

  if (historico.status === "erro") {
    return (
      <div className="w-full rounded-[18px] border border-white/10 bg-white/[0.04] p-3 text-center">
        <p className="text-sm text-white/80">Não foi possível carregar as conquistas.</p>
        <button
          type="button"
          onClick={onRecarregarHistorico}
          className="mt-1 text-sm font-semibold text-[var(--color-2)]"
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  if (historico.status === "carregando" || totalMandalasTemporada === null) {
    return <DashboardMandalaSkeleton desktopEmLinha={desktopEmLinha} />;
  }

  const { diasSeguidos, datasComMandala } = historico;

  // Contador: temporada oficial. Persistência e calendário: histórico completo.
  return (
    <>
      <MateriaResumoDashboardPadrao
        diasSeguidos={diasSeguidos}
        totalJoias={totalMandalasTemporada}
        nomeJoia="Mandalas"
        imagemJoia={IMAGEM_MANDALA}
        titulo={desktopEmLinha ? "Suas conquistas" : undefined}
        desktopEmLinha={desktopEmLinha}
        joiasMandalaHoje={joiasMandalaHoje}
        onAbrirCalendarioMandalas={() =>
          setCalendarioMandalasAberto(true)
        }
      />

      {calendarioMandalasAberto && (
        <CalendarioMandalasPanel
          datasComMandala={datasComMandala}
          onClose={() => setCalendarioMandalasAberto(false)}
        />
      )}
    </>
  );
}
