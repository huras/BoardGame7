import * as THREE from "three";
import { interpolar, suave } from "./utilitarios.js";

export const NOMES_MORPH = Object.freeze([
  "larguraRosto",
  "mandibula",
  "queixo",
  "bochechas",
  "alturaFace",
  "larguraNariz",
  "ponteNariz",
  "larguraBoca",
  "alturaBoca",
  "tamanhoOrelhas",
  "espessuraPescoco",
]);

/**
 * Cabeça legível: esfera + escala anime + morphs leves.
 * @param {import("./materiais.js").PacoteMateriais} mats
 */
export function criarCabeca(mats) {
  const { geo, regioes } = construirMalha();
  const basePos = geo.attributes.position.array;

  const morphs = construirMorphs(basePos, regioes);
  geo.morphAttributes.position = NOMES_MORPH.map((nome) => {
    const attr = new THREE.Float32BufferAttribute(morphs[nome], 3);
    attr.name = nome;
    return attr;
  });
  geo.morphTargetsRelative = true;

  const mesh = new THREE.Mesh(geo, mats.pele);
  mesh.name = "cabeca";
  mesh.morphTargetInfluences = NOMES_MORPH.map(() => 0);

  const geoContorno = geo.clone();
  geoContorno.morphAttributes.position = geo.morphAttributes.position.map((a) =>
    a.clone()
  );
  const contorno = new THREE.Mesh(geoContorno, mats.contorno);
  contorno.name = "contornoCabeca";
  contorno.scale.setScalar(1.035);
  contorno.renderOrder = -1;
  contorno.morphTargetInfluences = mesh.morphTargetInfluences;

  const nariz = criarNariz(mats.pele);
  const labios = criarLabios(mats.labio);
  const orelhaE = criarOrelha(mats.pele, -1);
  const orelhaD = criarOrelha(mats.pele, 1);

  const grupo = new THREE.Group();
  grupo.add(contorno, mesh, nariz, labios, orelhaE, orelhaD);

  const soqueteOlhoE = new THREE.Object3D();
  const soqueteOlhoD = new THREE.Object3D();
  soqueteOlhoE.position.set(-0.13, 0.08, 0.36);
  soqueteOlhoD.position.set(0.13, 0.08, 0.36);
  grupo.add(soqueteOlhoE, soqueteOlhoD);

  return {
    grupo,
    mesh,
    contorno,
    nariz,
    labios,
    orelhaE,
    orelhaD,
    soqueteOlhoE,
    soqueteOlhoD,
    soqueteCabelo: grupo,
    nomesMorph: NOMES_MORPH,
  };
}

function construirMalha() {
  // Esfera um pouco mais densa
  const geo = new THREE.SphereGeometry(0.42, 32, 24);
  const pos = geo.attributes.position;
  const n = pos.count;
  const regioes = [];

  for (let i = 0; i < n; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Achata um pouco a profundidade e estica vertical (ovo anime)
    x *= 0.95;
    y *= 1.12;
    z *= 0.85;

    // Afunila a parte de baixo (queixo)
    if (y < -0.05) {
      const u = suave((-0.05 - y) / 0.55);
      const f = interpolar(1, 0.55, u);
      x *= f;
      z *= f;
    }

    // Pescoço mais fino
    if (y < -0.35) {
      const u = suave((-0.35 - y) / 0.25);
      x *= interpolar(1, 0.7, u);
      z *= interpolar(1, 0.7, u);
    }

    // Plano facial: empurra frente
    if (z > 0) {
      z = z * 0.9 + 0.04;
      // órbita
      if (y > -0.02 && y < 0.18 && Math.abs(x) > 0.08 && Math.abs(x) < 0.28) {
        z -= 0.02;
      }
    }

    pos.setXYZ(i, x, y, z);

    const frente = Math.max(0, z);
    regioes.push({
      crânio: y > 0.15 ? 1 : 0,
      face: frente > 0.1 && y > -0.3 && y < 0.25 ? 1 : 0,
      mandibula: y < -0.05 && y > -0.35 ? 1 : 0,
      queixo: y < -0.25 && y > -0.45 && Math.abs(x) < 0.2 && z > 0 ? 1 : 0,
      pescoço: y < -0.4 ? 1 : 0,
      orelha: Math.abs(x) > 0.32 && Math.abs(y) < 0.12 ? 1 : 0,
      nariz: Math.abs(x) < 0.07 && z > 0.25 && y > -0.12 && y < 0.08 ? 1 : 0,
      boca: Math.abs(x) < 0.12 && z > 0.2 && y > -0.28 && y < -0.12 ? 1 : 0,
    });
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return { geo, regioes };
}

function construirMorphs(base, regioes) {
  /** @type {Record<string, Float32Array>} */
  const out = {};
  for (const nome of NOMES_MORPH) out[nome] = new Float32Array(base.length);
  const n = base.length / 3;
  for (let i = 0; i < n; i++) {
    const ix = i * 3;
    const x = base[ix];
    const y = base[ix + 1];
    const z = base[ix + 2];
    const r = regioes[i];
    out.larguraRosto[ix] = x * 0.12 * (r.crânio * 0.5 + r.face + r.mandibula * 0.4);
    out.mandibula[ix] = x * 0.14 * r.mandibula;
    out.queixo[ix] = -x * 0.1 * r.queixo;
    out.queixo[ix + 1] = -0.04 * r.queixo;
    out.queixo[ix + 2] = 0.04 * r.queixo;
    out.bochechas[ix] = x * 0.1 * r.face;
    out.bochechas[ix + 2] = 0.03 * r.face;
    out.alturaFace[ix + 1] = y * 0.08 * (r.face + r.mandibula * 0.3);
    out.larguraNariz[ix] = x * 0.18 * r.nariz;
    out.ponteNariz[ix + 2] = 0.04 * r.nariz;
    out.larguraBoca[ix] = x * 0.14 * r.boca;
    out.alturaBoca[ix + 1] = 0.03 * r.boca;
    out.tamanhoOrelhas[ix] = x * 0.1 * r.orelha;
    out.espessuraPescoco[ix] = x * 0.22 * r.pescoço;
    out.espessuraPescoco[ix + 2] = z * 0.22 * r.pescoço;
  }
  return out;
}

function criarNariz(mat) {
  const g = new THREE.ConeGeometry(0.025, 0.06, 6);
  g.rotateX(Math.PI / 2);
  const m = new THREE.Mesh(g, mat);
  m.name = "nariz";
  m.position.set(0, -0.02, 0.4);
  return m;
}

function criarLabios(mat) {
  const g = new THREE.SphereGeometry(0.035, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.5);
  g.scale(1.6, 0.35, 0.5);
  const m = new THREE.Mesh(g, mat);
  m.name = "labios";
  m.position.set(0, -0.18, 0.38);
  return m;
}

function criarOrelha(mat, lado) {
  const g = new THREE.SphereGeometry(0.055, 8, 8);
  g.scale(0.35, 1.05, 0.5);
  const m = new THREE.Mesh(g, mat);
  m.name = lado < 0 ? "orelhaE" : "orelhaD";
  m.position.set(lado * 0.4, 0.04, 0.02);
  m.rotation.y = lado * 0.3;
  return m;
}
