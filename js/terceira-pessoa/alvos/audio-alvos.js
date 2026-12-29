const VOLUME = 0.38;

/**
 * Sons dos alvos sintetizados com WebAudio: sino metálico (placas), baque (madeira/plástico),
 * vidro e metal quebrando, ricochete, queda do drone e o clique do alvo que surge.
 * O contexto só nasce no primeiro som e pausa com a aba oculta.
 */
export function criarAudioAlvos() {
  /** @type {AudioContext | null} */
  let ctx = null;
  let mestre = null;
  let ruido = null;

  function pronto() {
    if (!ctx) {
      const Contexto = window.AudioContext || window.webkitAudioContext;
      if (!Contexto) return null;
      ctx = new Contexto();
      mestre = ctx.createGain();
      mestre.gain.value = VOLUME;
      mestre.connect(ctx.destination);
      const amostras = Math.floor(ctx.sampleRate * 0.6);
      ruido = ctx.createBuffer(1, amostras, ctx.sampleRate);
      const dados = ruido.getChannelData(0);
      for (let i = 0; i < amostras; i += 1) dados[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === "suspended" && !document.hidden) ctx.resume();
    return ctx;
  }

  const aoMudarVisibilidade = () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend();
    else ctx.resume();
  };
  document.addEventListener("visibilitychange", aoMudarVisibilidade);

  function envelope(c, volume, duracao, ataque = 0.004) {
    const g = c.createGain();
    const t = c.currentTime;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(volume, t + ataque);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duracao);
    return g;
  }

  function tom(c, tipo, de, para, duracao, volume) {
    const t = c.currentTime;
    const osc = c.createOscillator();
    osc.type = tipo;
    osc.frequency.setValueAtTime(de, t);
    if (para !== de) osc.frequency.exponentialRampToValueAtTime(para, t + duracao);
    osc.connect(envelope(c, volume, duracao)).connect(mestre);
    osc.start(t);
    osc.stop(t + duracao + 0.02);
  }

  function chiado(c, tipoFiltro, frequencia, duracao, volume, q = 0.8) {
    const t = c.currentTime;
    const fonte = c.createBufferSource();
    fonte.buffer = ruido;
    const filtro = c.createBiquadFilter();
    filtro.type = tipoFiltro;
    filtro.frequency.value = frequencia;
    filtro.Q.value = q;
    fonte.connect(filtro).connect(envelope(c, volume, duracao, 0.002)).connect(mestre);
    fonte.start(t);
    fonte.stop(t + duracao + 0.02);
  }

  return {
    /** Sino de aço: parciais inarmônicas com decaimento longo. @param {number} [altura] multiplica o tom */
    metal(altura = 1) {
      const c = pronto();
      if (!c) return;
      const f = 820 * altura;
      tom(c, "sine", f, f, 0.9, 0.2);
      tom(c, "sine", f * 2.76, f * 2.7, 0.45, 0.08);
      tom(c, "sine", f * 5.4, f * 5.3, 0.2, 0.04);
      chiado(c, "highpass", 3500, 0.03, 0.12);
    },
    /** Baque seco de madeira/plástico. */
    baque(altura = 1) {
      const c = pronto();
      if (!c) return;
      tom(c, "sine", 210 * altura, 90 * altura, 0.14, 0.32);
      chiado(c, "bandpass", 1100 * altura, 0.07, 0.25, 1.2);
    },
    /** Vidro e metal quebrando: estouro de ruído agudo com estalos. */
    quebrar() {
      const c = pronto();
      if (!c) return;
      chiado(c, "highpass", 2400, 0.4, 0.3);
      chiado(c, "bandpass", 5200, 0.22, 0.18, 3);
      tom(c, "triangle", 1900, 700, 0.18, 0.06);
      tom(c, "sine", 140, 45, 0.3, 0.28);
    },
    ricochete() {
      const c = pronto();
      if (!c) return;
      tom(c, "sine", 2600, 1500, 0.22, 0.12);
      chiado(c, "highpass", 4000, 0.04, 0.14);
    },
    /** Drone atingido: motor morrendo. */
    abatido() {
      const c = pronto();
      if (!c) return;
      tom(c, "sawtooth", 420, 60, 0.6, 0.09);
      chiado(c, "lowpass", 900, 0.25, 0.2);
    },
    /** Clique mecânico baixinho do alvo que surge (não cria o contexto: toca só depois do primeiro tiro). */
    surgir() {
      if (!ctx) return;
      const c = pronto();
      if (!c) return;
      tom(c, "square", 300, 180, 0.05, 0.035);
    },
    liberar() {
      document.removeEventListener("visibilitychange", aoMudarVisibilidade);
      ctx?.close();
      ctx = null;
    },
  };
}
