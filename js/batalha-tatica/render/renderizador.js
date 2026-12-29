import { chaveCelula } from "../utilitarios.js";
import { criarRenderizador2d } from "./renderizador-2d.js";
import { criarRenderizador3d } from "./render-3d/criar-renderizador-3d.js";

/**
 * Fachada do renderizador tático.
 * @param {HTMLCanvasElement} canvas
 * @param {{ modo?: "2d" | "3d" }} [opcoes]
 */
export function criarRenderizador(canvas, opcoes = {}) {
  let modoAtual = opcoes.modo === "3d" ? "3d" : "2d";
  /** @type {ReturnType<typeof criarRenderizador2d> | ReturnType<typeof criarRenderizador3d>} */
  let ativo =
    modoAtual === "3d"
      ? criarRenderizador3d(canvas)
      : criarRenderizador2d(canvas);

  /**
   * Troca 2D ↔ 3D reusando o mesmo canvas (WebGL e 2D não compartilham contexto:
   * recria o elemento canvas no mesmo lugar do DOM).
   * @param {"2d" | "3d"} modo
   * @returns {HTMLCanvasElement} canvas ativo (pode ser novo)
   */
  function trocarModo(modo) {
    const alvo = modo === "3d" ? "3d" : "2d";
    if (alvo === modoAtual) return ativo.canvas || canvas;

    const pai = canvas.parentElement;
    const classe = canvas.className;
    const estilo = canvas.getAttribute("style");
    ativo.dispose?.();

    const novo = document.createElement("canvas");
    novo.className = classe;
    if (estilo) novo.setAttribute("style", estilo);
    if (pai) pai.replaceChild(novo, canvas);
    canvas = novo;

    ativo =
      alvo === "3d" ? criarRenderizador3d(canvas) : criarRenderizador2d(canvas);
    modoAtual = alvo;
    return canvas;
  }

  /** Proxy estável: motor/entrada/diretor guardam esta referência. */
  const fachada = {
    get modo() {
      return modoAtual;
    },
    get canvas() {
      return canvas;
    },
    trocarModo,
    dispose() {
      ativo.dispose?.();
    },
    organizar(...a) {
      return ativo.organizar(...a);
    },
    reconstruirTerreno(...a) {
      return ativo.reconstruirTerreno?.(...a);
    },
    pan(...a) {
      return ativo.pan(...a);
    },
    panTeclado(...a) {
      return ativo.panTeclado?.(...a);
    },
    seguirUnidade(...a) {
      return ativo.seguirUnidade?.(...a);
    },
    orbitar(...a) {
      return ativo.orbitar?.(...a);
    },
    panPara(...a) {
      return ativo.panPara(...a);
    },
    focarSuave(...a) {
      return ativo.focarSuave(...a);
    },
    enquadrarSuave(...a) {
      return ativo.enquadrarSuave(...a);
    },
    cancelarFocoCamera(...a) {
      return ativo.cancelarFocoCamera?.(...a);
    },
    definirZoomSuave(...a) {
      return ativo.definirZoomSuave(...a);
    },
    cancelarZoomSuave(...a) {
      return ativo.cancelarZoomSuave?.(...a);
    },
    definirAoZoomMudou(...a) {
      return ativo.definirAoZoomMudou?.(...a);
    },
    zoomPorRoda(...a) {
      return ativo.zoomPorRoda?.(...a);
    },
    telaParaCelula(...a) {
      return ativo.telaParaCelula(...a);
    },
    celulaParaTela(...a) {
      return ativo.celulaParaTela(...a);
    },
    desenhar(...a) {
      return ativo.desenhar(...a);
    },
    snapVisual(...a) {
      return ativo.snapVisual(...a);
    },
    sincronizarComEstado(...a) {
      return ativo.sincronizarComEstado?.(...a);
    },
    definirPosicaoVisual(...a) {
      return ativo.definirPosicaoVisual(...a);
    },
    obterPosicaoVisual(...a) {
      return ativo.obterPosicaoVisual(...a);
    },
    definirEscalaUnidade(...a) {
      return ativo.definirEscalaUnidade(...a);
    },
    definirAlphaUnidade(...a) {
      return ativo.definirAlphaUnidade(...a);
    },
    definirSpriteVisual(...a) {
      return ativo.definirSpriteVisual(...a);
    },
    definirOffsetVisual(...a) {
      return ativo.definirOffsetVisual(...a);
    },
    definirRotacaoUnidade(...a) {
      return ativo.definirRotacaoUnidade(...a);
    },
    definirPropCena(...a) {
      return ativo.definirPropCena(...a);
    },
    limparPropsCena(...a) {
      return ativo.limparPropsCena?.(...a);
    },
    definirPortal(...a) {
      return ativo.definirPortal(...a);
    },
    definirMiniPortais(...a) {
      return ativo.definirMiniPortais?.(...a);
    },
    definirYaw(...a) {
      return ativo.definirYaw?.(...a);
    },
    definirYawSuave(...a) {
      return ativo.definirYawSuave?.(...a);
    },
    definirProjecao(...a) {
      return ativo.definirProjecao?.(...a);
    },
    definirProjecaoSuave(...a) {
      return ativo.definirProjecaoSuave?.(...a);
    },
    definirCamadaCamera(...a) {
      return ativo.definirCamadaCamera?.(...a);
    },
    definirCamadaCameraSuave(...a) {
      return ativo.definirCamadaCameraSuave?.(...a);
    },
    travarUnidade(...a) {
      return ativo.travarUnidade(...a);
    },
    destravarUnidade(...a) {
      return ativo.destravarUnidade(...a);
    },
    limparTravas(...a) {
      return ativo.limparTravas?.(...a);
    },
    adicionarEfeito(...a) {
      return ativo.adicionarEfeito(...a);
    },
    limparEfeitos(...a) {
      return ativo.limparEfeitos?.(...a);
    },
    tremer(...a) {
      return ativo.tremer(...a);
    },
    get tamanhoCelula() {
      return ativo.tamanhoCelula;
    },
    get zoom() {
      return ativo.zoom;
    },
    get camera() {
      return ativo.camera;
    },
    get yaw() {
      return ativo.yaw;
    },
  };

  return fachada;
}

export { chaveCelula };
