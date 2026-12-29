import { escolherSeed, formatarTempo } from "../../utilitarios.js";
import { PARAMS_LABIRINTO } from "./params.js";
import {
  gerarLabirintoCircular,
  obterPontoEntrada,
} from "./gerador-labirinto.js";
import { integrarFisica, chegouNoCentro } from "./motor-fisica.js";
import { criarEntrada } from "./entrada.js";
import { desenharCena, obterCentroEscala } from "./renderizador.js";
import { criarSistemaParticulas } from "./particulas.js";

export function criarJogoLabirintoCircular(contexto) {
  const {
    canvas,
    elTempo,
    elMelhor,
    elSeed,
    elFeedback,
    onHud,
  } = contexto;

  const ctx = canvas.getContext("2d", { alpha: false });
  const params = { ...PARAMS_LABIRINTO };
  const entrada = criarEntrada();
  const particulas = criarSistemaParticulas();

  let largura = 0;
  let altura = 0;
  let dpr = 1;
  let labirinto = null;
  let jogador = null;
  let seedAtual = 0;
  let tempo = 0;
  let tempoJogo = 0;
  let venceu = false;
  let shake = 0;
  let acumulador = 0;
  let rodando = false;
  let removidoEntrada = null;
  let melhor = carregarMelhor(params.chaveMelhor);

  function redimensionar() {
    const ret = canvas.parentElement.getBoundingClientRect();
    largura = Math.max(1, ret.width);
    altura = Math.max(1, ret.height);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(largura * dpr);
    canvas.height = Math.floor(altura * dpr);
    canvas.style.width = `${largura}px`;
    canvas.style.height = `${altura}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function reiniciar(novaSeed = seedAtual) {
    seedAtual = novaSeed >>> 0;
    labirinto = gerarLabirintoCircular(seedAtual, params);
    const inicio = obterPontoEntrada(labirinto, params);
    jogador = {
      r: inicio.r,
      theta: inicio.theta,
      vr: 0,
      vt: 0,
    };
    tempoJogo = 0;
    venceu = false;
    shake = 0;
    acumulador = 0;
    particulas.limpar();
    ocultarFeedback();
    atualizarHud();
  }

  function novaSeed() {
    reiniciar(escolherSeed());
  }

  function atualizarHud() {
    if (elTempo) elTempo.textContent = formatarTempo(tempoJogo);
    if (elMelhor) {
      elMelhor.textContent = melhor == null ? "—" : formatarTempo(melhor);
    }
    if (elSeed) elSeed.textContent = seedAtual.toString(16).padStart(8, "0");
    onHud?.({ tempo: tempoJogo, melhor, seed: seedAtual, venceu });
  }

  function mostrarFeedback(texto) {
    if (!elFeedback) return;
    elFeedback.hidden = false;
    elFeedback.textContent = texto;
  }

  function ocultarFeedback() {
    if (!elFeedback) return;
    elFeedback.hidden = true;
    elFeedback.textContent = "";
  }

  function passoFixo(dt) {
    if (venceu) {
      shake = Math.max(0, shake - dt * 2);
      particulas.atualizar(dt);
      return;
    }

    jogador = integrarFisica(
      jogador,
      entrada.estado,
      dt,
      labirinto,
      params
    );
    tempoJogo += dt;

    const { cx, cy, escala } = obterCentroEscala(largura, altura);
    particulas.emitirTrilha(jogador, cx, cy, escala);
    particulas.atualizar(dt);

    if (chegouNoCentro(jogador, params)) {
      venceu = true;
      shake = 0.55;
      const { cx: cX, cy: cY, escala: esc } = obterCentroEscala(largura, altura);
      particulas.emitirExplosaoCentro(cX, cY, esc, 64);
      if (melhor == null || tempoJogo < melhor) {
        melhor = tempoJogo;
        salvarMelhor(params.chaveMelhor, melhor);
      }
      mostrarFeedback(`Centro! ${formatarTempo(tempoJogo)}s`);
      atualizarHud();
    }
  }

  function atualizar(dtFrame) {
    if (!rodando || !labirinto) return;
    tempo += dtFrame;
    acumulador += dtFrame;
    let passos = 0;
    while (acumulador >= params.passoFixo && passos < params.passosMaxPorFrame) {
      passoFixo(params.passoFixo);
      acumulador -= params.passoFixo;
      passos += 1;
    }
    if (passos === params.passosMaxPorFrame) acumulador = 0;

    if (!venceu) atualizarHud();
  }

  function desenhar() {
    if (!labirinto || !jogador) return;
    desenharCena({
      ctx,
      largura,
      altura,
      labirinto,
      jogador,
      params,
      shake: shake * 6,
      tempo,
      venceu,
      particulas,
    });
  }

  function iniciar() {
    if (rodando) return;
    rodando = true;
    redimensionar();
    removidoEntrada = entrada.anexar(canvas);
    if (!labirinto) novaSeed();
    window.addEventListener("resize", redimensionar);
  }

  function parar() {
    if (!rodando) return;
    rodando = false;
    removidoEntrada?.();
    removidoEntrada = null;
    window.removeEventListener("resize", redimensionar);
  }

  function destruir() {
    parar();
    particulas.limpar();
  }

  return {
    id: "labirinto-circular",
    iniciar,
    parar,
    destruir,
    atualizar,
    desenhar,
    reiniciar: () => reiniciar(seedAtual),
    novaSeed,
    redimensionar,
  };
}

function carregarMelhor(chave) {
  try {
    const bruto = localStorage.getItem(chave);
    if (bruto == null) return null;
    const n = Number(bruto);
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

function salvarMelhor(chave, valor) {
  try {
    localStorage.setItem(chave, String(valor));
  } catch {
    /* ignore */
  }
}
