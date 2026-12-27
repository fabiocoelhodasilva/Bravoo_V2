"use server";

import { revalidatePath } from "next/cache";
import { requirePerfil } from "@/lib/perfis/perfil-server";
import {
  anoEditavel,
  obterAnoVigente,
  obterDataInicioObjetivo,
} from "@/lib/objetivos/objetivos-ano";

type ActionResult =
  | { ok: true }
  | { ok: false; message: string };

function normalizarProgresso(valor: number) {
  if (!Number.isFinite(valor)) return 0;
  return Math.max(0, Math.min(100, Math.round(valor)));
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  return "Erro desconhecido.";
}

export async function createObjetivoAction(params: {
  categoriaId: string;
  titulo: string;
  dataPrevistaConclusao: string | null;
  anoReferencia?: number;
}): Promise<ActionResult> {
  try {
    const { supabase, perfilId } = await requirePerfil();

    const tituloNormalizado = params.titulo?.trim();

    if (!tituloNormalizado) {
      return { ok: false, message: "Título obrigatório." };
    }

    if (!params.categoriaId?.trim()) {
      return { ok: false, message: "Categoria inválida." };
    }

    // O servidor valida o ano, independentemente da URL ou do formulário.
    const agora = new Date();
    const anoVigente = obterAnoVigente(agora);
    const anoReferencia = params.anoReferencia ?? anoVigente;
    if (!anoEditavel(anoReferencia, anoVigente)) {
      return { ok: false, message: "Selecione o ano atual ou o próximo ano." };
    }

    const dataInicio = obterDataInicioObjetivo(anoReferencia, agora);
    if (params.dataPrevistaConclusao && params.dataPrevistaConclusao < dataInicio) {
      return { ok: false, message: "A data de conclusão não pode ser anterior ao início." };
    }

    const payload = {
      usuario_id: perfilId,
      categoria_id: params.categoriaId,
      titulo: tituloNormalizado,
      ano_referencia: anoReferencia,
      data_inicio: dataInicio,
      data_prevista_conclusao: params.dataPrevistaConclusao,
      status: "ativo",
      progresso_percentual: 0,
    };

    const { error } = await supabase.from("next_objetivos").insert([payload]);

    if (error) {
      return {
        ok: false,
        message: error.message || "Não foi possível criar o objetivo.",
      };
    }

    revalidatePath("/objetivos");
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      message: getErrorMessage(error),
    };
  }
}

export async function updateObjetivoProgressAction(params: {
  objetivoId: string;
  progresso: number;
}): Promise<ActionResult> {
  try {
    const { supabase, perfilId } = await requirePerfil();

    if (!params.objetivoId?.trim()) {
      return { ok: false, message: "Objetivo inválido." };
    }

    const progressoNormalizado = normalizarProgresso(params.progresso);

    const anoVigente = obterAnoVigente();
    const { data, error } = await supabase
      .from("next_objetivos")
      .update({ progresso_percentual: progressoNormalizado })
      .eq("id", params.objetivoId)
      .eq("usuario_id", perfilId)
      .gte("ano_referencia", anoVigente)
      .lte("ano_referencia", anoVigente + 1)
      .select("id")
      .maybeSingle();

    if (error) {
      return {
        ok: false,
        message: error.message || "Não foi possível salvar o progresso.",
      };
    }

    if (!data) {
      return { ok: false, message: "Objetivo indisponível para edição." };
    }

    revalidatePath("/objetivos");
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      message: getErrorMessage(error),
    };
  }
}

export async function deleteObjetivoAction(params: {
  objetivoId: string;
}): Promise<ActionResult> {
  try {
    const { supabase, perfilId } = await requirePerfil();

    if (!params.objetivoId?.trim()) {
      return { ok: false, message: "Objetivo inválido." };
    }

    const anoVigente = obterAnoVigente();
    const { data, error } = await supabase
      .from("next_objetivos")
      .delete()
      .eq("id", params.objetivoId)
      .eq("usuario_id", perfilId)
      .gte("ano_referencia", anoVigente)
      .lte("ano_referencia", anoVigente + 1)
      .select("id")
      .maybeSingle();

    if (error) {
      return {
        ok: false,
        message: error.message || "Não foi possível excluir o objetivo.",
      };
    }

    if (!data) {
      return { ok: false, message: "Objetivo indisponível para edição." };
    }

    revalidatePath("/objetivos");
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      message: getErrorMessage(error),
    };
  }
}
