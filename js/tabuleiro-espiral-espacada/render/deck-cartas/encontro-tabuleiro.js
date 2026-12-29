/**
 * Encontro de carta no próprio tabuleiro 3D:
 * baralho no tile → clique → compra → inspeção → limpeza.
 */

import * as THREE from "three";
import { PARAMETROS as P } from "../../dados/parametros.js";
import {
  CARTA_ALTURA,
  CARTA_LARGURA,
  DURACAO_APRESENTACAO_MS,
  DURACAO_COMPRA_MS,
  DURACAO_FOCO_BARALHO_MS,
  DURACAO_FOCO_CARTA_MS,
  FUNDO_BARALHO_SAVANNAH,
  ID_CLIQUE_BARALHO,
  ID_CLIQUE_CARTA,
} from "./constantes.js";
import { criarPecaCarta, criarPilhaBaralho } from "./peca-carta.js";
import {
  criarFaceCarta,
  criarTexturaVerso,
} from "./textura-carta.js";
import { criarZoomCarta } from "./zoom-carta.js";

function suavizarCubica(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

const _q0 = new THREE.Quaternion();
const _q1 = new THREE.Quaternion();
const _q = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _centro = new THREE.Vector3();
const _normal = new THREE.Vector3();
const _alvoCam = new THREE.Vector3();
const _posCam = new THREE.Vector3();
const _qMundo = new THREE.Quaternion();
const _cima = new THREE.Vector3(0, 1, 0);
const _mLook = new THREE.Matrix4();
const _qCam0 = new THREE.Quaternion();
const _qCam1 = new THREE.Quaternion();
const _qCam = new THREE.Quaternion();
/** Alvo da câmera no foco da carta: um pouco acima do centro (fração da meia altura). */
const FRACAO_ALVO_ACIMA_CENTRO = 0.22;
/** Trecho inicial da subida do residual em que a câmera fica na pose oblíqua. */
const FRACAO_SUBIDA_OBLIQUA = 0.45;
/** Turno de rival: pausa com o baralho no tile antes de comprar sozinho. */
const ESPERA_COMPRA_AUTO_MS = 450;

/**
 * @param {{
 *   cena: THREE.Scene,
 *   camera: THREE.PerspectiveCamera,
 *   canvas: HTMLCanvasElement,
 *   casa: object,
 *   carta: object,
 *   pedirQuadro: () => void,
 *   controles?: { target: THREE.Vector3, update: () => void },
 *   reduzirMovimento?: boolean,
 *   pularBaralho?: boolean,
 *   automatico?: boolean,
 * }} opcoes
 */
export function criarEncontroNoTabuleiro(opcoes) {
  const {
    cena,
    camera,
    canvas,
    casa,
    carta,
    pedirQuadro,
    controles = null,
    reduzirMovimento = false,
    /** Se true, a carta já está no tile — sem baralho / compra. */
    pularBaralho = false,
    /** Turno de rival: compra sozinho, sem zoom de inspeção. */
    automatico = false,
  } = opcoes;

  const raiz = new THREE.Group();
  raiz.name = "encontro-carta-tabuleiro";

  const m = casa.mundo;
  const yChao = (casa.plano === "xz" ? 0 : m.y) + (P.alturaPeca ?? 0.12) + 0.02;
  raiz.position.set(m.x, yChao, m.z);

  const escalaDeck = P.deckEscalaNoTile ?? 0.36;
  const escalaCarta = P.cartaEscalaApresentacao ?? 0.5;
  /** Pilha deitada no tile (verso para cima), canto perto da câmera. */
  const ancoraBaralho = new THREE.Group();
  ancoraBaralho.position.set(0.18, 0.01, 0.16);
  ancoraBaralho.rotation.set(-Math.PI / 2, 0, 0.12);
  ancoraBaralho.scale.setScalar(escalaDeck);
  raiz.add(ancoraBaralho);

  /** @type {ReturnType<typeof criarPilhaBaralho> | null} */
  let pilha = null;
  /** @type {ReturnType<typeof criarPecaCarta> | null} */
  let cartaAtiva = null;
  /** @type {THREE.Texture | null} */
  let texturaVerso = null;
  /** @type {THREE.Object3D[]} */
  const alvosClique = [];

  let animando = false;
  let idle = 0;
  let fase = "preparando";
  /** Hover no baralho à espera do clique para comprar. */
  let hoverBaralho = false;
  /** Multiplicador atual da escala do baralho (1 = normal). */
  let escalaBaralhoMult = 1;

  const ESCALA_HOVER_BARALHO = 1.14;
  const ESCALA_POP_BARALHO = 1.22;
  /** Amplitude do balanço da carta em inspeção (rad). */
  const BALANCO_GUINADA = 0.14;
  const BALANCO_ARFAGEM = 0.06;

  const raio = new THREE.Raycaster();
  const ponto = new THREE.Vector2();

  const zoomCarta = criarZoomCarta({
    camera,
    canvas,
    controles,
    pedirQuadro,
    reduzirMovimento,
    meiaLargura: (CARTA_LARGURA * escalaCarta) / 2,
    meiaAltura: (CARTA_ALTURA * escalaCarta) / 2,
    alturaAlvoSobreCentro: (CARTA_ALTURA * escalaCarta) / 2 * FRACAO_ALVO_ACIMA_CENTRO,
  });

  /**
   * @param {number} mult
   */
  function aplicarEscalaBaralho(mult) {
    ancoraBaralho.scale.setScalar(escalaDeck * Math.max(0.001, mult));
  }

  function marcarClicavel(mesh, id) {
    mesh.userData.id = id;
    mesh.userData.encontro = true;
    alvosClique.push(mesh);
  }

  function limparAlvos() {
    alvosClique.length = 0;
  }

  /**
   * @param {PointerEvent} ev
   */
  function acertar(ev) {
    const ret = canvas.getBoundingClientRect();
    ponto.set(
      ((ev.clientX - ret.left) / ret.width) * 2 - 1,
      -((ev.clientY - ret.top) / ret.height) * 2 + 1,
    );
    raio.setFromCamera(ponto, camera);
    const hits = raio.intersectObjects(alvosClique, false);
    return hits[0]?.object.userData.id ?? null;
  }

  /**
   * @param {number} ms
   * @param {(t: number) => void} aoQuadro
   */
  function animar(ms, aoQuadro) {
    if (reduzirMovimento) {
      aoQuadro(1);
      pedirQuadro();
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const t0 = performance.now();
      const passo = (agora) => {
        const t = Math.min(1, (agora - t0) / ms);
        aoQuadro(suavizarCubica(t));
        pedirQuadro();
        if (t < 1) requestAnimationFrame(passo);
        else resolve();
      };
      requestAnimationFrame(passo);
    });
  }

  async function preparar() {
    cena.add(raiz);
    texturaVerso = await criarTexturaVerso(FUNDO_BARALHO_SAVANNAH);
    pilha = criarPilhaBaralho(texturaVerso, 8);
    for (const mesh of pilha.meshes) marcarClicavel(mesh, ID_CLIQUE_BARALHO);
    ancoraBaralho.add(pilha.grupo);

    ancoraBaralho.scale.setScalar(0.001);
    pedirQuadro();

    await animar(420, (e) => {
      ancoraBaralho.scale.setScalar(escalaDeck * Math.max(0.001, e));
      ancoraBaralho.position.y = (1 - e) * 0.35;
    });
    ancoraBaralho.scale.setScalar(escalaDeck);
    ancoraBaralho.position.y = 0;
    await focarCameraEm(ancoraBaralho, DURACAO_FOCO_BARALHO_MS, {
      modo: "baralho",
    });
    fase = "aguardandoClique";
    pedirQuadro();
  }

  function aguardarCliqueNoBaralho() {
    return new Promise((resolve) => {
      let inicio = null;
      hoverBaralho = false;
      escalaBaralhoMult = 1;
      aplicarEscalaBaralho(1);

      const aoMove = (ev) => {
        if (fase !== "aguardandoClique") return;
        const sobre = acertar(ev) === ID_CLIQUE_BARALHO;
        if (sobre && !hoverBaralho) {
          // Kick de pop ao entrar no hover
          escalaBaralhoMult = Math.max(escalaBaralhoMult, ESCALA_POP_BARALHO);
        }
        hoverBaralho = sobre;
        pedirQuadro();
      };

      const aoLeave = () => {
        hoverBaralho = false;
        pedirQuadro();
      };

      const aoDown = (ev) => {
        inicio = { x: ev.clientX, y: ev.clientY, t: performance.now() };
      };

      const aoUp = (ev) => {
        if (fase !== "aguardandoClique" || !inicio) return;
        const dist = Math.hypot(ev.clientX - inicio.x, ev.clientY - inicio.y);
        const dt = performance.now() - inicio.t;
        inicio = null;
        if (dist > 6 || dt > 500) return;
        if (acertar(ev) !== ID_CLIQUE_BARALHO) return;
        limpar();
        resolve();
      };

      const limpar = () => {
        canvas.removeEventListener("pointerdown", aoDown);
        canvas.removeEventListener("pointerup", aoUp);
        canvas.removeEventListener("pointermove", aoMove);
        canvas.removeEventListener("pointerleave", aoLeave);
        hoverBaralho = false;
        escalaBaralhoMult = 1;
        aplicarEscalaBaralho(1);
      };

      canvas.addEventListener("pointerdown", aoDown);
      canvas.addEventListener("pointerup", aoUp);
      canvas.addEventListener("pointermove", aoMove);
      canvas.addEventListener("pointerleave", aoLeave);
      canvas.classList.add("vitrine__canvas--sobre-peca");
    });
  }

  async function comprarEApresentar() {
    if (!pilha || !texturaVerso) return;
    fase = "comprando";
    animando = true;
    limparAlvos();

    const face = await criarFaceCarta(carta);
    cartaAtiva = criarPecaCarta(face, texturaVerso);
    marcarClicavel(cartaAtiva.mesh, ID_CLIQUE_CARTA);

    const g = cartaAtiva.grupo;
    ancoraBaralho.add(g);
    g.position.set(0, 0, 0.04);
    g.rotation.set(0, Math.PI, 0);
    g.updateMatrixWorld(true);

    // Preserva escala mundial ao reparentar para a raiz do tile
    raiz.attach(g);
    _q0.copy(g.quaternion);
    const s0 = g.scale.x;
    const s1 = escalaCarta;

    // Carta erguida, compacta, um pouco à frente do centro (não cobrir o peão)
    const localFim = new THREE.Vector3(0.08, 0.42, 0.28);
    const mundoFim = raiz.localToWorld(localFim.clone());

    const matLook = new THREE.Matrix4().lookAt(
      mundoFim,
      camera.position,
      new THREE.Vector3(0, 1, 0),
    );
    _q1.setFromRotationMatrix(matLook);
    _q1.multiply(
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI),
    );
    const qRaiz = new THREE.Quaternion();
    raiz.getWorldQuaternion(qRaiz);
    _q1.premultiply(qRaiz.clone().invert());

    const pos0 = g.position.clone();

    if (pilha.meshes[0]) pilha.meshes[0].visible = false;

    await animar(DURACAO_COMPRA_MS, (e) => {
      const arco = Math.sin(e * Math.PI) * 0.28;
      g.position.set(
        pos0.x + (localFim.x - pos0.x) * e,
        pos0.y + (localFim.y - pos0.y) * e + arco,
        pos0.z + (localFim.z - pos0.z) * e,
      );
      _q.slerpQuaternions(_q0, _q1, e);
      g.quaternion.copy(_q);
      g.scale.setScalar(s0 + (s1 - s0) * e);
      ancoraBaralho.scale.setScalar(escalaDeck * (1 - e * 0.9));
      ancoraBaralho.visible = e < 0.9;
      acompanharCameraEm(g, { modo: "carta", misturar: e });
    });

    g.position.copy(localFim);
    g.quaternion.copy(_q1);
    g.scale.setScalar(s1);
    ancoraBaralho.visible = false;

    await animar(DURACAO_APRESENTACAO_MS, (e) => {
      g.position.y = localFim.y + Math.sin(e * Math.PI) * 0.02;
      acompanharCameraEm(g, { modo: "carta", misturar: 1 });
    });

    await focarCameraEm(g, DURACAO_FOCO_CARTA_MS, { modo: "carta" });

    animando = false;
    fase = "inspecao";
    temBaseIdle = false;
    pedirQuadro();
  }

  /**
   * Quaternion da câmera olhando de `pos` para `alvo` (up mundo).
   * @param {THREE.Vector3} pos
   * @param {THREE.Vector3} alvo
   * @param {THREE.Quaternion} out
   */
  function quaternionOlhando(pos, alvo, out) {
    _mLook.lookAt(pos, alvo, _cima);
    out.setFromRotationMatrix(_mLook);
  }

  /**
   * Mantém o caminho curto no espaço de quaternion (evita volta de 360°).
   * @param {THREE.Quaternion} a
   * @param {THREE.Quaternion} b
   */
  function alinharHemisferioQuaternion(a, b) {
    if (a.dot(b) < 0) b.set(-b.x, -b.y, -b.z, -b.w);
  }

  /**
   * Aplica pose sem OrbitControls.update (ele reescreve o quaternion e gira louco).
   * @param {THREE.Vector3} pos
   * @param {THREE.Vector3} alvo
   * @param {THREE.Quaternion} quat
   */
  function aplicarPoseDireta(pos, alvo, quat) {
    camera.position.copy(pos);
    camera.up.copy(_cima);
    camera.quaternion.copy(quat);
    camera.updateMatrixWorld();
    if (controles) controles.target.copy(alvo);
  }

  /**
   * Sincroniza estado interno do OrbitControls após pose manual.
   */
  function sincronizarOrbitControls() {
    if (!controles) return;
    // update() reconstrói lookAt a partir de position−target; ok no fim da transição
    camera.up.copy(_cima);
    controles.update();
  }

  /**
   * Pose oblíqua olhando o centro (baralho deitado / carta ainda virando).
   * @param {number} dist
   */
  function poseObliquaSobreCentro(dist) {
    _alvoCam.copy(_centro);
    _v.copy(camera.position).sub(_centro);
    _v.y = 0;
    if (_v.lengthSq() < 1e-5) _v.set(0.25, 0, 0.9);
    else _v.normalize();
    _posCam.copy(_centro).addScaledVector(_v, dist * 0.88);
    _posCam.y = _centro.y + dist * 0.5;
  }

  /**
   * Calcula posição/alvo da câmera.
   * Baralho = verso de cima. Carta = sempre a FACE (+Z); o slerp faz costas→frente.
   * @param {THREE.Object3D} obj
   * @param {{ modo?: "carta" | "baralho", obliqua?: boolean }} [opts]
   */
  function calcularPoseFoco(obj, opts = {}) {
    const modo = opts.modo ?? "carta";
    obj.updateMatrixWorld(true);
    obj.getWorldPosition(_centro);
    obj.getWorldQuaternion(_qMundo);
    // Face da carta = +Z (verso = -Z)
    _normal.set(0, 0, 1).applyQuaternion(_qMundo).normalize();

    if (modo === "baralho") {
      poseObliquaSobreCentro(P.cameraDistBaralho ?? 1.55);
      return;
    }

    const halfH = (CARTA_ALTURA * Math.max(0.05, obj.scale.y)) * 0.5;
    const fov = (camera.fov * Math.PI) / 180;
    const folga = P.cartaFocoFolga ?? 1.4;
    const dist = Math.max(1.15, (halfH / Math.tan(fov * 0.5)) * folga);
    _alvoCam.copy(_centro).addScaledVector(_cima, halfH * FRACAO_ALVO_ACIMA_CENTRO);

    // Face ainda no chão (+Z pra baixo): não manda a câmera pro subsolo
    if (opts.obliqua || _normal.y < -0.3) {
      poseObliquaSobreCentro(dist);
      return;
    }

    // Sempre a frente (+Z) — nunca espelha pro verso
    _posCam.copy(_centro).addScaledVector(_normal, dist);
    if (_posCam.y < _centro.y + 0.12) _posCam.y = _centro.y + 0.12;
  }

  /**
   * Segue o centro do objeto a cada quadro via slerp de quaternion.
   * @param {THREE.Object3D} obj
   * @param {{ modo?: "carta" | "baralho", misturar?: number, obliqua?: boolean }} [opts]
   */
  function acompanharCameraEm(obj, opts = {}) {
    if (!controles || !camera.isPerspectiveCamera) return;
    calcularPoseFoco(obj, opts);
    const t = Math.min(1, Math.max(0.05, opts.misturar ?? 0.35));
    const kPos = 0.08 + t * 0.18;
    const kAlvo = 0.14 + t * 0.22;
    const kRot = 0.1 + t * 0.2;

    camera.position.lerp(_posCam, kPos);
    controles.target.lerp(_alvoCam, kAlvo);

    quaternionOlhando(camera.position, controles.target, _qCam1);
    alinharHemisferioQuaternion(camera.quaternion, _qCam1);
    _qCam.copy(camera.quaternion).slerp(_qCam1, kRot);
    aplicarPoseDireta(camera.position, controles.target, _qCam);
  }

  /**
   * Transição suave: lerp de posição/alvo + slerp de orientação.
   * @param {THREE.Object3D} obj
   * @param {number} ms
   * @param {{ modo?: "carta" | "baralho" }} [opts]
   */
  async function focarCameraEm(obj, ms, opts = {}) {
    if (!controles || !camera.isPerspectiveCamera) {
      pedirQuadro();
      return;
    }

    calcularPoseFoco(obj, opts);
    const cam0 = camera.position.clone();
    const alvo0 = controles.target.clone();
    const fimPos = _posCam.clone();
    const fimAlvo = _alvoCam.clone();

    _qCam0.copy(camera.quaternion);
    quaternionOlhando(fimPos, fimAlvo, _qCam1);
    alinharHemisferioQuaternion(_qCam0, _qCam1);

    if (reduzirMovimento || ms <= 0) {
      aplicarPoseDireta(fimPos, fimAlvo, _qCam1);
      sincronizarOrbitControls();
      pedirQuadro();
      return;
    }

    await animar(ms, (e) => {
      camera.position.lerpVectors(cam0, fimPos, e);
      controles.target.lerpVectors(alvo0, fimAlvo, e);
      _qCam.slerpQuaternions(_qCam0, _qCam1, e);
      aplicarPoseDireta(camera.position, controles.target, _qCam);
    });

    aplicarPoseDireta(fimPos, fimAlvo, _qCam1);
    sincronizarOrbitControls();
  }

  function aguardarConfirmacaoInspecao() {
    return new Promise((resolve) => {
      let inicio = null;

      const aoDown = (ev) => {
        inicio = { x: ev.clientX, y: ev.clientY, t: performance.now() };
      };

      const aoUp = (ev) => {
        if (fase !== "inspecao" || !inicio) return;
        const dist = Math.hypot(ev.clientX - inicio.x, ev.clientY - inicio.y);
        const dt = performance.now() - inicio.t;
        inicio = null;
        if (dist > 8 || dt > 600) return;
        limpar();
        resolve();
      };

      const aoTecla = (ev) => {
        if (fase !== "inspecao") return;
        if (ev.key === "Enter" || ev.key === " ") {
          ev.preventDefault();
          limpar();
          resolve();
        }
      };

      const limpar = () => {
        canvas.removeEventListener("pointerdown", aoDown);
        canvas.removeEventListener("pointerup", aoUp);
        document.removeEventListener("keydown", aoTecla);
        canvas.classList.remove("vitrine__canvas--sobre-peca");
      };

      canvas.addEventListener("pointerdown", aoDown);
      canvas.addEventListener("pointerup", aoUp);
      document.addEventListener("keydown", aoTecla);
    });
  }

  /**
   * @param {number} dt
   */
  function atualizar(dt) {
    if (fase === "aguardandoClique" && !animando) {
      const alvo = hoverBaralho ? ESCALA_HOVER_BARALHO : 1;
      const k = reduzirMovimento ? 1 : 1 - Math.exp(-16 * Math.max(0, dt));
      escalaBaralhoMult += (alvo - escalaBaralhoMult) * k;
      idle += dt;
      const pulso = hoverBaralho
        ? 1 + Math.sin(idle * 7) * 0.018
        : 1;
      aplicarEscalaBaralho(escalaBaralhoMult * pulso);
      return true;
    }

    if (
      (fase !== "inspecao" && fase !== "preEncontro") ||
      !cartaAtiva ||
      animando
    ) {
      return false;
    }
    aplicarBalancoIdle(dt);
    if (fase === "preEncontro") zoomCarta.atualizar(dt);
    return true;
  }

  /** Pose da carta parada; o balanço oscila em volta dela (sem deriva). */
  const quatBaseIdle = new THREE.Quaternion();
  let temBaseIdle = false;
  const _qBalanco = new THREE.Quaternion();
  const _eulerBalanco = new THREE.Euler();

  function reiniciarBalancoIdle() {
    if (cartaAtiva) quatBaseIdle.copy(cartaAtiva.grupo.quaternion);
    temBaseIdle = Boolean(cartaAtiva);
    idle = 0;
  }

  /**
   * Guinada + arfagem em frequências distintas: o parallax da face aparece
   * nos dois eixos. Entra suave para não dar tranco ao fim da apresentação.
   * @param {number} dt
   */
  function aplicarBalancoIdle(dt) {
    if (!temBaseIdle) reiniciarBalancoIdle();
    if (reduzirMovimento) return;
    idle += Math.min(dt, 0.1);
    const entrada = Math.min(1, idle / 0.8);
    const k = entrada * entrada * (3 - 2 * entrada);
    _eulerBalanco.set(
      Math.sin(idle * 0.83) * BALANCO_ARFAGEM * k,
      Math.sin(idle * 1.17) * BALANCO_GUINADA * k,
      0,
    );
    _qBalanco.setFromEuler(_eulerBalanco);
    cartaAtiva.grupo.quaternion.copy(quatBaseIdle).multiply(_qBalanco);
  }

  let destruido = false;

  function destruir() {
    if (destruido) return;
    destruido = true;
    zoomCarta.destruir();
    fase = "fim";
    limparAlvos();
    if (cartaAtiva) {
      raiz.remove(cartaAtiva.grupo);
      cartaAtiva.destruir();
      cartaAtiva = null;
    }
    if (pilha) {
      ancoraBaralho.remove(pilha.grupo);
      pilha.destruir();
      pilha = null;
    }
    if (texturaVerso) {
      texturaVerso.dispose();
      texturaVerso = null;
    }
    cena.remove(raiz);
    canvas.classList.remove("vitrine__canvas--sobre-peca");
    pedirQuadro();
  }

  /**
   * Reencontro: carta residual sobe do tile para inspeção (sem baralho).
   */
  async function apresentarResiduo() {
    cena.add(raiz);
    ancoraBaralho.visible = false;
    texturaVerso = await criarTexturaVerso(FUNDO_BARALHO_SAVANNAH);
    const face = await criarFaceCarta(carta);
    cartaAtiva = criarPecaCarta(face, texturaVerso);
    marcarClicavel(cartaAtiva.mesh, ID_CLIQUE_CARTA);

    const g = cartaAtiva.grupo;
    raiz.add(g);
    // Mesma pose do residual: deitada com a face (+Z) para cima, já revelada
    g.position.set(0.1, 0.02, 0.08);
    g.rotation.set(-Math.PI / 2, 0, 0.08);
    g.scale.setScalar(escalaDeck * 0.92);
    _q0.copy(g.quaternion);
    const s0 = g.scale.x;
    const s1 = escalaCarta;

    const localFim = new THREE.Vector3(0.08, 0.42, 0.28);
    const mundoFim = raiz.localToWorld(localFim.clone());
    const matLook = new THREE.Matrix4().lookAt(
      mundoFim,
      camera.position,
      new THREE.Vector3(0, 1, 0),
    );
    _q1.setFromRotationMatrix(matLook);
    _q1.multiply(
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI),
    );
    const qRaiz = new THREE.Quaternion();
    raiz.getWorldQuaternion(qRaiz);
    _q1.premultiply(qRaiz.clone().invert());

    const pos0 = g.position.clone();
    fase = "comprando";
    animando = true;

    await animar(DURACAO_COMPRA_MS, (e) => {
      const arco = Math.sin(e * Math.PI) * 0.22;
      g.position.set(
        pos0.x + (localFim.x - pos0.x) * e,
        pos0.y + (localFim.y - pos0.y) * e + arco,
        pos0.z + (localFim.z - pos0.z) * e,
      );
      _q.slerpQuaternions(_q0, _q1, e);
      g.quaternion.copy(_q);
      g.scale.setScalar(s0 + (s1 - s0) * e);
      // Face para cima no começo: seguir a normal levaria a câmera para cima da carta
      acompanharCameraEm(g, {
        modo: "carta",
        misturar: e,
        obliqua: e < FRACAO_SUBIDA_OBLIQUA,
      });
    });

    g.position.copy(localFim);
    g.quaternion.copy(_q1);
    g.scale.setScalar(s1);
    await focarCameraEm(g, DURACAO_FOCO_CARTA_MS, { modo: "carta" });
    animando = false;
    fase = "inspecao";
    temBaseIdle = false;
    pedirQuadro();
  }

  /**
   * Compra/apresenta a carta e fica em pré-encontro (carta no tile).
   * Quem chama decide quando destruir e abrir a luta (botão Encounter).
   */
  async function executar() {
    if (pularBaralho) {
      await apresentarResiduo();
    } else {
      await preparar();
      if (automatico) {
        await new Promise((r) => setTimeout(r, reduzirMovimento ? 0 : ESPERA_COMPRA_AUTO_MS));
      } else {
        await aguardarCliqueNoBaralho();
      }
      await comprarEApresentar();
    }
    fase = "preEncontro";
    canvas.classList.remove("vitrine__canvas--sobre-peca");
    if (!automatico) zoomCarta.ativar();
    pedirQuadro();
  }

  /**
   * Desfaz zoom/pan da inspeção antes de seguir para a luta.
   * @returns {Promise<void>}
   */
  function restaurarVista() {
    return destruido ? Promise.resolve() : zoomCarta.restaurar();
  }

  return Object.freeze({
    executar,
    atualizar,
    restaurarVista,
    destruir,
    get fase() {
      return fase;
    },
  });
}
