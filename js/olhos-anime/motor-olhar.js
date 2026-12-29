import { TIMING_OLHAR } from "./constantes.js";

function aleatorioEntre(a, b) {
  return a + Math.random() * (b - a);
}

function limitar(v, min, max) {
  return Math.min(max, Math.max(min, v));
}

function suavizar(atual, alvo, taxa, dt) {
  const t = 1 - Math.exp(-taxa * dt);
  return atual + (alvo - atual) * t;
}

/**
 * Olhar com tracking de ponteiro + micro-saccades idle.
 */
export function criarMotorOlhar(opcoes = {}) {
  const estado = {
    seguirPonteiro: opcoes.seguirPonteiro ?? true,
    saccades: opcoes.saccades ?? true,
    alvoX: 0,
    alvoY: 0,
    atualX: 0,
    atualY: 0,
    idleX: 0,
    idleY: 0,
    ponteiroX: 0,
    ponteiroY: 0,
    temPonteiro: false,
    tempoAteSaccade: aleatorioEntre(0.4, 1.2),
  };

  function atualizar(dt) {
    if (estado.saccades) {
      estado.tempoAteSaccade -= dt;
      if (estado.tempoAteSaccade <= 0) {
        const amp = TIMING_OLHAR.saccadeAmplitude;
        estado.idleX = aleatorioEntre(-amp, amp);
        estado.idleY = aleatorioEntre(-amp * 0.7, amp * 0.55);
        estado.tempoAteSaccade =
          TIMING_OLHAR.saccadeIntervalo * aleatorioEntre(0.55, 1.45);
      }
    } else {
      estado.idleX = 0;
      estado.idleY = 0;
    }

    let px = 0;
    let py = 0;
    if (estado.seguirPonteiro && estado.temPonteiro) {
      px = estado.ponteiroX * TIMING_OLHAR.amplitudeMax;
      py = estado.ponteiroY * TIMING_OLHAR.amplitudeMax * 0.85;
    }

    estado.alvoX = limitar(
      px + estado.idleX,
      -TIMING_OLHAR.amplitudeMax,
      TIMING_OLHAR.amplitudeMax
    );
    estado.alvoY = limitar(
      py + estado.idleY,
      -TIMING_OLHAR.amplitudeMax * 0.9,
      TIMING_OLHAR.amplitudeMax * 0.75
    );

    const taxa = TIMING_OLHAR.suavizacao;
    estado.atualX = suavizar(estado.atualX, estado.alvoX, taxa, dt);
    estado.atualY = suavizar(estado.atualY, estado.alvoY, taxa, dt);

    return { x: estado.atualX, y: estado.atualY };
  }

  /**
   * Normaliza ponteiro para [-1, 1] relativo ao centro da cena.
   */
  function definirPonteiroNormalizado(nx, ny) {
    estado.ponteiroX = limitar(nx, -1, 1);
    estado.ponteiroY = limitar(ny, -1, 1);
    estado.temPonteiro = true;
  }

  function limparPonteiro() {
    estado.temPonteiro = false;
  }

  function definirSeguirPonteiro(ativo) {
    estado.seguirPonteiro = Boolean(ativo);
  }

  function definirSaccades(ativo) {
    estado.saccades = Boolean(ativo);
  }

  return {
    atualizar,
    definirPonteiroNormalizado,
    limparPonteiro,
    definirSeguirPonteiro,
    definirSaccades,
  };
}
