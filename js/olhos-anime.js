import { criarMotorOlhar } from "./olhos-anime/motor-olhar.js";
import { criarMotorPiscar } from "./olhos-anime/motor-piscar.js";
import { desenharParOlhos } from "./olhos-anime/renderizador-olho.js";

const canvas = document.querySelector("[data-canvas-olhos]");
const ctx = canvas.getContext("2d", { alpha: false, desynchronized: true });

const elIntervalo = document.querySelector("[data-intervalo]");
const elIntervaloValor = document.querySelector("[data-intervalo-valor]");
const elVelocidade = document.querySelector("[data-velocidade]");
const elVelocidadeValor = document.querySelector("[data-velocidade-valor]");
const elAbertura = document.querySelector("[data-abertura]");
const elAberturaValor = document.querySelector("[data-abertura-valor]");
const elTema = document.querySelector("[data-tema]");
const elSeguir = document.querySelector("[data-seguir-ponteiro]");
const elSaccades = document.querySelector("[data-saccades]");
const elCilios = document.querySelector("[data-cilios]");
const elBrilhos = document.querySelector("[data-brilhos]");
const elFps = document.querySelector("[data-fps]");
const btnPiscar = document.querySelector("[data-piscar]");
const btnDuplo = document.querySelector("[data-duplo]");

const reduzirMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const motorPiscar = criarMotorPiscar({
  intervaloMedio: Number(elIntervalo.value),
  velocidade: Number(elVelocidade.value),
});

const motorOlhar = criarMotorOlhar({
  seguirPonteiro: elSeguir.checked,
  saccades: elSaccades.checked && !reduzirMotion.matches,
});

const cena = {
  tema: elTema.value,
  cilios: elCilios.checked,
  brilhos: elBrilhos.checked,
  aberturaBase: Number(elAbertura.value),
  larguraLogica: 0,
  alturaLogica: 0,
  dpr: 1,
  visivel: true,
};

let ultimoTs = 0;
let frames = 0;
let acumFps = 0;
let idRaf = 0;

function redimensionar() {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const w = Math.max(1, Math.floor(rect.width));
  const h = Math.max(1, Math.floor(rect.height));
  cena.larguraLogica = w;
  cena.alturaLogica = h;
  cena.dpr = dpr;
  canvas.width = Math.floor(w * dpr);
  canvas.height = Math.floor(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function limparFundo() {
  const g = ctx.createLinearGradient(0, 0, 0, cena.alturaLogica);
  g.addColorStop(0, "#f4f2f6");
  g.addColorStop(0.55, "#ebe6ef");
  g.addColorStop(1, "#e2dce8");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, cena.larguraLogica, cena.alturaLogica);
}

function quadro(ts) {
  idRaf = requestAnimationFrame(quadro);
  if (!cena.visivel) {
    ultimoTs = ts;
    return;
  }

  const dt = ultimoTs ? Math.min(0.05, (ts - ultimoTs) / 1000) : 0.016;
  ultimoTs = ts;

  frames += 1;
  acumFps += dt;
  if (acumFps >= 0.5) {
    const fps = Math.round(frames / acumFps);
    elFps.textContent = `${fps} fps · dpr ${cena.dpr.toFixed(2)}`;
    frames = 0;
    acumFps = 0;
  }

  const aberturas = reduzirMotion.matches
    ? { esquerda: 1, direita: 1 }
    : motorPiscar.atualizar(dt);
  const olhar = motorOlhar.atualizar(dt);

  limparFundo();
  desenharParOlhos(ctx, cena.larguraLogica, cena.alturaLogica, {
    aberturaEsq: aberturas.esquerda,
    aberturaDir: aberturas.direita,
    olhar,
    tema: cena.tema,
    cilios: cena.cilios,
    brilhos: cena.brilhos,
    aberturaBase: cena.aberturaBase,
  });
}

function ponteiroParaNormalizado(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
  const ny = ((clientY - rect.top) / rect.height) * 2 - 1;
  motorOlhar.definirPonteiroNormalizado(nx, ny);
}

/* ——— UI ——— */
elIntervalo.addEventListener("input", () => {
  const v = Number(elIntervalo.value);
  elIntervaloValor.textContent = `${v.toFixed(1)}s`;
  motorPiscar.definirIntervalo(v);
});

elVelocidade.addEventListener("input", () => {
  const v = Number(elVelocidade.value);
  elVelocidadeValor.textContent = `${v.toFixed(2)}×`;
  motorPiscar.definirVelocidade(v);
});

elAbertura.addEventListener("input", () => {
  const v = Number(elAbertura.value);
  cena.aberturaBase = v;
  elAberturaValor.textContent = `${Math.round(v * 100)}%`;
});

elTema.addEventListener("change", () => {
  cena.tema = elTema.value;
});

elSeguir.addEventListener("change", () => {
  motorOlhar.definirSeguirPonteiro(elSeguir.checked);
});

elSaccades.addEventListener("change", () => {
  motorOlhar.definirSaccades(elSaccades.checked && !reduzirMotion.matches);
});

elCilios.addEventListener("change", () => {
  cena.cilios = elCilios.checked;
});

elBrilhos.addEventListener("change", () => {
  cena.brilhos = elBrilhos.checked;
});

btnPiscar.addEventListener("click", () => motorPiscar.pedirPiscar());
btnDuplo.addEventListener("click", () => motorPiscar.pedirDupla());

canvas.addEventListener("pointermove", (ev) => {
  ponteiroParaNormalizado(ev.clientX, ev.clientY);
});
canvas.addEventListener("pointerdown", (ev) => {
  canvas.setPointerCapture?.(ev.pointerId);
  ponteiroParaNormalizado(ev.clientX, ev.clientY);
});
canvas.addEventListener("pointerleave", () => {
  motorOlhar.limparPonteiro();
});

window.addEventListener("keydown", (ev) => {
  if (ev.code === "Space" && !ev.repeat) {
    ev.preventDefault();
    if (ev.shiftKey) motorPiscar.pedirDupla();
    else motorPiscar.pedirPiscar();
  }
});

document.addEventListener("visibilitychange", () => {
  cena.visivel = document.visibilityState === "visible";
  if (cena.visivel) ultimoTs = 0;
});

reduzirMotion.addEventListener("change", () => {
  motorOlhar.definirSaccades(elSaccades.checked && !reduzirMotion.matches);
});

const observer = new ResizeObserver(() => redimensionar());
observer.observe(canvas.parentElement || canvas);

redimensionar();
idRaf = requestAnimationFrame(quadro);
