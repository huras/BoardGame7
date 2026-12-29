import * as THREE from "three";
import {
  NOS_MAPA_MUNDO,
  noEstaDesbloqueado,
  posicaoMundoDaGrade,
  vizinhos,
} from "../dados/mapa-mundo.js";
import { montarDecoracaoTabuleiro } from "./decoracao-tabuleiro.js";

const ZOOM_MIN = 4.2;
const ZOOM_MAX = 16;
const ZOOM_PADRAO = 9.2;
const PITCH_MIN = 0.28;
const PITCH_MAX = 1.15;
const PAN_LIMITE = 5.5;
const ARRASTE_CLICK_PX = 6;

/**
 * Presenter do tabuleiro 3D (tiles de estágio).
 * @param {HTMLElement} raiz
 */
export function criarPresenterMapa3d(raiz) {
  const camada = document.createElement("div");
  camada.className = "bt-mapa-mundo bt-mapa-mundo-3d";
  camada.hidden = true;
  camada.setAttribute("aria-hidden", "true");
  camada.innerHTML = `
    <canvas class="bt-mapa-mundo-canvas" data-canvas></canvas>
    <div class="bt-mapa-mundo-ui">
      <p class="bt-mapa-mundo-titulo">Tabuleiro</p>
      <p class="bt-mapa-mundo-dica" data-dica>Escolha um estágio · scroll zoom · arrastar pan</p>
      <div class="bt-mapa-mundo-acoes">
        <button type="button" class="bt-botao primario" data-confirmar>Viajar</button>
      </div>
    </div>
  `;
  raiz.appendChild(camada);

  const canvas = /** @type {HTMLCanvasElement} */ (
    camada.querySelector("[data-canvas]")
  );
  const elDica = camada.querySelector("[data-dica]");
  const botaoConfirmar = camada.querySelector("[data-confirmar]");

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.setClearColor(0x0a1218, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const cena = new THREE.Scene();
  cena.fog = new THREE.FogExp2(0x0a1218, 0.018);

  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 80);

  const alvo = new THREE.Vector3(0, 0.12, 0);
  let distancia = ZOOM_PADRAO;
  let yaw = 0.35;
  let pitch = 0.72;

  function aplicarCamera() {
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    camera.position.set(
      alvo.x + distancia * cp * sy,
      alvo.y + distancia * sp,
      alvo.z + distancia * cp * cy,
    );
    camera.lookAt(alvo);
  }
  aplicarCamera();

  const hemi = new THREE.HemisphereLight(0xc8d8f0, 0x3a2a18, 0.7);
  cena.add(hemi);
  const sol = new THREE.DirectionalLight(0xfff0d8, 1.25);
  sol.position.set(4, 12, 6);
  sol.castShadow = true;
  sol.shadow.mapSize.set(1024, 1024);
  sol.shadow.camera.near = 2;
  sol.shadow.camera.far = 36;
  sol.shadow.camera.left = -10;
  sol.shadow.camera.right = 10;
  sol.shadow.camera.top = 10;
  sol.shadow.camera.bottom = -10;
  cena.add(sol);
  cena.add(new THREE.AmbientLight(0x405060, 0.35));

  const luzFoco = new THREE.PointLight(0xfff0a0, 0.45, 5, 2);
  luzFoco.position.set(0, 2.2, 0);
  cena.add(luzFoco);

  const decor = montarDecoracaoTabuleiro();
  cena.add(decor.grupo);
  const tilePorNoId = decor.tilePorNoId;

  /** @type {import("../dados/mapa-mundo.js").NoMapaMundo | null} */
  let noAtual = null;
  /** @type {import("../exploracao/mundo.js").ProgressoMundo | null} */
  let progresso = null;
  /** @type {null | ((id: string) => void)} */
  let cbSelecionar = null;
  /** @type {null | ((id: string) => void)} */
  let cbConfirmar = null;
  let visivel = false;
  let raf = 0;
  const clock = new THREE.Clock();
  const raycaster = new THREE.Raycaster();
  const ponteiro = new THREE.Vector2();

  /** @type {"idle" | "orbit" | "pan"} */
  let gesto = "idle";
  let ponteiroId = -1;
  let ultimoX = 0;
  let ultimoY = 0;
  let inicioX = 0;
  let inicioY = 0;
  let moveuArraste = false;

  function clampPan() {
    alvo.x = Math.max(-PAN_LIMITE, Math.min(PAN_LIMITE, alvo.x));
    alvo.z = Math.max(-PAN_LIMITE, Math.min(PAN_LIMITE, alvo.z));
  }

  function resize() {
    const rect = camada.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width));
    const h = Math.max(1, Math.floor(rect.height));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function atualizarTiles() {
    for (const no of NOS_MAPA_MUNDO) {
      const g = tilePorNoId.get(no.id);
      if (!g) continue;
      const livre = progresso ? noEstaDesbloqueado(progresso, no) : false;
      const selecionada = noAtual?.id === no.id;
      const mat = /** @type {THREE.MeshStandardMaterial | undefined} */ (
        g.userData.matTopo
      );
      if (mat) {
        mat.color.setHex(livre ? 0xffffff : 0x555555);
        mat.emissive.setHex(selecionada ? 0x332208 : 0x000000);
        mat.emissiveIntensity = selecionada ? 0.22 : 0;
      }
      if (g.userData.anelSel) g.userData.anelSel.visible = selecionada;
      if (g.userData.pinoAtual) {
        g.userData.pinoAtual.visible = selecionada;
      }
      const yAlvo = (g.userData.yBase || 0.02) + (selecionada ? 0.08 : 0);
      g.position.y += (yAlvo - g.position.y) * 0.18;
    }
    if (noAtual) {
      const p = posicaoMundoDaGrade(noAtual.pos.col, noAtual.pos.row);
      luzFoco.position.set(p.x, 2.4, p.z);
      luzFoco.intensity = 0.65;
    } else {
      luzFoco.intensity = 0.12;
    }
  }

  function frame() {
    if (!visivel) return;
    const t = clock.getElapsedTime();
    aplicarCamera();

    for (const g of tilePorNoId.values()) {
      const pino = g.userData.pinoAtual;
      if (pino?.visible) {
        pino.rotation.y = t * 1.2;
        pino.position.y = 0.46 + Math.sin(t * 2.2) * 0.04;
      }
    }
    atualizarTiles();
    renderer.render(cena, camera);
    raf = requestAnimationFrame(frame);
  }

  function pick(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    ponteiro.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ponteiro.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ponteiro, camera);
    const objs = [];
    for (const g of tilePorNoId.values()) g.traverse((o) => objs.push(o));
    const hits = raycaster.intersectObjects(objs, false);
    for (const h of hits) {
      let o = h.object;
      while (o && !o.userData?.noId) o = o.parent;
      if (o?.userData?.noId) {
        return NOS_MAPA_MUNDO.find((n) => n.id === o.userData.noId) || null;
      }
    }
    return null;
  }

  function selecionarNo(no) {
    if (!no) return;
    if (progresso && !noEstaDesbloqueado(progresso, no)) return;
    noAtual = no;
    cbSelecionar?.(no.id);
    if (elDica) {
      elDica.textContent = `${no.rotulo} · Enter confirma · scroll zoom · arrastar pan`;
    }
  }

  /**
   * @param {PointerEvent} ev
   */
  function aoPointerDown(ev) {
    if (!visivel) return;
    if (ev.button !== 0 && ev.button !== 1 && ev.button !== 2) return;
    canvas.setPointerCapture?.(ev.pointerId);
    ponteiroId = ev.pointerId;
    ultimoX = ev.clientX;
    ultimoY = ev.clientY;
    inicioX = ev.clientX;
    inicioY = ev.clientY;
    moveuArraste = false;
    // Esquerdo e botão do meio (scroll drag) = pan; direito / shift = órbita
    gesto = ev.button === 2 || ev.shiftKey ? "orbit" : "pan";
    canvas.classList.toggle("esta-arrastando", true);
  }

  /**
   * @param {PointerEvent} ev
   */
  function aoPointerMove(ev) {
    if (!visivel || ponteiroId !== ev.pointerId || gesto === "idle") return;
    const dx = ev.clientX - ultimoX;
    const dy = ev.clientY - ultimoY;
    ultimoX = ev.clientX;
    ultimoY = ev.clientY;
    if (
      Math.hypot(ev.clientX - inicioX, ev.clientY - inicioY) > ARRASTE_CLICK_PX
    ) {
      moveuArraste = true;
    }
    if (gesto === "orbit") {
      yaw -= dx * 0.0055;
      pitch = Math.max(
        PITCH_MIN,
        Math.min(PITCH_MAX, pitch + dy * 0.0042),
      );
    } else if (gesto === "pan") {
      const escala = distancia * 0.0018;
      const rightX = Math.cos(yaw);
      const rightZ = -Math.sin(yaw);
      const fwdX = Math.sin(yaw);
      const fwdZ = Math.cos(yaw);
      // Arrastar o tabuleiro: mouse desce → tabuleiro acompanha pra baixo
      alvo.x -= rightX * dx * escala + fwdX * dy * escala;
      alvo.z -= rightZ * dx * escala + fwdZ * dy * escala;
      clampPan();
    }
  }

  /**
   * @param {PointerEvent} ev
   */
  function aoPointerUp(ev) {
    if (ponteiroId !== ev.pointerId) return;
    const foiClick = !moveuArraste && gesto === "pan" && ev.button === 0;
    gesto = "idle";
    ponteiroId = -1;
    canvas.classList.remove("esta-arrastando");
    try {
      canvas.releasePointerCapture?.(ev.pointerId);
    } catch {
      /* ignore */
    }
    if (foiClick) {
      selecionarNo(pick(ev.clientX, ev.clientY));
    }
  }

  /**
   * @param {WheelEvent} ev
   */
  function aoWheel(ev) {
    if (!visivel) return;
    ev.preventDefault();
    const fator = Math.exp(ev.deltaY * 0.00115);
    distancia = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, distancia * fator));
  }

  function aoContextMenu(ev) {
    ev.preventDefault();
  }

  function aoTecla(ev) {
    if (!visivel || !noAtual) return;
    if (ev.key === "Enter") {
      ev.preventDefault();
      cbConfirmar?.(noAtual.id);
      return;
    }
    if (ev.key === "ArrowRight" || ev.key === "ArrowLeft") {
      ev.preventDefault();
      const lista = vizinhos(noAtual.id).filter((id) => {
        const n = NOS_MAPA_MUNDO.find((x) => x.id === id);
        return n && (!progresso || noEstaDesbloqueado(progresso, n));
      });
      if (!lista.length) return;
      const prefer =
        lista.find((id) => {
          const n = NOS_MAPA_MUNDO.find((x) => x.id === id);
          if (!n || !noAtual) return false;
          return ev.key === "ArrowRight"
            ? n.pos.col >= noAtual.pos.col
            : n.pos.col <= noAtual.pos.col;
        }) || lista[0];
      selecionarNo(NOS_MAPA_MUNDO.find((n) => n.id === prefer) || noAtual);
    }
  }

  botaoConfirmar?.addEventListener("click", () => {
    if (noAtual) cbConfirmar?.(noAtual.id);
  });
  canvas.addEventListener("pointerdown", aoPointerDown);
  canvas.addEventListener("pointermove", aoPointerMove);
  canvas.addEventListener("pointerup", aoPointerUp);
  canvas.addEventListener("pointercancel", aoPointerUp);
  canvas.addEventListener("wheel", aoWheel, { passive: false });
  canvas.addEventListener("contextmenu", aoContextMenu);

  return {
    id: "3d",
    montar() {
      camada.hidden = false;
      camada.setAttribute("aria-hidden", "false");
      camada.classList.add("esta-visivel");
      visivel = true;
      distancia = ZOOM_PADRAO;
      yaw = 0.35;
      pitch = 0.72;
      alvo.set(0, 0.12, 0);
      aplicarCamera();
      resize();
      clock.start();
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(frame);
      window.addEventListener("resize", resize);
      window.addEventListener("keydown", aoTecla, true);
    },
    desmontar() {
      visivel = false;
      gesto = "idle";
      cancelAnimationFrame(raf);
      camada.classList.remove("esta-visivel");
      camada.hidden = true;
      camada.setAttribute("aria-hidden", "true");
      canvas.classList.remove("esta-arrastando");
      window.removeEventListener("resize", resize);
      window.removeEventListener("keydown", aoTecla, true);
    },
    definirEstado(estado) {
      progresso = estado.progresso;
      noAtual =
        NOS_MAPA_MUNDO.find((n) => n.id === estado.noAtualId) ||
        NOS_MAPA_MUNDO[0];
      if (elDica && noAtual) {
        elDica.textContent = `${noAtual.rotulo} · Enter confirma · scroll zoom · arrastar pan`;
      }
      atualizarTiles();
    },
    aoSelecionarNo(cb) {
      cbSelecionar = cb;
    },
    aoConfirmar(cb) {
      cbConfirmar = cb;
    },
    animarFocoNo() {
      return Promise.resolve();
    },
    dispose() {
      this.desmontar();
      decor.dispose();
      renderer.dispose();
      camada.remove();
    },
  };
}
