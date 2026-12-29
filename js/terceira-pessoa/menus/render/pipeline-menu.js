import * as THREE from "three";
import { criarPosProcessoMenu } from "./pos-processo-menu.js";

/** Dono do renderizador do menu: tamanho, qualidade e pós-processo da cena ligada. */
export function criarPipelineMenu(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", stencil: false });
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.autoClear = false;

  let qualidade = null;
  let menu = null;
  let pos = null;
  const tamanho = new THREE.Vector2();

  function redimensionar() {
    if (!qualidade) return;
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const dpr = window.devicePixelRatio || 1;
    renderer.setPixelRatio(qualidade.pixelRatio < 1 ? qualidade.pixelRatio : Math.min(dpr, qualidade.pixelRatio));
    renderer.setSize(w, h, false);
    if (!menu) return;
    const aspecto = w / h;
    menu.camera.aspect = aspecto;
    menu.redimensionar?.(aspecto);
    menu.camera.updateProjectionMatrix();
    renderer.getDrawingBufferSize(tamanho);
    pos.redimensionar(tamanho.x, tamanho.y);
  }

  function renderizar(dt) {
    if (menu) pos.renderizar(dt, menu.exposicao ?? 1);
  }

  function desligar() {
    pos?.liberar();
    pos = null;
    menu = null;
  }

  return {
    renderer,
    preparar(q) {
      qualidade = q;
      renderer.shadowMap.enabled = q.sombra > 0;
      redimensionar();
    },
    ligar(cenaMenu) {
      desligar();
      menu = cenaMenu;
      pos = criarPosProcessoMenu(renderer, menu.cena, menu.camera, menu.posProcesso ?? {}, qualidade);
      redimensionar();
    },
    /** Compila os shaders antes de revelar a cena. */
    async aquecer() {
      if (!menu) return;
      renderer.setRenderTarget(pos.alvo);
      await renderer.compileAsync(menu.cena, menu.camera);
      renderer.setRenderTarget(null);
      renderizar(0);
    },
    redimensionar,
    renderizar,
    desligar,
    liberar() {
      desligar();
      renderer.dispose();
    },
  };
}
