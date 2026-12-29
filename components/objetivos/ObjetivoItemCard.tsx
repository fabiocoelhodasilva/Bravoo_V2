"use client";

import { memo, useRef, useState, type PointerEvent, type KeyboardEvent } from "react";
import type { Objetivo } from "@/types/objetivos";
import { clampProgress } from "@/lib/objetivos/objetivos-utils";
import DeleteButton from "@/components/ui/DeleteButton";

type Props = {
  objetivo: Objetivo;
  corCategoria: string;
  isSaving: boolean;
  isDeleting: boolean;
  somenteLeitura?: boolean;
  edicaoBloqueada?: boolean;
  onSaveProgress: (objetivoId: string, progresso: number) => Promise<void>;
  onDelete: (objetivoId: string) => Promise<void>;
};

const MARCAS_PROGRESSO = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];

/* =========================================================
   A primeira posição zera o progresso. Cada uma das dez
   posições seguintes representa 10%, até 100% no canto direito.
========================================================= */
export function calcularProgressoPorPosicao(
  clientX: number,
  esquerda: number,
  largura: number,
) {
  if (!Number.isFinite(clientX) || !Number.isFinite(esquerda) || !Number.isFinite(largura) || largura <= 0) return 0;
  const proporcao = (clientX - esquerda) / largura;
  return Math.min(10, Math.max(0, Math.floor(proporcao * 11))) * 10;
}

/* Um progresso antigo de 72%, por exemplo, mostra sete círculos
   completos e 20% do oitavo, sem alterar o valor no banco. */
export function preenchimentoDaBolinha(valor: number, marca: number) {
  return Math.min(100, Math.max(0, (valor - (marca - 10)) * 10));
}

function ObjetivoItemCardComponent({
  objetivo,
  isSaving,
  isDeleting,
  somenteLeitura = false,
  edicaoBloqueada = false,
  onSaveProgress,
  onDelete,
}: Props) {
  const progressoSalvo = clampProgress(objetivo.progresso_percentual);
  const [rascunho, setRascunho] = useState<number | null>(null);
  const ponteiroRef = useRef<number | null>(null);
  const tecladoRef = useRef<number | null>(null);
  const salvandoRef = useRef(false);

  const bloqueado = somenteLeitura || edicaoBloqueada || isSaving || isDeleting;
  const valor = rascunho ?? progressoSalvo;
  const titulo = objetivo.titulo || "Sem título";

  function valorDoPonteiro(event: PointerEvent<HTMLDivElement>) {
    const retangulo = event.currentTarget.getBoundingClientRect();
    return calcularProgressoPorPosicao(event.clientX, retangulo.left, retangulo.width);
  }

  async function salvar(novoValor: number) {
    setRascunho(null);
    if (bloqueado || salvandoRef.current || novoValor === progressoSalvo) return;

    salvandoRef.current = true;
    try {
      // O componente pai já realiza atualização otimista e restaura
      // o valor em caso de falha. Só gravamos ao concluir o gesto.
      await onSaveProgress(objetivo.id, novoValor);
    } catch {
      // Se outro chamador rejeitar a gravação, exibe o valor da prop.
      setRascunho(null);
    } finally {
      salvandoRef.current = false;
    }
  }

  function iniciarGesto(event: PointerEvent<HTMLDivElement>) {
    if (bloqueado || salvandoRef.current || ponteiroRef.current !== null || event.button !== 0 || !event.isPrimary) return;
    tecladoRef.current = null;
    ponteiroRef.current = event.pointerId;
    event.currentTarget.setPointerCapture(event.pointerId);
    setRascunho(valorDoPonteiro(event));
  }

  function moverGesto(event: PointerEvent<HTMLDivElement>) {
    if (ponteiroRef.current !== event.pointerId || bloqueado) return;
    setRascunho(valorDoPonteiro(event));
  }

  function finalizarGesto(event: PointerEvent<HTMLDivElement>) {
    if (ponteiroRef.current !== event.pointerId) return;
    ponteiroRef.current = null;
    const novoValor = valorDoPonteiro(event);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    void salvar(novoValor);
  }

  function cancelarGesto(event: PointerEvent<HTMLDivElement>) {
    if (ponteiroRef.current !== event.pointerId) return;
    ponteiroRef.current = null;
    setRascunho(null);
  }

  // Teclado e leitores de tela: setas em passos de 10%, Home e End.
  function alterarComTeclado(event: KeyboardEvent<HTMLDivElement>) {
    if (bloqueado || salvandoRef.current || ponteiroRef.current !== null) return;
    const anterior = tecladoRef.current ?? progressoSalvo;
    let proximo: number;

    switch (event.key) {
      case "ArrowRight":
      case "ArrowUp":
        proximo = (Math.floor(anterior / 10) + 1) * 10;
        break;
      case "ArrowLeft":
      case "ArrowDown":
        proximo = (Math.ceil(anterior / 10) - 1) * 10;
        break;
      case "Home":
        proximo = 0;
        break;
      case "End":
        proximo = 100;
        break;
      default:
        return;
    }

    event.preventDefault();
    proximo = Math.min(100, Math.max(0, proximo));
    tecladoRef.current = proximo;
    setRascunho(proximo);
  }

  function confirmarTeclado() {
    if (tecladoRef.current === null) return;
    const proximo = tecladoRef.current;
    tecladoRef.current = null;
    void salvar(proximo);
  }

  return (
    <article className="grid w-full items-center gap-0 py-0.5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:gap-4 md:py-2">
      <div className="flex min-w-0 items-center gap-1.5">
        <div className="min-w-0 flex-1 break-words text-[0.82rem] leading-tight font-medium text-white sm:text-sm md:text-[1.05rem]">
          {titulo}
        </div>
        <span
          className="shrink-0 text-[0.73rem] font-bold leading-none tabular-nums text-[var(--color-4,#5dc6a1)] sm:text-sm md:text-[1.05rem]"
          aria-label={`${valor}% concluído`}
        >
          {valor}%{valor === 100 ? " ✓" : ""}
        </span>
        {!somenteLeitura && (
          <DeleteButton
            onClick={() => onDelete(objetivo.id)}
            disabled={isDeleting || isSaving || edicaoBloqueada}
            ariaLabel={`Excluir objetivo ${titulo}`}
            title="Excluir objetivo"
            className="mt-0 h-6 w-6 shrink-0 border-0 bg-transparent p-0 text-white/40 hover:bg-transparent hover:text-[#ff8f8f]"
          />
        )}
      </div>

      <div
        role="slider"
        aria-label={`Progresso do objetivo ${titulo}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={valor}
        aria-valuetext={`${valor}% concluído`}
        aria-disabled={bloqueado}
        aria-orientation="horizontal"
        tabIndex={bloqueado ? -1 : 0}
        onPointerDown={iniciarGesto}
        onPointerMove={moverGesto}
        onPointerUp={finalizarGesto}
        onPointerCancel={cancelarGesto}
        onLostPointerCapture={cancelarGesto}
        onKeyDown={alterarComTeclado}
        onKeyUp={confirmarTeclado}
        onBlur={confirmarTeclado}
        className={`grid h-7 w-full touch-pan-y select-none grid-cols-[repeat(11,minmax(0,1fr))] items-center rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-4,#5dc6a1)] ${bloqueado ? "cursor-default" : "cursor-pointer"}`}
        style={{ touchAction: "pan-y" }}
      >
        {/* Zero é uma posição válida, sem ser confundido com uma bolinha de 10%. */}
        <span aria-hidden="true" className="text-center text-[0.64rem] font-semibold text-white/45 sm:text-xs md:text-[0.9rem]">
          0
        </span>
        {MARCAS_PROGRESSO.map((marca) => {
          const preenchimento = preenchimentoDaBolinha(valor, marca);
          return (
            <span key={marca} aria-hidden="true" className="grid h-full place-items-center">
              <span
                className="block aspect-square w-[min(57.6%,17.6px)] md:w-[min(72%,22px)] rounded-full border transition-colors duration-75"
                style={{
                  borderColor: preenchimento > 0 ? "var(--color-4,#5dc6a1)" : "rgba(255,255,255,0.21)",
                  background: preenchimento > 0
                    ? `linear-gradient(to right, var(--color-4,#5dc6a1) ${preenchimento}%, #272727 ${preenchimento}%)`
                    : "#272727",
                }}
              />
            </span>
          );
        })}
      </div>
      {isSaving && <span className="sr-only" role="status">Salvando progresso</span>}
    </article>
  );
}

export const ObjetivoItemCard = memo(
  ObjetivoItemCardComponent,
  (prev, next) =>
    prev.objetivo.id === next.objetivo.id &&
    prev.objetivo.titulo === next.objetivo.titulo &&
    prev.objetivo.progresso_percentual === next.objetivo.progresso_percentual &&
    prev.corCategoria === next.corCategoria &&
    prev.isSaving === next.isSaving &&
    prev.isDeleting === next.isDeleting &&
    prev.somenteLeitura === next.somenteLeitura &&
    prev.edicaoBloqueada === next.edicaoBloqueada &&
    prev.onSaveProgress === next.onSaveProgress &&
    prev.onDelete === next.onDelete,
);

ObjetivoItemCard.displayName = "ObjetivoItemCard";
