import * as THREE from "three";
import { POSICAO_CAMERA, escalaTela, paraTela } from "../layout/enquadramento.js";
import { alturaTerreno } from "../layout/layout-vale.js";
import { criarRuido, criarSorteio } from "../../comum/ruido.js";
import { criarConstrutor } from "../../comum/construtor.js";
import { criarMaterialFolhagem } from "../vegetacao/material-folhagem.js";

/** Tufo de folhas de capim curvadas, com altura unitária. */
function geometriaTufo() {
  const s = criarSorteio(404);
  const c = criarConstrutor({ extra: 2 });
  for (let i = 0; i < 12; i += 1) {
    const a = s() * Math.PI * 2;
    const r = s() * 0.4;
    const dx = Math.cos(a);
    const dz = Math.sin(a);
    const x = dx * r;
    const z = dz * r;
    const h = 0.55 + s() * 0.45;
    const incl = 0.15 + s() * 0.45;
    const w = 0.04 + s() * 0.025;
    const fase = s();
    const tomBase = 0.8 + s() * 0.4;
    const n = [dx * 0.35, 0.94, dz * 0.35];
    const base = c.total;
    for (let k = 0; k <= 3; k += 1) {
      const t = k / 3;
      const px = x + dx * incl * t * t;
      const pz = z + dz * incl * t * t;
      const ww = w * (1 - t * 0.95);
      const tom = tomBase * (0.35 + t * 0.7);
      c.vertice([px - dz * ww, h * t, pz + dx * ww], n, [0, t], [tom, tom, tom * 0.9], [t * 0.3, fase]);
      c.vertice([px + dz * ww, h * t, pz - dx * ww], n, [1, t], [tom, tom, tom * 0.9], [t * 0.3, fase]);
      if (k > 0) c.quad(base + (k - 1) * 2, base + (k - 1) * 2 + 1, base + k * 2 + 1, base + k * 2);
    }
  }
  return c.geometria("aVento");
}

function geometriaPedra() {
  const geo = new THREE.IcosahedronGeometry(1, 1);
  const pos = geo.attributes.position;
  const s = criarSorteio(515);
  const desloc = new Map();
  for (let i = 0; i < pos.count; i += 1) {
    const chave = `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`;
    if (!desloc.has(chave)) desloc.set(chave, 0.8 + s() * 0.35);
    const f = desloc.get(chave);
    pos.setXYZ(i, pos.getX(i) * f, pos.getY(i) * f * 0.6, pos.getZ(i) * f);
  }
  geo.computeVertexNormals();
  const cores = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i += 1) {
    const t = 0.55 + Math.max(0, pos.getY(i) + 0.3) * 0.6;
    cores.set([t, t * 0.95, t * 0.9], i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(cores, 3));
  return geo;
}

/** Pontos do chão que podem aparecer na borda inferior durante a paralaxe. */
function sortearChao(s, total, aceitar) {
  const pontos = [];
  for (let tent = 0; pontos.length < total && tent < total * 6; tent += 1) {
    const d = 0.45 + 34 * s() ** 3;
    const x = (s() * 2 - 1) * (d * 1.1 + 0.6);
    const z = -d;
    if (!aceitar(x, z)) continue;
    const y = alturaTerreno(x, z);
    const v = paraTela(x, y, z)[1];
    if (v > 1.6) continue;
    const dist = Math.hypot(x, y - POSICAO_CAMERA[1], z);
    pontos.push({ x, y, z, dist });
  }
  return pontos;
}

function instanciar(geo, material, pontos, montar, nome, grupo) {
  const malha = new THREE.InstancedMesh(geo, material, pontos.length);
  const m = new THREE.Matrix4();
  const cor = new THREE.Color();
  pontos.forEach((p, i) => {
    montar(p, m, cor);
    malha.setMatrixAt(i, m);
    malha.setColorAt(i, cor);
  });
  malha.computeBoundingSphere();
  malha.receiveShadow = true;
  malha.name = nome;
  grupo.add(malha);
  return malha;
}

/** Capim e pedrinhas sobre o chão rente à câmera. */
export function criarCapim({ grupo, atmosfera, materiais, qualidade, dirLuz }) {
  const s = criarSorteio(8181);
  const ruido = criarRuido(82);
  const q = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const esc = new THREE.Vector3();
  const cima = new THREE.Vector3(0, 1, 0);

  const geoTufo = geometriaTufo();
  const matTufo = criarMaterialFolhagem(atmosfera, { chave: "capim", dirLuz, cor: 0xb0b088, translucidez: 0.6, doisLados: true });
  const tufos = sortearChao(s, Math.round(4200 * qualidade.densidade), (x, z) => {
    const f = 1 / (0.2 + -z * 0.15);
    return ruido.fbm(x * f, z * f, 2) > -0.12;
  });
  // Franja ao longo da borda do mirante para quebrar a silhueta.
  const franja = Math.round(900 * qualidade.densidade);
  for (let i = 0; i < franja; i += 1) {
    const d = 0.8 + s() * 1.6;
    const x = (s() * 2 - 1) * (d * 1.1 + 0.6);
    const y = alturaTerreno(x, -d);
    tufos.push({ x, y, z: -d, dist: Math.hypot(x, y - POSICAO_CAMERA[1], d), alto: 1.35 });
  }
  const capim = instanciar(
    geoTufo,
    matTufo,
    tufos,
    (p, m, cor) => {
      const tam = escalaTela(p.dist) * (0.012 + s() * 0.022) * (p.alto ?? 1);
      q.setFromAxisAngle(cima, s() * Math.PI * 2);
      m.compose(pos.set(p.x, p.y - tam * 0.08, p.z), q, esc.set(tam * 1.2, tam, tam * 1.2));
      const t = s();
      cor.setRGB(0.8 + t * 0.45, 0.85 + (1 - t) * 0.25, 0.7 + s() * 0.3);
    },
    "por-do-sol:capim",
    grupo,
  );

  const geoPedra = geometriaPedra();
  const pedras = instanciar(
    geoPedra,
    materiais.rocha,
    sortearChao(s, Math.round(260 * qualidade.densidade), () => true),
    (p, m, cor) => {
      const tam = escalaTela(p.dist) * (0.004 + s() ** 2 * 0.014);
      q.setFromAxisAngle(cima, s() * Math.PI * 2);
      m.compose(pos.set(p.x, p.y - tam * 0.15, p.z), q, esc.set(tam * (1 + s() * 0.6), tam, tam));
      const t = 0.7 + s() * 0.4;
      cor.setRGB(t, t * 0.95, t * 0.9);
    },
    "por-do-sol:pedrinhas",
    grupo,
  );
  pedras.castShadow = qualidade.sombra > 0;

  return {
    liberar() {
      for (const malha of [capim, pedras]) {
        malha.removeFromParent();
        malha.dispose();
      }
      geoTufo.dispose();
      geoPedra.dispose();
      matTufo.dispose();
    },
  };
}
