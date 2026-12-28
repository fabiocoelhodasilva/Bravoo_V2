"use client";

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { X } from "lucide-react";
import {
  INICIO_JARDIM_JAPONES,
  MAPA_JARDINS,
  REQUISITO_FLORES,
  REQUISITO_JARDIM_DAS_FLORES,
  REQUISITO_JARDIM_JAPONES,
  getEstadoJornadaJardim,
  getProgressoCaminhada,
} from "@/lib/gamificacao/jardim/jardins-config";

// Apenas os jardins que podem estar concluídos na jornada atual.
export type JardimVisitavel = "deserto" | "flores";

// A visita acompanha a mesma regra de avanço já usada pelo mapa.
export function podeVisitarJardim(
  jardim: JardimVisitavel,
  jardimAtual: ReturnType<typeof getEstadoJornadaJardim>["jardimAtual"],
) {
  return jardim === "deserto"
    ? jardimAtual === "flores" || jardimAtual === "japones"
    : jardimAtual === "japones";
}

type Props = {
  pontuacao: number | null;
  usuarioId: string | null;
  carregando: boolean;
  erro: boolean;
  onTentarNovamente: () => void;
  onClose: () => void;
  onEntrarJardim: () => void;
  onVisitarJardim: (jardim: JardimVisitavel) => void;
};
type Ponto = { x: number; y: number; width?: number; height?: number };
const posicao = (p: Ponto): CSSProperties => ({ left: `${p.x}%`, top: `${p.y}%`,
  ...(p.width !== undefined ? { width: `${p.width}%`, height: `${p.height}%` } : {}) });

export default function JardinsMapaPanel({ pontuacao, usuarioId, carregando, erro, onTentarNovamente, onClose, onEntrarJardim, onVisitarJardim }: Props) {
  const [comemorando, setComemorando] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const pronto = !carregando && !erro && pontuacao !== null;
  const passos = getProgressoCaminhada(pontuacao ?? 0);
  const estadoJornada = getEstadoJornadaJardim(pontuacao ?? 0);
  const floresAtivo = pronto && estadoJornada.jardimAtual === "flores";

  useEffect(() => {
    const anterior = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    return () => { if (anterior?.isConnected) anterior.focus(); };
  }, []);

  useEffect(() => {
    if (!floresAtivo || !usuarioId) return;
    const chave = `bravoo:jardins:flores:celebrado:${usuarioId}`;

    try {
      if (localStorage.getItem(chave)) return;
    } catch {
      /* Sem armazenamento, celebra nesta abertura. */
    }

    const frame = requestAnimationFrame(() => setComemorando(true));
    const timer = window.setTimeout(() => {
      setComemorando(false);
      try {
        localStorage.setItem(chave, "1");
      } catch {
        /* Nao bloqueia o mapa. */
      }
    }, 2000);

    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [floresAtivo, usuarioId]);

  return (
    <section
      className="jardins-panel"
      aria-label="Mapa dos Jardins"
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
    >
      {/* A imagem do mapa é o único cenário desta tela. */}
      {erro && (
        <div className="jardins-aviso" role="alert">
          <span>Não foi possível carregar sua caminhada.</span>
          <button type="button" onClick={onTentarNovamente}>
            Tentar novamente
          </button>
        </div>
      )}
        <div className="jardins-mapa">
          <picture className="mapa-picture">
            <source
              media="(max-width: 767px)"
              srcSet={MAPA_JARDINS.mobile.imagem}
              width={941}
              height={1672}
            />

            <img
              src={MAPA_JARDINS.desktop.imagem}
              width={1672}
              height={941}
              alt="Trilha dos jardins: Jardim do Deserto, Jardim das Flores e Jardim Japonês"
              draggable={false}
            />
          </picture>

          {pronto &&
            (["mobile", "desktop"] as const).map((versao) => (
              <MapaOverlay
                key={versao}
                versao={versao}
                passos={passos}
                pontuacaoTotal={estadoJornada.pontuacaoTotal}
                jardimAtual={estadoJornada.jardimAtual}
                progressoNoJardim={estadoJornada.progressoNoJardim}
                totalPassos={estadoJornada.totalPassos}
                comemorando={floresAtivo && comemorando}
                onEntrarJardim={onEntrarJardim}
                onVisitarJardim={onVisitarJardim}
              />
            ))}

          {!pronto && !erro && (
            <div className="carregando-mapa">
              Carregando sua caminhada...
            </div>
          )}

          {/* X flutuante: não cria cabeçalho nem faixa separada. */}
          <button
            ref={closeRef}
            onClick={onClose}
            type="button"
            aria-label="Fechar Jardins"
            className="fechar-jardins"
          >
            <X size={20} />
          </button>
        </div>
      <style jsx>{`
        .jardins-panel {
          position: absolute;
          inset: 0;
          z-index: 30;
          overflow: hidden;
          background: #120b07;
          color: #fff4d4;
        }

        .jardins-mapa {
          position: absolute;
          inset: 0;
          overflow: hidden;
          background: #120b07;
        }

        .mapa-picture {
          position: absolute;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .mapa-picture :global(img) {
          display: block;
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: center;
          user-select: none;
        }

        .fechar-jardins {
          position: absolute;
          z-index: 50;
          top: max(12px, env(safe-area-inset-top));
          right: 12px;
          display: grid;
          width: 38px;
          height: 38px;
          place-items: center;
          border-radius: 999px;
          border: 1px solid rgba(241, 210, 122, 0.28);
          background: rgba(35, 22, 13, 0.62);
          color: #fff4d4;
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.28);
          backdrop-filter: blur(10px);
        }

        .carregando-mapa,
        .jardins-aviso {
          position: absolute;
          z-index: 45;
          left: 50%;
          top: 50%;
          transform: translate(-50%, -50%);
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 0.65rem;
          max-width: 280px;
          border: 1px solid rgba(241, 210, 122, 0.2);
          border-radius: 18px;
          background: rgba(39, 25, 15, 0.7);
          padding: 0.9rem 1rem;
          text-align: center;
          font-size: 0.78rem;
          backdrop-filter: blur(10px);
        }

        .jardins-aviso button {
          color: #ffe1a0;
          font-weight: 800;
          text-decoration: underline;
        }

        @media (max-width: 767px) {
          .mapa-picture :global(img) {
            object-fit: cover;
            object-position: center;
          }
        }

        @media (min-width: 768px) {
          .jardins-mapa {
            inset: 0;
            border-radius: 0;
          }

          .mapa-picture :global(img) {
            object-fit: cover;
            object-position: center;
          }
        }
      `}</style>
    </section>
  );

}

function MapaOverlay({
  versao,
  passos,
  pontuacaoTotal,
  jardimAtual,
  progressoNoJardim,
  totalPassos,
  comemorando,
  onEntrarJardim,
  onVisitarJardim,
}: {
  versao: "mobile" | "desktop";
  passos: number;
  pontuacaoTotal: number;
  jardimAtual: "deserto" | "flores" | "japones";
  progressoNoJardim: number;
  totalPassos: number;
  comemorando: boolean;
  onEntrarJardim: () => void;
  onVisitarJardim: (jardim: JardimVisitavel) => void;
}) {
  const configBase = MAPA_JARDINS[versao];

  /*
   * Mantemos as calibrações que já estavam aprovadas para o Deserto.
   *
   * No MOBILE, o halo do Jardim das Flores foi reposicionado com base
   * na captura real: o jardim fica mais abaixo do que a coordenada antiga.
   *
   * No DESKTOP, o Jardim das Flores fica no jardim central da trilha.
   * O Jardim Japonês está no topo e o Deserto permanece na posição já
   * calibrada anteriormente.
   */
  const config =
    versao === "desktop"
      ? {
          ...configBase,
          flores: {
            ...configBase.flores,
            x: 49.8,
            y: 49.8,
            width: 32.8,
            height: 25.8,
          },
          japones: {
            ...configBase.japones,
            x: 51,
            y: 20.4,
            width: 31.9,
            height: 28.2,
          },
          deserto: {
            ...configBase.deserto,
            x: 31.89,
            y: 78.46,
            width: 44,
            height: 30,
          },
        }
      : {
          ...configBase,
          flores: {
            ...configBase.flores,
            x: 48.8,
            y: 49.4,
            width: 76.7,
            height: 22.6,
          },
          japones: {
            ...configBase.japones,
            x: 51.7,
            y: 26.1,
            width: 76.7,
            height: 23.1,
          },
          deserto: {
            ...configBase.deserto,
            x: 45.5,
            y: 81.5,
            width: 79.7,
            height: 25.3,
          },
        };

  const floresAtivo = jardimAtual === "flores";
  const japonesAtivo = jardimAtual === "japones";
  const desertoVisitavel = podeVisitarJardim("deserto", jardimAtual);
  const floresVisitavel = podeVisitarJardim("flores", jardimAtual);
  const flores = config.flores;
  const japones = config.japones;

  /*
   * O usuário só muda para o Jardim das Flores depois do 11/11.
   *
   * Portanto:
   * 11 pontos -> halo continua no Jardim do Deserto.
   * 12 pontos -> halo vai para o Jardim das Flores.
   * 20 pontos -> começa o Jardim Japonês em 1/11.
   */
  const desertoVisual: Ponto =
    versao === "desktop"
      ? { x: 47.9, y: 87, width: 34, height: 31.6 }
      : { x: 50.18, y: 75.33, width: 83, height: 29 };

  const jardimAtualVisual: Ponto = japonesAtivo
    ? japones
    : floresAtivo
      ? flores
      : desertoVisual;

  /*
   * Os cartões laterais mostram o progresso local de cada jardim.
   */
  const floresLabel: Ponto =
    versao === "desktop"
      ? { x: 24, y: 49.8 }
      : { x: 24, y: 42 };

  const japonesLabel: Ponto =
    versao === "desktop"
      ? { x: 24, y: 20.4 }
      : { x: 24, y: 22 };

  const progressoDeserto = Math.min(passos, REQUISITO_FLORES);
  const progressoFloresCard = Math.min(
    REQUISITO_JARDIM_DAS_FLORES,
    Math.max(0, pontuacaoTotal - REQUISITO_FLORES),
  );
  const progressoJaponesCard = japonesAtivo ? progressoNoJardim : 0;
  const textoProgressoFlores = pontuacaoTotal <= REQUISITO_FLORES
    ? "Bloqueado"
    : `${progressoFloresCard} de ${REQUISITO_JARDIM_DAS_FLORES} passos`;
  const textoProgressoJapones = pontuacaoTotal >= INICIO_JARDIM_JAPONES
    ? `${progressoJaponesCard} de ${totalPassos} passos`
    : "Bloqueado";
  const percentualFlores = Math.min(
    100,
    (progressoFloresCard / REQUISITO_JARDIM_DAS_FLORES) * 100,
  );
  const percentualJapones = japonesAtivo
    ? Math.min(
        100,
        (progressoJaponesCard / REQUISITO_JARDIM_JAPONES) * 100,
      )
    : 0;

  return (
    <div className={`mapa-overlay ${versao}`}>
      {versao === "desktop" ? (
        <>
          <div
            className="area jardim-label-card"
            style={posicao(floresLabel)}
            role="status"
          >
            <div className="jardim-atual-card">
              <strong>
                Jardim das Flores
                {pontuacaoTotal >= INICIO_JARDIM_JAPONES
                  ? " · Concluído"
                  : ""}
              </strong>
              <span>{textoProgressoFlores}</span>
              <div
                className="barra-progresso"
                aria-label={`${progressoFloresCard} de ${REQUISITO_JARDIM_DAS_FLORES} passos`}
              >
                <div
                  className="barra-progresso-preenchimento"
                  style={{ width: `${percentualFlores}%` }}
                />
              </div>
              {floresVisitavel && (
                <button
                  type="button"
                  className="visitar-jardim"
                  aria-label="Visitar o Jardim das Flores"
                  onClick={() => onVisitarJardim("flores")}
                />
              )}
            </div>
          </div>
          <div
            className="area jardim-label-card"
            style={posicao(japonesLabel)}
            role="status"
          >
            <div className="jardim-atual-card">
              <strong>Jardim Japonês</strong>
              <span>{textoProgressoJapones}</span>
              <div
                className="barra-progresso"
                aria-label={`${progressoJaponesCard} de ${REQUISITO_JARDIM_JAPONES} passos`}
              >
                <div
                  className="barra-progresso-preenchimento"
                  style={{ width: `${percentualJapones}%` }}
                />
              </div>
            </div>
          </div>
        </>
      ) : (
        <>
          <div
            className={`proximo-jardim-label ${floresAtivo ? "desbloqueado" : ""}`}
            style={posicao(floresLabel)}
            role="status"
          >
            <strong>
              Jardim das Flores
              {pontuacaoTotal >= INICIO_JARDIM_JAPONES ? " · Concluído" : ""}
            </strong>
            <small>{textoProgressoFlores}</small>
            <div className="barra-progresso" aria-label={`${progressoFloresCard} de ${REQUISITO_JARDIM_DAS_FLORES} passos`}>
              <div className="barra-progresso-preenchimento" style={{ width: `${percentualFlores}%` }} />
            </div>
            {floresVisitavel && (
              <button
                type="button"
                className="visitar-jardim"
                aria-label="Visitar o Jardim das Flores"
                onClick={() => onVisitarJardim("flores")}
              />
            )}
          </div>
          <div
            className={`proximo-jardim-label ${japonesAtivo ? "desbloqueado" : ""}`}
            style={posicao(japonesLabel)}
            role="status"
          >
            <strong>Jardim Japonês</strong>
            <small>{textoProgressoJapones}</small>
            <div className="barra-progresso" aria-label={`${progressoJaponesCard} de ${totalPassos} passos`}>
              <div className="barra-progresso-preenchimento" style={{ width: `${percentualJapones}%` }} />
            </div>
          </div>
        </>
      )}

      {floresAtivo && comemorando && (
        <div
          className="area flores-livre flash"
          style={posicao(flores)}
          aria-hidden="true"
        />
      )}

      {/* Áreas transparentes sobre os jardins já concluídos.
          Os cartões também funcionam como botões para teclado e toque. */}
      {desertoVisitavel && (
        <button
          type="button"
          tabIndex={-1}
          className="jardim-anterior-area"
          style={posicao(desertoVisual)}
          aria-label="Visitar o Jardim do Deserto"
          onClick={() => onVisitarJardim("deserto")}
        />
      )}
      {floresVisitavel && (
        <button
          type="button"
          tabIndex={-1}
          className="jardim-anterior-area"
          style={posicao(flores)}
          aria-label="Visitar o Jardim das Flores"
          onClick={() => onVisitarJardim("flores")}
        />
      )}

      <button
        type="button"
        className="local-atual-halo"
        style={posicao(jardimAtualVisual)}
        onClick={onEntrarJardim}
        aria-label="Você está aqui. Entrar no jardim atual"
      >
        <span>
          Você está aqui
          <small>Entrar no jardim</small>
        </span>
      </button>

      <div className="area deserto" style={posicao(config.deserto)}>
        <div className="jardim-atual-card">
          <strong>
            {pontuacaoTotal >= REQUISITO_FLORES
              ? "Jardim do Deserto · Concluído"
              : "Jardim do Deserto"}
          </strong>

          <span>
            {progressoDeserto} de {REQUISITO_FLORES} passos
          </span>

          <div
            className="barra-progresso"
            aria-label={`${progressoDeserto} de ${REQUISITO_FLORES} passos`}
          >
            <div
              className="barra-progresso-preenchimento"
              style={{
                width: `${Math.min(
                  100,
                  (progressoDeserto / REQUISITO_FLORES) * 100,
                )}%`,
              }}
            />
          </div>
          {desertoVisitavel && (
            <button
              type="button"
              className="visitar-jardim"
              aria-label="Visitar o Jardim do Deserto"
              onClick={() => onVisitarJardim("deserto")}
            />
          )}
        </div>
      </div>
    <style jsx>{`
      .mapa-overlay { position:absolute; inset:0; pointer-events:none; }
      .mobile { display:none; } @media(max-width:767px) { .mobile {display:block;} .desktop {display:none;} }

      .area { position:absolute; transform:translate(-50%,-50%); border-radius:45%; }
      .flores-livre { display:flex; align-items:center; justify-content:center; }
      .deserto span,
      .jardim-label-card span { background:#3e280fc9; border:1px solid #dfb76699; border-radius:2rem; padding:.3em .8em; color:#ffe4a8; text-align:center; font-size:1.1cqw; backdrop-filter:blur(4px); }
      .mobile .deserto span { font-size:2.8cqw; }
      .deserto { z-index:5; display:flex; justify-content:center; align-items:flex-end; padding-bottom:3%; }
      .jardim-label-card { z-index:5; display:flex; justify-content:center; align-items:center; }

      .proximo-jardim-label {
        position:absolute;
        z-index:4;
        transform:translate(-50%,-50%);
        display:flex;
        flex-direction:column;
        align-items:center;
        gap:.16rem;
        border:1px solid rgba(241,210,122,.48);
        border-radius:999px;
        background:rgba(42,27,13,.76);
        padding:.38rem .8rem;
        color:#ffe49c;
        text-align:center;
        text-shadow:0 1px 2px #000;
        box-shadow:0 6px 18px rgba(0,0,0,.22);
        backdrop-filter:blur(6px);
        pointer-events:none;
      }

      .proximo-jardim-label strong { font-size:.9cqw; line-height:1; }
      .proximo-jardim-label small { font-size:.62cqw; color:#fff0c6c7; line-height:1; }
      .proximo-jardim-label.desbloqueado {
        border-color:rgba(255,216,112,.72);
        background:rgba(66,43,14,.82);
      }
      .mobile .proximo-jardim-label { padding:.28rem .6rem; }
      .mobile .proximo-jardim-label strong { font-size:2.7cqw; }
      .mobile .proximo-jardim-label small { font-size:2.05cqw; }
      .mobile .proximo-jardim-label .barra-progresso { width:100%; height:.22rem; margin-top:.03rem; }

      .local-atual-halo {
        position:absolute;
        z-index:2;
        display:none;
        transform:translate(-50%,-50%);
        border:3px solid rgba(255, 210, 91, 0.96);
        border-radius:50%;
        background:radial-gradient(
          ellipse,
          rgba(255, 211, 91, 0.02) 42%,
          rgba(255, 211, 91, 0.08) 68%,
          rgba(255, 211, 91, 0.16) 100%
        );
        box-shadow:
          0 0 0 1px rgba(255, 238, 168, 0.2),
          0 0 1.1cqw rgba(255, 205, 72, 0.62),
          inset 0 0 1.2cqw rgba(255, 205, 72, 0.16);
        pointer-events:auto;
        cursor:pointer;
        transition:filter .18s ease;
        animation:respirar-local 3.2s ease-in-out infinite;
      }

      .local-atual-halo:hover,
      .local-atual-halo:active { filter:brightness(1.18); }
      .local-atual-halo:focus-visible { outline:3px solid #fff0c6; outline-offset:5px; }
      .local-atual-halo small { display:block; margin-top:.3rem; font-size:inherit; font-weight:500; }

      .desktop .local-atual-halo,
      .mobile .local-atual-halo {
        display:block;
      }

      .mobile .local-atual-halo {
        border-width:2.5px;
        box-shadow:
          0 0 0 1px rgba(255, 238, 168, 0.16),
          0 0 2.2cqw rgba(255, 205, 72, 0.5),
          inset 0 0 2.5cqw rgba(255, 205, 72, 0.12);
      }

      .local-atual-halo span {
        position:absolute;
        left:50%;
        top:-1.05rem;
        transform:translateX(-50%);
        white-space:nowrap;
        border:1px solid rgba(241, 210, 122, 0.72);
        border-radius:999px;
        background:rgba(42, 27, 13, 0.9);
        padding:.24rem .58rem;
        color:#ffe49c;
        font-size:.72cqw;
        font-weight:800;
        line-height:1;
        letter-spacing:.01em;
        text-shadow:0 1px 2px #000;
        box-shadow:0 5px 15px rgba(0,0,0,.26);
        backdrop-filter:blur(5px);
      }

      .mobile .local-atual-halo span {
        top:-1rem;
        padding:.2rem .48rem;
        font-size:2.35cqw;
      }

      .jardim-atual-card {
        position:relative;
        z-index:6;
        display:flex;
        min-width:10rem;
        flex-direction:column;
        align-items:center;
        gap:.28rem;
        border:1px solid #dfb76699;
        border-radius:1.5rem;
        background:#3e280fd9;
        padding:.5rem .75rem;
        color:#ffe4a8;
        text-align:center;
        box-shadow:0 8px 24px #0005;
        backdrop-filter:blur(5px);
      }

      .jardim-atual-card strong {
        font-size:1.05cqw;
        line-height:1.1;
      }

      .jardim-atual-card > span,
      .status-jardim {
        font-size:.82cqw;
        color:#fff0c6cc;
      }

      .barra-progresso {
        width:100%;
        height:.28rem;
        overflow:hidden;
        border-radius:999px;
        background:#fff2c51c;
      }

      /* Jardins anteriores: alvos de clique transparentes, sem texto
         novo, sem modificar o tamanho dos cartões ou o cenário. */
      .visitar-jardim,
      .jardim-anterior-area {
        position:absolute;
        border:0;
        background:transparent;
        padding:0;
        cursor:pointer;
        pointer-events:auto;
      }

      .visitar-jardim {
        inset:0;
        z-index:7;
        width:100%;
        height:100%;
        border-radius:inherit;
      }

      .jardim-anterior-area {
        z-index:1;
        transform:translate(-50%,-50%);
        border-radius:50%;
      }

      .visitar-jardim:focus-visible,
      .jardim-anterior-area:focus-visible {
        outline:2px solid #fff0c6;
        outline-offset:2px;
      }

      .barra-progresso-preenchimento {
        height:100%;
        border-radius:inherit;
        background:linear-gradient(90deg,#b97c20,#ffd568);
        box-shadow:0 0 .45rem #ffd56877;
        transition:width .45s ease;
      }

      .mobile .jardim-atual-card {
        min-width:8.5rem;
        padding:.42rem .65rem;
      }

      .mobile .deserto .jardim-atual-card {
        min-width:0;
        border-color:rgba(241,210,122,.48);
        border-radius:999px;
        background:rgba(42,27,13,.76);
        padding:.28rem .6rem;
        gap:.16rem;
        box-shadow:0 6px 18px rgba(0,0,0,.22);
      }

      .mobile .deserto .jardim-atual-card > span {
        border:0;
        border-radius:0;
        background:transparent;
        padding:0;
      }

      .mobile .jardim-label-card span {
        font-size:2.8cqw;
      }

      .mobile .jardim-atual-card strong {
        font-size:3cqw;
      }

      .mobile .jardim-atual-card > span,
      .mobile .status-jardim {
        font-size:2.45cqw;
      }

      .flash { animation:desbloqueio 2s ease-out; }

      @keyframes respirar-local {
        0%,100% {
          box-shadow:
            0 0 0 1px rgba(255, 238, 168, 0.18),
            0 0 .75cqw rgba(255, 205, 72, 0.46),
            inset 0 0 1cqw rgba(255, 205, 72, 0.12);
        }
        50% {
          box-shadow:
            0 0 0 1px rgba(255, 238, 168, 0.28),
            0 0 1.35cqw rgba(255, 205, 72, 0.72),
            inset 0 0 1.35cqw rgba(255, 205, 72, 0.2);
        }
      }
      @keyframes desbloqueio { 25% { box-shadow:0 0 3cqw #ffd45bcc,inset 0 0 3cqw #ffd45b80; } 100% { box-shadow:none; } }
      @media(prefers-reduced-motion:reduce) {
        .local-atual-halo,.flash { animation:none; }
      }
    `}</style>
  </div>
  );
}
