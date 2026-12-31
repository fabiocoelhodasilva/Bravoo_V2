"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase/client";

const EVENTO_JOIA_CONQUISTADA = "bravoo:joia-conquistada";
const TAMANHO_PAGINA = 500;

export type HistoricoMandalas =
  | { status: "carregando" }
  | { status: "erro" }
  | {
      status: "carregado";
      datasComMandala: string[];
      diasSeguidos: number;
    };

type Resultado =
  | { perfilId: string; status: "erro" }
  | { perfilId: string; status: "carregado"; datas: string[] };

export function obterDataHojeSaoPaulo(agora = new Date()): string {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(agora);
  const ano = partes.find((p) => p.type === "year")?.value;
  const mes = partes.find((p) => p.type === "month")?.value;
  const dia = partes.find((p) => p.type === "day")?.value;
  return `${ano}-${mes}-${dia}`;
}

export function adicionarDiasIso(data: string, quantidade: number): string {
  const d = new Date(`${data}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + quantidade);
  return d.toISOString().slice(0, 10);
}

/**
 * A persistência não reinicia em janeiro.
 * O dia de hoje ainda não concluído não quebra a sequência.
 */
export function calcularPersistenciaMandala(
  datas: readonly string[],
  hoje: string
): number {
  const dias = new Set(datas);
  let data = dias.has(hoje) ? hoje : adicionarDiasIso(hoje, -1);
  let total = 0;

  while (dias.has(data)) {
    total += 1;
    data = adicionarDiasIso(data, -1);
  }

  return total;
}

/**
 * Histórico vitalício oficial; não reconstrói mandalas a partir das joias.
 * A data no banco é timestamp sem fuso, armazenada no horário de São Paulo.
 * Paginação para não perder registros quando o usuário ultrapassar 1.000 mandalas.
 */
export async function buscarHistoricoMandalas(perfilId: string): Promise<string[]> {
  const datas = new Set<string>();
  let inicio = 0;

  while (true) {
    const { data, error } = await supabase
      .from("next_mandalas_usuario")
      .select("id, data_conquista")
      .eq("usuario_id", perfilId)
      .eq("tipo", "diaria")
      .order("data_conquista", { ascending: true })
      .order("id", { ascending: true })
      .range(inicio, inicio + TAMANHO_PAGINA - 1);

    if (error) throw error;
    if (!Array.isArray(data)) throw new Error("Histórico de mandalas inválido.");

    for (const registro of data) {
      const dia = registro.data_conquista?.slice(0, 10);
      if (!dia || !/^\d{4}-\d{2}-\d{2}$/.test(dia)) {
        throw new Error("Data de conquista inválida.");
      }
      datas.add(dia);
    }

    if (data.length < TAMANHO_PAGINA) break;
    inicio += data.length;
  }

  return [...datas].sort();
}

/** Uma consulta histórica compartilhada pelo calendário e pelos dois layouts. */
export function useHistoricoMandalas(perfilAtivoId: string | null | undefined) {
  const [hojeIso, setHojeIso] = useState(obterDataHojeSaoPaulo);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [tentativa, setTentativa] = useState(0);

  const recarregar = useCallback(() => {
    setTentativa((anterior) => anterior + 1);
  }, []);

  useEffect(() => {
    if (!perfilAtivoId) {
      setResultado(null);
      return;
    }

    const perfilId = perfilAtivoId;
    let cancelado = false;
    let versao = 0;
    let timer: number | undefined;
    let diaObservado = obterDataHojeSaoPaulo();
    setHojeIso(diaObservado);

    async function atualizar() {
      const versaoAtual = ++versao;
      try {
        const datas = await buscarHistoricoMandalas(perfilId);
        if (!cancelado && versaoAtual === versao) {
          setResultado({ perfilId, status: "carregado", datas });
        }
      } catch (erro) {
        if (!cancelado && versaoAtual === versao) {
          setResultado({ perfilId, status: "erro" });
          console.error("Erro ao consultar histórico de mandalas:", erro);
        }
      }
    }

    function atualizarDia(): boolean {
      const dia = obterDataHojeSaoPaulo();
      if (dia === diaObservado) return false;
      diaObservado = dia;
      setHojeIso(dia);
      return true;
    }

    function agendarAtualizacao() {
      atualizarDia();
      // Invalida a resposta em andamento antes de agendar outra consulta.
      versao += 1;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void atualizar(), 150);
    }

    function aoMostrarPagina() {
      if (document.visibilityState === "visible") agendarAtualizacao();
    }

    setResultado((anterior) =>
      anterior?.perfilId === perfilId && anterior.status === "carregado"
        ? anterior
        : null
    );
    void atualizar();

    window.addEventListener("focus", agendarAtualizacao);
    window.addEventListener("pageshow", agendarAtualizacao);
    window.addEventListener(EVENTO_JOIA_CONQUISTADA, agendarAtualizacao);
    document.addEventListener("visibilitychange", aoMostrarPagina);

    // Verifica o calendário local, sem consultar o banco a cada intervalo.
    const intervalo = window.setInterval(() => {
      if (atualizarDia()) agendarAtualizacao();
    }, 30_000);

    return () => {
      cancelado = true;
      window.clearTimeout(timer);
      window.clearInterval(intervalo);
      window.removeEventListener("focus", agendarAtualizacao);
      window.removeEventListener("pageshow", agendarAtualizacao);
      window.removeEventListener(EVENTO_JOIA_CONQUISTADA, agendarAtualizacao);
      document.removeEventListener("visibilitychange", aoMostrarPagina);
    };
  }, [perfilAtivoId, tentativa]);

  const historico = useMemo<HistoricoMandalas>(() => {
    if (!resultado || resultado.perfilId !== perfilAtivoId) {
      return { status: "carregando" };
    }
    if (resultado.status === "erro") return { status: "erro" };
    return {
      status: "carregado",
      datasComMandala: resultado.datas,
      diasSeguidos: calcularPersistenciaMandala(resultado.datas, hojeIso),
    };
  }, [resultado, perfilAtivoId, hojeIso]);

  return { hojeIso, historico, recarregar };
}
