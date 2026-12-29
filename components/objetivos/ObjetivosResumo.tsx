"use client";

import type { RankingCategoria } from "@/types/objetivos";

type Props = {
  media: number;
  concluidos: number;
  total: number;
  // Mantém compatibilidade com outros usos do resumo. As médias por
  // categoria já aparecem nos próprios cartões, evitando repetição.
  ranking?: RankingCategoria[];
};

export function ObjetivosResumo({ media, concluidos, total }: Props) {
  return (
    <section
      aria-label="Resumo dos objetivos"
      className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-2xl border border-white/10 bg-[#171717] px-3 py-2 sm:gap-4 sm:px-5 sm:py-3"
      style={{
        backgroundImage: "linear-gradient(180deg, rgba(255,255,255,0.035), transparent)",
      }}
    >
      <div className="flex flex-col items-center justify-center text-center sm:flex-row sm:gap-3">
        <strong className="text-xl leading-none font-black text-[var(--color-4,#5dc6a1)] sm:text-2xl">
          {media}%
        </strong>
        <span className="mt-0.5 text-[0.72rem] font-medium leading-tight text-white/70 sm:mt-0 sm:text-sm">
          Progresso
        </span>
      </div>
      <div aria-hidden="true" className="h-7 w-px bg-white/10 sm:h-8" />
      <div className="flex flex-col items-center justify-center text-center sm:flex-row sm:gap-3">
        <strong className="text-xl leading-none font-black text-white sm:text-2xl">
          {concluidos}<span className="text-white/50">/{total}</span>
        </strong>
        <span className="mt-0.5 text-[0.72rem] font-medium leading-tight text-white/70 sm:mt-0 sm:text-sm">
          Concluídos
        </span>
      </div>
    </section>
  );
}
