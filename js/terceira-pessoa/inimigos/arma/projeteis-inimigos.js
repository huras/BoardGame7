import * as THREE from "three";
import { NIVEIS } from "../../combate/armas/gatilho-canhao.js";
import { criarProjeteisCanhao } from "../../combate/armas/projeteis-canhao.js";
import { TIROS_INIMIGOS } from "../../fisica-personagem.js";

/** Dano no jogador por nível do tiro (antes da dificuldade). */
export const DANO_INIMIGA = [8, 22, 45];
/** Tiros inimigos em laranja/vermelho/magenta quente: nunca confundem com os do jogador. */
export const CORES_INIMIGA = [0xff6a2a, 0xff3b3b, 0xff2a8a];
/** Passou a menos disso da cabeça (m) sem acertar: zune. */
const RAIO_ZUNIDO = 1.4;

/**
 * Pool único dos tiros de todas as inimigas (o mesmo projétil do canhão, outra cor e outro filtro:
 * enxerga cenário, props e o corpo do jogador, nunca outra inimiga).
 * @param {{
 *   cena: THREE.Object3D,
 *   fisica: Awaited<ReturnType<typeof import("../../fisica-personagem.js").criarFisicaPersonagem>>,
 *   efeitos: ReturnType<typeof import("../../efeitos-mundo.js").criarEfeitosMundo>,
 *   jogador: ReturnType<typeof import("../../jogador/jogador-combate.js").criarJogadorCombate>,
 *   audio: ReturnType<typeof import("../audio-inimigos.js").criarAudioInimigos>,
 *   impactarCenario: (acerto: object) => void,
 *   dificuldade: import("../dificuldade-inimigos.js").Dificuldade,
 * }} opcoes impactarCenario: props e instalações do mapa levam o tiro também
 */
export function criarProjeteisInimigos({ cena, fisica, efeitos, jogador, audio, impactarCenario, dificuldade }) {
  const origem = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ah = new THREE.Vector3();
  const maisPerto = new THREE.Vector3();
  const acerto = { colisor: null, ponto: null, normal: null, nivel: 0, direcao: null, poder: 0 };
  /** Acertos no jogador desde o último `lerAcertos` (o campo usa para estatística/depuração). */
  let acertosNoJogador = 0;

  const pool = criarProjeteisCanhao({
    cena,
    fisica,
    filtro: TIROS_INIMIGOS,
    cores: CORES_INIMIGA,
    aoImpactar(ponto, normal, nivel, colisor, direcao) {
      efeitos.vfx.impacto(ponto, normal, CORES_INIMIGA[nivel], {
        escala: 0.9 + nivel * 0.7,
        faiscas: NIVEIS[nivel].faiscas,
        luz: 0.8 + nivel * 0.6,
      });
      audio.impacto(ponto, nivel);
      if (jogador.ehCorpo(colisor)) {
        origem.copy(ponto).addScaledVector(direcao, -8);
        const forca = 0.25 + nivel * 0.35;
        const r = jogador.receberDano(DANO_INIMIGA[nivel] * dificuldade.dano, origem, forca);
        if (r) {
          acertosNoJogador += 1;
          audio.jogadorAtingido(r.naVida <= 0, forca);
          if (r.noEscudo > 0 && jogador.vida.escudo <= 0) audio.escudoQuebrou();
          if (r.morreu) audio.abatida();
        }
        return false;
      }
      acerto.colisor = colisor;
      acerto.ponto = ponto;
      acerto.normal = normal;
      acerto.nivel = nivel;
      acerto.direcao = direcao;
      impactarCenario(acerto);
      return false;
    },
    aoVoar(anterior, proximo) {
      if (!jogador.vivo) return;
      ab.subVectors(proximo, anterior);
      const l2 = ab.lengthSq();
      if (l2 < 1e-8) return;
      ah.subVectors(jogador.olho, anterior);
      const t = ah.dot(ab) / l2;
      if (t <= 0 || t > 1) return;
      maisPerto.copy(anterior).addScaledVector(ab, t);
      if (maisPerto.distanceToSquared(jogador.olho) < RAIO_ZUNIDO * RAIO_ZUNIDO) audio.zunido(maisPerto);
    },
  });

  return {
    disparar: pool.disparar,
    atualizar: pool.atualizar,
    get total() {
      return pool.total;
    },
    lerAcertos() {
      const n = acertosNoJogador;
      acertosNoJogador = 0;
      return n;
    },
    limpar: pool.limpar,
    liberar: pool.liberar,
  };
}
