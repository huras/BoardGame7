/**
 * Sons das armas novas (mísseis, granadas, metralhadora, laser) e das explosões, todos sintetizados.
 * Contínuos: o motor da metralhadora e o zumbido da carga do laser (nós criados ao começar e
 * parados ao soltar).
 * @param {ReturnType<typeof import("./sintetizador.js").criarSintetizador>} sint
 */
export function criarAudioArmas(sint) {
  /** Motor do rotor em andamento. */
  let motor = null;

  const variar = (valor, faixa = 0.08) => valor * (1 - faixa + Math.random() * faixa * 2);

  /* ---------- mísseis ---------- */
  function lancarMissil() {
    sint.tom({ de: 240, para: 80, duracao: 0.14, volume: 0.26 });
    sint.chiado({ duracao: 0.5, volume: 0.2, ataque: 0.02, filtro: { tipo: "bandpass", de: 700, para: 3200, q: 0.9 } });
  }

  /** Bipe periódico enquanto a trava se forma (tom sobe com a fração). */
  function travando(fracao) {
    sint.tom({ tipo: "square", de: 900 + fracao * 600, duracao: 0.04, volume: 0.045, filtro: { de: 3000 } });
  }

  function travado() {
    for (const atraso of [0, 0.07]) {
      sint.tom({ tipo: "square", de: 1800, duracao: 0.05, volume: 0.06, atraso, filtro: { de: 4000 } });
    }
  }

  function perdeuTrava() {
    sint.tom({ tipo: "triangle", de: 700, para: 380, duracao: 0.12, volume: 0.05 });
  }

  /** @param {number} forca 0.5..1.5 (tamanho da explosão) */
  function explosao(forca = 1) {
    sint.chiado({ duracao: 0.9 * forca, volume: 0.42 * forca, ataque: 0.004, filtro: { de: 2200, para: 110 } });
    sint.tom({ de: 95, para: 30, duracao: 0.65 * forca, volume: 0.48 * forca, ataque: 0.004 });
    sint.chiado({ duracao: 0.28, volume: 0.12, atraso: 0.03, filtro: { tipo: "highpass", de: 3500 } });
  }

  /* ---------- granadas ---------- */
  function lancarGranada() {
    sint.tom({ de: 170, para: 68, duracao: 0.13, volume: 0.3 });
    sint.chiado({ duracao: 0.08, volume: 0.16, filtro: { de: 900 } });
    // Estalo do tambor girando para a próxima câmara.
    sint.chiado({ duracao: 0.025, volume: 0.1, atraso: 0.1, filtro: { tipo: "highpass", de: 3200 } });
  }

  function grudar() {
    sint.tom({ tipo: "square", de: 2400, para: 1700, duracao: 0.035, volume: 0.06, filtro: { de: 5000 } });
    sint.chiado({ duracao: 0.03, volume: 0.08, filtro: { tipo: "highpass", de: 4200 } });
  }

  function bipeGranada(urgencia) {
    sint.tom({ de: 2300 + urgencia * 900, duracao: 0.03, volume: 0.022 + urgencia * 0.02 });
  }

  function acionarDetonador() {
    sint.tom({ tipo: "square", de: 900, para: 1900, duracao: 0.06, volume: 0.06, filtro: { de: 4000 } });
  }

  /* ---------- metralhadora ---------- */
  function tiroLaser() {
    const de = variar(2700, 0.1);
    sint.tom({ tipo: "square", de, para: de * 0.26, duracao: 0.045, volume: 0.045, ataque: 0.002, filtro: { de: 5200 } });
    sint.chiado({ duracao: 0.03, volume: 0.035, ataque: 0.002, filtro: { tipo: "bandpass", de: 4000, q: 1.5 } });
  }

  /** @param {number} giro 0..1 da velocidade do rotor */
  function definirGiro(giro) {
    if (giro <= 0.01) {
      pararMotor();
      return;
    }
    if (!motor) {
      const c = sint.pronto();
      if (!c) return;
      const t = c.currentTime;
      const ganho = c.createGain();
      ganho.gain.setValueAtTime(0.0001, t);
      const filtro = c.createBiquadFilter();
      filtro.type = "lowpass";
      const grave = c.createOscillator();
      grave.type = "sawtooth";
      const assobio = c.createOscillator();
      assobio.type = "square";
      const gAssobio = c.createGain();
      gAssobio.gain.value = 0.18;
      grave.connect(filtro);
      assobio.connect(gAssobio).connect(filtro);
      filtro.connect(ganho).connect(sint.mestre);
      grave.start(t);
      assobio.start(t);
      motor = { c, ganho, filtro, grave, assobio };
    }
    const t = motor.c.currentTime;
    const f = 45 + giro * 230;
    motor.grave.frequency.setTargetAtTime(f, t, 0.05);
    motor.assobio.frequency.setTargetAtTime(f * 3.02, t, 0.05);
    motor.filtro.frequency.setTargetAtTime(280 + giro * 1700, t, 0.05);
    motor.ganho.gain.setTargetAtTime(0.012 + giro * 0.05, t, 0.06);
  }

  function pararMotor() {
    if (!motor) return;
    const t = motor.c.currentTime;
    motor.ganho.gain.cancelScheduledValues(t);
    motor.ganho.gain.setTargetAtTime(0.0001, t, 0.04);
    motor.grave.stop(t + 0.25);
    motor.assobio.stop(t + 0.25);
    motor = null;
  }

  function superaquecer() {
    sint.chiado({ duracao: 1.3, volume: 0.2, ataque: 0.02, filtro: { tipo: "bandpass", de: 5200, para: 2600, q: 0.7 } });
    for (const atraso of [0, 0.16]) {
      sint.tom({ tipo: "square", de: 880, duracao: 0.1, volume: 0.05, atraso, filtro: { de: 3000 } });
    }
  }

  function resfriou() {
    sint.tom({ tipo: "triangle", de: 620, para: 1240, duracao: 0.12, volume: 0.05 });
  }

  /* ---------- laser ---------- */
  /** Zumbido da carga em andamento (nós criados ao começar e parados ao soltar). */
  let zumbido = null;

  /** @param {number} fracao 0..1 da carga (0 para o zumbido) */
  function definirCargaLaser(fracao) {
    if (fracao <= 0) {
      pararCargaLaser();
      return;
    }
    if (!zumbido) {
      const c = sint.pronto();
      if (!c) return;
      const t = c.currentTime;
      const ganho = c.createGain();
      ganho.gain.setValueAtTime(0.0001, t);
      const filtro = c.createBiquadFilter();
      filtro.type = "bandpass";
      filtro.Q.value = 2.2;
      const serra = c.createOscillator();
      serra.type = "sawtooth";
      const quadrada = c.createOscillator();
      quadrada.type = "square";
      const gQuadrada = c.createGain();
      gQuadrada.gain.value = 0.35;
      serra.connect(filtro);
      quadrada.connect(gQuadrada).connect(filtro);
      filtro.connect(ganho).connect(sint.mestre);
      serra.start(t);
      quadrada.start(t);
      zumbido = { c, ganho, filtro, serra, quadrada };
    }
    const t = zumbido.c.currentTime;
    const f = 160 + fracao * fracao * 1500;
    zumbido.serra.frequency.setTargetAtTime(f, t, 0.03);
    zumbido.quadrada.frequency.setTargetAtTime(f * 1.007 + 6, t, 0.03);
    zumbido.filtro.frequency.setTargetAtTime(500 + fracao * 3800, t, 0.03);
    zumbido.ganho.gain.setTargetAtTime(0.015 + fracao * 0.06, t, 0.04);
  }

  function pararCargaLaser() {
    if (!zumbido) return;
    const t = zumbido.c.currentTime;
    zumbido.ganho.gain.cancelScheduledValues(t);
    zumbido.ganho.gain.setTargetAtTime(0.0001, t, 0.025);
    zumbido.serra.stop(t + 0.2);
    zumbido.quadrada.stop(t + 0.2);
    zumbido = null;
  }

  /** Arranhão seco das garras cavando. @param {number} fracao carga atual */
  function arranharLaser(fracao) {
    sint.chiado({ duracao: 0.014, volume: 0.025 + fracao * 0.04, ataque: 0.001, filtro: { tipo: "highpass", de: variar(4200, 0.2) } });
    if (Math.random() < 0.4) sint.tom({ tipo: "square", de: variar(3200, 0.25), duracao: 0.01, volume: 0.012 });
  }

  /** Estalo do feixe: rachado agudo, zap descendo e pancada grave. */
  function tiroFeixe() {
    sint.chiado({ duracao: 0.07, volume: 0.5, ataque: 0.001, filtro: { tipo: "highpass", de: 2400 } });
    sint.tom({ tipo: "sawtooth", de: 5600, para: 160, duracao: 0.22, volume: 0.15, ataque: 0.001, filtro: { de: 9000 } });
    sint.tom({ de: 150, para: 36, duracao: 0.32, volume: 0.45, ataque: 0.002 });
    sint.chiado({ duracao: 0.45, volume: 0.1, atraso: 0.03, filtro: { tipo: "bandpass", de: 3200, para: 500, q: 0.8 } });
  }

  /** Carga solta antes da hora: a energia murcha. */
  function falhouLaser() {
    sint.tom({ tipo: "triangle", de: 1100, para: 260, duracao: 0.14, volume: 0.05 });
    sint.chiado({ duracao: 0.1, volume: 0.04, filtro: { tipo: "highpass", de: 3000 } });
  }

  /* ---------- lança ---------- */
  /** Sopro curto da estocada cortando o ar. */
  function estocadaLanca() {
    sint.chiado({ duracao: 0.16, volume: 0.16, ataque: 0.04, filtro: { tipo: "bandpass", de: variar(500), para: 1800, q: 1.2 } });
  }

  /** Batida seca da ponta no alvo. */
  function impactoLanca() {
    sint.tom({ de: variar(190), para: 70, duracao: 0.12, volume: 0.3, ataque: 0.002 });
    sint.chiado({ duracao: 0.07, volume: 0.18, ataque: 0.002, filtro: { tipo: "bandpass", de: 1600, para: 600, q: 1 } });
  }

  /** Clique do seletor ao trocar de arma. */
  function selecionar() {
    sint.tom({ tipo: "triangle", de: 1500, duracao: 0.035, volume: 0.05 });
  }

  return {
    lancarMissil,
    travando,
    travado,
    perdeuTrava,
    explosao,
    lancarGranada,
    grudar,
    bipeGranada,
    acionarDetonador,
    tiroLaser,
    definirGiro,
    pararMotor,
    superaquecer,
    resfriou,
    definirCargaLaser,
    pararCargaLaser,
    arranharLaser,
    tiroFeixe,
    falhouLaser,
    estocadaLanca,
    impactoLanca,
    selecionar,
  };
}
