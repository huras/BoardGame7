/**
 * Som da caverna: um laço contínuo (ronco grave da montanha + chiado da lava que cresce perto
 * dela, abafado nos tubos), estalos das bolhas que estouram perto e o rugido dos gêiseres.
 * Na galeria, a camada "quieta demais": vento do cânion, rangidos da estrutura, pingos, o zumbido
 * das lâmpadas cansadas e, de vez em quando, o sino do sistema de avisos ecoando sem ninguém.
 * A nave tem motor contínuo com Doppler (ela chega rápida pelo cânion).
 * O laço só nasce depois que o contexto de áudio já existe (algum gesto da usuária tocou som).
 * @param {{ sintetizador: any }} p
 */

/** Velocidade do som (m/s) para o Doppler. */
const SOM = 343;
/** Vento e sons esparsos da galeria cedem espaço para a trilha que toca lá. */
const SOB_TRILHA = 0.7;

export function criarAudioCaverna({ sintetizador }) {
  const sint = sintetizador;
  let laco = null;

  function ruidoEmLaco(c, tipo, frequencia, q = 0.7) {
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

  function osciladorEmLaco(c, tipo, frequencia, corte = 0) {
    const osc = c.createOscillator();
    osc.type = tipo;
    osc.frequency.value = frequencia;
    const ganho = c.createGain();
    ganho.gain.value = 0;
    if (corte) {
      const filtro = c.createBiquadFilter();
      filtro.type = "lowpass";
      filtro.frequency.value = corte;
      osc.connect(filtro).connect(ganho).connect(sint.mestre);
    } else {
      osc.connect(ganho).connect(sint.mestre);
    }
    osc.start();
    return { osc, ganho };
  }

  function criarLaco() {
    const c = sint?.pronto();
    if (!c || !sint.mestre || !sint.ruido) return null;
    return {
      c,
      grave: ruidoEmLaco(c, "lowpass", 140),
      lava: ruidoEmLaco(c, "bandpass", 900, 0.6),
      zumbido: osciladorEmLaco(c, "sine", 36),
      // Motor da nave: ronco serrilhado abafado, assobio da turbina e sopro da exaustão.
      ronco: osciladorEmLaco(c, "sawtooth", 52, 220),
      assobio: osciladorEmLaco(c, "sine", 900),
      jato: ruidoEmLaco(c, "bandpass", 500, 0.7),
      // Galeria: vento do cânion e zumbido elétrico das lâmpadas piscando.
      vento: ruidoEmLaco(c, "bandpass", 380, 0.5),
      lampada: osciladorEmLaco(c, "square", 120, 700),
    };
  }

  const ultimoRugido = new Map();
  let esperaEstalo = 0;
  let esperaAlarme = 0;
  let esperaRangido = 6;
  let esperaPingo = 2;
  let esperaSino = 25;
  let tempo = 0;

  /** Eventos da chegada da nave (volume já atenuado pela distância). */
  function somNave(evento, v) {
    if (evento === "chegada") {
      // Aviso do sistema: dois tons longos, como quem chama uma equipe que não está mais ali.
      sint.tom({ tipo: "sine", de: 784, duracao: 0.5, volume: 0.06, ataque: 0.02 });
      sint.tom({ tipo: "sine", de: 587, duracao: 0.8, volume: 0.06, atraso: 0.55 });
    } else if (evento === "descida") {
      sint.tom({ tipo: "sine", de: 75, para: 38, duracao: 0.7, volume: 0.3 * v });
      sint.chiado({ duracao: 0.9, volume: 0.12 * v, filtro: { tipo: "lowpass", de: 900, para: 200 } });
    } else if (evento === "toque") {
      sint.tom({ tipo: "sine", de: 95, para: 28, duracao: 0.6, volume: 0.45 * v });
      sint.chiado({ duracao: 0.35, volume: 0.2 * v, filtro: { tipo: "lowpass", de: 1400, para: 300 } });
      // Travas: dois estalos metálicos e o sopro pneumático.
      for (const atraso of [0.55, 0.75]) sint.tom({ tipo: "square", de: 180, para: 90, duracao: 0.08, volume: 0.12 * v, atraso, filtro: { de: 1200 } });
      sint.chiado({ duracao: 0.9, volume: 0.1 * v, atraso: 0.8, filtro: { tipo: "bandpass", de: 3200, para: 1400, q: 0.8 } });
    } else if (evento === "pronta") {
      sint.chiado({ duracao: 0.7, volume: 0.1 * v, filtro: { tipo: "bandpass", de: 2600, para: 900, q: 0.9 } });
      sint.tom({ tipo: "sine", de: 660, duracao: 0.22, volume: 0.07 * v, atraso: 0.3 });
      sint.tom({ tipo: "sine", de: 990, duracao: 0.3, volume: 0.07 * v, atraso: 0.52 });
    } else if (evento === "capota") {
      // Pistão da capota: sopro pneumático e o baque da trava no fim do curso.
      sint.chiado({ duracao: 1.1, volume: 0.09 * v, filtro: { tipo: "bandpass", de: 1800, para: 700, q: 0.9 } });
      sint.tom({ tipo: "square", de: 140, para: 70, duracao: 0.09, volume: 0.1 * v, atraso: 1.05, filtro: { de: 900 } });
    } else if (evento === "decolagem") {
      // Turbinas enchendo: o grave sobe e o sopro abre.
      sint.tom({ tipo: "sawtooth", de: 45, para: 110, duracao: 1.4, volume: 0.12 * v, filtro: { de: 500 } });
      sint.chiado({ duracao: 1.6, volume: 0.16 * v, filtro: { tipo: "lowpass", de: 300, para: 2200 } });
    } else if (evento === "pousoPiloto") {
      sint.tom({ tipo: "sine", de: 90, para: 30, duracao: 0.5, volume: 0.4 * v });
      sint.chiado({ duracao: 0.3, volume: 0.16 * v, filtro: { tipo: "lowpass", de: 1300, para: 300 } });
      // Amortecedores do trem assentando.
      sint.chiado({ duracao: 0.6, volume: 0.06 * v, atraso: 0.2, filtro: { tipo: "bandpass", de: 2400, para: 1200, q: 1.2 } });
    }
  }

  /** Camada quieta da galeria: sons esparsos que só aparecem com a jogadora lá dentro. */
  function somGaleria(dt, externa) {
    esperaRangido -= dt;
    esperaPingo -= dt;
    esperaSino -= dt;
    if (esperaRangido <= 0) {
      // Rangido longo de aço dilatando: grave, com a afinação escorregando.
      const de = 70 + Math.random() * 60;
      sint.tom({ tipo: "sawtooth", de, para: de * (0.7 + Math.random() * 0.2), duracao: 1.6 + Math.random() * 1.6, volume: 0.035 * externa, ataque: 0.4, filtro: { tipo: "bandpass", de: 420, para: 260, q: 3 } });
      esperaRangido = 7 + Math.random() * 10;
    }
    if (esperaPingo <= 0) {
      const de = 1500 + Math.random() * 1200;
      sint.tom({ tipo: "sine", de, para: de * 0.55, duracao: 0.12, volume: 0.03 * externa * (0.4 + Math.random() * 0.6) });
      esperaPingo = 1.5 + Math.random() * 4.5;
    }
    if (esperaSino <= 0) {
      // Sino do sistema de avisos, longe, com eco.
      for (const [atraso, volume] of [[0, 0.045], [0.9, 0.02], [1.8, 0.009]]) {
        sint.tom({ tipo: "sine", de: 659, duracao: 0.7, volume: volume * externa, atraso });
        sint.tom({ tipo: "sine", de: 523, duracao: 0.9, volume: volume * externa, atraso: atraso + 0.4 });
      }
      esperaSino = 55 + Math.random() * 50;
    }
  }

  return {
    /**
     * @param {number} dt
     * @param {{
     *   foco: { x: number, y: number, z: number },
     *   distanciaLava: number,
     *   fria: number,
     *   externa?: number,
     *   lampada?: number,
     *   estouros: { x: number, y: number, z: number, raio: number }[],
     *   geiseres: { id: string, x: number, y: number, z: number, fase: string }[],
     *   nave?: { evento: string | null, motor: number, giroflex: boolean, posicao: { x: number, y: number, z: number },
     *     velocidade: { x: number, y: number, z: number } },
     * }} q
     *   distanciaLava: metros até a superfície de lava mais próxima (Infinity sem lava na sala);
     *   fria: 0 câmara … 1 tubo (abafa) · externa: 0 … 1 na galeria · lampada: zumbido da lâmpada
     *   piscando mais perto (0..1)
     */
    atualizar(dt, { foco, distanciaLava, fria, externa = 0, lampada = 0, estouros, geiseres, nave }) {
      if (!laco && sint?.ativo) laco = criarLaco();
      if (!laco) return;
      const agora = laco.c.currentTime;
      tempo += dt;

      if (nave) {
        const dx = nave.posicao.x - foco.x;
        const dy = nave.posicao.y - foco.y;
        const dz = nave.posicao.z - foco.z;
        const d = Math.hypot(dx, dy, dz);
        // Atenuação larga: a nave é ouvida chegando pelo cânion bem antes de aparecer.
        const v = Math.min(1, 26 / (26 + d)) ** 1.25;
        // Doppler: velocidade da nave na direção da ouvinte.
        const aproximando = d > 0.01 ? -(nave.velocidade.x * dx + nave.velocidade.y * dy + nave.velocidade.z * dz) / d : 0;
        const doppler = Math.min(1.6, Math.max(0.6, SOM / Math.max(60, SOM - aproximando)));
        const motor = nave.motor;
        laco.ronco.ganho.gain.setTargetAtTime(v * (0.02 + motor * 0.16), agora, 0.15);
        laco.ronco.osc.frequency.setTargetAtTime((44 + motor * 30) * doppler, agora, 0.12);
        laco.assobio.ganho.gain.setTargetAtTime(v * (0.004 + motor * 0.018), agora, 0.2);
        laco.assobio.osc.frequency.setTargetAtTime((820 + motor * 1900) * doppler, agora, 0.12);
        laco.jato.ganho.gain.setTargetAtTime(v * motor * motor * 0.3, agora, 0.12);
        laco.jato.filtro.frequency.setTargetAtTime((380 + motor * 900) * doppler, agora, 0.12);
        if (nave.evento) somNave(nave.evento, Math.max(0.25, v));
        esperaAlarme -= dt;
        if (nave.giroflex && esperaAlarme <= 0 && externa > 0.5) {
          // Sirene de dois tons enquanto a plataforma chama a nave.
          const vol = 0.035 * externa;
          sint.tom({ tipo: "square", de: 540, duracao: 0.42, volume: vol, filtro: { de: 1600 } });
          sint.tom({ tipo: "square", de: 405, duracao: 0.42, volume: vol, atraso: 0.46, filtro: { de: 1600 } });
          esperaAlarme = 2.2;
        }
      }
      const pertoLava = Number.isFinite(distanciaLava) ? Math.max(0, 1 - distanciaLava / 14) : 0;
      const dentro = 1 - externa * 0.75;
      laco.grave.ganho.gain.setTargetAtTime(0.16 * (1 - fria * 0.6) * dentro, agora, 0.4);
      laco.grave.filtro.frequency.setTargetAtTime(110 + (1 - fria) * 70, agora, 0.5);
      laco.lava.ganho.gain.setTargetAtTime((0.035 + pertoLava * pertoLava * 0.16 * (1 - fria * 0.8)) * dentro, agora, 0.25);
      laco.lava.filtro.frequency.setTargetAtTime(700 + pertoLava * 900 + Math.random() * 200, agora, 0.1);
      laco.zumbido.ganho.gain.setTargetAtTime((0.05 + fria * 0.03) * dentro, agora, 0.6);
      // Vento: rajadas lentas, mais agudas quando sopram mais forte.
      const rajada = 0.55 + 0.45 * Math.sin(tempo * 0.21) * Math.sin(tempo * 0.077 + 1.3);
      laco.vento.ganho.gain.setTargetAtTime(externa * 0.07 * SOB_TRILHA * rajada, agora, 0.8);
      laco.vento.filtro.frequency.setTargetAtTime(260 + rajada * 340, agora, 0.8);
      laco.lampada.ganho.gain.setTargetAtTime(lampada * 0.018, agora, 0.03);
      if (externa > 0.3) somGaleria(dt, externa * SOB_TRILHA);

      esperaEstalo -= dt;
      if (esperaEstalo <= 0) {
        for (const e of estouros) {
          const d = Math.hypot(e.x - foco.x, e.y - foco.y, e.z - foco.z);
          if (d > 16) continue;
          const v = (1 - d / 16) * (0.4 + e.raio);
          sint.tom({ tipo: "sine", de: 260 - e.raio * 200, para: 70, duracao: 0.12, volume: 0.1 * v });
          sint.chiado({ duracao: 0.09, volume: 0.07 * v, filtro: { tipo: "bandpass", de: 1400, para: 500, q: 1.4 } });
          esperaEstalo = 0.07;
          break;
        }
      }

      for (const g of geiseres) {
        const d = Math.hypot(g.x - foco.x, g.y - foco.y, g.z - foco.z);
        if (d > 32) continue;
        const v = 1 - d / 32;
        const anterior = ultimoRugido.get(g.id);
        if (g.fase === anterior) continue;
        ultimoRugido.set(g.id, g.fase);
        if (g.fase === "aviso") {
          sint.chiado({ duracao: 1.2, volume: 0.1 * v, ataque: 0.6, filtro: { tipo: "lowpass", de: 300, para: 900 } });
          sint.tom({ tipo: "sawtooth", de: 40, para: 62, duracao: 1.2, volume: 0.06 * v, ataque: 0.5, filtro: { tipo: "lowpass", de: 180 } });
        } else if (g.fase === "erupcao") {
          sint.chiado({ duracao: 1.6, volume: 0.32 * v, ataque: 0.02, filtro: { tipo: "lowpass", de: 2400, para: 400 } });
          sint.tom({ tipo: "sine", de: 90, para: 34, duracao: 0.9, volume: 0.28 * v });
        }
      }
    },
    liberar() {
      if (!laco) return;
      for (const parte of Object.values(laco)) {
        if (!parte || parte === laco.c) continue;
        (parte.fonte ?? parte.osc).stop();
        parte.ganho.disconnect();
      }
      laco = null;
    },
  };
}
