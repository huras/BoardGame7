import * as THREE from "three";
import { girarNoMundo, resolverDoisOssos } from "../../extras/ik-dois-ossos.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const DEDOS = ["Index", "Middle", "Ring", "Pinky"];

/*
 * Poses da mão direita no espaço do corpo (+Z à frente, -X à direita), a partir do ombro.
 * A esquerda é o espelho. `dedos`: para onde apontam os dedos · `palma`: para onde a palma olha.
 */
const POSES = {
  pronta: { mao: [0.0, -0.14, 0.32], dedos: [0.15, 0.35, 1], palma: [0.3, 1, -0.2] },
  preparo: { mao: [-0.12, -0.08, 0.05], dedos: [-0.2, 1, 0.2], palma: [0.1, 0.1, 1] },
  lance: { mao: [0.12, -0.06, 0.52], dedos: [0.05, 1, 0.15], palma: [0, -0.1, 1] },
  carga: { mao: [0.04, -0.16, 0.34], dedos: [0.35, 0.15, 1], palma: [1, 0, -0.3] },
  erupcao: { mao: [0.04, -0.16, 0.5], dedos: [0.1, 0.8, 0.6], palma: [0, -0.6, 0.8] },
};

function criarBraco(a, lado) {
  const sinal = lado === "Right" ? 1 : -1;
  const nos = [a[`${lado}Arm`], a[`${lado}ForeArm`], a[`${lado}Hand`]];
  if (nos.some((n) => !n)) return null;
  const dedos = [];
  const dedo = (no, e) => {
    if (no) dedos.push({ no, repouso: no.quaternion.clone(), giro: new THREE.Quaternion().setFromEuler(e) });
  };
  DEDOS.forEach((d, k) => {
    dedo(a[`${lado}Hand${d}1`], new THREE.Euler((1.5 - k) * 0.12, 0, 0.12 * sinal));
    dedo(a[`${lado}Hand${d}2`], new THREE.Euler(0, 0, 0.18 * sinal));
    dedo(a[`${lado}Hand${d}3`], new THREE.Euler(0, 0, 0.12 * sinal));
  });
  dedo(a[`${lado}HandThumb1`], new THREE.Euler(-0.3, 0, 0.2 * sinal));
  return { lado, sinal, nos, dedos, animado: nos.map(() => new THREE.Quaternion()), dobra: new THREE.Euler(-0.6, 0, 0) };
}

/**
 * Pose de conjuração de gelo: mãos abertas à frente, arremesso alternado e carga com as duas mãos.
 * @param {{ grupo: THREE.Object3D, articulacoes: Record<string, THREE.Object3D> }} personagem
 */
export function criarPoseGelo(personagem) {
  const { grupo: corpo, articulacoes: a } = personagem;
  const bracos = { Right: criarBraco(a, "Right"), Left: criarBraco(a, "Left") };
  const coluna = [a.Spine, a.Spine1, a.Spine2].filter(Boolean);
  const qCorpo = new THREE.Quaternion();
  const q = new THREE.Quaternion();
  const qMao = new THREE.Quaternion();
  const base = new THREE.Matrix4();
  const raiz = V();
  const alvo = V();
  const pos = V();
  const dedo = V();
  const palma = V();
  const tmp = V();
  const tmp2 = V();
  const polo = V();
  const meio = V();
  const ponta = V();
  const eixo = V();
  const ex = V();
  const ey = V();
  const ez = V();
  const palmas = { Right: V(), Left: V() };
  let abertas = false;

  function soltarDedos() {
    if (!abertas) return;
    for (const b of Object.values(bracos)) for (const d of b?.dedos ?? []) d.no.quaternion.copy(d.repouso);
    abertas = false;
  }

  function misturar(pose, t) {
    if (t <= 0) return;
    pos.lerp(tmp.fromArray(pose.mao), t);
    dedo.lerp(tmp.fromArray(pose.dedos), t);
    palma.lerp(tmp.fromArray(pose.palma), t);
  }

  function apontarJunta([r, m, p]) {
    r.getWorldPosition(raiz);
    m.getWorldPosition(meio);
    p.getWorldPosition(ponta);
    eixo.subVectors(ponta, raiz).normalize();
    tmp.subVectors(meio, raiz);
    tmp.addScaledVector(eixo, -tmp.dot(eixo));
    tmp2.copy(polo).addScaledVector(eixo, -polo.dot(eixo));
    if (tmp.lengthSq() < 1e-8 || tmp2.lengthSq() < 1e-8) return;
    girarNoMundo(r, q.setFromUnitVectors(tmp.normalize(), tmp2.normalize()));
  }

  function posarBraco(b, e) {
    const [braco, antebraco, mao] = b.nos;
    b.nos.forEach((n, i) => b.animado[i].copy(n.quaternion));
    pos.fromArray(POSES.pronta.mao);
    dedo.fromArray(POSES.pronta.dedos);
    palma.fromArray(POSES.pronta.palma);
    misturar(POSES.carga, e.carga);
    if (e.lado === b.lado) {
      misturar(POSES.preparo, e.preparo);
      misturar(POSES.lance, e.lance);
    }
    misturar(POSES.erupcao, e.erupcao);
    pos.x *= b.sinal;
    dedo.x *= b.sinal;
    palma.x *= b.sinal;
    /* A mão acompanha a altura do alvo. */
    pos.y += e.arfagem * 0.3;

    braco.getWorldPosition(raiz);
    corpo.worldToLocal(alvo.copy(raiz)).add(pos);
    corpo.localToWorld(alvo);
    polo.set(-0.7 * b.sinal, -1, -0.2).applyQuaternion(qCorpo).normalize();
    antebraco.quaternion.setFromEuler(b.dobra);
    antebraco.updateMatrixWorld(true);
    resolverDoisOssos(braco, antebraco, mao, alvo, polo);
    apontarJunta(b.nos);
    resolverDoisOssos(braco, antebraco, mao, alvo, polo);

    /* -Y da mão segue os dedos; a palma é +X na direita e -X na esquerda. */
    ey.copy(dedo).applyQuaternion(qCorpo).normalize().negate();
    ex.copy(palma).applyQuaternion(qCorpo).multiplyScalar(b.sinal);
    ex.addScaledVector(ey, -ex.dot(ey)).normalize();
    ez.crossVectors(ex, ey).normalize();
    qMao.setFromRotationMatrix(base.makeBasis(ex, ey, ez));
    antebraco.getWorldQuaternion(q).invert();
    mao.quaternion.copy(q.multiply(qMao));
    if (e.peso < 1) b.nos.forEach((n, i) => n.quaternion.slerp(b.animado[i], 1 - e.peso));
    for (const d of b.dedos) d.no.quaternion.slerpQuaternions(d.repouso, d.giro, e.peso);
    abertas = true;
    braco.updateMatrixWorld(true);
  }

  function medirPalmas() {
    for (const lado of ["Right", "Left"]) {
      const b = bracos[lado];
      if (!b) {
        (a.Spine2 ?? a.Hips ?? corpo).getWorldPosition(palmas[lado]);
        continue;
      }
      b.nos[2].localToWorld(palmas[lado].set(0.05 * b.sinal, -0.08, 0));
    }
  }

  return {
    /** Pontos na frente das palmas (mundo). */
    palmas,
    /**
     * @param {{ peso: number, lado: "Right" | "Left", preparo: number, lance: number, carga: number, erupcao: number, arfagem: number }} e
     */
    aplicar(e) {
      if (e.peso >= 1e-3) {
        corpo.updateMatrixWorld(true);
        corpo.getWorldQuaternion(qCorpo);
        const sinal = e.lado === "Right" ? 1 : -1;
        const torcao = sinal * (0.35 * e.lance - 0.3 * e.preparo) * e.peso;
        const inclina = (0.08 * e.lance + 0.18 * e.erupcao - 0.06 * e.carga) * e.peso;
        for (const no of coluna) {
          if (Math.abs(torcao) > 1e-4) girarNoMundo(no, q.setFromAxisAngle(eixo.set(0, 1, 0).applyQuaternion(qCorpo), torcao / coluna.length));
          if (Math.abs(inclina) > 1e-4) girarNoMundo(no, q.setFromAxisAngle(eixo.set(1, 0, 0).applyQuaternion(qCorpo), inclina / coluna.length));
        }
        for (const b of Object.values(bracos)) if (b) posarBraco(b, e);
      } else soltarDedos();
      medirPalmas();
    },
    zerar: soltarDedos,
  };
}
