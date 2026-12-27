/* =========================================================
   Regras de ano dos objetivos — compartilhadas entre UI e servidor
========================================================= */

export const ANO_INICIAL_OBJETIVOS = 2026;
const TIME_ZONE = "America/Sao_Paulo";

export function obterAnoVigente(data = new Date()): number {
  return Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone: TIME_ZONE,
      year: "numeric",
    }).format(data)
  );
}

export function obterHojeObjetivosISO(data = new Date()): string {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(data);
  const ano = partes.find((parte) => parte.type === "year")?.value;
  const mes = partes.find((parte) => parte.type === "month")?.value;
  const dia = partes.find((parte) => parte.type === "day")?.value;
  return `${ano}-${mes}-${dia}`;
}

export function anoVisualizavel(ano: number, anoVigente = obterAnoVigente()) {
  return Number.isInteger(ano) &&
    ano >= ANO_INICIAL_OBJETIVOS && ano <= anoVigente + 1;
}

export function anoEditavel(ano: number, anoVigente = obterAnoVigente()) {
  return anoVisualizavel(ano, anoVigente) && ano >= anoVigente;
}

export function lerAnoSelecionado(
  valor: string | null,
  anoVigente = obterAnoVigente()
): number {
  const ano = valor && /^\d{4}$/.test(valor) ? Number(valor) : NaN;
  return anoVisualizavel(ano, anoVigente) ? ano : anoVigente;
}

export function obterDataInicioObjetivo(ano: number, data = new Date()) {
  // Um objetivo planejado antecipadamente começa no primeiro dia do ano escolhido.
  return ano > obterAnoVigente(data)
    ? `${ano}-01-01`
    : obterHojeObjetivosISO(data);
}
