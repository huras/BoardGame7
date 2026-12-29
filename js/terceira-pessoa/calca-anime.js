import * as THREE from "three";
import { secaoEm } from "../manequim-lowpoly/armadura-comum.js";
import { cinturaDaCalca, criarGeometriasCalca, pelveDaCalca, secoesDaPernaCalca } from "../manequim-lowpoly/calca-princesa.js";
import { suavizarGeometria } from "../manequim-lowpoly/geometria.js";
import { SECOES_CORPO } from "../manequim-lowpoly/malha-manequim.js";
import { geometriaPano } from "../manequim-lowpoly/malha-princesa.js";

const { lerp, smoothstep } = THREE.MathUtils;

/** Alturas de referência da princesa e do corpo anime: [princesa, anime]. */
const ALTURAS = [
  [1.2, 1.27],
  [1.0, 1.06],
  [0.87, 0.95],
  [0.8, 0.89],
  [0.477, 0.518],
  [0.088, 0.084],
  [0, 0],
];

/** Folga que a calça da princesa tem sobre a perna dela. */
const FOLGA_PRINCESA = 0.012;
const FOLGA_CANELA = 0.016;
const FOLGA_EXTRA = 0.004;
const OSSOS_CALCA = new Set(["Hips", "Spine", "LeftUpLeg", "RightUpLeg", "LeftLeg", "RightLeg"]);

function mapear(tabela, y) {
  for (let i = 1; i < tabela.length; i += 1) {
    const [a1, b1] = tabela[i];
    if (y < a1 && i < tabela.length - 1) continue;
    const [a0, b0] = tabela[i - 1];
    return lerp(b0, b1, (y - a0) / (a1 - a0));
  }
  return y;
}
function criarMapaAlturas(alturas) {
  const inversas = alturas.map(([a, b]) => [b, a]);
  return { paraAnime: (y) => mapear(alturas, y), paraPrincesa: (y) => mapear(inversas, y) };
}

/** Corta a malha do corpo em alturas e mede a pelve e a perna esquerda. */
function medirCorpo(geo) {
  const pos = geo.attributes.position;
  const triangulos = [];
  for (let t = 0; t < pos.count; t += 3) {
    const pts = [0, 1, 2].map((k) => [pos.getX(t + k), pos.getY(t + k), pos.getZ(t + k)]);
    const ys = pts.map((p) => p[1]);
    const min = Math.min(...ys);
    const max = Math.max(...ys);
    if (min > 1.3 || max < 0.05) continue;
    triangulos.push({ pts, min, max });
  }
  const corte = (y) => {
    let x0 = Infinity;
    let x1 = -Infinity;
    let z0 = Infinity;
    let z1 = -Infinity;
    for (const { pts, min, max } of triangulos) {
      if (y < min || y > max) continue;
      for (let k = 0; k < 3; k += 1) {
        const a = pts[k];
        const b = pts[(k + 1) % 3];
        if ((a[1] - y) * (b[1] - y) > 0 || a[1] === b[1]) continue;
        const u = (y - a[1]) / (b[1] - a[1]);
        const x = Math.abs(lerp(a[0], b[0], u));
        const z = lerp(a[2], b[2], u);
        if (x > 0.3) continue;
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        z0 = Math.min(z0, z);
        z1 = Math.max(z1, z);
      }
    }
    return { x0, x1, z0, z1 };
  };
  const pelve = [];
  const perna = [];
  for (let y = 1.28; y > 0.06; y -= 0.02) {
    const c = corte(y);
    const cz = (c.z0 + c.z1) / 2;
    const rz = (c.z1 - c.z0) / 2;
    pelve.push({ y, rx: c.x1, zf: rz, zb: rz, cz });
    perna.push({ y, cx: (c.x0 + c.x1) / 2, rx: (c.x1 - c.x0) / 2, zf: rz, zb: rz, cz });
  }
  const suavizar = (tabela) =>
    tabela.map((s, i) => {
      const a = tabela[Math.max(0, i - 1)];
      const b = tabela[Math.min(tabela.length - 1, i + 1)];
      const saida = { y: s.y };
      for (const k of Object.keys(s)) if (k !== "y") saida[k] = (a[k] + 2 * s[k] + b[k]) / 4;
      return saida;
    });
  return { pelve: suavizar(pelve), perna: suavizar(perna) };
}

/** Leva um ponto da calça da princesa para as medidas do corpo anime. */
function criarAjuste(medidas, pernaPrincesa, paraAnime) {
  const ajustar = (p, lado) => {
    const y = paraAnime(p.y);
    const sp = pelveDaCalca(p.y);
    const dp = secaoEm(medidas.pelve, y);
    const quadril = new THREE.Vector3(
      (p.x / sp.rx) * (dp.rx + FOLGA_EXTRA),
      y,
      dp.cz + (p.z / (p.z >= 0 ? sp.zf : sp.zb)) * ((p.z >= 0 ? dp.zf : dp.zb) + FOLGA_EXTRA),
    );
    const naPerna = lado === 0 ? 0 : 1 - smoothstep(p.y, 0.72, 0.83);
    if (naPerna <= 0) return quadril;

    const sl = secaoEm(pernaPrincesa, p.y);
    const dl = secaoEm(medidas.perna, y);
    const dx = p.x - sl.cx * lado;
    const dz = p.z - sl.cz;
    /* Mantém a folga da calça e troca só o tamanho da perna por baixo. */
    const folga = lerp(FOLGA_CANELA, FOLGA_PRINCESA, smoothstep(p.y, 0.3, 0.6)) + FOLGA_EXTRA;
    const escalaX = (dl.rx + folga) / sl.rx;
    const escalaZ = ((dz >= 0 ? dl.zf : dl.zb) + folga) / (dz >= 0 ? sl.zf : sl.zb);
    const perna = new THREE.Vector3(dl.cx * lado + dx * escalaX, y, dl.cz + dz * escalaZ);
    return quadril.lerp(perna, naPerna);
  };
  return ajustar;
}

/** Pesos da pele vizinha, limitados ao quadril e às pernas. */
function criarPesador(corpo) {
  const { position, skinIndex, skinWeight } = corpo.geometry.attributes;
  const ossos = corpo.skeleton.bones;
  const permitido = ossos.map((o) => OSSOS_CALCA.has(o.name));
  const celula = 0.03;
  const grade = new Map();
  const vistos = new Set();
  const chave = (x, y, z) => `${Math.floor(x / celula)},${Math.floor(y / celula)},${Math.floor(z / celula)}`;
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    if (y > 1.2) continue;
    let soma = 0;
    for (let k = 0; k < 4; k += 1) if (permitido[skinIndex.getComponent(i, k)]) soma += skinWeight.getComponent(i, k);
    if (soma < 0.5) continue;
    const fino = `${Math.round(x * 150)},${Math.round(y * 150)},${Math.round(z * 150)}`;
    if (vistos.has(fino)) continue;
    vistos.add(fino);
    const c = chave(x, y, z);
    if (!grade.has(c)) grade.set(c, []);
    grade.get(c).push({ i, x, y, z });
  }

  return (geo, lados) => {
    const pos = geo.attributes.position;
    const indices = new Uint16Array(pos.count * 4);
    const pesos = new Float32Array(pos.count * 4);
    const cache = new Map();
    for (let n = 0; n < pos.count; n += 1) {
      const x = pos.getX(n);
      const y = pos.getY(n);
      const z = pos.getZ(n);
      const lado = lados[n];
      const id = `${x.toFixed(4)},${y.toFixed(4)},${z.toFixed(4)},${lado}`;
      let resultado = cache.get(id);
      if (!resultado) {
        const cx = Math.floor(x / celula);
        const cy = Math.floor(y / celula);
        const cz = Math.floor(z / celula);
        let vizinhos = [];
        for (let r = 1; r < 6 && vizinhos.length < 8; r += 1) {
          vizinhos = [];
          for (let a = -r; a <= r; a += 1)
            for (let b = -r; b <= r; b += 1)
              for (let c = -r; c <= r; c += 1) {
                for (const v of grade.get(`${cx + a},${cy + b},${cz + c}`) ?? []) {
                  if (lado !== 0 && v.x * lado < 0) continue;
                  vizinhos.push({ v, d: (v.x - x) ** 2 + (v.y - y) ** 2 + (v.z - z) ** 2 });
                }
              }
        }
        vizinhos.sort((p, q) => p.d - q.d);
        const soma = new Map();
        for (const { v, d } of vizinhos.slice(0, 8)) {
          const influencia = 1 / (d + 4e-4);
          for (let k = 0; k < 4; k += 1) {
            const osso = skinIndex.getComponent(v.i, k);
            const w = skinWeight.getComponent(v.i, k);
            if (w > 0 && permitido[osso]) soma.set(osso, (soma.get(osso) ?? 0) + w * influencia);
          }
        }
        const maiores = [...soma].sort((p, q) => q[1] - p[1]).slice(0, 4);
        const total = maiores.reduce((s, [, w]) => s + w, 0);
        resultado = maiores.map(([osso, w]) => [osso, w / total]);
        cache.set(id, resultado);
      }
      resultado.forEach(([osso, w], k) => {
        indices[n * 4 + k] = osso;
        pesos[n * 4 + k] = w;
      });
    }
    geo.setAttribute("skinIndex", new THREE.BufferAttribute(indices, 4));
    geo.setAttribute("skinWeight", new THREE.BufferAttribute(pesos, 4));
    return geo;
  };
}

/** Lado de cada ponto pela perna que mais pesa nele na calça original. */
function ladosOriginais(geo) {
  const { position, skinIndex, skinWeight } = geo.attributes;
  const lados = new Int8Array(position.count);
  for (let i = 0; i < position.count; i += 1) {
    let e = 0;
    let d = 0;
    for (let k = 0; k < 4; k += 1) {
      const osso = skinIndex.getComponent(i, k);
      const w = skinWeight.getComponent(i, k);
      if (osso === 1 || osso === 3) e += w;
      if (osso === 2 || osso === 4) d += w;
    }
    const x = position.getX(i);
    if (Math.abs(e - d) > 1e-4) lados[i] = e > d ? 1 : -1;
    else lados[i] = Math.abs(x) < 1e-6 ? 0 : Math.sign(x);
  }
  return lados;
}

function ajustarGeometria(geo, ajustar, pesar) {
  const lados = ladosOriginais(geo);
  const pos = geo.attributes.position;
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 1) {
    const q = ajustar(p.fromBufferAttribute(pos, i), lados[i]);
    pos.setXYZ(i, q.x, q.y, q.z);
  }
  geo.computeVertexNormals();
  const lisa = suavizarGeometria(geo, THREE.MathUtils.degToRad(70));
  geo.dispose();
  return pesar(lisa, lados);
}

/**
 * Separa os triângulos da pele cobertos pela calça, para escondê-los enquanto ela está vestida.
 * @returns {(coberta: boolean) => void}
 */
function separarPeleCoberta(corpo, medidas, { paraAnime, paraPrincesa }) {
  const geo = corpo.geometry;
  const pos = geo.attributes.position;
  const barra = paraAnime(0.104) + 0.03;
  const coberto = (i) => {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (y < barra || y > 1.1) return false;
    const s = secaoEm(medidas.pelve, y);
    const ang = Math.atan2(x / s.rx, (z - s.cz) / s.zf);
    return paraPrincesa(y) < cinturaDaCalca(ang) - 0.05;
  };
  const fora = [];
  const dentro = [];
  for (let t = 0; t < pos.count; t += 3) {
    (coberto(t) && coberto(t + 1) && coberto(t + 2) ? dentro : fora).push(t, t + 1, t + 2);
  }
  geo.setIndex([...fora, ...dentro]);
  const total = fora.length + dentro.length;
  const definir = (coberta) => geo.setDrawRange(0, coberta ? fora.length : total);
  definir(true);
  return definir;
}

/**
 * Calça branca da princesa ajustada ao corpo anime, com o cinto em V e o pano lateral.
 * @param {{ grupo: THREE.Object3D, corpo: THREE.SkinnedMesh, esqueleto: THREE.Skeleton,
 *   disposaveis: { dispose: () => void }[], alturas?: [number, number][] }} opcoes
 *   alturas: pares [princesa, corpo] de cima para baixo, para corpos de outras proporções
 * @returns {(vestida: boolean) => void}
 */
export function criarCalcaAnime({ grupo, corpo, esqueleto, disposaveis, alturas = ALTURAS }) {
  const mapa = criarMapaAlturas(alturas);
  const { paraAnime } = mapa;
  const medidas = medirCorpo(corpo.geometry);
  const canela = SECOES_CORPO.CANELA;
  const ajustar = criarAjuste(medidas, secoesDaPernaCalca(canela), paraAnime);
  const pesar = criarPesador(corpo);
  const { calca, cinto, frisos } = criarGeometriasCalca(canela);

  const tecido = new THREE.MeshStandardMaterial({ color: 0xf3efe6, roughness: 0.82, metalness: 0, side: THREE.DoubleSide });
  const bronze = new THREE.MeshStandardMaterial({ color: 0xc98f4e, roughness: 0.32, metalness: 0.35 });
  const ouro = new THREE.MeshStandardMaterial({ color: 0xd4a24a, roughness: 0.28, metalness: 0.72 });
  disposaveis.push(tecido, bronze, ouro);

  const pano = geometriaPano(-1);
  const posPano = pano.attributes.position;
  const p = new THREE.Vector3();
  for (let i = 0; i < posPano.count; i += 1) {
    p.fromBufferAttribute(posPano, i);
    const y = paraAnime(p.y);
    const sp = pelveDaCalca(Math.max(p.y, 0.81));
    const dp = secaoEm(medidas.pelve, paraAnime(Math.max(p.y, 0.81)));
    posPano.setXYZ(i, p.x - (dp.rx - sp.rx) + 0.008, y, p.z + dp.cz);
  }
  pano.computeVertexNormals();
  const panoLiso = suavizarGeometria(pano);
  pano.dispose();
  pesar(panoLiso, new Int8Array(panoLiso.attributes.position.count).fill(-1));

  const malhas = [
    ["calca", ajustarGeometria(calca, ajustar, pesar), tecido],
    ["cinto-v", ajustarGeometria(cinto, ajustar, pesar), bronze],
    ["frisos-cinto", ajustarGeometria(frisos, ajustar, pesar), ouro],
    ["pano-lateral", panoLiso, tecido],
  ].map(([nome, geo, material]) => {
    const malha = new THREE.SkinnedMesh(geo, material);
    malha.name = nome;
    malha.castShadow = true;
    malha.receiveShadow = true;
    malha.frustumCulled = false;
    grupo.add(malha);
    malha.bind(esqueleto, new THREE.Matrix4());
    disposaveis.push(geo);
    return malha;
  });

  const cobrirPele = separarPeleCoberta(corpo, medidas, mapa);
  return (vestida) => {
    for (const malha of malhas) malha.visible = vestida;
    cobrirPele(vestida);
  };
}
