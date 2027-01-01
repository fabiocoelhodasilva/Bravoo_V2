/* =========================================================
   Períodos e comparação de mandalas.
   Funções puras: não consultam o banco nem concedem recompensas.
   Datas ISO correspondem ao calendário de São Paulo.
========================================================= */

export type PeriodoProgresso = "semana" | "mes" | "ano";

export type IntervaloProgresso = {
  inicio: string;
  fim: string;
};

export type PontoMandala = {
  rotulo: string;
  atual: number | null;
  anterior: number | null;
};

export type ComparativoMandalas = {
  atual: IntervaloProgresso;
  anterior: IntervaloProgresso;
  pontos: PontoMandala[];
  totalAtual: number | null;
  totalAnterior: number | null;
  evolucaoPercentual: number | null;
  historicoParcial: boolean;
  duracoesDiferentes: boolean;
};

const DIAS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const PRIMEIRA_TEMPORADA = "2026-01-01";

function dataUtc(iso: string): Date {
  return new Date(iso + "T00:00:00Z");
}

function isoUtc(data: Date): string {
  return data.toISOString().slice(0, 10);
}

function dataValida(valor: string | null | undefined): string | null {
  const iso = valor?.slice(0, 10);
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const data = dataUtc(iso);
  return !Number.isNaN(data.getTime()) && isoUtc(data) === iso ? iso : null;
}

export function somarDias(iso: string, dias: number): string {
  const data = dataUtc(iso);
  data.setUTCDate(data.getUTCDate() + dias);
  return isoUtc(data);
}

function diasEntre(inicio: string, fim: string): number {
  return Math.round((dataUtc(fim).getTime() - dataUtc(inicio).getTime()) / 86400000);
}

function menor(a: string, b: string): string {
  return a < b ? a : b;
}

function maior(a: string, b: string): string {
  return a > b ? a : b;
}

export function inicioPeriodo(periodo: PeriodoProgresso, referencia: string): string {
  if (periodo === "ano") return referencia.slice(0, 4) + "-01-01";
  if (periodo === "mes") return referencia.slice(0, 7) + "-01";
  return somarDias(referencia, -dataUtc(referencia).getUTCDay());
}

/** Navegação por períodos civis, inclusive na virada do ano. */
export function moverPeriodo(periodo: PeriodoProgresso, referencia: string, direcao: number): string {
  const inicio = inicioPeriodo(periodo, referencia);
  if (periodo === "semana") return somarDias(inicio, direcao * 7);
  const data = dataUtc(inicio);
  if (periodo === "mes") data.setUTCMonth(data.getUTCMonth() + direcao);
  else data.setUTCFullYear(data.getUTCFullYear() + direcao);
  return isoUtc(data);
}

export function limitesPeriodo(periodo: PeriodoProgresso, referencia: string): IntervaloProgresso {
  const inicio = inicioPeriodo(periodo, referencia);
  return { inicio, fim: somarDias(moverPeriodo(periodo, inicio, 1), -1) };
}

export function intervaloSelecionado(
  periodo: PeriodoProgresso,
  referencia: string,
  hoje: string
): IntervaloProgresso {
  const integral = limitesPeriodo(periodo, referencia);
  return { inicio: integral.inicio, fim: menor(integral.fim, hoje) };
}

/** Perfil sem data de cadastro: não inventa zeros anteriores ao primeiro registro. */
export function obterInicioHistorico(
  criadoEm: string | null | undefined,
  datas: readonly string[],
  hoje: string
): string {
  const cadastro = dataValida(criadoEm);
  const primeiraMandala = datas.reduce<string | null>((primeira, valor) => {
    const dia = dataValida(valor);
    if (!dia || dia > hoje) return primeira;
    return primeira === null ? dia : menor(primeira, dia);
  }, null);
  const limitePlataforma = primeiraMandala ? menor(PRIMEIRA_TEMPORADA, primeiraMandala) : PRIMEIRA_TEMPORADA;
  if (cadastro && cadastro <= hoje) {
    const primeira = primeiraMandala ? menor(cadastro, primeiraMandala) : cadastro;
    return maior(limitePlataforma, primeira);
  }
  return primeiraMandala ?? hoje;
}

function fimComparavel(
  periodo: PeriodoProgresso,
  atual: IntervaloProgresso,
  integralAtual: IntervaloProgresso,
  anterior: IntervaloProgresso
): string {
  // Períodos encerrados são comparados integralmente; a duração é exibida
  // quando os meses ou anos civis têm números diferentes de dias.
  if (atual.fim === integralAtual.fim) return anterior.fim;
  if (periodo !== "ano") {
    return menor(anterior.fim, somarDias(anterior.inicio, diasEntre(atual.inicio, atual.fim)));
  }
  // Compara a mesma posição de calendário (inclusive anos bissextos).
  const mes = Number(atual.fim.slice(5, 7));
  const dia = Number(atual.fim.slice(8, 10));
  const inicioMes = anterior.inicio.slice(0, 4) + "-" + String(mes).padStart(2, "0") + "-01";
  return menor(limitesPeriodo("mes", inicioMes).fim, somarDias(inicioMes, dia - 1));
}

export function calcularComparativoMandalas(
  datas: readonly string[],
  periodo: PeriodoProgresso,
  referencia: string,
  hoje: string,
  inicioHistorico: string
): ComparativoMandalas {
  const integralAtual = limitesPeriodo(periodo, referencia);
  const integralAnterior = limitesPeriodo(periodo, moverPeriodo(periodo, referencia, -1));
  const atual = intervaloSelecionado(periodo, referencia, hoje);
  const anterior = {
    inicio: integralAnterior.inicio,
    fim: fimComparavel(periodo, atual, integralAtual, integralAnterior),
  };

  const diasConquistados = Array.from(new Set(datas.filter((dia) => dia <= hoje))).sort();
  const acumulado = (intervalo: IntervaloProgresso, ate: string): number | null => {
    const inicio = maior(intervalo.inicio, inicioHistorico);
    const fim = menor(intervalo.fim, ate);
    if (inicio > fim) return null;
    return diasConquistados.filter((dia) => dia >= inicio && dia <= fim).length;
  };

  // Cada ponto representa o acumulado até o fim do dia, bloco de 7 dias
  // ou mês; no período em andamento, o último ponto é parcial até hoje.
  const pontos: PontoMandala[] = [];
  const qtd = periodo === "ano" ? 12 : periodo === "semana" ? 7 : Math.ceil(
    Math.max(diasEntre(integralAtual.inicio, integralAtual.fim) + 1,
      diasEntre(integralAnterior.inicio, integralAnterior.fim) + 1) / 7
  );

  for (let i = 0; i < qtd; i++) {
    let inicioA: string, fimA: string, inicioB: string, fimB: string, rotulo: string;
    if (periodo === "ano") {
      inicioA = moverPeriodo("mes", integralAtual.inicio, i);
      inicioB = moverPeriodo("mes", integralAnterior.inicio, i);
      fimA = limitesPeriodo("mes", inicioA).fim;
      fimB = limitesPeriodo("mes", inicioB).fim;
      rotulo = MESES[i];
    } else {
      const tamanho = periodo === "semana" ? 1 : 7;
      inicioA = somarDias(atual.inicio, i * tamanho);
      inicioB = somarDias(anterior.inicio, i * tamanho);
      fimA = menor(integralAtual.fim, somarDias(inicioA, tamanho - 1));
      fimB = menor(integralAnterior.fim, somarDias(inicioB, tamanho - 1));
      rotulo = periodo === "semana"
        ? DIAS[i]
        : String(i * tamanho + 1) + "–" +
          String(Math.min((i + 1) * tamanho, Math.max(
            diasEntre(integralAtual.inicio, integralAtual.fim) + 1,
            diasEntre(integralAnterior.inicio, integralAnterior.fim) + 1
          )));
    }
    pontos.push({
      rotulo,
      atual: inicioA > atual.fim ? null : acumulado(atual, fimA),
      anterior: inicioB > anterior.fim ? null : acumulado(anterior, fimB),
    });
  }

  const totalAtual = acumulado(atual, atual.fim);
  const totalAnterior = acumulado(anterior, anterior.fim);
  const historicoParcial = inicioHistorico > atual.inicio || inicioHistorico > anterior.inicio;
  const duracoesDiferentes = diasEntre(atual.inicio, atual.fim) !== diasEntre(anterior.inicio, anterior.fim);
  const evolucaoPercentual = !historicoParcial && totalAtual !== null && totalAnterior !== null && totalAnterior > 0
    ? (totalAtual - totalAnterior) / totalAnterior * 100
    : null;

  return { atual, anterior, pontos, totalAtual, totalAnterior, evolucaoPercentual, historicoParcial, duracoesDiferentes };
}

export function formatarIntervalo(intervalo: IntervaloProgresso): string {
  const formatar = (data: string) => data.split("-").reverse().join("/");
  return formatar(intervalo.inicio) + " – " + formatar(intervalo.fim);
}

export function rotuloPeriodo(periodo: PeriodoProgresso, referencia: string): string {
  if (periodo === "ano") return referencia.slice(0, 4);
  if (periodo === "mes") {
    const nome = new Intl.DateTimeFormat("pt-BR", {
      month: "long", year: "numeric", timeZone: "UTC",
    }).format(dataUtc(referencia));
    return nome.charAt(0).toUpperCase() + nome.slice(1);
  }
  return formatarIntervalo(limitesPeriodo(periodo, referencia));
}
