/**
 * Tanga contínua: uma faixa só de tecido que desce pela frente do quadril, passa por baixo da
 * virilha e sobe pelas costas, assentada sobre a pele do corpo.
 */
import * as THREE from "three";
import { misturarPesos } from "./peca-vestida.js";

const { lerp, smoothstep, clamp } = THREE.MathUtils;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/** Passa parte do peso do quadril para as coxas, para o tecido ir junto no agachar. */
function seguirCoxas(pesos, corpo, baixo) {
  if (baixo <= 0) return pesos;
  const hips = corpo.indice.get("Hips");
  const esq = corpo.indice.get("LeftUpLeg");
  const dir = corpo.indice.get("RightUpLeg");
  const mapa = new Map(pesos);
  const h = mapa.get(hips) ?? 0;
  const tira = h * 0.84 * baixo;
  if (tira <= 1e-5) return pesos;
  mapa.set(hips, h - tira);
  const e = mapa.get(esq) ?? 0;
  const d = mapa.get(dir) ?? 0;
  const soma = e + d;
  if (soma < 1e-5) {
    mapa.set(esq, e + tira * 0.5);
    mapa.set(dir, d + tira * 0.5);
  } else {
    mapa.set(esq, e + tira * (e / soma));
    mapa.set(dir, d + tira * (d / soma));
  }
  return [...mapa];
}

/** Pesos da pele mais perto do ponto, para o tecido acompanhar o corpo. */
function pesosNaPele(corpo, p, pele) {
  let melhor = pele[0];
  let dist = Infinity;
  for (const i of pele) {
    const d = corpo.pontos[i].distanceToSquared(p);
    if (d < dist) {
      dist = d;
      melhor = i;
    }
  }
  return corpo.pesos[melhor];
}

/** Vértices do quadril e das coxas, para a busca de pesos ficar só nessa região. */
function indicesDoQuadril(corpo) {
  const pele = [];
  for (let i = 0; i < corpo.pontos.length; i += 1) {
    const p = corpo.pontos[i];
    if (p.y >= 0.66 && p.y <= 1.06 && Math.abs(p.x) <= 0.24) pele.push(i);
  }
  return pele;
}

/** Consulta da pele do quadril com raios em qualquer direção. */
function criarConsultaQuadril(corpo) {
  const P = corpo.pontos;
  const idx = corpo.indices;
  const FAIXA = 0.01;
  const colunas = new Map();
  const ehBraco = (n) => /Arm|Hand/.test(n);
  for (let i = 0; i < idx.length; i += 3) {
    const a = P[idx[i]];
    const b = P[idx[i + 1]];
    const c = P[idx[i + 2]];
    if (a.y < 0.68 || a.y > 1.06 || Math.abs(a.x) > 0.24) continue;
    if (corpo.pesoDe(corpo.pesos[idx[i]], ehBraco) > 0.3) continue;
    const c0 = Math.floor(Math.min(a.x, b.x, c.x) / FAIXA);
    const c1 = Math.floor(Math.max(a.x, b.x, c.x) / FAIXA);
    for (let k = c0; k <= c1; k += 1) {
      if (!colunas.has(k)) colunas.set(k, []);
      colunas.get(k).push(i);
    }
  }
  const raio = new THREE.Ray();
  const toque = new THREE.Vector3();
  const bar = new THREE.Vector3();
  /** Primeiro ponto da pele atingido por um raio que corre no plano YZ de `x`. */
  return (x, y, z, dy, dz) => {
    const lista = colunas.get(Math.floor(x / FAIXA));
    if (!lista) return null;
    raio.origin.set(x, y, z);
    raio.direction.set(0, dy, dz).normalize();
    const ry = raio.direction.y;
    const rz = raio.direction.z;
    let melhor = -1;
    let dist = Infinity;
    const ponto = new THREE.Vector3();
    for (const i of lista) {
      const pa = P[idx[i]];
      const pb = P[idx[i + 1]];
      const pc = P[idx[i + 2]];
      /* Descarta triângulos longe da linha do raio no plano YZ. */
      const la = (pa.y - y) * rz - (pa.z - z) * ry;
      const lb = (pb.y - y) * rz - (pb.z - z) * ry;
      const lc = (pc.y - y) * rz - (pc.z - z) * ry;
      if ((la > 0 && lb > 0 && lc > 0) || (la < 0 && lb < 0 && lc < 0)) continue;
      if (!raio.intersectTriangle(pa, pb, pc, false, toque)) continue;
      const d = toque.distanceToSquared(raio.origin);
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
    THREE.Triangle.getBarycoord(ponto, P[a], P[b], P[c], bar);
    const N = corpo.normais;
    const normal = new THREE.Vector3().addScaledVector(N[a], bar.x).addScaledVector(N[b], bar.y).addScaledVector(N[c], bar.z).normalize();
    const pesos = misturarPesos(misturarPesos(corpo.pesos[a], corpo.pesos[b], bar.y / Math.max(1e-6, bar.x + bar.y)), corpo.pesos[c], bar.z);
    return { ponto, normal, pesos, r: Math.sqrt(dist) };
  };
}

/**
 * Grade de pontos da tanga sobre o corpo.
 * @param {ReturnType<typeof import("./peca-vestida.js").lerCorpo>} corpo
 * @param {{
 *   topoFrente: (x: number) => number,
 *   topoCostas: (x: number) => number,
 *   frente: number, costas: number, gancho: number,
 *   colunas?: number, linhas?: number, folga?: number, curvaFrente?: number, curvaCostas?: number,
 * }} medidas larguras são meias larguras no alto da frente, no alto das costas e sob a virilha
 * @returns {{ p: THREE.Vector3, normal: THREE.Vector3, pesos: [number, number][], t: number }[][]}
 *   linhas da frente para as costas; `t` vai de 0 (alto da frente) a 1 (fundo) e a 2 (alto das costas)
 */
export function gradeDaTanga(corpo, { topoFrente, topoCostas, frente, costas, gancho, colunas = 20, linhas = 56, folga = 0.003, curvaFrente = 1.4, curvaCostas = 1.5 }) {
  gancho = Math.max(gancho, 0.032);
  const tocar = criarConsultaQuadril(corpo);
  const pele = indicesDoQuadril(corpo);
  /* Eixo dentro da bacia, em volta do qual a faixa gira da frente para as costas. */
  const eixo = { y: 0.87, z: -0.01 };
  const raioEm = (x, a) => tocar(x, eixo.y, eixo.z, Math.sin(a), Math.cos(a));
  const anguloDe = (x, y, sentido) => {
    const t = tocar(x, y, sentido * 0.4, 0, -sentido);
    const z = t ? t.ponto.z : sentido * 0.08;
    let a = Math.atan2(y - eixo.y, z - eixo.z);
    if (sentido < 0 && a > 0) a -= Math.PI * 2;
    return a;
  };
  const MEIO = 0.0003;
  const aFundo = -Math.PI / 2;

  /* Linha do meio, medida em comprimento para as linhas da grade ficarem espaçadas por igual. */
  const meio = [];
  const inicio = anguloDe(MEIO, topoFrente(MEIO), 1);
  const fim = anguloDe(MEIO, topoCostas(MEIO), -1);
  const passos = 160;
  for (let k = 0; k <= passos; k += 1) {
    const a = lerp(inicio, fim, k / passos);
    const toque = raioEm(MEIO, a);
    if (!toque) continue;
    const ultimo = meio[meio.length - 1];
    meio.push({ a, toque, s: ultimo ? ultimo.s + toque.ponto.distanceTo(ultimo.toque.ponto) : 0 });
  }
  const sFundo = meio.reduce((m, q) => (Math.abs(q.a - aFundo) < Math.abs(m.a - aFundo) ? q : m)).s;
  const total = meio[meio.length - 1].s;
  const noMeio = (t) => {
    const s = t <= 1 ? sFundo * t : lerp(sFundo, total, t - 1);
    let k = 1;
    while (k < meio.length - 1 && meio[k].s < s) k += 1;
    const p = meio[k - 1];
    const q = meio[k];
    const u = clamp((s - p.s) / Math.max(1e-9, q.s - p.s), 0, 1);
    const a = lerp(p.a, q.a, u);
    return { a, toque: raioEm(MEIO, a) ?? q.toque };
  };

  const meiaEm = (t) => {
    if (t <= 1) return lerp(frente, gancho, 1 - (1 - t) ** curvaFrente);
    return lerp(gancho, costas, (t - 1) ** curvaCostas);
  };

  /* Cada coluna percorre o próprio arco, do alto da frente ao alto das costas. */
  const arcos = [];
  for (let i = 0; i <= colunas; i += 1) {
    const l = (i / colunas) * 2 - 1;
    const xf = Math.max(MEIO, Math.abs(l * frente));
    const xc = Math.max(MEIO, Math.abs(l * costas));
    arcos.push({ l, d0: anguloDe(xf, topoFrente(xf), 1) - inicio, d1: anguloDe(xc, topoCostas(xc), -1) - fim });
  }

  const estacoes = [];
  for (let j = 0; j <= linhas; j += 1) {
    const t = (j / linhas) * 2;
    const centro = noMeio(t);
    /* Sob a virilha a faixa cabe no vão entre as coxas. */
    const perto = 1 - smoothstep(Math.abs(t - 1), 0.15, 0.5);
    let meia = meiaEm(t);
    if (perto > 0) {
      let cabe = 0.004;
      for (let x = 0.004; x <= meia; x += 0.002) {
        const toque = raioEm(x, centro.a);
        if (!toque || toque.r > centro.toque.r + 0.004) break;
        cabe = x;
      }
      meia = lerp(meia, Math.min(meia, Math.max(cabe + 0.003, 0.012)), perto);
    }
    estacoes.push({ t, centro, perto, meia });
  }
  for (let v = 0; v < 6; v += 1) {
    for (let j = 1; j < linhas; j += 1) {
      estacoes[j].meia = lerp(estacoes[j].meia, (estacoes[j - 1].meia + estacoes[j + 1].meia) / 2, 0.5);
    }
  }

  const grade = estacoes.map(({ t, centro, perto, meia }) => {
    const linha = [];
    for (let i = 0; i <= colunas; i += 1) {
      const { l, d0, d1 } = arcos[i];
      const a = centro.a + (t <= 1 ? d0 * (1 - t) : d1 * (t - 1));
      const x = l * meia;
      const xr = Math.abs(x) < MEIO ? MEIO : x;
      let toque = raioEm(xr, a);
      const limite = centro.toque.r + lerp(0.2, 0.002, perto);
      if (!toque || toque.r > limite) {
        const r = Math.min(toque?.r ?? centro.toque.r, limite);
        toque = { ...(toque ?? centro.toque), r, pesos: centro.toque.pesos };
      }
      linha.push({ toque, a, t, x });
    }
    return linha;
  });

  /* O tecido fica esticado: não afunda nas dobras da pele. */
  const raio = grade.map((linha) => linha.map((c) => c.toque.r));
  const base = raio.map((l) => [...l]);
  for (let v = 0; v < 10; v += 1) {
    for (let j = 0; j <= linhas; j += 1) {
      for (let i = 0; i <= colunas; i += 1) {
        let soma = 0;
        let n = 0;
        for (const [dj, di] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          const r = raio[j + dj]?.[i + di];
          if (r === undefined) continue;
          soma += r;
          n += 1;
        }
        raio[j][i] = clamp(lerp(raio[j][i], soma / n, 0.5), base[j][i], base[j][i] + 0.006);
      }
    }
  }

  const pontos = grade.map((linha, j) => linha.map((c, i) => {
    const r = raio[j][i];
    return V(c.x, eixo.y + Math.sin(c.a) * r, eixo.z + Math.cos(c.a) * r);
  }));

  const quadril = corpo.porNome([["Hips", 1]]);
  return grade.map((linha, j) => linha.map((c, i) => {
    const p = pontos[j][i];
    const u = pontos[j][Math.min(colunas, i + 1)].clone().sub(pontos[j][Math.max(0, i - 1)]);
    const w = pontos[Math.min(linhas, j + 1)][i].clone().sub(pontos[Math.max(0, j - 1)][i]);
    const fora = V(0, Math.sin(c.a), Math.cos(c.a));
    const normal = new THREE.Vector3().crossVectors(u, w).normalize();
    if (normal.dot(fora) < 0) normal.negate();
    normal.lerp(fora, 0.35).normalize();
    /* A borda encosta mais na pele; o meio fica um pouco solto. */
    const borda = Math.min(i, colunas - i, j, linhas - j);
    const cintura = c.t <= 1 ? 1 - c.t : c.t - 1;
    const baixo = 1 - cintura;
    const d = folga * lerp(0.55, 1, smoothstep(borda, 0, 2)) + 0.0065 * baixo;
    const preso = 0.18 * cintura * cintura;
    const q = p.clone().addScaledVector(normal, d);
    return {
      p: q,
      normal,
      pesos: seguirCoxas(misturarPesos(pesosNaPele(corpo, q, pele), quadril, preso), corpo, baixo * baixo),
      t: c.t,
    };
  }));
}

/** Monta a grade da tanga numa peça, com a borda dobrada para dentro. */
export function montarTanga(peca, grade, espessura = 0.002) {
  const linhas = grade.length - 1;
  const colunas = grade[0].length - 1;
  const ids = grade.map((linha) => linha.map((c) => peca.vertice(c.p, c.pesos)));
  for (let j = 0; j < linhas; j += 1) {
    for (let i = 0; i < colunas; i += 1) {
      const a = ids[j][i];
      const b = ids[j][i + 1];
      const c = ids[j + 1][i];
      const d = ids[j + 1][i + 1];
      const n = new THREE.Vector3().crossVectors(peca.pontos[b].clone().sub(peca.pontos[a]), peca.pontos[c].clone().sub(peca.pontos[a]));
      if (n.dot(grade[j][i].normal) >= 0) {
        peca.tri(a, b, c);
        peca.tri(b, d, c);
      } else {
        peca.tri(a, c, b);
        peca.tri(b, c, d);
      }
    }
  }
  const contorno = [];
  for (let i = 0; i < colunas; i += 1) contorno.push([0, i]);
  for (let j = 0; j < linhas; j += 1) contorno.push([j, colunas]);
  for (let i = colunas; i > 0; i -= 1) contorno.push([linhas, i]);
  for (let j = linhas; j > 0; j -= 1) contorno.push([j, 0]);
  const dentro = contorno.map(([j, i]) => {
    const c = grade[j][i];
    return peca.vertice(c.p.clone().addScaledVector(c.normal, -espessura), c.pesos);
  });
  peca.ligar(contorno.map(([j, i]) => ids[j][i]), dentro);
  return ids;
}
