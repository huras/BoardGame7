import { criarConstrutor } from "./construtor.js";
import { criarSorteio, suave } from "./ruido.js";

const norm = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

/** Cartão de folhas orientado quase na horizontal, típico da copa achatada da acácia. */
export function cartao(c, centro, tamanho, s, centroCopa, raio, alturaTotal, { achatado = 0.6, tom = 1 } = {}) {
  const n = norm([(s() - 0.5) * (1 - achatado) * 2, 0.4 + s() * achatado, (s() - 0.5) * (1 - achatado) * 2]);
  const ref = Math.abs(n[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0];
  const t = norm([n[1] * ref[2] - n[2] * ref[1], n[2] * ref[0] - n[0] * ref[2], n[0] * ref[1] - n[1] * ref[0]]);
  const b = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]];
  const h = tamanho / 2;
  const fase = s();
  const k0 = tom * (0.8 + s() * 0.4);
  const ids = [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]].map(([i, j, u, v]) => {
    const p = [0, 1, 2].map((q) => centro[q] + (t[q] * i + b[q] * j) * h);
    const rel = [p[0] - centroCopa[0], p[1] - centroCopa[1], p[2] - centroCopa[2]];
    const nn = norm([rel[0], rel[1] * 2 + raio * 0.4, rel[2]]);
    const ao = k0 * (0.45 + 0.65 * suave(-raio * 0.3, raio * 0.3, rel[1]));
    return c.vertice(p, nn, [u, v], [ao, ao, ao], [suave(0, alturaTotal, p[1]) * 0.6, fase]);
  });
  c.quad(...ids);
}

const entre = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/**
 * Leva cada galho até dentro do seu tufo, abre ramos finos sob as folhas e prende
 * os cartões nesses ramos, para a copa não flutuar acima da madeira.
 */
function copaPresaNosGalhos({ ramos, tufos, tronco, folhas, s, altura, largura, cartoes, r0, forquilha, centro, opcoes }) {
  const central = tufos[tufos.length - 1];
  const base = [0, forquilha * 0.95, 0];
  ramos.push({ pontos: [base, [0.15, (base[1] + central.c[1]) / 2, -0.1], central.c], raios: [r0 * 0.5, r0 * 0.3, r0 * 0.1], lados: 4 });

  const apoios = tufos.map((t, i) => {
    const ramo = ramos[i];
    const pts = ramo.pontos;
    const ultimo = pts.length - 1;
    // Galho e tufo se encontram no meio do caminho, mantendo a copa achatada.
    const alvo = centro[1] - altura * 0.03 + (t.c[1] - centro[1]) * 0.6;
    t.c[1] = alvo;
    const ponta = [t.c[0], alvo + altura * 0.02, t.c[2]];
    const subida = ponta[1] - pts[ultimo][1];
    for (let k = 1; k < ultimo; k += 1) pts[k] = [pts[k][0], pts[k][1] + subida * (k / ultimo), pts[k][2]];
    pts[ultimo] = ponta;
    return { pts, ponta, t, ramos: [] };
  });
  // Os galhos secundários saem do ponto já erguido do galho principal.
  for (const r of ramos) {
    if (!r.pai) continue;
    r.pontos[0] = r.pai.pontos[r.no];
    r.pontos[1] = entre(r.pontos[0], r.pontos[2], 0.5);
    r.pontos[1][1] += 0.2;
  }

  for (const [i, ap] of apoios.entries()) {
    const ramo = ramos[i];
    const pts = ap.pts;
    tronco.tubo(pts, ramo.raios, ramo.lados, opcoes);
    const anterior = pts[pts.length - 2];
    const queda = Math.max(0.01, ap.ponta[1] - anterior[1]);
    const saida = entre(ap.ponta, anterior, Math.min(0.5, (altura * 0.06) / queda));
    const giro = s() * Math.PI * 2;
    const n = i === apoios.length - 1 ? 5 : 3;
    for (let k = 0; k < n; k += 1) {
      const a = giro + (k / n) * Math.PI * 2 + (s() - 0.5) * 0.8;
      const d = ap.t.r * (0.65 + s() * 0.25);
      const fim = [ap.t.c[0] + Math.cos(a) * d, ap.t.c[1] + altura * s() * 0.015, ap.t.c[2] + Math.sin(a) * d];
      tronco.tubo([saida, fim], [r0 * 0.11, r0 * 0.03], 3, opcoes);
      ap.ramos.push([saida, fim]);
    }
  }

  for (let i = 0; i < cartoes; i += 1) {
    const ap = apoios[i % apoios.length];
    const vez = Math.floor(i / apoios.length);
    let p;
    if (vez === 0) p = [...ap.ponta];
    else {
      const [saida, fim] = ap.ramos[(vez - 1) % ap.ramos.length];
      p = entre(saida, fim, 0.35 + s() * 0.7);
      const folga = ap.t.r * 0.5;
      p[0] += (s() - 0.5) * folga;
      p[2] += (s() - 0.5) * folga;
      p[1] = Math.max(p[1], ap.t.c[1]);
    }
    p[1] += (s() - 0.25) * altura * 0.035;
    cartao(folhas, p, largura * (0.18 + s() * 0.1), s, centro, largura * 0.5, altura, { achatado: 0.3 });
  }
}

/**
 * Ergue cada galho até dentro do seu tufo sem mover a copa, preservando a silhueta
 * das composições. Ramos finos sob as folhas sustentam a borda de cada tufo.
 */
function galhosAteCopa({ ramos, tufos, tronco, semente, altura, detalhe, r0, opcoes }) {
  const s = criarSorteio(semente * 31 + 7);
  const central = tufos[tufos.length - 1];
  // O tufo do centro é sustentado por uma forquilha de um dos galhos principais.
  const todos = [...ramos, { pontos: [null, null, null], raios: [r0 * 0.28, r0 * 0.18, r0 * 0.08], lados: 4, pai: ramos[0], no: 1 }];

  todos.forEach((ramo, i) => {
    const t = tufos[i];
    const pts = ramo.pontos;
    const ultimo = pts.length - 1;
    // A ponta entra no miolo do tufo, que é mais alto no centro.
    const ponta = [t.c[0], t.c[1] + altura * 0.03, t.c[2]];
    if (ramo.pai) {
      pts[0] = ramo.pai.pontos[ramo.no];
      pts[1] = entre(pts[0], ponta, 0.5);
      pts[1][1] += 0.2;
    } else {
      const subida = ponta[1] - pts[ultimo][1];
      for (let k = 1; k < ultimo; k += 1) pts[k] = [pts[k][0], pts[k][1] + subida * (k / ultimo), pts[k][2]];
    }
    pts[ultimo] = ponta;
    tronco.tubo(pts, ramo.raios, ramo.lados, opcoes);

    const anterior = pts[ultimo - 1];
    const queda = Math.max(0.01, ponta[1] - anterior[1]);
    const saida = entre(ponta, anterior, Math.min(0.5, (altura * 0.06) / queda));
    const giro = s() * Math.PI * 2;
    const n = (t === central ? 4 : 2) + (detalhe > 1 ? 1 : 0);
    for (let k = 0; k < n; k += 1) {
      const a = giro + (k / n) * Math.PI * 2 + (s() - 0.5) * 0.8;
      const f = 0.6 + s() * 0.25;
      const fim = [t.c[0] + Math.cos(a) * t.r * f, t.c[1] + (1 - f * f) * altura * 0.04, t.c[2] + Math.sin(a) * t.r * f];
      tronco.tubo([saida, fim], [r0 * 0.1, r0 * 0.03], 3, opcoes);
    }
  });
}

/**
 * Acácia de copa em guarda-chuva. Altura nominal 10.
 * Os galhos sempre entram na folhagem. Com `copaPresa`, a copa também desce e se
 * achata para encontrar os galhos, e cada cartão fica preso a um ramo.
 */
export function geometriaAcacia({ semente, altura = 10, largura = 7, cartoes = 500, galhos = 7, detalhe = 1, copaPresa = false }) {
  const s = criarSorteio(semente);
  const tronco = criarConstrutor({ extra: 2 });
  const folhas = criarConstrutor({ extra: 2 });
  const vento = (t, p) => [suave(0, altura, p[1]) * 0.5, 0.2];
  const casca = (t) => {
    const v = 0.6 + t * 0.4;
    return [v, v, v];
  };
  const lados = detalhe > 1 ? 9 : 5;
  const forquilha = altura * 0.3;
  const r0 = altura * 0.032;
  tronco.tubo(
    [[0, -0.5, 0], [0.05, forquilha * 0.3, 0], [-0.05, forquilha * 0.7, 0.05], [0, forquilha, 0]],
    [r0 * 1.5, r0 * 1.05, r0 * 0.95, r0 * 0.85],
    lados,
    { k: casca, e: vento },
  );

  const topo = altura * 0.86;
  const pontas = [];
  const ramos = [];
  const galho = (pontos, raios, l, pai = null, no = 0) => {
    const ramo = { pontos, raios, lados: l, pai, no };
    ramos.push(ramo);
    return ramo;
  };
  for (let i = 0; i < galhos; i += 1) {
    const a = (i / galhos) * Math.PI * 2 + s() * 0.5;
    const alc = largura * (0.45 + s() * 0.35);
    const y0 = forquilha * (0.85 + s() * 0.2);
    const fim = [Math.cos(a) * alc, topo - altura * (0.04 + s() * 0.06), Math.sin(a) * alc];
    const meio = [fim[0] * 0.3, y0 + (fim[1] - y0) * 0.4, fim[2] * 0.3];
    const meio2 = [fim[0] * 0.65, y0 + (fim[1] - y0) * 0.75, fim[2] * 0.65];
    const principal = galho([[0, y0, 0], meio, meio2, fim], [r0 * 0.5, r0 * 0.32, r0 * 0.2, r0 * 0.08], detalhe > 1 ? 6 : 4);
    pontas.push(fim);
    for (let j = 0; j < (detalhe > 1 ? 3 : 2); j += 1) {
      const b = a + (s() - 0.5) * 1.1;
      const o = j === 0 ? meio2 : meio;
      const alc2 = largura * (0.3 + s() * 0.6);
      const f2 = [Math.cos(b) * alc2, topo - altura * (0.02 + s() * 0.08), Math.sin(b) * alc2];
      galho([o, [(o[0] + f2[0]) / 2, (o[1] + f2[1]) / 2 + 0.2, (o[2] + f2[2]) / 2], f2], [r0 * 0.25, r0 * 0.15, r0 * 0.05], 3, principal, j === 0 ? 2 : 1);
      pontas.push(f2);
    }
  }

  const centro = [0, topo, 0];
  // Tufos achatados sobre as pontas dos galhos, com vãos entre eles.
  const tufos = pontas.map((p) => {
    const d = Math.hypot(p[0], p[2]);
    const k = d > largura * 0.85 ? (largura * 0.85) / d : 1;
    return { c: [p[0] * k, topo + (1 - Math.min(1, d / largura) ** 2) * altura * 0.08 + (s() - 0.5) * 0.4, p[2] * k], r: largura * (0.24 + s() * 0.12) };
  });
  tufos.push({ c: [0, topo + altura * 0.08, 0], r: largura * 0.35 });
  if (copaPresa) {
    copaPresaNosGalhos({ ramos, tufos, tronco, folhas, s, altura, largura, cartoes, r0, forquilha, centro, opcoes: { k: casca, e: vento } });
    return { tronco: tronco.geometria("aVento"), folhas: folhas.geometria("aVento") };
  }
  galhosAteCopa({ ramos, tufos, tronco, semente, altura, detalhe, r0, opcoes: { k: casca, e: vento } });
  for (let i = 0; i < cartoes; i += 1) {
    const t = tufos[i % tufos.length];
    const a = s() * Math.PI * 2;
    // O primeiro cartão de cada tufo cobre a ponta do galho, mesmo em copas ralas.
    const d = Math.sqrt(s()) * t.r * (i < tufos.length ? 0.15 : 1);
    const p = [t.c[0] + Math.cos(a) * d, t.c[1] + (1 - (d / t.r) ** 2) * altura * 0.04 + (s() - 0.5) * altura * 0.05, t.c[2] + Math.sin(a) * d];
    cartao(folhas, p, largura * (0.16 + s() * 0.1), s, centro, largura * 0.5, altura, { achatado: 0.3 });
  }
  return { tronco: tronco.geometria("aVento"), folhas: folhas.geometria("aVento") };
}

/** Arbusto baixo de savana, raio unitário. */
export function geometriaArbusto({ semente, cartoes = 70 }) {
  const s = criarSorteio(semente);
  const c = criarConstrutor({ extra: 2 });
  const centro = [0, 0.35, 0];
  for (let i = 0; i < cartoes; i += 1) {
    const a = s() * Math.PI * 2;
    const b = Math.acos(1 - s() * 1.2);
    const d = 0.3 + 0.7 * Math.sqrt(s());
    const p = [Math.sin(b) * Math.cos(a) * d, 0.35 + Math.cos(b) * d * 0.75, Math.sin(b) * Math.sin(a) * d];
    cartao(c, p, 0.45 + s() * 0.3, s, centro, 1, 1.2, { achatado: 0.1, tom: 1.6 });
  }
  return c.geometria("aVento");
}

/** Tufo de capim em lâminas, altura unitária. */
export function geometriaTufo({ semente = 1, laminas = 8 }) {
  const s = criarSorteio(semente);
  const c = criarConstrutor({ extra: 2 });
  for (let i = 0; i < laminas; i += 1) {
    const a = s() * Math.PI * 2;
    const r = s() * 0.35;
    const dx = Math.cos(a);
    const dz = Math.sin(a);
    const h = 0.5 + s() * 0.5;
    const incl = 0.1 + s() * 0.5;
    const w = 0.03 + s() * 0.025;
    const fase = s();
    const base = c.total;
    const tomB = 0.75 + s() * 0.5;
    for (let k = 0; k <= 3; k += 1) {
      const t = k / 3;
      const px = dx * (r + incl * t * t);
      const pz = dz * (r + incl * t * t);
      const ww = w * (1 - t * 0.95);
      const tom = tomB * (0.12 + t * t * 0.95);
      const n = [dx * 0.4, 0.9, dz * 0.4];
      c.vertice([px - dz * ww, h * t, pz + dx * ww], n, [0, t], [tom, tom, tom], [t, fase]);
      c.vertice([px + dz * ww, h * t, pz - dx * ww], n, [1, t], [tom, tom, tom], [t, fase]);
      if (k > 0) c.quad(base + (k - 1) * 2, base + (k - 1) * 2 + 1, base + k * 2 + 1, base + k * 2);
    }
  }
  return c.geometria("aVento");
}

/** Dois cartões cruzados em pé, apoiados no chão. */
export function geometriaCruzada({ largura = 1, altura = 1, peso = 1 } = {}) {
  const c = criarConstrutor({ extra: 2 });
  for (let k = 0; k < 2; k += 1) {
    const a = (k * Math.PI) / 2;
    const tx = Math.cos(a) * largura * 0.5;
    const tz = Math.sin(a) * largura * 0.5;
    const ids = [[-1, 0, 0, 0], [1, 0, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]].map(([i, j, u, v]) =>
      c.vertice([tx * i, altura * j, tz * i], norm([tx * i * 0.5, 1, tz * i * 0.5]), [u, v], [1, 1, 1], [j * peso, k * 0.5]),
    );
    c.quad(...ids);
  }
  return c.geometria("aVento");
}
