import * as THREE from "three";
import { assentarRoupaNoCorpo } from "./assentar-roupa.js";

/* Ferramentas para vestir peças com pele sobre o corpo contínuo da princesa. */

/** Lê a malha do corpo para recortar peças de roupa dela. */
export function lerCorpo(corpo, base) {
  const geo = corpo.geometry;
  const { position, normal, skinIndex, skinWeight } = geo.attributes;
  const nomes = corpo.skeleton.bones.map((o) => o.name.replace(/^Corpo/, ""));
  const indice = new Map(nomes.map((n, i) => [n, i]));
  const inversa = base.modelo.Hips.matrixWorld.clone().invert();
  const paraModelo = (no) => new THREE.Matrix4().multiplyMatrices(inversa, no.matrixWorld);
  const pontos = [];
  const normais = [];
  const pesos = [];
  for (let i = 0; i < position.count; i += 1) {
    pontos.push(new THREE.Vector3().fromBufferAttribute(position, i));
    normais.push(new THREE.Vector3().fromBufferAttribute(normal, i));
    const w = [];
    for (let k = 0; k < 4; k += 1) {
      const v = skinWeight.getComponent(i, k);
      if (v > 0) w.push([skinIndex.getComponent(i, k), v]);
    }
    pesos.push(w);
  }
  const porNome = (lista) => lista.filter(([, v]) => v > 1e-5).map(([n, v]) => [indice.get(n), v]);
  const pesoDe = (w, teste) => w.reduce((s, [o, v]) => (teste(nomes[o]) ? s + v : s), 0);
  return { pontos, normais, pesos, indices: geo.index.array, nomes, indice, porNome, pesoDe, paraModelo };
}

/**
 * Índices da pele sem o miolo coberto pela roupa. A margem deixa uma borda de pele
 * para o corte ficar debaixo do tecido, e o decote à mostra continua fechado.
 */
export function indicesSemPeleCoberta(corpo, coberta, margem = 1) {
  const n = corpo.pontos.length;
  let escondido = corpo.pontos.map((p, i) => coberta(p, corpo.pesos[i], i));
  if (margem > 0) {
    const viz = Array.from({ length: n }, () => []);
    const base = corpo.indices;
    for (let i = 0; i < base.length; i += 3) {
      const a = base[i];
      const b = base[i + 1];
      const c = base[i + 2];
      viz[a].push(b, c);
      viz[b].push(a, c);
      viz[c].push(a, b);
    }
    for (let vez = 0; vez < margem; vez += 1) {
      const prox = escondido.slice();
      for (let i = 0; i < n; i += 1) {
        if (!escondido[i]) continue;
        if (viz[i].some((j) => !escondido[j])) prox[i] = false;
      }
      escondido = prox;
    }
  }
  const visiveis = [];
  const idx = corpo.indices;
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i];
    const b = idx[i + 1];
    const c = idx[i + 2];
    if (escondido[a] && escondido[b] && escondido[c]) continue;
    visiveis.push(a, b, c);
  }
  return visiveis;
}

export function misturarPesos(a, b, t) {
  const soma = new Map();
  for (const [o, v] of a) soma.set(o, (soma.get(o) ?? 0) + v * (1 - t));
  for (const [o, v] of b) soma.set(o, (soma.get(o) ?? 0) + v * t);
  return [...soma];
}

/** Construtor de malha com pele, nos mesmos ossos do corpo. */
export function criarPeca() {
  const pontos = [];
  const pesos = [];
  const cores = [];
  const indices = [];
  const vertice = (p, w, tom = 1) => {
    pontos.push(p.clone());
    pesos.push(w);
    cores.push(tom);
    return pontos.length - 1;
  };
  const tri = (a, b, c) => indices.push(a, b, c);
  const quad = (a, b, c, d) => indices.push(a, c, b, b, c, d);
  const ligar = (cima, baixo, fechado = true) => {
    const n = fechado ? cima.length : cima.length - 1;
    for (let k = 0; k < n; k += 1) {
      const m = (k + 1) % cima.length;
      quad(cima[k], cima[m], baixo[k], baixo[m]);
    }
  };
  const tampar = (anel, inverter = false) => {
    const c = new THREE.Vector3();
    for (const i of anel) c.add(pontos[i]);
    c.divideScalar(anel.length);
    const centro = vertice(c, pesos[anel[0]], cores[anel[0]]);
    for (let k = 0; k < anel.length; k += 1) {
      const m = (k + 1) % anel.length;
      if (inverter) tri(centro, anel[m], anel[k]);
      else tri(centro, anel[k], anel[m]);
    }
  };
  /** Acrescenta uma geometria qualquer, toda presa aos mesmos pesos. */
  const juntar = (geo, pesar, tom = 1) => {
    const pos = geo.attributes.position;
    const inicio = pontos.length;
    for (let i = 0; i < pos.count; i += 1) {
      const p = new THREE.Vector3().fromBufferAttribute(pos, i);
      vertice(p, typeof pesar === "function" ? pesar(p) : pesar, tom);
    }
    if (geo.index) for (let i = 0; i < geo.index.count; i += 1) indices.push(inicio + geo.index.getX(i));
    else for (let i = 0; i < pos.count; i += 1) indices.push(inicio + i);
    geo.dispose();
  };
  const geometria = () => {
    const n = pontos.length;
    const pos = new Float32Array(n * 3);
    const cor = new Float32Array(n * 3);
    const si = new Uint16Array(n * 4);
    const sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i += 1) {
      pontos[i].toArray(pos, i * 3);
      if (cores[i].isColor) cores[i].toArray(cor, i * 3);
      else cor.fill(cores[i], i * 3, i * 3 + 3);
      const soma = new Map();
      for (const [o, v] of pesos[i]) if (v > 1e-5) soma.set(o, (soma.get(o) ?? 0) + v);
      const maiores = [...soma].sort((a, b) => b[1] - a[1]).slice(0, 4);
      const total = maiores.reduce((s, [, v]) => s + v, 0);
      maiores.forEach(([o, v], k) => {
        si[i * 4 + k] = o;
        sw[i * 4 + k] = v / total;
      });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(cor, 3));
    geo.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(si, 4));
    geo.setAttribute("skinWeight", new THREE.BufferAttribute(sw, 4));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  };
  return { pontos, pesos, cores, indices, vertice, tri, quad, ligar, tampar, juntar, geometria };
}

/**
 * Recorta do corpo a região em que `campo` é positivo, cortando os triângulos na borda.
 * Devolve a peça e, para cada vértice, a origem no corpo.
 */
export function recortar(corpo, campo) {
  const peca = criarPeca();
  const origem = [];
  const valores = corpo.pontos.map((p, i) => campo(p, corpo.pesos[i]));
  const mapa = new Map();
  const usar = (i) => {
    if (!mapa.has(i)) {
      const v = peca.vertice(corpo.pontos[i], corpo.pesos[i]);
      origem.push({ p: corpo.pontos[i], n: corpo.normais[i], borda: false });
      mapa.set(i, v);
    }
    return mapa.get(i);
  };
  const cortes = new Map();
  const cortar = (a, b) => {
    const chave = a < b ? `${a}_${b}` : `${b}_${a}`;
    if (cortes.has(chave)) return cortes.get(chave);
    const t = valores[a] / (valores[a] - valores[b]);
    const p = corpo.pontos[a].clone().lerp(corpo.pontos[b], t);
    const n = corpo.normais[a].clone().lerp(corpo.normais[b], t).normalize();
    const v = peca.vertice(p, misturarPesos(corpo.pesos[a], corpo.pesos[b], t));
    origem.push({ p, n, borda: true });
    cortes.set(chave, v);
    return v;
  };
  const idx = corpo.indices;
  for (let i = 0; i < idx.length; i += 3) {
    const t = [idx[i], idx[i + 1], idx[i + 2]];
    const dentro = t.map((v) => valores[v] > 0);
    const qtd = dentro.filter(Boolean).length;
    if (qtd === 0) continue;
    if (qtd === 3) {
      peca.tri(usar(t[0]), usar(t[1]), usar(t[2]));
      continue;
    }
    const poli = [];
    for (let k = 0; k < 3; k += 1) {
      const a = t[k];
      const b = t[(k + 1) % 3];
      if (dentro[k]) poli.push(usar(a));
      if (dentro[k] !== dentro[(k + 1) % 3]) poli.push(cortar(a, b));
    }
    peca.tri(poli[0], poli[1], poli[2]);
    if (poli.length === 4) peca.tri(poli[0], poli[2], poli[3]);
  }
  return { peca, origem };
}

/** Arestas abertas da peça, no sentido das faces. */
export function arestasDeBorda(peca) {
  const vistas = new Set();
  const idx = peca.indices;
  const n = peca.pontos.length;
  for (let i = 0; i < idx.length; i += 3) {
    for (let k = 0; k < 3; k += 1) vistas.add(idx[i + k] * n + idx[i + ((k + 1) % 3)]);
  }
  const bordas = [];
  for (const chave of vistas) {
    const a = Math.floor(chave / n);
    const b = chave - a * n;
    if (!vistas.has(b * n + a)) bordas.push([a, b]);
  }
  return bordas;
}

/** Dobra a borda da roupa para dentro, dando espessura ao tecido. */
export function dobrarBorda(peca, dentroDe, filtro = () => true) {
  const bordas = arestasDeBorda(peca).filter(([a, b]) => filtro(peca.pontos[a]) && filtro(peca.pontos[b]));
  const novos = new Map();
  const dentro = (v) => {
    if (!novos.has(v)) novos.set(v, peca.vertice(dentroDe(v), peca.pesos[v], peca.cores[v] * 0.8));
    return novos.get(v);
  };
  for (const [a, b] of bordas) {
    const c = dentro(a);
    const d = dentro(b);
    peca.tri(b, a, c);
    peca.tri(b, c, d);
  }
}

/** Suaviza posições de uma região da peça. */
export function alisar(peca, forca, vezes) {
  const vizinhos = new Map();
  const idx = peca.indices;
  for (let i = 0; i < idx.length; i += 3) {
    for (let k = 0; k < 3; k += 1) {
      const a = idx[i + k];
      const b = idx[i + ((k + 1) % 3)];
      if (forca(a) > 0) (vizinhos.get(a) ?? vizinhos.set(a, new Set()).get(a)).add(b);
      if (forca(b) > 0) (vizinhos.get(b) ?? vizinhos.set(b, new Set()).get(b)).add(a);
    }
  }
  for (let v = 0; v < vezes * 2; v += 1) {
    const fator = v % 2 ? -0.52 : 0.5;
    const novos = [];
    for (const [i, lista] of vizinhos) {
      const m = new THREE.Vector3();
      for (const j of lista) m.add(peca.pontos[j]);
      m.divideScalar(lista.size);
      novos.push([i, peca.pontos[i].clone().lerp(m, fator * forca(i))]);
    }
    for (const [i, p] of novos) peca.pontos[i] = p;
  }
}

/** Faixa de pontos em grade, com pesos por ponto. */
export function grade(peca, colunas, linhas, ponto, pesar, { fechada = false, tom = () => 1 } = {}) {
  const nc = fechada ? colunas : colunas + 1;
  let anterior = null;
  const aneis = [];
  for (let j = 0; j <= linhas; j += 1) {
    const anel = [];
    for (let i = 0; i < nc; i += 1) {
      const p = ponto(i / colunas, j / linhas);
      anel.push(peca.vertice(p, pesar(p), tom(i / colunas, j / linhas)));
    }
    if (anterior) peca.ligar(anterior, anel, fechada);
    aneis.push(anel);
    anterior = anel;
  }
  return aneis;
}

/** Malha com pele vestida sobre o corpo, presa ao esqueleto dele. */
export function vestirPeca(base, malhaCorpo, nome, geo, material) {
  const malha = new THREE.SkinnedMesh(geo, material);
  malha.name = nome;
  malha.castShadow = true;
  malha.receiveShadow = true;
  malha.frustumCulled = false;
  base.modelo.Hips.add(malha);
  malha.updateMatrixWorld(true);
  malha.bind(malhaCorpo.skeleton, malhaCorpo.bindMatrix);
  assentarRoupaNoCorpo(malha, malhaCorpo);
  base.disposaveis.push(geo);
  return malha;
}

/**
 * Consulta a superfície do corpo em repouso. `filtro` escolhe quais vértices contam.
 * Devolve `tocar(origem, direcao)`, que acha o ponto da pele atingido por um raio horizontal.
 */
export function criarSuperficieCorpo(corpo, filtro = () => true) {
  const validos = corpo.pontos.map((p, i) => filtro(p, corpo.pesos[i]));
  const idx = [];
  for (let i = 0; i < corpo.indices.length; i += 3) {
    const a = corpo.indices[i];
    const b = corpo.indices[i + 1];
    const c = corpo.indices[i + 2];
    if (validos[a] && validos[b] && validos[c]) idx.push(a, b, c);
  }
  /* Triângulos agrupados por faixa de altura: os raios usados aqui são horizontais. */
  const FAIXA = 0.01;
  const faixas = new Map();
  const P = corpo.pontos;
  for (let i = 0; i < idx.length; i += 3) {
    const ys = [P[idx[i]].y, P[idx[i + 1]].y, P[idx[i + 2]].y];
    const f0 = Math.floor(Math.min(...ys) / FAIXA);
    const f1 = Math.floor(Math.max(...ys) / FAIXA);
    for (let f = f0; f <= f1; f += 1) {
      if (!faixas.has(f)) faixas.set(f, []);
      faixas.get(f).push(i);
    }
  }
  /* Colunas em X aceleram os raios de frente e de costas. */
  const colunas = new Map();
  const colunaDe = (f, c) => {
    const chave = f * 1000 + c;
    if (!colunas.has(chave)) {
      const x0 = c * FAIXA;
      const x1 = x0 + FAIXA;
      colunas.set(chave, (faixas.get(f) ?? []).filter((i) => {
        const a = P[idx[i]].x;
        const b = P[idx[i + 1]].x;
        const d = P[idx[i + 2]].x;
        return Math.max(a, b, d) >= x0 && Math.min(a, b, d) <= x1;
      }));
    }
    return colunas.get(chave);
  };
  const raio = new THREE.Ray();
  const toque = new THREE.Vector3();
  const tocar = (origem, direcao) => {
    raio.set(origem, direcao.clone().normalize());
    let melhor = -1;
    let dist = Infinity;
    const ponto = new THREE.Vector3();
    const f = Math.floor(origem.y / FAIXA);
    const lista = Math.abs(raio.direction.x) < 1e-6 ? colunaDe(f, Math.floor(origem.x / FAIXA)) : faixas.get(f) ?? [];
    for (const i of lista) {
      if (!raio.intersectTriangle(P[idx[i]], P[idx[i + 1]], P[idx[i + 2]], false, toque)) continue;
      const d = toque.distanceToSquared(origem);
      if (d < dist) {
        dist = d;
        melhor = i;
        ponto.copy(toque);
      }
    }
    if (melhor < 0) return null;
    const a = idx[melhor];
    const b = idx[melhor + 1];
    const c = idx[melhor + 2];
    const normal = corpo.normais[a].clone().add(corpo.normais[b]).add(corpo.normais[c]).normalize();
    return { ponto, normal, pesos: corpo.pesos[a] };
  };
  return { tocar };
}
