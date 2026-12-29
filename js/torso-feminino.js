import { CAMINHO_BIND } from "./torso-feminino/ancoras-bind.js";
import { clamparParams, criarParamsPadrao } from "./torso-feminino/params.js";
import { criarRenderizadorCanvas } from "./torso-feminino/renderizador-canvas.js";
import {
  montarControles,
  obterPreset,
  sincronizarControles,
} from "./torso-feminino/controles.js";

const canvas = document.querySelector("[data-canvas-torso]");
const cena = document.querySelector(".torso-feminino__cena");
const painel = document.querySelector("[data-painel-controles]");
const elMeta = document.querySelector("[data-meta]");

if (!(canvas instanceof HTMLCanvasElement) || !cena || !painel) {
  throw new Error("Markup do torso-feminino incompleto");
}

const render = criarRenderizadorCanvas(canvas);

const estado = {
  params: criarParamsPadrao(),
  sujo: true,
  raf: 0,
  ultimoBuildMs: 0,
  pronto: false,
};

function medirCena() {
  const rect = cena.getBoundingClientRect();
  const dpr = Math.min(2.25, window.devicePixelRatio || 1);
  render.redimensionar(rect.width, rect.height, dpr);
}

function redesenhar() {
  const t0 = performance.now();
  medirCena();
  render.desenhar(estado.params);
  estado.ultimoBuildMs = performance.now() - t0;
  estado.sujo = false;
  if (elMeta) {
    elMeta.textContent = estado.pronto
      ? `${estado.ultimoBuildMs.toFixed(2)} ms · ${render.ultimoModo}`
      : "Carregando pintura…";
  }
}

function laço() {
  estado.raf = requestAnimationFrame(laço);
  if (estado.sujo) redesenhar();
}

function marcarSujo() {
  estado.sujo = true;
}

function aplicarMudanca(chave, valor) {
  if (chave === "__preset") {
    const patch = obterPreset(valor);
    if (patch) {
      estado.params = clamparParams({ ...estado.params, ...patch });
      sincronizarControles(painel, estado.params);
      marcarSujo();
    }
    return;
  }
  estado.params = clamparParams({ ...estado.params, [chave]: valor });
  marcarSujo();
}

function carregarBind() {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Falha ao carregar ${CAMINHO_BIND}`));
    img.src = CAMINHO_BIND;
  });
}

montarControles(painel, estado.params, aplicarMudanca);
medirCena();
redesenhar();
estado.raf = requestAnimationFrame(laço);

carregarBind()
  .then((img) => {
    render.definirTexturaBind(img);
    estado.pronto = true;
    marcarSujo();
  })
  .catch((err) => {
    console.error(err);
    if (elMeta) elMeta.textContent = String(err.message || err);
  });

const ro = new ResizeObserver(() => marcarSujo());
ro.observe(cena);

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") marcarSujo();
});
