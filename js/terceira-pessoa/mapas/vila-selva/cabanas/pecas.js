import * as THREE from "three";
import { criarConstrutor } from "../../../menus/comum/construtor.js";

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _x = new THREE.Vector3();
const _y = new THREE.Vector3();
const _z = new THREE.Vector3();
const _m = new THREE.Matrix4();
const CIMA = new THREE.Vector3(0, 1, 0);

/** Matriz de uma peça que vai de `a` até `b`, com o comprimento no eixo X local. */
export function entre(a, b, torcao = 0, saida = new THREE.Matrix4()) {
  _a.fromArray(a);
  _b.fromArray(b);
  _x.subVectors(_b, _a).normalize();
  const ref = Math.abs(_x.y) > 0.95 ? new THREE.Vector3(0, 0, 1) : CIMA;
  _z.crossVectors(_x, ref).normalize();
  _y.crossVectors(_z, _x).normalize();
  saida.makeBasis(_x, _y, _z);
  if (torcao) saida.multiply(_m.makeRotationX(torcao));
  saida.setPosition(_a.add(_b).multiplyScalar(0.5));
  return saida;
}

export const comprimento = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);

/**
 * Lote de peças por material. `sombra(p, n)` devolve o escurecimento pré-calculado de cada
 * vértice.
 */
export function criarLote(s, { sombra = () => 1, simples = false } = {}) {
  const construtores = new Map();
  const obter = (nome) => {
    if (!construtores.has(nome)) construtores.set(nome, criarConstrutor({ extra: nome === "franja" || nome === "folhas" || nome === "casca" ? 2 : 0 }));
    return construtores.get(nome);
  };
  const v3 = new THREE.Vector3();
  const n3 = new THREE.Vector3();
  const nm = new THREE.Matrix3();

  const tomMadeira = (k = 1) => {
    const l = (0.78 + s() * 0.32) * k;
    const q = 0.94 + s() * 0.1;
    return [l * q, l, l * (2 - q) * 0.97];
  };

  /** Emite um polígono de cantos locais, com a normal dada e UV projetado. */
  function face(c, M, cantos, n, tom, uv) {
    nm.getNormalMatrix(M);
    n3.fromArray(n).applyMatrix3(nm).normalize();
    const nw = [n3.x, n3.y, n3.z];
    const ids = cantos.map((p) => {
      v3.fromArray(p).applyMatrix4(M);
      const pw = [v3.x, v3.y, v3.z];
      const o = sombra(pw, nw);
      return c.vertice(pw, nw, uv(p), [tom[0] * o, tom[1] * o, tom[2] * o]);
    });
    /* Mantém a ordem anti-horária vista de fora. */
    const [p0, p1, p2] = cantos;
    const e1 = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
    const e2 = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]];
    const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const fora = cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] >= 0;
    if (!fora) ids.reverse();
    for (let i = 1; i < ids.length - 1; i += 1) c.tri(ids[0], ids[i], ids[i + 1]);
  }

  /** Caixa com as quinas longas chanfradas. O veio corre em X. */
  function bloco(nome, M, lx, ly, lz, { tom = tomMadeira(), chanfro = 0.012, segmentos = 1, empeno = 0, escalaUv = nome === "madeiraSeca" ? 1.3 : 0.6 } = {}) {
    const c = obter(nome);
    const hx = lx / 2;
    const hy = ly / 2;
    const hz = lz / 2;
    const ch = simples ? 0 : Math.min(chanfro, hy * 0.45, hz * 0.45);
    const ou = s() * 7;
    const ov = s() * 7;
    const perfil = ch > 0
      ? [[hy, hz - ch], [hy - ch, hz], [-hy + ch, hz], [-hy, hz - ch], [-hy, -hz + ch], [-hy + ch, -hz], [hy - ch, -hz], [hy, -hz + ch]]
      : [[hy, hz], [-hy, hz], [-hy, -hz], [hy, -hz]];
    const segs = simples ? 1 : segmentos;
    const emp = simples ? 0 : empeno;
    const fase = s() * 6.28;
    const deforma = (x, y, z) => {
      if (!emp) return [x, y, z];
      const t = x / hx;
      return [x, y + Math.sin(t * 1.7 + fase) * emp, z + Math.cos(t * 1.3 + fase) * emp * 0.6];
    };
    for (let i = 0; i < perfil.length; i += 1) {
      const a = perfil[i];
      const b = perfil[(i + 1) % perfil.length];
      const dy = b[0] - a[0];
      const dz = b[1] - a[1];
      const l = Math.hypot(dy, dz);
      const n = [0, dz / l, -dy / l];
      const uv = (p) => [p[0] * escalaUv + ou, (Math.abs(n[1]) > Math.abs(n[2]) ? p[2] : p[1]) * escalaUv + ov];
      for (let k = 0; k < segs; k += 1) {
        const x0 = -hx + (lx * k) / segs;
        const x1 = x0 + lx / segs;
        face(c, M, [deforma(x0, a[0], a[1]), deforma(x1, a[0], a[1]), deforma(x1, b[0], b[1]), deforma(x0, b[0], b[1])], n, tom, uv);
      }
    }
    const uvTopo = (p) => [p[1] * 2 + ou, p[2] * 2 + ov];
    const ponta = [tom[0] * 0.8, tom[1] * 0.78, tom[2] * 0.76];
    face(c, M, perfil.map(([y, z]) => deforma(hx, y, z)), [1, 0, 0], ponta, uvTopo);
    face(c, M, perfil.map(([y, z]) => deforma(-hx, y, z)), [-1, 0, 0], ponta, uvTopo);
  }

  /** Tábua ou viga de `a` até `b`. */
  function viga(a, b, alt, larg, o = {}) {
    bloco(o.mat ?? "madeiraSeca", entre(a, b, o.torcao ?? 0), comprimento(a, b), alt, larg, { segmentos: 3, empeno: 0.006, ...o });
  }

  /** Tábua deitada ou em pé no próprio referencial da cabana. */
  function tabua(centro, dim, o = {}) {
    const M = new THREE.Matrix4();
    const [lx, ly, lz] = dim;
    let dims = dim;
    if (lz > lx && lz >= ly) {
      M.makeRotationY(Math.PI / 2);
      dims = [lz, ly, lx];
    } else if (ly > lx && ly >= lz) {
      M.makeRotationZ(Math.PI / 2);
      dims = [ly, lx, lz];
    }
    if (o.giro) M.premultiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...o.giro)));
    M.setPosition(...centro);
    bloco(o.mat ?? "madeiraSeca", M, ...dims, o);
  }

  /** Tora irregular de `a` até `b`. */
  function tora(a, b, r, o = {}) {
    const nome = o.mat ?? "madeiraSeca";
    const c = obter(nome);
    const L = comprimento(a, b);
    const lados = simples ? 5 : (o.lados ?? 8);
    const passos = simples ? 1 : Math.max(1, Math.min(6, Math.round(L / 0.8)));
    const M = entre(a, b, 0);
    nm.getNormalMatrix(M);
    const tom = o.tom ?? (nome === "madeiraSeca" ? tomMadeira() : [1, 1, 1]);
    const r1 = o.r1 ?? r * (0.88 + s() * 0.1);
    const fase = s() * 6.28;
    const ou = s() * 5;
    const inicio = c.total;
    const dobra = (s() - 0.5) * L * 0.02;
    const irregular = nome === "madeiraSeca" || nome === "casca";
    const aneis = [];
    for (let i = 0; i <= passos; i += 1) {
      const t = i / passos;
      const x = -L / 2 + L * t;
      const rr = (r + (r1 - r) * t) * (irregular ? 1 + Math.sin(t * 9 + fase) * 0.04 : 1);
      const oy = Math.sin(t * Math.PI) * dobra;
      const anel = [];
      for (let j = 0; j <= lados; j += 1) {
        const ang = (j / lados) * Math.PI * 2;
        const cy = Math.cos(ang);
        const cz = Math.sin(ang);
        const rj = rr * (irregular ? 1 + Math.sin(ang * 3 + fase) * 0.05 : 1);
        v3.set(x, cy * rj + oy, cz * rj).applyMatrix4(M);
        n3.set(0, cy, cz).applyMatrix3(nm).normalize();
        const p = [v3.x, v3.y, v3.z];
        const n = [n3.x, n3.y, n3.z];
        anel.push(p);
        const q = sombra(p, n);
        const uv = nome === "madeiraSeca" ? [x * 1.3 + ou, (j / lados) * Math.PI * 2 * r * 1.3] : [j / lados, x * (o.escalaUv ?? 1.2)];
        c.vertice(p, n, uv, [tom[0] * q, tom[1] * q, tom[2] * q], o.vento ? [o.vento * t, (p[0] * 0.3 + p[2] * 0.7) % 1] : null);
      }
      aneis.push(anel);
      if (i > 0) {
        const w = lados + 1;
        for (let j = 0; j < lados; j += 1) {
          const p0 = inicio + (i - 1) * w + j;
          c.quad(p0, p0 + 1, p0 + w + 1, p0 + w);
        }
      }
    }
    for (const [k, sinal] of [[0, -1], [passos, 1]]) {
      n3.set(sinal, 0, 0).applyMatrix3(nm).normalize();
      const n = [n3.x, n3.y, n3.z];
      const anel = aneis[k];
      const ids = anel.slice(0, lados).map((p, j) => {
        const q = sombra(p, n) * 0.8;
        const ang = (j / lados) * Math.PI * 2;
        return c.vertice(p, n, [0.5 + Math.cos(ang) * 0.2, 0.5 + Math.sin(ang) * 0.2], [tom[0] * q, tom[1] * q, tom[2] * q]);
      });
      if (sinal < 0) ids.reverse();
      for (let j = 1; j < lados - 1; j += 1) c.tri(ids[0], ids[j], ids[j + 1]);
    }
  }

  function poste(x, z, y0, y1, r, o = {}) {
    const d = o.torto ?? 0.03;
    tora([x, y0, z], [x + (s() - 0.5) * d, y1, z + (s() - 0.5) * d], r, o);
  }

  /** Amarração de corda em volta de uma peça, no ponto `p`, ao longo do eixo `eixo`. */
  function amarra(p, eixo, r, voltas = 3) {
    if (simples) return;
    const c = obter("corda");
    const E = new THREE.Vector3(...eixo).normalize();
    const ref = Math.abs(E.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : CIMA;
    const U = new THREE.Vector3().crossVectors(E, ref).normalize();
    const V = new THREE.Vector3().crossVectors(E, U);
    const P = new THREE.Vector3(...p);
    const pontos = [];
    const passos = voltas * 8;
    const fio = 0.014;
    for (let i = 0; i <= passos; i += 1) {
      const t = i / passos;
      const ang = t * voltas * Math.PI * 2;
      const q = P.clone().addScaledVector(E, (t - 0.5) * voltas * fio * 2.1)
        .addScaledVector(U, Math.cos(ang) * r).addScaledVector(V, Math.sin(ang) * r);
      pontos.push([q.x, q.y, q.z]);
    }
    const o = sombra(p, [0, 1, 0]);
    c.tubo(pontos, pontos.map(() => fio), 4, { k: [0.9 * o, 0.85 * o, 0.75 * o], escalaUv: 6 });
  }

  /** Sólido de revolução. `perfil` é uma lista de [raio, altura]. */
  function torno(nome, centro, perfil, o = {}) {
    const c = obter(nome);
    const lados = simples ? 6 : (o.lados ?? 12);
    const tom = o.tom ?? [1, 1, 1];
    const [cx, cy, cz] = centro;
    const M = new THREE.Matrix4();
    if (o.giro) M.makeRotationFromEuler(new THREE.Euler(...o.giro));
    M.setPosition(cx, cy, cz);
    nm.getNormalMatrix(M);
    const esc = o.escala ?? [1, 1, 1];
    const hMax = Math.max(...perfil.map((p) => p[1])) || 1;
    const escalaUv = o.escalaUv ?? 1;
    const inicio = c.total;
    let arco = 0;
    perfil.forEach(([r, h], i) => {
      const a = perfil[Math.max(0, i - 1)];
      const b = perfil[Math.min(perfil.length - 1, i + 1)];
      if (i > 0) arco += Math.hypot(r - perfil[i - 1][0], h - perfil[i - 1][1]);
      const dr = b[0] - a[0];
      const dh = b[1] - a[1];
      const l = Math.hypot(dr, dh) || 1;
      const nr = dh / l;
      const ny = -dr / l;
      for (let j = 0; j <= lados; j += 1) {
        const ang = (j / lados) * Math.PI * 2;
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        v3.set(ca * r * esc[0], h * esc[1], sa * r * esc[2]).applyMatrix4(M);
        n3.set((ca * nr) / esc[0], ny / esc[1], (sa * nr) / esc[2]).applyMatrix3(nm).normalize();
        const p = [v3.x, v3.y, v3.z];
        const n = [n3.x, n3.y, n3.z];
        const q = sombra(p, n) * (i > 0 && r < perfil[i - 1][0] - 1e-3 && dh < 0 ? 0.5 : 1);
        const uv = nome === "barro" ? [j / lados, h / hMax] : [(j / lados) * escalaUv * 2, arco * escalaUv * 2];
        c.vertice(p, n, uv, [tom[0] * q, tom[1] * q, tom[2] * q]);
      }
      if (i > 0) {
        const w = lados + 1;
        for (let j = 0; j < lados; j += 1) {
          const p0 = inicio + (i - 1) * w + j;
          c.quad(p0, p0 + w, p0 + w + 1, p0 + 1);
        }
      }
    });
  }

  function montar(materiais, { profundidades = {}, sombra: projeta = true, nome = "" } = {}) {
    const grupo = new THREE.Group();
    grupo.name = nome;
    for (const [chave, c] of construtores) {
      if (!c.total) continue;
      const geo = c.geometria("aVento");
      const o = new THREE.Mesh(geo, materiais[chave]);
      o.name = chave;
      o.castShadow = projeta && chave !== "chama";
      o.receiveShadow = chave !== "chama";
      if (profundidades[chave]) o.customDepthMaterial = profundidades[chave];
      o.matrixAutoUpdate = false;
      grupo.add(o);
    }
    return grupo;
  }

  return { obter, face, bloco, viga, tabua, tora, poste, amarra, torno, montar, sombra, tomMadeira, simples, s };
}
