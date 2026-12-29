/**
 * Mergulho no tile: a câmera se alinha perpendicular ao tampo, a arte quadrada
 * vira o fundo VN visto "através" da moldura (paralaxe de profundidade) e o
 * dolly termina no quadro exato em que o canvas equivale a `background-size: cover`
 * — ponto de corte para a cena VN no DOM. `sair()` faz o caminho inverso.
 */

import * as THREE from "three";
import { suavizar } from "../../../vitrine-tabuleiro/nucleo/animador.js";
import { PARAMETROS as P } from "../../dados/parametros.js";
import {
  distanciaParaOcupar,
  distanciaParaPreencher,
  metadeFundoCover,
  metadeFundoQuadradoCentral,
  rampa,
} from "./enquadramento.js";
import { criarMalhaJanela, criarMaterialJanela, criarMoldura } from "./material-janela.js";

const MEIA_JANELA = P.margemImagem / 2;
const ALTURA_JANELA = P.alturaPeca + 0.004;
const COR_MOLDURA = 0xc4a35a;

/**
 * @param {string} url
 * @param {THREE.WebGLRenderer} renderer
 * @returns {Promise<THREE.Texture | null>}
 */
async function carregarTexturaFundo(url, renderer) {
  try {
    const textura = await new THREE.TextureLoader().loadAsync(url);
    textura.colorSpace = THREE.SRGBColorSpace;
    textura.anisotropy = renderer.capabilities.getMaxAnisotropy();
    renderer.initTexture(textura);
    return textura;
  } catch {
    return null;
  }
}

/**
 * @param {THREE.Object3D[]} objetos
 */
function coletarMateriais(objetos) {
  /** @type {{ mat: THREE.Material, opacity: number, transparent: boolean }[]} */
  const lista = [];
  for (const objeto of objetos) {
    objeto?.traverse((no) => {
      for (const mat of [no.material].flat()) {
        if (!mat || lista.some((item) => item.mat === mat)) continue;
        lista.push({ mat, opacity: mat.opacity, transparent: mat.transparent });
      }
    });
  }
  return lista;
}

/**
 * @param {ReturnType<typeof coletarMateriais>} lista
 * @param {THREE.Object3D[]} objetos
 * @param {number} fator 1 = original, 0 = invisível
 */
function esmaecerMateriais(lista, objetos, fator) {
  for (const item of lista) {
    const transparente = fator < 1 || item.transparent;
    if (item.mat.transparent !== transparente) {
      item.mat.transparent = transparente;
      item.mat.needsUpdate = true;
    }
    item.mat.opacity = item.opacity * fator;
  }
  for (const objeto of objetos) {
    if (objeto) objeto.visible = fator > 0.001;
  }
}

/** Dois quadros: garante que o canvas já exibe o estado recém-aplicado. */
function aguardarQuadros() {
  return new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });
}

/**
 * @param {{
 *   palco: ReturnType<typeof import("../../../vitrine-tabuleiro/render/cena.js").criarCena>,
 *   animador: ReturnType<typeof import("../../../vitrine-tabuleiro/nucleo/animador.js").criarAnimador>,
 *   peca: { grupo: THREE.Group, materialTopo: THREE.Material & { map?: THREE.Texture }, materialTopoVisitado?: THREE.Material & { map?: THREE.Texture } },
 *   fundoUrl: string | null,
 *   esmaecer?: THREE.Object3D[],
 *   reduzirMovimento?: boolean,
 * }} opcoes
 */
export function criarMergulhoNoTile({
  palco,
  animador,
  peca,
  fundoUrl,
  esmaecer = [],
  reduzirMovimento = false,
}) {
  const { camera, controles, renderer } = palco;
  const arte = (peca.materialTopoVisitado ?? peca.materialTopo)?.map ?? null;

  const material = criarMaterialJanela({
    arte: arte ?? new THREE.Texture(),
    meiaJanela: MEIA_JANELA,
    profundidade: P.mergulhoProfundidade,
  });
  const janela = criarMalhaJanela(material, MEIA_JANELA);
  janela.position.y = ALTURA_JANELA;
  const moldura = criarMoldura(MEIA_JANELA, COR_MOLDURA);
  moldura.grupo.position.y = P.alturaPeca;
  const u = material.uniforms;

  const objetosEsmaecer = esmaecer.filter(Boolean);
  const materiaisEsmaecer = coletarMateriais(objetosEsmaecer);

  const elVinheta = document.createElement("div");
  elVinheta.className = "mergulho-vinheta";
  elVinheta.setAttribute("aria-hidden", "true");

  const poseOriginal = {
    posicao: camera.position.clone(),
    alvo: controles.target.clone(),
    cima: camera.up.clone(),
    fov: camera.fov,
    minDistancia: controles.minDistance,
    maxDistancia: controles.maxDistance,
  };
  const fovFinal = poseOriginal.fov * P.mergulhoFovFinal;

  const centro = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const cimaImagem = new THREE.Vector3();
  let aspectoImagem = 1;
  let distAlinhada = 2;
  let distFinal = 1;
  /** Tampo é o recorte central do próprio fundo: troca sem crossfade. */
  let arteEhDoFundo = false;
  const meiaFundoInicial = new THREE.Vector2(1, 1);
  const meiaFundoFinal = new THREE.Vector2(1, 1);

  /** @type {Promise<THREE.Texture | null>} */
  const fundoPronto = fundoUrl
    ? carregarTexturaFundo(fundoUrl, renderer)
    : Promise.resolve(null);
  /** @type {THREE.Texture | null} */
  let texturaFundo = null;

  function medirJanela() {
    peca.grupo.updateMatrixWorld(true);
    centro.set(0, ALTURA_JANELA, 0);
    peca.grupo.localToWorld(centro);
    normal.set(0, 1, 0).transformDirection(peca.grupo.matrixWorld);
    // Topo da imagem do tampo aponta para −Z local (PlaneGeometry girado −90° em X)
    cimaImagem.set(0, 0, -1).transformDirection(peca.grupo.matrixWorld);
  }

  /** Distâncias e tamanho do fundo para o aspecto atual do canvas. */
  function calcularEnquadramento() {
    const aspecto = camera.aspect || 1;
    distAlinhada = distanciaParaOcupar({
      meiaJanela: MEIA_JANELA,
      fovGraus: poseOriginal.fov,
      aspecto,
      fracao: P.mergulhoFracaoAlinhada,
    });
    distFinal = distanciaParaPreencher({
      meiaJanela: MEIA_JANELA,
      fovGraus: fovFinal,
      aspecto,
      sobra: P.mergulhoSobraMoldura,
    });
    const meia = metadeFundoCover({
      distancia: distFinal,
      profundidade: P.mergulhoProfundidade,
      fovGraus: fovFinal,
      aspectoTela: aspecto,
      aspectoImagem,
    });
    meiaFundoFinal.set(meia.x, meia.y);
    // Alinhada: a janela mostra exatamente o quadrado central (altura inteira)
    const meiaAltura = metadeFundoQuadradoCentral({
      meiaJanela: MEIA_JANELA,
      distancia: distAlinhada,
      profundidade: P.mergulhoProfundidade,
    });
    meiaFundoInicial.set(meiaAltura * aspectoImagem, meiaAltura);
    u.uMeiaFundo.value.copy(meiaFundoFinal);
  }

  const _pos = new THREE.Vector3();
  const _posLerp = new THREE.Vector3();
  const _alvoLerp = new THREE.Vector3();
  const _cimaLerp = new THREE.Vector3();
  const _qId = new THREE.Quaternion();
  const _qDelta = new THREE.Quaternion();
  const _qPasso = new THREE.Quaternion();

  /**
   * @param {THREE.Vector3} posicao
   * @param {THREE.Vector3} alvo
   * @param {THREE.Vector3} cima
   * @param {number} fov
   */
  function aplicarCamera(posicao, alvo, cima, fov) {
    camera.position.copy(posicao);
    controles.target.copy(alvo);
    camera.up.copy(cima);
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    controles.update();
    palco.pedirQuadro();
  }

  /** @param {number} distancia */
  function posicaoNaNormal(distancia) {
    return _pos.copy(centro).addScaledVector(normal, distancia);
  }

  /**
   * Estado da janela ao longo do dolly (0 = alinhada, 1 = corte).
   * @param {number} e
   */
  function aplicarDolly(e) {
    const dist = distAlinhada * (distFinal / distAlinhada) ** e;
    const fov = THREE.MathUtils.lerp(poseOriginal.fov, fovFinal, e);
    aplicarCamera(posicaoNaNormal(dist), centro, cimaImagem, fov);
    u.uMeiaFundo.value.set(
      meiaFundoInicial.x * (meiaFundoFinal.x / meiaFundoInicial.x) ** e,
      meiaFundoInicial.y * (meiaFundoFinal.y / meiaFundoInicial.y) ** e,
    );
    u.uMistura.value = arteEhDoFundo ? 1 : rampa(e, 0.04, 0.42);
    u.uSombra.value = 0.58 * rampa(e, 0.02, 0.28) * (1 - rampa(e, 0.68, 0.96));
    elVinheta.style.setProperty("--intensidade", String(0.62 * Math.sin(Math.PI * e)));
  }

  /**
   * Da pose original até a janela alinhada (0 → 1).
   * @param {number} e
   * @param {THREE.Vector3} posAlinhada
   * @param {boolean} [saindo]
   */
  function aplicarAlinhamento(e, posAlinhada, saindo = false) {
    _posLerp.lerpVectors(poseOriginal.posicao, posAlinhada, e);
    _alvoLerp.lerpVectors(poseOriginal.alvo, centro, e);
    _qPasso.slerpQuaternions(_qId, _qDelta, e);
    _cimaLerp.copy(poseOriginal.cima).applyQuaternion(_qPasso).normalize();
    aplicarCamera(_posLerp, _alvoLerp, _cimaLerp, poseOriginal.fov);
    if (arteEhDoFundo && saindo) {
      // Fora do eixo o fundo ganha paralaxe; na pose original volta a ser o tampo
      u.uMeiaFundo.value.copy(meiaFundoInicial);
      u.uMistura.value = e;
    }
    esmaecerMateriais(materiaisEsmaecer, objetosEsmaecer, 1 - rampa(e, 0, 0.7));
  }

  function montar() {
    medirJanela();
    peca.grupo.add(janela, moldura.grupo);
    controles.minDistance = 0.01;
    controles.maxDistance = Math.max(poseOriginal.maxDistancia, 1e3);
    elVinheta.style.setProperty("--intensidade", "0");
    renderer.domElement.parentElement?.appendChild(elVinheta);
    _qDelta.setFromUnitVectors(
      poseOriginal.cima.clone().normalize(),
      cimaImagem.clone().normalize(),
    );
    calcularEnquadramento();
  }

  async function usarFundoCarregado() {
    texturaFundo = await fundoPronto;
    const fundo = texturaFundo ?? arte;
    if (!fundo) return;
    u.uFundo.value = fundo;
    const img = fundo.image;
    aspectoImagem = img?.width && img?.height ? img.width / img.height : 1;
    arteEhDoFundo = Boolean(texturaFundo && arte?.image?.src && arte.image.src === img?.src);
    calcularEnquadramento();
  }

  /** URL do fundo VN efetivamente usado; null = caiu na arte quadrada do tile. */
  function urlDoFundo() {
    return texturaFundo ? fundoUrl : null;
  }

  async function entrar() {
    montar();
    const posAlinhada = posicaoNaNormal(distAlinhada).clone();

    if (reduzirMovimento) {
      esmaecerMateriais(materiaisEsmaecer, objetosEsmaecer, 0);
      await usarFundoCarregado();
      aplicarDolly(1);
      await aguardarQuadros();
      return;
    }

    await Promise.all([
      animador.iniciar({
        duracao: P.mergulhoAlinharMs,
        easing: suavizar.entradaSaidaCubica,
        aoQuadro: (e) => aplicarAlinhamento(e, posAlinhada),
      }),
      usarFundoCarregado(),
    ]);
    await animador.iniciar({
      duracao: P.mergulhoDollyMs,
      easing: suavizar.entradaSaidaCubica,
      aoQuadro: (e) => aplicarDolly(e),
    });
    aplicarDolly(1);
    await aguardarQuadros();
  }

  /**
   * Reaplica o quadro de corte para o aspecto atual (a janela pode ter mudado
   * de tamanho durante a cena VN) antes do DOM voltar a revelar o canvas.
   */
  async function reenquadrar() {
    medirJanela();
    calcularEnquadramento();
    aplicarDolly(1);
    await aguardarQuadros();
  }

  async function sair() {
    const posAlinhada = posicaoNaNormal(distAlinhada).clone();
    if (reduzirMovimento) {
      aplicarAlinhamento(0, posAlinhada);
    } else {
      await animador.iniciar({
        duracao: P.mergulhoDollyMs * 0.8,
        easing: suavizar.entradaSaidaCubica,
        aoQuadro: (e) => aplicarDolly(1 - e),
      });
      await animador.iniciar({
        duracao: P.mergulhoAlinharMs,
        easing: suavizar.entradaSaidaCubica,
        aoQuadro: (e) => aplicarAlinhamento(1 - e, posAlinhada, true),
      });
    }
    destruir();
  }

  let destruido = false;
  function destruir() {
    if (destruido) return;
    destruido = true;
    esmaecerMateriais(materiaisEsmaecer, objetosEsmaecer, 1);
    peca.grupo.remove(janela, moldura.grupo);
    janela.geometry.dispose();
    material.dispose();
    moldura.destruir();
    texturaFundo?.dispose();
    elVinheta.remove();
    camera.up.copy(poseOriginal.cima);
    camera.fov = poseOriginal.fov;
    camera.updateProjectionMatrix();
    controles.minDistance = poseOriginal.minDistancia;
    controles.maxDistance = poseOriginal.maxDistancia;
    camera.position.copy(poseOriginal.posicao);
    controles.target.copy(poseOriginal.alvo);
    controles.update();
    palco.pedirQuadro();
  }

  return Object.freeze({
    entrar,
    reenquadrar,
    sair,
    destruir,
    urlDoFundo,
  });
}
