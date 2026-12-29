import { criarDesenhoMinimapa } from "./desenho-minimapa.js";
import { LIMITES_RAIO, enquadrar } from "./geometria-minimapa.js";

/** Folga (px CSS) entre o disco desenhado e a borda do canvas. */
const MARGEM = 3;
/** Rapidez (1/s) com que o zoom acompanha a sala nova. */
const RAPIDEZ_ZOOM = 5;
/** Quantização da pose para decidir se o quadro muda: 5 cm e ~0,5°. */
const PASSO_POSICAO = 20;
const PASSO_ANGULO = 115;

/**
 * Minimapa do canto superior esquerdo: disco que gira com a câmera, sala atual em destaque e o
 * nome da sala, que abre o mapa completo. Só redesenha quando algo visível mudou.
 * @param {HTMLElement | null} pai
 * @param {ReturnType<typeof import("../mapa/estado-mapa.js").criarEstadoMapa>} estado
 * @param {() => void} aoAbrir
 */
export function criarHudMinimapa(pai, estado, aoAbrir) {
  const raiz = document.createElement("section");
  raiz.className = "terceira-pessoa__minimapa";
  raiz.setAttribute("aria-label", "Minimapa");
  raiz.hidden = true;
  raiz.innerHTML = `
    <div class="terceira-pessoa__minimapa-disco">
      <canvas class="terceira-pessoa__minimapa-canvas" aria-hidden="true"></canvas>
    </div>
    <button type="button" class="terceira-pessoa__minimapa-sala" title="Abrir mapa (M)" aria-keyshortcuts="M">
      <span class="terceira-pessoa__minimapa-nome" aria-live="polite"></span>
      <kbd class="terceira-pessoa__minimapa-tecla" aria-hidden="true">M</kbd>
    </button>`;
  pai?.append(raiz);
  const canvas = raiz.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const botao = raiz.querySelector(".terceira-pessoa__minimapa-sala");
  const rotuloSala = raiz.querySelector(".terceira-pessoa__minimapa-nome");
  botao.addEventListener("click", () => {
    botao.blur();
    aoAbrir();
  });
  botao.addEventListener("keydown", (ev) => {
    if (ev.code === "Space" || ev.code === "Enter") ev.stopPropagation();
  });

  let lado = 0;
  let sujo = true;
  const observador = new ResizeObserver(([entrada]) => {
    lado = entrada.contentRect.width;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const px = Math.round(lado * dpr);
    if (canvas.width !== px) {
      canvas.width = px;
      canvas.height = px;
    }
    sujo = true;
  });
  observador.observe(canvas);

  let desenho = null;
  let raio = LIMITES_RAIO.min;
  let raioAlvo = LIMITES_RAIO.min;
  const ultima = { x: NaN, z: NaN, angulo: NaN, rumo: NaN, raio: NaN, marcos: NaN, alfinete: null };
  const quadro = { x: 0, z: 0, fx: 0, fz: -1, rumo: 0, escala: 1, raioPx: 1, dpr: 1, centro: 0, tempo: 0, salaAtual: null, marcos: [], inimigas: estado.inimigas, alfinete: null };

  const escrito = new Map();
  function escrever(chave, valor, aplicar) {
    if (escrito.get(chave) === valor) return;
    escrito.set(chave, valor);
    aplicar(valor);
  }

  function assinaturaMarcos(marcos) {
    let s = marcos.length;
    for (const mk of marcos) s += Math.round(mk.x * 10) * 3 + Math.round(mk.z * 10) * 7 + (mk.ativo ? 100003 : 0);
    return s;
  }

  return {
    definirPlanta(camada) {
      desenho = camada ? criarDesenhoMinimapa(estado.planta, camada) : null;
      raio = raioAlvo = LIMITES_RAIO.min;
      botao.hidden = true;
      escrito.delete("sala");
      sujo = true;
    },
    aoMudarNevoa() {
      sujo = true;
    },
    atualizar(dt, mudouSala, oculto = false) {
      const visivel = estado.ativo && desenho !== null && !oculto;
      escrever("visivel", visivel, (v) => {
        raiz.hidden = !v;
        sujo = true;
      });
      if (mudouSala) {
        raioAlvo = enquadrar(estado.salaPorId.get(estado.salaAtual) ?? null);
        sujo = true;
      }
      if (!visivel) return;
      const sala = estado.salaPorId.get(estado.salaAtual);
      escrever("sala", sala?.nome ?? estado.titulo, (v) => {
        rotuloSala.textContent = v;
        botao.hidden = !v;
      });
      if (lado === 0) return;

      raio += (raioAlvo - raio) * (1 - Math.exp(-RAPIDEZ_ZOOM * dt));
      if (Math.abs(raioAlvo - raio) < 0.01) raio = raioAlvo;

      const pose = estado.pose;
      const qx = Math.round(pose.x * PASSO_POSICAO);
      const qz = Math.round(pose.z * PASSO_POSICAO);
      const qa = Math.round(Math.atan2(pose.fx, pose.fz) * PASSO_ANGULO);
      const qr = Math.round(pose.rumo * PASSO_ANGULO);
      const qRaio = Math.round(raio * 100);
      const qm = assinaturaMarcos(estado.marcos);
      const mudou = qx !== ultima.x || qz !== ultima.z || qa !== ultima.angulo || qr !== ultima.rumo || qRaio !== ultima.raio || qm !== ultima.marcos || estado.alfinete !== ultima.alfinete;
      const animado = estado.inimigas.total > 0 || desenho.portaAnimada();
      if (!sujo && !mudou && !animado) return;
      sujo = false;
      Object.assign(ultima, { x: qx, z: qz, angulo: qa, rumo: qr, raio: qRaio, marcos: qm, alfinete: estado.alfinete });

      const raioPx = lado / 2 - MARGEM;
      Object.assign(quadro, pose, {
        raioPx,
        escala: raioPx / raio,
        dpr: canvas.width / lado,
        centro: canvas.width / 2,
        tempo: estado.tempo,
        salaAtual: estado.salaAtual,
        marcos: estado.marcos,
        alfinete: estado.alfinete,
      });
      desenho.desenhar(ctx, quadro);
    },
    liberar() {
      observador.disconnect();
      raiz.remove();
    },
  };
}
