/**
 * Minigame de caça: arremesso de lança em vista lateral.
 * Segurar define a mira (do caçador até o ponteiro) e carrega a força, que
 * oscila entre mínimo e máximo; soltar arremessa. Sem prévia da trajetória.
 */

import {
  CONFIG_CACA,
  avancarLanca,
  criarLanca,
  forcaOscilante,
  gerarCenarioCaca,
} from "../dados/caca-arremesso.js";
import { carregarImagem, desenharCapa } from "./deck-cartas/imagem-carta.js";

/** Seta de mira e barra de força: ajuda provisória, a desligar depois. */
export const MOSTRAR_INDICADORES_CACA = true;

const PASSO_FISICA = 1 / 240;
const PAUSA_RESULTADO_MS = 1100;
const PASSO_ANGULO_TECLA = Math.PI / 90;
/** Fração da altura da tela abaixo do ponto mais baixo do mundo. */
const FOLGA_CHAO = 0.04;
const CORES = Object.freeze({
  ceu: "rgba(8, 10, 20, 0.12)",
  chao: "#3b2c18",
  chaoTopo: "#6f8a3a",
  rocha: "#5a4a38",
  rochaTopo: "#8a9a4a",
  obstaculo: "#6e5a44",
  obstaculoSombra: "rgba(20, 12, 6, 0.28)",
  haste: "#8b5a2b",
  ponta: "#c9c2b0",
  rastro: "rgba(255, 230, 170, 0.35)",
  mira: "rgba(255, 220, 120, 0.85)",
  zona: "rgba(255, 220, 120, 0.7)",
  acerto: "#7be07b",
  erro: "#ff7b6b",
});

/**
 * @param {string | null | undefined} url
 */
async function carregarOpcional(url) {
  if (!url) return null;
  try {
    return await carregarImagem(url);
  } catch {
    return null;
  }
}

/**
 * @param {ParentNode} raiz
 * @param {{
 *   carta: { nome?: string, url?: string, imagemCaca?: string, olharCaca?: 1 | -1 },
 *   imagemFundo?: string | null,
 *   imagemCacador?: string | null,
 *   nivelCaca?: number,
 *   arremessos?: number,
 *   mostrarIndicadores?: boolean,
 * }} opcoes
 * @returns {Promise<{ acertou: boolean, tentativas: number }>}
 */
export async function jogarMinigameCaca(raiz, opcoes) {
  const {
    carta,
    imagemFundo = null,
    imagemCacador = null,
    nivelCaca = 0,
    arremessos = 1,
    mostrarIndicadores = MOSTRAR_INDICADORES_CACA,
  } = opcoes;

  // Recorte em pé (fundo transparente); sem ele, a arte da carta numa moldura
  const [imgFundo, imgCacador, imgRecorte] = await Promise.all([
    carregarOpcional(imagemFundo),
    carregarOpcional(imagemCacador),
    carregarOpcional(carta.imagemCaca),
  ]);
  const imgPresa = imgRecorte ? null : await carregarOpcional(carta.url);

  const cenario = gerarCenarioCaca({
    nivelCaca,
    proporcaoPresa: imgRecorte ? imgRecorte.width / imgRecorte.height : null,
  });

  const el = document.createElement("div");
  el.className = "caca-minigame";
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-modal", "true");
  el.setAttribute("aria-label", `Caça: ${carta.nome ?? "presa"}`);
  el.innerHTML = `
    <header class="caca-minigame__cabeca">
      <h2 class="caca-minigame__titulo">Hunt · ${carta.nome ?? "Presa"}</h2>
      <p class="caca-minigame__dica">Segure para mirar e carregar a força · solte para arremessar (teclado: ↑↓ mira, Espaço força)</p>
      <span class="caca-minigame__tentativas" data-caca-tentativas></span>
    </header>
    <canvas class="caca-minigame__canvas" tabindex="0" aria-label="Campo de caça"></canvas>
    <p class="caca-minigame__resultado" data-caca-resultado role="status" aria-live="polite" hidden></p>
  `;
  const canvas = /** @type {HTMLCanvasElement} */ (el.querySelector("canvas"));
  const ctx = /** @type {CanvasRenderingContext2D} */ (canvas.getContext("2d"));
  const elTentativas = el.querySelector("[data-caca-tentativas]");
  const elResultado = el.querySelector("[data-caca-resultado]");
  raiz.appendChild(el);
  canvas.focus();

  let largura = 1;
  let altura = 1;
  let escala = 1;
  let origemX = 0;
  let origemY = 0;

  function redimensionar() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    largura = Math.max(1, canvas.clientWidth);
    altura = Math.max(1, canvas.clientHeight);
    canvas.width = Math.round(largura * dpr);
    canvas.height = Math.round(altura * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const { minX, maxX, minY, maxY } = cenario.limites;
    escala = Math.min(largura / (maxX - minX), altura / (maxY - minY));
    origemX = (largura - (maxX - minX) * escala) / 2 - minX * escala;
    // Sobra vertical vai para o céu: o chão fica perto da base da tela
    origemY = altura * (1 - FOLGA_CHAO) + minY * escala;
  }

  /** @param {number} x */
  const telaX = (x) => origemX + x * escala;
  /** @param {number} y */
  const telaY = (y) => origemY - y * escala;

  /** @type {"mirando" | "carregando" | "voando" | "resultado" | "fim"} */
  let estado = "mirando";
  let angulo = cenario.lado === 1 ? Math.PI / 4 : (Math.PI * 3) / 4;
  let inicioCarga = 0;
  let forca = 0;
  /** @type {ReturnType<typeof criarLanca> | null} */
  let lanca = null;
  /** @type {{ x: number, y: number, angulo: number }[]} */
  const cravadas = [];
  let tentativas = 0;
  let acumulador = 0;
  let ultimo = performance.now();
  let idQuadro = 0;
  /** @type {(v: { acertou: boolean, tentativas: number }) => void} */
  let concluir = () => {};

  function atualizarTentativas() {
    if (!elTentativas) return;
    const restantes = arremessos - tentativas;
    elTentativas.textContent = `${restantes} arremesso${restantes === 1 ? "" : "s"}`;
  }

  /**
   * @param {number} clientX
   * @param {number} clientY
   */
  function mirarPara(clientX, clientY) {
    const ret = canvas.getBoundingClientRect();
    const px = clientX - ret.left;
    const py = clientY - ret.top;
    const dx = px - telaX(cenario.ombro.x);
    const dy = telaY(cenario.ombro.y) - py;
    if (dx * dx + dy * dy > 4) angulo = Math.atan2(dy, dx);
  }

  function comecarCarga() {
    if (estado !== "mirando") return;
    estado = "carregando";
    inicioCarga = performance.now();
    forca = 0;
  }

  function arremessar() {
    if (estado !== "carregando") return;
    lanca = criarLanca(cenario, angulo, forca);
    tentativas += 1;
    atualizarTentativas();
    estado = "voando";
  }

  /** @param {boolean} acertou */
  function mostrarResultado(acertou) {
    estado = "resultado";
    if (elResultado) {
      elResultado.hidden = false;
      elResultado.textContent = acertou ? "Acertou!" : "Errou";
      elResultado.className = `caca-minigame__resultado caca-minigame__resultado--${acertou ? "acerto" : "erro"}`;
    }
    setTimeout(() => {
      if (acertou || tentativas >= arremessos) {
        concluir({ acertou, tentativas });
        return;
      }
      if (elResultado) elResultado.hidden = true;
      lanca = null;
      estado = "mirando";
    }, PAUSA_RESULTADO_MS);
  }

  /** @param {number} dt */
  function simular(dt) {
    if (estado === "carregando") {
      forca = forcaOscilante((performance.now() - inicioCarga) / 1000);
    }
    if (estado !== "voando" || !lanca) return;
    acumulador += Math.min(dt, 0.05);
    while (acumulador >= PASSO_FISICA && estado === "voando") {
      acumulador -= PASSO_FISICA;
      const evento = avancarLanca(lanca, cenario, PASSO_FISICA);
      if (lanca.rastro.length === 0 || deveGravarRastro(lanca)) {
        lanca.rastro.push({ x: lanca.x, y: lanca.y });
      }
      if (evento) {
        const ang = Math.atan2(lanca.vy, lanca.vx);
        if (evento !== "fuga") cravadas.push({ x: lanca.x, y: lanca.y, angulo: ang });
        mostrarResultado(evento === "acerto");
      }
    }
  }

  /** @param {ReturnType<typeof criarLanca>} l */
  function deveGravarRastro(l) {
    const u = l.rastro[l.rastro.length - 1];
    return Math.hypot(l.x - u.x, l.y - u.y) > 0.6;
  }

  function desenharFundo() {
    if (imgFundo) desenharCapa(ctx, imgFundo, largura, altura);
    else {
      const g = ctx.createLinearGradient(0, 0, 0, altura);
      g.addColorStop(0, "#2a3550");
      g.addColorStop(1, "#c08a4a");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, largura, altura);
    }
    ctx.fillStyle = CORES.ceu;
    ctx.fillRect(0, 0, largura, altura);

    const yChao = telaY(0);
    ctx.fillStyle = CORES.chao;
    ctx.fillRect(0, yChao, largura, altura - yChao);
    ctx.fillStyle = CORES.chaoTopo;
    ctx.fillRect(0, yChao, largura, Math.max(2, escala * 0.15));

    for (const r of cenario.rochas) {
      const x = telaX(r.x - r.largura / 2);
      const y = telaY(r.altura);
      const w = r.largura * escala;
      const h = r.altura * escala;
      if (r.obstaculo) {
        const raio = Math.min(w / 2, escala * 0.5);
        ctx.fillStyle = CORES.obstaculo;
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, [raio, raio, 0, 0]);
        ctx.fill();
        ctx.fillStyle = CORES.obstaculoSombra;
        ctx.fillRect(x + w * 0.62, y + raio, w * 0.38, h - raio);
        continue;
      }
      ctx.fillStyle = CORES.rocha;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = CORES.rochaTopo;
      ctx.fillRect(x, y, w, Math.max(2, escala * 0.15));
    }
  }

  function desenharCacador() {
    const { jogador, lado } = cenario;
    const h = CONFIG_CACA.alturaJogador * escala;
    const x = telaX(jogador.x);
    const y = telaY(jogador.y);
    if (imgCacador) {
      const w = (imgCacador.width / imgCacador.height) * h;
      ctx.save();
      ctx.translate(x, y);
      if (lado === -1) ctx.scale(-1, 1);
      ctx.drawImage(imgCacador, -w / 2, -h, w, h);
      ctx.restore();
    } else {
      ctx.fillStyle = "#e8dcc0";
      ctx.fillRect(x - h * 0.12, y - h, h * 0.24, h);
    }
  }

  /**
   * Recorte em pé no chão, virado para o caçador, com sombra de contato.
   * @param {number} w px
   * @param {number} h px
   */
  function desenharRecortePresa(w, h) {
    const { alvo, lado } = cenario;
    const pesX = telaX(alvo.x);
    const pesY = telaY(alvo.y);
    ctx.fillStyle = "rgba(0, 0, 0, 0.32)";
    ctx.beginPath();
    ctx.ellipse(pesX, pesY, w * 0.46, Math.max(2, h * 0.06), 0, 0, Math.PI * 2);
    ctx.fill();
    // O caçador fica do lado oposto (−lado): espelha se a arte olhar pro outro
    const olhar = carta.olharCaca ?? 1;
    ctx.save();
    ctx.translate(pesX, pesY);
    if (olhar !== -lado) ctx.scale(-1, 1);
    ctx.drawImage(imgRecorte, -w / 2, -h, w, h);
    ctx.restore();
  }

  /**
   * Sem recorte: arte da carta numa moldura arredondada.
   * @param {number} w px
   * @param {number} h px
   */
  function desenharMolduraPresa(w, h) {
    const { alvo } = cenario;
    const x = telaX(alvo.x) - w / 2;
    const y = telaY(alvo.y) - h;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, Math.max(3, escala * 0.15));
    ctx.clip();
    if (imgPresa) {
      ctx.translate(x, y);
      desenharCapa(ctx, imgPresa, w, h);
    } else {
      ctx.fillStyle = "#a07a50";
      ctx.fillRect(x, y, w, h);
    }
    ctx.restore();
    ctx.strokeStyle = "rgba(240, 220, 170, 0.8)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, Math.max(3, escala * 0.15));
    ctx.stroke();
  }

  function desenharPresa() {
    const { presa, zona } = cenario;
    const w = presa.largura * escala;
    const h = presa.altura * escala;
    if (imgRecorte) desenharRecortePresa(w, h);
    else desenharMolduraPresa(w, h);

    if (mostrarIndicadores) {
      ctx.save();
      ctx.setLineDash([6, 5]);
      ctx.strokeStyle = CORES.zona;
      ctx.beginPath();
      ctx.ellipse(
        telaX(zona.cx),
        telaY(zona.cy),
        zona.rx * escala,
        zona.ry * escala,
        0,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
      ctx.restore();
    }
  }

  /**
   * @param {number} xPonta
   * @param {number} yPonta
   * @param {number} ang
   */
  function desenharLanca(xPonta, yPonta, ang) {
    const comp = CONFIG_CACA.comprimentoLanca * escala;
    const px = telaX(xPonta);
    const py = telaY(yPonta);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-ang);
    ctx.strokeStyle = CORES.haste;
    ctx.lineWidth = Math.max(2, escala * 0.07);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-comp, 0);
    ctx.lineTo(-comp * 0.12, 0);
    ctx.stroke();
    ctx.fillStyle = CORES.ponta;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-comp * 0.16, -Math.max(3, escala * 0.1));
    ctx.lineTo(-comp * 0.16, Math.max(3, escala * 0.1));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function desenharRastro() {
    if (!lanca) return;
    ctx.fillStyle = CORES.rastro;
    for (const p of lanca.rastro) {
      ctx.beginPath();
      ctx.arc(telaX(p.x), telaY(p.y), Math.max(1.5, escala * 0.06), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function desenharIndicadores() {
    if (!mostrarIndicadores || (estado !== "mirando" && estado !== "carregando")) return;
    const ox = telaX(cenario.ombro.x);
    const oy = telaY(cenario.ombro.y);
    const comp = 3.2 * escala;
    ctx.save();
    ctx.strokeStyle = CORES.mira;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(ox + Math.cos(angulo) * comp, oy - Math.sin(angulo) * comp);
    ctx.stroke();
    ctx.restore();

    const bw = Math.max(8, escala * 0.3);
    const bh = Math.max(60, escala * 2.6);
    const bx = ox - cenario.lado * (escala * 1.4) - bw / 2;
    const by = oy - bh * 0.6;
    ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
    ctx.fillRect(bx, by, bw, bh);
    const f = estado === "carregando" ? forca : 0;
    const g = ctx.createLinearGradient(0, by + bh, 0, by);
    g.addColorStop(0, "#7be07b");
    g.addColorStop(0.6, "#f0d060");
    g.addColorStop(1, "#ff6b4b");
    ctx.fillStyle = g;
    ctx.fillRect(bx, by + bh * (1 - f), bw, bh * f);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.6)";
    ctx.lineWidth = 1;
    ctx.strokeRect(bx, by, bw, bh);
  }

  function desenhar() {
    desenharFundo();
    desenharPresa();
    desenharCacador();
    desenharRastro();
    for (const c of cravadas) desenharLanca(c.x, c.y, c.angulo);
    if (estado === "voando" && lanca) {
      desenharLanca(lanca.x, lanca.y, Math.atan2(lanca.vy, lanca.vx));
    } else if (estado === "mirando" || estado === "carregando") {
      const metade = CONFIG_CACA.comprimentoLanca / 2;
      desenharLanca(
        cenario.ombro.x + Math.cos(angulo) * metade,
        cenario.ombro.y + Math.sin(angulo) * metade,
        angulo,
      );
    }
    desenharIndicadores();
  }

  /** @param {number} agora */
  function quadro(agora) {
    const dt = (agora - ultimo) / 1000;
    ultimo = agora;
    simular(dt);
    desenhar();
    if (estado !== "fim") idQuadro = requestAnimationFrame(quadro);
  }

  /** @param {PointerEvent} ev */
  function aoDown(ev) {
    if (ev.pointerType === "mouse" && ev.button !== 0) return;
    ev.preventDefault();
    try {
      canvas.setPointerCapture(ev.pointerId);
    } catch {
      /* ponteiro já liberado */
    }
    mirarPara(ev.clientX, ev.clientY);
    comecarCarga();
  }

  /** @param {PointerEvent} ev */
  function aoMove(ev) {
    if (estado === "mirando" || estado === "carregando") mirarPara(ev.clientX, ev.clientY);
  }

  /** @param {PointerEvent} ev */
  function aoUp(ev) {
    if (canvas.hasPointerCapture(ev.pointerId)) canvas.releasePointerCapture(ev.pointerId);
    arremessar();
  }

  /** @param {KeyboardEvent} ev */
  function aoTeclaDown(ev) {
    if (ev.key === "ArrowUp" || ev.key === "ArrowDown") {
      if (estado !== "mirando" && estado !== "carregando") return;
      ev.preventDefault();
      const sentido = (ev.key === "ArrowUp" ? 1 : -1) * cenario.lado;
      angulo += sentido * PASSO_ANGULO_TECLA;
    } else if (ev.key === " " || ev.code === "Space") {
      ev.preventDefault();
      if (!ev.repeat) comecarCarga();
    }
  }

  /** @param {KeyboardEvent} ev */
  function aoTeclaUp(ev) {
    if (ev.key === " " || ev.code === "Space") {
      ev.preventDefault();
      arremessar();
    }
  }

  const observador = new ResizeObserver(redimensionar);
  observador.observe(canvas);
  redimensionar();
  atualizarTentativas();

  canvas.addEventListener("pointerdown", aoDown);
  canvas.addEventListener("pointermove", aoMove);
  canvas.addEventListener("pointerup", aoUp);
  canvas.addEventListener("pointercancel", aoUp);
  document.addEventListener("keydown", aoTeclaDown);
  document.addEventListener("keyup", aoTeclaUp);
  idQuadro = requestAnimationFrame(quadro);

  const resultado = await new Promise((resolve) => {
    concluir = resolve;
  });

  estado = "fim";
  cancelAnimationFrame(idQuadro);
  observador.disconnect();
  canvas.removeEventListener("pointerdown", aoDown);
  canvas.removeEventListener("pointermove", aoMove);
  canvas.removeEventListener("pointerup", aoUp);
  canvas.removeEventListener("pointercancel", aoUp);
  document.removeEventListener("keydown", aoTeclaDown);
  document.removeEventListener("keyup", aoTeclaUp);
  el.remove();
  return resultado;
}
