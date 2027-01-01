import { misturar } from "../../../menus/comum/ruido.js";

/** Vento e pássaros baixos da savana durante a lição. */
export function criarAudioLicao({ sintetizador }) {
  const sint = sintetizador;
  let laco = null;
  let tempo = 0;
  let esperaPassaro = 1.4;

  function criarLaco() {
    const c = sint?.pronto();
    if (!c || !sint.mestre || !sint.ruido) return null;
    const fonte = c.createBufferSource();
    fonte.buffer = sint.ruido;
    fonte.loop = true;
    const filtro = c.createBiquadFilter();
    filtro.type = "bandpass";
    filtro.frequency.value = 420;
    filtro.Q.value = 0.45;
    const ganho = c.createGain();
    ganho.gain.value = 0;
    fonte.connect(filtro).connect(ganho).connect(sint.mestre);
    fonte.start(0, Math.random());
    return { c, fonte, ganho };
  }

  return {
    atualizar(dt) {
      if (!laco && sint?.ativo) laco = criarLaco();
      if (!laco) return;
      tempo += dt;
      const rajada = 0.45 + 0.55 * Math.sin(tempo * 0.17);
      laco.ganho.gain.setTargetAtTime(0.035 * rajada, laco.c.currentTime, 0.4);
      if (!sint.tocando) return;
      esperaPassaro -= dt;
      if (esperaPassaro <= 0) {
        esperaPassaro = 2.4 + Math.random() * 3.8;
        const f = 1700 + Math.random() * 1200;
        sint.tom({ tipo: "sine", de: f, para: f * misturar(0.78, 0.92, Math.random()), duracao: 0.11, volume: 0.01 });
      }
    },
    liberar() {
      if (!laco) return;
      laco.fonte.stop();
      laco.ganho.disconnect();
      laco = null;
    },
  };
}
