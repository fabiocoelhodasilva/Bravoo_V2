"use client";

import type { DadosClassificacaoMandalas } from "@/lib/gamificacao/geral/classificacao-mandalas";

type EstrelaClassificacaoProps = {
  conquistada: boolean;
  className?: string;
};

/* =========================================================
   Estrela dourada com efeito metálico discreto.
   A categoria não tem uma cor individual.
========================================================= */

export function EstrelaClassificacao({
  conquistada,
  className = "",
}: EstrelaClassificacaoProps) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block select-none text-center leading-none ${className}`}
      style={
        conquistada
          ? {
              color: "#D4AF37",
              backgroundImage:
                "linear-gradient(145deg, #FFF0AB 0%, #F6CF60 38%, #D4AF37 65%, #B98222 100%)",
              backgroundClip: "text",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              filter: "drop-shadow(0 0 2px #D4AF3730)",
            }
          : { color: "rgba(255,255,255,0.30)" }
      }
    >
      {conquistada ? "★" : "☆"}
    </span>
  );
}

type ClassificacaoUsuarioProps = {
  dados: DadosClassificacaoMandalas | null;
  onAbrir: () => void;
};

/* =========================================================
   Linha compacta logo abaixo da saudação.
   Um único selo com a categoria, a quantidade de estrelas e uma
   estrela dourada. A janela completa continua acessível pelo selo.
========================================================= */

export default function ClassificacaoUsuario({
  dados,
  onAbrir,
}: ClassificacaoUsuarioProps) {
  if (!dados) return null;

  const { classificacao, categorias } = dados;
  const estrelasConquistadas = categorias.filter(
    (categoria) => categoria.ordem <= classificacao.categoria_ordem
  ).length;

  return (
    <div className="mx-auto flex w-full min-w-0 flex-wrap items-center justify-center gap-1.5 text-xs font-semibold text-white/90 sm:gap-2 sm:text-sm xl:text-xl">
      <span className="whitespace-nowrap">Graduação:</span>

      {/* Selo único: categoria e quantidade de estrelas. */}
      <button
        type="button"
        onClick={onAbrir}
        aria-haspopup="dialog"
        aria-label={`Graduação: ${classificacao.categoria_nome}, ${estrelasConquistadas} de ${categorias.length} estrelas conquistadas. Ver graduações.`}
        className="inline-flex min-w-0 items-center justify-center gap-2 whitespace-nowrap rounded-full border border-[#4d3f25] bg-gradient-to-br from-[#201c15] to-[#141313] px-2.5 py-1.5 text-xs font-semibold text-white/90 transition hover:border-[#a68a4d] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-2)] sm:px-3 sm:text-sm xl:text-xl"
      >
        <span>{classificacao.categoria_nome}</span>

        <span
          aria-hidden="true"
          className="h-3.5 w-px shrink-0 bg-[#50442f] xl:h-5"
        />

        <span className="inline-flex items-center gap-1.5 tabular-nums">
          <span>{estrelasConquistadas}</span>
          <EstrelaClassificacao
            conquistada
            className="text-[1.05rem] xl:text-[1.4rem]"
          />
        </span>
      </button>
    </div>
  );
}
