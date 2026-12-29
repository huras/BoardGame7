import * as THREE from "three";
import { NOS_MAPA_MUNDO } from "../dados/mapa-mundo.js";

/**
 * Decoração estilo Civilization 6 para o diorama do mapa mundial:
 * oceano, continente com biomas, relevo, floresta, montanhas, rio e névoa.
 */

function hash01(x, y, s = 0) {
  let n = (x * 374761393 + y * 668265263 + s * 982451653) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function fbm(x, y, seed) {
  let v = 0;
  let a = 0.5;
  let f = 1;
  for (let i = 0; i < 4; i++) {
    v += a * hash01(Math.floor(x * f), Math.floor(y * f), seed + i * 17);
    a *= 0.5;
    f *= 2.1;
  }
  return v;
}

/**
 * Máscara de continente (ilha alongada E–O).
 * @param {number} u 0..1
 * @param {number} v 0..1
 */
export function mascaraContinente(u, v) {
  const x = (u - 0.48) / 0.42;
  const y = (v - 0.52) / 0.34;
  const elipse = 1 - (x * x + y * y);
  const ruido = fbm(u * 18, v * 14, 0x51) * 0.35;
  return elipse + ruido - 0.12;
}

/**
 * Faixa de rio serpenteando pelo continente.
 * @param {number} u
 * @param {number} v
 */
export function forcaRio(u, v) {
  const eixo = 0.48 + Math.sin(u * Math.PI * 2.2) * 0.08 + (fbm(u * 6, 1, 0x22) - 0.5) * 0.06;
  const dist = Math.abs(v - eixo);
  return Math.max(0, 1 - dist / 0.045);
}

/**
 * @param {number} u
 * @param {number} v
 * @returns {"oceano" | "costa" | "planicie" | "floresta" | "colina" | "montanha" | "deserto" | "rio"}
 */
export function biomaEm(u, v) {
  const m = mascaraContinente(u, v);
  if (m < 0) return "oceano";
  if (m < 0.08) return "costa";
  if (forcaRio(u, v) > 0.35 && m > 0.1) return "rio";
  const h = fbm(u * 22, v * 20, 0x70ee);
  const seco = fbm(u * 9, v * 11, 0xc1a1);
  if (h > 0.78) return "montanha";
  if (h > 0.62) return "colina";
  if (seco > 0.72 && u > 0.55) return "deserto";
  if (h > 0.42 || fbm(u * 30, v * 28, 0xf0) > 0.55) return "floresta";
  return "planicie";
}

const COR_BIOMA = {
  oceano: new THREE.Color(0x1a3a58),
  costa: new THREE.Color(0xc2b280),
  planicie: new THREE.Color(0x5a8a3e),
  floresta: new THREE.Color(0x2f5a28),
  colina: new THREE.Color(0x6a7a3a),
  montanha: new THREE.Color(0x6e6a66),
  deserto: new THREE.Color(0xc9a86a),
  rio: new THREE.Color(0x2a6a88),
};

/**
 * @param {number} u
 * @param {number} v
 * @param {{ u: number, v: number }[]} limpar
 * @param {number} raio
 */
function pertoDeNo(u, v, limpar, raio) {
  for (const p of limpar) {
    const du = u - p.u;
    const dv = v - p.v;
    if (du * du + dv * dv < raio * raio) return true;
  }
  return false;
}

/**
 * Altura do terreno em UV (mesma fórmula da malha).
 * @param {number} u
 * @param {number} v
 */
export function alturaTerrenoUv(u, v) {
  const m = mascaraContinente(u, v);
  if (m < 0) return 0.02;
  const bioma = biomaEm(u, v);
  if (bioma === "rio") return 0.04;
  let h = 0.06 + Math.max(0, m) * 0.35;
  if (bioma === "colina") h += 0.18;
  if (bioma === "montanha") h += 0.45 + fbm(u * 40, v * 40, 3) * 0.2;
  if (bioma === "floresta") h += 0.05;
  if (bioma === "costa") h = 0.05;
  return h;
}

/**
 * Monta o terreno decorativo (grupo Three.js).
 * @param {{ largura?: number, profundidade?: number, resolucao?: number }} [op]
 */
export function montarDecoracaoMapaCiv(op = {}) {
  const largura = op.largura ?? 14;
  const profundidade = op.profundidade ?? 9;
  const resolucao = op.resolucao ?? 80;
  const grupo = new THREE.Group();
  grupo.name = "decoracao-mapa-civ";

  const limparNos = NOS_MAPA_MUNDO.map((n) => n.pos);

  // —— Céu / backdrop ——
  const ceuGeo = new THREE.SphereGeometry(28, 24, 16);
  const ceuMat = new THREE.MeshBasicMaterial({
    color: 0x6aa8d8,
    side: THREE.BackSide,
    fog: false,
  });
  // Gradiente simples via vertex colors
  const ceuCores = new Float32Array(ceuGeo.attributes.position.count * 3);
  const cTopo = new THREE.Color(0x7eb8e8);
  const cHoriz = new THREE.Color(0xc8d8e8);
  for (let i = 0; i < ceuGeo.attributes.position.count; i++) {
    const y = ceuGeo.attributes.position.getY(i);
    const t = THREE.MathUtils.clamp((y + 8) / 20, 0, 1);
    const c = cHoriz.clone().lerp(cTopo, t);
    ceuCores[i * 3] = c.r;
    ceuCores[i * 3 + 1] = c.g;
    ceuCores[i * 3 + 2] = c.b;
  }
  ceuGeo.setAttribute("color", new THREE.BufferAttribute(ceuCores, 3));
  ceuMat.vertexColors = true;
  const ceu = new THREE.Mesh(ceuGeo, ceuMat);
  grupo.add(ceu);

  // —— Oceano ——
  const aguaGeo = new THREE.PlaneGeometry(largura * 1.7, profundidade * 1.7, 1, 1);
  const aguaMat = new THREE.MeshStandardMaterial({
    color: 0x164866,
    roughness: 0.18,
    metalness: 0.4,
    emissive: 0x051820,
    emissiveIntensity: 0.3,
  });
  const agua = new THREE.Mesh(aguaGeo, aguaMat);
  agua.rotation.x = -Math.PI / 2;
  agua.position.y = -0.05;
  grupo.add(agua);

  // Ondinhas decorativas no oceano
  const ondaGeo = new THREE.RingGeometry(0.35, 0.42, 20);
  const ondaMat = new THREE.MeshBasicMaterial({
    color: 0x3a7a98,
    transparent: true,
    opacity: 0.35,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  for (let i = 0; i < 18; i++) {
    const ou = hash01(i, 3, 0xb0);
    const ov = hash01(i, 7, 0xb1);
    if (mascaraContinente(ou, ov) > -0.05) continue;
    const onda = new THREE.Mesh(ondaGeo, ondaMat);
    onda.rotation.x = -Math.PI / 2;
    onda.position.set((ou - 0.5) * largura * 1.4, -0.02, (ov - 0.5) * profundidade * 1.4);
    onda.scale.setScalar(0.6 + hash01(i, 1, 2) * 1.4);
    grupo.add(onda);
  }

  // —— Continente ——
  const terraGeo = new THREE.PlaneGeometry(
    largura,
    profundidade,
    resolucao,
    resolucao,
  );
  terraGeo.rotateX(-Math.PI / 2);
  const pos = terraGeo.attributes.position;
  const cores = new Float32Array(pos.count * 3);
  const corTmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const u = x / largura + 0.5;
    const v = z / profundidade + 0.5;
    const m = mascaraContinente(u, v);
    let bioma = biomaEm(u, v);
    // Clareira nos nós do mapa
    if (pertoDeNo(u, v, limparNos, 0.055) && bioma !== "oceano" && bioma !== "rio") {
      bioma = "planicie";
    }
    let h = 0;
    if (m > 0) {
      if (bioma === "rio") {
        h = 0.02;
      } else {
        h = 0.04 + Math.max(0, m) * 0.35;
        if (bioma === "colina") h += 0.22;
        if (bioma === "montanha") h += 0.55 + fbm(u * 40, v * 40, 3) * 0.35;
        if (bioma === "floresta") h += 0.06;
        if (bioma === "costa") h = 0.03;
        if (pertoDeNo(u, v, limparNos, 0.05)) h = Math.min(h, 0.12);
      }
    } else {
      h = -0.08;
    }
    pos.setY(i, h);
    corTmp.copy(COR_BIOMA[bioma] || COR_BIOMA.planicie);
    const n = hash01(Math.floor(u * 80), Math.floor(v * 80), 9);
    corTmp.offsetHSL(0, 0, (n - 0.5) * 0.08);
    cores[i * 3] = corTmp.r;
    cores[i * 3 + 1] = corTmp.g;
    cores[i * 3 + 2] = corTmp.b;
  }
  terraGeo.setAttribute("color", new THREE.BufferAttribute(cores, 3));
  terraGeo.computeVertexNormals();

  const terraMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.04,
    flatShading: true,
  });
  const terra = new THREE.Mesh(terraGeo, terraMat);
  terra.receiveShadow = true;
  terra.castShadow = true;
  grupo.add(terra);

  // —— Props ——
  const matArvore = new THREE.MeshStandardMaterial({
    color: 0x1f4a22,
    roughness: 0.8,
    flatShading: true,
  });
  const matArvoreClara = new THREE.MeshStandardMaterial({
    color: 0x3a6a30,
    roughness: 0.75,
    flatShading: true,
  });
  const matTronco = new THREE.MeshStandardMaterial({
    color: 0x3a2a18,
    roughness: 0.95,
    flatShading: true,
  });
  const matPedra = new THREE.MeshStandardMaterial({
    color: 0x7a7672,
    roughness: 0.9,
    flatShading: true,
  });
  const matNeve = new THREE.MeshStandardMaterial({
    color: 0xe8eef4,
    roughness: 0.7,
    flatShading: true,
  });
  const matRocha = new THREE.MeshStandardMaterial({
    color: 0x5a5548,
    roughness: 0.95,
    flatShading: true,
  });
  const geoCopa = new THREE.ConeGeometry(0.12, 0.34, 5);
  const geoTronco = new THREE.CylinderGeometry(0.03, 0.04, 0.12, 5);
  const geoPico = new THREE.ConeGeometry(0.28, 0.7, 4);
  const geoRocha = new THREE.DodecahedronGeometry(0.08, 0);
  const geoDuna = new THREE.SphereGeometry(0.18, 6, 4, 0, Math.PI * 2, 0, Math.PI / 2);
  const matDuna = new THREE.MeshStandardMaterial({
    color: 0xd4b878,
    roughness: 0.95,
    flatShading: true,
  });

  const passo = 0.48;
  for (let z = -profundidade * 0.45; z <= profundidade * 0.45; z += passo) {
    for (let x = -largura * 0.45; x <= largura * 0.45; x += passo) {
      const u = x / largura + 0.5;
      const v = z / profundidade + 0.5;
      if (pertoDeNo(u, v, limparNos, 0.07)) continue;
      const bioma = biomaEm(u, v);
      const n = hash01(Math.floor(u * 100), Math.floor(v * 100), 0xa1);
      const hBase = alturaTerrenoUv(u, v);

      if (bioma === "floresta" && n > 0.28) {
        const g = new THREE.Group();
        const tronco = new THREE.Mesh(geoTronco, matTronco);
        tronco.position.y = 0.06;
        const copa = new THREE.Mesh(
          geoCopa,
          n > 0.65 ? matArvoreClara : matArvore,
        );
        copa.position.y = 0.28;
        g.add(tronco, copa);
        g.position.set(
          x + (n - 0.5) * 0.22,
          hBase,
          z + (hash01(x, z, 2) - 0.5) * 0.22,
        );
        g.scale.setScalar(0.7 + n * 0.65);
        g.rotation.y = n * Math.PI * 2;
        grupo.add(g);
      } else if (bioma === "montanha" && n > 0.5) {
        const pico = new THREE.Mesh(geoPico, n > 0.75 ? matNeve : matPedra);
        pico.position.set(x, hBase + 0.15, z);
        pico.scale.setScalar(0.65 + n * 0.7);
        pico.rotation.y = n * 4;
        pico.castShadow = true;
        grupo.add(pico);
      } else if ((bioma === "planicie" || bioma === "colina") && n > 0.82) {
        const rocha = new THREE.Mesh(geoRocha, matRocha);
        rocha.position.set(
          x + (n - 0.5) * 0.15,
          hBase + 0.04,
          z + (hash01(z, x, 4) - 0.5) * 0.15,
        );
        rocha.scale.setScalar(0.6 + n * 0.9);
        rocha.rotation.set(n, n * 2, n * 0.5);
        grupo.add(rocha);
      } else if (bioma === "deserto" && n > 0.7) {
        const duna = new THREE.Mesh(geoDuna, matDuna);
        duna.position.set(x, hBase - 0.02, z);
        duna.scale.set(1.2 + n, 0.45, 0.9 + n * 0.4);
        grupo.add(duna);
      }
    }
  }

  // —— Névoa atmosférica ——
  const nevoaGeo = new THREE.RingGeometry(7.4, 12.2, 48);
  const nevoaMat = new THREE.MeshBasicMaterial({
    color: 0x1a2838,
    transparent: true,
    opacity: 0.5,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const nevoa = new THREE.Mesh(nevoaGeo, nevoaMat);
  nevoa.rotation.x = -Math.PI / 2;
  nevoa.position.y = 0.05;
  grupo.add(nevoa);

  return {
    grupo,
    alturaEm: alturaTerrenoUv,
    dispose() {
      grupo.traverse((o) => {
        if (o.geometry) o.geometry.dispose?.();
        if (o.material) {
          if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose?.());
          else o.material.dispose?.();
        }
      });
    },
  };
}

/**
 * Faixa de estrada entre dois pontos (estilo Civ).
 * @param {THREE.Vector3} a
 * @param {THREE.Vector3} b
 */
export function criarMalhaEstrada(a, b) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = Math.max(0.25, dir.length());
  const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
  const geo = new THREE.BoxGeometry(0.18, 0.035, len * 0.92);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xd2b48c,
    roughness: 0.82,
    metalness: 0.04,
    emissive: 0x2a2010,
    emissiveIntensity: 0.15,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(mid);
  mesh.position.y += 0.04;
  const quat = new THREE.Quaternion();
  quat.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.clone().normalize());
  mesh.quaternion.copy(quat);
  mesh.receiveShadow = true;
  return mesh;
}
