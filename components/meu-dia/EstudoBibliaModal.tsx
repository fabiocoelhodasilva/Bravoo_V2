"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  carregarEstudoBiblico,
  carregarProgressoBiblico,
  carregarVersiculos,
  type CapituloBiblia,
  type DuvidaBiblia,
  type LivroBiblia,
  type SelecaoEstudoBiblia,
  type VersiculoBiblia,
} from "@/lib/meu-dia/estudo-biblia-service";

type Props = {
  usuarioId: string;
  tarefaId: string;
  dataReferencia: string;
  concluida: boolean;
  onFechar: () => void;
  onSalvar: (selecao: SelecaoEstudoBiblia) => Promise<void>;
};

const CARTAO = "rounded-2xl border border-white/10 bg-[#151515] p-3 sm:p-4";
const BOTAO = "rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-sm font-medium text-white transition hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#5dc6a1] disabled:opacity-40";
const BOTAO_VOLTAR = "cursor-pointer border-none bg-transparent px-3 py-2 text-center text-[0.95rem] font-semibold text-[var(--color-2)] transition hover:opacity-80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-2)] disabled:cursor-not-allowed disabled:opacity-40";

export function EstudoBibliaModal({
  usuarioId, tarefaId, dataReferencia, concluida, onFechar, onSalvar,
}: Props) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const cabecalho = useRef<HTMLElement>(null);
  // O breakpoint coincide com o lg que já separava o layout do desktop.
  const [mapaVertical, setMapaVertical] = useState(false);
  const [livros, setLivros] = useState<LivroBiblia[]>([]);
  const [capitulos, setCapitulos] = useState<CapituloBiblia[]>([]);
  const [numeroCiclo, setNumeroCiclo] = useState(1);
  const [totalOutrosCiclosHoje, setTotalOutrosCiclosHoje] = useState(0);
  const [lidosAntes, setLidosAntes] = useState<string[]>([]);
  // As leituras já gravadas são independentes do capítulo em edição.
  const [registradosHoje, setRegistradosHoje] = useState<string[]>([]);
  const [duvidasSalvas, setDuvidasSalvas] = useState<DuvidaBiblia[]>([]);
  const [selecionados, setSelecionados] = useState<string[]>([]);
  const [duvidas, setDuvidas] = useState<DuvidaBiblia[]>([]);
  const [livroId, setLivroId] = useState("");
  const [capituloDuvida, setCapituloDuvida] = useState("");
  const [versiculos, setVersiculos] = useState<VersiculoBiblia[]>([]);
  const [versiculoId, setVersiculoId] = useState("");
  const [texto, setTexto] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [carregandoVersiculos, setCarregandoVersiculos] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const [erroVersiculos, setErroVersiculos] = useState("");
  const [versao, setVersao] = useState(0);
  const [versaoVersiculos, setVersaoVersiculos] = useState(0);
  const [alterado, setAlterado] = useState(false);
  const [statusConcluido, setStatusConcluido] = useState(concluida);
  const [mensagemSucesso, setMensagemSucesso] = useState("");
  const [etapa, setEtapa] = useState<"capitulos" | "pergunta" | "duvidas">("capitulos");
  const salvandoRef = useRef(false);

  /* ==================== Abertura e carregamento ==================== */
  useEffect(() => {
    const elemento = dialogo.current;
    if (elemento && !elemento.open) elemento.showModal();
    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      if (elemento?.open) elemento.close();
      document.body.style.overflow = overflowAnterior;
    };
  }, []);

  useEffect(() => {
    let ativo = true;
    setCarregando(true);
    setErro("");
    carregarEstudoBiblico(usuarioId, tarefaId, dataReferencia).then(dados => {
      if (!ativo) return;
      setLivros(dados.livros);
      setCapitulos(dados.capitulos);
      setNumeroCiclo(dados.numeroCiclo);
      setTotalOutrosCiclosHoje(dados.totalOutrosCiclosHoje);
      setLidosAntes(dados.lidosAntes);
      setRegistradosHoje(dados.selecao.capitulos);
      setDuvidasSalvas(dados.selecao.duvidas);
      setSelecionados([]);
      setDuvidas([]);
      setStatusConcluido(dados.concluidaHoje);
      setAlterado(false);
      const ultimoLido = dados.capitulos.find(c => c.id === dados.ultimoCapituloId);
      setLivroId(ultimoLido?.livro_id ?? dados.livros[0]?.id ?? "");
    }).catch(e => {
      console.error("Erro ao carregar estudo bíblico:", e);
      if (ativo) {
        setLivros([]);
        setErro("Não foi possível carregar o estudo bíblico.");
      }
    }).finally(() => {
      if (ativo) setCarregando(false);
    });
    return () => { ativo = false; };
  }, [usuarioId, tarefaId, dataReferencia, versao]);

  useEffect(() => {
    let ativo = true;
    setVersiculos([]);
    setVersiculoId("");
    setTexto("");
    setErroVersiculos("");
    setCarregandoVersiculos(false);
    if (capituloDuvida) {
      setCarregandoVersiculos(true);
      carregarVersiculos(capituloDuvida).then(itens => {
        if (ativo) setVersiculos(itens);
      }).catch(e => {
        console.error("Erro ao carregar versículos:", e);
        if (ativo) setErroVersiculos("Não foi possível carregar os versículos.");
      }).finally(() => {
        if (ativo) setCarregandoVersiculos(false);
      });
    }
    return () => { ativo = false; };
  }, [capituloDuvida, versaoVersiculos]);

  /* ==================== Mapa responsivo e foco no livro ==================== */
  useEffect(() => {
    const consulta = window.matchMedia("(max-width: 1023px)");
    const ajustarMapa = () => setMapaVertical(consulta.matches);
    ajustarMapa();
    consulta.addEventListener("change", ajustarMapa);
    return () => consulta.removeEventListener("change", ajustarMapa);
  }, []);

  // No celular os 66 livros estão expandidos. Rola somente o diálogo
  // até o livro trabalhado, tanto na abertura quanto ao voltar de um registro.
  useEffect(() => {
    if (carregando) return;
    const quadro = window.requestAnimationFrame(() => {
      const elemento = dialogo.current;
      if (!elemento?.open) return;

      if (mapaVertical && etapa === "capitulos" && livroId) {
        const alvo = elemento.querySelector<HTMLElement>(
          `[data-livro-mapa="${livroId}"]`
        );
        if (alvo) {
          const desconto = (cabecalho.current?.offsetHeight ?? 0) + 12;
          const topo = elemento.scrollTop + alvo.getBoundingClientRect().top
            - elemento.getBoundingClientRect().top - desconto;
          elemento.scrollTo({ top: Math.max(0, topo), behavior: "auto" });
          alvo.focus({ preventScroll: true });
          return;
        }
      }

      elemento.scrollTo({ top: 0, behavior: "auto" });
      elemento.querySelector<HTMLElement>("[data-titulo-etapa]")?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(quadro);
  }, [etapa, carregando, mapaVertical, livroId]);

  /* ==================== Seleção visual ==================== */
  const mapaLivros = useMemo(() => new Map(livros.map(l => [l.id, l])), [livros]);
  const mapaCapitulos = useMemo(() => new Map(capitulos.map(c => [c.id, c])), [capitulos]);
  const anteriores = useMemo(() => new Set(lidosAntes), [lidosAntes]);
  const selecao = useMemo(() => new Set(selecionados), [selecionados]);
  const hojeRegistrados = useMemo(() => new Set(registradosHoje), [registradosHoje]);
  const capitulosComDuvida = useMemo(
    () => new Set([...duvidasSalvas, ...duvidas].map(d => d.capitulo_id)),
    [duvidasSalvas, duvidas]
  );
  const capituloSelecionado = selecionados[0] ?? "";

  const porLivro = useMemo(() => {
    const mapa = new Map<string, CapituloBiblia[]>();
    for (const c of capitulos) {
      const lista = mapa.get(c.livro_id) ?? [];
      lista.push(c);
      mapa.set(c.livro_id, lista);
    }
    for (const lista of mapa.values()) lista.sort((a, b) => a.numero - b.numero);
    return mapa;
  }, [capitulos]);

  const livro = mapaLivros.get(livroId);
  const capitulosVisiveis = porLivro.get(livroId) ?? [];
  const indiceLivro = livros.findIndex(l => l.id === livroId);
  const registradosOrdenados = registradosHoje
    .map(id => mapaCapitulos.get(id))
    .filter((c): c is CapituloBiblia => Boolean(c))
    .sort((a, b) =>
      (mapaLivros.get(a.livro_id)?.numero_ordem ?? 0) -
      (mapaLivros.get(b.livro_id)?.numero_ordem ?? 0) || a.numero - b.numero
    );

  function nomeCapitulo(id: string) {
    const c = mapaCapitulos.get(id);
    return c ? `${mapaLivros.get(c.livro_id)?.nome ?? ""} ${c.numero}` : "";
  }

  /* ==================== Um capítulo por vez ==================== */

  function alternarCapitulo(id: string) {
    if (salvando || carregando || !mapaCapitulos.has(id)) return;
    if (capituloSelecionado === id) {
      setErro("");
      setEtapa("pergunta");
      return;
    }
    if ((alterado || versiculoId) &&
        !window.confirm("Descartar as alterações deste capítulo e selecionar outro?")) return;

    // Um clique escolhe somente este capítulo e abre a pergunta.
    setSelecionados([id]);
    const capitulo = mapaCapitulos.get(id);
    if (capitulo) setLivroId(capitulo.livro_id);
    setDuvidas(duvidasSalvas.filter(d => d.capitulo_id === id));
    setCapituloDuvida("");
    setVersiculoId("");
    setTexto("");
    setVersiculos([]);
    setAlterado(false);
    setErro("");
    setMensagemSucesso("");
    setEtapa("pergunta");
  }

  function avancarParaPergunta() {
    if (salvando || !capituloSelecionado) return;
    setErro("");
    setEtapa("pergunta");
  }

  function abrirDuvidas() {
    if (salvando || !capituloSelecionado) return;
    setErro("");
    setCapituloDuvida(capituloSelecionado);
    setEtapa("duvidas");
  }

  function selecionarVersiculo(id: string) {
    if (id === versiculoId) return;
    if (versiculoId &&
        !window.confirm("Descartar a dúvida ainda não adicionada?")) return;
    setVersiculoId(id);
    setTexto(duvidas.find(d => d.versiculo_id === id)?.texto_duvida ?? "");
  }

  function obterDuvidaEmEdicao(): DuvidaBiblia | null {
    if (!capituloDuvida || !versiculoId || !selecao.has(capituloDuvida)) return null;
    const versiculo = versiculos.find(v => v.id === versiculoId);
    if (!versiculo) return null;
    return {
      capitulo_id: capituloDuvida,
      versiculo_id: versiculoId,
      texto_duvida: texto.trim() || null,
      numero_versiculo: versiculo.numero,
    };
  }

  function incluirDuvida(lista: DuvidaBiblia[], nova: DuvidaBiblia): DuvidaBiblia[] {
    // A mesma leitura e o mesmo versículo podem ter apenas um registro.
    return [...lista.filter(d => d.versiculo_id !== nova.versiculo_id), nova];
  }

  function registrarDuvida() {
    const nova = obterDuvidaEmEdicao();
    if (!nova || salvando) return;
    setDuvidas(prev => incluirDuvida(prev, nova));
    setAlterado(true);
    setVersiculoId("");
    setTexto("");
    setErro("");
  }

  function retornarParaPergunta() {
    if (salvando) return;
    // Mantém também uma dúvida em edição ao retornar, sem gravar no banco.
    if (versiculoId) {
      const nova = obterDuvidaEmEdicao();
      if (!nova) return;
      setDuvidas(prev => incluirDuvida(prev, nova));
      setAlterado(true);
      setVersiculoId("");
      setTexto("");
    }
    setErro("");
    setEtapa("pergunta");
  }

  function retornarParaCapitulos() {
    if (salvando) return;
    setErro("");
    setEtapa("capitulos");
  }

  function fechar() {
    if (salvando) return;
    if ((alterado || versiculoId) &&
        !window.confirm("Sair sem salvar as alterações deste estudo?")) return;
    onFechar();
  }

  /* ==================== Salvamento único ==================== */

  async function salvar(acao: "registrar" | "retirar" | "desmarcar" = "registrar") {
    if (salvandoRef.current || salvando || carregando) return;
    const alvo = capituloSelecionado;

    if (acao === "registrar" && (!alvo || etapa === "capitulos")) return;
    if (acao === "retirar" && (!alvo || !hojeRegistrados.has(alvo))) return;
    if (acao === "desmarcar" && (registradosHoje.length || totalOutrosCiclosHoje || !statusConcluido)) return;

    const nova = obterDuvidaEmEdicao();
    if (acao === "registrar" && versiculoId && !nova) {
      setErro("Escolha um versículo válido antes de salvar.");
      return;
    }
    const duvidasCapitulo = (nova ? incluirDuvida(duvidas, nova) : duvidas)
      .filter(d => d.capitulo_id === alvo);

    if (acao === "registrar" && etapa === "duvidas" && !duvidasCapitulo.length) {
      setErro("Escolha um versículo ou volte para salvar sem dúvidas.");
      return;
    }

    if (acao === "retirar" &&
        !window.confirm(`Retirar a leitura de ${nomeCapitulo(alvo)} e suas dúvidas de hoje? Os outros capítulos serão mantidos.`)) return;
    if (acao === "desmarcar" &&
        !window.confirm("Desmarcar a conclusão desta tarefa?")) return;

    salvandoRef.current = true;
    setSalvando(true);
    setErro("");
    setMensagemSucesso("");
    try {
      // A RPC recebe a seleção COMPLETA do dia no ciclo em edição.
      // Reconsulta sem baixar o catálogo novamente, para preservar os demais registros.
      const atual = await carregarProgressoBiblico(usuarioId, tarefaId, dataReferencia);

      if (atual.numeroCiclo !== numeroCiclo) {
        setErro("Você avançou de ciclo. Feche e reabra o mapa para continuar.");
        return;
      }

      if (acao === "desmarcar" && (atual.selecao.capitulos.length || atual.totalOutrosCiclosHoje)) {
        setErro("Há leituras registradas hoje. Feche e reabra o mapa para continuar.");
        return;
      }

      // Se outro acesso já alterou este capítulo, não sobrescreve a alteração.
      const assinatura = (itens: DuvidaBiblia[]) => JSON.stringify(
        itens.filter(d => d.capitulo_id === alvo)
          .map(d => [d.versiculo_id, d.texto_duvida ?? null])
          .sort((a, b) => String(a[0]).localeCompare(String(b[0])))
      );
      if (alvo && (atual.selecao.capitulos.includes(alvo) !== hojeRegistrados.has(alvo) ||
        assinatura(atual.selecao.duvidas) !== assinatura(duvidasSalvas))) {
        setErro("Este capítulo mudou em outro acesso. Feche e reabra o mapa antes de alterá-lo.");
        return;
      }

      const outrosCapitulos = atual.selecao.capitulos.filter(id => id !== alvo);
      const outrosDuvidas = atual.selecao.duvidas.filter(d => d.capitulo_id !== alvo);
      const capitulosFinais = acao === "registrar"
        ? [...new Set([...outrosCapitulos, alvo])] : outrosCapitulos;
      const duvidasFinais = acao === "registrar"
        ? [...outrosDuvidas, ...duvidasCapitulo] : outrosDuvidas;

      // Uma transação por capítulo; os registros de outros capítulos ficam intactos.
      await onSalvar({
        numeroCiclo: atual.numeroCiclo,
        capitulos: capitulosFinais,
        duvidas: duvidasFinais,
      });

      // O banco pode ter encerrado o ciclo neste salvamento.
      // Nunca reaproveita as seleções do ciclo anterior na nova leitura.
      let atualizado: Awaited<ReturnType<typeof carregarProgressoBiblico>> | null = null;
      try {
        atualizado = await carregarProgressoBiblico(usuarioId, tarefaId, dataReferencia);
      } catch (e) {
        console.error("Leitura salva; erro ao recarregar o ciclo:", e);
      }

      if (atualizado) {
        const mudouCiclo = atualizado.numeroCiclo !== numeroCiclo;
        setNumeroCiclo(atualizado.numeroCiclo);
        setTotalOutrosCiclosHoje(atualizado.totalOutrosCiclosHoje);
        setRegistradosHoje(atualizado.selecao.capitulos);
        setDuvidasSalvas(atualizado.selecao.duvidas);
        setLidosAntes(atualizado.lidosAntes);
        setStatusConcluido(atualizado.concluidaHoje);

        if (mudouCiclo) {
          const ultimo = mapaCapitulos.get(atualizado.ultimoCapituloId ?? "");
          setLivroId(ultimo?.livro_id ?? livros[0]?.id ?? "");
          setMensagemSucesso("Parabéns! Você completou a Bíblia e começou um novo ciclo!");
        } else {
          setMensagemSucesso(acao === "registrar"
            ? `${nomeCapitulo(alvo)} registrado!`
            : acao === "retirar" ? `${nomeCapitulo(alvo)} retirado da leitura de hoje.` : "Conclusão desmarcada.");
        }
      } else {
        // O salvamento aconteceu. Bloqueia nova edição ate recarregar,
        // em vez de informar que falhou ou permitir salvar em um ciclo antigo.
        setLivros([]);
        setErro("Alteração salva! Atualize o mapa para continuar.");
      }
      setSelecionados([]);
      setDuvidas([]);
      setCapituloDuvida("");
      setVersiculoId("");
      setTexto("");
      setVersiculos([]);
      setAlterado(false);
      setEtapa("capitulos");
    } catch (e) {
      console.error("Erro ao salvar estudo bíblico:", e);
      setErro("Não foi possível salvar. Sua seleção continua aqui para tentar novamente.");
    } finally {
      salvandoRef.current = false;
      setSalvando(false);
    }
  }

  const dataLegivel = dataReferencia.split("-").reverse().join("/");
  const totalVisivel = new Set([...lidosAntes, ...registradosHoje]).size;
  const totalRegistradoHoje = registradosHoje.length + totalOutrosCiclosHoje;

  // As duas apresentações usam os mesmos botões, legendas e regras de cor.
  function renderCapitulos(lista: CapituloBiblia[]) {
    return (
              <div className={`grid gap-1.5 ${mapaVertical ? "grid-cols-7 sm:grid-cols-10" : "grid-cols-6 sm:grid-cols-10"}`}>
                {lista.map(c => {
                  const selecionado = selecao.has(c.id);
                  // O laranja indica exclusivamente a seleção em edição.
                  // Após salvar, capítulos do dia e do histórico usam o mesmo verde.
                  const lido = anteriores.has(c.id) || hojeRegistrados.has(c.id);
                  return (
                    <button type="button" key={c.id} aria-pressed={selecionado}
                      aria-label={`Capítulo ${c.numero}${lido ? ", lido" : ""}${selecionado ? ", selecionado" : ""}${capitulosComDuvida.has(c.id) ? ", com dúvida" : ""}`}
                      disabled={salvando} onClick={() => alternarCapitulo(c.id)}
                      className={`relative min-h-10 rounded-lg border text-sm font-semibold tabular-nums transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-white ${selecionado ? "border-[#e9891d] bg-[#e9891d] text-black" : lido ? "border-[#5dc6a1]/55 bg-[#244d40] text-[#a1f1d2]" : "border-white/10 bg-[#222] text-white/75 hover:border-white/40"}`}>
                      {c.numero}
                      {capitulosComDuvida.has(c.id) && <span aria-hidden="true" className="absolute right-1 top-1 h-2 w-2 rounded-full border border-white/40 bg-[#a35bdc]" />}
                    </button>
                  );
                })}
              </div>
    );
  }

  function renderLegenda(margem = true) {
    return (
              <div className={`${margem ? "mt-4 " : ""}flex flex-wrap gap-x-4 gap-y-2 text-xs text-white/65`}>
                <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-[#244d40] ring-1 ring-[#5dc6a1]/50" /> Lido</span>
                <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-[#333]" /> Ainda não lido</span>
                <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-[#a35bdc]" /> Dúvida registrada</span>
              </div>
    );
  }


  return (
    <dialog
      ref={dialogo}
      aria-labelledby="estudo-biblia-titulo"
      onCancel={e => { e.preventDefault(); fechar(); }}
      className="m-auto max-h-[92dvh] w-[calc(100%-16px)] max-w-[1000px] overflow-y-auto overscroll-contain rounded-[22px] border border-white/10 bg-[#0b0b0b] p-0 text-white shadow-2xl backdrop:bg-black/80 sm:w-[calc(100%-48px)]"
    >
      <header ref={cabecalho} className="sticky top-0 z-20 border-b border-white/10 bg-[#0b0b0b] px-4 py-3 sm:px-6 lg:static">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 id="estudo-biblia-titulo" className="text-xl font-bold text-[#e9891d] sm:text-2xl">Estudo da Bíblia</h2>
            <p className="mt-0.5 text-xs text-white/65">{dataLegivel} · {numeroCiclo}º ciclo</p>
          </div>
          <button type="button" disabled={salvando} className={BOTAO} onClick={fechar}>Fechar</button>
        </div>
        {mapaVertical && etapa === "capitulos" && !carregando && livros.length > 0 && (
          <div className="mt-2.5 border-t border-white/10 pt-2.5">
            {renderLegenda(false)}
          </div>
        )}
      </header>

      {carregando ? (
        <p role="status" className="p-10 text-center text-sm text-white/65">Carregando a Bíblia...</p>
      ) : livros.length === 0 ? (
        <div className="p-6 text-center">
          <p role="alert" className="mb-4 text-red-300">{erro}</p>
          <button type="button" className={BOTAO} onClick={() => setVersao(v => v + 1)}>Tentar novamente</button>
        </div>
      ) : (
        <>
          {etapa === "capitulos" && (
          <>
          {mapaVertical ? (
            <div className="space-y-4 p-3 sm:p-5">
              <p className="text-center text-xs font-medium text-[#5dc6a1]">
                {totalVisivel} de {capitulos.length} capítulos lidos neste ciclo
              </p>
              {(["antigo", "novo"] as const).map(testamento => (
                <section key={testamento} aria-label={testamento === "antigo" ? "Antigo Testamento" : "Novo Testamento"}
                  className="rounded-2xl border border-white/10 bg-[#0f0f0f] p-2.5 sm:p-4">
                  <h3 className="mb-3 px-1 text-sm font-bold text-[#e9891d]">
                    {testamento === "antigo" ? "Antigo Testamento" : "Novo Testamento"}
                  </h3>
                  <div className="space-y-3">
                    {livros.filter(l => l.testamento === testamento).map(l => {
                      const lista = porLivro.get(l.id) ?? [];
                      const lidos = lista.filter(c => anteriores.has(c.id) || hojeRegistrados.has(c.id)).length;
                      return (
                        <section key={l.id} className={`rounded-xl border bg-[#151515] p-2.5 ${l.id === livroId ? "border-[#5dc6a1]/45" : "border-white/10"}`}>
                          <h4 data-livro-mapa={l.id} tabIndex={-1}
                            className="mb-2.5 flex items-center justify-between gap-2 text-sm font-bold text-white focus:outline-none">
                            <span>{l.nome}</span>
                            <span className="shrink-0 text-[11px] font-medium text-white/60">{lidos}/{lista.length} lidos</span>
                          </h4>
                          {renderCapitulos(lista)}
                        </section>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          ) : (
          <div className="grid gap-3 p-3 sm:p-5 lg:grid-cols-[300px_minmax(0,1fr)]">
            <section className={CARTAO} aria-label="Livros da Bíblia">
              <h3 data-titulo-etapa tabIndex={-1} className="mb-2 text-sm font-semibold text-white focus:outline-none">Livros</h3>
              {(["antigo", "novo"] as const).map(testamento => (
                <div key={testamento} className="mb-3 last:mb-0">
                  <h4 className="mb-2 text-xs font-medium text-white/55">
                    {testamento === "antigo" ? "Antigo Testamento" : "Novo Testamento"}
                  </h4>
                  <div className="grid grid-cols-7 gap-1.5 sm:grid-cols-9 lg:grid-cols-5">
                    {livros.filter(l => l.testamento === testamento).map(l => {
                      const lista = porLivro.get(l.id) ?? [];
                      const ativo = l.id === livroId;
                      const temSelecao = lista.some(c => selecao.has(c.id));
                      const todosLidos = lista.length > 0 && lista.every(c => anteriores.has(c.id) || hojeRegistrados.has(c.id));
                      const algumLido = lista.some(c => anteriores.has(c.id) || hojeRegistrados.has(c.id));
                      return (
                        <button type="button" key={l.id} title={l.nome}
                          aria-label={l.nome} aria-pressed={ativo} disabled={salvando}
                          onClick={() => setLivroId(l.id)}
                          className={`relative min-h-9 rounded-lg border px-1 text-xs font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#5dc6a1] ${ativo ? "border-[#5dc6a1] bg-[#20443a] text-[#a2f5d6]" : todosLidos ? "border-[#5dc6a1]/50 bg-[#19392f] text-[#8be4c6]" : algumLido ? "border-[#5dc6a1]/25 bg-[#16231f] text-white/85" : "border-white/10 bg-[#1e1e1e] text-white/65 hover:bg-white/10"}`}>
                          {l.abreviado}
                          {temSelecao && <span aria-hidden="true" className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-[#e9891d]" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </section>

            <section className={CARTAO} aria-label="Capítulos para leitura">
              <div className="mb-3 flex items-center justify-between gap-2">
                <button type="button" className={BOTAO} disabled={indiceLivro <= 0 || salvando}
                  aria-label="Livro anterior" onClick={() => setLivroId(livros[indiceLivro - 1].id)}>‹</button>
                <div className="text-center">
                  <h3 className="text-lg font-bold text-white">{livro?.nome}</h3>
                  <p className="text-xs text-white/55">{capitulosVisiveis.length} capítulos</p>
                </div>
                <button type="button" className={BOTAO} disabled={indiceLivro >= livros.length - 1 || salvando}
                  aria-label="Próximo livro" onClick={() => setLivroId(livros[indiceLivro + 1].id)}>›</button>
              </div>

              {renderCapitulos(capitulosVisiveis)}
              {renderLegenda()}
              <div className="mt-4 border-t border-white/10 pt-3 text-sm text-white/75">
                <span className="font-semibold text-[#5dc6a1]">{totalVisivel} de {capitulos.length} capítulos</span> lidos neste ciclo.
              </div>
            </section>
          </div>

          )}

          <section className="mx-3 mb-3 rounded-2xl border border-white/10 bg-[#151515] p-3 sm:mx-5 sm:p-4">
            <h3 className="text-sm font-semibold text-white">Capítulos registrados hoje ({registradosHoje.length}){totalOutrosCiclosHoje > 0 ? " · ciclo atual" : ""}</h3>
            {totalOutrosCiclosHoje > 0 && (
              <p className="mt-2 text-xs text-white/60">Este dia também tem {totalOutrosCiclosHoje} capítulo(s) registrado(s) em outro ciclo.</p>
            )}
            {registradosOrdenados.length ? (
              <div className="mt-3 flex max-h-28 flex-wrap gap-2 overflow-y-auto">
                {registradosOrdenados.map(c => (
                  <button type="button" key={c.id} disabled={salvando}
                    onClick={() => alternarCapitulo(c.id)}
                    className="rounded-xl border border-[#5dc6a1]/30 bg-[#5dc6a1]/10 px-3 py-2 text-xs font-medium text-[#a1f1d2] hover:bg-[#5dc6a1]/20">
                    ✓ {nomeCapitulo(c.id)}
                    {capitulosComDuvida.has(c.id) && (
                      <span className="ml-1 text-[#d3a9ff]">• {duvidasSalvas.filter(d => d.capitulo_id === c.id).length} dúvida(s)</span>
                    )}
                  </button>
                ))}
              </div>
            ) : <p className="mt-2 text-xs text-white/55">Toque em um capítulo para registrar sua leitura.</p>}
          </section>
          </>
          )}

          {/* A pergunta aparece sempre após a seleção, antes de qualquer gravação. */}
          {etapa === "pergunta" && (
            <section className="mx-auto w-full max-w-xl p-4 sm:p-8">
              <div className="rounded-2xl border border-[#5dc6a1]/25 bg-[#142820] p-4 text-center">
                <h3 className="text-xl font-bold text-[#5dc6a1]">
                  {nomeCapitulo(capituloSelecionado)}
                </h3>
                {hojeRegistrados.has(capituloSelecionado) && (
                  <p className="mt-1 text-xs text-[#a1f1d2]">Já registrado hoje</p>
                )}
              </div>
              <h3 data-titulo-etapa tabIndex={-1}
                className="mb-4 mt-6 text-center text-lg font-bold text-white focus:outline-none sm:text-2xl">
                Teve dúvida em algum versículo?
              </h3>
              {duvidas.length > 0 && (
                <p className="mb-3 text-center text-sm text-[#d3a9ff]">
                  {duvidas.length === 1 ? "Você já tem 1 dúvida neste capítulo." : `Você já tem ${duvidas.length} dúvidas neste capítulo.`}
                </p>
              )}
              <div className="grid gap-2 sm:grid-cols-2">
                <button type="button" disabled={salvando} onClick={() => void salvar()}
                  className="rounded-xl bg-[#5dc6a1] px-4 py-3.5 text-sm font-bold text-black transition hover:bg-[#85dfbd] disabled:opacity-40">
                  {salvando ? "Salvando..." : "Salvar leitura"}
                </button>
                <button type="button" disabled={salvando} onClick={abrirDuvidas}
                  className="rounded-xl border border-[#a35bdc]/60 bg-[#392449] px-4 py-3.5 text-sm font-semibold text-[#e3c6ff] transition hover:bg-[#482d60] disabled:opacity-40">
                  Registrar dúvida e salvar
                </button>
              </div>
              {hojeRegistrados.has(capituloSelecionado) && (
                <button type="button" disabled={salvando} onClick={() => void salvar("retirar")}
                  className="mt-5 block w-full text-center text-xs text-white/50 underline decoration-white/25 underline-offset-4 transition hover:text-red-300 disabled:opacity-40">
                  Retirar leitura deste capítulo
                </button>
              )}
            </section>
          )}

          {/* Adicionar várias dúvidas sobre o capítulo escolhido. */}
          {etapa === "duvidas" && (
            <section className="mx-auto w-full max-w-2xl p-3 sm:p-5">
              <div className="rounded-2xl border border-[#a35bdc]/35 bg-[#19151e] p-4">
                <h3 data-titulo-etapa tabIndex={-1}
                  className="text-lg font-bold text-[#d3a9ff] focus:outline-none">Registrar dúvida</h3>
                <p className="mt-2 text-sm font-semibold text-white">{nomeCapitulo(capituloSelecionado)}</p>
                {carregandoVersiculos && <p role="status" className="mt-3 text-sm text-white/60">Carregando versículos...</p>}
                {erroVersiculos && (
                  <div className="mt-3">
                    <p role="alert" className="mb-2 text-sm text-red-300">{erroVersiculos}</p>
                    <button type="button" className={BOTAO} onClick={() => setVersaoVersiculos(v => v + 1)}>Tentar novamente</button>
                  </div>
                )}
                {!!versiculos.length && (
                  <>
                    <p className="mb-2 mt-4 text-sm text-white/75">Em qual versículo?</p>
                    <div className="grid max-h-56 grid-cols-6 gap-1.5 overflow-y-auto sm:grid-cols-10">
                      {versiculos.map(v => (
                        <button type="button" key={v.id} aria-pressed={v.id === versiculoId}
                          aria-label={`Versículo ${v.numero}${duvidas.some(d => d.versiculo_id === v.id) ? ", com dúvida registrada" : ""}`}
                          disabled={salvando} onClick={() => selecionarVersiculo(v.id)}
                          className={`min-h-10 rounded-lg border text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#a35bdc] ${v.id === versiculoId ? "border-[#a35bdc] bg-[#a35bdc] text-white" : duvidas.some(d => d.versiculo_id === v.id) ? "border-[#a35bdc]/70 bg-[#45285c] text-[#e4c9ff]" : "border-white/10 bg-white/[0.04] text-white/75 hover:bg-white/10"}`}>
                          {v.numero}
                        </button>
                      ))}
                    </div>
                  </>
                )}
                {versiculoId && (
                  <div className="mt-4">
                    <label className="mb-1 block text-sm text-white/75" htmlFor="texto-duvida">O que você não entendeu? (opcional)</label>
                    <textarea id="texto-duvida" value={texto} disabled={salvando} onChange={e => setTexto(e.target.value)}
                      rows={3} placeholder="Escreva sua dúvida..."
                      className="w-full rounded-xl border border-[#a35bdc]/40 bg-[#101010] p-3 text-sm text-white placeholder:text-white/35 focus:outline focus:outline-[#a35bdc]" />
                    <div className="mt-2 flex flex-wrap justify-end gap-2">
                      <button type="button" className={BOTAO} disabled={salvando} onClick={() => { setVersiculoId(""); setTexto(""); setErro(""); }}>Cancelar dúvida</button>
                      <button type="button" className="rounded-xl border border-[#a35bdc]/60 bg-[#392449] px-4 py-2.5 text-sm font-semibold text-[#e3c6ff] transition hover:bg-[#482d60] disabled:opacity-40"
                        disabled={salvando} onClick={registrarDuvida}>
                        {duvidas.some(d => d.versiculo_id === versiculoId) ? "Atualizar dúvida" : "Adicionar dúvida"}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {duvidas.length > 0 && (
                <div className="mt-3 rounded-2xl border border-[#a35bdc]/30 bg-[#19151e] p-3 sm:p-4">
                  <h3 className="text-sm font-semibold text-[#d3a9ff]">Dúvidas adicionadas ({duvidas.length})</h3>
                  <div className="mt-3 space-y-2">
                    {duvidas.map(d => {
                      const numero = d.numero_versiculo ??
                        (capituloDuvida === d.capitulo_id
                          ? versiculos.find(v => v.id === d.versiculo_id)?.numero : undefined);
                      return (
                        <div key={d.versiculo_id} className="flex items-start justify-between gap-3 rounded-xl bg-black/25 p-3">
                          <div className="min-w-0 text-sm">
                            <div className="font-semibold text-[#d3a9ff]">{nomeCapitulo(d.capitulo_id)}{numero ? `:${numero}` : " • dúvida"}</div>
                            <p className="mt-1 whitespace-pre-wrap break-words text-white/75">{d.texto_duvida || "Sem comentário"}</p>
                          </div>
                          <button type="button" className="shrink-0 rounded-lg px-2 py-1 text-xs text-white/65 transition hover:bg-white/10 hover:text-white" disabled={salvando}
                            aria-label={`Retirar dúvida de ${nomeCapitulo(d.capitulo_id)}${numero ? `:${numero}` : ""}`}
                            onClick={() => {
                              setDuvidas(prev => prev.filter(x => x.versiculo_id !== d.versiculo_id));
                              if (versiculoId === d.versiculo_id) { setVersiculoId(""); setTexto(""); }
                              setAlterado(true);
                            }}>Retirar</button>
                        </div>
                      );
                    })}
                  </div>
                  <p className="mt-3 text-xs text-white/60">Para adicionar outra, selecione outro versículo acima.</p>
                </div>
              )}
            </section>
          )}

          <footer className="sticky bottom-0 border-t border-white/10 bg-[#111]/95 p-3 backdrop-blur sm:px-5">
            {erro && <p role="alert" className="mb-2 text-center text-sm text-red-300">{erro}</p>}
            {mensagemSucesso && <p role="status" className="mb-2 text-center text-sm font-semibold text-[#5dc6a1]">{mensagemSucesso}</p>}
            {etapa === "capitulos" ? (
              <>
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
                <button type="button" className={BOTAO} disabled={salvando} onClick={fechar}>{totalRegistradoHoje ? "Concluir" : "Fechar"}</button>
                <span className="text-center text-sm font-semibold text-[#5dc6a1]">{totalRegistradoHoje} capítulo(s) registrado(s) hoje</span>
                {capituloSelecionado ? (
                  <button type="button" onClick={avancarParaPergunta} disabled={salvando}
                    className="rounded-xl bg-[#5dc6a1] px-6 py-3 text-sm font-bold text-black transition hover:bg-[#85dfbd] disabled:opacity-40">
                    Continuar
                  </button>
                ) : !totalRegistradoHoje && statusConcluido ? (
                  <button type="button" onClick={() => void salvar("desmarcar")} disabled={salvando} className={BOTAO}>
                    {salvando ? "Salvando..." : "Desmarcar conclusão"}
                  </button>
                ) : null}
              </div>
              </>
            ) : etapa === "pergunta" ? (
              <div className="flex justify-center">
                <button type="button" className={BOTAO_VOLTAR} disabled={salvando} onClick={retornarParaCapitulos}>Voltar</button>
              </div>
            ) : (
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
                <button type="button" className={BOTAO_VOLTAR} disabled={salvando} onClick={retornarParaPergunta}>Voltar</button>
                <span className="text-center text-xs text-white/70">
                  {versiculoId ? "A dúvida em edição também será salva." : `${duvidas.length} dúvida(s) neste capítulo`}
                </span>
                <button type="button" onClick={() => void salvar()} disabled={salvando || (!duvidas.length && !versiculoId)}
                  className="rounded-xl bg-[#5dc6a1] px-6 py-3 text-sm font-bold text-black transition hover:bg-[#85dfbd] disabled:cursor-not-allowed disabled:opacity-40">
                  {salvando ? "Salvando..." : "Salvar capítulo"}
                </button>
              </div>
            )}
          </footer>
        </>
      )}
    </dialog>
  );
}
