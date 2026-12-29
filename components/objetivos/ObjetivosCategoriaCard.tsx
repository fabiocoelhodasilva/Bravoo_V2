"use client";

import { memo, useMemo } from "react";
import type { ObjetivosGrupo } from "@/types/objetivos";
import { ObjetivoItemCard } from "./ObjetivoItemCard";

type Props = {
  grupo: ObjetivosGrupo;
  savingIds: string[];
  deletingIds: string[];
  onSaveProgress: (objetivoId: string, progresso: number) => Promise<void>;
  onDelete: (objetivoId: string) => Promise<void>;
  somenteLeitura?: boolean;
  edicaoBloqueada?: boolean;
};

function ObjetivosCategoriaCardComponent({
  grupo,
  savingIds,
  deletingIds,
  onSaveProgress,
  onDelete,
  somenteLeitura = false,
  edicaoBloqueada = false,
}: Props) {
  const cor = grupo.categoria.cor;
  const savingIdsSet = useMemo(() => new Set(savingIds), [savingIds]);
  const deletingIdsSet = useMemo(() => new Set(deletingIds), [deletingIds]);

  return (
    <section
      className="overflow-hidden rounded-[14px] border-2"
      style={{
        borderColor: `${cor}a6`,
        backgroundColor: "#151515",
      }}
      aria-label={grupo.categoria.nome}
    >
      {/* Cabeçalho fixo: todas as categorias permanecem abertas. */}
      <div
        className="flex items-center justify-between gap-2 px-2.5 py-1.5 sm:px-4 sm:py-2"
        style={{
          borderBottom: `1px solid ${cor}50`,
          backgroundColor: `${cor}0c`,
        }}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span
            aria-hidden="true"
            className="h-2 w-2 shrink-0 rounded-full sm:h-2.5 sm:w-2.5"
            style={{ background: cor, boxShadow: `0 0 8px ${cor}65` }}
          />
          <h2 className="min-w-0 break-words text-[0.9rem] leading-tight font-bold text-white sm:text-base md:text-[1.2rem]">
            {grupo.categoria.nome}
          </h2>
        </div>
        <div className="flex shrink-0 items-center gap-2 tabular-nums sm:gap-4">
          <span
            aria-label={`${grupo.metricas.concluidos} de ${grupo.metricas.total} objetivos concluídos`}
            className="text-[0.72rem] font-medium text-white/60 sm:text-sm md:text-[1.05rem]"
          >
            {grupo.metricas.concluidos}/{grupo.metricas.total}
          </span>
          <strong className="text-[0.88rem] leading-none font-bold sm:text-lg md:text-[1.35rem]" style={{ color: cor }}>
            {grupo.metricas.media}%
          </strong>
        </div>
      </div>

      <div className="divide-y divide-white/[0.075] px-2.5 sm:px-4">
        {grupo.objetivos.map((objetivo) => (
          <ObjetivoItemCard
            key={objetivo.id}
            objetivo={objetivo}
            corCategoria={cor}
            isSaving={savingIdsSet.has(objetivo.id)}
            isDeleting={deletingIdsSet.has(objetivo.id)}
            somenteLeitura={somenteLeitura}
            edicaoBloqueada={edicaoBloqueada}
            onSaveProgress={onSaveProgress}
            onDelete={onDelete}
          />
        ))}
      </div>
    </section>
  );
}

export const ObjetivosCategoriaCard = memo(
  ObjetivosCategoriaCardComponent,
  (prev, next) =>
    prev.grupo === next.grupo &&
    prev.savingIds === next.savingIds &&
    prev.deletingIds === next.deletingIds &&
    prev.onSaveProgress === next.onSaveProgress &&
    prev.onDelete === next.onDelete &&
    prev.somenteLeitura === next.somenteLeitura &&
    prev.edicaoBloqueada === next.edicaoBloqueada,
);

ObjetivosCategoriaCard.displayName = "ObjetivosCategoriaCard";
