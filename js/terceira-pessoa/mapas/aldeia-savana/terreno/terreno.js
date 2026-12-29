import * as THREE from "three";
import {
  AREA, CERCAS, PEDRAS, alturaTerreno, foraDaArea, soloEm,
} from "../layout/layout-aldeia.js";
import { geometriaTrilhos, postesDaCerca } from "./cercas.js";
import { malhaDeGrade } from "./grade.js";
import { criarHorizonte } from "./horizonte.js";
import { BORDA_CHAO } from "./relevo-horizonte.js";

function corDoChao(x, z, saida) {
  const s = soloEm(x, z, saida);
  const terra = s[0];
  const grama = s[1];
  saida[0] = 0.72 + grama * 0.16 + terra * 0.04;
  saida[1] = 0.66 + grama * 0.2 - terra * 0.04;
  saida[2] = 0.42 + grama * 0.08;
  return saida;
}

function pintarSolo(geo, uvEscala) {
  const pos = geo.attributes.position;
  const cores = new Float32Array(pos.count * 3);
  const uv = new Float32Array(pos.count * 2);
  const s = [0, 0, 0];
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    cores.set(corDoChao(x, z, s), i * 3);
    uv[i * 2] = x * uvEscala;
    uv[i * 2 + 1] = z * uvEscala;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(cores, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return geo;
}

function geometriaChao(passo, margem, uvEscala, rebaixo = 0) {
  const x0 = AREA.x[0] - margem;
  const z0 = AREA.z[0] - margem;
  const nx = Math.ceil((AREA.x[1] + margem - x0) / passo) + 1;
  const nz = Math.ceil((AREA.z[1] + margem - z0) / passo) + 1;
  const geo = malhaDeGrade(nx, nz, (i, j, p) => {
    p[0] = x0 + i * passo;
    p[2] = z0 + j * passo;
    p[1] = alturaTerreno(p[0], p[2]) - rebaixo;
  });
  return pintarSolo(geo, uvEscala);
}

const PASSO_LONGE = 4;
const UV_LONGE = 0.22;

function geometriaLonge() {
  const passo = PASSO_LONGE;
  const limite = BORDA_CHAO;
  const n = Math.ceil((limite * 2) / passo) + 1;
  const geo = malhaDeGrade(n, n, (i, j, p) => {
    p[0] = -limite + i * passo;
    p[2] = -limite + j * passo;
    p[1] = alturaTerreno(p[0], p[2]) - 0.05;
  });
  return pintarSolo(geo, UV_LONGE);
}

function colisaoChao() {
  const passo = 1.1;
  const x0 = AREA.x[0] - 4;
  const z0 = AREA.z[0] - 4;
  const nx = Math.ceil((AREA.x[1] + 4 - x0) / passo) + 1;
  const nz = Math.ceil((AREA.z[1] + 4 - z0) / passo) + 1;
  const geo = malhaDeGrade(nx, nz, (i, j, p) => {
    p[0] = x0 + i * passo;
    p[2] = z0 + j * passo;
    p[1] = alturaTerreno(p[0], p[2]);
  });
  return { vertices: geo.attributes.position.array, indices: geo.index.array };
}

/** Chão, cercas, pedras, montanhas e os limites da área. */
export function criarTerreno({ grupo, fisica, materiais }) {
  const raiz = new THREE.Group();
  raiz.name = "aldeia-savana:terreno";
  grupo.add(raiz);
  const geos = [];
  const colisores = [];
  const marcas = [];

  const longe = new THREE.Mesh(geometriaLonge(), materiais.chao);
  longe.receiveShadow = true;
  longe.name = "chao-longe";
  raiz.add(longe);
  geos.push(longe.geometry);
  const chao = new THREE.Mesh(geometriaChao(0.55, 10, 0.55), materiais.chao);
  chao.receiveShadow = true;
  chao.name = "chao";
  raiz.add(chao);
  geos.push(chao.geometry);
  const col = colisaoChao();
  colisores.push(fisica.adicionarTrimesh(col.vertices, col.indices));

  const posteGeo = new THREE.CylinderGeometry(0.06, 0.07, 1.15, 6);
  geos.push(posteGeo);
  for (const cerca of CERCAS) {
    const [x0, z0, x1, z1] = cerca;
    const dx = x1 - x0;
    const dz = z1 - z0;
    const comp = Math.hypot(dx, dz);
    const giro = Math.atan2(dx, dz);
    const postes = postesDaCerca(cerca);
    for (const { x, y, z } of postes) {
      const poste = new THREE.Mesh(posteGeo, materiais.madeira);
      poste.position.set(x, y + 0.55, z);
      poste.castShadow = true;
      raiz.add(poste);
    }
    const trilhos = new THREE.Mesh(geometriaTrilhos(postes), materiais.madeira);
    trilhos.name = "trilhos-cerca";
    raiz.add(trilhos);
    geos.push(trilhos.geometry);
    const mx = (x0 + x1) / 2;
    const mz = (z0 + z1) / 2;
    const centro = { x: mx, y: alturaTerreno(mx, mz) + 0.55, z: mz };
    const meias = { x: 0.08, y: 0.55, z: comp / 2 };
    const rot = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), giro);
    colisores.push(fisica.adicionarCaixa(centro, meias, rot));
    marcas.push({ c: centro, h: meias, giro });
  }

  const pedraGeo = new THREE.DodecahedronGeometry(1, 0);
  geos.push(pedraGeo);
  for (const r of PEDRAS) {
    const m = new THREE.Mesh(pedraGeo, materiais.pedra);
    m.position.set(r.x, alturaTerreno(r.x, r.z) + r.raio * 0.35, r.z);
    m.scale.set(r.escala[0] * r.raio, r.escala[1] * r.raio * 0.7, r.escala[2] * r.raio);
    m.rotation.y = r.giro;
    m.castShadow = true;
    m.receiveShadow = true;
    raiz.add(m);
    const centro = { x: r.x, y: m.position.y, z: r.z };
    const meias = { x: r.raio * 0.7, y: r.raio * 0.45, z: r.raio * 0.7 };
    colisores.push(fisica.adicionarCaixa(centro, meias));
    marcas.push({ c: centro, h: meias, giro: r.giro });
  }

  criarHorizonte({ pai: raiz, materiais, corChao: corDoChao, passo: PASSO_LONGE, uvEscala: UV_LONGE });

  const limites = [
    { c: { x: AREA.x[0] - 0.4, y: 4, z: (AREA.z[0] + AREA.z[1]) / 2 }, h: { x: 0.4, y: 8, z: (AREA.z[1] - AREA.z[0]) / 2 + 2 } },
    { c: { x: AREA.x[1] + 0.4, y: 4, z: (AREA.z[0] + AREA.z[1]) / 2 }, h: { x: 0.4, y: 8, z: (AREA.z[1] - AREA.z[0]) / 2 + 2 } },
    { c: { x: 0, y: 4, z: AREA.z[0] - 0.4 }, h: { x: (AREA.x[1] - AREA.x[0]) / 2 + 2, y: 8, z: 0.4 } },
    { c: { x: 0, y: 4, z: AREA.z[1] + 0.4 }, h: { x: (AREA.x[1] - AREA.x[0]) / 2 + 2, y: 8, z: 0.4 } },
  ];
  for (const l of limites) {
    colisores.push(fisica.adicionarCaixa(l.c, l.h));
    marcas.push({ ...l, giro: 0 });
  }

  return {
    marcas,
    liberar() {
      for (const c of colisores) fisica.removerColisor(c);
      for (const g of geos) g.dispose();
      raiz.traverse((o) => {
        if (o.isMesh && !geos.includes(o.geometry)) o.geometry.dispose();
      });
      raiz.removeFromParent();
    },
  };
}

export { foraDaArea };
