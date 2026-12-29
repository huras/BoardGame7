/**
 * Acústica de interior: resposta ao impulso sintética, tom de sala e passos com timbre por
 * superfície, todos enviados à reverberação.
 */

/** Resposta estéreo de uma sala: primeiras reflexões e cauda que escurece com o tempo. */
export function gerarImpulso(taxa, duracao, sorteio = Math.random) {
  const n = Math.floor(taxa * duracao);
  return [0, 1].map((canal) => {
    const d = new Float32Array(n);
    let filtro = 0;
    for (let i = 0; i < n; i += 1) {
      const t = i / n;
      const k = 0.75 - 0.68 * Math.sqrt(t);
      filtro += (sorteio() * 2 - 1 - filtro) * k;
      d[i] = filtro * Math.pow(1 - t, 3) * Math.min(1, i / (taxa * 0.03));
    }
    for (let r = 0; r < 8; r += 1) {
      const i = Math.floor(taxa * (0.018 + r * 0.017 + canal * 0.004 + sorteio() * 0.008));
      if (i < n) d[i] += (0.9 - r * 0.09) * (r % 2 ? -1 : 1);
    }
    return d;
  });
}

const PASSOS = {
  madeira: { corpo: [150, 85], ressoa: 320, ruido: 900, q: 1.6, cauda: 0.11, volume: 1 },
  concreto: { corpo: [110, 70], ressoa: 0, ruido: 2600, q: 0.9, cauda: 0.06, volume: 0.8 },
};

/**
 * @param {{ sintetizador: object | null, reverberacao?: number, mistura?: number, tomSala?: number }} o
 */
export function criarAudioInterior({ sintetizador: sint, reverberacao = 2.6, mistura = 0.5, tomSala = 0.05 }) {
  let g = null;
  let andado = 0;
  let pe = 0;
  let tempo = 0;

  function montar() {
    const c = sint?.pronto();
    if (!c || !sint.mestre || !sint.ruido) return null;
    const saida = c.createGain();
    saida.gain.value = 0;
    saida.connect(sint.mestre);
    const conv = c.createConvolver();
    const canais = gerarImpulso(c.sampleRate, reverberacao);
    const buf = c.createBuffer(2, canais[0].length, c.sampleRate);
    canais.forEach((d, i) => buf.copyToChannel(d, i));
    conv.buffer = buf;
    const molhado = c.createGain();
    molhado.gain.value = mistura;
    conv.connect(molhado).connect(saida);
    const seco = c.createGain();
    seco.connect(saida);
    seco.connect(conv);

    const fontes = [];
    const laco = (tipo, f, q, vol, destino) => {
      const fonte = c.createBufferSource();
      fonte.buffer = sint.ruido;
      fonte.loop = true;
      const filtro = c.createBiquadFilter();
      filtro.type = tipo;
      filtro.frequency.value = f;
      filtro.Q.value = q;
      const ganho = c.createGain();
      ganho.gain.value = vol;
      fonte.connect(filtro).connect(ganho).connect(destino);
      fonte.start(0, Math.random() * 0.5);
      fontes.push(fonte);
      return ganho;
    };
    const ar = laco("lowpass", 180, 0.7, tomSala, saida);
    laco("bandpass", 650, 0.8, tomSala * 0.12, seco);
    /* Zumbido discreto das luminárias. */
    const zumbido = c.createOscillator();
    zumbido.frequency.value = 120;
    const gz = c.createGain();
    gz.gain.value = tomSala * 0.04;
    zumbido.connect(gz).connect(saida);
    zumbido.start();
    fontes.push(zumbido);
    return { c, saida, seco, ar, fontes };
  }

  function envelope(t, vol, dur, destino) {
    const e = g.c.createGain();
    e.gain.setValueAtTime(0.0001, t);
    e.gain.exponentialRampToValueAtTime(vol, t + 0.004);
    e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    e.connect(destino);
    return e;
  }
  function tom(t, de, para, vol, dur, destino) {
    const o = g.c.createOscillator();
    o.frequency.setValueAtTime(de, t);
    o.frequency.exponentialRampToValueAtTime(para, t + dur);
    o.connect(envelope(t, vol, dur, destino));
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  function chiado(t, f, q, vol, dur, destino) {
    const s = g.c.createBufferSource();
    s.buffer = sint.ruido;
    const b = g.c.createBiquadFilter();
    b.type = "bandpass";
    b.frequency.value = f;
    b.Q.value = q;
    s.connect(b).connect(envelope(t, vol, dur, destino));
    s.start(t, Math.random() * 0.5, dur + 0.02);
  }

  function pisar(superficie, forca) {
    const p = PASSOS[superficie] ?? PASSOS.concreto;
    const t = g.c.currentTime + 0.005;
    const v = 0.92 + Math.random() * 0.16;
    const vol = p.volume * forca;
    let destino = g.seco;
    if (g.c.createStereoPanner) {
      destino = g.c.createStereoPanner();
      destino.pan.value = pe ? 0.12 : -0.12;
      destino.connect(g.seco);
    }
    pe ^= 1;
    tom(t, p.corpo[0] * v, p.corpo[1], 0.09 * vol, p.cauda, destino);
    if (p.ressoa) tom(t, p.ressoa * v, p.ressoa * 0.8, 0.025 * vol, 0.08, destino);
    chiado(t, p.ruido * v, p.q, 0.07 * vol, p.cauda * 0.7, destino);
    chiado(t + 0.07, p.ruido * 1.3, p.q, 0.025 * vol, 0.05, destino);
    /* Rangido ocasional do tênis no verniz. */
    if (superficie === "madeira" && forca > 1 && Math.random() < 0.12) tom(t + 0.03, 2300 * v, 2900, 0.008, 0.09, destino);
  }

  return {
    /** @param {{ dentro: boolean, superficie: string | null, velocidade: number }} q */
    atualizar(dt, { dentro, superficie, velocidade }) {
      if (!g && sint?.ativo) g = montar();
      if (!g) return;
      tempo += dt;
      const agora = g.c.currentTime;
      g.saida.gain.setTargetAtTime(dentro ? 1 : 0, agora, 0.25);
      g.ar.gain.setTargetAtTime(tomSala * (0.85 + 0.15 * Math.sin(tempo * 0.4)), agora, 0.5);
      if (!dentro || !superficie || !sint.tocando || velocidade < 0.4) return;
      andado += velocidade * dt;
      const passada = 0.75 + Math.min(velocidade, 7) * 0.12;
      if (andado > passada) {
        andado = 0;
        pisar(superficie, Math.min(1.4, 0.6 + velocidade * 0.14));
      }
    },
    liberar() {
      if (!g) return;
      for (const f of g.fontes) f.stop();
      g.saida.disconnect();
      g = null;
    },
  };
}
