/** Sons sintetizados da interface e um vento ambiente discreto. */
export function criarAudioMenu(volumeInicial = 0.7) {
  let ctx = null;
  let mestre = null;
  let volume = volumeInicial;

  function pronto() {
    if (!ctx) {
      const Contexto = window.AudioContext || window.webkitAudioContext;
      if (!Contexto) return null;
      ctx = new Contexto();
      mestre = ctx.createGain();
      mestre.gain.value = volume * 0.5;
      mestre.connect(ctx.destination);
      iniciarVento();
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function iniciarVento() {
    const n = ctx.sampleRate * 4;
    const buffer = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = buffer.getChannelData(0);
    let b = 0;
    for (let i = 0; i < n; i += 1) {
      b = (b + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      d[i] = b * 3.5;
    }
    // Emenda o fim no começo para o laço não estalar.
    const emenda = ctx.sampleRate * 0.25;
    for (let i = 0; i < emenda; i += 1) {
      const t = i / emenda;
      d[n - emenda + i] = d[n - emenda + i] * (1 - t) + d[i] * t;
    }
    const fonte = ctx.createBufferSource();
    fonte.buffer = buffer;
    fonte.loop = true;
    fonte.loopStart = 0.25;
    const filtro = ctx.createBiquadFilter();
    filtro.type = "bandpass";
    filtro.frequency.value = 420;
    filtro.Q.value = 0.6;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.08;
    const prof = ctx.createGain();
    prof.gain.value = 180;
    lfo.connect(prof).connect(filtro.frequency);
    const g = ctx.createGain();
    g.gain.value = 0.22;
    fonte.connect(filtro).connect(g).connect(mestre);
    fonte.start();
    lfo.start();
  }

  function tom(freq, { atraso = 0, duracao = 0.18, ganho = 0.12, tipo = "sine", ate = freq } = {}) {
    const c = pronto();
    if (!c || volume <= 0) return;
    const t = c.currentTime + atraso;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = tipo;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(ate, t + duracao);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(ganho, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duracao);
    o.connect(g).connect(mestre);
    o.start(t);
    o.stop(t + duracao + 0.02);
  }

  const SONS = {
    mover: () => tom(880, { duracao: 0.09, ganho: 0.06, tipo: "triangle", ate: 990 }),
    confirmar: () => {
      tom(587, { duracao: 0.3, ganho: 0.1 });
      tom(880, { atraso: 0.06, duracao: 0.45, ganho: 0.08 });
    },
    voltar: () => tom(660, { duracao: 0.16, ganho: 0.07, ate: 440 }),
    ajuste: () => tom(1175, { duracao: 0.06, ganho: 0.05, tipo: "triangle" }),
    iniciar: () => [392, 587, 784, 1175].forEach((f, i) => tom(f, { atraso: i * 0.09, duracao: 1.6, ganho: 0.07 })),
  };

  return {
    tocar(nome) {
      // Passar o mouse não é gesto: o contexto só nasce depois de um clique ou tecla.
      if (!ctx && navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
      SONS[nome]?.();
    },
    definirVolume(v) {
      volume = v;
      if (mestre) mestre.gain.setTargetAtTime(v * 0.5, ctx.currentTime, 0.05);
    },
    liberar() {
      ctx?.close();
      ctx = null;
    },
  };
}
