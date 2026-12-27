"use client";

/* =========================================================
   Imports
========================================================= */

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { ObjetivosPageView } from "@/components/objetivos/ObjetivosPageView";
import { useAuth } from "@/context/AuthContext";

import {
  fetchObjetivosByUser,
  signOutObjetivos,
} from "@/lib/objetivos/objetivos-service";

import {
  deleteObjetivoAction,
  updateObjetivoProgressAction,
} from "@/app/actions/objetivos";

import { clampProgress } from "@/lib/objetivos/objetivos-utils";
import type { Objetivo } from "@/types/objetivos";

import { anoEditavel, anoVisualizavel, lerAnoSelecionado, obterAnoVigente } from "@/lib/objetivos/objetivos-ano";
import { carregarObjetivosDoCache, salvarObjetivosNoCache } from "@/lib/objetivos/objetivos-cache";

/* =========================================================
   Componente principal
========================================================= */

export default function ObjetivosPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-black text-white flex items-center justify-center">Carregando objetivos...</div>}>
      <ObjetivosPageRouter />
    </Suspense>
  );
}

function ObjetivosPageRouter() {
  const searchParams = useSearchParams();
  const { perfilAtivo } = useAuth();
  const anoVigente = obterAnoVigente();
  const anoSelecionado = lerAnoSelecionado(searchParams.get("ano"), anoVigente);

  // A chave impede que estado, requisições ou modais de outro perfil/ano
  // apareçam durante uma navegação.
  return (
    <ObjetivosPageContent
      key={`${perfilAtivo?.id ?? "sem-perfil"}:${anoSelecionado}`}
      anoSelecionado={anoSelecionado}
      anoVigente={anoVigente}
    />
  );
}

function ObjetivosPageContent({
  anoSelecionado,
  anoVigente,
}: {
  anoSelecionado: number;
  anoVigente: number;
}) {
  const router = useRouter();
  const { perfilAtivo, loading } = useAuth();

  const [objetivos, setObjetivos] = useState<Objetivo[]>([]);
  const [loadingMessage, setLoadingMessage] = useState("Carregando objetivos...");
  const [carregandoObjetivos, setCarregandoObjetivos] = useState(true);

  const [savingIds, setSavingIds] = useState<string[]>([]);
  const [deletingIds, setDeletingIds] = useState<string[]>([]);

  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [feedbackType, setFeedbackType] = useState<"error" | "success">("error");

  const [objetivoParaExcluir, setObjetivoParaExcluir] = useState<string | null>(
    null
  );
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  /* =========================================================
     Carrega objetivos com cache rápido + atualização real
  ========================================================= */

  useEffect(() => {
    const userId = perfilAtivo?.id;
    if (loading || !userId) return;

    let ativo = true;
    const objetivosCache = carregarObjetivosDoCache(userId, anoSelecionado);
    if (objetivosCache !== null) {
      setObjetivos(objetivosCache);
      setLoadingMessage("");
    }
    setCarregandoObjetivos(true);

    async function carregar() {
      try {
        const objetivosData = await fetchObjetivosByUser(userId!, anoSelecionado);
        if (!ativo) return;
        setObjetivos(objetivosData);
        salvarObjetivosNoCache(userId!, anoSelecionado, objetivosData);
        setLoadingMessage("");
      } catch (error) {
        if (!ativo) return;
        console.error("Erro ao recarregar objetivos:", error);
        setLoadingMessage(objetivosCache !== null
          ? "Não foi possível atualizar os objetivos."
          : "Erro ao carregar objetivos.");
      } finally {
        if (ativo) setCarregandoObjetivos(false);
      }
    }

    void carregar();
    return () => { ativo = false; };
  }, [loading, perfilAtivo?.id, anoSelecionado]);

  const handleSelecionarAno = useCallback((ano: number) => {
    if (!anoVisualizavel(ano, anoVigente) || ano === anoSelecionado) return;
    if (savingIds.length || deletingIds.length || showDeleteModal) return;
    router.push(`/objetivos?ano=${ano}`);
  }, [anoVigente, anoSelecionado, router, savingIds.length, deletingIds.length, showDeleteModal]);

  /* =========================================================
     Limpa mensagens temporárias
  ========================================================= */

  useEffect(() => {
    if (!feedbackMessage) return;

    const timer = window.setTimeout(() => {
      setFeedbackMessage("");
    }, 3000);

    return () => window.clearTimeout(timer);
  }, [feedbackMessage]);

  /* =========================================================
     Logout
  ========================================================= */

  const handleLogout = useCallback(async () => {
    try {
      await signOutObjetivos();
    } catch (error) {
      console.error("Erro ao sair:", error);
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }, [router]);

  /* =========================================================
     Salva progresso com atualização otimista
  ========================================================= */

  const handleSaveProgress = useCallback(
    async (objetivoId: string, progresso: number) => {
      if (!anoEditavel(anoSelecionado, anoVigente) || carregandoObjetivos) return;
      const objetivo = objetivos.find((item) => item.id === objetivoId);
      if (!objetivo || objetivo.ano_referencia !== anoSelecionado) return;

      const safeProgress = clampProgress(progresso);
      const userId = perfilAtivo?.id;

      const progressoAnterior = clampProgress(objetivo.progresso_percentual ?? 0);

      setObjetivos((prev) => {
        const objetivosAtualizados = prev.map((item) => {
          if (item.id !== objetivoId) return item;


          return {
            ...item,
            progresso_percentual: safeProgress,
          };
        });

        if (userId) {
          salvarObjetivosNoCache(userId, anoSelecionado, objetivosAtualizados);
        }

        return objetivosAtualizados;
      });

      setSavingIds((prev) =>
        prev.includes(objetivoId) ? prev : [...prev, objetivoId]
      );

      try {
        const result = await updateObjetivoProgressAction({
          objetivoId,
          progresso: safeProgress,
        });

        if (!result.ok) {
          throw new Error(result.message);
        }

        setFeedbackType("success");
        setFeedbackMessage("Progresso salvo com sucesso.");
      } catch (error) {
        console.error("Erro ao salvar progresso:", error);

        setObjetivos((prev) => {
          const objetivosRestaurados = prev.map((item) =>
            item.id === objetivoId
              ? {
                  ...item,
                  progresso_percentual: progressoAnterior,
                }
              : item
          );

          if (userId) {
            salvarObjetivosNoCache(userId, anoSelecionado, objetivosRestaurados);
          }

          return objetivosRestaurados;
        });

        setFeedbackType("error");
        setFeedbackMessage("Não foi possível salvar o progresso.");
      } finally {
        setSavingIds((prev) => prev.filter((id) => id !== objetivoId));
      }
    },
    [perfilAtivo?.id, anoSelecionado, anoVigente, carregandoObjetivos, objetivos]
  );

  /* =========================================================
     Exclusão de objetivo
  ========================================================= */

  const handleDelete = useCallback(async (objetivoId: string): Promise<void> => {
    if (!anoEditavel(anoSelecionado, anoVigente) || carregandoObjetivos) return;
    if (!objetivos.some((item) => item.id === objetivoId && item.ano_referencia === anoSelecionado)) return;
    setObjetivoParaExcluir(objetivoId);
    setShowDeleteModal(true);
  }, [anoSelecionado, anoVigente, carregandoObjetivos, objetivos]);

  const closeDeleteModal = useCallback(() => {
    setShowDeleteModal(false);
    setObjetivoParaExcluir(null);
  }, []);

  const confirmDelete = useCallback(async () => {
    const objetivoId = objetivoParaExcluir;
    const userId = perfilAtivo?.id;

    if (!objetivoId || !anoEditavel(anoSelecionado, anoVigente) || carregandoObjetivos) return;

    setDeletingIds((prev) =>
      prev.includes(objetivoId) ? prev : [...prev, objetivoId]
    );

    try {
      const result = await deleteObjetivoAction({
        objetivoId,
      });

      if (!result.ok) {
        throw new Error(result.message);
      }

      setObjetivos((prev) => {
        const nextObjetivos = prev.filter((item) => item.id !== objetivoId);

        if (userId) {
          salvarObjetivosNoCache(userId, anoSelecionado, nextObjetivos);
        }

        setLoadingMessage("");

        return nextObjetivos;
      });

      setFeedbackType("success");
      setFeedbackMessage("Objetivo excluído com sucesso.");
    } catch (error) {
      console.error("Erro ao excluir objetivo:", error);
      setFeedbackType("error");
      setFeedbackMessage("Não foi possível excluir o objetivo.");
    } finally {
      setDeletingIds((prev) => prev.filter((id) => id !== objetivoId));
      closeDeleteModal();
    }
  }, [objetivoParaExcluir, perfilAtivo?.id, closeDeleteModal, anoSelecionado, anoVigente, carregandoObjetivos]);

  /* =========================================================
     Estado de carregamento inicial
  ========================================================= */

  if (loading) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center">
        <div className="text-sm opacity-80">Carregando objetivos...</div>
      </div>
    );
  }

  if (!perfilAtivo) {
    return null;
  }

  /* =========================================================
     Renderização
  ========================================================= */

  return (
    <>
      <ObjetivosPageView
        objetivos={objetivos}
        anoSelecionado={anoSelecionado}
        anoVigente={anoVigente}
        onSelecionarAno={handleSelecionarAno}
        edicaoBloqueada={carregandoObjetivos}
        loadingMessage={loadingMessage}
        savingIds={savingIds}
        deletingIds={deletingIds}
        onLogout={handleLogout}
        onSaveProgress={handleSaveProgress}
        onDelete={handleDelete}
      />

      {feedbackMessage && (
        <div className="fixed top-4 left-1/2 z-[100] w-[92%] max-w-md -translate-x-1/2">
          <div
            className={`rounded-2xl border px-4 py-3 text-sm font-medium shadow-lg ${
              feedbackType === "error"
                ? "border-red-400/30 bg-red-500/15 text-red-100"
                : "border-emerald-400/30 bg-emerald-500/15 text-emerald-100"
            }`}
          >
            {feedbackMessage}
          </div>
        </div>
      )}

      {showDeleteModal && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/70 px-4">
          <div className="w-full max-w-sm rounded-3xl border border-white/10 bg-[#111111] p-5 text-center shadow-2xl">
            <h2 className="mb-2 text-lg font-semibold text-white">
              Excluir objetivo
            </h2>

            <p className="mb-5 text-sm text-white/75">
              Tem certeza que deseja excluir este objetivo?
            </p>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={closeDeleteModal}
                className="flex-1 rounded-2xl bg-white/10 px-4 py-3 text-sm font-semibold text-white transition hover:bg-white/15"
              >
                Cancelar
              </button>

              <button
                type="button"
                onClick={confirmDelete}
                className="flex-1 rounded-2xl bg-[var(--color-1,#c94a4a)] px-4 py-3 text-sm font-semibold text-white transition hover:opacity-90"
              >
                Excluir
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
