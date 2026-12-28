"use client";

import { useEffect, useRef, useState } from "react";
import {
  buscarDistribuicaoClassificacaoMandalas,
  type DadosClassificacaoMandalas,
  type DistribuicaoClassificacaoMandalas,
} from "@/lib/gamificacao/geral/classificacao-mandalas";
import { EstrelaClassificacao } from "./ClassificacaoUsuario";

const IMAGEM_MANDALA = "/imagens/joias/mandala_5.png";

type ClassificacoesModalProps = {
  dados: DadosClassificacaoMandalas;
  onClose: () => void;
};

type ResultadoDistribuicao =
  | {
      ano: number;
      status: "carregado";
      quantidades: DistribuicaoClassificacaoMandalas;
    }
  | {
      ano: number;
      status: "erro";
    };

/* =========================================================
   Janela de classificações da temporada.
   Destaque exclusivo para a categoria atual e distribuição
   anônima de usuários, sem classificação individual de terceiros.
========================================================= */

export default function ClassificacoesModal({
  dados,
  onClose,
}: ClassificacoesModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { classificacao, categorias } = dados;
  const ano = classificacao.ano_referencia;

  const [resultado, setResultado] = useState<ResultadoDistribuicao | null>(
    null
  );

  const proximaCategoria = categorias.find(
    (categoria) => categoria.ordem > classificacao.categoria_ordem
  );

  const mandalasFaltantes = proximaCategoria
    ? Math.max(
        0,
        proximaCategoria.mandalas_minimas - classificacao.total_mandalas
      )
    : 0;

  /* =========================================================
     Abertura e fechamento do modal nativo.
  ========================================================= */

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const overflowAnterior = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = "hidden";

    return () => {
      dialog.close();
      document.body.style.overflow = overflowAnterior;
    };
  }, []);

  /* =========================================================
     Consulta coletiva sob demanda, uma vez por abertura/ano.
     Ignora respostas de consultas antigas ou de modais fechados.
  ========================================================= */

  useEffect(() => {
    let vigente = true;

    async function carregarDistribuicao() {
      try {
        const quantidades = await buscarDistribuicaoClassificacaoMandalas(ano);

        if (vigente) {
          setResultado({ ano, status: "carregado", quantidades });
        }
      } catch {
        if (vigente) {
          setResultado({ ano, status: "erro" });
        }
      }
    }

    void carregarDistribuicao();

    return () => {
      vigente = false;
    };
  }, [ano]);

  // Nunca reutiliza os totais de outra temporada.
  const resultadoTemporada = resultado?.ano === ano ? resultado : null;
  const quantidades =
    resultadoTemporada?.status === "carregado"
      ? resultadoTemporada.quantidades
      : null;
  const carregando = resultadoTemporada === null;

  // Se o catálogo e a distribuição divergirem, não exibe zeros fictícios.
  const distribuicaoCompleta =
    quantidades !== null &&
    quantidades.size === categorias.length &&
    categorias.every((categoria) => quantidades.has(categoria.id));

  const erroDistribuicao =
    !carregando && !distribuicaoCompleta;

  /* =========================================================
     Visual: temporada centralizada, três colunas e contraste
     entre a categoria atual e todas as outras.
  ========================================================= */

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
        <header className="mb-3">
          <div className="flex items-center justify-between gap-2">
            <h2
              id="titulo-classificacoes-mandalas"
              className="text-xl font-extrabold text-[var(--color-2)]"
            >
              Graduações
            </h2>

            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar graduações"
              className="-mr-1 -mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-2xl font-bold leading-none text-[var(--color-2)] transition hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-2)]"
            >
              ×
            </button>
          </div>

          <p className="text-center text-xs font-semibold tracking-wide text-white/75">
            Temporada {ano}
          </p>
        </header>

        <table
          aria-label="Graduações de mandalas da temporada"
          aria-busy={carregando}
          className="w-full table-fixed border-separate border-spacing-x-0 border-spacing-y-0.5"
        >
          <colgroup>
            <col />
            <col className="w-[4.5rem] sm:w-[5rem]" />
            <col className="w-[3.5rem] sm:w-[4rem]" />
          </colgroup>

          <thead>
            <tr className="text-[0.68rem] font-semibold text-white/55">
              <th scope="col" className="px-2 pb-1 text-left">
                Graduação
              </th>
              <th scope="col" className="pb-1 text-center">
                Mandalas
              </th>
              <th scope="col" className="pr-2 pb-1 text-right">
                Usuários
              </th>
            </tr>
          </thead>

          <tbody>
            {categorias.map((categoria) => {
              const atual = categoria.id === classificacao.categoria_id;
              const conquistada =
                categoria.ordem <= classificacao.categoria_ordem;

              const quantidade = distribuicaoCompleta
                ? quantidades?.get(categoria.id)
                : undefined;

              const estiloCelula = atual
                ? "border-[#E9891D] bg-[#493017]"
                : "border-transparent bg-white/[0.018]";

              return (
                <tr
                  key={categoria.id}
                  aria-current={atual ? "step" : undefined}
                  className={`text-[0.78rem] sm:text-sm ${
                    atual
                      ? "text-white drop-shadow-[0_0_5px_rgba(233,137,29,0.22)]"
                      : "text-white/60"
                  }`}
                >
                  <th
                    scope="row"
                    className={`rounded-l-md border-y border-l px-2 py-[5px] text-left align-middle ${
                      atual ? "font-bold" : "font-medium"
                    } ${estiloCelula}`}
                  >
                    <span>{categoria.nome}</span>
                    <span
                      className={`ml-1 inline-flex align-middle ${
                        atual ? "" : "opacity-55"
                      }`}
                    >
                      <EstrelaClassificacao
                        conquistada={conquistada}
                        className="text-sm"
                      />
                      <span className="sr-only">
                        {conquistada ? "Conquistada" : "Ainda não conquistada"}
                      </span>
                    </span>
                    {atual && (
                      <span className="ml-1 whitespace-nowrap text-[0.62rem] font-semibold text-[#FFD58B]">
                        (Atual)
                      </span>
                    )}
                  </th>

                  <td
                    className={`border-y py-[5px] text-center align-middle tabular-nums ${estiloCelula}`}
                  >
                    <div className="flex items-center justify-center gap-1">
                      <span className={atual ? "font-bold" : ""}>
                        {categoria.mandalas_minimas}
                      </span>
                      <img
                        src={IMAGEM_MANDALA}
                        alt=""
                        width={17}
                        height={17}
                        className={`h-[17px] w-[17px] shrink-0 object-contain ${
                          atual ? "" : "opacity-55"
                        }`}
                        draggable={false}
                      />
                    </div>
                  </td>

                  <td
                    className={`rounded-r-md border-y border-r px-2 py-[5px] text-right align-middle tabular-nums ${estiloCelula} ${
                      atual ? "font-bold text-[#FFD58B]" : ""
                    }`}
                  >
                    {quantidade !== undefined
                      ? quantidade.toLocaleString("pt-BR")
                      : (
                        <span aria-label={carregando ? "Carregando" : "Indisponível"}>
                          —
                        </span>
                      )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {carregando && (
          <p role="status" className="sr-only">
            Carregando a quantidade de usuários por categoria.
          </p>
        )}

        {erroDistribuicao && (
          <p role="status" className="mt-2 text-center text-xs text-white/60">
            Não foi possível carregar a quantidade de usuários.
          </p>
        )}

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
            <>Você alcançou a graduação máxima da temporada!</>
          )}
        </p>
      </div>
    </dialog>
  );
}
