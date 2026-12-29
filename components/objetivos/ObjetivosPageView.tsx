"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { obterPerfilAtivo } from "@/lib/perfis/perfil-client";
import { Printer } from "lucide-react";
import type { Objetivo } from "@/types/objetivos";
import {
  agruparObjetivosPorCategoria,
  calcularMetricas,
  clampProgress,
  getObjetivosPageCssVars,
} from "@/lib/objetivos/objetivos-utils";
import { ObjetivosResumo } from "./ObjetivosResumo";
import { ObjetivosCategoriaCard } from "./ObjetivosCategoriaCard";
import { preenchimentoDaBolinha } from "./ObjetivoItemCard";
import BottomNav from "../ui/BottomNav";
import { ANO_INICIAL_OBJETIVOS } from "@/lib/objetivos/objetivos-ano";

const MARCAS_IMPRESSAO = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];

type Props = {
  objetivos: Objetivo[];
  anoSelecionado: number;
  anoVigente: number;
  onSelecionarAno: (ano: number) => void;
  edicaoBloqueada: boolean;
  loadingMessage?: string;
  savingIds: string[];
  deletingIds: string[];
  onLogout: () => Promise<void>;
  onSaveProgress: (objetivoId: string, progresso: number) => Promise<void>;
  onDelete: (objetivoId: string) => Promise<void>;
};

export function ObjetivosPageView({
  objetivos,
  anoSelecionado,
  anoVigente,
  onSelecionarAno,
  edicaoBloqueada,
  loadingMessage,
  savingIds,
  deletingIds,
  onLogout,
  onSaveProgress,
  onDelete,
}: Props) {
  // Usa o nome do perfil que está acompanhando os objetivos, não o da conta.
  const { perfilAtivo } = useAuth();
  const perfilId = perfilAtivo?.id;
  const nomeContexto =
    perfilAtivo && "nome" in perfilAtivo && typeof perfilAtivo.nome === "string"
      ? perfilAtivo.nome.trim()
      : "";
  const [nomeConsultado, setNomeConsultado] = useState<{ perfilId: string; nome: string } | null>(null);

  useEffect(() => {
    if (!perfilId || nomeContexto) return;

    // Caso o contexto não tenha o nome, usa a mesma leitura da página inicial.
    // Confere o ID antes de exibir o resultado, inclusive na troca de perfil.
    let ativo = true;
    const consultarNome = async () => {
      try {
        const perfil = await obterPerfilAtivo();
        if (!ativo) return;
        setNomeConsultado({
          perfilId,
          nome: perfil.id === perfilId && typeof perfil.nome === "string" ? perfil.nome.trim() : "",
        });
      } catch (error) {
        if (!ativo) return;
        console.error("Erro ao carregar nome para impressão:", error);
        setNomeConsultado({ perfilId, nome: "" });
      }
    };
    void consultarNome();
    return () => { ativo = false; };
  }, [perfilId, nomeContexto]);

  const nomeUsuario = nomeContexto || (nomeConsultado?.perfilId === perfilId ? nomeConsultado?.nome : "") || "";
  const aguardandoNome = !!perfilId && !nomeContexto && nomeConsultado?.perfilId !== perfilId;

  const metricas = useMemo(() => calcularMetricas(objetivos), [objetivos]);

  const grupos = useMemo(
    () => agruparObjetivosPorCategoria(objetivos),
    [objetivos]
  );

  const somenteLeitura = anoSelecionado < anoVigente;
  const navegacaoBloqueada = savingIds.length > 0 || deletingIds.length > 0;
  const temObjetivos = objetivos.length > 0;
  const imprimirBloqueado = !temObjetivos || edicaoBloqueada || navegacaoBloqueada || !!loadingMessage || aguardandoNome;

  return (
    <main
      className="objetivos-pagina min-h-screen bg-black text-white"
      style={getObjetivosPageCssVars()}
    >
      <div className="objetivos-tela flex min-h-screen flex-col">
        <header className="fixed top-0 left-0 w-full z-50 px-4 sm:px-5 h-[44px] sm:h-[48px] flex items-center justify-between bg-[#050505]/95 backdrop-blur border-b border-white/5">
          <div className="gradient-text text-[1.15rem] font-semibold tracking-[-0.4px] opacity-90">
            Bravoo
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="text-[var(--color-2)] text-[0.8rem] font-semibold"
          >
            Logout
          </button>
        </header>

        <div className="flex-1 w-full max-w-[1100px] mx-auto px-3 pt-[48px] pb-[100px] sm:px-4 sm:pt-[55px] sm:pb-[110px]">
          <div className="mb-2 grid grid-cols-[2.25rem_minmax(0,1fr)_2.25rem] items-center gap-1 sm:grid-cols-[7rem_minmax(0,1fr)_7rem] sm:mb-3">
            <button
              type="button"
              onClick={() => window.print()}
              disabled={imprimirBloqueado}
              aria-label="Imprimir objetivos"
              title="Imprimir objetivos"
              className="inline-flex h-9 w-9 items-center justify-center gap-2 rounded-full border border-[var(--color-2)] text-[var(--color-2)] transition hover:bg-white/5 active:scale-95 disabled:opacity-30 sm:w-auto sm:px-3"
            >
              <Printer size={17} strokeWidth={1.8} aria-hidden="true" />
              <span className="hidden text-sm font-semibold sm:inline">Imprimir</span>
            </button>

            <h1 className="text-center text-[1.25rem] font-bold leading-tight gradient-text sm:text-[1.8rem]">
              Meus Objetivos
            </h1>

            {!somenteLeitura && (
              <Link
                href={`/objetivos/novo?ano=${anoSelecionado}`}
                aria-label="Criar novo objetivo"
                title="Criar novo objetivo"
                className="justify-self-end flex h-9 w-9 items-center justify-center rounded-full bg-[var(--color-2)] text-[1.3rem] font-bold text-black shadow-md transition active:scale-95"
              >
                +
              </Link>
            )}
          </div>

          {/* Seletor de anos — mesmo padrão visual de Meu Dia */}
          <section
            className="mb-2 rounded-[16px] px-2 py-1.5 sm:px-3 sm:py-2"
            style={{
              background:
                "radial-gradient(700px 220px at 0% 0%, rgba(255,255,255,0.05), transparent 60%), linear-gradient(180deg, rgba(255,255,255,0.04), rgba(255,255,255,0.015)), #0d0d0d",
              border: "1px solid rgba(255,255,255,0.08)",
              boxShadow:
                "0 10px 24px rgba(0,0,0,0.25), 0 0 0 1px rgba(255,255,255,0.02) inset",
            }}
          >
            <div className="flex items-center gap-1.5 sm:gap-3">
              <button
                type="button"
                aria-label="Ano anterior"
                onClick={() => onSelecionarAno(anoSelecionado - 1)}
                disabled={navegacaoBloqueada || anoSelecionado <= ANO_INICIAL_OBJETIVOS}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border bg-[#103a30]/65 text-[1.25rem] text-white/80 transition hover:bg-white/[0.06] active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-30 sm:h-9 sm:w-9"
                style={{
                  borderColor: "#7df2c299",
                  boxShadow: anoSelecionado <= ANO_INICIAL_OBJETIVOS || navegacaoBloqueada ? "none" : "0 0 18px #7df2c255",
                }}
              >
                ‹
              </button>
              <div className="flex min-w-0 flex-1 flex-col items-center justify-center" aria-live="polite">
                <span className="text-[1.25rem] font-bold leading-tight text-[var(--color-2)] sm:text-[1.8rem]">
                  {anoSelecionado}
                </span>
                <span className="text-[0.67rem] leading-tight text-white/50 sm:text-[0.8rem]">
                  {somenteLeitura ? "Histórico" : anoSelecionado === anoVigente ? "Ano atual" : "Próximo ano"}
                </span>
              </div>
              <button
                type="button"
                aria-label="Próximo ano"
                onClick={() => onSelecionarAno(anoSelecionado + 1)}
                disabled={navegacaoBloqueada || anoSelecionado >= anoVigente + 1}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border bg-[#103a30]/65 text-[1.25rem] text-white/80 transition hover:bg-white/[0.06] active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-30 sm:h-9 sm:w-9"
                style={{
                  borderColor: "#7df2c299",
                  boxShadow: anoSelecionado >= anoVigente + 1 || navegacaoBloqueada ? "none" : "0 0 18px #7df2c255",
                }}
              >
                ›
              </button>
            </div>
          </section>

          {loadingMessage && (
            <div className="mb-2 rounded-xl border border-white/8 bg-white/[0.03] px-3 py-2 text-[0.8rem] text-[#b9b9b9]">
              {loadingMessage}
            </div>
          )}

          {temObjetivos && (
            <div className="mb-2">
              <ObjetivosResumo
                media={metricas.media}
                concluidos={metricas.concluidos}
                total={metricas.total}
              />
            </div>
          )}

          {!loadingMessage && !temObjetivos && (
            <div className="mt-4 rounded-[20px] border border-white/8 bg-white/[0.03] px-4 py-4 text-center shadow-[0_10px_30px_rgba(0,0,0,0.2)] sm:mt-6 sm:rounded-[22px] sm:px-5 sm:py-6">
              <h3 className="text-[0.95rem] font-semibold text-[#f5f5f5] sm:text-[1.05rem]">
                Nenhum objetivo cadastrado para {anoSelecionado}
              </h3>

              <p className="mt-2 text-[0.82rem] leading-5 text-[#b7b7b7] sm:text-[0.9rem] sm:leading-6">
                {somenteLeitura
                  ? "Não há objetivos registrados neste ano."
                  : "Comece criando seu primeiro objetivo para acompanhar seu progresso ao longo do ano."}
              </p>

              {!somenteLeitura && (
                <Link
                  href={`/objetivos/novo?ano=${anoSelecionado}`}
                  className="mx-auto mt-4 inline-flex items-center justify-center rounded-full bg-[var(--color-2)] px-4 py-2.5 text-[0.84rem] font-semibold text-black shadow-md transition active:scale-[0.98] sm:mt-5 sm:px-5 sm:py-3 sm:text-[0.92rem]"
                >
                  Criar primeiro objetivo
                </Link>
              )}
            </div>
          )}

          {temObjetivos && (
            <div className="flex flex-col gap-1.5 sm:gap-2">
              {grupos.map((grupo) => (
                <ObjetivosCategoriaCard
                  key={grupo.key}
                  grupo={grupo}
                  savingIds={savingIds}
                  deletingIds={deletingIds}
                  onSaveProgress={onSaveProgress}
                  onDelete={onDelete}
                  somenteLeitura={somenteLeitura}
                  edicaoBloqueada={edicaoBloqueada}
                />
              ))}
            </div>
          )}
        </div>

        <BottomNav active="objetivos" />
      </div>

      {/* Folha própria para impressão: sem menus, botões ou fundo escuro.
          As bolinhas vazias podem ser preenchidas à mão no papel. */}
      <section className="objetivos-folha-impressao">
        <div className="objetivos-papel-cabecalho">
          <span className="objetivos-papel-marca">Bravoo</span>
          <h1>Meus Objetivos · {anoSelecionado}</h1>
          <div className="objetivos-papel-nome">
            Nome: {nomeUsuario ? <strong>{nomeUsuario}</strong> : "________________________________________"}
          </div>
          <div className="objetivos-papel-resumo">
            Progresso: {metricas.media}% · Concluídos: {metricas.concluidos}/{metricas.total}
          </div>
        </div>

        {grupos.map((grupo) => (
          <section className="objetivos-papel-grupo" key={grupo.key}>
            <h2>{grupo.categoria.nome} <span>{grupo.metricas.concluidos}/{grupo.metricas.total}</span></h2>
            <div className="objetivos-papel-linha objetivos-papel-legenda">
              <span>Objetivo</span>
              {MARCAS_IMPRESSAO.map((marca) => <span key={marca}>{marca}</span>)}
              <span>Atual</span>
            </div>
            {grupo.objetivos.map((objetivo) => {
              const valor = clampProgress(objetivo.progresso_percentual);
              return (
                <div className="objetivos-papel-linha" key={objetivo.id}>
                  <span className="objetivos-papel-titulo">{objetivo.titulo || "Sem título"}</span>
                  {MARCAS_IMPRESSAO.map((marca) => {
                    const preenchimento = preenchimentoDaBolinha(valor, marca);
                    return (
                      <span className="objetivos-papel-celula" key={marca}>
                        <span
                          className="objetivos-papel-bolinha"
                          style={preenchimento > 0 && preenchimento < 100
                            ? { background: `linear-gradient(to right, #aaa ${preenchimento}%, #fff ${preenchimento}%)` }
                            : undefined}
                        >
                          {preenchimento === 100 ? "✓" : ""}
                        </span>
                      </span>
                    );
                  })}
                  <span className="objetivos-papel-percentual">{valor}%</span>
                </div>
              );
            })}
          </section>
        ))}
      </section>

      <style jsx global>{`
        .objetivos-folha-impressao { display: none; }

        @media print {
          @page { size: A4 portrait; margin: 12mm; }

          html, body {
            background: #fff !important;
            color: #111 !important;
            margin: 0 !important;
            padding: 0 !important;
            height: auto !important;
            min-height: 0 !important;
            overflow: visible !important;
          }

          /* Isola a folha inclusive quando a página vive dentro de um layout
             com cabeçalhos fixos, navegação ou avisos do aplicativo. */
          body:has(.objetivos-folha-impressao) *:not(.objetivos-folha-impressao):not(.objetivos-folha-impressao *):not(:has(.objetivos-folha-impressao)) {
            display: none !important;
          }
          body:has(.objetivos-folha-impressao) :has(.objetivos-folha-impressao) {
            display: block !important;
            position: static !important;
            overflow: visible !important;
            width: auto !important;
            max-width: none !important;
            height: auto !important;
            min-height: 0 !important;
            max-height: none !important;
            margin: 0 !important;
            padding: 0 !important;
            background: #fff !important;
            color: #111 !important;
            box-shadow: none !important;
            transform: none !important;
          }
          .objetivos-tela { display: none !important; }
          .objetivos-folha-impressao {
            display: block !important;
            background: #fff !important;
            color: #111 !important;
            font-family: Arial, sans-serif;
            font-size: 10.5pt;
            line-height: 1.35;
            width: 100%;
          }
          .objetivos-papel-cabecalho {
            text-align: center;
            border-bottom: 1.5px solid #222;
            padding-bottom: 3mm;
            margin-bottom: 4mm;
            break-inside: avoid;
          }
          .objetivos-papel-marca { font-size: 10pt; font-weight: 700; }
          .objetivos-papel-cabecalho h1 {
            font-size: 21pt;
            font-weight: 800;
            margin: 1mm 0 3mm;
          }
          .objetivos-papel-nome { font-size: 10.5pt; margin-bottom: 2mm; }
          .objetivos-papel-resumo { font-size: 10pt; }
          .objetivos-papel-grupo { margin: 0 0 4mm; }
          .objetivos-papel-grupo h2 {
            display: flex;
            align-items: center;
            justify-content: space-between;
            border-bottom: 1px solid #444;
            padding-bottom: 1mm;
            margin: 0;
            font-size: 13pt;
            font-weight: 700;
            break-after: avoid;
          }
          .objetivos-papel-grupo h2 span { font-size: 10pt; font-weight: 400; }
          .objetivos-papel-linha {
            display: grid;
            grid-template-columns: minmax(0, 1fr) repeat(10, 7mm) 12mm;
            align-items: center;
            gap: 0.6mm;
            border-bottom: 1px solid #ccc;
            padding: 2mm 0;
            break-inside: avoid;
          }
          .objetivos-papel-legenda {
            font-size: 8pt;
            color: #444;
            text-align: center;
            font-weight: 600;
            break-after: avoid;
            padding: 1.5mm 0;
          }
          .objetivos-papel-legenda > :first-child { text-align: left; }
          .objetivos-papel-titulo { overflow-wrap: anywhere; padding-right: 2mm; }
          .objetivos-papel-celula { display: grid; place-items: center; }
          .objetivos-papel-bolinha {
            display: inline-grid;
            place-items: center;
            width: 5mm;
            height: 5mm;
            line-height: 1;
            border: 1px solid #333;
            border-radius: 50%;
            font-size: 10pt;
            font-weight: 700;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .objetivos-papel-percentual { text-align: right; font-weight: 700; font-size: 10pt; }
        }
      `}</style>
    </main>
  );
}
