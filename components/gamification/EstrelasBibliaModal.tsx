"use client";

import { useEffect, useRef, useState } from "react";
import {
  buscarDetalheEstrelasBiblia,
  type DetalheEstrelasBiblia,
} from "@/lib/gamificacao/geral/use-estrelas-biblia";

type Props = {
  perfilId: string;
  onClose: () => void;
};

type Resultado =
  | { status: "carregando" }
  | { status: "erro" }
  | { status: "carregado"; dados: DetalheEstrelasBiblia };

const TESTAMENTOS = [
  { id: "antigo", nome: "Antigo Testamento" },
  { id: "novo", nome: "Novo Testamento" },
] as const;

/* =========================================================
   Janela de conquistas da Bíblia, no padrão de Graduações.
   Consulta somente ao abrir; lista em ordem bíblica.
========================================================= */

export default function EstrelasBibliaModal({ perfilId, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const listaRef = useRef<HTMLDivElement>(null);
  const [resultado, setResultado] = useState<Resultado>({ status: "carregando" });
  const [somenteConquistadas, setSomenteConquistadas] = useState(false);
  const [tentativa, setTentativa] = useState(0);

  /* Abertura, bloqueio de rolagem e fechamento nativo. */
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

  /* Resultados antigos são descartados ao fechar ou trocar o perfil. */
  useEffect(() => {
    let vigente = true;
    setResultado({ status: "carregando" });

    buscarDetalheEstrelasBiblia(perfilId)
      .then((dados) => {
        if (vigente) setResultado({ status: "carregado", dados });
      })
      .catch((erro) => {
        if (vigente) {
          if (process.env.NODE_ENV === "development") {
            console.error("Erro ao carregar livros e estrelas:", erro);
          }
          setResultado({ status: "erro" });
        }
      });

    return () => {
      vigente = false;
    };
  }, [perfilId, tentativa]);

  const dados = resultado.status === "carregado" ? resultado.dados : null;

  function alterarFiltro(conquistadas: boolean) {
    setSomenteConquistadas(conquistadas);
    if (listaRef.current) listaRef.current.scrollTop = 0;
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="titulo-estrelas-biblia"
      onCancel={(evento) => {
        evento.preventDefault();
        onClose();
      }}
      onClick={(evento) => {
        if (evento.target === evento.currentTarget) onClose();
      }}
      className="fixed inset-0 m-auto max-h-[calc(100dvh_-_1.5rem)] w-[calc(100%_-_1.5rem)] max-w-[420px] overflow-hidden rounded-[20px] border border-white/10 bg-[#171717] p-0 text-white shadow-2xl backdrop:bg-black/75"
    >
      <div className="flex max-h-[calc(100dvh_-_1.5rem_-_2px)] min-h-0 flex-col p-3.5 sm:p-5">
        <header className="shrink-0">
          <div className="flex items-center justify-between gap-2">
            <h2 id="titulo-estrelas-biblia" className="text-xl font-extrabold text-[var(--color-2)]">
              Estrelas da Bíblia
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar estrelas da Bíblia"
              className="-mr-1 -mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-2xl font-bold leading-none text-[var(--color-2)] transition hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-2)]"
            >
              ×
            </button>
          </div>

          {dados && (
            <>
              <p className="text-center text-xs font-semibold tracking-wide text-white/75">
                {dados.numero_ciclo}º ciclo de leitura · {dados.tipo_estrela}
              </p>
              <div className="mt-3 flex items-center justify-between gap-2 text-sm">
                <span className="text-white/65">Livros concluídos</span>
                <span className="flex items-center gap-1.5 font-bold tabular-nums">
                  {dados.total_estrelas}/66
                  <span aria-hidden="true" style={{ color: dados.cor }} className="text-lg leading-none">★</span>
                </span>
              </div>
              <div
                role="progressbar"
                aria-label="Livros concluídos neste ciclo"
                aria-valuemin={0}
                aria-valuemax={66}
                aria-valuenow={dados.total_estrelas}
                className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10"
              >
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${(dados.total_estrelas / 66) * 100}%`,
                    backgroundColor: dados.cor,
                  }}
                />
              </div>

              <div className="mt-3 grid grid-cols-2 gap-1 rounded-lg bg-black/20 p-1 text-xs">
                {[
                  { titulo: "Todos", conquistadas: false },
                  { titulo: "Conquistados", conquistadas: true },
                ].map((opcao) => (
                  <button
                    key={opcao.titulo}
                    type="button"
                    aria-pressed={somenteConquistadas === opcao.conquistadas}
                    onClick={() => alterarFiltro(opcao.conquistadas)}
                    className={`min-h-9 rounded-md px-2 py-1.5 font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-2)] ${
                      somenteConquistadas === opcao.conquistadas
                        ? "bg-[#35302a] text-white"
                        : "text-white/60 hover:bg-white/5 hover:text-white"
                    }`}
                  >
                    {opcao.titulo}
                  </button>
                ))}
              </div>
              <div className="mt-3 flex justify-between px-2 pb-1.5 text-[0.68rem] font-semibold text-white/55">
                <span>Livro</span>
                <span>Estrela</span>
              </div>
            </>
          )}
        </header>

        {resultado.status === "carregando" && (
          <p role="status" className="py-12 text-center text-sm text-white/65">
            Carregando suas estrelas...
          </p>
        )}

        {resultado.status === "erro" && (
          <div className="py-8 text-center">
            <p role="alert" className="text-sm text-white/75">Não foi possível carregar suas estrelas.</p>
            <button
              type="button"
              onClick={() => setTentativa((valor) => valor + 1)}
              className="mt-3 rounded-lg border border-white/15 px-4 py-2 text-sm font-medium text-white"
            >
              Tentar novamente
            </button>
          </div>
        )}

        {dados && (
          <>
            <div
              ref={listaRef}
              tabIndex={0}
              aria-label="Lista de livros bíblicos"
              className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain pr-1 focus-visible:outline focus-visible:outline-1 focus-visible:outline-[var(--color-2)]"
            >
              {somenteConquistadas && dados.total_estrelas === 0 && (
                <p className="px-3 py-8 text-center text-sm text-white/65">
                  Você ainda não concluiu nenhum livro neste ciclo.
                </p>
              )}

              {TESTAMENTOS.map((testamento) => {
                const todos = dados.livros.filter((livro) => livro.testamento === testamento.id);
                const total = todos.filter((livro) => livro.conquistada).length;
                const visiveis = somenteConquistadas
                  ? todos.filter((livro) => livro.conquistada)
                  : todos;
                if (!visiveis.length) return null;

                return (
                  <section key={testamento.id} aria-label={testamento.nome}>
                    <h3 className="sticky top-0 z-10 flex items-center justify-between gap-2 bg-[#171717] px-2 py-2 text-xs font-bold text-white/80">
                      {testamento.nome}
                      <span className="font-medium tabular-nums text-white/50">{total}/{todos.length}</span>
                    </h3>

                    <ul className="space-y-0.5">
                      {visiveis.map((livro) => (
                        <li
                          key={livro.livro_id}
                          className={`flex min-h-8 items-center justify-between gap-2 rounded-md border px-2 py-[5px] text-[0.78rem] sm:text-sm ${
                            livro.conquistada
                              ? "font-bold text-white"
                              : "border-transparent bg-white/[0.018] text-white/65"
                          }`}
                          style={livro.conquistada ? {
                            borderColor: dados.cor,
                            backgroundColor: `${dados.cor}19`,
                          } : undefined}
                        >
                          <span>{livro.nome}</span>
                          <span
                            aria-hidden="true"
                            className="shrink-0 pr-2 text-base leading-none"
                            style={{ color: livro.conquistada ? dados.cor : "rgba(255,255,255,0.27)" }}
                          >
                            {livro.conquistada ? "★" : "☆"}
                          </span>
                          <span className="sr-only">
                            {livro.conquistada ? "Estrela conquistada" : "Ainda não conquistada"}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              })}
            </div>
            <footer className="mt-3 shrink-0 border-t border-white/10 pt-3 text-center text-xs text-white/65">
              <span className="font-semibold text-white">
                {66 - dados.total_estrelas} {66 - dados.total_estrelas === 1 ? "livro restante" : "livros restantes"}
              </span>{" "}
              para concluir este ciclo.
            </footer>
          </>
        )}
      </div>
    </dialog>
  );
}
