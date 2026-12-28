import type { SupabaseClient } from "@supabase/supabase-js";

/* =========================================================
   Tipos
========================================================= */

type ConcederJoiaMateriaParams = {
  supabase: SupabaseClient;
  usuarioId: string;
  materiaId: string;
};

type RemoverJoiaMateriaParams = {
  supabase: SupabaseClient;
  usuarioId: string;
  materiaId: string;
  dataReferencia: string;
};

export type ResultadoConcessaoJoia = {
  joiaConquistada: boolean;
  mandalaConquistada: boolean;
};

/* =========================================================
   Concede joia e verifica mandala
========================================================= */

export async function concederJoiaMateria({
  supabase,
  usuarioId,
  materiaId,
}: ConcederJoiaMateriaParams): Promise<ResultadoConcessaoJoia> {
  // A joia e a mandala são processadas na mesma transação pelo Supabase.
  // Os dois retornos independentes preservam as animações existentes.
  const { data, error } = await supabase.rpc(
    "fn_conceder_joia_e_mandala",
    {
      p_usuario_id: usuarioId,
      p_materia_id: materiaId,
    }
  );

  if (error) {
    throw new Error(
      `Erro ao conceder joia e verificar a mandala: ${error.message}`
    );
  }

  // A RPC RETURNS TABLE retorna um array com uma linha.
  const resultado = Array.isArray(data) ? data[0] : data;

  if (
    !resultado ||
    typeof resultado.joia_conquistada !== "boolean" ||
    typeof resultado.mandala_conquistada !== "boolean"
  ) {
    throw new Error("Resposta inválida ao conceder joia e mandala.");
  }

  return {
    joiaConquistada: resultado.joia_conquistada,
    mandalaConquistada: resultado.mandala_conquistada,
  };
}

/* =========================================================
   Remove joia de uma matéria em determinada data
========================================================= */

export async function removerJoiaMateriaDaData({
  supabase,
  usuarioId,
  materiaId,
  dataReferencia,
}: RemoverJoiaMateriaParams): Promise<boolean> {
  // A retirada da joia e a reavaliação da mandala acontecem
  // na mesma transação, exclusivamente na data de referência.
  const { data, error } = await supabase.rpc(
    "fn_remover_joia_e_mandala_data",
    {
      p_usuario_id: usuarioId,
      p_materia_id: materiaId,
      p_data: dataReferencia,
    }
  );

  if (error) {
    throw new Error(
      `Erro ao remover joia e verificar a mandala: ${error.message}`
    );
  }

  const resultado = Array.isArray(data) ? data[0] : data;

  if (
    !resultado ||
    typeof resultado.joia_removida !== "boolean" ||
    typeof resultado.mandala_removida !== "boolean"
  ) {
    throw new Error("Resposta inválida ao remover joia e mandala.");
  }

  // Mantém a assinatura existente: booleano da retirada da joia.
  // A remoção da mandala já foi processada no banco.
  return resultado.joia_removida;
}