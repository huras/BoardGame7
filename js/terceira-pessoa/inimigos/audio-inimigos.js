/** Distância de referência e máxima do panner (m) e queda com a distância. */
const ESPACO = { referencia: 4, maxima: 60, queda: 1.15 };
/** Intervalo mínimo entre zunidos e entre avisos de voz da mesma inimiga (s). */
const INTERVALO_ZUNIDO = 0.1;

/**
 * Sons das inimigas no espaço (HRTF): cada som curto ganha um PannerNode na posição de onde
 * saiu e o ouvinte acompanha a câmera. Usa o mesmo sintetizador (contexto, mestre e ruído) das
 * armas do jogador; o timbre é mais grave e áspero, para o ouvido separar "meu tiro" de "tiro nelas".
 * Também os sons do jogador apanhando (escudo, vida), que não são posicionais.
 * @param {ReturnType<typeof import("../combate/audio/sintetizador.js").criarSintetizador>} sint
 */
export function criarAudioInimigos(sint) {
  /** Zumbidos de carga em andamento, por inimiga. */
  const cargas = new Map();
  let ultimoZunido = -1;

  function panner(c, p) {
    const n = c.createPanner();
    n.panningModel = "HRTF";
    n.distanceModel = "inverse";
    n.refDistance = ESPACO.referencia;
    n.maxDistance = ESPACO.maxima;
    n.rolloffFactor = ESPACO.queda;
    n.positionX.value = p.x;
    n.positionY.value = p.y;
    n.positionZ.value = p.z;
    n.connect(sint.mestre);
    return n;
  }

  function filtro(c, t, duracao, { tipo = "lowpass", de, para = de, q = 1 }) {
    const f = c.createBiquadFilter();
    f.type = tipo;
    f.Q.value = q;
    f.frequency.setValueAtTime(de, t);
    if (para !== de) f.frequency.exponentialRampToValueAtTime(para, t + duracao);
    return f;
  }

  /** Tom com glissando que sai de `p`. */
  function tomEm(p, { tipo = "sine", de, para = de, duracao, volume, atraso = 0, filtro: f = null }) {
    const c = sint.pronto();
    if (!c) return;
    const t = c.currentTime + atraso;
    const osc = c.createOscillator();
    osc.type = tipo;
    osc.frequency.setValueAtTime(de, t);
    if (para !== de) osc.frequency.exponentialRampToValueAtTime(para, t + duracao);
    let saida = osc;
    if (f) saida = saida.connect(filtro(c, t, duracao, f));
    saida.connect(sint.envelope(c, volume, duracao, t)).connect(panner(c, p));
    osc.start(t);
    osc.stop(t + duracao + 0.03);
  }

  /** Ruído filtrado que sai de `p`. */
  function chiadoEm(p, { duracao, volume, atraso = 0, filtro: f }) {
    const c = sint.pronto();
    if (!c || !sint.ruido) return;
    const t = c.currentTime + atraso;
    const fonte = c.createBufferSource();
    fonte.buffer = sint.ruido;
    fonte.connect(filtro(c, t, duracao, f)).connect(sint.envelope(c, volume, duracao, t)).connect(panner(c, p));
    fonte.start(t, Math.random() * 0.5);
    fonte.stop(t + duracao + 0.03);
  }

  return {
    /** Ouvinte na câmera (posição e orientação), uma vez por quadro. */
    atualizarOuvinte(camera) {
      if (!sint.ativo) return;
      const c = sint.pronto();
      if (!c) return;
      const l = c.listener;
      const e = camera.matrixWorld.elements;
      if (l.positionX) {
        l.positionX.value = e[12];
        l.positionY.value = e[13];
        l.positionZ.value = e[14];
        l.forwardX.value = -e[8];
        l.forwardY.value = -e[9];
        l.forwardZ.value = -e[10];
        l.upX.value = e[4];
        l.upY.value = e[5];
        l.upZ.value = e[6];
      } else {
        l.setPosition(e[12], e[13], e[14]);
        l.setOrientation(-e[8], -e[9], -e[10], e[4], e[5], e[6]);
      }
    },
    tiro(p, nivel) {
      if (nivel === 0) {
        tomEm(p, { tipo: "square", de: 820, para: 170, duracao: 0.12, volume: 0.26, filtro: { de: 2600 } });
        chiadoEm(p, { duracao: 0.06, volume: 0.12, filtro: { tipo: "bandpass", de: 2400, para: 900, q: 0.9 } });
        return;
      }
      tomEm(p, { tipo: "sawtooth", de: 380, para: 45, duracao: 0.55, volume: 0.38, filtro: { de: 4200, para: 380 } });
      tomEm(p, { de: 110, para: 32, duracao: 0.55, volume: 0.36 });
      chiadoEm(p, { duracao: 0.45, volume: 0.22, filtro: { tipo: "bandpass", de: 2600, para: 260, q: 0.8 } });
    },
    impacto(p, nivel) {
      chiadoEm(p, { duracao: 0.1 + nivel * 0.08, volume: 0.15 * (1 + nivel * 0.5), filtro: { de: 2000 - nivel * 400, para: 160 } });
    },
    /** Aviso do carregado: zumbido grave que sobe, preso à inimiga (o jogador ouve de onde vem). */
    iniciarCarga(chave, p) {
      const c = sint.pronto();
      if (!c || cargas.has(chave)) return;
      const t = c.currentTime;
      const ganho = c.createGain();
      ganho.gain.setValueAtTime(0.0001, t);
      ganho.gain.exponentialRampToValueAtTime(0.16, t + 0.15);
      const a = c.createOscillator();
      a.type = "sawtooth";
      a.frequency.setValueAtTime(90, t);
      a.frequency.exponentialRampToValueAtTime(420, t + 1.15);
      const lfo = c.createOscillator();
      lfo.frequency.setValueAtTime(6, t);
      lfo.frequency.linearRampToValueAtTime(22, t + 1.15);
      const prof = c.createGain();
      prof.gain.value = 0.08;
      lfo.connect(prof).connect(ganho.gain);
      const f = filtro(c, t, 1.15, { de: 600, para: 3200, q: 4 });
      const pan = panner(c, p);
      a.connect(f).connect(ganho).connect(pan);
      a.start(t);
      lfo.start(t);
      cargas.set(chave, { c, a, lfo, ganho, pan });
    },
    moverCarga(chave, p) {
      const carga = cargas.get(chave);
      if (!carga) return;
      carga.pan.positionX.value = p.x;
      carga.pan.positionY.value = p.y;
      carga.pan.positionZ.value = p.z;
    },
    pararCarga(chave) {
      const carga = cargas.get(chave);
      if (!carga) return;
      const t = carga.c.currentTime;
      carga.ganho.gain.cancelScheduledValues(t);
      carga.ganho.gain.setValueAtTime(Math.max(0.0001, carga.ganho.gain.value), t);
      carga.ganho.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
      carga.a.stop(t + 0.1);
      carga.lfo.stop(t + 0.1);
      cargas.delete(chave);
    },
    /** Tiro passando perto da cabeça: sopro que desce de tom, do lado por onde passou. */
    zunido(p) {
      const c = sint.pronto();
      if (!c || c.currentTime - ultimoZunido < INTERVALO_ZUNIDO) return;
      ultimoZunido = c.currentTime;
      chiadoEm(p, { duracao: 0.16, volume: 0.3, filtro: { tipo: "bandpass", de: 5200, para: 1100, q: 2.2 } });
      tomEm(p, { tipo: "triangle", de: 1900, para: 700, duracao: 0.12, volume: 0.05 });
    },
    /** Viu o jogador: dois bipes que sobem (o rádio do esquadrão). */
    avistou(p) {
      tomEm(p, { tipo: "square", de: 880, duracao: 0.07, volume: 0.09, filtro: { de: 3000 } });
      tomEm(p, { tipo: "square", de: 1320, duracao: 0.09, volume: 0.09, atraso: 0.09, filtro: { de: 3000 } });
    },
    /** Desconfiou (barulho, vislumbre): um bipe interrogativo. */
    suspeitou(p) {
      tomEm(p, { tipo: "triangle", de: 620, para: 900, duracao: 0.16, volume: 0.07 });
    },
    /** Perdeu o jogador e voltou ao posto: bipe que desce. */
    desistiu(p) {
      tomEm(p, { tipo: "triangle", de: 900, para: 480, duracao: 0.22, volume: 0.06 });
    },
    /** Granada/explosão por perto: bipe de alarme rápido. */
    alarme(p) {
      for (let i = 0; i < 3; i += 1) tomEm(p, { tipo: "square", de: 1500, duracao: 0.045, volume: 0.07, atraso: i * 0.07, filtro: { de: 4000 } });
    },
    /** Inimiga caindo: o sistema desligando. */
    desligou(p) {
      tomEm(p, { tipo: "sawtooth", de: 640, para: 38, duracao: 0.9, volume: 0.22, filtro: { de: 3000, para: 200 } });
      chiadoEm(p, { duracao: 0.3, volume: 0.25, filtro: { tipo: "bandpass", de: 3500, para: 500, q: 1 } });
      tomEm(p, { tipo: "square", de: 220, duracao: 0.05, volume: 0.1, atraso: 0.05 });
    },
    /**
     * Desligada voltando: relés estalando, chiado de energia subindo, servos e o alarme no fim.
     * @param {number} [duracao] quanto o levantar dura (s): o alarme cai perto do fim
     */
    boot(p, duracao = 3.5) {
      for (let i = 0; i < 4; i += 1) {
        tomEm(p, { tipo: "square", de: 180 + i * 40, duracao: 0.025, volume: 0.12, atraso: i * 0.09 + (i % 2) * 0.03, filtro: { de: 2400 } });
      }
      chiadoEm(p, { duracao: 1.4, volume: 0.16, atraso: 0.2, filtro: { tipo: "bandpass", de: 300, para: 4200, q: 1.6 } });
      tomEm(p, { tipo: "sawtooth", de: 42, para: 520, duracao: 1.6, volume: 0.18, atraso: 0.25, filtro: { de: 500, para: 3600 } });
      tomEm(p, { tipo: "triangle", de: 220, para: 330, duracao: 0.5, volume: 0.07, atraso: duracao * 0.45, filtro: { de: 1800 } });
      tomEm(p, { tipo: "triangle", de: 260, para: 180, duracao: 0.45, volume: 0.07, atraso: duracao * 0.62, filtro: { de: 1800 } });
      const fim = Math.max(1.2, duracao - 0.35);
      for (let i = 0; i < 3; i += 1) tomEm(p, { tipo: "square", de: 1500, duracao: 0.05, volume: 0.09, atraso: fim + i * 0.08, filtro: { de: 4000 } });
    },
    /** Zumbido baixo da desligada (pista para quem chega perto); `nivel` 0..1 pela distância. */
    zumbidoDesligada(p, nivel) {
      if (nivel <= 0) return;
      tomEm(p, { tipo: "sawtooth", de: 58, para: 56, duracao: 1.1, volume: 0.035 + nivel * 0.06, filtro: { de: 260, q: 3 } });
      tomEm(p, { de: 116, duracao: 1.1, volume: 0.015 + nivel * 0.03 });
    },
    /** Golpe no jogador: estalo no escudo ou baque seco na vida. */
    jogadorAtingido(noEscudo, forca) {
      if (noEscudo) {
        sint.tom({ tipo: "triangle", de: 2400, para: 1300, duracao: 0.09, volume: 0.1 + forca * 0.1 });
        sint.chiado({ duracao: 0.07, volume: 0.1, filtro: { tipo: "highpass", de: 3500 } });
      } else {
        sint.tom({ de: 120, para: 55, duracao: 0.16, volume: 0.28 + forca * 0.15 });
        sint.chiado({ duracao: 0.1, volume: 0.18, filtro: { de: 900, para: 200 } });
      }
    },
    escudoQuebrou() {
      sint.chiado({ duracao: 0.35, volume: 0.25, filtro: { tipo: "bandpass", de: 6000, para: 900, q: 1.4 } });
      sint.tom({ tipo: "sawtooth", de: 1600, para: 180, duracao: 0.3, volume: 0.12, filtro: { de: 5000, para: 600 } });
    },
    escudoVoltando() {
      sint.tom({ tipo: "sine", de: 300, para: 1200, duracao: 0.45, volume: 0.08 });
    },
    abatida() {
      sint.tom({ tipo: "sawtooth", de: 300, para: 40, duracao: 1.2, volume: 0.22, filtro: { de: 2000, para: 120 } });
    },
    renasceu() {
      for (const [i, f] of [440, 660, 880].entries()) sint.tom({ tipo: "triangle", de: f, duracao: 0.12, volume: 0.07, atraso: i * 0.08 });
    },
    pararTudo() {
      for (const chave of [...cargas.keys()]) this.pararCarga(chave);
    },
  };
}
