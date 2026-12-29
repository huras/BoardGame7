import * as THREE from "three";
import { girarNoMundo, resolverDoisOssos } from "../../extras/ik-dois-ossos.js";
import { GUARDA_LUTA } from "./golpes.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const DEDOS = ["Index", "Middle", "Ring", "Pinky"];
const DOBRA_DEDO = [1.15, 1.25, 0.8];

function criarBraco(a, lado) {
  const sinal = lado === "Right" ? 1 : -1;
  const nos = [a[`${lado}Arm`], a[`${lado}ForeArm`], a[`${lado}Hand`]];
  if (nos.some((n) => !n)) return null;
  const dedos = [];
  const dedo = (no, e) => {
    if (no) dedos.push({ no, repouso: no.quaternion.clone(), giro: new THREE.Quaternion().setFromEuler(e) });
  };
  for (const d of DEDOS) {
    for (let i = 1; i <= 3; i += 1) dedo(a[`${lado}Hand${d}${i}`], new THREE.Euler(0, 0, DOBRA_DEDO[i - 1] * sinal));
  }
  dedo(a[`${lado}HandThumb1`], new THREE.Euler(-0.35, 0, 0.75 * sinal));
  dedo(a[`${lado}HandThumb2`], new THREE.Euler(0, 0, 0.45 * sinal));
  dedo(a[`${lado}HandThumb3`], new THREE.Euler(0, 0, 0.4 * sinal));
  return { lado, sinal, nos, dedos, animado: nos.map(() => new THREE.Quaternion()), dobra: new THREE.Euler(-0.6, 0, 0) };
}

function criarPerna(a, lado) {
  const nos = [a[`${lado}UpLeg`], a[`${lado}Leg`], a[`${lado}Foot`]];
  if (nos.some((n) => !n)) return null;
  return { nos, animado: nos.map(() => new THREE.Quaternion()) };
}

/**
 * Pose procedural de luta sobre a locomoção: guarda com os punhos erguidos, golpes de braço e de
 * perna por IK e giro do tronco.
 * @param {{ grupo: THREE.Object3D, articulacoes: Record<string, THREE.Object3D> }} personagem
 */
export function criarPoseCorpoACorpo(personagem) {
  const { grupo: corpo, articulacoes: a } = personagem;
  const bracos = { Right: criarBraco(a, "Right"), Left: criarBraco(a, "Left") };
  const pernas = { Right: criarPerna(a, "Right"), Left: criarPerna(a, "Left") };
  const coluna = [a.Spine, a.Spine1, a.Spine2].filter(Boolean);
  const quadril = a.Hips;
  const qCorpo = new THREE.Quaternion();
  const q = new THREE.Quaternion();
  const qMao = new THREE.Quaternion();
  const base = new THREE.Matrix4();
  const raiz = V();
  const alvo = V();
  const pos = V();
  const cabo = V();
  const tmp = V();
  const tmp2 = V();
  const polo = V();
  const meio = V();
  const ponta = V();
  const eixo = V();
  const dedo = V();
  const palma = V();
  let fechadas = false;

  function soltarDedos() {
    if (!fechadas) return;
    for (const b of Object.values(bracos)) for (const d of b?.dedos ?? []) d.no.quaternion.copy(d.repouso);
    fechadas = false;
  }

  /** Gira a cadeia em volta do eixo raiz-ponta para a junta do meio apontar para o polo. */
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

  function misturarVetor(saida, de, para, t) {
    tmp.fromArray(para);
    if (de) saida.fromArray(de).lerp(tmp, t);
    else saida.lerp(tmp, t);
  }

  function posarBraco(b, golpe, preparo, impacto, peso) {
    const [braco, antebraco, mao] = b.nos;
    b.nos.forEach((n, i) => b.animado[i].copy(n.quaternion));
    const g = GUARDA_LUTA[b.lado];
    pos.fromArray(g.mao);
    cabo.fromArray(g.cabo).normalize();
    if (golpe && golpe.membro === "braco" && golpe.lado === b.lado) {
      misturarVetor(pos, null, golpe.preparo.mao, preparo);
      misturarVetor(cabo, null, golpe.preparo.cabo, preparo);
      misturarVetor(pos, null, golpe.impacto.mao, impacto);
      misturarVetor(cabo, null, golpe.impacto.cabo, impacto);
      cabo.normalize();
    }
    braco.getWorldPosition(raiz);
    corpo.worldToLocal(alvo.copy(raiz)).add(pos);
    corpo.localToWorld(alvo);
    polo.set(-0.6 * b.sinal, -1, -0.3).applyQuaternion(qCorpo).normalize();
    antebraco.quaternion.setFromEuler(b.dobra);
    antebraco.updateMatrixWorld(true);
    resolverDoisOssos(braco, antebraco, mao, alvo, polo);
    apontarJunta(b.nos);
    resolverDoisOssos(braco, antebraco, mao, alvo, polo);

    /* +Z da mão segue o cabo e -Y segue os dedos. */
    antebraco.getWorldPosition(meio);
    mao.getWorldPosition(ponta);
    const dir = tmp2.copy(cabo).applyQuaternion(qCorpo).normalize();
    dedo.subVectors(ponta, meio).normalize();
    dedo.addScaledVector(dir, -dedo.dot(dir));
    if (dedo.lengthSq() < 1e-4) dedo.set(0, 0, 1).applyQuaternion(qCorpo).addScaledVector(dir, -0.5);
    dedo.normalize();
    tmp.copy(dedo).negate();
    palma.crossVectors(tmp, dir).normalize();
    qMao.setFromRotationMatrix(base.makeBasis(palma, tmp, dir));
    antebraco.getWorldQuaternion(q).invert();
    mao.quaternion.copy(q.multiply(qMao));
    if (peso < 1) b.nos.forEach((n, i) => n.quaternion.slerp(b.animado[i], 1 - peso));
    for (const d of b.dedos) d.no.quaternion.slerpQuaternions(d.repouso, d.giro, peso);
    fechadas = true;
    braco.updateMatrixWorld(true);
  }

  function posarPerna(p, golpe, preparo, impacto) {
    const peso = Math.min(1, preparo + impacto);
    if (peso < 1e-3) return;
    const [coxa, canela, pe] = p.nos;
    p.nos.forEach((n, i) => p.animado[i].copy(n.quaternion));
    misturarVetor(pos, golpe.preparo.pe, golpe.impacto.pe, impacto / peso);
    coxa.getWorldPosition(raiz);
    corpo.worldToLocal(alvo.copy(raiz)).add(pos);
    alvo.y = Math.max(alvo.y, 0.08);
    corpo.localToWorld(alvo);
    polo.set(0, 0.4, 1).applyQuaternion(qCorpo).normalize();
    resolverDoisOssos(coxa, canela, pe, alvo, polo);
    apontarJunta(p.nos);
    resolverDoisOssos(coxa, canela, pe, alvo, polo);
    if (peso < 1) p.nos.forEach((n, i) => n.quaternion.slerp(p.animado[i], 1 - peso));
    coxa.updateMatrixWorld(true);
  }

  const valor = (golpe, campo, preparo, impacto) => (golpe ? (golpe.preparo[campo] ?? 0) * preparo + (golpe.impacto[campo] ?? 0) * impacto : 0);

  return {
    /**
     * @param {{ guarda: number, golpe?: object | null, preparo?: number, impacto?: number, curvada?: number }} e
     *   curvada: tronco dobrado para a frente, de quem cedeu
     */
    aplicar({ guarda, golpe = null, preparo = 0, impacto = 0, curvada = 0 }) {
      const ativo = golpe ? Math.min(1, preparo + impacto) : 0;
      const peso = Math.max(guarda, ativo);
      if (peso < 1e-3 && curvada < 1e-3) {
        soltarDedos();
        return;
      }
      corpo.updateMatrixWorld(true);
      corpo.getWorldQuaternion(qCorpo);

      const baixa = valor(golpe, "baixa", preparo, impacto) + curvada * 0.12;
      if (baixa > 1e-3 && quadril) {
        const pes = Object.values(pernas).filter(Boolean).map((p) => ({ p, onde: p.nos[2].getWorldPosition(V()) }));
        quadril.getWorldPosition(tmp);
        tmp.y -= baixa;
        quadril.parent.worldToLocal(tmp);
        quadril.position.copy(tmp);
        quadril.updateMatrixWorld(true);
        for (const { p, onde } of pes) {
          polo.set(0, 0, 1).applyQuaternion(qCorpo);
          resolverDoisOssos(p.nos[0], p.nos[1], p.nos[2], onde, polo);
          apontarJunta(p.nos);
        }
      }

      const torcao = valor(golpe, "torcao", preparo, impacto) - 0.15 * guarda;
      const inclina = valor(golpe, "inclina", preparo, impacto) + 0.08 * guarda + curvada * 0.6;
      for (const no of coluna) {
        if (Math.abs(torcao) > 1e-4) girarNoMundo(no, q.setFromAxisAngle(eixo.set(0, 1, 0).applyQuaternion(qCorpo), torcao / coluna.length));
        if (Math.abs(inclina) > 1e-4) girarNoMundo(no, q.setFromAxisAngle(eixo.set(1, 0, 0).applyQuaternion(qCorpo), inclina / coluna.length));
      }

      if (peso >= 1e-3) {
        for (const b of Object.values(bracos)) if (b) posarBraco(b, golpe, preparo, impacto, peso);
      } else soltarDedos();
      if (golpe?.membro === "perna" && pernas[golpe.lado]) posarPerna(pernas[golpe.lado], golpe, preparo, impacto);
    },
    zerar: soltarDedos,
  };
}
