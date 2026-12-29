import * as THREE from "three";
import { PARAMETROS as P } from "../dados/parametros.js";
import {
  ID_PECA_JOGADOR,
  imagemPecaTabuleiro,
  obterPecaTabuleiro,
} from "../dados/pecas-tabuleiro.js";

const ALTURA_SPRITE = 0.78;

function montarPeaoFallback() {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xe8c878,
    metalness: 0.5,
    roughness: 0.32,
    emissive: 0x8a6020,
    emissiveIntensity: 0.28,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.08, 16), mat);
  base.position.y = P.alturaPeca + 0.05;
  base.castShadow = false;

  const corpo = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.28, 12), mat);
  corpo.position.y = P.alturaPeca + 0.22;
  corpo.castShadow = false;

  const cabeca = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 12), mat);
  cabeca.position.y = P.alturaPeca + 0.42;
  cabeca.castShadow = false;

  const objetos = [base, corpo, cabeca];
  return {
    objetos,
    geos: [base.geometry, corpo.geometry, cabeca.geometry],
    mats: [mat],
    texturas: [],
    alturaContato: 0.28,
    /** @param {number} sx @param {number} sy */
    deformar(sx, sy) {
      for (const o of objetos) o.scale.set(sx, sy, sx);
    },
    inclinar() {},
    encararCamera() {},
  };
}

/**
 * @param {string} url
 * @returns {Promise<THREE.Texture | null>}
 */
export async function carregarImagemPeca(url) {
  try {
    const textura = await new THREE.TextureLoader().loadAsync(url);
    textura.colorSpace = THREE.SRGBColorSpace;
    textura.anisotropy = 4;
    return textura;
  } catch {
    return null;
  }
}

const _camLocal = new THREE.Vector3();

/**
 * Recorte de tabuleiro em pé (standee): o "cima" é a normal do tile (Y local
 * do grupo) e ele só gira em torno desse eixo para encarar a câmera.
 * Geometria com a base na origem: pés no tampo e pivô de inclinação nos pés.
 * @param {THREE.Texture} textura
 */
export function montarSpritePeca(textura) {
  const img = textura.image;
  const aspecto =
    img?.width && img?.height ? img.width / img.height : 0.3;
  const altura = ALTURA_SPRITE;
  const largura = altura * aspecto;

  const geo = new THREE.PlaneGeometry(largura, altura);
  geo.translate(0, altura / 2, 0);
  const mat = new THREE.MeshBasicMaterial({
    map: textura,
    transparent: true,
    alphaTest: 0.12,
    side: THREE.DoubleSide,
    depthTest: true,
    depthWrite: true,
    toneMapped: false,
  });
  const sprite = new THREE.Mesh(geo, mat);
  sprite.rotation.order = "YXZ";
  sprite.renderOrder = 2;

  const matSombra = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const sombra = new THREE.Mesh(new THREE.CircleGeometry(0.16, 20), matSombra);
  sombra.rotation.x = -Math.PI / 2;
  sombra.renderOrder = 1;

  return {
    objetos: [sombra, sprite],
    geos: [geo, sombra.geometry],
    mats: [mat, matSombra],
    texturas: [textura],
    sprite,
    sombra,
    alturaContato: altura * 0.5,
    /** Squash/stretch ancorado nos pés. */
    deformar(sx, sy) {
      sprite.scale.set(sx, sy, 1);
      sombra.scale.setScalar(sx);
    },
    /** Inclinação no plano do recorte (rad, anti-horário), girando nos pés. */
    inclinar(angulo) {
      sprite.rotation.z = angulo;
    },
    /**
     * Guinada em torno da normal do tile até a face (+Z) apontar pra câmera.
     * @param {THREE.Camera} camera
     */
    encararCamera(camera) {
      sprite.parent.worldToLocal(_camLocal.copy(camera.position));
      const dx = _camLocal.x - sprite.position.x;
      const dz = _camLocal.z - sprite.position.z;
      if (dx * dx + dz * dz > 1e-8) sprite.rotation.y = Math.atan2(dx, dz);
    },
  };
}

/**
 * Peça do tabuleiro. Sem imagem de peça (ou id desconhecido), usa o peão 3D.
 * `imagemPeca` (recorte de uma carta, ex.: rival) tem prioridade sobre `idPeca`.
 * @param {THREE.Scene} cena
 * @param {{ idPeca?: string | null, imagemPeca?: string | null, nome?: string }} [opcoes]
 */
export async function criarPeao(cena, opcoes = {}) {
  const idPeca = opcoes.idPeca ?? ID_PECA_JOGADOR;
  const peca = opcoes.imagemPeca ? null : obterPecaTabuleiro(idPeca);
  const url = opcoes.imagemPeca ?? imagemPecaTabuleiro(idPeca);

  const grupo = new THREE.Group();
  grupo.name = opcoes.nome ?? (peca ? `peca-${peca.id}` : "peao-espiral-espacada");

  let visual = montarPeaoFallback();
  if (url) {
    const textura = await carregarImagemPeca(url);
    if (textura) {
      for (const geo of visual.geos) geo.dispose();
      for (const mat of visual.mats) mat.dispose();
      visual = montarSpritePeca(textura);
    }
  }

  grupo.add(...visual.objetos);
  cena.add(grupo);

  const pos = { x: 0, y: 0, z: 0 };
  let casaAtual = 0;
  let escala = P.peaoEscala ?? 2 / 3;
  grupo.scale.setScalar(escala);
  /** @type {"xz"|"yz"|"xy"|"chanfro"} */
  let planoAtual = "xz";
  /** @type {{ x: number, y: number, z: number }} */
  let normalAtual = { x: 1, y: 0, z: 0 };

  function atualizarAlturaVisual() {
    const s = Math.max(1e-4, grupo.scale.x || escala);
    if (visual.sprite) {
      visual.sprite.position.y = (P.alturaPeca + 0.014) / s;
    }
    if (visual.sombra) {
      visual.sombra.position.y = (P.alturaPeca + 0.008) / s;
    }
  }

  function aplicar() {
    grupo.position.set(pos.x, pos.y, pos.z);
    grupo.scale.setScalar(escala);
    atualizarAlturaVisual();
    if (planoAtual === "chanfro") {
      const nx = normalAtual.x || 0;
      const nz = normalAtual.z || 0;
      if (Math.abs(nx) >= Math.abs(nz)) {
        grupo.rotation.set(0, 0, nx >= 0 ? -Math.PI / 4 : Math.PI / 4);
      } else {
        grupo.rotation.set(nz >= 0 ? Math.PI / 4 : -Math.PI / 4, 0, 0);
      }
    } else if (planoAtual === "yz") {
      const nx = normalAtual.x >= 0 ? 1 : -1;
      grupo.rotation.set(0, 0, nx > 0 ? -Math.PI / 2 : Math.PI / 2);
    } else if (planoAtual === "xy") {
      const nz = normalAtual.z >= 0 ? 1 : -1;
      grupo.rotation.set(nz > 0 ? Math.PI / 2 : -Math.PI / 2, 0, 0);
    } else {
      grupo.rotation.set(0, 0, 0);
    }
  }

  /**
   * @param {number} id
   * @param {*} mapa
   */
  function posicionarEm(id, mapa) {
    casaAtual = id;
    const casa = mapa.casas[id];
    planoAtual = casa.plano;
    normalAtual = casa.normal
      ? { ...casa.normal }
      : { x: 1, y: 0, z: 0 };
    const m = casa.mundo;
    if (casa.plano !== "xz") {
      pos.x = m.x;
      pos.y = m.y;
      pos.z = m.z;
    } else {
      pos.x = m.x;
      pos.y = 0;
      pos.z = m.z;
    }
    aplicar();
  }

  /**
   * @param {{ x: number, y?: number, z: number, plano?: "xz"|"yz"|"xy"|"chanfro", normal?: { x: number, y: number, z: number } }} alvo
   */
  function definirPosicao(alvo) {
    pos.x = alvo.x;
    pos.z = alvo.z;
    if (alvo.y != null) pos.y = alvo.y;
    if (alvo.plano) planoAtual = alvo.plano;
    if (alvo.normal) normalAtual = { ...alvo.normal };
    aplicar();
  }

  function obterCasa() {
    return casaAtual;
  }

  function obterPos() {
    return { ...pos, plano: planoAtual };
  }

  function obterPlano() {
    return planoAtual;
  }

  /**
   * @param {number} valor
   */
  function definirEscala(valor) {
    escala = valor;
    grupo.scale.setScalar(escala);
    atualizarAlturaVisual();
  }

  /**
   * Por quadro: compensa a altura pela escala e gira o recorte pra câmera.
   * @param {THREE.Camera} [camera]
   */
  function atualizar(camera) {
    atualizarAlturaVisual();
    if (camera) {
      grupo.updateMatrixWorld();
      visual.encararCamera(camera);
    }
  }

  function obterEscala() {
    return escala;
  }

  function obterAlturaContato() {
    return visual.alturaContato;
  }

  /** Altura da cabeça acima do tile, no mundo (já com a escala atual). */
  function obterAlturaCabeca() {
    const alturaVisual = visual.sprite ? visual.sprite.geometry.parameters.height : 0.54;
    return P.alturaPeca + 0.014 + alturaVisual * 0.9 * escala;
  }

  /**
   * Pose expressiva para cinemáticas; `definirPose()` volta ao neutro.
   * @param {{ escalaX?: number, escalaY?: number, inclinacao?: number }} [pose]
   */
  function definirPose(pose = {}) {
    visual.deformar(pose.escalaX ?? 1, pose.escalaY ?? 1);
    visual.inclinar(pose.inclinacao ?? 0);
  }

  function destruir() {
    cena.remove(grupo);
    for (const geo of visual.geos) geo.dispose();
    for (const mat of visual.mats) mat.dispose();
    for (const tex of visual.texturas) tex.dispose();
  }

  return {
    grupo,
    posicionarEm,
    definirPosicao,
    definirEscala,
    obterEscala,
    obterAlturaContato,
    obterAlturaCabeca,
    definirPose,
    atualizar,
    obterCasa,
    obterPos,
    obterPlano,
    destruir,
  };
}
