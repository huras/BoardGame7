import { ativarMapaHud } from "../compartilhado/mapa-hud.js";
import { criarAnimador, suavizar } from "../vitrine-tabuleiro/nucleo/animador.js";
import { gerarSemente, lerSementeDaUrl } from "../vitrine-tabuleiro/nucleo/aleatorio.js";
import { carregarTexturas } from "../vitrine-tabuleiro/render/carregador.js";
import { criarCena } from "../vitrine-tabuleiro/render/cena.js";
import { ativarPonteiro } from "../vitrine-tabuleiro/interacao/ponteiro.js";
import { ativarTeclado } from "../vitrine-tabuleiro/interacao/teclado.js";
import { areasPorAnel } from "./dados/areas.js";
import { PARAMETROS as P } from "./dados/parametros.js";
import {
  alternarSelecao,
  criarEstado,
  limparSelecao,
  pecaPorCasa,
  redistribuir,
} from "./nucleo/estado.js";
import {
  posicaoDaCasa,
  posicaoMundoDaCasa,
  quantidadeDeAneis,
  vizinhaDaCasa,
} from "./nucleo/grade.js";
import {
  casaInicialExterna,
  descricaoCasa,
  destinosNoAnel,
  rolar1d3,
} from "./nucleo/movimento.js";
import { animarEmbaralhamento, animarEntrada } from "./interacao/animacoes.js";
import { criarPeao } from "./render/peao.js";
import { enquadramentoDoTabuleiro, montarTabuleiro3d } from "./render/tabuleiro3d.js";

const elCanvas = document.querySelector("[data-canvas]");
const elCarregando = document.querySelector("[data-carregando]");
const elEmbaralhar = document.querySelector('[data-acao="embaralhar"]');
const elExpandir = document.querySelector('[data-acao="expandir"]');
const elReduzir = document.querySelector('[data-acao="reduzir"]');
const elRolar = document.querySelector('[data-acao="rolar"]');
const elTamanho = document.querySelector("[data-tamanho]");
const elSemente = document.querySelector("[data-semente]");
const elLegenda = document.querySelector("[data-legenda]");
const elAnuncio = document.querySelector("[data-anuncio]");
const elDado = document.querySelector("[data-dado]");
const elStatus = document.querySelector("[data-status]");
const elZoom = document.querySelector("[data-zoom]");

const movimentoReduzido = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function anunciar(texto) {
  elAnuncio.textContent = texto;
}

function limitarTamanho(valor) {
  const numero = Number.isFinite(valor) ? Math.round(valor) : P.tamanhoInicial;
  return Math.min(P.tamanhoMaximo, Math.max(P.tamanhoMinimo, numero));
}

function lerTamanhoDaUrl(parametros) {
  const bruto = Number.parseInt(parametros.get("tamanho") ?? "", 10);
  return limitarTamanho(Number.isFinite(bruto) ? bruto : P.tamanhoInicial);
}

function sincronizarUrl(tamanho, semente) {
  const url = new URL(window.location.href);
  url.searchParams.set("tamanho", String(tamanho));
  url.searchParams.set("semente", String(semente));
  window.history.replaceState(null, "", url);
}

function mostrarSemente(semente) {
  elSemente.textContent = String(semente);
}

/**
 * @param {number} nivel 1 = enquadramento padrão
 */
function mostrarZoom(nivel) {
  if (!elZoom) return;
  elZoom.textContent = `${Math.round(nivel * 100)}%`;
}

function atualizarControles(tamanho, ocupado, aguardandoDestino = false) {
  elTamanho.textContent = `${tamanho}x${tamanho}`;
  elExpandir.textContent =
    tamanho < P.tamanhoMaximo ? `Expandir para ${tamanho + 1}x${tamanho + 1}` : "Tamanho máximo";
  elReduzir.textContent =
    tamanho > P.tamanhoMinimo ? `Reduzir para ${tamanho - 1}x${tamanho - 1}` : "Tamanho mínimo";
  elExpandir.disabled = ocupado || tamanho >= P.tamanhoMaximo;
  elReduzir.disabled = ocupado || tamanho <= P.tamanhoMinimo;
  elEmbaralhar.disabled = ocupado;
  if (elRolar) elRolar.disabled = ocupado || aguardandoDestino;
}

function montarLegenda(areas, estado) {
  const contagens = new Map();
  for (const peca of estado.pecas) {
    contagens.set(peca.anel, (contagens.get(peca.anel) ?? 0) + 1);
  }

  const itens = areas.map((area, anel) => {
    const item = document.createElement("li");
    item.className = "aneis__legenda-item";

    const marca = document.createElement("span");
    marca.className = "aneis__legenda-cor";
    marca.style.setProperty("--cor-area", `#${area.cor.toString(16).padStart(6, "0")}`);

    const nome = document.createElement("span");
    const sufixo = area.provisoria ? " (sem imagens)" : "";
    nome.textContent = `${anel + 1}. ${area.nome}${sufixo}`;

    const total = document.createElement("strong");
    total.textContent = String(contagens.get(anel) ?? 0);

    item.append(marca, nome, total);
    return item;
  });
  elLegenda.replaceChildren(...itens);
}

async function iniciar() {
  const parametros = new URLSearchParams(window.location.search);
  const tamanhoInicial = lerTamanhoDaUrl(parametros);
  const sementeInicial = lerSementeDaUrl(parametros) ?? gerarSemente();
  const hud = ativarMapaHud();

  const palco = criarCena(elCanvas, {
    permitirPan: true,
    azimuteLivre: true,
    panNoPlanoDaTela: true,
    faixaZoom: P.faixaZoom,
    anguloPolarInicial: P.anguloPolarInicial,
    anguloPolarMin: P.anguloPolarMin,
    anguloPolarMax: P.anguloPolarMax,
  });
  const animador = criarAnimador(palco.pedirQuadro);
  let ultimoZoomMostrado = -1;

  function atualizarZoomUi() {
    const nivel = palco.obterNivelZoom();
    const arredondado = Math.round(nivel * 100);
    if (arredondado === ultimoZoomMostrado) return;
    ultimoZoomMostrado = arredondado;
    mostrarZoom(nivel);
  }

  palco.controles.addEventListener("change", atualizarZoomUi);

  /** Texturas já enviadas à GPU, por id de imagem; só baixa o que ainda falta. */
  const texturas = new Map();
  async function garantirTexturas(areas) {
    const faltantes = areas
      .flatMap((area) => area.imagens)
      .filter((imagem) => !texturas.has(imagem.id));
    if (faltantes.length === 0) return;
    const novas = await carregarTexturas(faltantes, palco.renderer);
    for (const [id, resultado] of novas) texturas.set(id, resultado);
  }

  let areas = [];
  let estado = null;
  let tabuleiro = null;
  let peao = null;
  let idPorCasa = new Map();
  let destaqueId = null;
  let focoId = null;
  let ocupado = true;
  /** @type {number | null} */
  let resultadoDado = null;
  /** @type {Set<number>} */
  let casasDestino = new Set();

  /** Lista compartilhada com o ponteiro: é esvaziada e preenchida a cada novo tabuleiro. */
  const malhas = [];

  palco.aoQuadro((dt) => {
    const animando = animador.atualizar();
    const movendo = tabuleiro ? tabuleiro.atualizar(dt) : false;
    // Inércia do OrbitControls: atualiza o % enquanto a câmera ainda desliza
    atualizarZoomUi();
    return animando || movendo;
  });

  function descricaoDaPeca(id) {
    const peca = tabuleiro.pecas.get(id);
    const { linha, coluna } = posicaoDaCasa(estado.casas[id], estado.tamanho);
    const selecionada = estado.selecionado === id ? ", selecionado" : "";
    return `${peca.area.nome}, linha ${linha + 1}, coluna ${coluna + 1}${selecionada}`;
  }

  function idsDasCasasDestino() {
    const ids = new Set();
    for (const casa of casasDestino) {
      const id = idPorCasa.get(casa);
      if (id) ids.add(id);
    }
    return ids;
  }

  function sincronizar() {
    tabuleiro.definirAlvos({
      destaqueId,
      focoId,
      selecionadoId: resultadoDado == null ? estado.selecionado : null,
      idsDestino: idsDasCasasDestino(),
    });
    if (movimentoReduzido()) tabuleiro.aplicarAlvosImediato();
    palco.pedirQuadro();
  }

  function limparMovimento() {
    resultadoDado = null;
    casasDestino = new Set();
    if (elDado) elDado.textContent = "—";
    if (elStatus) elStatus.textContent = "Role o dado para mover o peão.";
  }

  /**
   * @param {number} destino
   */
  async function moverPeaoPara(destino) {
    if (!peao || !estado || ocupado) return;
    ocupado = true;
    atualizarControles(estado.tamanho, true, false);
    const origem = peao.obterPos();
    const alvo = posicaoMundoDaCasa(destino, estado.tamanho);
    limparMovimento();
    sincronizar();

    const zoomInicial = palco.obterNivelZoom();
    const zoomAlvo = P.zoomDuranteMovimento;

    if (movimentoReduzido()) {
      peao.posicionarEm(destino, estado.tamanho);
      palco.focarComZoom({ x: alvo.x, z: alvo.z }, zoomAlvo);
      atualizarZoomUi();
    } else {
      await animador.iniciar({
        duracao: 720,
        easing: suavizar.entradaSaidaCubica,
        aoQuadro: (e) => {
          const arco = Math.sin(e * Math.PI) * 0.35;
          const x = origem.x + (alvo.x - origem.x) * e;
          const z = origem.z + (alvo.z - origem.z) * e;
          peao.definirPosicao({ x, y: arco, z });
          // Sobe rápido até 600% e mantém enquanto acompanha o peão
          const tZoom = Math.min(1, e / 0.4);
          const zoom = zoomInicial + (zoomAlvo - zoomInicial) * tZoom;
          palco.focarComZoom({ x, z }, zoom);
          atualizarZoomUi();
        },
      });
      peao.posicionarEm(destino, estado.tamanho);
      palco.focarComZoom({ x: alvo.x, z: alvo.z }, zoomAlvo);
      atualizarZoomUi();
    }

    anunciar(`Peão em ${descricaoCasa(destino, estado.tamanho)}.`);
    if (elStatus) {
      elStatus.textContent = `Peão em ${descricaoCasa(destino, estado.tamanho)}. Role de novo.`;
    }
    palco.pedirQuadro();
    ocupado = false;
    atualizarControles(estado.tamanho, false, false);
  }

  function definirEstado(novo) {
    estado = novo;
    idPorCasa = pecaPorCasa(estado);
    sincronizar();
  }

  /** Remove o tabuleiro atual (se houver) e monta o de `tamanho` casas, já com a entrada animada. */
  async function construir(tamanho, semente) {
    ocupado = true;
    atualizarControles(tamanho, true, false);
    destaqueId = null;
    focoId = null;
    limparMovimento();

    tabuleiro?.destruir();
    tabuleiro = null;
    peao?.destruir();
    peao = null;
    malhas.length = 0;

    areas = areasPorAnel(quantidadeDeAneis(tamanho));
    await garantirTexturas(areas);

    estado = criarEstado(tamanho, semente, areas);
    idPorCasa = pecaPorCasa(estado);
    tabuleiro = montarTabuleiro3d(palco.cena, estado, areas, texturas);
    malhas.push(...tabuleiro.malhas);

    peao = criarPeao(palco.cena);
    peao.posicionarEm(casaInicialExterna(tamanho), tamanho);

    palco.definirEnquadramento(enquadramentoDoTabuleiro(tamanho));
    montarLegenda(areas, estado);
    mostrarSemente(estado.semente);
    sincronizarUrl(tamanho, estado.semente);
    sincronizar();
    atualizarZoomUi();

    if (!movimentoReduzido()) await animarEntrada(tabuleiro, animador);
    palco.pedirQuadro();
    atualizarZoomUi();

    anunciar(
      `Tabuleiro ${tamanho} por ${tamanho}. Peão no anel externo — role 1d3 para andar.`,
    );
    if (elStatus) elStatus.textContent = "Peão no anel externo. Role 1d3 para andar.";
    ocupado = false;
    atualizarControles(tamanho, false, false);
  }

  await construir(tamanhoInicial, sementeInicial);
  elCarregando.remove();
  elCanvas.setAttribute("aria-busy", "false");

  ativarPonteiro({
    canvas: elCanvas,
    camera: palco.camera,
    malhas,
    aoDestacar: (id) => {
      destaqueId = id;
      if (tabuleiro) sincronizar();
    },
    aoClicar: (id) => {
      if (ocupado) return;
      focoId = null;

      if (resultadoDado != null) {
        if (!id) return;
        const casa = estado.casas[id];
        if (!casasDestino.has(casa)) {
          anunciar("Escolha uma das casas destacadas em dourado.");
          return;
        }
        moverPeaoPara(casa);
        return;
      }

      definirEstado(id ? alternarSelecao(estado, id) : limparSelecao(estado));
      if (id) anunciar(descricaoDaPeca(id));
    },
  });

  ativarTeclado(elCanvas, {
    aoFocar: (ativo = true) => {
      if (ocupado) return;
      focoId = ativo ? (focoId ?? idPorCasa.get(0)) : null;
      sincronizar();
      if (focoId) anunciar(descricaoDaPeca(focoId));
    },
    aoMover: (deltaLinha, deltaColuna) => {
      if (ocupado) return;
      const atual = focoId ? estado.casas[focoId] : 0;
      const destino = focoId
        ? vizinhaDaCasa(atual, deltaLinha, deltaColuna, estado.tamanho)
        : 0;
      focoId = idPorCasa.get(destino);
      sincronizar();
      anunciar(descricaoDaPeca(focoId));
    },
    aoAtivar: () => {
      if (ocupado || !focoId) return;
      if (resultadoDado != null) {
        const casa = estado.casas[focoId];
        if (casasDestino.has(casa)) moverPeaoPara(casa);
        return;
      }
      definirEstado(alternarSelecao(estado, focoId));
      anunciar(descricaoDaPeca(focoId));
    },
    aoLimpar: () => {
      if (hud.menuAberto() || ocupado) return;
      if (resultadoDado != null) {
        limparMovimento();
        sincronizar();
        atualizarControles(estado.tamanho, false, false);
        anunciar("Movimento cancelado.");
        return;
      }
      definirEstado(limparSelecao(estado));
    },
  });

  /**
   * Centraliza o peão na tela com zoom que ainda mostra os destinos do anel.
   * @param {number[]} destinos
   */
  async function focarPeaoComDestinos(destinos) {
    if (!peao) return;
    const centro = peao.obterPos();
    let raio = 1.1;
    for (const casa of destinos) {
      const p = posicaoMundoDaCasa(casa, estado.tamanho);
      raio = Math.max(raio, Math.hypot(p.x - centro.x, p.z - centro.z) + 0.85);
    }

    const alvoInicial = palco.controles.target.clone();
    const camInicial = palco.camera.position.clone();
    const distInicial = palco.controles.getDistance();

    // Calcula o foco final sem animar ainda
    palco.focarNoPlano({ x: centro.x, z: centro.z }, raio);
    const alvoFinal = palco.controles.target.clone();
    const camFinal = palco.camera.position.clone();

    // Volta ao estado atual para interpolar
    palco.controles.target.copy(alvoInicial);
    palco.camera.position.copy(camInicial);
    if (distInicial > 0) {
      const offset = palco.camera.position.clone().sub(palco.controles.target);
      offset.setLength(distInicial);
      palco.camera.position.copy(palco.controles.target).add(offset);
    }
    palco.controles.update();

    if (movimentoReduzido()) {
      palco.focarNoPlano({ x: centro.x, z: centro.z }, raio);
      atualizarZoomUi();
      return;
    }

    await animador.iniciar({
      duracao: 650,
      easing: suavizar.entradaSaidaCubica,
      aoQuadro: (e) => {
        palco.controles.target.lerpVectors(alvoInicial, alvoFinal, e);
        palco.camera.position.lerpVectors(camInicial, camFinal, e);
        palco.controles.update();
        atualizarZoomUi();
        palco.pedirQuadro();
      },
    });
    palco.focarNoPlano({ x: centro.x, z: centro.z }, raio);
    atualizarZoomUi();
  }

  elRolar?.addEventListener("click", async () => {
    if (ocupado || !peao || resultadoDado != null) return;
    ocupado = true;
    atualizarControles(estado.tamanho, true, false);

    resultadoDado = rolar1d3();
    const origem = peao.obterCasa();
    const { destinos, horario, antiHorario } = destinosNoAnel(
      origem,
      resultadoDado,
      estado.tamanho,
    );
    casasDestino = new Set(destinos);

    if (elDado) elDado.textContent = String(resultadoDado);
    if (casasDestino.size === 0) {
      if (elStatus) {
        elStatus.textContent = `Tirou ${resultadoDado}, mas não há casas no anel.`;
      }
      anunciar(`1d3 = ${resultadoDado}. Sem destinos.`);
      limparMovimento();
      sincronizar();
      ocupado = false;
      atualizarControles(estado.tamanho, false, false);
      return;
    }

    const mesmoDestino = horario === antiHorario;
    if (elStatus) {
      elStatus.textContent = mesmoDestino
        ? `1d3 = ${resultadoDado}. Só um destino no anel — clique na casa dourada.`
        : `1d3 = ${resultadoDado}. Escolha horário ou anti-horário (casas douradas).`;
    }
    anunciar(
      mesmoDestino
        ? `1d3 = ${resultadoDado}. Escolha o destino.`
        : `1d3 = ${resultadoDado}. Horário ou anti-horário.`,
    );
    definirEstado(limparSelecao(estado));
    sincronizar();
    await focarPeaoComDestinos(destinos);
    ocupado = false;
    atualizarControles(estado.tamanho, false, true);
  });

  async function trocarTamanho(novoTamanho) {
    if (ocupado) return;
    await construir(limitarTamanho(novoTamanho), gerarSemente());
  }

  elExpandir.addEventListener("click", () => trocarTamanho(estado.tamanho + 1));
  elReduzir.addEventListener("click", () => trocarTamanho(estado.tamanho - 1));

  elEmbaralhar.addEventListener("click", async () => {
    if (ocupado) return;
    ocupado = true;
    atualizarControles(estado.tamanho, true, false);
    destaqueId = null;
    focoId = null;
    limparMovimento();

    const proximo = redistribuir(limparSelecao(estado), gerarSemente());
    definirEstado(proximo);
    if (movimentoReduzido()) {
      tabuleiro.posicionar(proximo);
    } else {
      await animarEmbaralhamento(tabuleiro, animador, proximo);
    }
    mostrarSemente(estado.semente);
    sincronizarUrl(estado.tamanho, estado.semente);
    anunciar("Casas embaralhadas dentro de cada anel.");

    palco.pedirQuadro();
    ocupado = false;
    atualizarControles(estado.tamanho, false, false);
  });
}

iniciar().catch((erro) => {
  console.error("Falha ao iniciar o tabuleiro em anéis", erro);
  elCarregando.hidden = false;
  elCarregando.textContent =
    "Não foi possível iniciar o tabuleiro 3D (WebGL indisponível?).";
});
