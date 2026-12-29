import urlTema from "../../../../../assets/bgm/jungle-bridge/Rain on the Cliff - Naya Theme.mp3?url";
import urlLuta from "../../../../../assets/bgm/jungle-bridge/Bridge Command - Naya Battle.mp3?url";

const VOLUME = { tema: 0.32, luta: 0.36 };

/** Uma faixa em laço ligada ao mestre do sintetizador. */
function criarFaixa(sint, url) {
  let liberada = false;
  let buffer = null;
  let fonte = null;
  let ganho = null;
  let contexto = null;
  let alvo = 0;

  function iniciar() {
    if (!buffer || liberada) return;
    if (fonte) {
      fonte.stop();
      fonte.disconnect();
    }
    fonte = contexto.createBufferSource();
    fonte.buffer = buffer;
    fonte.loop = true;
    fonte.connect(ganho);
    fonte.start();
  }

  fetch(url)
    .then((r) => {
      if (!r.ok) throw new Error(`trilha ${r.status}`);
      return r.arrayBuffer();
    })
    .then((dados) => {
      contexto = sint?.pronto();
      if (!contexto || !sint.mestre) throw new Error("sem WebAudio");
      return contexto.decodeAudioData(dados);
    })
    .then((b) => {
      if (liberada) return;
      buffer = b;
      ganho = contexto.createGain();
      ganho.gain.value = 0;
      ganho.connect(sint.mestre);
      iniciar();
      ganho.gain.setTargetAtTime(alvo, contexto.currentTime, 0.8);
    })
    .catch(() => {});

  return {
    definir(volume, tempo) {
      alvo = volume;
      ganho?.gain.setTargetAtTime(volume, contexto.currentTime, tempo);
    },
    reiniciar: iniciar,
    liberar() {
      liberada = true;
      if (!fonte) return;
      fonte.stop();
      fonte.disconnect();
      ganho.disconnect();
      fonte = null;
    },
  };
}

/** Trilha da Ponte da Selva: o tema da Naya e a música da luta em transição cruzada. */
export function criarMusicaSelva({ sintetizador }) {
  const tema = criarFaixa(sintetizador, urlTema);
  const luta = criarFaixa(sintetizador, urlLuta);
  tema.definir(VOLUME.tema, 0.8);
  let emLuta = false;
  return {
    definirLuta(ligada) {
      if (ligada === emLuta) return;
      emLuta = ligada;
      if (ligada) luta.reiniciar();
      tema.definir(ligada ? 0 : VOLUME.tema, ligada ? 0.4 : 1.2);
      luta.definir(ligada ? VOLUME.luta : 0, ligada ? 0.3 : 1.0);
    },
    liberar() {
      tema.liberar();
      luta.liberar();
    },
  };
}
