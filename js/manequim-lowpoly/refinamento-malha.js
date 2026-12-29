/**
 * Refinamento adaptativo de malhas trianguladas.
 *
 * Divide só as regiões escolhidas e fecha as vizinhas com triângulos de transição, de modo que a
 * malha continua fechada. Os pontos novos acompanham todas as formas da malha e os pesos de pele.
 */
import * as THREE from "three";

/** Normais por vértice, pesadas pela área dos triângulos. */
export function normaisDaMalha(pontos, indices) {
  const normais = pontos.map(() => new THREE.Vector3());
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i];
    const b = indices[i + 1];
    const c = indices[i + 2];
    ab.subVectors(pontos[b], pontos[a]);
    ac.subVectors(pontos[c], pontos[a]);
    ab.cross(ac);
    normais[a].add(ab);
    normais[b].add(ab);
    normais[c].add(ab);
  }
  for (const n of normais) n.normalize();
  return normais;
}

/** Lista de vizinhos de cada vértice. */
export function vizinhosDaMalha(total, indices) {
  const vizinhos = Array.from({ length: total }, () => []);
  const ligar = (a, b) => {
    if (!vizinhos[a].includes(b)) vizinhos[a].push(b);
    if (!vizinhos[b].includes(a)) vizinhos[b].push(a);
  };
  for (let i = 0; i < indices.length; i += 3) {
    ligar(indices[i], indices[i + 1]);
    ligar(indices[i + 1], indices[i + 2]);
    ligar(indices[i + 2], indices[i]);
  }
  return vizinhos;
}

function misturarPesos(a, b) {
  const soma = new Map();
  for (const lista of [a, b]) {
    for (const [osso, w] of lista) soma.set(osso, (soma.get(osso) ?? 0) + w / 2);
  }
  return [...soma];
}

/**
 * @param {{ pontos: THREE.Vector3[], pesos: [string, number][][], indices: number[], formas: Record<string, THREE.Vector3[]> }} malha
 * @param {(a: number, b: number, c: number) => boolean} escolher se o triângulo deve ser dividido
 */
export function refinarMalha(malha, escolher) {
  const { pontos, pesos, indices, formas } = malha;
  const total = pontos.length;
  const camadas = [pontos, ...Object.values(formas)];
  /* Pares [vizinho, meio] guardados no menor índice de cada aresta. */
  const meios = new Array(total);
  const meio = (a, b) => {
    const lista = meios[Math.min(a, b)];
    if (!lista) return undefined;
    const outro = Math.max(a, b);
    for (let i = 0; i < lista.length; i += 2) if (lista[i] === outro) return lista[i + 1];
    return undefined;
  };
  const dividir = (a, b) => {
    if (meio(a, b) !== undefined) return;
    const menor = Math.min(a, b);
    (meios[menor] ??= []).push(Math.max(a, b), pontos.length);
    for (const lista of camadas) lista.push(lista[a].clone().lerp(lista[b], 0.5));
    pesos.push(misturarPesos(pesos[a], pesos[b]));
  };

  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i];
    const b = indices[i + 1];
    const c = indices[i + 2];
    if (!escolher(a, b, c)) continue;
    dividir(a, b);
    dividir(b, c);
    dividir(c, a);
  }

  const novos = [];
  for (let i = 0; i < indices.length; i += 3) {
    if (!meios[indices[i]] && !meios[indices[i + 1]] && !meios[indices[i + 2]]) {
      novos.push(indices[i], indices[i + 1], indices[i + 2]);
      continue;
    }
    const v = [indices[i], indices[i + 1], indices[i + 2]];
    const m = [meio(v[0], v[1]), meio(v[1], v[2]), meio(v[2], v[0])];
    const quantos = m.filter((x) => x !== undefined).length;
    if (quantos === 0) {
      novos.push(...v);
    } else if (quantos === 3) {
      novos.push(v[0], m[0], m[2], m[0], v[1], m[1], m[2], m[1], v[2], m[0], m[1], m[2]);
    } else if (quantos === 1) {
      const r = m.findIndex((x) => x !== undefined);
      const [a, b, c, ab] = [v[r], v[(r + 1) % 3], v[(r + 2) % 3], m[r]];
      novos.push(a, ab, c, ab, b, c);
    } else {
      const r = (m.findIndex((x) => x === undefined) + 1) % 3;
      const [a, b, c] = [v[r], v[(r + 1) % 3], v[(r + 2) % 3]];
      const [ab, bc] = [m[r], m[(r + 1) % 3]];
      novos.push(ab, b, bc);
      if (pontos[a].distanceToSquared(pontos[bc]) < pontos[ab].distanceToSquared(pontos[c])) novos.push(a, ab, bc, a, bc, c);
      else novos.push(a, ab, c, ab, bc, c);
    }
  }
  malha.indices = novos;
}

/** Resolve um sistema linear pequeno por eliminação de Gauss. */
function resolver(m, b) {
  const n = b.length;
  const a = m.map((linha, i) => [...linha, b[i]]);
  for (let i = 0; i < n; i += 1) {
    let maior = i;
    for (let j = i + 1; j < n; j += 1) if (Math.abs(a[j][i]) > Math.abs(a[maior][i])) maior = j;
    [a[i], a[maior]] = [a[maior], a[i]];
    const d = a[i][i] || 1e-12;
    for (let k = i; k <= n; k += 1) a[i][k] /= d;
    for (let j = 0; j < n; j += 1) {
      if (j === i) continue;
      const f = a[j][i];
      for (let k = i; k <= n; k += 1) a[j][k] -= f * a[i][k];
    }
  }
  return a.map((linha) => linha[n]);
}

/**
 * Assenta uma região redonda sobre uma superfície quadrática ajustada aos próprios pontos, para
 * apagar as facetas da malha grossa depois do refinamento.
 */
export function ajustarRemendo(pontos, centro, normal, raio) {
  const eixoX = new THREE.Vector3(1, 0, 0).addScaledVector(normal, -normal.x).normalize();
  const eixoY = new THREE.Vector3().crossVectors(normal, eixoX);
  const d = new THREE.Vector3();
  const locais = [];
  pontos.forEach((p, i) => {
    d.subVectors(p, centro);
    const h = d.dot(normal);
    if (Math.abs(h) > raio) return;
    const u = d.dot(eixoX) / raio;
    const v = d.dot(eixoY) / raio;
    const r = Math.hypot(u, v);
    if (r < 1) locais.push({ i, u, v, h, r });
  });
  const termos = (u, v) => [1, u, v, u * u, u * v, v * v];
  const m = Array.from({ length: 6 }, () => new Array(6).fill(0));
  const b = new Array(6).fill(0);
  for (const l of locais) {
    const t = termos(l.u, l.v);
    for (let i = 0; i < 6; i += 1) {
      b[i] += t[i] * l.h;
      for (let j = 0; j < 6; j += 1) m[i][j] += t[i] * t[j];
    }
  }
  const c = resolver(m, b);
  const altura = (u, v) => termos(u, v).reduce((s, t, k) => s + t * c[k], 0);
  for (const l of locais) {
    const peso = 1 - THREE.MathUtils.smoothstep(l.r, 0.4, 1);
    pontos[l.i].addScaledVector(normal, (altura(l.u, l.v) - l.h) * peso);
  }
  return centro.clone().addScaledVector(normal, altura(0, 0));
}

/**
 * Alisa uma região preservando o volume (Taubin).
 * @param {THREE.Vector3[]} pontos
 * @param {number[][]} vizinhos
 * @param {Map<number, number>} regiao vértice -> força
 * @param {number} vezes
 * @param {number} [forca]
 * @param {Set<number> | null} [noMeio] vértices presos ao plano x = 0
 */
export function alisarRegiao(pontos, vizinhos, regiao, vezes, forca = 0.5, noMeio = null) {
  const media = new THREE.Vector3();
  for (const v of regiao.keys()) if (!vizinhos[v].length) regiao.delete(v);
  const passo = (f) => {
    const novos = [];
    for (const [v, peso] of regiao) {
      media.set(0, 0, 0);
      for (const w of vizinhos[v]) media.add(pontos[w]);
      media.divideScalar(vizinhos[v].length);
      const p = pontos[v].clone().lerp(media, f * peso);
      if (noMeio?.has(v)) p.x = 0;
      novos.push(p);
    }
    let i = 0;
    for (const v of regiao.keys()) pontos[v].copy(novos[i++]);
  };
  for (let i = 0; i < vezes; i += 1) {
    passo(forca);
    passo(-forca * 1.06);
  }
}
