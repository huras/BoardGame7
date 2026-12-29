/**
 * Pontos de retorno ao redor das escotilhas (dados puros, sem Three.js). Cada ligação tem dois
 * lados; para cada sala dá para pedir onde reaparecer logo depois de entrar por aquela porta, a
 * soleira do lado de fora (de frente para a sala) e, para arenas, um ponto no corredor antes dela.
 * Rumo segue a convenção do jogo: 0 é o nariz para +Z, LESTE (π/2) para +X.
 */

const LESTE = Math.PI / 2;
const OESTE = -Math.PI / 2;
const NORTE = Math.PI;
const SUL = 0;

export const CONFIG_RETORNO = Object.freeze({
  /** Quanto para dentro da sala reaparece quem caiu na lava (m). */
  recuoEntrada: 1.6,
  /** Soleira do lado de fora do vão, quando o lado de dentro não tem chão firme (m). */
  recuoSoleira: 0.6,
  /** Distância do vão no corredor antes da arena (m), limitada à metade do tubo. */
  recuoCorredor: 2.5,
});

/**
 * @typedef {{ id: string, a: string, b: string, eixo: "x" | "z", plano: number, piso: number,
 *   centro: [number, number, number] }} Ligacao
 * @typedef {{ id: string, x: [number, number], z: [number, number] }} SalaRetangulo
 * @typedef {{ posicao: [number, number, number], rumo: number }} PontoRetorno
 */

/** A outra sala da ligação. */
export function salaVizinha(ligacao, salaId) {
  if (ligacao.a === salaId) return ligacao.b;
  if (ligacao.b === salaId) return ligacao.a;
  throw new Error(`${salaId} não faz parte de ${ligacao.id}`);
}

/** +1 se a sala fica do lado positivo do plano da porta, −1 do negativo. */
function sinalDaSala(ligacao, sala) {
  const [min, max] = ligacao.eixo === "x" ? sala.x : sala.z;
  return (min + max) / 2 > ligacao.plano ? 1 : -1;
}

function rumoPara(eixo, sinal) {
  if (eixo === "x") return sinal > 0 ? LESTE : OESTE;
  return sinal > 0 ? SUL : NORTE;
}

/** Ponto a `distancia` do vão (positiva entra na sala), olhando para dentro da sala. */
function aoLado(ligacao, sinal, distancia) {
  const [cx, , cz] = ligacao.centro;
  const d = sinal * distancia;
  const posicao = ligacao.eixo === "x" ? [cx + d, ligacao.piso, cz] : [cx, ligacao.piso, cz + d];
  return { posicao, rumo: rumoPara(ligacao.eixo, sinal) };
}

/**
 * @param {(id: string) => SalaRetangulo} salaPorId
 * @param {typeof CONFIG_RETORNO} [config]
 */
export function criarPontosRetorno(salaPorId, config = CONFIG_RETORNO) {
  return {
    /**
     * Logo depois de entrar na sala por esta porta, de frente para dentro dela.
     * @param {Ligacao} ligacao @param {string} salaId @returns {PontoRetorno}
     */
    entrada(ligacao, salaId) {
      salaVizinha(ligacao, salaId);
      return aoLado(ligacao, sinalDaSala(ligacao, salaPorId(salaId)), config.recuoEntrada);
    },
    /**
     * Do lado de fora do vão, ainda de frente para a sala (reserva quando dentro não há chão).
     * @param {Ligacao} ligacao @param {string} salaId @returns {PontoRetorno}
     */
    soleira(ligacao, salaId) {
      salaVizinha(ligacao, salaId);
      return aoLado(ligacao, sinalDaSala(ligacao, salaPorId(salaId)), -config.recuoSoleira);
    },
    /**
     * No corredor antes da arena, olhando para a porta dela.
     * @param {Ligacao} ligacao @param {string} arenaId @returns {PontoRetorno}
     */
    corredor(ligacao, arenaId) {
      const corredor = salaPorId(salaVizinha(ligacao, arenaId));
      const [min, max] = ligacao.eixo === "x" ? corredor.x : corredor.z;
      const distancia = Math.min(config.recuoCorredor, (max - min) / 2);
      return aoLado(ligacao, sinalDaSala(ligacao, salaPorId(arenaId)), -distancia);
    },
  };
}
