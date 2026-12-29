import {
  RAPIER,
  fisicaPronta,
  raioParaBaixo,
  formaLivre,
  esferaEncosta,
  segmentoCruza,
  lancarEsfera,
} from "./fisica/mundo-fisico.js";

/**
 * Consultas de colisão do mundo da torre, sobre os colisores Rapier que
 * `fisica/colisores-torre.js` gera a partir das mesmas peças do render.
 */

/** Maior altura que um corpo sobe sem pular (degraus das escadas internas e soleiras). */
export const DEGRAU = 0.75;
export const ALTURA_CORPO = 2.1;
export const RAIO_CORPO = 0.3;
export const ALTURA_BLOCO = 0.7;
export const LARGURA_BLOCO = 1.4;

/** Distância máxima procurada abaixo do degrau por `pisoEm`. */
const ALCANCE_PISO = 60;

/** Blocos soltos pelo jogador: { x, y, z, guinada }. */
export const blocosSoltos = [];

/** Cápsula que vai do degrau até o topo do corpo. */
const MEIA_ALTURA_TRONCO = (ALTURA_CORPO - DEGRAU) / 2;
let tronco = null;

/** Topo sólido mais alto alcançável a partir de pés em `yPes` (subindo no máximo um degrau). */
export function pisoEm(x, z, yPes) {
  if (!fisicaPronta()) return -Infinity;
  return raioParaBaixo(x, yPes + DEGRAU, z, ALCANCE_PISO);
}

/** Verdadeiro se o corpo, com pés em `yPes`, encostaria em algo sólido acima do degrau. */
export function bloqueado(x, z, yPes) {
  if (!fisicaPronta()) return false;
  if (!tronco) tronco = new RAPIER.Capsule(Math.max(0.01, MEIA_ALTURA_TRONCO - RAIO_CORPO), RAIO_CORPO);
  return !formaLivre(tronco, x, yPes + DEGRAU + MEIA_ALTURA_TRONCO, z);
}

/** Verdadeiro se uma esfera de raio `folga` em (x, y, z) encosta em alguma superfície. */
export function solidoEm(x, y, z, folga = 0.25) {
  if (!fisicaPronta()) return false;
  return esferaEncosta(x, y, z, folga);
}

/** Verdadeiro se o trecho reto de `a` a `b` atravessa parede, piso ou teto. */
export function atravessaSuperficie(a, b) {
  if (!fisicaPronta()) return false;
  return segmentoCruza(a.x, a.y, a.z, b.x, b.y, b.z);
}

/**
 * Fração do caminho de `origem` a `destino` que uma esfera de raio `raio`
 * percorre sem encostar em nada (para a câmera não entrar em paredes).
 */
export function lancarCamera(origem, destino, raio = 0.2) {
  if (!fisicaPronta()) return 1;
  return lancarEsfera(origem, destino, raio);
}
