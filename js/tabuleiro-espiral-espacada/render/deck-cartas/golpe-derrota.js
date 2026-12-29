/**
 * Derrota: carta flutua de frente pra câmera, golpea o peão de lado
 * (contato real + faíscas em linha) e pousa no tile.
 */

import * as THREE from "three";
import { PARAMETROS as P } from "../../dados/parametros.js";
import {
  CARTA_ALTURA,
  CARTA_ESPESSURA,
  CARTA_LARGURA,
  DURACAO_GOLPE_IMPACTO_MS,
  DURACAO_GOLPE_INVESTIDA_MS,
  DURACAO_GOLPE_POUSO_MS,
  DURACAO_GOLPE_SUBIDA_MS,
  FUNDO_BARALHO_SAVANNAH,
} from "./constantes.js";
import {
  FOLGA_TILE,
  animar as animarBase,
  eixosVisao,
  manterAcimaDoTile,
  medidasPeao,
  quaternionFaceCamera,
} from "./coreografia-golpe.js";
import { dispararFaiscasImpacto } from "./faiscas-impacto.js";
import { criarPecaCarta } from "./peca-carta.js";
import {
  criarFaceCarta,
  criarTexturaVerso,
} from "./textura-carta.js";

const _q0 = new THREE.Quaternion();
const _q = new THREE.Quaternion();
const _tmp = new THREE.Vector3();

/**
 * @param {number} ms
 * @param {(e: number) => void} aoQuadro
 * @param {() => void} pedirQuadro
 * @param {boolean} reduzirMovimento
 */
function animar(ms, aoQuadro, pedirQuadro, reduzirMovimento) {
  return animarBase(ms, aoQuadro, pedirQuadro, { reduzirMovimento });
}

/**
 * @param {{
 *   cena: THREE.Scene,
 *   camera: THREE.Camera,
 *   casa: object,
 *   carta: object,
 *   peao: {
 *     grupo: THREE.Object3D,
 *     obterPos: () => { x: number, y: number, z: number },
 *     obterEscala?: () => number,
    obterAlturaContato?: () => number,
 *     definirEscala?: (valor: number) => void,
 *   },
 *   pedirQuadro: () => void,
 *   reduzirMovimento?: boolean,
 *   aoImpacto?: () => void | Promise<void>,
 * }} opcoes
 */
export async function reproduzirGolpeDerrota(opcoes) {
  const {
    cena,
    camera,
    casa,
    carta,
    peao,
    pedirQuadro,
    reduzirMovimento = false,
    aoImpacto,
  } = opcoes;

  const m = casa.mundo;
  const yChao =
    (casa.plano === "xz" ? 0 : m.y) + (P.alturaPeca ?? 0.12) + 0.02;

  const raiz = new THREE.Group();
  raiz.name = "golpe-derrota-carta";
  raiz.position.set(m.x, yChao, m.z);
  cena.add(raiz);

  const verso = await criarTexturaVerso(FUNDO_BARALHO_SAVANNAH);
  const face = await criarFaceCarta(carta);
  const peca = criarPecaCarta(face, verso);
  const g = peca.grupo;
  raiz.add(g);

  const escalaApresentacao = Math.min(0.42, P.cartaEscalaApresentacao ?? 0.5);
  const escalaGolpe = escalaApresentacao * 0.82;
  const escalaPouso = (P.deckEscalaNoTile ?? 0.36) * 0.92;

  const peaoMundo = peao.grupo.getWorldPosition(_tmp.clone());
  const { camDir: _camDir, lateral: _lateral } = eixosVisao(camera, peaoMundo);

  const {
    escala: escalaPeao,
    raio: raioPeao,
    alturaContato: alturaBaseContato,
  } = medidasPeao(peao, P.peaoEscalaEncontro ?? 0.55);
  const meiaLarguraCarta = (CARTA_LARGURA * 0.5) * escalaGolpe;
  // Contato: beirada da carta penetra um pouco no volume do peão
  const offsetContato = Math.max(0.06, raioPeao - meiaLarguraCarta * 0.15);
  const offsetRecuo = raioPeao + meiaLarguraCarta * 0.55;

  // Carta em pé: centro precisa ficar acima de meia-altura pra não furar o tile
  const meiaAlturaGolpe = (CARTA_ALTURA * 0.5) * escalaGolpe;
  const yMinEmPe = meiaAlturaGolpe + FOLGA_TILE;
  const alturaHit = Math.max(
    yMinEmPe,
    alturaBaseContato * escalaPeao + 0.08 - (yChao - peaoMundo.y),
  );

  const localPeao = new THREE.Vector3(
    peaoMundo.x - m.x,
    alturaHit,
    peaoMundo.z - m.z,
  );

  const atras = -0.06;
  const ladoWindup = offsetRecuo + 0.28;

  const localFlutua = new THREE.Vector3(
    localPeao.x + _lateral.x * ladoWindup + _camDir.x * atras,
    alturaHit + 0.28,
    localPeao.z + _lateral.z * ladoWindup + _camDir.z * atras,
  );
  const localInicio = new THREE.Vector3(
    localPeao.x + _lateral.x * (ladoWindup + 0.16) + _camDir.x * 0.04,
    Math.max(alturaHit + 0.08, yMinEmPe),
    localPeao.z + _lateral.z * (ladoWindup + 0.16) + _camDir.z * 0.04,
  );
  // Contato: beirada no peão, mas o volume da carta fica acima do tile
  const localContato = new THREE.Vector3(
    localPeao.x + _lateral.x * offsetContato + _camDir.x * atras,
    alturaHit,
    localPeao.z + _lateral.z * offsetContato + _camDir.z * atras,
  );
  // Quique curto após o hit
  const localRecuo = new THREE.Vector3(
    localPeao.x + _lateral.x * offsetRecuo + _camDir.x * atras,
    alturaHit + 0.04,
    localPeao.z + _lateral.z * offsetRecuo + _camDir.z * atras,
  );
  // Deitada: só a espessura conta no Y
  const yPouso =
    (CARTA_ESPESSURA * 0.5) * escalaPouso + FOLGA_TILE;
  const localPouso = new THREE.Vector3(0.1, yPouso, 0.08);

  const qPouso = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(-Math.PI / 2, 0, 0.08),
  );

  const knockDir = _lateral.clone();

  g.position.copy(localInicio);
  g.scale.setScalar(escalaApresentacao);
  quaternionFaceCamera(raiz, g.position, camera, g.quaternion);
  manterAcimaDoTile(g);
  pedirQuadro();

  const posPeao0 = peao.grupo.position.clone();
  const escalaPeao0 = escalaPeao;

  function limpar() {
    cena.remove(raiz);
    peca.destruir();
    verso.dispose();
    pedirQuadro();
  }

  if (reduzirMovimento) {
    if (aoImpacto) await aoImpacto();
    limpar();
    return;
  }

  // 1) Sobe no flanco
  await animar(
    DURACAO_GOLPE_SUBIDA_MS,
    (e) => {
      g.position.lerpVectors(localInicio, localFlutua, e);
      g.position.y += Math.sin(e * Math.PI) * 0.03;
      quaternionFaceCamera(
        raiz,
        g.position,
        camera,
        g.quaternion,
        Math.sin(e * Math.PI * 2) * 0.05,
      );
      manterAcimaDoTile(g);
    },
    pedirQuadro,
    false,
  );

  // 2) Investida até o contato real com o peão
  const posInvestida0 = g.position.clone();
  await animar(
    DURACAO_GOLPE_INVESTIDA_MS,
    (e) => {
      const arco = Math.sin(e * Math.PI) * 0.05;
      g.position.lerpVectors(posInvestida0, localContato, e);
      g.position.y += arco * (1 - e);
      g.scale.setScalar(
        escalaApresentacao + (escalaGolpe - escalaApresentacao) * e,
      );
      // Inclina no corte no final
      const tilt = -0.18 * e * e;
      quaternionFaceCamera(raiz, g.position, camera, g.quaternion, tilt);
      manterAcimaDoTile(g);
    },
    pedirQuadro,
    false,
  );

  // Ponto de impacto em mundo (beirada da carta / peão)
  const pontoImpacto = raiz.localToWorld(
    localContato
      .clone()
      .addScaledVector(_lateral, -meiaLarguraCarta * 0.35),
  );
  const normalFaiscas = knockDir.clone().negate();

  const promessaHp = aoImpacto ? Promise.resolve(aoImpacto()) : Promise.resolve();
  const promessaFaiscas = dispararFaiscasImpacto({
    cena,
    origem: pontoImpacto,
    normal: normalFaiscas,
    pedirQuadro,
    reduzirMovimento: false,
    quantidade: 44,
    duracaoMs: Math.max(DURACAO_GOLPE_IMPACTO_MS + 80, 560),
  });

  // 3) Impacto: peão recebe o golpe; carta quica para fora
  await animar(
    DURACAO_GOLPE_IMPACTO_MS,
    (e) => {
      const punch = Math.sin(Math.min(1, e * 1.35) * Math.PI);
      const knock = punch * 0.22 * (1 - e * 0.35);
      peao.grupo.position.set(
        posPeao0.x - knockDir.x * knock,
        posPeao0.y + punch * 0.06 * (1 - e),
        posPeao0.z - knockDir.z * knock,
      );
      // Squash no hit
      const squash = 1 - punch * 0.12 * (1 - e);
      peao.grupo.scale.setScalar(escalaPeao0 * squash);

      g.position.lerpVectors(localContato, localRecuo, Math.min(1, e * 1.15));
      g.position.y += Math.sin(e * Math.PI) * 0.03;
      g.scale.setScalar(escalaGolpe * (1 + punch * 0.04));
      quaternionFaceCamera(
        raiz,
        g.position,
        camera,
        g.quaternion,
        -0.2 + Math.sin(e * Math.PI * 2.5) * 0.16 * (1 - e),
      );
      manterAcimaDoTile(g);
    },
    pedirQuadro,
    false,
  );

  peao.grupo.position.copy(posPeao0);
  if (typeof peao.definirEscala === "function") peao.definirEscala(escalaPeao0);
  else peao.grupo.scale.setScalar(escalaPeao0);
  await Promise.all([promessaHp, promessaFaiscas]);

  // 4) Pousa deitada no tile
  const posApos = g.position.clone();
  quaternionFaceCamera(raiz, posApos, camera, _q0);
  const s0 = g.scale.x;
  await animar(
    DURACAO_GOLPE_POUSO_MS,
    (e) => {
      g.position.lerpVectors(posApos, localPouso, e);
      _q.slerpQuaternions(_q0, qPouso, e);
      g.quaternion.copy(_q);
      g.scale.setScalar(s0 + (escalaPouso - s0) * e);
      // Durante o tombamento a diagonal da carta é maior — não furar o tile
      manterAcimaDoTile(g);
    },
    pedirQuadro,
    false,
  );

  limpar();
}
