"use client";

import { useEffect, useState } from "react";
import {
  buscarClassificacaoMandalas,
  obterAnoTemporadaMandalas,
  type DadosClassificacaoMandalas,
} from "./classificacao-mandalas";

const EVENTO_JOIA_CONQUISTADA = "bravoo:joia-conquistada";

type DadosDoPerfil = {
  perfilId: string;
  dados: DadosClassificacaoMandalas;
};

/* =========================================================
   Um único carregamento compartilhado pelos dois layouts.
   Isolamento por perfil e descarte das respostas antigas.
========================================================= */

export function useClassificacaoMandalas(
  perfilAtivoId: string | null | undefined
) {
  const [resultado, setResultado] = useState<DadosDoPerfil | null>(null);

  useEffect(() => {
    if (!perfilAtivoId) {
      setResultado(null);
      return;
    }

    const perfilId = perfilAtivoId;
    let cancelado = false;
    let versao = 0;
    let timer: number | undefined;
    let anoObservado = obterAnoTemporadaMandalas();

    async function atualizar() {
      const versaoAtual = ++versao;
      try {
        const dados = await buscarClassificacaoMandalas(perfilId);
        if (cancelado || versaoAtual !== versao) return;
        setResultado({ perfilId, dados });
      } catch (erro) {
        if (cancelado || versaoAtual !== versao) return;
        // Não inventa uma categoria em caso de falha, nem exibe outro perfil.
        setResultado((anterior) =>
          anterior?.perfilId === perfilId &&
          anterior.dados.classificacao.ano_referencia ===
            obterAnoTemporadaMandalas()
            ? anterior
            : null
        );
        if (process.env.NODE_ENV === "development") {
          console.error("Erro ao carregar classificação anual:", erro);
        }
      }
    }

    function agendarAtualizacao() {
      // Foco e visibilidade podem ocorrer juntos; consolida as chamadas.
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void atualizar(), 150);
    }

    function aoMostrarPagina() {
      if (document.visibilityState === "visible") {
        agendarAtualizacao();
      }
    }

    setResultado(null);
    void atualizar();

    window.addEventListener("focus", agendarAtualizacao);
    window.addEventListener("pageshow", agendarAtualizacao);
    window.addEventListener(EVENTO_JOIA_CONQUISTADA, agendarAtualizacao);
    document.addEventListener("visibilitychange", aoMostrarPagina);

    // Se o usuário mantiver o index aberto na virada do ano:
    // consulta a nova temporada sem fazer polling de mandalas no banco.
    const intervalo = window.setInterval(() => {
      const ano = obterAnoTemporadaMandalas();
      if (ano !== anoObservado) {
        anoObservado = ano;
        setResultado(null);
        agendarAtualizacao();
      }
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
  }, [perfilAtivoId]);

  // Mesmo entre render e effect, nunca reaproveita os dados de outro perfil.
  return resultado && resultado.perfilId === perfilAtivoId
    ? resultado.dados
    : null;
}
