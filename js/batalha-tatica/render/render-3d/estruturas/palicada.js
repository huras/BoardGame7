import * as THREE from "three";
import { TAMANHO_TILE } from "../coordenadas.js";
import { TEXTURAS_SOLO, materialTexturizado } from "../materiais.js";

/**
 * @param {number} x
 * @param {number} y
 * @param {number} s
 */
function hash01(x, y, s = 0) {
  let n = (x * 374761393 + y * 668265263 + s * 982451653) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/**
 * Eixos de muro neste tile (cantos/T = os dois, para não deixar fresta).
 * @param {(x: number, y: number) => string} resolver
 * @param {number} x
 * @param {number} y
 * @returns {("ns"|"ew")[]}
 */
function eixosMuro(resolver, x, y) {
  const n = resolver(x, y - 1) === "muro";
  const s = resolver(x, y + 1) === "muro";
  const e = resolver(x + 1, y) === "muro";
  const w = resolver(x - 1, y) === "muro";
  /** @type {("ns"|"ew")[]} */
  const eixos = [];
  if (n || s) eixos.push("ns");
  if (e || w) eixos.push("ew");
  if (!eixos.length) {
    // Isolado: escolhe o eixo com mais vizinhos “quase muro”, senão NS.
    eixos.push(e || w ? "ew" : "ns");
  }
  return eixos;
}

/**
 * Portão: tile aberto entre muros na mesma coluna/linha.
 * @param {(x: number, y: number) => string} resolver
 * @param {number} x
 * @param {number} y
 * @param {"ns"|"ew"} orient
 */
function ehBordaPortao(resolver, x, y, orient) {
  if (orient === "ns") {
    const a = resolver(x, y - 1);
    const b = resolver(x, y + 1);
    return (a !== "muro" && a !== "agua") || (b !== "muro" && b !== "agua");
  }
  const a = resolver(x - 1, y);
  const b = resolver(x + 1, y);
  return (a !== "muro" && a !== "agua") || (b !== "muro" && b !== "agua");
}

/**
 * Paliçada de estacas pontudas + travessas (estilo aldeia tribal).
 * @param {THREE.Group} grupo
 * @param {{ x: number, y: number }[]} tiles
 * @param {(x: number, y: number) => string} resolver
 * @param {number} seed
 * @param {THREE.Object3D[]} disposaveis
 */
export function montarPalicada(grupo, tiles, resolver, seed, disposaveis) {
  if (!tiles.length) return;

  /** @type {{ px: number, py: number, pz: number, sx: number, sy: number, sz: number, yaw: number }[]} */
  const estacas = [];
  /** @type {{ px: number, py: number, pz: number, sx: number, sy: number, sz: number, yaw: number }[]} */
  const pontas = [];
  /** @type {{ px: number, py: number, pz: number, sx: number, sy: number, sz: number, yaw: number }[]} */
  const travessas = [];

  const ESTACAS_POR_EIXO = 6;
  // Leve overlap entre tiles vizinhos fecha frestas nos cantos/junções.
  const COMPRIMENTO = TAMANHO_TILE * 1.04;

  for (const tile of tiles) {
    const { x, y } = tile;
    const eixos = eixosMuro(resolver, x, y);
    const cx = (x + 0.5) * TAMANHO_TILE;
    const cz = (y + 0.5) * TAMANHO_TILE;
    const canto = eixos.length > 1;

    for (const orient of eixos) {
      const yaw = orient === "ns" ? 0 : Math.PI / 2;
      const portao = !canto && ehBordaPortao(resolver, x, y, orient);
      // Em canto/T, divide a densidade entre os dois braços.
      const qtd = canto ? Math.max(4, Math.ceil(ESTACAS_POR_EIXO * 0.75)) : ESTACAS_POR_EIXO;

      for (let i = 0; i < qtd; i++) {
        const t = (i + 0.5) / qtd - 0.5;
        const jitter = (hash01(x, y, seed ^ (i * 41 + 3 + orient.charCodeAt(0))) - 0.5) * 0.03;
        const along = t * COMPRIMENTO + jitter;
        const lateral =
          (hash01(x, y, seed ^ (i * 17 + orient.charCodeAt(1))) - 0.5) * 0.05;
        const px = orient === "ns" ? cx + lateral : cx + along;
        const pz = orient === "ns" ? cz + along : cz + lateral;
        const hCorpo =
          (portao ? 0.72 : 0.85) +
          hash01(x, y, seed ^ (i * 53 + orient.length * 9)) * 0.28;
        const r =
          0.038 + hash01(x, y, seed ^ (i * 71 + (orient === "ns" ? 1 : 2))) * 0.022;
        const lean =
          (hash01(x, y, seed ^ (i * 89 + (orient === "ew" ? 5 : 0))) - 0.5) * 0.08;

        estacas.push({
          px,
          py: hCorpo * 0.5,
          pz,
          sx: r / 0.05,
          sy: hCorpo / 0.8,
          sz: r / 0.05,
          yaw: yaw + lean,
        });
        pontas.push({
          px,
          py: hCorpo + 0.09,
          pz,
          sx: (r * 1.05) / 0.05,
          sy: 0.16 / 0.14,
          sz: (r * 1.05) / 0.05,
          yaw: yaw + lean,
        });
      }

      // Travessas no eixo (duas alturas)
      for (let r = 0; r < 2; r++) {
        const hy =
          0.28 +
          r * 0.32 +
          hash01(x, y, seed ^ (r * 11 + orient.charCodeAt(0))) * 0.04;
        travessas.push({
          px: cx,
          py: hy,
          pz: cz,
          sx: orient === "ew" ? 1.02 : 0.045,
          sy: 0.035,
          sz: orient === "ns" ? 1.02 : 0.045,
          yaw: 0,
        });
      }
    }
  }

  const madeira = materialTexturizado({
    mapa: TEXTURAS_SOLO.madeiraBruta,
    cor: 0xc49a70,
    roughness: 0.92,
    metalness: 0.02,
    repeat: 1.4,
  });
  const madeiraEscura = materialTexturizado({
    mapa: TEXTURAS_SOLO.madeiraBruta,
    cor: 0x8a6238,
    roughness: 0.94,
    metalness: 0.02,
    repeat: 1.1,
  });
  const pontaMat = materialTexturizado({
    mapa: TEXTURAS_SOLO.madeiraBruta,
    cor: 0xd4b080,
    roughness: 0.88,
    repeat: 1.6,
  });

  const corpoGeo = new THREE.CylinderGeometry(0.05, 0.055, 0.8, 6);
  const pontaGeo = new THREE.ConeGeometry(0.05, 0.14, 6);
  const traveGeo = new THREE.BoxGeometry(1, 1, 1);

  const corpo = new THREE.InstancedMesh(corpoGeo, madeira, estacas.length);
  const pontasMesh = new THREE.InstancedMesh(pontaGeo, pontaMat, pontas.length);
  const traves = new THREE.InstancedMesh(
    traveGeo,
    madeiraEscura,
    travessas.length,
  );
  corpo.castShadow = true;
  pontasMesh.castShadow = true;
  traves.castShadow = true;
  corpo.receiveShadow = true;
  traves.receiveShadow = true;
  corpo.name = "palicada-estacas";
  pontasMesh.name = "palicada-pontas";
  traves.name = "palicada-travessas";

  const dummy = new THREE.Object3D();
  for (let i = 0; i < estacas.length; i++) {
    const e = estacas[i];
    dummy.position.set(e.px, e.py, e.pz);
    dummy.scale.set(e.sx, e.sy, e.sz);
    dummy.rotation.set(0, e.yaw, 0);
    dummy.updateMatrix();
    corpo.setMatrixAt(i, dummy.matrix);
  }
  for (let i = 0; i < pontas.length; i++) {
    const e = pontas[i];
    dummy.position.set(e.px, e.py, e.pz);
    dummy.scale.set(e.sx, e.sy, e.sz);
    dummy.rotation.set(0, e.yaw, 0);
    dummy.updateMatrix();
    pontasMesh.setMatrixAt(i, dummy.matrix);
  }
  for (let i = 0; i < travessas.length; i++) {
    const e = travessas[i];
    dummy.position.set(e.px, e.py, e.pz);
    dummy.scale.set(e.sx, e.sy, e.sz);
    dummy.rotation.set(0, e.yaw, 0);
    dummy.updateMatrix();
    traves.setMatrixAt(i, dummy.matrix);
  }
  corpo.instanceMatrix.needsUpdate = true;
  pontasMesh.instanceMatrix.needsUpdate = true;
  traves.instanceMatrix.needsUpdate = true;

  const raiz = new THREE.Group();
  raiz.name = "palicada";
  raiz.add(corpo, pontasMesh, traves);
  grupo.add(raiz);
  disposaveis.push(corpo, pontasMesh, traves);
}
