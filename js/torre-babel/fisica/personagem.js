import { RAPIER, SO_CENARIO, criarCapsula, criarControlador, formaLivre } from "./mundo-fisico.js";

export const RAIO_CAPSULA = 0.3;
export const ALTURA_CAPSULA = 1.8;
const MEIO_SEGMENTO = ALTURA_CAPSULA / 2 - RAIO_CAPSULA;
/** Folga que o controlador mantém entre a cápsula e o cenário. */
const FOLGA = 0.02;
/** Centro da cápsula acima dos pés. */
const CENTRO_ACIMA_DOS_PES = ALTURA_CAPSULA / 2 + FOLGA;
/** Sobe sozinho até essa altura (degraus das escadas internas e pilhas baixas). */
const SUBIDA_MAXIMA = 0.7;
const LARGURA_MINIMA_DEGRAU = 0.2;
/** Desce colado no chão em degraus até essa altura, em vez de voar e cair. */
const COLAR_NO_CHAO = 0.6;
const INCLINACAO_MAXIMA = (50 * Math.PI) / 180;
const INCLINACAO_DESLIZA = (60 * Math.PI) / 180;

let capsula = null;
let forma = null;
let controlador = null;
let voandoAgora = false;
const centro = { x: 0, y: 0, z: 0 };
const desejo = { x: 0, y: 0, z: 0 };

/**
 * Uma única cápsula serve a todos os corpos: os personagens não colidem
 * entre si, então basta pô-la nos pés de quem vai andar antes de calcular.
 */
function preparar() {
  if (controlador) return;
  capsula = criarCapsula(0, -1e4, 0, MEIO_SEGMENTO, RAIO_CAPSULA);
  forma = new RAPIER.Capsule(MEIO_SEGMENTO, RAIO_CAPSULA);
  controlador = criarControlador(FOLGA);
  controlador.setUp({ x: 0, y: 1, z: 0 });
  controlador.setSlideEnabled(true);
  controlador.enableAutostep(SUBIDA_MAXIMA, LARGURA_MINIMA_DEGRAU, false);
  controlador.enableSnapToGround(COLAR_NO_CHAO);
  controlador.setMaxSlopeClimbAngle(INCLINACAO_MAXIMA);
  controlador.setMinSlopeSlideAngle(INCLINACAO_DESLIZA);
}

/**
 * Move quem tem os pés em (x, y, z) pelo deslocamento (dx, dy, dz) deslizando
 * no cenário, subindo degraus e colando no chão. Escreve em `saida` o
 * deslocamento possível e devolve se terminou apoiado. Com `voando`, só
 * desliza: não cola no chão nem sobe degraus sozinho.
 */
export function deslocarPersonagem(x, y, z, dx, dy, dz, saida, voando = false) {
  preparar();
  if (voando !== voandoAgora) {
    voandoAgora = voando;
    if (voando) {
      controlador.disableSnapToGround();
      controlador.disableAutostep();
    } else {
      controlador.enableSnapToGround(COLAR_NO_CHAO);
      controlador.enableAutostep(SUBIDA_MAXIMA, LARGURA_MINIMA_DEGRAU, false);
    }
  }
  centro.x = x;
  centro.y = y + CENTRO_ACIMA_DOS_PES;
  centro.z = z;
  capsula.setTranslation(centro);
  desejo.x = dx;
  desejo.y = dy;
  desejo.z = dz;
  controlador.computeColliderMovement(capsula, desejo, undefined, SO_CENARIO);
  const m = controlador.computedMovement();
  saida.x = m.x;
  saida.y = m.y;
  saida.z = m.z;
  return controlador.computedGrounded();
}

/** Verdadeiro se o corpo com pés em (x, y, z) já começa dentro de algo sólido. */
export function personagemPreso(x, y, z) {
  preparar();
  return !formaLivre(forma, x, y + CENTRO_ACIMA_DOS_PES, z);
}
