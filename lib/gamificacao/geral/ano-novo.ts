import { supabase } from "@/lib/supabase/client";

/**
 * A RPC identifica o ano em Brasília, o perfil e a sessão autenticada.
 * Retorna o ano apenas quando esta sessão foi autorizada a exibir.
 * Não usa hora do dispositivo nem armazenamento local para contabilizar.
 */
export async function consultarCelebracaoAnoNovo(
  perfilId: string
): Promise<number | null> {
  const { data, error } = await supabase.rpc("fn_next_ano_novo_exibir", {
    p_usuario_id: perfilId,
  });

  if (error) throw error;

  const resposta = Array.isArray(data) ? data[0] : data;

  if (
    !resposta ||
    typeof resposta.exibir !== "boolean" ||
    !Number.isInteger(resposta.ano_referencia)
  ) {
    throw new Error("Resposta inválida da celebração de Ano Novo.");
  }

  if (!resposta.exibir) return null;
  if (resposta.ano_referencia < 2027 || resposta.ano_referencia > 9998) {
    throw new Error("Ano de celebração inválido.");
  }

  return resposta.ano_referencia;
}
