const CONFIG = {
  rapido: { de: 1250, para: 260, duracao: 0.1, volume: 0.22 },
  carregado: { de: 520, para: 55, duracao: 0.42, volume: 0.34, ruido: 0.28 },
  carga: { de: 170, para: 760, volume: 0.07, vibratoCheio: 18 },
  transformar: { volume: 0.12 },
  impacto: { volume: 0.16 },
};

/**
 * Sons do canhão (e do mecanismo do braço): tiro rápido em onda quadrada com queda de tom,
 * tiro carregado com serra e ruído filtrado, zumbido de carga que sobe de tom (vibrato no
 * nível cheio), o estalo mecânico da transformação e o reforço do tiro carregado.
 * @param {ReturnType<typeof import("./sintetizador.js").criarSintetizador>} sint
 */
export function criarAudioCanhao(sint) {
  /** Zumbido da carga em andamento. */
  let carga = null;

  function tiroRapido() {
    const { de, para, duracao, volume } = CONFIG.rapido;
    sint.tom({ tipo: "square", de, para, duracao, volume, filtro: { de: 3800 } });
  }

  function tiroCarregado(nivel) {
    const { de, para, duracao, volume, ruido } = CONFIG.carregado;
    const dur = duracao * (nivel >= 2 ? 1.25 : 0.85);
    const vol = volume * (nivel >= 2 ? 1 : 0.75);
    sint.tom({ tipo: "sawtooth", de: de * (nivel >= 2 ? 0.8 : 1.1), para, duracao: dur, volume: vol, filtro: { de: 5200, para: 500 } });
    sint.tom({ de: 140, para: 40, duracao: dur, volume: vol, filtro: { de: 5200, para: 500 } });
    sint.chiado({ duracao: dur * 0.8, volume: ruido * vol, filtro: { tipo: "bandpass", de: 3200, para: 300, q: 0.8 } });
  }

  /** Dois estalos (trava dos segmentos) com um "vuush" de servo entre eles. */
  function transformar(abrindo = true) {
    const { volume } = CONFIG.transformar;
    for (const [atraso, freq] of abrindo ? [[0, 1900], [0.12, 1400]] : [[0, 1200], [0.14, 1700]]) {
      sint.chiado({ atraso, duracao: 0.035, volume, filtro: { tipo: "highpass", de: freq } });
    }
    sint.tom({ tipo: "triangle", de: abrindo ? 320 : 640, para: abrindo ? 640 : 320, duracao: 0.15, volume: volume * 0.5 });
  }

  /** Baque do tiro na parede: ruído grave filtrado, mais longo nos níveis altos. */
  function impacto(nivel) {
    const dur = 0.09 + nivel * 0.08;
    sint.chiado({ duracao: dur, volume: CONFIG.impacto.volume * (1 + nivel * 0.5), filtro: { de: 2400 - nivel * 500, para: 180 } });
  }

  /** Tiro fraco absorvido pelo carregado: arpejo que sobe e um estouro de energia. */
  function reforco(poder) {
    const base = 520 * (1 + poder * 0.12);
    for (const [i, mult] of [1, 1.5, 2, 3].entries()) {
      sint.tom({ tipo: "square", de: base * mult, para: base * mult * 1.06, duracao: 0.07, volume: 0.07, atraso: i * 0.035, filtro: { de: 4200 } });
    }
    sint.tom({ tipo: "sawtooth", de: 180, para: 900, duracao: 0.22, volume: 0.16, filtro: { de: 900, para: 5200 } });
    sint.chiado({ duracao: 0.25, volume: 0.12, filtro: { tipo: "bandpass", de: 600, para: 4800, q: 1.2 } });
  }

  function iniciarCarga() {
    const c = sint.pronto();
    if (!c || carga) return;
    const t = c.currentTime;
    const ganho = c.createGain();
    ganho.gain.setValueAtTime(0.0001, t);
    ganho.gain.exponentialRampToValueAtTime(CONFIG.carga.volume, t + 0.12);
    const a = c.createOscillator();
    a.type = "sine";
    const b = c.createOscillator();
    b.type = "triangle";
    b.detune.value = 9;
    const vibrato = c.createOscillator();
    vibrato.frequency.value = 0;
    const profundidade = c.createGain();
    profundidade.gain.value = 0;
    vibrato.connect(profundidade);
    profundidade.connect(a.frequency);
    profundidade.connect(b.frequency);
    a.frequency.value = CONFIG.carga.de;
    b.frequency.value = CONFIG.carga.de * 2;
    a.connect(ganho);
    b.connect(ganho);
    ganho.connect(sint.mestre);
    for (const o of [a, b, vibrato]) o.start(t);
    carga = { c, a, b, vibrato, profundidade, ganho };
  }

  /** @param {number} fracao 0..1 @param {number} nivel */
  function definirCarga(fracao, nivel) {
    if (!carga) return;
    const t = carga.c.currentTime;
    const f = CONFIG.carga.de + (CONFIG.carga.para - CONFIG.carga.de) * fracao;
    carga.a.frequency.setTargetAtTime(f, t, 0.03);
    carga.b.frequency.setTargetAtTime(f * 2, t, 0.03);
    const cheio = nivel >= 2;
    carga.vibrato.frequency.setTargetAtTime(cheio ? CONFIG.carga.vibratoCheio : 0, t, 0.05);
    carga.profundidade.gain.setTargetAtTime(cheio ? f * 0.06 : 0, t, 0.05);
  }

  function pararCarga() {
    if (!carga) return;
    const t = carga.c.currentTime;
    const { a, b, vibrato, ganho } = carga;
    ganho.gain.cancelScheduledValues(t);
    ganho.gain.setValueAtTime(Math.max(0.0001, ganho.gain.value), t);
    ganho.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
    for (const o of [a, b, vibrato]) o.stop(t + 0.1);
    carga = null;
  }

  return {
    tiroRapido,
    tiroCarregado,
    transformar,
    impacto,
    reforco,
    iniciarCarga,
    definirCarga,
    pararCarga,
  };
}
