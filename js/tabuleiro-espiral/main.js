import * as THREE from "three";
import { ativarMapaHud } from "../compartilhado/mapa-hud.js";
import { criarAnimador, suavizar } from "../vitrine-tabuleiro/nucleo/animador.js";
import { gerarSemente, lerSementeDaUrl } from "../vitrine-tabuleiro/nucleo/aleatorio.js";
import { carregarTexturas } from "../vitrine-tabuleiro/render/carregador.js";
import { criarCena } from "../vitrine-tabuleiro/render/cena.js";
import { ativarPonteiro } from "../vitrine-tabuleiro/interacao/ponteiro.js";
import { ativarTeclado } from "../vitrine-tabuleiro/interacao/teclado.js";
import { carregarAreas } from "./dados/areas.js";
import { PARAMETROS as P } from "./dados/parametros.js";
import { criarImagens, imagemDaPonta } from "./nucleo/estado.js";
import {
  construirMapa,
  limitarQuantidade,
  vizinhaNoCaminho,
} from "./nucleo/espiral.js";
import {
  caminhoMaisCurto,
  descricaoCasa,
  destinosNoCaminho,
  rolar1d3,
} from "./nucleo/movimento.js";
import { criarPeao } from "./render/peao.js";
import { enquadramentoDoTabuleiro, montarTabuleiro3d } from "./render/tabuleiro3d.js";

const TECLAS_PAN = new Set(["KeyW", "KeyA", "KeyS", "KeyD"]);

const elCanvas = document.querySelector("[data-canvas]");
const elCarregando = document.querySelector("[data-carregando]");
const elRolar = document.querySelector('[data-acao="rolar"]');
const elMais = document.querySelector('[data-acao="aumentar"]');
const elMenos = document.querySelector('[data-acao="diminuir"]');
const elContador = document.querySelector("[data-contador]");
const elSemente = document.querySelector("[data-semente]");
const elAnuncio = document.querySelector("[data-anuncio]");
const elDado = document.querySelector("[data-dado]");
const elStatus = document.querySelector("[data-status]");
const elZoom = document.querySelector("[data-zoom]");
const elInfo = document.querySelector("[data-info]");

const movimentoReduzido = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function anunciar(texto) {
  elAnuncio.textContent = texto;
}

function sincronizarUrl(casas, semente) {
  const url = new URL(window.location.href);
  url.searchParams.set("casas", String(casas));
  url.searchParams.set("semente", String(semente));
  window.history.replaceState(null, "", url);
}

function lerCasasDaUrl(parametros) {
  const bruto = Number.parseInt(parametros.get("casas") ?? "", 10);
  return limitarQuantidade(Number.isFinite(bruto) ? bruto : P.casasInicial);
}

function mostrarZoom(nivel) {
  if (!elZoom) return;
  elZoom.textContent = `${Math.round(nivel * 100)}%`;
}

function mostrarContador(n) {
  if (elContador) elContador.textContent = `${n} casa${n === 1 ? "" : "s"}`;
}

function atualizarControles(ocupado, aguardandoDestino, quantidade) {
  if (elRolar) elRolar.disabled = ocupado || aguardandoDestino;
  if (elMais) elMais.disabled = ocupado || aguardandoDestino || quantidade >= P.casasMaximo;
  if (elMenos) elMenos.disabled = ocupado || aguardandoDestino || quantidade <= P.casasMinimo;
}

async function iniciar() {
  const parametros = new URLSearchParams(window.location.search);
  let quantidade = lerCasasDaUrl(parametros);
  let semente = lerSementeDaUrl(parametros) ?? gerarSemente();
  const areas = carregarAreas();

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

  const texturas = new Map();
  async function garantirTexturas() {
    const faltantes = areas
      .flatMap((area) => area.imagens)
      .filter((imagem) => !texturas.has(imagem.id));
    if (faltantes.length === 0) return;
    const novas = await carregarTexturas(faltantes, palco.renderer);
    for (const [id, resultado] of novas) texturas.set(id, resultado);
  }

  let mapa = construirMapa(quantidade);
  let imagens = [];
  let tabuleiro = null;
  let peao = null;
  let destaqueId = null;
  let focoId = null;
  let ocupado = true;
  /** @type {number | null} */
  let resultadoDado = null;
  /** @type {Set<number>} */
  let casasDestino = new Set();
  let selecionado = null;

  const malhas = [];
  const teclasPan = new Set();
  const eixoFrente = new THREE.Vector3();
  const eixoDireita = new THREE.Vector3();
  const eixoCima = new THREE.Vector3(0, 1, 0);
  const hud = ativarMapaHud({
    aoMudarMenu: (aberto) => {
      if (aberto) teclasPan.clear();
    },
  });

  palco.aoQuadro((dt) => {
    const animando = animador.atualizar();
    const movendo = tabuleiro ? tabuleiro.atualizar(dt) : false;
    let paneando = false;

    if (teclasPan.size && !ocupado && !hud.menuAberto()) {
      let mx = 0;
      let mz = 0;
      if (teclasPan.has("KeyA")) mx -= 1;
      if (teclasPan.has("KeyD")) mx += 1;
      if (teclasPan.has("KeyW")) mz += 1;
      if (teclasPan.has("KeyS")) mz -= 1;
      if (mx || mz) {
        eixoDireita.setFromMatrixColumn(palco.camera.matrixWorld, 0);
        eixoDireita.y = 0;
        if (eixoDireita.lengthSq() < 1e-6) eixoDireita.set(1, 0, 0);
        else eixoDireita.normalize();
        eixoFrente.setFromMatrixColumn(palco.camera.matrixWorld, 1);
        eixoFrente.y = 0;
        if (eixoFrente.lengthSq() < 1e-6) {
          eixoFrente.crossVectors(eixoCima, eixoDireita).normalize();
        } else {
          eixoFrente.normalize();
        }
        const vel = palco.controles.getDistance() * P.velocidadePanWasd * dt;
        const len = Math.hypot(mx, mz) || 1;
        palco.panar(
          ((eixoDireita.x * mx + eixoFrente.x * mz) / len) * vel,
          ((eixoDireita.z * mx + eixoFrente.z * mz) / len) * vel,
        );
        paneando = true;
      }
    }

    atualizarZoomUi();
    return animando || movendo || paneando || teclasPan.size > 0;
  });

  function sincronizar() {
    tabuleiro.definirAlvos({
      destaqueId,
      focoId,
      selecionadoId: resultadoDado == null ? selecionado : null,
      idsDestino: casasDestino,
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

  function aplicarEnquadramento() {
    palco.definirEnquadramento(enquadramentoDoTabuleiro(mapa.extensao));
  }

  /**
   * @param {number} destino
   */
  async function moverPeaoPara(destino) {
    if (!peao || ocupado) return;
    ocupado = true;
    atualizarControles(true, false, mapa.quantidade);

    const origem = peao.obterCasa();
    const caminho = caminhoMaisCurto(origem, destino);
    limparMovimento();
    sincronizar();

    const zoomAlvo = P.zoomDuranteMovimento;
    const zoomInicial = palco.obterNivelZoom();

    if (caminho.length < 2 || movimentoReduzido()) {
      peao.posicionarEm(destino, mapa);
      const alvo = mapa.casas[destino].mundo;
      palco.focarComZoom({ x: alvo.x, z: alvo.z }, zoomAlvo);
      atualizarZoomUi();
    } else {
      for (let i = 1; i < caminho.length; i += 1) {
        const de = mapa.casas[caminho[i - 1]].mundo;
        const para = mapa.casas[caminho[i]].mundo;
        await animador.iniciar({
          duracao: P.movimentoMsPorCasa,
          easing: suavizar.entradaSaidaCubica,
          aoQuadro: (e) => {
            const arco = Math.sin(e * Math.PI) * 0.22;
            const x = de.x + (para.x - de.x) * e;
            const z = de.z + (para.z - de.z) * e;
            peao.definirPosicao({ x, y: arco, z });
            const progressoGlobal = (i - 1 + e) / (caminho.length - 1);
            const tZoom = Math.min(1, progressoGlobal / 0.35);
            const zoom = zoomInicial + (zoomAlvo - zoomInicial) * tZoom;
            palco.focarComZoom({ x, z }, zoom);
            atualizarZoomUi();
          },
        });
      }
      peao.posicionarEm(destino, mapa);
      const alvo = mapa.casas[destino].mundo;
      palco.focarComZoom({ x: alvo.x, z: alvo.z }, zoomAlvo);
      atualizarZoomUi();
    }

    anunciar(`Peão em ${descricaoCasa(mapa, destino)}.`);
    if (elStatus) {
      elStatus.textContent = `Peão em ${descricaoCasa(mapa, destino)}. Role de novo.`;
    }
    if (elInfo) elInfo.textContent = descricaoCasa(mapa, destino);
    palco.pedirQuadro();
    ocupado = false;
    atualizarControles(false, false, mapa.quantidade);
  }

  async function construir(n, novaSemente) {
    ocupado = true;
    atualizarControles(true, false, n);
    destaqueId = null;
    focoId = null;
    selecionado = null;
    limparMovimento();

    tabuleiro?.destruir();
    tabuleiro = null;
    peao?.destruir();
    peao = null;
    malhas.length = 0;

    quantidade = limitarQuantidade(n);
    semente = novaSemente;
    mapa = construirMapa(quantidade);
    await garantirTexturas();
    imagens = criarImagens(mapa, areas, semente);

    tabuleiro = montarTabuleiro3d(palco.cena, mapa, areas, texturas, imagens);
    malhas.push(...tabuleiro.malhas);

    peao = criarPeao(palco.cena);
    peao.posicionarEm(mapa.idInicial, mapa);

    aplicarEnquadramento();
    mostrarContador(mapa.quantidade);
    if (elSemente) elSemente.textContent = String(semente);
    sincronizarUrl(mapa.quantidade, semente);
    sincronizar();
    atualizarZoomUi();

    anunciar(`Espiral com ${mapa.quantidade} casas. Peão no centro.`);
    if (elStatus) elStatus.textContent = "Peão no centro. Role 1d3 ou use +/−.";
    if (elInfo) {
      elInfo.textContent = `Espiral Ulam · ${mapa.quantidade} casas · +/− uma casa · 1d3 no caminho`;
    }
    palco.pedirQuadro();
    ocupado = false;
    atualizarControles(false, false, mapa.quantidade);
  }

  await construir(quantidade, semente);
  elCarregando.remove();
  elCanvas.setAttribute("aria-busy", "false");

  function alvoTecladoEhCampo(alvo) {
    return (
      alvo instanceof HTMLInputElement ||
      alvo instanceof HTMLTextAreaElement ||
      alvo instanceof HTMLSelectElement ||
      (alvo instanceof HTMLElement && alvo.isContentEditable)
    );
  }

  window.addEventListener("keydown", (ev) => {
    if (
      !TECLAS_PAN.has(ev.code) ||
      alvoTecladoEhCampo(ev.target) ||
      hud.menuAberto()
    ) {
      return;
    }
    ev.preventDefault();
    if (!teclasPan.has(ev.code)) {
      teclasPan.add(ev.code);
      palco.pedirQuadro();
    }
  });
  window.addEventListener("keyup", (ev) => {
    if (TECLAS_PAN.has(ev.code)) teclasPan.delete(ev.code);
  });
  window.addEventListener("blur", () => teclasPan.clear());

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
        if (!casasDestino.has(id)) {
          anunciar("Escolha uma das casas destacadas em dourado.");
          return;
        }
        moverPeaoPara(id);
        return;
      }
      selecionado = id && selecionado === id ? null : id;
      sincronizar();
      if (id) anunciar(descricaoCasa(mapa, id));
    },
  });

  ativarTeclado(elCanvas, {
    aoFocar: (ativo = true) => {
      if (ocupado) return;
      focoId = ativo ? (focoId ?? mapa.idInicial) : null;
      sincronizar();
      if (focoId != null) anunciar(descricaoCasa(mapa, focoId));
    },
    aoMover: (_deltaLinha, deltaColuna) => {
      if (ocupado) return;
      const atual = focoId ?? mapa.idInicial;
      // Setas: esquerda/direita andam no caminho da espiral
      const delta = deltaColuna !== 0 ? deltaColuna : _deltaLinha;
      focoId = vizinhaNoCaminho(mapa, atual, delta);
      sincronizar();
      anunciar(descricaoCasa(mapa, focoId));
    },
    aoAtivar: () => {
      if (ocupado || focoId == null) return;
      if (resultadoDado != null) {
        if (casasDestino.has(focoId)) moverPeaoPara(focoId);
        return;
      }
      selecionado = selecionado === focoId ? null : focoId;
      sincronizar();
      anunciar(descricaoCasa(mapa, focoId));
    },
    aoLimpar: () => {
      if (hud.menuAberto() || ocupado) return;
      if (resultadoDado != null) {
        limparMovimento();
        sincronizar();
        atualizarControles(false, false, mapa.quantidade);
        anunciar("Movimento cancelado.");
        return;
      }
      selecionado = null;
      sincronizar();
    },
  });

  /**
   * @param {number[]} destinos
   */
  async function focarPeaoComDestinos(destinos) {
    if (!peao) return;
    const centro = peao.obterPos();
    let raio = 1.1;
    for (const id of destinos) {
      const p = mapa.casas[id].mundo;
      raio = Math.max(raio, Math.hypot(p.x - centro.x, p.z - centro.z) + 0.85);
    }

    const alvoInicial = palco.controles.target.clone();
    const camInicial = palco.camera.position.clone();
    const distInicial = palco.controles.getDistance();

    palco.focarNoPlano({ x: centro.x, z: centro.z }, raio);
    const alvoFinal = palco.controles.target.clone();
    const camFinal = palco.camera.position.clone();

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
    atualizarControles(true, false, mapa.quantidade);

    resultadoDado = rolar1d3();
    const origem = peao.obterCasa();
    const { destinos } = destinosNoCaminho(origem, resultadoDado, mapa.quantidade);
    casasDestino = new Set(destinos);

    if (elDado) elDado.textContent = String(resultadoDado);
    if (casasDestino.size === 0) {
      if (elStatus) {
        elStatus.textContent = `Tirou ${resultadoDado}, mas não há destino no caminho.`;
      }
      anunciar(`1d3 = ${resultadoDado}. Sem destinos.`);
      limparMovimento();
      sincronizar();
      ocupado = false;
      atualizarControles(false, false, mapa.quantidade);
      return;
    }

    if (elStatus) {
      elStatus.textContent = `1d3 = ${resultadoDado}. Escolha frente ou trás na espiral.`;
    }
    anunciar(`1d3 = ${resultadoDado}. Escolha o destino.`);
    selecionado = null;
    sincronizar();
    await focarPeaoComDestinos(destinos);
    ocupado = false;
    atualizarControles(false, true, mapa.quantidade);
  });

  elMais?.addEventListener("click", async () => {
    if (ocupado || resultadoDado != null || mapa.quantidade >= P.casasMaximo) return;
    ocupado = true;
    atualizarControles(true, false, mapa.quantidade);

    const novoMapa = construirMapa(mapa.quantidade + 1);
    const ponta = novoMapa.casas[novoMapa.idPonta];
    const imagem = imagemDaPonta(areas, ponta.anel, semente, ponta.id);
    imagens[ponta.id] = imagem;
    mapa = novoMapa;
    quantidade = mapa.quantidade;

    const peca = tabuleiro.acrescentarPonta(ponta, imagem);
    aplicarEnquadramento();
    mostrarContador(mapa.quantidade);
    sincronizarUrl(mapa.quantidade, semente);

    if (movimentoReduzido()) {
      peca.pos.y = 0;
      peca.pos.giro = 0;
    } else {
      await animador.iniciar({
        duracao: P.entradaDuracaoMs,
        easing: suavizar.saidaComVolta,
        aoQuadro: (e, t) => {
          peca.pos.y = P.entradaAlturaInicial * (1 - e);
          peca.pos.giro = 0.28 * (1 - t) ** 2;
        },
      });
      peca.pos.y = 0;
      peca.pos.giro = 0;
    }

    anunciar(`Espiral com ${mapa.quantidade} casas.`);
    if (elInfo) {
      elInfo.textContent = `Espiral Ulam · ${mapa.quantidade} casas · +/− uma casa · 1d3 no caminho`;
    }
    sincronizar();
    ocupado = false;
    atualizarControles(false, false, mapa.quantidade);
  });

  elMenos?.addEventListener("click", async () => {
    if (ocupado || resultadoDado != null || mapa.quantidade <= P.casasMinimo) return;
    ocupado = true;
    atualizarControles(true, false, mapa.quantidade);

    const idRemovido = mapa.idPonta;
    const peaoNaPonta = peao?.obterCasa() === idRemovido;
    const peca = tabuleiro.removerPonta(idRemovido);
    if (!peca) {
      ocupado = false;
      atualizarControles(false, false, mapa.quantidade);
      return;
    }

    if (peaoNaPonta) {
      peao.posicionarEm(idRemovido - 1, mapa);
    }

    if (movimentoReduzido()) {
      tabuleiro.descartarPeca(peca);
    } else {
      const y0 = peca.pos.y;
      await animador.iniciar({
        duracao: P.saidaDuracaoMs,
        easing: suavizar.entradaSaidaCubica,
        aoQuadro: (e) => {
          peca.pos.y = y0 + e * 2.2;
          peca.pos.giro = e * 0.4;
          peca.dinamica.escurecer = 1 - e * 0.7;
          peca.dinamica.cinza = e;
        },
      });
      tabuleiro.descartarPeca(peca);
    }

    mapa = construirMapa(mapa.quantidade - 1);
    quantidade = mapa.quantidade;
    imagens.length = mapa.quantidade;
    if (focoId != null && focoId >= mapa.quantidade) focoId = mapa.idPonta;
    if (selecionado != null && selecionado >= mapa.quantidade) selecionado = null;
    if (destaqueId != null && destaqueId >= mapa.quantidade) destaqueId = null;

    aplicarEnquadramento();
    mostrarContador(mapa.quantidade);
    sincronizarUrl(mapa.quantidade, semente);
    anunciar(`Espiral com ${mapa.quantidade} casas.`);
    if (elInfo) {
      elInfo.textContent = `Espiral Ulam · ${mapa.quantidade} casas · +/− uma casa · 1d3 no caminho`;
    }
    sincronizar();
    ocupado = false;
    atualizarControles(false, false, mapa.quantidade);
  });
}

iniciar().catch((erro) => {
  console.error("Falha ao iniciar o tabuleiro espiral", erro);
  elCarregando.hidden = false;
  elCarregando.textContent =
    "Não foi possível iniciar o tabuleiro 3D (WebGL indisponível?).";
});
