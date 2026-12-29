/**
 * Zebra low-poly equina (referência: corpo bloco, listras verticais densas,
 * cabeça de cavalo — não focinho de rato — pernas com articulação).
 */

import * as THREE from "three";

const BRANCO = new THREE.Color(0xf4f0e8);
const PRETO = new THREE.Color(0x10100e);
const CASCO = new THREE.Color(0x2a221c);
const FOCINHO = new THREE.Color(0x1c1814);
const CRINA = new THREE.Color(0x0b0a09);

/** Listras / unidade no eixo do loft (corpo = verticais densas como na ref). */
const DENS_CORPO = 8.5;
const DENS_PESCOCO = 10;
const DENS_CABECA = 11;
const LISTRAS_PERNA = 10;

/**
 * @param {number} along
 * @param {number} ang
 * @param {string} zona
 * @param {number} [eixo]
 */
function corListra(along, ang, zona, eixo = 0) {
  if (zona === "crina") return CRINA.clone();
  if (zona === "focinho") return FOCINHO.clone();

  let onda;
  if (zona === "perna") {
    // Anéis horizontais na perna (padrão zebra)
    onda = along * LISTRAS_PERNA + Math.sin(ang * 2) * 0.06;
  } else {
    const dens =
      zona === "cabeca"
        ? DENS_CABECA
        : zona === "pescoco"
          ? DENS_PESCOCO
          : DENS_CORPO;
    // Quase só eixo X → listras verticais nítidas (ondulação mínima)
    onda = eixo * dens + Math.sin(ang * 2) * 0.06;
  }
  const cell = ((onda % 1) + 1) % 1;
  return (cell < 0.5 ? PRETO : BRANCO).clone();
}

/**
 * @param {{ x?: number, y: number, r: number, zona?: string, ox?: number, oz?: number }[]} chaves
 * @param {number} porSegmento
 */
function densificarSecoes(chaves, porSegmento = 4) {
  if (chaves.length < 2) return chaves.slice();
  /** @type {typeof chaves} */
  const out = [];
  for (let i = 0; i < chaves.length - 1; i += 1) {
    const a = chaves[i];
    const b = chaves[i + 1];
    for (let s = 0; s < porSegmento; s += 1) {
      const t = s / porSegmento;
      out.push({
        x: (a.x ?? 0) + ((b.x ?? 0) - (a.x ?? 0)) * t,
        y: a.y + (b.y - a.y) * t,
        r: a.r + (b.r - a.r) * t,
        ox: (a.ox ?? 0) + ((b.ox ?? 0) - (a.ox ?? 0)) * t,
        oz: (a.oz ?? 0) + ((b.oz ?? 0) - (a.oz ?? 0)) * t,
        zona: t < 0.5 ? (a.zona ?? "corpo") : (b.zona ?? "corpo"),
      });
    }
  }
  out.push({ ...chaves[chaves.length - 1] });
  return out;
}

/**
 * Tubo ao longo de +X (anel YZ).
 * @param {{ x: number, y: number, r: number, zona?: string }[]} secoes
 * @param {number} lados
 * @param {(along: number, ang: number, zona: string, eixo?: number) => THREE.Color} [pintar]
 * @param {{ ovalY?: number, ovalZ?: number }} [forma]
 */
function malhaAoLongoX(secoes, lados, pintar = corListra, forma = {}) {
  const ovalY = forma.ovalY ?? 1;
  const ovalZ = forma.ovalZ ?? 1;
  const n = secoes.length;
  const pos = [];
  const col = [];
  const idx = [];

  for (let i = 0; i < n; i += 1) {
    const s = secoes[i];
    const along = n <= 1 ? 0 : i / (n - 1);
    const zona = s.zona ?? "corpo";
    for (let k = 0; k < lados; k += 1) {
      const ang = (k / lados) * Math.PI * 2 - Math.PI / 2;
      pos.push(
        s.x,
        s.y + Math.sin(ang) * s.r * ovalY,
        Math.cos(ang) * s.r * ovalZ,
      );
      const c = pintar(along, ang, zona, s.x);
      col.push(c.r, c.g, c.b);
    }
  }

  for (let i = 0; i < n - 1; i += 1) {
    for (let k = 0; k < lados; k += 1) {
      const a = i * lados + k;
      const b = i * lados + ((k + 1) % lados);
      const c = (i + 1) * lados + k;
      const d = (i + 1) * lados + ((k + 1) % lados);
      idx.push(a, c, b, b, c, d);
    }
  }

  const i0 = pos.length / 3;
  pos.push(secoes[0].x, secoes[0].y, 0);
  {
    const c = pintar(0, 0, secoes[0].zona ?? "corpo", secoes[0].x);
    col.push(c.r, c.g, c.b);
  }
  for (let k = 0; k < lados; k += 1) idx.push(i0, (k + 1) % lados, k);

  const i1 = pos.length / 3;
  const sN = secoes[n - 1];
  pos.push(sN.x, sN.y, 0);
  {
    const c = pintar(1, 0, sN.zona ?? "corpo", sN.x);
    col.push(c.r, c.g, c.b);
  }
  const base = (n - 1) * lados;
  for (let k = 0; k < lados; k += 1) {
    idx.push(i1, base + k, base + ((k + 1) % lados));
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Tubo vertical (−Y). Seções: { y, r, ox?, oz? }.
 * @param {{ y: number, r: number, ox?: number, oz?: number, zona?: string }[]} secoes
 * @param {number} lados
 */
function malhaAoLongoY(secoes, lados) {
  const n = secoes.length;
  const pos = [];
  const col = [];
  const idx = [];

  for (let i = 0; i < n; i += 1) {
    const s = secoes[i];
    const along = n <= 1 ? 0 : i / (n - 1);
    const ox = s.ox ?? 0;
    const oz = s.oz ?? 0;
    for (let k = 0; k < lados; k += 1) {
      const ang = (k / lados) * Math.PI * 2;
      pos.push(ox + Math.cos(ang) * s.r, s.y, oz + Math.sin(ang) * s.r);
      const c = corListra(along, ang, s.zona ?? "perna", s.y);
      col.push(c.r, c.g, c.b);
    }
  }

  for (let i = 0; i < n - 1; i += 1) {
    for (let k = 0; k < lados; k += 1) {
      const a = i * lados + k;
      const b = i * lados + ((k + 1) % lados);
      const c = (i + 1) * lados + k;
      const d = (i + 1) * lados + ((k + 1) % lados);
      idx.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Perna equina: coxa → joelho/jarrete → canela → casco.
 * @param {THREE.Object3D} pai
 * @param {THREE.Material} mat
 * @param {{
 *   x: number,
 *   z: number,
 *   yOmbro: number,
 *   frente: boolean,
 *   lado: 1 | -1,
 * }} cfg
 * @param {object[]} disposaveis
 */
function adicionarPerna(pai, mat, cfg, disposaveis) {
  const { x, z, yOmbro, frente, lado } = cfg;
  const raiz = new THREE.Group();
  raiz.position.set(x, yOmbro, z);
  pai.add(raiz);

  // Articulação no plano lateral: frente tem joelho pra frente; trás jarrete pra trás
  const joelhoX = frente ? 0.06 : -0.1;
  const canelaX = frente ? 0.02 : -0.04;

  const secoes = densificarSecoes(
    [
      { y: 0.04, r: frente ? 0.16 : 0.17, ox: 0, zona: "perna" },
      { y: -0.18, r: frente ? 0.145 : 0.155, ox: joelhoX * 0.35, zona: "perna" },
      // joelho / jarrete (engrossa)
      { y: -0.38, r: frente ? 0.12 : 0.13, ox: joelhoX, zona: "perna" },
      { y: -0.42, r: 0.1, ox: joelhoX * 0.85, zona: "perna" },
      // canela
      { y: -0.62, r: 0.075, ox: canelaX, zona: "perna" },
      { y: -0.82, r: 0.065, ox: canelaX * 0.5, zona: "perna" },
      { y: -0.95, r: 0.06, ox: 0, zona: "perna" },
    ],
    2,
  );

  const geo = malhaAoLongoY(secoes, 7);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  // Abertura leve das patas
  mesh.rotation.x = lado * 0.03;
  raiz.add(mesh);
  disposaveis.push(geo);

  const cascoGeo = new THREE.CylinderGeometry(0.055, 0.075, 0.09, 6);
  const cascoMat = new THREE.MeshStandardMaterial({
    color: CASCO,
    roughness: 0.92,
    flatShading: true,
  });
  const casco = new THREE.Mesh(cascoGeo, cascoMat);
  casco.position.set(canelaX * 0.3, -1.02, 0);
  casco.castShadow = true;
  raiz.add(casco);
  disposaveis.push(cascoGeo, cascoMat);
  return raiz;
}

/** Junta peças num pivô sem tirá-las do lugar. */
function criarPivo(pai, nome, x, y, z, pecas) {
  const pivo = new THREE.Group();
  pivo.name = nome;
  pivo.position.set(x, y, z);
  pai.add(pivo);
  for (const peca of pecas) {
    peca.position.x -= x;
    peca.position.y -= y;
    peca.position.z -= z;
    pivo.add(peca);
  }
  return pivo;
}

/**
 * `pivos`: articulações para animar. `pernas` em ordem: dianteira +Z, dianteira −Z, traseira +Z, traseira −Z.
 * @returns {{ grupo: THREE.Group, disposaveis: object[], pivos: { corpo: THREE.Group, pescoco: THREE.Group, cabeca: THREE.Group, cauda: THREE.Group, pernas: THREE.Group[] } }}
 */
export function criarZebraLowPoly() {
  const grupo = new THREE.Group();
  grupo.name = "zebra-lowpoly";
  /** @type {object[]} */
  const disposaveis = [];

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.78,
    metalness: 0.04,
    flatShading: true,
  });
  disposaveis.push(mat);

  /*
   * Proporções tipo cavalo/zebra (vista lateral):
   * - tronco curto e fundo (barril), não salsicha
   * - pescoço grosso e curto
   * - cabeça profunda com focinho ROMO (não pontudo)
   * - pernas longas ~ metade da altura
   */
  const troncoChaves = [
    { x: -0.95, y: 1.15, r: 0.08, zona: "corpo" },
    { x: -0.82, y: 1.22, r: 0.32, zona: "corpo" },
    { x: -0.55, y: 1.12, r: 0.46, zona: "corpo" },
    { x: -0.2, y: 1.05, r: 0.52, zona: "corpo" },
    { x: 0.15, y: 1.02, r: 0.54, zona: "corpo" },
    { x: 0.48, y: 1.06, r: 0.5, zona: "corpo" },
    { x: 0.72, y: 1.18, r: 0.4, zona: "corpo" },
    { x: 0.88, y: 1.32, r: 0.3, zona: "pescoco" },
  ];
  // Barril mais alto que largo (ovalY > ovalZ) = silhueta equina de lado
  const geoTronco = malhaAoLongoX(
    densificarSecoes(troncoChaves, 4),
    8,
    corListra,
    { ovalY: 1.15, ovalZ: 0.88 },
  );
  const tronco = new THREE.Mesh(geoTronco, mat);
  tronco.castShadow = true;
  tronco.receiveShadow = true;
  grupo.add(tronco);
  disposaveis.push(geoTronco);

  // Pescoço grosso, curto, arqueado pra cima
  const pescocoChaves = [
    { x: 0.78, y: 1.28, r: 0.26, zona: "pescoco" },
    { x: 0.95, y: 1.48, r: 0.22, zona: "pescoco" },
    { x: 1.1, y: 1.65, r: 0.2, zona: "pescoco" },
    { x: 1.22, y: 1.78, r: 0.19, zona: "pescoco" },
  ];
  const geoPescoco = malhaAoLongoX(
    densificarSecoes(pescocoChaves, 3),
    8,
    corListra,
    { ovalY: 1.05, ovalZ: 0.9 },
  );
  const pescoco = new THREE.Mesh(geoPescoco, mat);
  pescoco.castShadow = true;
  grupo.add(pescoco);
  disposaveis.push(geoPescoco);

  // Cabeça de cavalo: curta no X, ALTA no Y (mandíbula), focinho romo
  const cabecaChaves = [
    { x: 1.18, y: 1.82, r: 0.2, zona: "cabeca" },
    { x: 1.32, y: 1.78, r: 0.22, zona: "cabeca" },
    { x: 1.48, y: 1.7, r: 0.18, zona: "cabeca" },
    { x: 1.6, y: 1.62, r: 0.14, zona: "cabeca" },
    { x: 1.7, y: 1.56, r: 0.11, zona: "focinho" },
    { x: 1.78, y: 1.52, r: 0.09, zona: "focinho" },
  ];
  const geoCabeca = malhaAoLongoX(
    densificarSecoes(cabecaChaves, 3),
    8,
    corListra,
    { ovalY: 1.35, ovalZ: 0.75 },
  );
  const cabeca = new THREE.Mesh(geoCabeca, mat);
  cabeca.castShadow = true;
  grupo.add(cabeca);
  disposaveis.push(geoCabeca);

  // Crina
  const matCrina = new THREE.MeshStandardMaterial({
    color: CRINA,
    roughness: 0.95,
    flatShading: true,
  });
  disposaveis.push(matCrina);
  const crinaSec = densificarSecoes(
    [
      { x: 0.82, y: 1.55, r: 0.04, zona: "crina" },
      { x: 0.98, y: 1.72, r: 0.055, zona: "crina" },
      { x: 1.12, y: 1.88, r: 0.045, zona: "crina" },
      { x: 1.24, y: 1.98, r: 0.03, zona: "crina" },
    ],
    2,
  );
  const geoCrina = malhaAoLongoX(crinaSec, 5, () => CRINA.clone(), {
    ovalY: 1.2,
    ovalZ: 0.28,
  });
  const crina = new THREE.Mesh(geoCrina, matCrina);
  crina.castShadow = true;
  grupo.add(crina);
  disposaveis.push(geoCrina);

  // Orelhas (pra cima, não pra trás)
  const orelhaGeo = new THREE.ConeGeometry(0.07, 0.22, 5);
  disposaveis.push(orelhaGeo);
  const rosto = [cabeca];
  for (const lado of /** @type {(1|-1)[]} */ ([1, -1])) {
    const oMat = new THREE.MeshStandardMaterial({
      color: BRANCO,
      roughness: 0.82,
      flatShading: true,
    });
    disposaveis.push(oMat);
    const o = new THREE.Mesh(orelhaGeo, oMat);
    o.position.set(1.22, 2.05, lado * 0.1);
    o.rotation.set(lado * 0.2, 0, -0.25);
    o.castShadow = true;
    rosto.push(o);
  }

  // Olhos nas laterais da cabeça (não no focinho)
  const olhoGeo = new THREE.SphereGeometry(0.04, 6, 5);
  const olhoMat = new THREE.MeshStandardMaterial({
    color: 0x080808,
    roughness: 0.3,
    flatShading: true,
  });
  disposaveis.push(olhoGeo, olhoMat);
  for (const lado of [1, -1]) {
    const olho = new THREE.Mesh(olhoGeo, olhoMat);
    olho.position.set(1.36, 1.82, lado * 0.16);
    rosto.push(olho);
  }
  const corpo = criarPivo(grupo, "corpo", 0, 0, 0, [tronco]);
  const pivoPescoco = criarPivo(corpo, "pescoco", 0.8, 1.3, 0, [pescoco, crina]);
  const pivoCabeca = criarPivo(corpo, "cabeca", 1.22, 1.8, 0, rosto);
  pivoCabeca.position.set(0.42, 0.5, 0);
  pivoPescoco.add(pivoCabeca);

  // Pernas longas com articulação (ombros / quadris)
  const yOmbro = 1.05;
  const yQuadril = 1.12;
  const pernas = [
    adicionarPerna(corpo, mat, { x: 0.55, z: 0.22, yOmbro, frente: true, lado: 1 }, disposaveis),
    adicionarPerna(corpo, mat, { x: 0.55, z: -0.22, yOmbro, frente: true, lado: -1 }, disposaveis),
    adicionarPerna(corpo, mat, { x: -0.55, z: 0.2, yOmbro: yQuadril, frente: false, lado: 1 }, disposaveis),
    adicionarPerna(corpo, mat, { x: -0.55, z: -0.2, yOmbro: yQuadril, frente: false, lado: -1 }, disposaveis),
  ];
  pernas.forEach((p, i) => (p.name = `perna-${i}`));

  // Cauda curta com tufo
  const caudaSec = densificarSecoes(
    [
      { x: 0, y: 0, r: 0.045, zona: "crina" },
      { x: -0.15, y: -0.08, r: 0.035, zona: "crina" },
      { x: -0.28, y: -0.22, r: 0.03, zona: "crina" },
      { x: -0.32, y: -0.38, r: 0.09, zona: "crina" },
    ],
    2,
  );
  const geoCauda = malhaAoLongoX(caudaSec, 6, () => CRINA.clone());
  const cauda = new THREE.Mesh(geoCauda, matCrina);
  cauda.position.set(-0.88, 1.2, 0);
  cauda.rotation.z = 0.55;
  cauda.castShadow = true;
  disposaveis.push(geoCauda);
  const pivoCauda = criarPivo(corpo, "cauda", -0.88, 1.2, 0, [cauda]);

  // Apoio no chão: cascos em y≈ yOmbro-1.02 ≈ 0.03
  grupo.rotation.y = Math.PI * 0.22;
  return { grupo, disposaveis, pivos: { corpo, pescoco: pivoPescoco, cabeca: pivoCabeca, cauda: pivoCauda, pernas } };
}
