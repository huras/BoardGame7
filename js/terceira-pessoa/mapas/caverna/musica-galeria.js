import urlTrilha from "../../../../assets/bgm/space-opera/decaying-spaceport.mp3?url";

/**
 * Trilha da galeria ("Decaying Spaceport"): toca em laço durante a chegada da nave e enquanto a
 * jogadora está no hangar, sumindo ao entrar na caverna. Sai pelo mestre do sintetizador (mudo e
 * volume valem para ela). Decodifica e já agenda a faixa assim que baixa: com o contexto ainda
 * suspenso (antes do primeiro gesto) o relógio do áudio fica parado, então ela começa do início no
 * instante em que o navegador destrava o som. Ao sair da galeria segue tocando em silêncio para
 * retomar do mesmo ponto na volta.
 * @param {{ sintetizador: any }} p
 */

const VOLUME = 0.35;
/** Constantes de tempo do ganho (s): entra em ~2 s, sai em ~3 s. */
const ENTRADA = 0.7;
const SAIDA = 1;

export function criarMusicaGaleria({ sintetizador }) {
  const sint = sintetizador;
  let liberada = false;
  let falhou = false;
  let fonte = null;
  let ganho = null;
  let alvoAnterior = -1;

  fetch(urlTrilha)
    .then((r) => {
      if (!r.ok) throw new Error(`trilha ${r.status}`);
      return r.arrayBuffer();
    })
    .then((dados) => {
      const c = sint?.pronto();
      if (!c || !sint.mestre) throw new Error("sem WebAudio");
      return c.decodeAudioData(dados).then((buffer) => {
        if (liberada) return;
        ganho = c.createGain();
        ganho.gain.value = 0;
        ganho.connect(sint.mestre);
        fonte = c.createBufferSource();
        fonte.buffer = buffer;
        fonte.loop = true;
        fonte.connect(ganho);
        fonte.start();
      });
    })
    .catch(() => {
      falhou = true;
    });

  return {
    /** Já dá para ouvir: faixa agendada e o navegador liberou o som. */
    get tocando() {
      return fonte !== null && sint.tocando;
    },
    /** Não vai tocar nunca (sem WebAudio, arquivo ausente): ninguém deve esperar por ela. */
    get indisponivel() {
      return falhou;
    },
    /** @param {number} dt @param {{ externa: number }} q externa: 0 caverna … 1 galeria */
    atualizar(dt, { externa }) {
      if (!fonte) return;
      const alvo = VOLUME * externa;
      if (Math.abs(alvo - alvoAnterior) < 0.002) return;
      const atual = ganho.gain.value;
      ganho.gain.setTargetAtTime(alvo, ganho.context.currentTime, alvo > atual ? ENTRADA : SAIDA);
      alvoAnterior = alvo;
    },
    liberar() {
      liberada = true;
      if (!fonte) return;
      fonte.stop();
      fonte.disconnect();
      ganho.disconnect();
      fonte = null;
      ganho = null;
    },
  };
}
