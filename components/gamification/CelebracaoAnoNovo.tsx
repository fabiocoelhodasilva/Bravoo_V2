"use client";

import { useEffect, useRef, useState } from "react";
import { consultarCelebracaoAnoNovo } from "@/lib/gamificacao/geral/ano-novo";

const DURACAO_MS = 6500;

/* =========================================================
   Fogos de artifício — canvas responsivo, sem imagens, áudio
   ou bibliotecas adicionais. Respeita movimento reduzido.
========================================================= */

type Cor = readonly [string, string, string];
const OURO: Cor = ["#ffb94b", "#ffe5a2", "#fff7dc"];
const VIOLETA: Cor = ["#a35bdc", "#cba3ff", "#efe0ff"];
const MENTA: Cor = ["#43c8a0", "#9df6d7", "#e3fff6"];
const AZUL: Cor = ["#4c9be8", "#91d8ff", "#e5f5ff"];
const RUBI: Cor = ["#e96375", "#ff9b91", "#ffe2ce"];

const LANCAMENTOS = [
  { t: 0.02, x: 0.18, y: 0.24, cor: OURO, partida: 0.23 },
  { t: 0.26, x: 0.82, y: 0.21, cor: VIOLETA, partida: 0.76 },
  { t: 0.90, x: 0.11, y: 0.70, cor: MENTA, partida: 0.16 },
  { t: 1.16, x: 0.86, y: 0.71, cor: RUBI, partida: 0.81 },
  { t: 1.60, x: 0.47, y: 0.13, cor: AZUL, partida: 0.49 },
  { t: 2.03, x: 0.23, y: 0.34, cor: VIOLETA, partida: 0.20 },
  { t: 2.45, x: 0.77, y: 0.33, cor: OURO, partida: 0.79 },
  { t: 3.04, x: 0.17, y: 0.79, cor: AZUL, partida: 0.19 },
  { t: 3.38, x: 0.84, y: 0.79, cor: MENTA, partida: 0.84 },
  { t: 3.95, x: 0.32, y: 0.16, cor: OURO, partida: 0.32 },
  { t: 4.15, x: 0.68, y: 0.17, cor: RUBI, partida: 0.68 },
  { t: 4.55, x: 0.50, y: 0.72, cor: OURO, partida: 0.50 },
] as const;

type Fagulha = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  vida: number;
  duracao: number;
  cor: string;
  tamanho: number;
};

type Foguete = {
  inicio: number;
  duracao: number;
  x: number;
  y: number;
  partida: number;
  cor: Cor;
};

export function iniciarFogosAnoNovo(canvas: HTMLCanvasElement): () => void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};

  const reduzirMovimento = window.matchMedia("(prefers-reduced-motion: reduce)");
  let largura = 1;
  let altura = 1;
  let escala = 1;
  let frame = 0;
  let anterior = 0;
  let tempo = 0;
  let proximo = 0;
  let encerrado = false;
  let foguetes: Foguete[] = [];
  let fagulhas: Fagulha[] = [];

  function tamanhoCanvas() {
    largura = Math.max(1, canvas.clientWidth);
    altura = Math.max(1, canvas.clientHeight);
    escala = Math.min(1.55, Math.max(0.74, Math.min(largura, altura) / 520));
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    canvas.width = Math.round(largura * dpr);
    canvas.height = Math.round(altura * dpr);
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (reduzirMovimento.matches) desenharEstatico();
  }

  function escolherCor(paleta: Cor) {
    return paleta[Math.floor(Math.random() * paleta.length)];
  }

  // Fagulhas irradiam em todas as direções e perdem velocidade com o ar.
  function explodir(x: number, y: number, paleta: Cor) {
    const total = largura < 600 ? 80 : 105;
    const rotacao = Math.random() * Math.PI * 2;
    for (let i = 0; i < total; i++) {
      const angulo = rotacao + (i / total) * Math.PI * 2 + (Math.random() - 0.5) * 0.13;
      const camada = i % 4 === 0 ? 0.45 : 1;
      const velocidade = (135 + Math.random() * 175) * escala * camada;
      const vida = 1.25 + Math.random() * 0.85;
      fagulhas.push({
        x, y,
        vx: Math.cos(angulo) * velocidade,
        vy: Math.sin(angulo) * velocidade,
        vida,
        duracao: vida,
        cor: escolherCor(paleta),
        tamanho: 0.8 + Math.random() * 1.25,
      });
    }
    // Um núcleo dourado fino acrescenta contraste sem criar uma tela de flash.
    for (let i = 0; i < 20; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (30 + Math.random() * 85) * escala;
      const vida = 0.65 + Math.random() * 0.65;
      fagulhas.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        vida, duracao: vida, cor: "#fff2ce", tamanho: 0.9,
      });
    }
  }

  function risco(x1: number, y1: number, x2: number, y2: number, cor: string,
    alpha: number, espessura: number) {
    ctx!.globalAlpha = Math.min(1, Math.max(0, alpha));
    ctx!.strokeStyle = cor;
    ctx!.lineWidth = espessura;
    ctx!.lineCap = "round";
    ctx!.beginPath();
    ctx!.moveTo(x1, y1);
    ctx!.lineTo(x2, y2);
    ctx!.stroke();
  }

  function ponto(x: number, y: number, cor: string, alpha: number, raio: number) {
    ctx!.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx!.fillStyle = cor;
    ctx!.beginPath();
    ctx!.arc(x, y, raio, 0, Math.PI * 2);
    ctx!.fill();
  }

  // Modo estático e sem cintilação, para quem prefere movimento reduzido.
  function desenharEstatico() {
    ctx!.clearRect(0, 0, largura, altura);
    const decoracoes = [LANCAMENTOS[0], LANCAMENTOS[1], LANCAMENTOS[2], LANCAMENTOS[3]];
    decoracoes.forEach((f) => {
      const x = largura * f.x, y = altura * f.y;
      const raio = 72 * escala;
      for (let i = 0; i < 32; i++) {
        const a = (i / 32) * Math.PI * 2;
        const r = raio * (i % 3 === 0 ? 0.75 : 1);
        risco(x + Math.cos(a) * r * 0.28, y + Math.sin(a) * r * 0.28,
          x + Math.cos(a) * r, y + Math.sin(a) * r, f.cor[i % 3], 0.72, 1.35);
        ponto(x + Math.cos(a) * (r + 7), y + Math.sin(a) * (r + 7),
          f.cor[i % 3], 0.8, 1.2);
      }
    });
    ctx!.globalAlpha = 1;
  }

  function posicao(f: Foguete, p: number) {
    const fracao = Math.max(0, Math.min(1, p));
    const subida = 1 - Math.pow(1 - fracao, 1.35);
    return {
      x: largura * (f.partida + (f.x - f.partida) * fracao),
      y: altura + 24 - subida * (altura + 24 - altura * f.y),
    };
  }

  function animar(agora: number) {
    if (encerrado || reduzirMovimento.matches) return;

    const dt = anterior === 0 ? 0 : Math.min(0.05, (agora - anterior) / 1000);
    anterior = agora;
    tempo += dt;

    ctx!.clearRect(0, 0, largura, altura);

    while (proximo < LANCAMENTOS.length && LANCAMENTOS[proximo].t <= tempo) {
      const f = LANCAMENTOS[proximo++];
      foguetes.push({ inicio: tempo, duracao: 0.52 + Math.random() * 0.17,
        x: f.x, y: f.y, partida: f.partida, cor: f.cor });
    }

    for (const f of foguetes) {
      const p = (tempo - f.inicio) / f.duracao;
      if (p >= 1) {
        explodir(largura * f.x, altura * f.y, f.cor);
        continue;
      }
      const { x, y } = posicao(f, p);
      // Rastro do foguete, com pequenas partículas de luz.
      for (let j = 10; j > 0; j--) {
        const a = posicao(f, p - j * 0.023);
        const b = posicao(f, p - (j - 1) * 0.023);
        risco(a.x, a.y, b.x, b.y, f.cor[0], (1 - j / 11) * 0.8, 1.2);
      }
      ponto(x, y, f.cor[1], 0.95, 2.3);
    }
    foguetes = foguetes.filter((f) => tempo - f.inicio < f.duracao);

    for (const s of fagulhas) {
      s.vida -= dt;
      if (s.vida <= 0) continue;
      const resistencia = Math.exp(-1.45 * dt);
      s.vx *= resistencia;
      s.vy = s.vy * resistencia + 75 * escala * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      const vida = s.vida / s.duracao;
      const alpha = Math.min(0.96, Math.pow(vida, 0.82));
      // Cada raio deixa uma cauda luminosa, não apenas uma bolinha.
      risco(s.x - s.vx * 0.075, s.y - s.vy * 0.075, s.x, s.y,
        s.cor, alpha * 0.7, s.tamanho * 0.95);
      ponto(s.x, s.y, s.cor, alpha, s.tamanho * 0.63);
    }
    fagulhas = fagulhas.filter((s) => s.vida > 0);
    ctx!.globalAlpha = 1;

    if (proximo < LANCAMENTOS.length || foguetes.length || fagulhas.length) {
      frame = window.requestAnimationFrame(animar);
    }
  }

  function reiniciarMovimento() {
    window.cancelAnimationFrame(frame);
    ctx!.clearRect(0, 0, largura, altura);
    if (reduzirMovimento.matches) {
      desenharEstatico();
      return;
    }

    // Reinicia somente se a preferência de acessibilidade for alterada.
    anterior = 0;
    tempo = 0;
    proximo = 0;
    foguetes = [];
    fagulhas = [];
    frame = window.requestAnimationFrame(animar);
  }

  tamanhoCanvas();
  if (reduzirMovimento.matches) desenharEstatico();
  else frame = window.requestAnimationFrame(animar);

  window.addEventListener("resize", tamanhoCanvas);
  reduzirMovimento.addEventListener("change", reiniciarMovimento);

  return () => {
    encerrado = true;
    window.cancelAnimationFrame(frame);
    window.removeEventListener("resize", tamanhoCanvas);
    reduzirMovimento.removeEventListener("change", reiniciarMovimento);
    foguetes = [];
    fagulhas = [];
  };
}

/* =========================================================
   Estilo da celebração: isolado do restante da página.
========================================================= */

const ESTILO = `
.bravoo-ano-novo {
  position: fixed; inset: 0; margin: 0; padding: 0; border: 0;
  width: 100%; height: 100%; height: 100dvh;
  max-width: none; max-height: none; overflow: hidden;
  color: #fff; isolation: isolate;
  background: radial-gradient(ellipse at 50% 42%, #19132d 0%, #0b0e1b 42%, #04050a 82%);
}
.bravoo-ano-novo::backdrop { background: #04050a; }
.bravoo-ano-novo__canvas {
  position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 0;
}
.bravoo-ano-novo__centro {
  position: absolute; inset: 0; z-index: 1; display: grid; place-items: center;
  text-align: center; padding: 20px; pointer-events: none;
}
.bravoo-ano-novo__mensagem {
  position: relative; width: min(100%, 700px); padding: 25px 0 30px;
  animation: bravoo-ano-novo-entrada 900ms ease-out both;
}
.bravoo-ano-novo__mensagem::before {
  content: ""; position: absolute; inset: -38% -20%; z-index: -1;
  background: radial-gradient(ellipse at center, #080b18d9 0%, #080b1850 42%, transparent 70%);
  pointer-events: none;
}
.bravoo-ano-novo__titulo { margin: 0; padding: 0; font-family: inherit; font-weight: 800; line-height: 1; }
.bravoo-ano-novo__feliz {
  display: block; font-size: clamp(30px, 7vw, 64px); letter-spacing: .055em;
  text-shadow: 0 3px 19px #000c, 0 0 28px #e2efff35;
}
.bravoo-ano-novo__ano {
  display: block; margin-top: .14em; font-size: clamp(76px, 22vw, 190px);
  line-height: 1.05; font-weight: 900; letter-spacing: -.065em; padding: 0 .09em .06em 0;
  color: #ffda81;
  background: linear-gradient(165deg, #fff7d5 4%, #ffe099 23%, #f0ad40 51%, #ffdc89 71%, #bd762a 96%);
  -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent;
  filter: drop-shadow(0 5px 18px #e8a14140) drop-shadow(0 2px 2px #000b);
}
.bravoo-ano-novo__familia {
  margin: 12px 0 0; font-size: clamp(13px, 3.8vw, 22px);
  font-weight: 650; letter-spacing: .10em; color: #f2e4cc;
  text-shadow: 0 2px 15px #000;
}
.bravoo-ano-novo__incentivo {
  max-width: 480px; margin: 18px auto 0;
  font-size: clamp(14px, 3.6vw, 20px); font-weight: 500; line-height: 1.5;
  color: #f2e9dd; text-shadow: 0 2px 12px #000;
  text-wrap: balance;
}
.bravoo-ano-novo__incentivo strong { color: #ffda81; font-weight: 700; }
.bravoo-ano-novo__fechar {
  position: absolute; z-index: 2;
  top: max(14px, env(safe-area-inset-top, 0px));
  right: max(14px, env(safe-area-inset-right, 0px));
  display: grid; place-items: center; width: 44px; height: 44px;
  border: 1px solid #e9a84a50; border-radius: 50%;
  background: #10121dc9; color: var(--color-2, #e9891d);
  font-family: inherit; font-weight: 600; font-size: 28px; line-height: 1;
  cursor: pointer;
}
.bravoo-ano-novo__fechar:hover { background: #322418; }
.bravoo-ano-novo__fechar:focus-visible { outline: 2px solid #ffd58b; outline-offset: 3px; }
@keyframes bravoo-ano-novo-entrada {
  from { opacity: 0; transform: translateY(9px) scale(.96); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}
@media (max-height: 420px) and (min-width: 540px) {
  .bravoo-ano-novo__ano { font-size: clamp(70px, 29vh, 120px); }
  .bravoo-ano-novo__feliz { font-size: clamp(24px, 10vh, 42px); }
  .bravoo-ano-novo__familia { margin-top: 0; }
  .bravoo-ano-novo__mensagem { padding: 8px 0; }
  .bravoo-ano-novo__incentivo {
    margin-top: 10px; font-size: clamp(13px, 4vh, 17px); line-height: 1.35;
  }
}
@media (prefers-reduced-motion: reduce) {
  .bravoo-ano-novo__mensagem { animation: none; }
}
`;

/* =========================================================
   Modal de Ano Novo. O relógio começa somente ao abrir.
========================================================= */

export function ModalAnoNovo({
  ano,
  onClose,
}: {
  ano: number;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const dialog = dialogRef.current;
    const canvas = canvasRef.current;
    if (!dialog || !canvas) return;

    const overflowAnterior = document.body.style.overflow;
    if (!dialog.open) dialog.showModal();
    document.body.style.overflow = "hidden";

    const pararFogos = iniciarFogosAnoNovo(canvas);
    let fechou = false;
    function fechar() {
      if (fechou) return;
      fechou = true;
      onCloseRef.current();
    }

    // Não desconta o tempo em uma aba escondida.
    let restante = DURACAO_MS;
    let inicio = 0;
    let timer: number | undefined;
    function pausar() {
      if (timer === undefined) return;
      window.clearTimeout(timer);
      timer = undefined;
      restante = Math.max(0, restante - (performance.now() - inicio));
    }
    function retomar() {
      if (document.visibilityState !== "visible" || timer !== undefined || fechou) return;
      inicio = performance.now();
      timer = window.setTimeout(fechar, restante);
    }
    function aoAlterarVisibilidade() {
      if (document.visibilityState === "visible") retomar();
      else pausar();
    }
    document.addEventListener("visibilitychange", aoAlterarVisibilidade);
    retomar();

    return () => {
      fechou = true;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", aoAlterarVisibilidade);
      pararFogos();
      if (dialog.open) dialog.close();
      document.body.style.overflow = overflowAnterior;
    };
  }, [ano]);

  return (
    <dialog
      ref={dialogRef}
      className="bravoo-ano-novo"
      aria-labelledby="bravoo-ano-novo-titulo"
      aria-describedby="bravoo-ano-novo-incentivo"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <style>{ESTILO}</style>
      <canvas ref={canvasRef} className="bravoo-ano-novo__canvas" aria-hidden="true" />
      <div className="bravoo-ano-novo__centro">
        <div className="bravoo-ano-novo__mensagem">
          <h1 id="bravoo-ano-novo-titulo" className="bravoo-ano-novo__titulo">
            <span className="bravoo-ano-novo__feliz">Feliz</span>{" "}
            <span className="bravoo-ano-novo__ano">{ano}!</span>
          </h1>
          <p className="bravoo-ano-novo__familia">Família Bravoo</p>
          <p id="bravoo-ano-novo-incentivo" className="bravoo-ano-novo__incentivo">
            Aproveite a <strong>temporada {ano}</strong> para alcançar uma graduação ainda maior na sua Jornada Bravoo!
          </p>
        </div>
      </div>
      <button
        type="button"
        className="bravoo-ano-novo__fechar"
        aria-label="Fechar celebração"
        onClick={onClose}
      >
        ×
      </button>
    </dialog>
  );
}

/* =========================================================
   Controle por perfil e temporada.
   A RPC decide se pode abrir; uma mesma sessão não registra
   novamente ao voltar à Home ou atualizar a página.
========================================================= */

function obterAnoPrevia(): number | null {
  if (process.env.NODE_ENV !== "development") return null;
  const valor = new URLSearchParams(window.location.search).get("previewAnoNovo");
  if (!valor || !/^\d{4}$/.test(valor)) return null;
  const ano = Number(valor);
  return ano >= 2027 && ano <= 9998 ? ano : null;
}

type CelebracaoAnoNovoProps = {
  perfilId: string;
  anoReferencia: number;
};

export default function CelebracaoAnoNovo({
  perfilId,
  anoReferencia,
}: CelebracaoAnoNovoProps) {
  const chave = `${perfilId}:${anoReferencia}`;
  const [celebracao, setCelebracao] = useState<{ chave: string; ano: number } | null>(null);
  const requisicaoRef = useRef<{ chave: string; promessa: Promise<number | null> } | null>(null);

  useEffect(() => {
    if (!perfilId) return;
    let ativo = true;
    let iniciou = false;
    let apresentou = false;
    let resposta: number | null | undefined;

    function mostrarQuandoVisivel() {
      if (!ativo || apresentou || document.visibilityState !== "visible" ||
          resposta === undefined || resposta === null) return;
      apresentou = true;
      setCelebracao({ chave, ano: resposta });
    }

    function aoExibirPagina() {
      if (!ativo || document.visibilityState !== "visible") return;
      if (iniciou) {
        mostrarQuandoVisivel();
        return;
      }
      iniciou = true;

      // O mesmo pedido é reaproveitado mesmo se o React montar o efeito
      // duas vezes em StrictMode. Não perde a autorização recebida.
      if (requisicaoRef.current?.chave !== chave) {
        const anoPrevia = obterAnoPrevia();
        const promessa = anoPrevia !== null
          ? Promise.resolve(anoPrevia)
          : consultarCelebracaoAnoNovo(perfilId);
        requisicaoRef.current = { chave, promessa };
      }

      const promessa = requisicaoRef.current.promessa;
      void promessa.then((ano) => {
        if (!ativo) return;
        resposta = ano;
        mostrarQuandoVisivel();
      }).catch((erro) => {
        // Não impede o carregamento da Home se o serviço falhar.
        if (ativo && process.env.NODE_ENV === "development") {
          console.error("Erro ao consultar celebração de Ano Novo:", erro);
        }
      });
    }

    aoExibirPagina();
    document.addEventListener("visibilitychange", aoExibirPagina);

    return () => {
      ativo = false;
      document.removeEventListener("visibilitychange", aoExibirPagina);
    };
  }, [perfilId, chave]);

  if (celebracao?.chave !== chave) return null;

  return (
    <ModalAnoNovo
      key={chave}
      ano={celebracao.ano}
      onClose={() => setCelebracao((anterior) =>
        anterior?.chave === chave ? null : anterior)}
    />
  );
}
