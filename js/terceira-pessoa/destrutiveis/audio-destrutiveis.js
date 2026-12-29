import * as THREE from "three";

/** Parciais inarmônicos de chapa metálica (razões de frequência). */
const PARCIAIS = [1, 2.32, 4.25, 6.63];
/** Metro em que o volume cai à metade (atenuação ≈ 1 / (1 + (d/ref)²)). */
const DISTANCIA_REFERENCIA = 7;
const AUDIVEL = 0.015;

/**
 * Sons dos props, sintetizados sobre o sintetizador compartilhado das armas: impacto por material
 * (madeira; metal oco/cheio com afinação própria; aço com ricochete), caixote quebrando, batidas
 * por força de contato, chama acendendo e laços contínuos de jorro de líquido e de fogo. Tudo
 * atenuado pela distância até a câmera.
 * @param {ReturnType<typeof import("../combate/audio/sintetizador.js").criarSintetizador>} sint
 * @param {THREE.Camera} camera
 */
export function criarAudioDestrutiveis(sint, camera) {
  const posCamera = new THREE.Vector3();
  const variar = (valor, faixa = 0.08) => valor * (1 - faixa + Math.random() * faixa * 2);

  /** Ganho pela distância do ponto à câmera (0..1). */
  function atenuar(ponto) {
    camera.getWorldPosition(posCamera);
    const d = posCamera.distanceTo(ponto) / DISTANCIA_REFERENCIA;
    return 1 / (1 + d * d);
  }

  function badalo(base, duracoes, volume, atraso = 0) {
    for (let k = 0; k < PARCIAIS.length; k += 1) {
      sint.tom({
        de: variar(base * PARCIAIS[k], 0.03),
        duracao: duracoes[k],
        volume: volume / (1 + k * 0.7),
        ataque: 0.002,
        atraso,
      });
    }
  }

  function madeira(nivel, g) {
    sint.tom({ tipo: "triangle", de: variar(220 - nivel * 35), para: 85, duracao: 0.08 + nivel * 0.03, volume: 0.24 * g, ataque: 0.002 });
    sint.chiado({ duracao: 0.06 + nivel * 0.02, volume: 0.16 * g, ataque: 0.002, filtro: { tipo: "bandpass", de: variar(1100), para: 450, q: 1.2 } });
    if (nivel > 0) sint.chiado({ duracao: 0.12, volume: 0.1 * g, atraso: 0.01, filtro: { tipo: "highpass", de: 2600 } });
  }

  function metal(oco, nivel, g) {
    const base = variar(oco ? 290 : 520, 0.06);
    const duracoes = oco ? [0.95, 0.65, 0.42, 0.26] : [0.28, 0.2, 0.13, 0.08];
    badalo(base, duracoes, (oco ? 0.13 : 0.11) * g * (0.7 + nivel * 0.3));
    sint.chiado({ duracao: 0.035, volume: 0.2 * g, ataque: 0.001, filtro: { tipo: "highpass", de: 3800 } });
    if (!oco) sint.tom({ de: variar(140), para: 70, duracao: 0.12, volume: 0.12 * g, ataque: 0.002 });
  }

  function aco(nivel, g) {
    sint.tom({ tipo: "square", de: variar(170), para: 90, duracao: 0.06, volume: 0.08 * g, ataque: 0.001, filtro: { de: 1400 } });
    sint.chiado({ duracao: 0.04, volume: 0.22 * g, ataque: 0.001, filtro: { tipo: "highpass", de: 3000 } });
    badalo(variar(820, 0.1), [0.16, 0.11, 0.08, 0.05], 0.06 * g);
    // Ricochete: nem todo tiro zune.
    if (Math.random() < 0.55 - nivel * 0.15) {
      const de = variar(2900, 0.15);
      sint.tom({ de, para: de * 0.28, duracao: variar(0.24, 0.2), volume: 0.07 * g, atraso: 0.015, ataque: 0.004 });
    }
  }

  return {
    atenuar,
    /**
     * @param {"madeira" | "metalCheio" | "metalOco" | "aco"} som
     * @param {number} nivel 0..2
     * @param {THREE.Vector3} ponto
     */
    impacto(som, nivel, ponto) {
      const g = atenuar(ponto);
      if (g < AUDIVEL) return;
      if (som === "madeira") madeira(nivel, g);
      else if (som === "aco") aco(nivel, g);
      else metal(som === "metalOco", nivel, g);
    },
    /** Caixote se desfazendo: estalo seco, tábuas batendo umas nas outras. */
    quebrarMadeira(ponto) {
      const g = atenuar(ponto);
      if (g < AUDIVEL) return;
      sint.chiado({ duracao: 0.32, volume: 0.36 * g, ataque: 0.002, filtro: { tipo: "highpass", de: 1900, para: 700 } });
      sint.chiado({ duracao: 0.5, volume: 0.22 * g, ataque: 0.004, filtro: { de: 700, para: 160 } });
      for (let k = 0; k < 5; k += 1) {
        sint.tom({ tipo: "triangle", de: variar(170, 0.25), para: 70, duracao: 0.09, volume: 0.15 * g, atraso: 0.03 + k * (0.03 + Math.random() * 0.05), ataque: 0.002 });
      }
    },
    /**
     * Batida de corpo (queda, empurrão, destroço quicando).
     * @param {"madeira" | "metalCheio" | "metalOco" | "aco" | "tabua" | "chapa"} som
     * @param {number} intensidade 0..1
     */
    batida(som, intensidade, ponto) {
      const g = atenuar(ponto) * intensidade;
      if (g < AUDIVEL) return;
      if (som === "madeira") {
        sint.tom({ tipo: "triangle", de: variar(130), para: 65, duracao: 0.14, volume: 0.3 * g, ataque: 0.003 });
        sint.chiado({ duracao: 0.08, volume: 0.12 * g, filtro: { de: 900 } });
      } else if (som === "tabua") {
        sint.tom({ tipo: "triangle", de: variar(320, 0.2), para: 150, duracao: 0.05, volume: 0.16 * g, ataque: 0.002 });
      } else if (som === "chapa") {
        badalo(variar(760, 0.2), [0.3, 0.2, 0.12, 0.08], 0.07 * g);
      } else if (som === "metalOco") {
        badalo(variar(190, 0.08), [0.8, 0.55, 0.35, 0.2], 0.12 * g);
        sint.tom({ de: variar(85), para: 55, duracao: 0.18, volume: 0.2 * g, ataque: 0.003 });
      } else {
        sint.tom({ de: variar(95), para: 55, duracao: 0.2, volume: 0.32 * g, ataque: 0.003 });
        sint.chiado({ duracao: 0.1, volume: 0.12 * g, filtro: { de: 500 } });
      }
    },
    /** Chama pegando no tambor furado. */
    acender(ponto) {
      const g = atenuar(ponto);
      if (g < AUDIVEL) return;
      sint.chiado({ duracao: 0.45, volume: 0.32 * g, ataque: 0.03, filtro: { tipo: "bandpass", de: 350, para: 1800, q: 0.8 } });
      sint.tom({ de: 70, para: 110, duracao: 0.4, volume: 0.15 * g, ataque: 0.05 });
    },
    /** Poça de óleo pegando fogo (abafado, grave). */
    inflamar(ponto) {
      const g = atenuar(ponto);
      if (g < AUDIVEL) return;
      sint.chiado({ duracao: 0.9, volume: 0.35 * g, ataque: 0.05, filtro: { de: 300, para: 1400 } });
    },
    /**
     * Vidro estilhaçando: estalo agudo e cacos tilintando em cascata.
     * @param {number} tamanho 0..1 (cacos de farol → tela grande)
     */
    vidro(ponto, tamanho = 0.6) {
      const g = atenuar(ponto);
      if (g < AUDIVEL) return;
      sint.chiado({ duracao: 0.05, volume: 0.38 * g, ataque: 0.001, filtro: { tipo: "highpass", de: 4200 } });
      sint.chiado({ duracao: 0.25 + tamanho * 0.25, volume: 0.2 * g, ataque: 0.002, filtro: { tipo: "bandpass", de: 6200, para: 3000, q: 1.4 } });
      const tinidos = 3 + Math.round(tamanho * 6);
      for (let k = 0; k < tinidos; k += 1) {
        sint.tom({ tipo: "sine", de: variar(3400 + Math.random() * 3600, 0.1), duracao: 0.05 + Math.random() * 0.08, volume: 0.05 * g, atraso: 0.03 + k * (0.025 + Math.random() * 0.06), ataque: 0.001 });
      }
    },
    /** Lâmpada estourando: "pop" do vácuo/arco antes do vidro. */
    lampadaEstoura(ponto) {
      const g = atenuar(ponto);
      if (g < AUDIVEL) return;
      sint.tom({ de: variar(260), para: 60, duracao: 0.09, volume: 0.34 * g, ataque: 0.001 });
      sint.chiado({ duracao: 0.07, volume: 0.3 * g, ataque: 0.001, filtro: { de: 2600, para: 400 } });
    },
    /** Estalo de curto-circuito (arco elétrico). */
    curto(ponto, intensidade = 1) {
      const g = atenuar(ponto) * intensidade;
      if (g < AUDIVEL) return;
      const estalos = 2 + Math.floor(Math.random() * 3);
      for (let k = 0; k < estalos; k += 1) {
        sint.chiado({ duracao: 0.012 + Math.random() * 0.03, volume: 0.22 * g, ataque: 0.001, atraso: k * (0.015 + Math.random() * 0.04), filtro: { tipo: "bandpass", de: variar(2400, 0.4), q: 0.9 } });
      }
      sint.tom({ tipo: "sawtooth", de: variar(120, 0.05), duracao: 0.08, volume: 0.05 * g, ataque: 0.002, filtro: { de: 900 } });
    },
    /** Reator morrendo: zumbido de 120 Hz que cai e some (lâmpada apagando, tela desligando). */
    zumbidoMorrendo(ponto) {
      const g = atenuar(ponto);
      if (g < AUDIVEL) return;
      sint.tom({ tipo: "sawtooth", de: variar(122, 0.03), para: 48, duracao: 0.55, volume: 0.07 * g, ataque: 0.01, filtro: { de: 1100 } });
    },
    criarLaco,
  };

  /**
   * Laço contínuo de ruído filtrado (jorro, fogo). Os nós só nascem quando o áudio já está
   * ativo (depois de um gesto do usuário); `definir` muda o volume suavemente.
   * @param {{ tipo?: BiquadFilterType, frequencia: number, q?: number, modulacao?: number }} filtro
   */
  function criarLaco({ tipo = "bandpass", frequencia, q = 0.8, modulacao = 0 }) {
    let nos = null;
    function montar() {
      const c = sint.pronto();
      if (!c || !sint.ruido) return null;
      const fonte = c.createBufferSource();
      fonte.buffer = sint.ruido;
      fonte.loop = true;
      const f = c.createBiquadFilter();
      f.type = tipo;
      f.frequency.value = frequencia;
      f.Q.value = q;
      const ganho = c.createGain();
      ganho.gain.value = 0;
      fonte.connect(f).connect(ganho).connect(sint.mestre);
      let lfo = null;
      if (modulacao > 0) {
        lfo = c.createOscillator();
        lfo.frequency.value = 7;
        const prof = c.createGain();
        prof.gain.value = frequencia * modulacao;
        lfo.connect(prof).connect(f.frequency);
        lfo.start();
      }
      fonte.start(0, Math.random());
      return { c, fonte, ganho, lfo };
    }
    return {
      /** @param {number} volume 0..1 (já atenuado) */
      definir(volume) {
        if (!nos) {
          if (volume < 0.005 || !sint.ativo) return;
          nos = montar();
          if (!nos) return;
        }
        nos.ganho.gain.setTargetAtTime(volume, nos.c.currentTime, 0.08);
      },
      parar() {
        if (!nos) return;
        try {
          nos.fonte.stop();
          nos.lfo?.stop();
        } catch {
          // contexto já fechado
        }
        nos.ganho.disconnect();
        nos = null;
      },
    };
  }
}
