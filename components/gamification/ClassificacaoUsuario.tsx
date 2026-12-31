"use client";

import type { DadosClassificacaoMandalas } from "@/lib/gamificacao/geral/classificacao-mandalas";
import type { ResumoEstrelasBiblia } from "@/lib/gamificacao/geral/use-estrelas-biblia";

type ClassificacaoUsuarioProps = {
  dados: DadosClassificacaoMandalas | null;
  estrelasBiblia?: ResumoEstrelasBiblia | null;
  onAbrir: () => void;
  onAbrirEstrelas: () => void;
};

/* =========================================================
   Linha compacta abaixo da saudação, nos dois layouts.
   Graduação (mandalas) e estrelas (Bíblia) são independentes.
========================================================= */

const SELO =
  "inline-flex h-7 min-w-0 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-[#4d3f25] bg-gradient-to-br from-[#201c15] to-[#141313] px-2.5 text-xs font-semibold leading-none text-white/90 sm:h-8 sm:px-3 sm:text-sm xl:h-10 xl:text-xl";

export default function ClassificacaoUsuario({
  dados,
  estrelasBiblia,
  onAbrir,
  onAbrirEstrelas,
}: ClassificacaoUsuarioProps) {
  if (!dados && !estrelasBiblia) return null;

  const classificacao = dados?.classificacao;

  // O banco informa a pedra e a cor do ciclo atual, inclusive quando há 0 estrelas.
  const descricaoEstrelas = estrelasBiblia
    ? `Bíblia: ${estrelasBiblia.total_estrelas} de 66 estrelas, ${estrelasBiblia.numero_ciclo}º ciclo — ${estrelasBiblia.tipo_estrela}`
    : "";

  return (
    <div className="mx-auto flex w-full min-w-0 flex-wrap items-center justify-center gap-1.5 text-xs font-semibold text-white/90 sm:gap-2 sm:text-sm xl:text-xl">
      {classificacao && (
        <div className="flex min-w-0 items-center justify-center gap-1.5 sm:gap-2">
          <span className="whitespace-nowrap">Graduação:</span>
          <button
            type="button"
            onClick={onAbrir}
            aria-haspopup="dialog"
            aria-label={`Graduação: ${classificacao.categoria_nome}. Ver graduações.`}
            className={`${SELO} transition hover:border-[#a68a4d] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-2)]`}
          >
            {classificacao.categoria_nome}
          </button>
        </div>
      )}

      {estrelasBiblia && (
        <button
          type="button"
          onClick={onAbrirEstrelas}
          aria-haspopup="dialog"
          aria-label={`${descricaoEstrelas}. Ver livros bíblicos.`}
          title={descricaoEstrelas}
          className={`${SELO} tabular-nums transition hover:border-[#a68a4d] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-2)]`}
        >
          <span aria-hidden="true">{estrelasBiblia.total_estrelas}</span>
          <span
            aria-hidden="true"
            className="inline-block select-none text-[1.05rem] leading-none xl:text-[1.4rem]"
            style={{
              color: estrelasBiblia.cor,
              backgroundImage: `linear-gradient(150deg, #ffffff 0%, ${estrelasBiblia.cor} 45%, ${estrelasBiblia.cor} 100%)`,
              backgroundClip: "text",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              filter: `drop-shadow(0 0 2px ${estrelasBiblia.cor}55)`,
            }}
          >
            ★
          </span>
        </button>
      )}
    </div>
  );
}
