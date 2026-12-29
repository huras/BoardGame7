/**
 * Vitória: espelho do golpe de derrota — agora a peça do jogador golpeia a carta.
 *
 * Tempos (constantes.js):
 *   surgir      carta brota do tile no flanco do jogador, de frente pra câmera
 *   antecipação peão recua e agacha (squash), inclinado pra trás
 *   investida   arrancada curta e esticada (stretch) até o contato real
 *   pausa       hit-stop: pose congelada + flash na face da carta + faíscas
 *   arremesso   carta voa girando, encolhe e some numa explosão dourada;
 *               o peão volta à posição com um quique elástico
 */

import * as THREE from "three";
import { PARAMETROS as P } from "../../dados/parametros.js";
import {
  CARTA_ALTURA,
  CARTA_LARGURA,
  DURACAO_VITORIA_ANTECIPACAO_MS,
  DURACAO_VITORIA_ARREMESSO_MS,
  DURACAO_VITORIA_INVESTIDA_MS,
  DURACAO_VITORIA_PAUSA_MS,
  DURACAO_VITORIA_RETORNO_MS,
  DURACAO_VITORIA_SURGIR_MS,
  FUNDO_BARALHO_SAVANNAH,
} from "./constantes.js";
import {
  FOLGA_TILE,
  SUAVIZAR,
  animar,
  eixosVisao,
  manterAcimaDoTile,
  medidasPeao,
  pausaImpacto,
  quaternionFaceCamera,
} from "./coreografia-golpe.js";
import { dispararFaiscasImpacto } from "./faiscas-impacto.js";
import { criarPecaCarta } from "./peca-carta.js";
import { criarFaceCarta, criarTexturaVerso } from "./textura-carta.js";

const POSE = Object.freeze({
  antecipacao: Object.freeze({ escalaX: 1.1, escalaY: 0.86, inclinacao: 0.16 }),
  /** Esticado na direção do movimento (horizontal em tela). */
  investida: Object.freeze({ escalaX: 1.16, escalaY: 0.92, inclinacao: -0.24 }),
  recuoAntecipacao: 0.07,
  /** Sobreposição peão↔carta no contato (fração do raio do peão). */
  penetracao: 0.35,
});

/** Distâncias em larguras da carta (escala com o zoom do encontro). */
const ARREMESSO = Object.freeze({
  lateral: 2.4,
  subida: 1.2,
  afastar: 0.9,
  arco: 0.45,
  voltasPlano: 1.6,
  voltasTombo: 0.9,
  escalaFinal: 0.28,
});

const COR_FLASH = new THREE.Color(0xfff1c8);

const _tmp = new THREE.Vector3();
const _qFace = new THREE.Quaternion();
const _qGiro = new THREE.Quaternion();
const _eixoZ = new THREE.Vector3(0, 0, 1);
const _eixoY = new THREE.Vector3(0, 1, 0);

/**
 * Materiais únicos da peça (a borda se repete no array do BoxGeometry).
 * @param {ReturnType<typeof criarPecaCarta>} peca
 */
function materiaisUnicos(peca) {
  return [...new Set(peca.materiais)];
}

/**
 * @param {{
 *   cena: THREE.Scene,
 *   camera: THREE.Camera,
 *   casa: object,
 *   carta: object,
 *   peao: {
 *     grupo: THREE.Object3D,
 *     obterEscala?: () => number,
 *     obterAlturaContato?: () => number,
 *     definirPose?: (pose?: { escalaX?: number, escalaY?: number, inclinacao?: number }) => void,
 *   },
 *   pedirQuadro: () => void,
 *   reduzirMovimento?: boolean,
 *   aoImpacto?: () => void | Promise<void>,
 * }} opcoes
 */
export async function reproduzirGolpeVitoria(opcoes) {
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

  if (reduzirMovimento) {
    if (aoImpacto) await aoImpacto();
    return;
  }

  const m = casa.mundo;
  const yChao = (casa.plano === "xz" ? 0 : m.y) + (P.alturaPeca ?? 0.12) + 0.02;

  const raiz = new THREE.Group();
  raiz.name = "golpe-vitoria-carta";
  raiz.position.set(m.x, yChao, m.z);
  cena.add(raiz);

  const [verso, face] = await Promise.all([
    criarTexturaVerso(FUNDO_BARALHO_SAVANNAH),
    criarFaceCarta(carta),
  ]);
  const peca = criarPecaCarta(face, verso);
  const g = peca.grupo;
  const matFace = peca.materiais[4];
  const emissivoBase = matFace.emissive.clone();
  const intensidadeBase = matFace.emissiveIntensity;
  raiz.add(g);

  const definirPose = (pose) => peao.definirPose?.(pose);
  const posePeao = { escalaX: 1, escalaY: 1, inclinacao: 0 };
  const misturarPose = (a, b, e) => {
    posePeao.escalaX = a.escalaX + (b.escalaX - a.escalaX) * e;
    posePeao.escalaY = a.escalaY + (b.escalaY - a.escalaY) * e;
    posePeao.inclinacao = a.inclinacao + (b.inclinacao - a.inclinacao) * e;
    definirPose(posePeao);
  };
  const NEUTRA = { escalaX: 1, escalaY: 1, inclinacao: 0 };

  function limpar() {
    definirPose();
    cena.remove(raiz);
    peca.destruir();
    verso.dispose();
    pedirQuadro();
  }

  try {
    const escala = Math.min(0.42, P.cartaEscalaApresentacao ?? 0.5) * 0.82;
    const meiaLargura = CARTA_LARGURA * 0.5 * escala;
    const meiaAltura = CARTA_ALTURA * 0.5 * escala;

    const peaoMundo = peao.grupo.getWorldPosition(_tmp.clone());
    const { camDir, lateral } = eixosVisao(camera, peaoMundo);
    const { raio, alturaContato, escala: escalaPeao } = medidasPeao(
      peao,
      P.peaoEscalaEncontro ?? 0.55,
    );

    const alturaHit = Math.max(
      meiaAltura + FOLGA_TILE,
      alturaContato * escalaPeao + 0.08 - (yChao - peaoMundo.y),
    );
    const distCarta = raio + meiaLargura * 1.45;
    const localCarta = new THREE.Vector3(
      peaoMundo.x - m.x + lateral.x * distCarta - camDir.x * 0.06,
      alturaHit,
      peaoMundo.z - m.z + lateral.z * distCarta - camDir.z * 0.06,
    );
    const localSurgir = localCarta.clone().setY(meiaAltura * 0.4);

    // peão em espaço de mundo (o grupo vive direto na cena)
    const posPeao0 = peao.grupo.position.clone();
    const posArmado = posPeao0.clone().addScaledVector(lateral, -POSE.recuoAntecipacao);
    const avanco = distCarta - meiaLargura - raio * (1 - POSE.penetracao);
    const posContato = posPeao0.clone().addScaledVector(lateral, avanco);

    // 1) Carta brota do tile
    g.position.copy(localSurgir);
    g.scale.setScalar(0.001);
    await animar(
      DURACAO_VITORIA_SURGIR_MS,
      (e) => {
        g.position.lerpVectors(localSurgir, localCarta, e);
        g.position.y += Math.sin(e * Math.PI) * 0.04;
        g.scale.setScalar(Math.max(0.001, escala * e));
        quaternionFaceCamera(raiz, g.position, camera, g.quaternion, (1 - e) * 0.2);
        manterAcimaDoTile(g);
      },
      pedirQuadro,
      { suavizar: SUAVIZAR.saidaCubica },
    );

    // 2) Antecipação: recua e agacha, carta respira de leve
    await animar(
      DURACAO_VITORIA_ANTECIPACAO_MS,
      (e) => {
        peao.grupo.position.lerpVectors(posPeao0, posArmado, e);
        misturarPose(NEUTRA, POSE.antecipacao, e);
        g.position.y = localCarta.y + Math.sin(e * Math.PI) * 0.01;
      },
      pedirQuadro,
    );

    // 3) Investida: arrancada esticada até o contato
    await animar(
      DURACAO_VITORIA_INVESTIDA_MS,
      (e) => {
        peao.grupo.position.lerpVectors(posArmado, posContato, e);
        misturarPose(POSE.antecipacao, POSE.investida, Math.min(1, e * 1.6));
      },
      pedirQuadro,
      { suavizar: SUAVIZAR.entradaCubica },
    );

    // 4) Hit-stop: flash + faíscas saindo da carta para longe do jogador
    const pontoImpacto = raiz.localToWorld(
      localCarta.clone().addScaledVector(lateral, -meiaLargura * 0.8),
    );
    matFace.emissive.copy(COR_FLASH);
    matFace.emissiveIntensity = 1.1;
    g.scale.setScalar(escala * 1.06);
    const promessaFaiscas = dispararFaiscasImpacto({
      cena,
      origem: pontoImpacto,
      normal: lateral,
      pedirQuadro,
      quantidade: 56,
      duracaoMs: 620,
      paleta: "vitoria",
      escala: 0.45,
    });
    const promessaImpacto = aoImpacto ? Promise.resolve(aoImpacto()) : Promise.resolve();
    pedirQuadro();
    await pausaImpacto(DURACAO_VITORIA_PAUSA_MS);

    // 5) Arremesso da carta + retorno elástico do peão (em paralelo)
    const mats = materiaisUnicos(peca);
    for (const mat of mats) {
      mat.transparent = true;
      mat.depthWrite = false;
    }
    const larguraCarta = meiaLargura * 2;
    const destino = localCarta
      .clone()
      .addScaledVector(lateral, ARREMESSO.lateral * larguraCarta)
      .addScaledVector(camDir, -ARREMESSO.afastar * larguraCarta);
    destino.y += ARREMESSO.subida * larguraCarta;
    const alturaArco = ARREMESSO.arco * larguraCarta;

    const arremesso = animar(
      DURACAO_VITORIA_ARREMESSO_MS,
      (e) => {
        g.position.lerpVectors(localCarta, destino, e);
        g.position.y += Math.sin(e * Math.PI) * alturaArco;
        quaternionFaceCamera(raiz, g.position, camera, _qFace);
        _qFace.multiply(_qGiro.setFromAxisAngle(_eixoZ, -e * ARREMESSO.voltasPlano * Math.PI * 2));
        _qFace.multiply(_qGiro.setFromAxisAngle(_eixoY, e * ARREMESSO.voltasTombo * Math.PI * 2));
        g.quaternion.copy(_qFace);
        g.scale.setScalar(escala * (1.06 + (ARREMESSO.escalaFinal - 1.06) * e));

        const flash = Math.max(0, 1 - e * 4);
        matFace.emissive.lerpColors(emissivoBase, COR_FLASH, flash);
        matFace.emissiveIntensity = intensidadeBase + (1.1 - intensidadeBase) * flash;

        const opacidade = 1 - Math.max(0, (e - 0.55) / 0.45) ** 2;
        for (const mat of mats) mat.opacity = opacidade;
      },
      pedirQuadro,
      { suavizar: SUAVIZAR.saidaCubica },
    );

    const retorno = animar(
      DURACAO_VITORIA_RETORNO_MS,
      (e) => {
        peao.grupo.position.lerpVectors(posContato, posPeao0, e);
        const quique = Math.sin(e * Math.PI) * 0.08 * (1 - e);
        misturarPose(POSE.investida, NEUTRA, e);
        posePeao.escalaY += quique;
        posePeao.escalaX -= quique * 0.5;
        definirPose(posePeao);
      },
      pedirQuadro,
      { suavizar: SUAVIZAR.saidaCubica },
    );

    await Promise.all([arremesso, retorno]);
    peao.grupo.position.copy(posPeao0);

    // a carta se desfaz em ouro no ponto onde sumiu
    const promessaDesfazer = dispararFaiscasImpacto({
      cena,
      origem: raiz.localToWorld(destino.clone()),
      normal: _eixoY,
      pedirQuadro,
      quantidade: 28,
      duracaoMs: 480,
      paleta: "vitoria",
      escala: 0.3,
    });
    g.visible = false;
    await Promise.all([promessaFaiscas, promessaImpacto, promessaDesfazer]);
  } finally {
    limpar();
  }
}
