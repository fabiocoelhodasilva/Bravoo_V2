"use client";

import { useEffect, useRef } from "react";
import type { DadosClassificacaoMandalas } from "@/lib/gamificacao/geral/classificacao-mandalas";
import { EstrelaClassificacao } from "./ClassificacaoUsuario";

const IMAGEM_MANDALA = "/imagens/joias/mandala_5.png";

type ClassificacoesModalProps = {
  dados: DadosClassificacaoMandalas;
  onClose: () => void;
};

/* =========================================================
   Janela de classificações da temporada.
   Sem ranking, sem cores específicas e sem intervalos.
========================================================= */

export default function ClassificacoesModal({
  dados,
  onClose,
}: ClassificacoesModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { classificacao, categorias } = dados;

  const proximaCategoria = categorias.find(
    (categoria) => categoria.ordem > classificacao.categoria_ordem
  );

  const mandalasFaltantes = proximaCategoria
    ? Math.max(
        0,
        proximaCategoria.mandalas_minimas - classificacao.total_mandalas
      )
    : 0;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    // Modal nativo: foco, navegação por teclado e fundo inativo.
    const overflowAnterior = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = "hidden";

    return () => {
      dialog.close();
      document.body.style.overflow = overflowAnterior;
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="titulo-classificacoes-mandalas"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="fixed inset-0 m-auto max-h-[calc(100dvh_-_1.5rem)] w-[calc(100%_-_1.5rem)] max-w-[420px] overflow-y-auto rounded-[20px] border border-white/10 bg-[#171717] p-0 text-white shadow-2xl backdrop:bg-black/75"
    >
      <div className="p-3.5 sm:p-5">
        <header className="mb-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="titulo-classificacoes-mandalas"
              className="text-xl font-extrabold text-[var(--color-2)]"
            >
              Classificações
            </h2>
            <p className="mt-1 text-xs text-white/55">
              Temporada {classificacao.ano_referencia} ·{" "}
              {classificacao.total_mandalas}{" "}
              {classificacao.total_mandalas === 1 ? "mandala" : "mandalas"}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar classificações"
            className="-mr-1 -mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-2xl font-bold leading-none text-[var(--color-2)] transition hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-2)]"
          >
            ×
          </button>
        </header>

        <div className="mb-1 grid grid-cols-[minmax(0,1fr)_auto] gap-2 px-2 text-[0.68rem] font-semibold text-white/55">
          <span>Categoria</span>
          <span>Mandalas</span>
        </div>

        <ul className="flex list-none flex-col gap-0.5 p-0">
          {categorias.map((categoria) => {
            const atual = categoria.id === classificacao.categoria_id;
            const conquistada =
              categoria.ordem <= classificacao.categoria_ordem;

            return (
              <li
                key={categoria.id}
                aria-current={atual ? "step" : undefined}
                className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-md border px-2 py-[5px] text-[0.78rem] sm:text-sm ${
                  atual
                    ? "border-white/20 bg-white/[0.08]"
                    : "border-transparent bg-white/[0.025]"
                }`}
              >
                <div className="min-w-0">
                  <span className={atual ? "font-bold" : "font-medium"}>
                    {categoria.nome}
                  </span>
                  <span className="ml-1.5 inline-flex align-middle">
                    <EstrelaClassificacao
                      conquistada={conquistada}
                      className="text-sm"
                    />
                    <span className="sr-only">
                      {conquistada ? "Conquistada" : "Ainda não conquistada"}
                    </span>
                  </span>
                  {atual && (
                    <span className="ml-1.5 text-[0.65rem] text-white/55">
                      (Atual)
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-end gap-1.5 tabular-nums text-white/85">
                  <span>{categoria.mandalas_minimas}</span>
                  <img
                    src={IMAGEM_MANDALA}
                    alt=""
                    width={17}
                    height={17}
                    className="h-[17px] w-[17px] shrink-0 object-contain"
                    draggable={false}
                  />
                </div>
              </li>
            );
          })}
        </ul>

        <p className="mt-3 border-t border-white/10 pt-3 text-center text-xs text-white/70">
          {proximaCategoria ? (
            <>
              {mandalasFaltantes === 1 ? "Falta" : "Faltam"}{" "}
              <strong className="text-white">
                {mandalasFaltantes}{" "}
                {mandalasFaltantes === 1 ? "mandala" : "mandalas"}
              </strong>{" "}
              para {proximaCategoria.nome}.
            </>
          ) : (
            <>Você alcançou a classificação máxima da temporada!</>
          )}
        </p>
      </div>
    </dialog>
  );
}
