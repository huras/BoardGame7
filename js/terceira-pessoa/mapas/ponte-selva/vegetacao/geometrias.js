/** Geometrias da vegetação da selva. Todas levam `aVento` (peso do balanço e fase). */
import { criarConstrutor } from "../../../menus/comum/construtor.js";
import { criarSorteio, misturar, suave } from "../../../menus/comum/ruido.js";

const VOLTA = Math.PI * 2;
const norm = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const soma = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const novo = () => criarConstrutor({ extra: 2 });
const fim = (c) => c.geometria("aVento");

/** Cartão de folhas com normal esférica a partir do centro da copa. */
export function cartao(c, centro, tamanho, s, centroCopa, raioCopa, altura) {
  const n = norm([s() - 0.5, s() * 0.9 - 0.25, s() - 0.5]);
  const ref = Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const t = norm(cruz(n, ref));
  const b = cruz(n, t);
  const h = tamanho / 2;
  const fase = s();
  const tom = 0.8 + s() * 0.35;
  const ids = [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]].map(([i, j, u, v]) => {
    const p = soma(soma(centro, t, i * h), b, j * h);
    const rel = [p[0] - centroCopa[0], p[1] - centroCopa[1], p[2] - centroCopa[2]];
    const d = Math.hypot(...rel) / raioCopa;
    const ao = (0.4 + 0.6 * suave(0.2, 1.05, d)) * (0.72 + 0.28 * suave(-1, 1, rel[1] / raioCopa)) * tom;
    return c.vertice(p, norm([rel[0], rel[1] + raioCopa * 0.3, rel[2]]), [u, v], [ao, ao, ao], [suave(0, altura, p[1]), fase]);
  });
  c.quad(...ids);
}

/**
 * Folha ou fronde curva saindo de `base` na direção `ang`.
 * @param {{ comp: number, larg: number, subida: number, queda: number, passos?: number, dobra?: number, tom?: number, vento?: number }} o
 */
function fronde(c, base, ang, s, { comp, larg, subida, queda, passos = 6, dobra = 0.15, tom = 1, vento = 1, colunas = 2 }) {
  const dir = [Math.cos(ang), 0, Math.sin(ang)];
  const lado = [-dir[2], 0, dir[0]];
  const fase = s();
  let ant = null;
  for (let i = 0; i <= passos; i += 1) {
    const t = i / passos;
    const r = comp * t;
    const y = comp * (subida * t - queda * t * t);
    const centro = [base[0] + dir[0] * r, base[1] + y, base[2] + dir[2] * r];
    const incl = subida - 2 * queda * t;
    const n = norm([-dir[0] * incl, 1, -dir[2] * incl]);
    const linha = [];
    for (let k = 0; k <= colunas; k += 1) {
      const u = k / colunas;
      const o = (u - 0.5) * larg;
      const p = soma(centro, lado, o);
      p[1] -= Math.abs(o) * dobra;
      const ao = tom * (0.55 + 0.45 * suave(0, 0.6, t));
      linha.push(c.vertice(p, norm(soma(n, lado, (u - 0.5) * 0.6)), [u, t], [ao, ao, ao], [t * vento, fase]));
    }
    if (ant) for (let k = 0; k < colunas; k += 1) c.quad(ant[k], ant[k + 1], linha[k + 1], linha[k]);
    ant = linha;
  }
}

/** Árvore alta da selva com raízes tabulares e copa em camadas. */
export function geometriaArvoreSelva({ semente, altura = 14, largura = 4.5, nivel = 0 }) {
  const s = criarSorteio(semente);
  const tronco = novo();
  const folhas = novo();
  const vento = (t, p) => [suave(0, altura, p[1]) * 0.4, 0.2];
  const casca = (t) => { const v = 0.55 + t * 0.4; return [v, v, v]; };
  const raio = altura * 0.035;
  const n = nivel === 0 ? 10 : 4;
  const fuste = [];
  const raios = [];
  const curva = s() * VOLTA;
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    fuste.push([Math.cos(curva) * Math.sin(t * 2.4) * altura * 0.03, -0.8 + t * altura * 0.8, Math.sin(curva) * Math.sin(t * 2.4) * altura * 0.03]);
    raios.push(raio * (1 - t * 0.55));
  }
  tronco.tubo(fuste, raios, nivel === 0 ? 12 : 5, {
    k: casca, e: vento, escalaUv: 0.5,
    deformar: nivel === 0 ? (a, t) => 1 + (1 - suave(0, 0.18, t)) * (0.5 + 0.9 * Math.max(0, Math.cos(a * 5 + semente)) ** 3) : null,
  });

  const centro = [0, altura * 0.8, 0];
  const lobos = nivel === 0 ? 8 : 6;
  const centros = [];
  for (let i = 0; i < lobos; i += 1) {
    const a = (i / lobos) * VOLTA + s() * 0.6;
    const o = i === 0 ? 0 : largura * (0.45 + s() * 0.3);
    const c = [Math.cos(a) * o, altura * (i === 0 ? 0.9 : 0.7 + s() * 0.15), Math.sin(a) * o];
    centros.push(c);
    if (i > 0 && (nivel === 0 || i < 3)) {
      const y0 = altura * (0.5 + s() * 0.15);
      const meio = [c[0] * 0.45, misturar(y0, c[1], 0.55), c[2] * 0.45];
      tronco.tubo([[0, y0, 0], meio, c], [raio * 0.5, raio * 0.3, raio * 0.1], nivel === 0 ? 6 : 3, { k: casca, e: vento, escalaUv: 0.5 });
    }
  }
  const rLobo = largura * 0.55;
  const porLobo = nivel === 0 ? 36 : 12;
  for (const c of centros) {
    for (let i = 0; i < porLobo; i += 1) {
      const u = s() * VOLTA;
      const v = Math.acos(2 * s() - 1);
      const d = rLobo * (0.35 + 0.65 * Math.sqrt(s()));
      const p = [c[0] + Math.sin(v) * Math.cos(u) * d, c[1] + Math.cos(v) * d * 0.7, c[2] + Math.sin(v) * Math.sin(u) * d];
      cartao(folhas, p, rLobo * (nivel === 0 ? 0.75 + s() * 0.4 : 1.05 + s() * 0.35), s, centro, largura * 1.25, altura);
    }
  }
  /* Galhos baixos com folhas quebram a linha do tronco. */
  if (nivel === 0) {
    for (let i = 0; i < 4; i += 1) {
      const a = s() * VOLTA;
      const y = altura * (0.32 + s() * 0.18);
      const o = largura * 0.5;
      const c = [Math.cos(a) * o, y + 0.8, Math.sin(a) * o];
      tronco.tubo([[0, y, 0], c], [raio * 0.25, raio * 0.06], 4, { k: casca, e: vento, escalaUv: 0.5 });
      for (let k = 0; k < 8; k += 1) {
        const p = [c[0] + (s() - 0.5) * 1.6, c[1] + (s() - 0.5) * 1, c[2] + (s() - 0.5) * 1.6];
        cartao(folhas, p, 1.1 + s() * 0.5, s, c, 1.2, altura);
      }
    }
  }
  return { tronco: fim(tronco), folhas: fim(folhas), galhos: centros };
}

/** Palmeira de tronco curvo e coroa de frondes. */
export function geometriaPalmeira({ semente, altura = 8, nivel = 0 }) {
  const s = criarSorteio(semente);
  const tronco = novo();
  const folhas = novo();
  const inclina = 0.6 + s() * 1.2;
  const n = nivel === 0 ? 12 : 4;
  const pts = [];
  const raios = [];
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    pts.push([inclina * t * t, -0.4 + t * (altura + 0.4), 0]);
    raios.push(misturar(0.2, 0.12, t) * (i === 0 ? 1.3 : 1));
  }
  tronco.tubo(pts, raios, nivel === 0 ? 8 : 4, { k: (t) => { const v = 0.6 + t * 0.35; return [v, v, v]; }, e: (t) => [t * 0.5, 0.4], escalaUv: 1 });
  const topo = pts[n];
  const quantas = nivel === 0 ? 13 : 7;
  for (let i = 0; i < quantas; i += 1) {
    const a = (i / quantas) * VOLTA + s() * 0.3;
    const alta = i % 3 === 0;
    fronde(folhas, topo, a, s, {
      comp: 2.8 + s() * 0.8, larg: 1.1, subida: alta ? 0.9 : 0.45 + s() * 0.2, queda: 0.9 + s() * 0.3,
      passos: nivel === 0 ? 7 : 3, colunas: nivel === 0 ? 2 : 1, dobra: 0.3, tom: 0.85 + s() * 0.25, vento: 1.4,
    });
  }
  return { tronco: fim(tronco), folhas: fim(folhas) };
}

/** Touceira de samambaia. */
export function geometriaSamambaia({ semente, tamanho = 1, nivel = 0 }) {
  const s = criarSorteio(semente);
  const c = novo();
  const n = nivel === 0 ? 11 : 6;
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * VOLTA + s() * 0.4;
    fronde(c, [0, 0.02, 0], a, s, {
      comp: tamanho * (0.8 + s() * 0.4), larg: tamanho * 0.42, subida: 0.9 + s() * 0.4, queda: 1.1 + s() * 0.3,
      passos: nivel === 0 ? 5 : 2, colunas: nivel === 0 ? 2 : 1, dobra: 0.2, tom: 0.8 + s() * 0.3,
    });
  }
  return fim(c);
}

/** Planta de folhas largas sobre hastes. */
export function geometriaFolhaLarga({ semente, altura = 1.2, nivel = 0 }) {
  const s = criarSorteio(semente);
  const c = novo();
  const n = nivel === 0 ? 7 : 4;
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * VOLTA + s() * 0.5;
    const h = altura * (0.5 + s() * 0.5);
    const o = 0.15 + s() * 0.25;
    const base = [Math.cos(a) * o, h, Math.sin(a) * o];
    /* Haste feita com a nervura central da textura. */
    const fase = s();
    const lado = [-Math.sin(a) * 0.012, 0, Math.cos(a) * 0.012];
    const ids = [[0, -0.05, 0, -1], [0, -0.05, 0, 1], [...base, 1], [...base, -1]].map(([x, y, z, k]) =>
      c.vertice([x + lado[0] * k, y, z + lado[2] * k], [Math.cos(a), 0.3, Math.sin(a)], [0.5 + k * 0.01, 0.3], [0.6, 0.6, 0.6], [y > 0.1 ? 0.4 : 0, fase]));
    c.quad(...ids);
    fronde(c, base, a, s, { comp: 0.7 + s() * 0.35, larg: 0.5 + s() * 0.15, subida: 0.5 + s() * 0.4, queda: 0.9, passos: nivel === 0 ? 4 : 2, colunas: nivel === 0 ? 2 : 1, dobra: 0.25, tom: 0.8 + s() * 0.3 });
  }
  return fim(c);
}

/** Cipó pendurado, com folhas ao longo. A origem é o ponto de fixação. */
export function geometriaCipo({ semente, comprimento = 5, nivel = 0 }) {
  const s = criarSorteio(semente);
  const caule = novo();
  const folhas = novo();
  const n = nivel === 0 ? 10 : 4;
  const fase = s();
  const pts = [];
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    pts.push([Math.sin(t * 3 + semente) * 0.15 * t, -t * comprimento, Math.cos(t * 2.2 + semente) * 0.12 * t]);
  }
  caule.tubo(pts, pts.map((_, i) => misturar(0.035, 0.015, i / n)), 3, { k: [0.8, 1.0, 0.6], e: (t) => [t * 1.5, fase] });
  const quantas = nivel === 0 ? Math.round(comprimento * 9) : Math.round(comprimento * 3);
  for (let i = 0; i < quantas; i += 1) {
    const t = s();
    const k = Math.min(n, Math.round(t * n));
    const a = s() * VOLTA;
    const tam = (nivel === 0 ? 0.28 : 0.5) * (0.7 + s() * 0.6);
    const base = pts[k];
    const dir = norm([Math.cos(a), -0.6, Math.sin(a)]);
    const lado = [-Math.sin(a), 0, Math.cos(a)];
    const ponta = soma(base, dir, tam);
    const nn = norm([Math.cos(a), 0.5, Math.sin(a)]);
    const tom = 0.7 + s() * 0.4;
    const ids = [[base, -1, 0], [base, 1, 0], [ponta, 1, 1], [ponta, -1, 1]].map(([p, l, v]) =>
      folhas.vertice(soma(p, lado, l * tam * 0.35), nn, [l < 0 ? 0 : 1, v], [tom, tom, tom], [t * 1.5, fase]));
    folhas.quad(...ids);
  }
  return { caule: fim(caule), folhas: fim(folhas) };
}

/** Moita que cresce agarrada à parede do cânion. */
export function geometriaMoita({ semente, raio = 1.5, nivel = 0 }) {
  const s = criarSorteio(semente);
  const c = novo();
  const centro = [0, raio * 0.3, 0];
  const n = nivel === 0 ? 22 : 9;
  for (let i = 0; i < n; i += 1) {
    const u = s() * VOLTA;
    const v = Math.acos(1 - s() * 1.5);
    const d = raio * (0.3 + 0.6 * s());
    const p = [Math.sin(v) * Math.cos(u) * d, centro[1] + Math.cos(v) * d * 0.7, Math.sin(v) * Math.sin(u) * d];
    cartao(c, p, raio * (nivel === 0 ? 0.9 + s() * 0.4 : 1.3 + s() * 0.3), s, centro, raio * 1.2, raio * 1.5);
  }
  return fim(c);
}

/** Tufo de capim rasteiro. */
export function geometriaCapim({ semente }) {
  const s = criarSorteio(semente);
  const c = novo();
  for (let i = 0; i < 9; i += 1) {
    const a = s() * VOLTA;
    const o = s() * 0.15;
    const h = 0.18 + s() * 0.25;
    const base = [Math.cos(a) * o, -0.02, Math.sin(a) * o];
    const lado = [-Math.sin(a) * 0.015, 0, Math.cos(a) * 0.015];
    const ponta = [base[0] + Math.cos(a) * h * 0.5, h, base[2] + Math.sin(a) * h * 0.5];
    const n = norm([Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3]);
    const fase = s();
    const v0 = c.vertice(soma(base, lado, -1), n, [0.49, 0.2], [0.5, 0.5, 0.5], [0, fase]);
    const v1 = c.vertice(soma(base, lado, 1), n, [0.51, 0.2], [0.5, 0.5, 0.5], [0, fase]);
    const v2 = c.vertice(ponta, n, [0.5, 0.8], [1.1, 1.1, 1], [0.6, fase]);
    c.tri(v0, v1, v2);
  }
  return fim(c);
}

/** Impostor distante: dois cartões cruzados. */
export function geometriaImpostor({ altura = 14, largura = 6 }) {
  const c = novo();
  for (let k = 0; k < 2; k += 1) {
    const a = (k * Math.PI) / 2;
    const dx = Math.cos(a) * largura;
    const dz = Math.sin(a) * largura;
    const ids = [[-1, 0, 0, 0], [1, 0, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]].map(([u, v, tu, tv]) =>
      c.vertice([dx * u, v * altura, dz * u], norm([dx * u, 2 + v * 4, dz * u + 0.5]), [tu, tv], v ? [1.05, 1.05, 1.05] : [0.6, 0.6, 0.6], [v * 0.3, 0.5]));
    c.quad(...ids);
  }
  return fim(c);
}
