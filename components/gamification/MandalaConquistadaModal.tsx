"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { MANDALA_ANIMACAO_PENDENTE } from "./MandalaVooCalendario";

/* =========================================================
   Tipos
========================================================= */

type MandalaConquistadaModalProps = {
  aberto: boolean;
  onFechar: () => void;
};

/* =========================================================
   Componente
========================================================= */

export default function MandalaConquistadaModal({
  aberto,
  onFechar,
}: MandalaConquistadaModalProps) {
  const router = useRouter();
  const onFecharRef = useRef(onFechar);

  useEffect(() => {
    onFecharRef.current = onFechar;
  }, [onFechar]);

  useEffect(() => {
    if (!aberto) return;

    const agora = new Date();
    const data = `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, "0")}-${String(agora.getDate()).padStart(2, "0")}`;
    const timer = window.setTimeout(() => {
      try {
        sessionStorage.setItem(MANDALA_ANIMACAO_PENDENTE, data);
      } catch {
        // O redirecionamento continua mesmo com armazenamento indisponivel.
      }
      onFecharRef.current();
      router.replace("/aluno");
    }, 2000);

    return () => window.clearTimeout(timer);
  }, [aberto, router]);

  // Mantém a imagem montada e carregada mesmo com o modal fechado.
  return (
    <div
      className={
        aberto
          ? "fixed inset-0 z-[10000] flex items-center justify-center bg-black/80 px-4 backdrop-blur-sm"
          : "hidden"
      }
      aria-hidden={!aberto}
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-mandala-conquistada"
    >
      <div
        className="w-full max-w-[420px] rounded-[28px] border border-white/15 bg-[#111318] p-6 text-center shadow-[0_25px_90px_rgba(0,0,0,0.65)]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="relative mx-auto flex h-32 w-32 items-center justify-center">
          <Image
            src="/imagens/joias/mandala_5.png"
            alt="Mandala do Bravoo"
            width={128}
            height={128}
            unoptimized
            loading="eager"
            fetchPriority="high"
            className="h-full w-full object-contain"
          />
        </div>

        <p className="mt-5 text-xs font-bold uppercase tracking-[0.18em] text-[#f1e6a7]">
          Conquista diária
        </p>

        <h2
          id="titulo-mandala-conquistada"
          className="mt-2 bg-gradient-to-r from-[#e9891d] via-[#5dc6a1] to-[#a35bdc] bg-clip-text text-3xl font-black text-transparent"
        >
          Mandala conquistada!
        </h2>

        <p className="mt-5 text-[0.95rem] leading-relaxed text-white/80">
          Parabéns! Você conquistou as cinco joias de hoje e completou sua
          Mandala.
        </p>

        <p className="mt-6 text-sm text-white/60" role="status">
          Sua Mandala vai para o calendário em instantes...
        </p>
      </div>
    </div>
  );
}