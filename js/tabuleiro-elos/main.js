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

const TECLAS_PAN = new Set(["KeyW", "KeyA", "KeyS", "KeyD"]);
import {
  alternarSelecao,
  criarEstado,
  limparSelecao,
  redistribuir,
} from "./nucleo/estado.js";
import { construirMapa, vizinhaNoMapa } from "./nucleo/mapa.js";
import {
  caminhoMaisCurto,
  descricaoCasa,
  destinosADistancia,
  rolar1d3,
} from "./nucleo/movimento.js";
import { animarEntrada } from "./interacao/animacoes.js";
import { criarPeao } from "./render/peao.js";
import { enquadramentoDoTabuleiro, montarTabuleiro3d } from "./render/tabuleiro3d.js";

const elCanvas = document.querySelector("[data-canvas]");
const elCarregando = document.querySelector("[data-carregando]");
const elEmbaralhar = document.querySelector('[data-acao="embaralhar"]');
const elRolar = document.querySelector('[data-acao="rolar"]');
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

function sincronizarUrl(semente) {
  const url = new URL(window.location.href);
  url.searchParams.set("semente", String(semente));
  window.history.replaceState(null, "", url);
}

function mostrarSemente(semente) {
  elSemente.textContent = String(semente);
}

function mostrarZoom(nivel) {
  if (!elZoom) return;
  elZoom.textContent = `${Math.round(nivel * 100)}%`;
}

function atualizarControles(ocupado, aguardandoDestino = false) {
  elEmbaralhar.disabled = ocupado;
  if (elRolar) elRolar.disabled = ocupado || aguardandoDestino;
}

function montarLegenda(areas) {
  const itens = [
    ...areas.aneis.map((area, anel) => {
      const item = document.createElement("li");
      item.className = "aneis__legenda-item";
      const marca = document.createElement("span");
      marca.className = "aneis__legenda-cor";
      marca.style.setProperty("--cor-area", `#${area.cor.toString(16).padStart(6, "0")}`);
      const nome = document.createElement("span");
      const sufixo = area.provisoria ? " (sem imagens)" : "";
      nome.textContent = `${anel + 1}. ${area.nome}${sufixo}`;
      item.append(marca, nome);
      return item;
    }),
    (() => {
      const item = document.createElement("li");
      item.className = "aneis__legenda-item";
      const marca = document.createElement("span");
      marca.className = "aneis__legenda-cor";
      marca.style.setProperty(
        "--cor-area",
        `#${areas.caminho.cor.toString(16).padStart(6, "0")}`,
      );
      const nome = document.createElement("span");
      nome.textContent = `Pontes · ${areas.caminho.nome}`;
      item.append(marca, nome);
      return item;
    })(),
  ];
  elLegenda.replaceChildren(...itens);
}

async function iniciar() {
  const parametros = new URLSearchParams(window.location.search);
  const sementeInicial = lerSementeDaUrl(parametros) ?? gerarSemente();
  const mapa = construirMapa();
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
    const faltantes = areas.aneis
      .flatMap((area) => area.imagens)
      .filter((imagem) => !texturas.has(imagem.id));
    if (faltantes.length === 0) return;
    const novas = await carregarTexturas(faltantes, palco.renderer);
    for (const [id, resultado] of novas) texturas.set(id, resultado);
  }

  let estado = null;
  let tabuleiro = null;
  let peao = null;
  let destaqueId = null;
  let focoId = null;
  let ocupado = true;
  /** @type {number | null} */
  let resultadoDado = null;
  /** @type {Set<number>} */
  let casasDestino = new Set();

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

    // WASD: pan contínuo no plano, relativo à orientação da câmera (top-down incluso)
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
      selecionadoId: resultadoDado == null ? estado.selecionado : null,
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

  /**
   * Anima o peão ao longo do caminho no grafo, com zoom 600%.
   * @param {number} destino
   */
  async function moverPeaoPara(destino) {
    if (!peao || !estado || ocupado) return;
    ocupado = true;
    atualizarControles(true, false);

    const origem = peao.obterCasa();
    const caminho = caminhoMaisCurto(mapa, origem, destino);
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
      // Trechos casa a casa — o peão segue o anel/ponte, não corta o buraco
      for (let i = 1; i < caminho.length; i += 1) {
        const de = mapa.casas[caminho[i - 1]].mundo;
        const para = mapa.casas[caminho[i]].mundo;
        const origemPos = { x: de.x, z: de.z };
        await animador.iniciar({
          duracao: P.movimentoMsPorCasa,
          easing: suavizar.entradaSaidaCubica,
          aoQuadro: (e) => {
            const arco = Math.sin(e * Math.PI) * 0.22;
            const x = origemPos.x + (para.x - origemPos.x) * e;
            const z = origemPos.z + (para.z - origemPos.z) * e;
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
    palco.pedirQuadro();
    ocupado = false;
    atualizarControles(false, false);
  }

  async function construir(semente) {
    ocupado = true;
    atualizarControles(true, false);
    destaqueId = null;
    focoId = null;
    limparMovimento();

    tabuleiro?.destruir();
    tabuleiro = null;
    peao?.destruir();
    peao = null;
    malhas.length = 0;

    await garantirTexturas();

    estado = criarEstado(mapa, areas, semente);
    tabuleiro = montarTabuleiro3d(palco.cena, mapa, estado, areas, texturas);
    malhas.push(...tabuleiro.malhas);

    peao = criarPeao(palco.cena);
    peao.posicionarEm(mapa.idInicial, mapa);

    palco.definirEnquadramento(enquadramentoDoTabuleiro(mapa.extensao));
    montarLegenda(areas);
    mostrarSemente(estado.semente);
    sincronizarUrl(estado.semente);
    sincronizar();
    atualizarZoomUi();

    if (!movimentoReduzido()) await animarEntrada(tabuleiro, animador);
    palco.pedirQuadro();
    atualizarZoomUi();

    anunciar(
      "Nove anéis ocos ligados por caminhos. Peão no anel central — role 1d3.",
    );
    if (elStatus) {
      elStatus.textContent = "Peão no anel central. Role 1d3 para andar pelo grafo.";
    }
    ocupado = false;
    atualizarControles(false, false);
  }

  await construir(sementeInicial);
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

      estado = id ? alternarSelecao(estado, id) : limparSelecao(estado);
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
    aoMover: (deltaLinha, deltaColuna) => {
      if (ocupado) return;
      const atual = focoId ?? mapa.idInicial;
      // Teclado: setas usam linha/coluna → z/x no nosso mapa
      focoId = vizinhaNoMapa(mapa, atual, deltaColuna, deltaLinha);
      sincronizar();
      anunciar(descricaoCasa(mapa, focoId));
    },
    aoAtivar: () => {
      if (ocupado || focoId == null) return;
      if (resultadoDado != null) {
        if (casasDestino.has(focoId)) moverPeaoPara(focoId);
        return;
      }
      estado = alternarSelecao(estado, focoId);
      sincronizar();
      anunciar(descricaoCasa(mapa, focoId));
    },
    aoLimpar: () => {
      if (hud.menuAberto() || ocupado) return;
      if (resultadoDado != null) {
        limparMovimento();
        sincronizar();
        atualizarControles(false, false);
        anunciar("Movimento cancelado.");
        return;
      }
      estado = limparSelecao(estado);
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
    atualizarControles(true, false);

    resultadoDado = rolar1d3();
    const origem = peao.obterCasa();
    const destinos = destinosADistancia(mapa, origem, resultadoDado);
    casasDestino = new Set(destinos);

    if (elDado) elDado.textContent = String(resultadoDado);
    if (casasDestino.size === 0) {
      if (elStatus) {
        elStatus.textContent = `Tirou ${resultadoDado}, mas não há destino.`;
      }
      anunciar(`1d3 = ${resultadoDado}. Sem destinos.`);
      limparMovimento();
      sincronizar();
      ocupado = false;
      atualizarControles(false, false);
      return;
    }

    if (elStatus) {
      elStatus.textContent = `1d3 = ${resultadoDado}. ${destinos.length} casa(s) a exatamente ${resultadoDado} passo(s) — escolha a dourada.`;
    }
    anunciar(`1d3 = ${resultadoDado}. Escolha o destino.`);
    estado = limparSelecao(estado);
    sincronizar();
    await focarPeaoComDestinos(destinos);
    ocupado = false;
    atualizarControles(false, true);
  });

  elEmbaralhar.addEventListener("click", async () => {
    if (ocupado) return;
    ocupado = true;
    atualizarControles(true, false);
    destaqueId = null;
    focoId = null;
    limparMovimento();

    const semente = gerarSemente();
    estado = redistribuir(mapa, areas, semente);
    tabuleiro.aplicarTexturas(estado);
    mostrarSemente(estado.semente);
    sincronizarUrl(estado.semente);
    sincronizar();
    anunciar("Imagens redistribuídas dentro de cada anel.");
    palco.pedirQuadro();
    ocupado = false;
    atualizarControles(false, false);
  });
}

iniciar().catch((erro) => {
  console.error("Falha ao iniciar o tabuleiro de elos", erro);
  elCarregando.hidden = false;
  elCarregando.textContent =
    "Não foi possível iniciar o tabuleiro 3D (WebGL indisponível?).";
});
