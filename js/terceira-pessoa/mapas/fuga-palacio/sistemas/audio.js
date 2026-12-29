/** Ambiente sonoro: vento nos telhados, murmúrio distante da cidade e o crepitar dos braseiros. */
export function criarAudioFuga({ sintetizador }) {
  const sint = sintetizador;
  let laco = null;
  let tempo = 0;
  let esperaEstalo = 0;
  let esperaVoz = 1;

  function ruido(c, tipo, frequencia, q) {
    const fonte = c.createBufferSource();
    fonte.buffer = sint.ruido;
    fonte.loop = true;
    const filtro = c.createBiquadFilter();
    filtro.type = tipo;
    filtro.frequency.value = frequencia;
    filtro.Q.value = q;
    const ganho = c.createGain();
    ganho.gain.value = 0;
    fonte.connect(filtro).connect(ganho).connect(sint.mestre);
    fonte.start(0, Math.random());
    return { fonte, filtro, ganho };
  }

  function criarLaco() {
    const c = sint?.pronto();
    if (!c || !sint.mestre || !sint.ruido) return null;
    return {
      c,
      vento: ruido(c, "bandpass", 420, 0.5),
      cidade: ruido(c, "bandpass", 700, 1.2),
      fogo: ruido(c, "lowpass", 500, 0.7),
    };
  }

  return {
    atualizar(dt, { altura, sala, fogo }) {
      if (!laco && sint?.ativo) laco = criarLaco();
      if (!laco) return;
      tempo += dt;
      const agora = laco.c.currentTime;
      const rajada = 0.55 + 0.45 * Math.sin(tempo * 0.23) * Math.sin(tempo * 0.09 + 1.1);
      const alto = Math.min(1, Math.max(0, (altura - 8) / 24));
      laco.vento.ganho.gain.setTargetAtTime((0.05 + alto * 0.04) * rajada * (1 - sala * 0.7), agora, 0.6);
      laco.vento.filtro.frequency.setTargetAtTime(280 + rajada * 380, agora, 0.6);
      const murmurio = 0.7 + 0.3 * Math.sin(tempo * 1.3) * Math.sin(tempo * 0.47);
      laco.cidade.ganho.gain.setTargetAtTime(0.035 * murmurio * (1 - alto * 0.5) * (1 - sala * 0.8), agora, 0.3);
      laco.fogo.ganho.gain.setTargetAtTime(fogo * 0.06, agora, 0.2);

      esperaEstalo -= dt;
      if (fogo > 0.05 && esperaEstalo <= 0) {
        esperaEstalo = 0.05 + Math.random() * 0.25;
        sint.chiado({ duracao: 0.03 + Math.random() * 0.04, volume: 0.05 * fogo, filtro: { tipo: "highpass", de: 1500 + Math.random() * 2000 } });
      }
      esperaVoz -= dt;
      if (esperaVoz <= 0) {
        esperaVoz = 0.8 + Math.random() * 2.5;
        const v = 0.012 * (1 - sala) * (1 - alto * 0.5);
        if (v > 0.002) {
          const f = 160 + Math.random() * 160;
          sint.tom({ tipo: "triangle", de: f, para: f * (0.85 + Math.random() * 0.3), duracao: 0.25 + Math.random() * 0.3, volume: v, ataque: 0.08, filtro: { tipo: "lowpass", de: 700 } });
        }
      }
    },
    checkpoint() {
      if (!sint?.ativo) return;
      sint.tom({ tipo: "sine", de: 660, duracao: 0.25, volume: 0.05 });
      sint.tom({ tipo: "sine", de: 990, duracao: 0.4, volume: 0.05, atraso: 0.12 });
    },
    chegada() {
      if (!sint?.ativo) return;
      [392, 494, 587, 784].forEach((f, i) => sint.tom({ tipo: "triangle", de: f, duracao: 0.7, volume: 0.06, atraso: i * 0.14 }));
    },
    liberar() {
      if (!laco) return;
      for (const parte of [laco.vento, laco.cidade, laco.fogo]) {
        parte.fonte.stop();
        parte.ganho.disconnect();
      }
      laco = null;
    },
  };
}
