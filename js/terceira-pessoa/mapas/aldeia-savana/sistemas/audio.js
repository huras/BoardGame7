import { misturar, suave } from "../../../menus/comum/ruido.js";

/** Sons da aldeia: vento, pássaros, insetos e passos na madeira. */
export function criarAudioAldeia({ sintetizador }) {
  const sint = sintetizador;
  let laco = null;
  let tempo = 0;
  let esperaPassaro = 1.2;
  let esperaInseto = 0.7;
  let passo = 0;
  let abafado = 0;

  function criarLaco() {
    const c = sint?.pronto();
    if (!c || !sint.mestre || !sint.ruido) return null;
    const filtroFora = c.createBiquadFilter();
    filtroFora.type = "lowpass";
    filtroFora.frequency.value = 12000;
    const ganhoFora = c.createGain();
    filtroFora.connect(ganhoFora).connect(sint.mestre);
    const fonte = c.createBufferSource();
    fonte.buffer = sint.ruido;
    fonte.loop = true;
    const filtro = c.createBiquadFilter();
    filtro.type = "bandpass";
    filtro.frequency.value = 380;
    filtro.Q.value = 0.5;
    const ganho = c.createGain();
    ganho.gain.value = 0;
    fonte.connect(filtro).connect(ganho).connect(filtroFora);
    fonte.start(0, Math.random());
    return { c, filtroFora, ganhoFora, vento: { fonte, filtro, ganho } };
  }

  return {
    atualizar(dt, { madeira, velocidade, dentro }) {
      if (!laco && sint?.ativo) laco = criarLaco();
      if (!laco) return;
      tempo += dt;
      abafado = dentro;
      const agora = laco.c.currentTime;
      const rajada = 0.5 + 0.5 * Math.sin(tempo * 0.2);
      laco.filtroFora.frequency.setTargetAtTime(misturar(12000, 500, suave(0, 1, abafado)), agora, 0.3);
      laco.ganhoFora.gain.setTargetAtTime(misturar(1, 0.55, abafado), agora, 0.3);
      laco.vento.ganho.gain.setTargetAtTime(0.04 * rajada, agora, 0.5);
      if (!sint.tocando) return;
      esperaPassaro -= dt;
      if (esperaPassaro <= 0) {
        esperaPassaro = 2.2 + Math.random() * 4;
        const f = 1600 + Math.random() * 1400;
        sint.tom({ tipo: "sine", de: f, para: f * 0.8, duracao: 0.12, volume: 0.012 * misturar(1, 0.3, abafado) });
      }
      esperaInseto -= dt;
      if (esperaInseto <= 0) {
        esperaInseto = 1.1 + Math.random() * 2.2;
        sint.chiado({ duracao: 0.04, volume: 0.005, filtro: { tipo: "bandpass", de: 4200, q: 10 } });
      }
      if (madeira) {
        passo += velocidade * dt;
        if (passo > 0.7) {
          passo = 0;
          sint.tom({ tipo: "sine", de: 120, para: 70, duracao: 0.09, volume: 0.05 });
        }
      }
    },
    liberar() {
      if (!laco) return;
      laco.vento.fonte.stop();
      laco.ganhoFora.disconnect();
      laco = null;
    },
  };
}
