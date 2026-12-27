/* Cache isolado por perfil e ano. O prefixo novo ignora o cache legado. */
import type { Objetivo } from "@/types/objetivos";

function getCacheKey(userId: string, ano: number) {
  return `bravoo_objetivos_usuario_por_ano_v1_${userId}_${ano}`;
}

export function carregarObjetivosDoCache(userId: string, ano: number): Objetivo[] | null {
  try {
    const cache = sessionStorage.getItem(getCacheKey(userId, ano));
    if (!cache) return null;
    const objetivos = JSON.parse(cache) as Objetivo[];
    if (!Array.isArray(objetivos) ||
      objetivos.some((objetivo) => objetivo.usuario_id !== userId || objetivo.ano_referencia !== ano)) {
      return null;
    }
    return objetivos;
  } catch {
    return null;
  }
}

export function salvarObjetivosNoCache(userId: string, ano: number, objetivos: Objetivo[]) {
  try {
    sessionStorage.setItem(getCacheKey(userId, ano), JSON.stringify(objetivos));
  } catch {
    // O cache é opcional; a consulta ao Supabase continua funcionando.
  }
}

export function invalidarCacheObjetivos(userId: string, ano: number) {
  try {
    sessionStorage.removeItem(getCacheKey(userId, ano));
  } catch {
    // O navegador pode bloquear o sessionStorage.
  }
}
