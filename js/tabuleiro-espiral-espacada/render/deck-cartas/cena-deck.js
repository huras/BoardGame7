import * as THREE from "three";
import {
  CARTA_ALTURA,
  DURACAO_APRESENTACAO_MS,
  DURACAO_COMPRA_MS,
  FUNDO_BARALHO_SAVANNAH,
} from "./constantes.js";
import { criarPecaCarta, criarPilhaBaralho } from "./peca-carta.js";
import {
  criarFaceCarta,
  criarTexturaVerso,
} from "./textura-carta.js";

function suavizarCubica(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

/**
 * Mini-cena 3D: baralho savannah + compra animada da carta full-art.
 * @param {HTMLCanvasElement} canvas
 */
export function criarCenaDeck(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const cena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 40);
  camera.position.set(0, 0.15, 3.35);
  camera.lookAt(0, 0.05, 0);

  const amb = new THREE.AmbientLight(0xc8d4e8, 0.55);
  const key = new THREE.DirectionalLight(0xfff0dd, 1.35);
  key.position.set(-1.4, 2.2, 2.5);
  const fill = new THREE.DirectionalLight(0x88aacc, 0.55);
  fill.position.set(2.2, 0.6, 1.2);
  const rim = new THREE.DirectionalLight(0xffcc88, 0.35);
  rim.position.set(0, -1.5, -2);
  cena.add(amb, key, fill, rim);

  const raiz = new THREE.Group();
  cena.add(raiz);

  /** @type {ReturnType<typeof criarPilhaBaralho> | null} */
  let pilha = null;
  /** @type {ReturnType<typeof criarPecaCarta> | null} */
  let cartaAtiva = null;
  /** @type {THREE.Texture | null} */
  let texturaVerso = null;

  let animando = false;
  let inclinacaoIdle = 0;
  let larguraCss = 0;
  let alturaCss = 0;
  let precisaQuadro = true;

  function redimensionar() {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width * devicePixelRatio));
    const h = Math.max(1, Math.floor(rect.height * devicePixelRatio));
    if (w === larguraCss && h === alturaCss) return;
    larguraCss = w;
    alturaCss = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    precisaQuadro = true;
  }

  function render() {
    redimensionar();
    if (cartaAtiva && !animando) {
      inclinacaoIdle += 0.012;
      cartaAtiva.grupo.rotation.y = Math.sin(inclinacaoIdle) * 0.18;
      cartaAtiva.grupo.rotation.x = Math.sin(inclinacaoIdle * 0.7) * 0.06;
      precisaQuadro = true;
    }
    renderer.render(cena, camera);
  }

  /**
   * @param {number} ms
   * @param {(t: number) => void} aoQuadro
   */
  function animar(ms, aoQuadro) {
    return new Promise((resolve) => {
      const t0 = performance.now();
      const passo = (agora) => {
        const t = Math.min(1, (agora - t0) / ms);
        aoQuadro(suavizarCubica(t));
        render();
        if (t < 1) requestAnimationFrame(passo);
        else resolve();
      };
      requestAnimationFrame(passo);
    });
  }

  async function garantirVerso() {
    if (!texturaVerso) {
      texturaVerso = await criarTexturaVerso(FUNDO_BARALHO_SAVANNAH);
    }
    return texturaVerso;
  }

  function limparCartaAtiva() {
    if (!cartaAtiva) return;
    raiz.remove(cartaAtiva.grupo);
    cartaAtiva.destruir();
    // verso compartilhado — não dispose aqui
    cartaAtiva = null;
  }

  function limparPilha() {
    if (!pilha) return;
    raiz.remove(pilha.grupo);
    pilha.destruir();
    pilha = null;
  }

  /**
   * Monta o baralho e compra a carta com animação 3D.
   * @param {object} dadosCarta
   * @param {{ reduzirMovimento?: boolean }} [opcoes]
   */
  async function comprarCarta(dadosCarta, { reduzirMovimento = false } = {}) {
    animando = true;
    inclinacaoIdle = 0;
    limparCartaAtiva();
    limparPilha();

    const verso = await garantirVerso();
    pilha = criarPilhaBaralho(verso, 8);
    pilha.grupo.position.set(0.55, -0.15, -0.35);
    pilha.grupo.rotation.set(-0.35, 0.55, 0.12);
    pilha.grupo.scale.setScalar(0.72);
    raiz.add(pilha.grupo);

    const face = await criarFaceCarta(dadosCarta);
    cartaAtiva = criarPecaCarta(face, verso);
    // começa no topo do baralho (verso para a câmera: +π em Y)
    const rotBaralho = pilha.grupo.rotation;
    cartaAtiva.grupo.position.copy(pilha.grupo.position);
    cartaAtiva.grupo.position.z += 0.05;
    cartaAtiva.grupo.rotation.set(
      rotBaralho.x,
      rotBaralho.y + Math.PI,
      rotBaralho.z,
    );
    cartaAtiva.grupo.scale.setScalar(0.72);
    raiz.add(cartaAtiva.grupo);
    render();

    const inicio = {
      x: cartaAtiva.grupo.position.x,
      y: cartaAtiva.grupo.position.y,
      z: cartaAtiva.grupo.position.z,
      rx: cartaAtiva.grupo.rotation.x,
      ry: cartaAtiva.grupo.rotation.y,
      rz: cartaAtiva.grupo.rotation.z,
      s: 0.72,
    };
    // Flip limpo de ~180° até a face full-art (sem giro longo)
    const fim = {
      x: -0.15,
      y: 0.08,
      z: 0.55,
      rx: -0.08,
      ry: inicio.ry - Math.PI + 0.1,
      rz: 0,
      s: 1.05,
    };

    if (reduzirMovimento) {
      cartaAtiva.grupo.position.set(fim.x, fim.y, fim.z);
      cartaAtiva.grupo.rotation.set(fim.rx, fim.ry, fim.rz);
      cartaAtiva.grupo.scale.setScalar(fim.s);
      if (pilha.meshes[0]) pilha.meshes[0].visible = false;
      animando = false;
      render();
      return;
    }

    await animar(DURACAO_COMPRA_MS, (e) => {
      const g = cartaAtiva.grupo;
      const arco = Math.sin(e * Math.PI) * 0.55;
      g.position.x = inicio.x + (fim.x - inicio.x) * e;
      g.position.y = inicio.y + (fim.y - inicio.y) * e + arco;
      g.position.z = inicio.z + (fim.z - inicio.z) * e;
      g.rotation.x = inicio.rx + (fim.rx - inicio.rx) * e;
      // flip: de verso (π) para face (~0.12)
      g.rotation.y = inicio.ry + (fim.ry - inicio.ry) * e;
      g.rotation.z = inicio.rz + (fim.rz - inicio.rz) * e;
      const s = inicio.s + (fim.s - inicio.s) * e;
      g.scale.setScalar(s);
      if (e > 0.15 && pilha?.meshes[0]) pilha.meshes[0].visible = false;
    });

    await animar(DURACAO_APRESENTACAO_MS, (e) => {
      const g = cartaAtiva.grupo;
      g.position.y = fim.y + Math.sin(e * Math.PI) * 0.04;
      g.rotation.y = fim.ry + e * 0.08;
    });

    cartaAtiva.grupo.position.set(fim.x, fim.y, fim.z);
    cartaAtiva.grupo.rotation.set(fim.rx, fim.ry, fim.rz);
    cartaAtiva.grupo.scale.setScalar(fim.s);
    animando = false;
    render();
  }

  function limpar() {
    animando = false;
    limparCartaAtiva();
    limparPilha();
    precisaQuadro = true;
    render();
  }

  function destruir() {
    limpar();
    if (texturaVerso) {
      texturaVerso.dispose();
      texturaVerso = null;
    }
    renderer.dispose();
  }

  /** Idle: leve balanço enquanto o diálogo está aberto. */
  function tickIdle() {
    if (!cartaAtiva || animando) return false;
    render();
    return true;
  }

  redimensionar();
  render();

  return Object.freeze({
    comprarCarta,
    limpar,
    destruir,
    tickIdle,
    render,
    get cartaVisivel() {
      return Boolean(cartaAtiva);
    },
  });
}
