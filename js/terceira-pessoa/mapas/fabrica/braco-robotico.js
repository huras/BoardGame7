import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/**
 * Frota de braços industriais de 6 eixos (base, cintura, ombro, cotovelo, pulso, giro do pulso)
 * com IK analítica: guinada da cintura até o alvo, lei dos cossenos no plano do braço para
 * ombro e cotovelo, e o pulso compensa para a ferramenta apontar na direção pedida.
 *
 * Desenho instanciado: cada elo (e cada ferramenta) é uma InstancedMesh por material para a
 * frota inteira; os robôs só calculam matrizes num esqueleto invisível.
 */

/** Escala do robô inteiro (célula de porte humano; as medidas abaixo são do modelo cheio). */
const ESCALA = 0.8;
const MEDIDAS = {
  /** Altura do pedestal em metros reais (não escala). */
  pedestal: 1.0,
  alturaOmbro: 0.98,
  avancoOmbro: 0.18,
  braco: 1.3,
  antebraco: 1.15,
  flange: 0.12,
};

/** Ponta de cada ferramenta (distância da flange, ao longo de +Y do pulso). */
export const FERRAMENTAS = {
  solda: { ponta: 0.44 },
  garra: { ponta: 0.27 },
  parafuso: { ponta: 0.36 },
  spray: { ponta: 0.32 },
};

/** Suavização do alvo (rad/s equivalente): o braço chega macio, sem tranco de motor. */
const RIGIDEZ_ALVO = 9;

/* ---------------- geometria dos elos ---------------- */

/** Monta uma lista [{geo, material}] num dicionário material → geometria juntada. */
function juntarPorMaterial(pecas) {
  const porMaterial = new Map();
  for (const { geo, material } of pecas) {
    for (const nome of Object.keys(geo.attributes)) if (!["position", "normal", "uv"].includes(nome)) geo.deleteAttribute(nome);
    if (!porMaterial.has(material)) porMaterial.set(material, []);
    porMaterial.get(material).push(geo);
  }
  const saida = [];
  for (const [material, geos] of porMaterial) {
    const geometria = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    saida.push({ geometria, material });
  }
  return saida;
}

function peca(geo, material, posicao = [0, 0, 0], giro = [0, 0, 0]) {
  geo.applyMatrix4(
    new THREE.Matrix4().compose(
      new THREE.Vector3().fromArray(posicao),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(giro[0], giro[1], giro[2])),
      new THREE.Vector3(1, 1, 1),
    ),
  );
  return { geo, material };
}

function geometriasElos(m) {
  const { braco: L1, antebraco: L2, alturaOmbro, avancoOmbro } = MEDIDAS;
  const X = [0, 0, Math.PI / 2];
  return {
    base: juntarPorMaterial([
      peca(new THREE.CylinderGeometry(0.44, 0.48, 0.16, 28), m.grafite, [0, 0.08, 0]),
      peca(new THREE.CylinderGeometry(0.36, 0.4, 0.3, 28), m.laranja, [0, 0.3, 0]),
      ...[0, 1, 2, 3, 4, 5].map((k) =>
        peca(new THREE.CylinderGeometry(0.025, 0.025, 0.05, 6), m.cromo, [Math.cos(k * 1.047) * 0.42, 0.18, Math.sin(k * 1.047) * 0.42]),
      ),
    ]),
    cintura: juntarPorMaterial([
      peca(new THREE.CylinderGeometry(0.38, 0.38, 0.22, 28), m.laranja, [0, 0.11, 0]),
      peca(new THREE.BoxGeometry(0.56, 0.62, 0.62), m.laranja, [0, 0.55, avancoOmbro * 0.5]),
      peca(new THREE.CylinderGeometry(0.16, 0.16, 0.36, 16), m.grafite, [0.42, alturaOmbro - 0.02, avancoOmbro], X),
      peca(new THREE.CylinderGeometry(0.13, 0.13, 0.36, 16), m.grafite, [-0.33, 0.62, -0.12], X),
      peca(new THREE.BoxGeometry(0.2, 0.2, 0.3), m.grafite, [0, 0.58, -0.32]),
    ]),
    braco: juntarPorMaterial([
      peca(new THREE.CylinderGeometry(0.24, 0.24, 0.5, 20), m.grafite, [0, 0, 0], X),
      peca(new THREE.BoxGeometry(0.3, L1, 0.34), m.laranja, [0, L1 / 2, 0]),
      peca(new THREE.BoxGeometry(0.34, L1 * 0.6, 0.2), m.laranja, [0, L1 * 0.45, -0.1]),
      peca(new THREE.CylinderGeometry(0.2, 0.2, 0.46, 20), m.grafite, [0, L1, 0], X),
      // Compensador de mola na lateral e chicote de cabos.
      peca(new THREE.CylinderGeometry(0.07, 0.07, L1 * 0.75, 12), m.grafite, [0.26, L1 * 0.4, -0.08]),
      peca(new THREE.CylinderGeometry(0.035, 0.035, L1 * 0.7, 8), m.cromo, [0.26, L1 * 0.8, -0.08]),
      peca(new THREE.CylinderGeometry(0.05, 0.05, L1 * 0.95, 8), m.cabo, [-0.2, L1 * 0.5, -0.12]),
    ]),
    antebraco: juntarPorMaterial([
      peca(new THREE.BoxGeometry(0.36, 0.36, 0.42), m.laranja, [0, 0.02, 0]),
      peca(new THREE.BoxGeometry(0.3, 0.32, 0.36), m.grafite, [0, -0.26, 0]),
      peca(new THREE.CylinderGeometry(0.1, 0.13, L2 * 0.85, 16), m.laranja, [0, L2 * 0.5, 0]),
      peca(new THREE.CylinderGeometry(0.135, 0.135, 0.06, 16), m.grafite, [0, L2 * 0.12, 0]),
      peca(new THREE.CylinderGeometry(0.04, 0.04, L2 * 0.8, 8), m.cabo, [0.14, L2 * 0.45, -0.06]),
    ]),
    pulso: juntarPorMaterial([
      peca(new THREE.CylinderGeometry(0.1, 0.1, 0.26, 16), m.grafite, [0, 0, 0], X),
      peca(new THREE.BoxGeometry(0.18, 0.16, 0.18), m.laranja, [0, 0.06, 0]),
    ]),
    giro: juntarPorMaterial([
      peca(new THREE.CylinderGeometry(0.075, 0.085, 0.08, 16), m.grafite, [0, MEDIDAS.flange - 0.04, 0]),
      peca(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 16), m.cromo, [0, MEDIDAS.flange + 0.005, 0]),
    ]),
  };
}

function geometriasFerramentas(m) {
  const f = MEDIDAS.flange;
  return {
    solda: juntarPorMaterial([
      peca(new THREE.BoxGeometry(0.14, 0.1, 0.12), m.grafite, [0, f + 0.05, 0]),
      peca(new THREE.CylinderGeometry(0.035, 0.035, 0.2, 10), m.grafite, [0, f + 0.2, 0.02], [0.25, 0, 0]),
      peca(new THREE.CylinderGeometry(0.018, 0.034, 0.1, 10), m.cromo, [0, f + 0.32, 0.05], [0.25, 0, 0]),
      peca(new THREE.CylinderGeometry(0.025, 0.025, 0.3, 8), m.cabo, [0.08, f + 0.05, -0.1], [1.2, 0, 0]),
    ]),
    garra: juntarPorMaterial([
      peca(new THREE.BoxGeometry(0.22, 0.09, 0.14), m.grafite, [0, f + 0.045, 0]),
      peca(new THREE.BoxGeometry(0.05, 0.16, 0.1), m.cromo, [-0.075, f + 0.16, 0]),
      peca(new THREE.BoxGeometry(0.05, 0.16, 0.1), m.cromo, [0.075, f + 0.16, 0]),
      peca(new THREE.BoxGeometry(0.03, 0.04, 0.12), m.laranja, [-0.075, f + 0.24, 0]),
      peca(new THREE.BoxGeometry(0.03, 0.04, 0.12), m.laranja, [0.075, f + 0.24, 0]),
    ]),
    parafuso: juntarPorMaterial([
      peca(new THREE.CylinderGeometry(0.06, 0.06, 0.16, 14), m.grafite, [0, f + 0.08, 0]),
      peca(new THREE.CylinderGeometry(0.03, 0.045, 0.08, 12), m.cromo, [0, f + 0.2, 0]),
      peca(new THREE.CylinderGeometry(0.008, 0.012, 0.1, 6), m.cromo, [0, f + 0.29, 0]),
    ]),
    spray: juntarPorMaterial([
      peca(new THREE.BoxGeometry(0.1, 0.14, 0.12), m.branco, [0, f + 0.07, 0]),
      peca(new THREE.CylinderGeometry(0.02, 0.03, 0.12, 10), m.cromo, [0, f + 0.2, 0]),
      peca(new THREE.CylinderGeometry(0.04, 0.04, 0.1, 10), m.marinho, [0.07, f + 0.08, 0.05]),
    ]),
  };
}

/* ---------------- frota ---------------- */

/**
 * @typedef {{ x: number, z: number, giro: number, ferramenta: keyof typeof FERRAMENTAS }} DefinicaoRobo
 *   giro: para onde a frente da base olha (rad em Y)
 */

/**
 * @param {{ grupo: THREE.Group, materiais: Record<string, THREE.Material>, robos: DefinicaoRobo[] }} p
 */
export function criarFrotaRobos({ grupo, materiais: m, robos: definicoes }) {
  const disposaveis = [];
  const raiz = new THREE.Group();
  raiz.name = "frota-robos";
  grupo.add(raiz);

  const elos = geometriasElos(m);
  const ferramentas = geometriasFerramentas(m);

  /** @returns {THREE.InstancedMesh[]} */
  function instanciar(lista, quantidade) {
    return lista.map(({ geometria, material }) => {
      const inst = new THREE.InstancedMesh(geometria, material, quantidade);
      inst.castShadow = true;
      inst.receiveShadow = true;
      inst.frustumCulled = false;
      inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      raiz.add(inst);
      disposaveis.push(geometria);
      return inst;
    });
  }

  const n = definicoes.length;
  const malhasElos = Object.fromEntries(Object.entries(elos).map(([nome, lista]) => [nome, instanciar(lista, n)]));
  const contagem = Object.fromEntries(Object.keys(ferramentas).map((t) => [t, definicoes.filter((d) => d.ferramenta === t).length]));
  const malhasFerramentas = Object.fromEntries(
    Object.entries(ferramentas).map(([t, lista]) => {
      if (!contagem[t]) {
        for (const { geometria } of lista) geometria.dispose();
        return [t, []];
      }
      return [t, instanciar(lista, contagem[t])];
    }),
  );

  const todasInstancias = [...Object.values(malhasElos), ...Object.values(malhasFerramentas)].flat();
  const usadosFerramenta = Object.fromEntries(Object.keys(ferramentas).map((t) => [t, 0]));
  const tmp = new THREE.Vector3();
  const local = new THREE.Vector3();
  const dirLocal = new THREE.Vector3();
  const inversa = new THREE.Matrix4();

  const robos = definicoes.map((d, indice) => {
    const base = new THREE.Object3D();
    base.position.set(d.x, MEDIDAS.pedestal, d.z);
    base.rotation.y = d.giro;
    base.scale.setScalar(ESCALA);
    const cintura = new THREE.Object3D();
    base.add(cintura);
    const ombro = new THREE.Object3D();
    ombro.position.set(0, MEDIDAS.alturaOmbro, MEDIDAS.avancoOmbro);
    cintura.add(ombro);
    const cotovelo = new THREE.Object3D();
    cotovelo.position.y = MEDIDAS.braco;
    ombro.add(cotovelo);
    const pulso = new THREE.Object3D();
    pulso.position.y = MEDIDAS.antebraco;
    cotovelo.add(pulso);
    const giro = new THREE.Object3D();
    pulso.add(giro);
    const ponta = new THREE.Object3D();
    ponta.position.y = MEDIDAS.flange + FERRAMENTAS[d.ferramenta].ponta;
    giro.add(ponta);

    const frente = new THREE.Vector3(Math.sin(d.giro), 0, Math.cos(d.giro));
    const repouso = new THREE.Vector3(d.x, MEDIDAS.pedestal + 2.1 * ESCALA, d.z).addScaledVector(frente, 0.9 * ESCALA);
    const robo = {
      definicao: d,
      indice,
      indiceFerramenta: usadosFerramenta[d.ferramenta]++,
      nos: { base, cintura, ombro, cotovelo, pulso, giro, ponta },
      /** Alvo desejado da ponta e direção da ferramenta (mundo). */
      alvo: repouso.clone(),
      direcao: new THREE.Vector3(0, -1, 0),
      alvoSuave: repouso.clone(),
      direcaoSuave: new THREE.Vector3(0, -1, 0),
      repouso,
      frente,
      /** Giro extra da ferramenta (parafusadeira girando, tocha balançando). */
      giroFerramenta: 0,
      /** Posição atual da ponta (mundo), atualizada a cada quadro. */
      pontaMundo: new THREE.Vector3(),
    };
    return robo;
  });

  /** Resolve a IK de um robô para a ponta chegar em `alvo` com a ferramenta em `direcao`. */
  function resolver(robo) {
    const { base, cintura, ombro, cotovelo, pulso, giro } = robo.nos;
    const L1 = MEDIDAS.braco;
    const L2 = MEDIDAS.antebraco;
    const Lf = MEDIDAS.flange + FERRAMENTAS[robo.definicao.ferramenta].ponta;
    base.updateMatrixWorld(true);
    inversa.copy(base.matrixWorld).invert();
    // Centro do pulso = alvo recuado pelo comprimento da ferramenta, no espaço da base (já escalado).
    tmp.copy(robo.alvoSuave).addScaledVector(robo.direcaoSuave, -Lf * ESCALA);
    local.copy(tmp).applyMatrix4(inversa);
    dirLocal.copy(robo.direcaoSuave).transformDirection(inversa);

    const guinada = Math.atan2(local.x, local.z);
    cintura.rotation.y = guinada;
    const radial = Math.hypot(local.x, local.z) - MEDIDAS.avancoOmbro;
    const alto = local.y - MEDIDAS.alturaOmbro;
    const d = THREE.MathUtils.clamp(Math.hypot(radial, alto), Math.abs(L1 - L2) + 0.05, L1 + L2 - 0.01);
    const phi = Math.atan2(radial, alto);
    const alfa = Math.acos(THREE.MathUtils.clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
    const beta = Math.acos(THREE.MathUtils.clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1));
    // Cotovelo para cima: o braço sobe menos que a linha até o alvo e o antebraço desce.
    const t1 = phi - alfa;
    const t2 = Math.PI - beta;
    ombro.rotation.x = t1;
    cotovelo.rotation.x = t2;
    // Direção da ferramenta no plano do braço (radial após a guinada, vertical).
    const radialDir = dirLocal.x * Math.sin(guinada) + dirLocal.z * Math.cos(guinada);
    const psi = Math.atan2(radialDir, dirLocal.y);
    pulso.rotation.x = psi - t1 - t2;
    giro.rotation.y = robo.giroFerramenta;
  }

  const matrizZero = new THREE.Matrix4().makeScale(0, 0, 0);

  function atualizar(dt) {
    const k = 1 - Math.exp(-RIGIDEZ_ALVO * dt);
    for (const robo of robos) {
      robo.alvoSuave.lerp(robo.alvo, k);
      robo.direcaoSuave.lerp(robo.direcao, k).normalize();
      resolver(robo);
      const { base, cintura, ombro, cotovelo, pulso, giro, ponta } = robo.nos;
      base.updateMatrixWorld(true);
      ponta.getWorldPosition(robo.pontaMundo);
      const i = robo.indice;
      for (const inst of malhasElos.base) inst.setMatrixAt(i, base.matrixWorld);
      for (const inst of malhasElos.cintura) inst.setMatrixAt(i, cintura.matrixWorld);
      for (const inst of malhasElos.braco) inst.setMatrixAt(i, ombro.matrixWorld);
      for (const inst of malhasElos.antebraco) inst.setMatrixAt(i, cotovelo.matrixWorld);
      for (const inst of malhasElos.pulso) inst.setMatrixAt(i, pulso.matrixWorld);
      for (const inst of malhasElos.giro) inst.setMatrixAt(i, giro.matrixWorld);
      for (const inst of malhasFerramentas[robo.definicao.ferramenta]) inst.setMatrixAt(robo.indiceFerramenta, giro.matrixWorld);
    }
    for (const inst of todasInstancias) inst.instanceMatrix.needsUpdate = true;
  }

  // Primeira pose já no lugar (sem esperar a suavização).
  for (const robo of robos) for (const lista of Object.values(malhasElos)) for (const inst of lista) inst.setMatrixAt(robo.indice, matrizZero);
  atualizar(1);

  return {
    robos,
    medidas: MEDIDAS,
    atualizar,
    liberar() {
      raiz.removeFromParent();
      for (const d of disposaveis) d.dispose();
    },
  };
}
