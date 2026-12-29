import { limitar, misturar, suave } from "../../../menus/comum/ruido.js";
import { CACHOEIRA, distanciaRiacho } from "../layout/layout-vila.js";

/** Sons da vila: pássaros, insetos, vento, cachoeira pela distância e passos nas tábuas. */
export function criarAudioVila({ sintetizador }) {
  const sint = sintetizador;
  let laco = null;
  let tempo = 0;
  let esperaPassaro = 1.5;
  let esperaInseto = 0.8;
  let passo = 0;
  let abafado = 0;

  function criarLaco() {
    const c = sint?.pronto();
    if (!c || !sint.mestre || !sint.ruido) return null;
    /* Tudo o que vem de fora passa por este filtro, que fecha dentro da cabana. */
    const filtroFora = c.createBiquadFilter();
    filtroFora.type = "lowpass";
    filtroFora.frequency.value = 12000;
    const ganhoFora = c.createGain();
    filtroFora.connect(ganhoFora).connect(sint.mestre);
    const ruido = (tipo, frequencia, q) => {
      const fonte = c.createBufferSource();
      fonte.buffer = sint.ruido;
      fonte.loop = true;
      const filtro = c.createBiquadFilter();
      filtro.type = tipo;
      filtro.frequency.value = frequencia;
      filtro.Q.value = q;
      const ganho = c.createGain();
      ganho.gain.value = 0;
      fonte.connect(filtro).connect(ganho).connect(filtroFora);
      fonte.start(0, Math.random());
      return { fonte, filtro, ganho };
    };
    return {
      c,
      filtroFora,
      ganhoFora,
      vento: ruido("bandpass", 420, 0.6),
      folhas: ruido("highpass", 3000, 0.5),
      cachoeira: ruido("lowpass", 700, 0.5),
      riacho: ruido("bandpass", 1400, 0.8),
    };
  }

  function passaro() {
    const base = 1700 + Math.random() * 1800;
    const notas = 2 + Math.floor(Math.random() * 5);
    const volume = 0.013 * misturar(1, 0.35, abafado);
    const filtro = abafado > 0.3 ? { tipo: "lowpass", de: 1200 } : undefined;
    for (let i = 0; i < notas; i += 1) {
      const f = base * (0.9 + Math.random() * 0.3);
      sint.tom({ tipo: "sine", de: f, para: f * (Math.random() < 0.5 ? 1.25 : 0.78), duracao: 0.08 + Math.random() * 0.1, volume, atraso: i * 0.15, ataque: 0.02, filtro });
    }
  }

  function inseto() {
    const f = misturar(4200 + Math.random() * 1500, 900, abafado);
    const volume = 0.006 * misturar(1, 0.3, abafado);
    for (let i = 0; i < 7; i += 1) sint.chiado({ duracao: 0.025, volume, atraso: i * 0.045, filtro: { tipo: "bandpass", de: f, q: 12 } });
  }

  function pisada() {
    sint.tom({ tipo: "sine", de: 110 + Math.random() * 35, para: 65, duracao: 0.1, volume: 0.055 });
    sint.tom({ tipo: "triangle", de: 230 + Math.random() * 40, para: 160, duracao: 0.06, volume: 0.015 });
    sint.chiado({ duracao: 0.05, volume: 0.025, filtro: { tipo: "bandpass", de: 800, q: 1.4 } });
    if (Math.random() < 0.2) sint.tom({ tipo: "sawtooth", de: 160, para: 120, duracao: 0.22, volume: 0.012, ataque: 0.05, atraso: 0.04, filtro: { tipo: "bandpass", de: 800, q: 4 } });
  }

  return {
    /** @param {number} dt @param {{ posicao: {x:number,z:number}, madeira: boolean, velocidade: number, dentro: number }} q */
    atualizar(dt, { posicao, madeira, velocidade, dentro }) {
      if (!laco && sint?.ativo) laco = criarLaco();
      if (!laco) return;
      tempo += dt;
      abafado = dentro;
      const agora = laco.c.currentTime;
      const rajada = 0.55 + 0.45 * Math.sin(tempo * 0.23) * Math.sin(tempo * 0.09 + 2);
      laco.filtroFora.frequency.setTargetAtTime(misturar(12000, 450, suave(0, 1, abafado)), agora, 0.3);
      laco.ganhoFora.gain.setTargetAtTime(misturar(1, 0.6, abafado), agora, 0.3);
      laco.vento.ganho.gain.setTargetAtTime(0.045 * rajada, agora, 0.6);
      laco.vento.filtro.frequency.setTargetAtTime(280 + rajada * 320, agora, 0.6);
      laco.folhas.ganho.gain.setTargetAtTime(0.011 * rajada, agora, 0.4);
      const dc = Math.hypot(posicao.x - CACHOEIRA.x, posicao.z - CACHOEIRA.z);
      const queda = limitar(1 - suave(60, 230, dc), 0, 1);
      laco.cachoeira.ganho.gain.setTargetAtTime(0.015 + queda * queda * 0.16, agora, 0.8);
      laco.cachoeira.filtro.frequency.setTargetAtTime(400 + queda * 1200, agora, 0.8);
      const dr = distanciaRiacho(posicao.x, posicao.z);
      laco.riacho.ganho.gain.setTargetAtTime((1 - suave(2, 18, dr)) * 0.03, agora, 0.5);
      if (!sint.tocando) return;

      esperaPassaro -= dt;
      if (esperaPassaro <= 0) {
        esperaPassaro = 2 + Math.random() * 4.5;
        passaro();
      }
      esperaInseto -= dt;
      if (esperaInseto <= 0) {
        esperaInseto = 1.2 + Math.random() * 2.5;
        inseto();
      }
      if (madeira) {
        passo += velocidade * dt;
        if (passo > 0.7) {
          passo = 0;
          pisada();
        }
      }
    },
    liberar() {
      if (!laco) return;
      for (const p of [laco.vento, laco.folhas, laco.cachoeira, laco.riacho]) p.fonte.stop();
      laco.ganhoFora.disconnect();
      laco = null;
    },
  };
}
