import { MotorLabCogumelo } from "./laboratorio-cogumelo/motor.js";
import { ligarStickVirtual } from "./laboratorio-cogumelo/entrada.js";

const canvas = document.querySelector("[data-canvas-cogumelo]");
const elPos = document.querySelector("[data-stat-pos]");
const elVel = document.querySelector("[data-stat-vel]");
const elFps = document.querySelector("[data-stat-fps]");
const elHits = document.querySelector("[data-stat-hits]");
const elHp = document.querySelector("[data-stat-hp]");
const elHpFill = document.querySelector("[data-stat-hp-fill]");
const elSp = document.querySelector("[data-stat-sp]");
const elSpFill = document.querySelector("[data-stat-sp-fill]");
const elMolhado = document.querySelector("[data-stat-molhado]");
const elLeniencia = document.querySelector("[data-stat-leniencia]");
const elVelCfg = document.querySelector("[data-cfg-velocidade]");
const elAcelCfg = document.querySelector("[data-cfg-aceleracao]");
const elFricCfg = document.querySelector("[data-cfg-friccao]");
const elTrilha = document.querySelector("[data-cfg-trilha]");
const elCoracoes = document.querySelector("[data-cfg-coracoes]");
const elRebound = document.querySelector("[data-cfg-rebound]");
const elHitboxes = document.querySelector("[data-cfg-hitboxes]");
const btnReiniciar = document.querySelector("[data-reiniciar]");
const stickEl = document.querySelector("[data-stick]");
const knobEl = document.querySelector("[data-stick-knob]");

if (!(canvas instanceof HTMLCanvasElement)) {
  throw new Error("Canvas do laboratório não encontrado.");
}

const motor = new MotorLabCogumelo(canvas, {
  aoHud({ x, y, vx, vy, fps, hits, hp, hpMax, sp, spMax, molhado, leniencia }) {
    if (elPos) elPos.textContent = `${x.toFixed(0)}, ${y.toFixed(0)}`;
    if (elVel) {
      const speed = Math.hypot(vx, vy);
      elVel.textContent = `${speed.toFixed(0)} px/s`;
    }
    if (elFps) elFps.textContent = fps ? fps.toFixed(0) : "—";
    if (elHits) elHits.textContent = String(hits ?? 0);
    const maxHp = hpMax ?? 10;
    const atualHp = hp ?? maxHp;
    if (elHp) elHp.textContent = `${atualHp}/${maxHp}`;
    if (elHpFill instanceof HTMLElement) {
      const pct = maxHp > 0 ? atualHp / maxHp : 0;
      elHpFill.style.transform = `scaleX(${pct})`;
      elHpFill.style.background =
        pct > 0.55
          ? "linear-gradient(90deg, #5aaa70, #8fd89a)"
          : pct > 0.28
            ? "linear-gradient(90deg, #b88828, #e0b24a)"
            : "linear-gradient(90deg, #a03838, #e06060)";
    }
    const maxSp = spMax ?? 10;
    const atualSp = sp ?? 0;
    if (elSp) elSp.textContent = `${atualSp}/${maxSp}`;
    if (elSpFill instanceof HTMLElement) {
      elSpFill.style.transform = `scaleX(${maxSp > 0 ? atualSp / maxSp : 0})`;
    }
    if (elMolhado) {
      elMolhado.textContent = `${Math.round((molhado ?? 0) * 100)}%`;
    }
    if (elLeniencia) {
      elLeniencia.textContent = `±${(leniencia ?? 0).toFixed(0)}°`;
    }
  },
});

function sincronizarConfigUi() {
  if (elVelCfg) motor.config.velocidadeMax = Number(elVelCfg.value);
  if (elAcelCfg) motor.config.aceleracao = Number(elAcelCfg.value);
  if (elFricCfg) motor.config.friccao = Number(elFricCfg.value);
  if (elTrilha) motor.config.trilhaEsporos = elTrilha.checked;
  if (elCoracoes) motor.config.coracoesAtivos = elCoracoes.checked;
  if (elRebound) motor.config.rebound = elRebound.checked;
  if (elHitboxes) motor.config.debugHitboxes = elHitboxes.checked;
}

for (const el of [
  elVelCfg,
  elAcelCfg,
  elFricCfg,
  elTrilha,
  elCoracoes,
  elRebound,
  elHitboxes,
]) {
  el?.addEventListener("input", sincronizarConfigUi);
  el?.addEventListener("change", sincronizarConfigUi);
}

btnReiniciar?.addEventListener("click", () => motor.reiniciar());

if (stickEl instanceof HTMLElement && knobEl instanceof HTMLElement) {
  ligarStickVirtual(stickEl, knobEl, (x, y) => {
    motor.entrada.definirStick(x, y);
  });
}

const ro = new ResizeObserver(() => motor.ajustarCanvas());
ro.observe(canvas.parentElement || canvas);

sincronizarConfigUi();
motor.iniciar();

/** @type {any} */
window.__labCogumelo = motor;

window.addEventListener("pagehide", () => motor.parar(), { once: true });
