import * as THREE from "three";
import { TAMANHO_TILE } from "../coordenadas.js";
import { TEXTURAS_SOLO, materialTexturizado } from "../materiais.js";

/**
 * Catálogo de partes nomeadas (lab + hover).
 * @type {ReadonlyArray<{ id: string, rotulo: string, dica: string }>}
 */
export const PARTES_CABANA = Object.freeze([
  {
    id: "palafitas",
    rotulo: "Palafitas",
    dica: "Estacas que elevam o piso.",
  },
  {
    id: "piso",
    rotulo: "Piso / plataforma",
    dica: "Tábua principal sob o corpo.",
  },
  {
    id: "varanda",
    rotulo: "Varanda",
    dica: "Degrau/plataforma frontal.",
  },
  {
    id: "corpo",
    rotulo: "Corpo",
    dica: "Caixa da cabana.",
  },
  {
    id: "vao",
    rotulo: "Vão / porta",
    dica: "Abertura escura na frente.",
  },
  {
    id: "teto",
    rotulo: "Teto (palha)",
    dica: "Cone principal de palha.",
  },
  {
    id: "tetoTopo",
    rotulo: "Teto topo",
    dica: "Cone menor no cume.",
  },
  {
    id: "degraus",
    rotulo: "Degraus",
    dica: "Escada centralizada na entrada.",
  },
  {
    id: "longarinaEsq",
    rotulo: "Longarina esquerda",
    dica: "Viga lateral que segura os degraus (esq).",
  },
  {
    id: "longarinaDir",
    rotulo: "Longarina direita",
    dica: "Viga lateral que segura os degraus (dir).",
  },
]);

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
 * Agrupa tiles de forte em pegadas 2×2 (âncora = canto NW / min x,y).
 * @param {{ x: number, y: number, hChao: number }[]} tiles
 * @returns {{ x: number, y: number, hChao: number, largura: number, profundidade: number }[]}
 */
function agruparPegadas(tiles) {
  /** @type {Map<string, { x: number, y: number, hChao: number }>} */
  const porChave = new Map();
  for (const t of tiles) porChave.set(`${t.x},${t.y}`, t);

  /** @type {Set<string>} */
  const usados = new Set();
  /** @type {{ x: number, y: number, hChao: number, largura: number, profundidade: number }[]} */
  const pegadas = [];

  const ordenados = [...tiles].sort((a, b) => a.y - b.y || a.x - b.x);
  for (const t of ordenados) {
    const k = `${t.x},${t.y}`;
    if (usados.has(k)) continue;
    const a = porChave.get(`${t.x + 1},${t.y}`);
    const b = porChave.get(`${t.x},${t.y + 1}`);
    const c = porChave.get(`${t.x + 1},${t.y + 1}`);
    if (a && b && c) {
      usados.add(k);
      usados.add(`${t.x + 1},${t.y}`);
      usados.add(`${t.x},${t.y + 1}`);
      usados.add(`${t.x + 1},${t.y + 1}`);
      pegadas.push({
        x: t.x,
        y: t.y,
        hChao: t.hChao,
        largura: 2,
        profundidade: 2,
      });
    } else {
      usados.add(k);
      pegadas.push({
        x: t.x,
        y: t.y,
        hChao: t.hChao,
        largura: 1,
        profundidade: 1,
      });
    }
  }
  return pegadas;
}

/**
 * @param {THREE.Object3D} obj
 * @param {string} parteId
 */
function marcarParte(obj, parteId) {
  obj.name = parteId;
  obj.userData.parte = parteId;
  obj.traverse((f) => {
    if (f.isMesh) {
      f.userData.parte = parteId;
      if (!f.name) f.name = parteId;
    }
  });
}

/**
 * Monta uma cabana isolada (local 0,0) com partes nomeadas.
 * @param {{
 *   grande?: boolean,
 *   seed?: number,
 *   tileX?: number,
 *   tileY?: number,
 *   hChao?: number,
 *   disposaveis?: THREE.Object3D[],
 * }} [opcoes]
 * @returns {THREE.Group}
 */
export function criarCabanaComPartes(opcoes = {}) {
  const grande = Boolean(opcoes.grande);
  const seed = opcoes.seed ?? 0xbabe;
  const tileX = opcoes.tileX ?? 0;
  const tileY = opcoes.tileY ?? 0;
  const hChao = opcoes.hChao ?? 0;
  const disposaveis = opcoes.disposaveis || [];

  const madeira = materialTexturizado({
    mapa: TEXTURAS_SOLO.madeiraBruta,
    cor: 0xc4a078,
    roughness: 0.9,
    repeat: 1.8,
  });
  const madeiraClara = materialTexturizado({
    mapa: TEXTURAS_SOLO.tabuas,
    cor: 0xd8c0a0,
    roughness: 0.88,
    repeat: 1.5,
  });
  const palha = materialTexturizado({
    mapa: TEXTURAS_SOLO.palha,
    cor: 0xe8d090,
    roughness: 0.95,
    repeat: 2.2,
  });
  const palhaEscura = materialTexturizado({
    mapa: TEXTURAS_SOLO.palha,
    cor: 0xa88850,
    roughness: 0.96,
    repeat: 2.6,
  });

  const g = new THREE.Group();
  g.name = grande ? "cabana-forte-2x2" : "cabana-1x1";
  g.position.y = hChao;
  g.scale.setScalar(
    grande ? 1.55 : 0.88 + hash01(tileX, tileY, seed ^ 0xb2) * 0.22,
  );

  const hPalafita = grande
    ? 0.28
    : 0.22 + hash01(tileX, tileY, seed ^ 0xb3) * 0.1;

  const grpPalafitas = new THREE.Group();
  const estacaGeo = new THREE.CylinderGeometry(0.035, 0.042, hPalafita, 5);
  for (const [ox, oz] of [
    [-0.28, -0.28],
    [0.28, -0.28],
    [-0.28, 0.28],
    [0.28, 0.28],
  ]) {
    const p = new THREE.Mesh(estacaGeo, madeira);
    p.position.set(ox, hPalafita * 0.5, oz);
    p.castShadow = true;
    grpPalafitas.add(p);
    disposaveis.push(p);
  }
  marcarParte(grpPalafitas, "palafitas");
  g.add(grpPalafitas);

  const piso = new THREE.Mesh(
    new THREE.BoxGeometry(0.72, 0.05, 0.68),
    madeiraClara,
  );
  piso.position.set(0, hPalafita + 0.025, 0);
  piso.castShadow = true;
  piso.receiveShadow = true;
  marcarParte(piso, "piso");
  g.add(piso);
  disposaveis.push(piso);

  const varandaProf = 0.18;
  const varandaZ = 0.4;
  const frenteVarandaZ = varandaZ + varandaProf * 0.5;
  const varanda = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.04, varandaProf),
    madeira,
  );
  varanda.position.set(0, hPalafita + 0.02, varandaZ);
  varanda.castShadow = true;
  marcarParte(varanda, "varanda");
  g.add(varanda);
  disposaveis.push(varanda);

  const corpoH = grande ? 0.4 : 0.32;
  const corpoProf = grande ? 0.56 : 0.52;
  const corpoZ = -0.02;
  const corpo = new THREE.Mesh(
    new THREE.BoxGeometry(grande ? 0.62 : 0.58, corpoH, corpoProf),
    madeiraClara,
  );
  corpo.position.set(0, hPalafita + 0.05 + corpoH * 0.5, corpoZ);
  corpo.castShadow = true;
  corpo.receiveShadow = true;
  marcarParte(corpo, "corpo");
  g.add(corpo);
  disposaveis.push(corpo);

  // Placa do vão ligeiramente à frente da face do corpo — evita z-fight
  const frenteCorpoZ = corpoZ + corpoProf * 0.5;
  const vao = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.2, 0.02),
    new THREE.MeshStandardMaterial({
      color: 0x1a120c,
      roughness: 1,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  vao.position.set(0, hPalafita + 0.05 + 0.12, frenteCorpoZ + 0.012);
  marcarParte(vao, "vao");
  g.add(vao);
  disposaveis.push(vao);

  const teto = new THREE.Mesh(
    new THREE.ConeGeometry(grande ? 0.58 : 0.52, grande ? 0.44 : 0.38, 5),
    palha,
  );
  teto.position.set(0, hPalafita + 0.05 + corpoH + 0.16, -0.02);
  teto.castShadow = true;
  marcarParte(teto, "teto");
  g.add(teto);
  disposaveis.push(teto);

  const tetoTopo = new THREE.Mesh(
    new THREE.ConeGeometry(grande ? 0.44 : 0.4, 0.22, 5),
    palhaEscura,
  );
  tetoTopo.position.set(0, hPalafita + 0.05 + corpoH + 0.28, -0.02);
  tetoTopo.castShadow = true;
  marcarParte(tetoTopo, "tetoTopo");
  g.add(tetoTopo);
  disposaveis.push(tetoTopo);

  // Escada começa depois da frente da varanda (topo encosta no piso)
  const grpDegraus = new THREE.Group();
  const escadaProf = 0.36;
  const escadaTopoZ = frenteVarandaZ + 0.02;
  const escadaBaseZ = escadaTopoZ + escadaProf;
  const nDeg = 4;
  const degW = grande ? 0.36 : 0.28;
  const degD = escadaProf / nDeg;
  const degH = 0.028;
  for (let d = 0; d < nDeg; d++) {
    const t = (d + 0.5) / nDeg;
    const deg = new THREE.Mesh(
      new THREE.BoxGeometry(degW, degH, degD * 0.92),
      madeira,
    );
    deg.position.set(
      0,
      hPalafita * t + degH * 0.5,
      escadaBaseZ + (escadaTopoZ - escadaBaseZ) * t,
    );
    deg.castShadow = true;
    grpDegraus.add(deg);
    disposaveis.push(deg);
  }
  marcarParte(grpDegraus, "degraus");
  g.add(grpDegraus);

  const longH = hPalafita + 0.04;
  const longL = Math.hypot(escadaProf, hPalafita) + 0.04;
  const angLong = Math.atan2(hPalafita, escadaProf);
  const longZ = (escadaBaseZ + escadaTopoZ) * 0.5;
  for (const [lado, idParte] of [
    [-1, "longarinaEsq"],
    [1, "longarinaDir"],
  ]) {
    const longarina = new THREE.Mesh(
      new THREE.BoxGeometry(0.035, 0.05, longL),
      madeira,
    );
    longarina.position.set(lado * (degW * 0.5 + 0.02), longH * 0.5, longZ);
    longarina.rotation.x = angLong;
    longarina.castShadow = true;
    marcarParte(longarina, idParte);
    g.add(longarina);
    disposaveis.push(longarina);
  }

  return g;
}

/**
 * Cabana sobre palafitas + telhado de palha.
 * Pegada 2×2 = Cabana (Forte); 1×1 = legado.
 *
 * @param {THREE.Group} grupo
 * @param {{ x: number, y: number, hChao: number }[]} tiles
 * @param {number} seed
 * @param {THREE.Object3D[]} disposaveis
 */
export function montarCabanas(grupo, tiles, seed, disposaveis) {
  if (!tiles.length) return;

  const raiz = new THREE.Group();
  raiz.name = "cabanas";

  for (const peg of agruparPegadas(tiles)) {
    const { x, y, hChao, largura, profundidade } = peg;
    const grande = largura >= 2 && profundidade >= 2;
    const cabana = criarCabanaComPartes({
      grande,
      seed,
      tileX: x,
      tileY: y,
      hChao: 0,
      disposaveis,
    });
    cabana.position.set(
      (x + largura * 0.5) * TAMANHO_TILE,
      hChao,
      (y + profundidade * 0.5) * TAMANHO_TILE,
    );
    if (!grande) {
      cabana.rotation.y = hash01(x, y, seed ^ 0xb1) * Math.PI * 2;
    }
    raiz.add(cabana);
  }

  grupo.add(raiz);
}
