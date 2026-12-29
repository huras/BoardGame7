import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const { lerp, smoothstep, clamp } = THREE.MathUtils;

const OSSOS_TRONCO = new Set(["Hips", "Spine", "Spine1", "Spine2", "LeftShoulder", "RightShoulder"]);
/** O metal só acompanha a coluna, para os braços não amassarem as laterais. */
const OSSOS_COLUNA = new Set(["Hips", "Spine", "Spine1", "Spine2"]);
const COLUNAS = 96;
const LINHAS = 20;
const FOLGA = 0.006;

/** Bordas do peitoral em relação ao ponto mais alto do busto, pelo ângulo (0 = frente, PI = costas). */
const BORDA_CIMA = [
  [0, 0.012],
  [0.25, 0.03],
  [0.55, 0.04],
  [0.9, 0.028],
  [1.3, 0.0],
  [1.8, -0.01],
  [Math.PI, -0.012],
];
const BORDA_BAIXO = [
  [0, -0.05],
  [0.3, -0.062],
  [0.6, -0.066],
  [1.0, -0.062],
  [1.5, -0.055],
  [Math.PI, -0.052],
];

/** Interpolação suave de uma tabela [ângulo, valor]. */
function curva(tabela, a) {
  const s = Math.abs(a);
  for (let i = 1; i < tabela.length; i += 1) {
    const [a1, v1] = tabela[i];
    if (s > a1) continue;
    const [a0, v0] = tabela[i - 1];
    const t = (s - a0) / (a1 - a0);
    const antes = tabela[Math.max(0, i - 2)][1];
    const depois = tabela[Math.min(tabela.length - 1, i + 1)][1];
    const m0 = i === 1 ? 0 : (v1 - antes) / 2;
    const m1 = i === tabela.length - 1 ? 0 : (depois - v0) / 2;
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * v0 + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * v1 + (t3 - t2) * m1;
  }
  return tabela[tabela.length - 1][1];
}

const maximoSuave = (a, b, k) => {
  const h = clamp(0.5 + (0.5 * (a - b)) / k, 0, 1);
  return lerp(b, a, h) + k * h * (1 - h);
};

/** Vértices e triângulos do tronco, sem braços nem pernas. */
function lerTronco(corpo) {
  const geo = corpo.geometry;
  const { position, skinIndex, skinWeight } = geo.attributes;
  const ossos = corpo.skeleton.bones;
  const doTronco = new Uint8Array(position.count);
  for (let i = 0; i < position.count; i += 1) {
    let peso = 0;
    for (let k = 0; k < 4; k += 1) {
      if (OSSOS_TRONCO.has(ossos[skinIndex.getComponent(i, k)].name)) peso += skinWeight.getComponent(i, k);
    }
    doTronco[i] = peso > 0.6 ? 1 : 0;
  }
  const indice = geo.index ? geo.index.array : null;
  const total = indice ? indice.length : position.count;
  const triangulos = [];
  for (let t = 0; t < total; t += 3) {
    const a = indice ? indice[t] : t;
    const b = indice ? indice[t + 1] : t + 1;
    const c = indice ? indice[t + 2] : t + 2;
    if (doTronco[a] && doTronco[b] && doTronco[c]) triangulos.push(a, b, c);
  }
  const coluna = new Set(ossos.flatMap((osso, i) => (OSSOS_COLUNA.has(osso.name) ? [i] : [])));
  return { position, skinIndex, skinWeight, triangulos, coluna };
}

/** Ponto mais à frente do busto, entre a barriga e os ombros. */
function medirBusto(tronco, articulacoes) {
  const baixo = articulacoes.Spine1.getWorldPosition(new THREE.Vector3()).y;
  const alto = articulacoes.LeftArm.getWorldPosition(new THREE.Vector3()).y;
  const { position, triangulos } = tronco;
  const apice = new THREE.Vector3(0, (baixo + alto) / 2, -Infinity);
  for (const i of triangulos) {
    const y = position.getY(i);
    const z = position.getZ(i);
    if (y > baixo && y < alto && position.getX(i) > 0.02 && z > apice.z) apice.fromBufferAttribute(position, i);
  }
  let frente = -Infinity;
  let tras = Infinity;
  for (const i of triangulos) {
    if (Math.abs(position.getY(i) - apice.y) > 0.02) continue;
    frente = Math.max(frente, position.getZ(i));
    tras = Math.min(tras, position.getZ(i));
  }
  return { y: apice.y, x: apice.x, z: apice.z, cz: (frente + tras) / 2 - 0.01 };
}

/** Distância do eixo do tronco até a pele, medida por raios horizontais. */
function criarMedidor(tronco, busto) {
  const { position, triangulos } = tronco;
  const faixa = [];
  for (let t = 0; t < triangulos.length; t += 3) {
    const pts = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(position, triangulos[t + k]));
    const min = Math.min(pts[0].y, pts[1].y, pts[2].y);
    const max = Math.max(pts[0].y, pts[1].y, pts[2].y);
    if (max < busto.y - 0.12 * busto.tamanho || min > busto.y + 0.1 * busto.tamanho) continue;
    faixa.push({ pts, min, max });
  }
  const raio = new THREE.Ray();
  const toque = new THREE.Vector3();
  return (ang, y) => {
    raio.origin.set(0, y, busto.cz);
    raio.direction.set(Math.sin(ang), 0, Math.cos(ang));
    let maior = 0;
    for (const { pts, min, max } of faixa) {
      if (y < min || y > max) continue;
      if (raio.intersectTriangle(pts[0], pts[1], pts[2], false, toque)) {
        maior = Math.max(maior, toque.distanceTo(raio.origin));
      }
    }
    return maior;
  };
}

const anguloDe = (i) => lerp(-Math.PI, Math.PI, i / COLUNAS);
const volta = (i) => ((i % COLUNAS) + COLUNAS) % COLUNAS;

/** Grade de raios do metal: cobre a pele, une as taças no meio e fica lisa. */
function criarGrade(medir, busto) {
  const alturas = new Float32Array(COLUNAS * (LINHAS + 1));
  const pele = new Float32Array(alturas.length);
  for (let j = 0; j <= LINHAS; j += 1) {
    for (let i = 0; i < COLUNAS; i += 1) {
      const ang = anguloDe(i);
      const y = busto.y + lerp(curva(BORDA_BAIXO, ang), curva(BORDA_CIMA, ang), j / LINHAS) * busto.tamanho;
      alturas[j * COLUNAS + i] = y;
      pele[j * COLUNAS + i] = medir(ang, y);
    }
  }
  /* Preenche raios que escaparam por alguma fresta da malha. */
  for (let j = 0; j <= LINHAS; j += 1) {
    for (let i = 0; i < COLUNAS; i += 1) {
      const n = j * COLUNAS + i;
      if (pele[n] > 0) continue;
      for (let d = 1; d < COLUNAS / 2 && pele[n] === 0; d += 1) {
        pele[n] = pele[j * COLUNAS + volta(i - d)] || pele[j * COLUNAS + volta(i + d)];
      }
    }
  }

  /* Taças arredondadas por cima do busto. */
  const taca = (ang, y) => {
    const e = busto.tamanho;
    const h = y - busto.y;
    const dy = h / ((h > 0 ? 0.07 : 0.075) * e);
    if (Math.abs(dy) >= 1) return 0;
    const k = Math.sqrt(1 - dy * dy);
    const rx = 0.05 * e * k;
    const rz = 0.05 * e * k;
    const cx = (busto.x + 0.004) * (ang < 0 ? -1 : 1);
    const cz = busto.z - busto.cz - 0.05 * e + 0.024 * busto.volume;
    const dx = Math.sin(ang);
    const dz = Math.cos(ang);
    const A = (dx * dx) / (rx * rx) + (dz * dz) / (rz * rz);
    const B = -2 * ((cx * dx) / (rx * rx) + (cz * dz) / (rz * rz));
    const C = (cx * cx) / (rx * rx) + (cz * cz) / (rz * rz) - 1;
    const disc = B * B - 4 * A * C;
    return disc <= 0 ? 0 : Math.max(0, (-B + Math.sqrt(disc)) / (2 * A));
  };

  const base = new Float32Array(pele.length);
  let metal = new Float32Array(pele.length);
  for (let j = 0; j <= LINHAS; j += 1) {
    const linha = j * COLUNAS;
    for (let i = 0; i < COLUNAS; i += 1) {
      const n = linha + i;
      base[n] = Math.max(pele[n], pele[linha + volta(COLUNAS - i)]);
      const v = j / LINHAS;
      const borda = smoothstep(v, 0, 0.35) * (1 - smoothstep(v, 0.75, 1) * 0.6);
      const cheia = maximoSuave(base[n], taca(anguloDe(i), alturas[n]), 0.012);
      metal[n] = lerp(base[n], cheia, borda);
    }
  }

  for (let passo = 0; passo < 30; passo += 1) {
    const proximo = new Float32Array(metal.length);
    for (let j = 0; j <= LINHAS; j += 1) {
      for (let i = 0; i < COLUNAS; i += 1) {
        const n = j * COLUNAS + i;
        const cima = Math.min(LINHAS, j + 1) * COLUNAS + i;
        const baixo = Math.max(0, j - 1) * COLUNAS + i;
        const media =
          (2 * metal[n] + metal[j * COLUNAS + volta(i - 1)] + metal[j * COLUNAS + volta(i + 1)] + metal[cima] + metal[baixo]) / 6;
        proximo[n] = Math.max(media, base[n]);
      }
    }
    metal = proximo;
  }

  const ponto = (i, j, extra = 0) => {
    const c = volta(i);
    const n = j * COLUNAS + c;
    const ang = anguloDe(c);
    const s = Math.abs(ang);
    const v = j / LINHAS;
    const naTaca = smoothstep(s, 0.1, 0.4) * (1 - smoothstep(s, 0.8, 1.2));
    const crista = Math.exp(-(((v - (0.38 + 0.2 * Math.sin(clamp(s, 0, 1) * Math.PI))) / 0.14) ** 2)) * 0.002;
    const r = metal[n] + FOLGA + naTaca * crista + extra;
    return new THREE.Vector3(Math.sin(ang) * r, alturas[n], busto.cz + Math.cos(ang) * r);
  };
  return { ponto };
}

function superficie(linhas, ponto) {
  const pos = [];
  const idx = [];
  for (let j = 0; j <= linhas; j += 1) {
    for (let i = 0; i < COLUNAS; i += 1) {
      const p = ponto(i, j);
      pos.push(p.x, p.y, p.z);
    }
  }
  for (let j = 0; j < linhas; j += 1) {
    for (let i = 0; i < COLUNAS; i += 1) {
      const a = j * COLUNAS + i;
      const b = j * COLUNAS + volta(i + 1);
      idx.push(a, b, a + COLUNAS, b, b + COLUNAS, a + COLUNAS);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function paraFora(geo, centro) {
  const { position, normal } = geo.attributes;
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  let soma = 0;
  for (let i = 0; i < position.count; i += 5) {
    p.fromBufferAttribute(position, i).sub(centro);
    soma += p.dot(n.fromBufferAttribute(normal, i));
  }
  if (soma < 0) {
    const idx = geo.index.array;
    for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
    geo.computeVertexNormals();
  }
  return geo;
}

function juntar(geos) {
  for (const g of geos) g.deleteAttribute("uv");
  const geo = mergeGeometries(geos);
  for (const g of geos) g.dispose();
  return geo;
}

function geometriaCasca(grade, busto) {
  const casca = paraFora(superficie(LINHAS, (i, j) => grade.ponto(i, j)), new THREE.Vector3(0, busto.y, busto.cz));
  const labio = (j, sentido) =>
    paraFora(
      superficie(2, (i, w) => grade.ponto(i, j, lerp(0, -FOLGA - 0.002, w / 2))),
      new THREE.Vector3(0, busto.y - sentido * 0.2, busto.cz),
    );
  return juntar([casca, labio(LINHAS, 1), labio(0, -1)]);
}

function geometriaFrisos(grade) {
  const friso = (j, raio) => {
    const pontos = [];
    for (let i = 0; i < COLUNAS; i += 1) pontos.push(grade.ponto(i, j, 0.0005));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pontos, true, "centripetal"), COLUNAS * 2, raio, 8, true);
  };
  return juntar([friso(LINHAS, 0.005), friso(0, 0.0045)]);
}

function geometriaGema(grade) {
  const gema = new THREE.SphereGeometry(0.01, 24, 16);
  gema.scale(0.85, 1.2, 0.7);
  const p = grade.ponto(COLUNAS / 2, LINHAS - 4, 0.004);
  gema.translate(p.x, p.y, p.z);
  gema.deleteAttribute("uv");
  return gema;
}

/** Copia os pesos dos vértices do tronco mais próximos de cada ponto do peitoral. */
function criarPesador(tronco, busto) {
  const { position, skinIndex, skinWeight, triangulos, coluna } = tronco;
  const amostras = [];
  const vistos = new Set();
  for (const i of triangulos) {
    const y = position.getY(i);
    if (Math.abs(y - busto.y) > 0.14 * busto.tamanho) continue;
    const x = position.getX(i);
    const z = position.getZ(i);
    const chave = `${Math.round(x * 200)},${Math.round(y * 200)},${Math.round(z * 200)}`;
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    amostras.push({ i, x, y, z });
  }

  return (geo) => {
    const pos = geo.attributes.position;
    const indices = new Uint16Array(pos.count * 4);
    const pesos = new Float32Array(pos.count * 4);
    const vizinhos = [];
    for (let n = 0; n < pos.count; n += 1) {
      const x = pos.getX(n);
      const y = pos.getY(n);
      const z = pos.getZ(n);
      vizinhos.length = 0;
      for (const a of amostras) {
        const d = (a.x - x) ** 2 + (a.y - y) ** 2 + (a.z - z) ** 2;
        if (vizinhos.length === 6 && d >= vizinhos[5].d) continue;
        let k = vizinhos.length;
        while (k > 0 && vizinhos[k - 1].d > d) k -= 1;
        vizinhos.splice(k, 0, { a, d });
        if (vizinhos.length > 6) vizinhos.pop();
      }
      const soma = new Map();
      for (const { a, d } of vizinhos) {
        const influencia = 1 / (d + 4e-4);
        for (let k = 0; k < 4; k += 1) {
          const w = skinWeight.getComponent(a.i, k);
          const osso = skinIndex.getComponent(a.i, k);
          if (w <= 0 || !coluna.has(osso)) continue;
          soma.set(osso, (soma.get(osso) ?? 0) + w * influencia);
        }
      }
      const maiores = [...soma].sort((p, q) => q[1] - p[1]).slice(0, 4);
      const total = maiores.reduce((s, [, w]) => s + w, 0);
      maiores.forEach(([osso, w], k) => {
        indices[n * 4 + k] = osso;
        pesos[n * 4 + k] = w / total;
      });
    }
    geo.setAttribute("skinIndex", new THREE.BufferAttribute(indices, 4));
    geo.setAttribute("skinWeight", new THREE.BufferAttribute(pesos, 4));
    return geo;
  };
}

/**
 * Peitoral dourado tomara que caia, moldado sobre o peito do corpo e preso ao mesmo esqueleto.
 * @param {{ grupo: THREE.Object3D, articulacoes: Record<string, THREE.Object3D>, corpo: THREE.SkinnedMesh,
 *   esqueleto: THREE.Skeleton, disposaveis: { dispose: () => void }[], tamanho?: number, volume?: number,
 *   subida?: number }} opcoes
 *   tamanho: escala da altura do peitoral e das taças para bustos maiores
 *   volume: quanto as taças avançam além da pele
 *   subida: metros que o peitoral sobe em relação ao ponto mais à frente do busto
 * @returns {THREE.SkinnedMesh[]}
 */
export function criarPeitoralDourado({ grupo, articulacoes, corpo, esqueleto, disposaveis, tamanho = 1, volume = 1, subida = 0 }) {
  const tronco = lerTronco(corpo);
  const busto = { ...medirBusto(tronco, articulacoes), tamanho, volume };
  busto.y += subida;
  const grade = criarGrade(criarMedidor(tronco, busto), busto);
  const pesar = criarPesador(tronco, busto);

  const partes = [
    ["peitoral", geometriaCasca(grade, busto), new THREE.MeshStandardMaterial({ color: 0xe0aa4c, roughness: 0.3, metalness: 0.35 })],
    ["frisos-peitoral", geometriaFrisos(grade), new THREE.MeshStandardMaterial({ color: 0xf0c463, roughness: 0.25, metalness: 0.5 })],
    [
      "gema-peitoral",
      geometriaGema(grade),
      new THREE.MeshStandardMaterial({ color: 0x163a78, emissive: 0x2f7fe0, emissiveIntensity: 0.35, roughness: 0.18, metalness: 0.2 }),
    ],
  ];
  return partes.map(([nome, geo, material]) => {
    const malha = new THREE.SkinnedMesh(pesar(geo), material);
    malha.name = nome;
    malha.castShadow = true;
    malha.receiveShadow = true;
    malha.frustumCulled = false;
    grupo.add(malha);
    malha.bind(esqueleto, new THREE.Matrix4());
    disposaveis.push(geo, material);
    return malha;
  });
}
