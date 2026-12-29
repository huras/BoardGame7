import * as THREE from "three";
import { MEDIDAS_LANCA } from "../../../manequim-lowpoly/lanca.js";
import { girarNoMundo, resolverDoisOssos } from "../../extras/ik-dois-ossos.js";

const { lerp, clamp, smoothstep } = THREE.MathUtils;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const Y = V(0, 1, 0);
const X = V(1, 0, 0);
const DOBRA_COTOVELO = new THREE.Euler(-0.6, 0, 0);

/** Centro da pega na mão direita, entre a palma e os dedos fechados. */
const PEGA_NA_MAO = V(0.024, -0.07, 0);

/** Poses no espaço do corpo (+Z à frente, -X à direita), em relação ao ombro direito. */
const POSES = {
  parada: { pega: V(-0.13, -0.3, 0.13), direcao: V(-0.04, 1, 0.06).normalize() },
  correndo: { pega: V(-0.11, -0.3, 0.02), direcao: V(-0.08, 0.62, 0.78).normalize() },
  guarda: { pega: V(-0.07, -0.22, 0.08), direcao: V(0.1, 0.03, 1).normalize() },
  recuo: { pega: V(-0.09, -0.18, -0.1), direcao: V(0.1, 0.05, 1).normalize() },
  golpe: { pega: V(0.0, -0.17, 0.38), direcao: V(0.08, 0.0, 1).normalize() },
};

/** Lança nas costas, em coordenadas do modelo. */
const COSTAS = { pega: V(0.02, 1.14, -0.16), direcao: V(-0.3, 1, -0.02).normalize() };

const DEDOS = ["Index", "Middle", "Ring", "Pinky"];
const DOBRA_DEDO = [1.15, 1.25, 0.8];

/**
 * Pose da lança na mão direita: o braço vai por IK até a pega, a mão gira para a haste
 * atravessar o punho e os dedos fecham em volta dela.
 * @param {{ grupo: THREE.Object3D, ponta: THREE.Object3D, tronco: THREE.Object3D }} lanca
 * @param {{ grupo: THREE.Object3D, articulacoes: Record<string, THREE.Object3D> }} personagem
 */
export function criarPoseLanca(lanca, personagem) {
  const { grupo: corpo, articulacoes: a } = personagem;
  const braco = a.RightArm;
  const antebraco = a.RightForeArm;
  const mao = a.RightHand;
  const coluna = [a.Spine1, a.Spine2].filter(Boolean);
  const dedos = [];
  for (const d of DEDOS) {
    for (let i = 1; i <= 3; i += 1) {
      const no = a[`RightHand${d}${i}`];
      if (no) dedos.push({ no, repouso: no.quaternion.clone(), giro: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, DOBRA_DEDO[i - 1])) });
    }
  }
  const polegar = [
    [a.RightHandThumb1, new THREE.Euler(-0.35, 0, 0.75)],
    [a.RightHandThumb2, new THREE.Euler(0, 0, 0.45)],
    [a.RightHandThumb3, new THREE.Euler(0, 0, 0.4)],
  ];
  for (const [no, e] of polegar) if (no) dedos.push({ no, repouso: no.quaternion.clone(), giro: new THREE.Quaternion().setFromEuler(e) });

  const ombro = V(0, 0, 0);
  const pega = V(0, 0, 0);
  const direcao = V(0, 0, 0);
  const pegaB = V(0, 0, 0);
  const dirB = V(0, 0, 0);
  const pegaMundo = V(0, 0, 0);
  const dirMundo = V(0, 0, 0);
  const pOmbro = V(0, 0, 0);
  const pCotovelo = V(0, 0, 0);
  const pMao = V(0, 0, 0);
  const pulso = V(0, 0, 0);
  const eixo = V(0, 0, 0);
  const dedo = V(0, 0, 0);
  const palma = V(0, 0, 0);
  const polo = V(0, 0, 0);
  const tmp = V(0, 0, 0);
  const tmp2 = V(0, 0, 0);
  const desloc = V(0, 0, 0);
  const lado = V(0, 0, 0);
  const ponta = V(0, 0, 0);
  const direcaoFinal = V(0, 1, 0);
  const qCorpo = new THREE.Quaternion();
  const qMao = new THREE.Quaternion();
  const qLanca = new THREE.Quaternion();
  const qTmp = new THREE.Quaternion();
  const qTorcao = new THREE.Quaternion();
  const qIdentidade = new THREE.Quaternion();
  const base = new THREE.Matrix4();
  const anterior = V(0, 0, 0);
  let temAnterior = false;
  let velocidade = 0;
  let guardada = 0;
  let fechada = false;
  const bracoAnimado = [braco, antebraco, mao].map((no) => ({ no, q: new THREE.Quaternion() }));

  function soltarDedos() {
    if (!fechada) return;
    for (const d of dedos) d.no.quaternion.copy(d.repouso);
    fechada = false;
  }

  const misturar = (pose, t) => {
    if (t <= 0) return;
    pega.lerp(pose.pega, t);
    direcao.lerp(pose.direcao, t).normalize();
  };

  function medirVelocidade(dt) {
    if (temAnterior && dt > 0) {
      const d = Math.hypot(corpo.position.x - anterior.x, corpo.position.z - anterior.z);
      const v = d > 2 ? 0 : d / dt;
      velocidade = lerp(velocidade, v, 1 - Math.exp(-dt * 6));
    }
    anterior.copy(corpo.position);
    temAnterior = true;
  }

  /** Orientação da mão com a haste atravessando o punho e os dedos seguindo o antebraço. */
  function orientarMao(de, para) {
    dedo.subVectors(para, de).normalize();
    /* Com o antebraço alinhado à haste, a haste passa na diagonal da palma e o pulso dobra menos. */
    const sentido = dedo.dot(dirMundo);
    const inclinacao = 0.95 * smoothstep(Math.abs(sentido), 0.3, 0.9);
    /* Com o antebraço junto da haste, os dedos abrem para o lado do mínimo do próprio antebraço. */
    tmp2.set(0, 0, -1).applyQuaternion(antebraco.getWorldQuaternion(qTmp));
    dedo.addScaledVector(tmp2, 0.9 * inclinacao);
    dedo.addScaledVector(dirMundo, -dedo.dot(dirMundo)).normalize();
    /* -Y da mão segue os dedos; +X (palma) sai de Y × Z. */
    tmp.copy(dedo).negate();
    palma.crossVectors(tmp, dirMundo).normalize();
    base.makeBasis(palma, tmp, dirMundo);
    qMao.setFromRotationMatrix(base);
    /* Gira os dedos de volta para o sentido do antebraço. */
    qMao.multiply(qTmp.setFromAxisAngle(X, -Math.sign(sentido) * inclinacao));
  }

  /** Gira o braço em volta do eixo ombro-pulso para o cotovelo apontar para o polo. */
  function apontarCotovelo() {
    antebraco.getWorldPosition(pCotovelo);
    mao.getWorldPosition(pMao);
    eixo.subVectors(pMao, pOmbro).normalize();
    tmp.subVectors(pCotovelo, pOmbro);
    tmp.addScaledVector(eixo, -tmp.dot(eixo));
    tmp2.copy(polo).addScaledVector(eixo, -polo.dot(eixo));
    if (tmp.lengthSq() < 1e-8 || tmp2.lengthSq() < 1e-8) return;
    tmp.normalize();
    tmp2.normalize();
    girarNoMundo(braco, qTmp.setFromUnitVectors(tmp, tmp2));
  }

  /** Passa para o antebraço a torção em volta do próprio eixo, aliviando o pulso. */
  function torcerAntebraco() {
    const q = mao.quaternion;
    qTorcao.set(0, q.y, 0, q.w);
    if (qTorcao.lengthSq() < 1e-8) return;
    qTorcao.normalize().slerp(qIdentidade, 0.4);
    antebraco.quaternion.multiply(qTorcao);
    q.premultiply(qTorcao.invert());
    antebraco.updateMatrixWorld(true);
  }

  function segurar(peso) {
    braco.getWorldPosition(pOmbro);
    polo.set(-0.5, -1, -0.45).applyQuaternion(qCorpo).normalize();
    /* O cotovelo começa dobrado para o IK ter um plano de dobra. */
    antebraco.quaternion.setFromEuler(DOBRA_COTOVELO);
    antebraco.updateMatrixWorld(true);
    orientarMao(pOmbro, pegaMundo);
    for (let i = 0; i < 3; i += 1) {
      desloc.copy(PEGA_NA_MAO).applyQuaternion(qMao);
      pulso.subVectors(pegaMundo, desloc);
      resolverDoisOssos(braco, antebraco, mao, pulso, polo);
      apontarCotovelo();
      antebraco.getWorldPosition(pCotovelo);
      mao.getWorldPosition(pMao);
      orientarMao(pCotovelo, pMao);
    }
    antebraco.getWorldQuaternion(qTmp).invert();
    mao.quaternion.copy(qTmp.multiply(qMao));
    torcerAntebraco();
    for (const d of dedos) d.no.quaternion.slerpQuaternions(d.repouso, d.giro, peso);
    fechada = true;
    mao.updateMatrixWorld(true);
    /* A lança acompanha a mão de verdade, mesmo se o braço não alcançar a pega. */
    pegaMundo.copy(PEGA_NA_MAO);
    mao.localToWorld(pegaMundo);
  }

  function colocarLanca(posicao, dir) {
    /* A lâmina fica de viés em relação ao corpo. */
    tmp.set(1, 0, 0.6).applyQuaternion(qCorpo);
    tmp.addScaledVector(dir, -tmp.dot(dir)).normalize();
    tmp2.crossVectors(tmp, dir);
    qLanca.setFromRotationMatrix(base.makeBasis(tmp, dir, tmp2));
    lanca.grupo.position.copy(posicao);
    corpo.worldToLocal(lanca.grupo.position);
    lanca.grupo.quaternion.copy(qCorpo).invert().multiply(qLanca);
    lanca.grupo.updateMatrixWorld(true);
    lanca.ponta.getWorldPosition(ponta);
    direcaoFinal.copy(dir);
  }

  function nasCostas(saidaPega, saidaDir) {
    saidaPega.copy(COSTAS.pega);
    lanca.tronco.localToWorld(saidaPega);
    lanca.tronco.getWorldQuaternion(qTmp);
    saidaDir.copy(COSTAS.direcao).applyQuaternion(qTmp).normalize();
  }

  /**
   * @param {number} dt
   * @param {{ guarda?: number, recuo?: number, golpe?: number, alvo?: THREE.Vector3 | null, arremesso?: number, destino?: THREE.Vector3 | null, pegada?: number }} [e]
   *   guarda: lança erguida para o combate; recuo e golpe: fases da estocada
   *   arremesso: o braço segue o clipe e a lança aponta para `destino`
   *   pegada: quanto o braço vai da animação até a pose de carregar
   */
  function atualizar(dt, e = {}) {
    if (!lanca.grupo.visible) {
      soltarDedos();
      return;
    }
    const arremesso = e.arremesso ?? 0;
    const pegada = e.pegada ?? 1;
    if (arremesso > 0 || pegada < 1) for (const b of bracoAnimado) b.q.copy(b.no.quaternion);
    const guarda = e.guarda ?? 0;
    const recuo = e.recuo ?? 0;
    const golpe = e.golpe ?? 0;
    medirVelocidade(dt);
    guardada = Math.max(0, guardada - dt * 5);
    corpo.updateMatrixWorld(true);
    corpo.getWorldQuaternion(qCorpo);

    /* O tronco acompanha a estocada. */
    const torcao = -0.22 * recuo + 0.3 * golpe;
    if (Math.abs(torcao) > 1e-4) {
      tmp.copy(Y).applyQuaternion(qCorpo);
      for (const no of coluna) girarNoMundo(no, qTmp.setFromAxisAngle(tmp, torcao / coluna.length));
    }

    braco.getWorldPosition(ombro);
    corpo.worldToLocal(ombro);
    pega.copy(POSES.parada.pega);
    direcao.copy(POSES.parada.direcao);
    const corrida = smoothstep(velocidade, 0.6, 3.2);
    misturar(POSES.correndo, corrida);
    misturar(POSES.guarda, guarda);
    misturar(POSES.recuo, recuo);
    misturar(POSES.golpe, golpe);

    pegaMundo.copy(ombro).add(pega);
    /* Parada, o cabo fica perto do chão. */
    const apoio = (1 - corrida) * (1 - guarda);
    pegaMundo.y = lerp(pegaMundo.y, -MEDIDAS_LANCA.cabo + 0.02, apoio * 0.7);
    pegaMundo.y = Math.max(pegaMundo.y, -MEDIDAS_LANCA.cabo * Math.max(0, direcao.y) + 0.01);

    if (e.alvo && guarda > 0.01) {
      tmp.copy(e.alvo);
      corpo.worldToLocal(tmp).sub(pegaMundo);
      if (tmp.z > 0.2) {
        tmp.normalize();
        tmp.x = clamp(tmp.x, -0.4, 0.4);
        tmp.y = clamp(tmp.y, -0.4, 0.4);
        direcao.lerp(tmp.normalize(), guarda).normalize();
      }
    }
    corpo.localToWorld(pegaMundo);
    dirMundo.copy(direcao).applyQuaternion(qCorpo).normalize();
    segurar(pegada);
    if (pegada < 1) {
      for (const b of bracoAnimado) b.no.quaternion.slerp(b.q, 1 - pegada);
      braco.updateMatrixWorld(true);
      pegaMundo.copy(PEGA_NA_MAO);
      mao.localToWorld(pegaMundo);
    }
    if (arremesso > 0) {
      for (const b of bracoAnimado) b.no.quaternion.slerp(b.q, arremesso);
      braco.updateMatrixWorld(true);
      mao.getWorldPosition(pMao);
      if (e.destino) dirB.subVectors(e.destino, pMao).normalize();
      else dirB.set(0, 0.08, 1).applyQuaternion(qCorpo).normalize();
      /* Levemente erguida, como num arremesso por cima do ombro. */
      dirB.y += 0.1;
      dirB.normalize();
      /* Afasta a mão para a direita do peito, para a haste não atravessar o corpo. */
      lado.crossVectors(dirB, Y);
      if (lado.lengthSq() < 1e-6) lado.set(-1, 0, 0).applyQuaternion(qCorpo);
      lado.normalize();
      (a.Spine2 ?? a.Hips).getWorldPosition(pOmbro);
      const afastado = tmp.subVectors(pMao, pOmbro).dot(lado);
      const falta = Math.max(0, 0.3 - afastado) * arremesso;
      if (falta > 1e-3) {
        antebraco.getWorldPosition(pCotovelo);
        braco.getWorldPosition(pulso);
        polo.subVectors(pCotovelo, pulso).normalize();
        tmp2.copy(pMao).addScaledVector(lado, falta);
        resolverDoisOssos(braco, antebraco, mao, tmp2, polo);
        braco.updateMatrixWorld(true);
        mao.getWorldPosition(pMao);
      }
      /* A ponta abre um pouco para fora enquanto a mão está atrás do peito. */
      const atras = clamp(-tmp.subVectors(pMao, pOmbro).dot(dirB) * 3 + 0.5, 0, 1);
      dirB.addScaledVector(lado, 0.12 * atras).normalize();
      dirMundo.lerp(dirB, arremesso).normalize();
      antebraco.getWorldPosition(pCotovelo);
      orientarMao(pCotovelo, pMao);
      antebraco.getWorldQuaternion(qTmp).invert().multiply(qMao);
      mao.quaternion.slerp(qTmp, arremesso);
      torcerAntebraco();
      pegaMundo.copy(PEGA_NA_MAO);
      mao.localToWorld(pegaMundo);
    }
    if (guardada > 0) {
      nasCostas(pegaB, dirB);
      pegaMundo.lerp(pegaB, guardada);
      dirMundo.lerp(dirB, guardada).normalize();
    }
    colocarLanca(pegaMundo, dirMundo);
  }

  /** Guarda a lança nas costas e deixa o braço livre. */
  function guardar(dt) {
    soltarDedos();
    if (!lanca.grupo.visible) return;
    guardada = Math.min(1, guardada + dt * 6);
    corpo.updateMatrixWorld(true);
    corpo.getWorldQuaternion(qCorpo);
    nasCostas(pegaB, dirB);
    if (guardada < 1) {
      lanca.grupo.getWorldPosition(pegaMundo);
      pegaMundo.lerp(pegaB, guardada);
      dirMundo.copy(direcaoFinal).lerp(dirB, guardada).normalize();
      colocarLanca(pegaMundo, dirMundo);
    } else {
      colocarLanca(pegaB, dirB);
    }
    temAnterior = false;
    velocidade = 0;
  }

  /** Mão vazia enquanto a lança está fora. */
  function soltar(dt) {
    soltarDedos();
    medirVelocidade(dt);
    guardada = 0;
  }

  /** Põe a lança num ponto do mundo, sem mexer no braço. */
  function colocar(posicao, dir) {
    corpo.updateMatrixWorld(true);
    corpo.getWorldQuaternion(qCorpo);
    colocarLanca(posicao, dir);
  }

  /** Ponto de pega da mão direita no mundo. */
  function pegaDaMao(saida) {
    return mao.localToWorld(saida.copy(PEGA_NA_MAO));
  }

  return {
    atualizar,
    guardar,
    soltar,
    colocar,
    pegaDaMao,
    get velocidade() {
      return velocidade;
    },
    /** Ponta da lança no mundo. */
    ponta,
    /** Direção da lança no mundo. */
    direcao: direcaoFinal,
    get guardada() {
      return guardada > 0.5;
    },
    zerar() {
      soltarDedos();
      temAnterior = false;
      velocidade = 0;
      guardada = 0;
    },
  };
}
