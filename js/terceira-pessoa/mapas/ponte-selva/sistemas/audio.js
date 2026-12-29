/** Ambiente sonoro da selva: vento no cânion, rio ao fundo, insetos, pássaros e rangidos da ponte. */
export function criarAudioSelva({ sintetizador }) {
  const sint = sintetizador;
  let laco = null;
  let tempo = 0;
  let esperaPassaro = 2;
  let esperaInseto = 0.5;
  let esperaRangido = 3;
  let passo = 0;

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
      vento: ruido(c, "bandpass", 380, 0.6),
      rio: ruido(c, "lowpass", 260, 0.7),
      folhas: ruido(c, "highpass", 3200, 0.5),
    };
  }

  const pronto = () => !!sint?.tocando;

  function rangido(forca = 1) {
    if (!pronto()) return;
    const f = 140 + Math.random() * 120;
    const d = 0.18 + Math.random() * 0.25;
    sint.tom({ tipo: "sawtooth", de: f, para: f * (0.7 + Math.random() * 0.6), duracao: d, volume: 0.025 * forca, ataque: 0.05, filtro: { tipo: "bandpass", de: 700, para: 1100, q: 4 } });
    sint.chiado({ duracao: d * 0.8, volume: 0.03 * forca, ataque: 0.04, filtro: { tipo: "bandpass", de: 500, para: 900, q: 3 } });
  }

  function tabua() {
    sint.tom({ tipo: "sine", de: 120 + Math.random() * 40, para: 70, duracao: 0.09, volume: 0.05 });
    sint.chiado({ duracao: 0.05, volume: 0.025, filtro: { tipo: "bandpass", de: 900, q: 1.5 } });
    if (Math.random() < 0.3) rangido(0.8);
  }

  function passaro() {
    const base = 1800 + Math.random() * 1600;
    const notas = 2 + Math.floor(Math.random() * 4);
    for (let i = 0; i < notas; i += 1) {
      const f = base * (0.9 + Math.random() * 0.3);
      sint.tom({ tipo: "sine", de: f, para: f * (Math.random() < 0.5 ? 1.3 : 0.75), duracao: 0.09 + Math.random() * 0.08, volume: 0.012, atraso: i * 0.14, ataque: 0.02 });
    }
  }

  function inseto() {
    const f = 4200 + Math.random() * 1500;
    for (let i = 0; i < 6; i += 1) sint.chiado({ duracao: 0.03, volume: 0.006, atraso: i * 0.05, filtro: { tipo: "bandpass", de: f, q: 12 } });
  }

  return {
    /** @param {number} dt @param {{ ponte: boolean, velocidade: number, luta: boolean }} q */
    atualizar(dt, { ponte, velocidade, luta }) {
      if (!laco && sint?.ativo) laco = criarLaco();
      if (!laco) return;
      tempo += dt;
      const agora = laco.c.currentTime;
      const rajada = 0.55 + 0.45 * Math.sin(tempo * 0.21) * Math.sin(tempo * 0.08 + 1.3);
      laco.vento.ganho.gain.setTargetAtTime((ponte ? 0.08 : 0.045) * rajada, agora, 0.6);
      laco.vento.filtro.frequency.setTargetAtTime(260 + rajada * 360, agora, 0.6);
      laco.rio.ganho.gain.setTargetAtTime(ponte ? 0.07 : 0.04, agora, 1);
      laco.folhas.ganho.gain.setTargetAtTime((ponte ? 0.004 : 0.012) * rajada, agora, 0.4);
      if (!pronto()) return;

      esperaPassaro -= dt;
      if (esperaPassaro <= 0) {
        esperaPassaro = 2.5 + Math.random() * 5;
        if (!luta) passaro();
      }
      esperaInseto -= dt;
      if (esperaInseto <= 0) {
        esperaInseto = 1 + Math.random() * 2.5;
        inseto();
      }
      if (ponte) {
        passo += velocidade * dt;
        if (passo > 0.75) {
          passo = 0;
          tabua();
        }
        esperaRangido -= dt;
        if (esperaRangido <= 0) {
          esperaRangido = 2 + Math.random() * 4;
          rangido(1.2);
        }
      }
    },
    rangido,
    moeda() {
      if (!pronto()) return;
      sint.tom({ tipo: "triangle", de: 1568, duracao: 0.18, volume: 0.04 });
      sint.tom({ tipo: "sine", de: 2349, duracao: 0.35, volume: 0.035, atraso: 0.06 });
    },
    pagar() {
      if (!pronto()) return;
      for (let i = 0; i < 5; i += 1) sint.tom({ tipo: "triangle", de: 1400 + i * 130, duracao: 0.2, volume: 0.03, atraso: i * 0.08 });
    },
    golpe() {
      if (!pronto()) return;
      sint.chiado({ duracao: 0.18, volume: 0.06, ataque: 0.06, filtro: { tipo: "bandpass", de: 400, para: 1600, q: 1.2 } });
    },
    impacto(forca = 1) {
      if (!pronto()) return;
      sint.tom({ tipo: "sine", de: 150, para: 55, duracao: 0.16, volume: 0.12 * forca });
      sint.chiado({ duracao: 0.08, volume: 0.07 * forca, filtro: { tipo: "lowpass", de: 1800, para: 400 } });
    },
    checkpoint() {
      if (!pronto()) return;
      sint.tom({ tipo: "sine", de: 587, duracao: 0.25, volume: 0.04 });
      sint.tom({ tipo: "sine", de: 880, duracao: 0.4, volume: 0.04, atraso: 0.12 });
    },
    chegada() {
      if (!pronto()) return;
      [392, 494, 587, 784].forEach((f, i) => sint.tom({ tipo: "triangle", de: f, duracao: 0.7, volume: 0.05, atraso: i * 0.14 }));
    },
    liberar() {
      if (!laco) return;
      for (const parte of [laco.vento, laco.rio, laco.folhas]) {
        parte.fonte.stop();
        parte.ganho.disconnect();
      }
      laco = null;
    },
  };
}
