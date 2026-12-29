import { criarSorteio, suave } from "../../comum/ruido.js";
import { criarConstrutor } from "../../comum/construtor.js";

const norm = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

/** Cartão de folhas com normal esférica vinda do centro da copa. */
export function cartaoFolha(c, centro, tamanho, s, centroCopa, raioCopa, alturaTotal) {
  const n = norm([s() - 0.5, s() * 0.8 - 0.2, s() - 0.5]);
  const ref = Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const t = norm([n[1] * ref[2] - n[2] * ref[1], n[2] * ref[0] - n[0] * ref[2], n[0] * ref[1] - n[1] * ref[0]]);
  const b = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]];
  const h = tamanho / 2;
  const fase = s();
  const tom = 0.8 + s() * 0.35;
  const cantos = [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]];
  const ids = cantos.map(([i, j, u, v]) => {
    const p = [0, 1, 2].map((k) => centro[k] + (t[k] * i + b[k] * j) * h);
    const rel = [p[0] - centroCopa[0], p[1] - centroCopa[1], p[2] - centroCopa[2]];
    const dist = Math.hypot(...rel) / raioCopa;
    const nn = norm([rel[0], rel[1] + raioCopa * 0.25, rel[2]]);
    const ao = (0.35 + 0.65 * suave(0.2, 1.05, dist)) * (0.7 + 0.3 * suave(-1, 1, rel[1] / raioCopa)) * tom;
    return c.vertice(p, nn, [u, v], [ao, ao, ao * 0.95], [suave(0, alturaTotal, p[1]), fase]);
  });
  c.quad(...ids);
}

/**
 * Árvore de copa larga. Devolve geometrias separadas de tronco e folhas.
 * @param {{ semente: number, altura?: number, largura?: number, cartoes?: number, galhos?: number, detalhe?: number }} o
 */
export function geometriaArvore({ semente, altura = 10, largura = 4, cartoes = 60, galhos = 5, detalhe = 1, copa = 0.66 }) {
  const s = criarSorteio(semente);
  const tronco = criarConstrutor({ extra: 2 });
  const folhas = criarConstrutor({ extra: 2 });
  const centro = [0, altura * copa, 0];
  const raioCopa = largura;
  const vento = (t, p) => [suave(0, altura, p[1]) * 0.6, 0.3];
  const casca = (t) => {
    const v = 0.6 + t * 0.4;
    return [v, v, v];
  };

  const fuste = [];
  const raios = [];
  const n = detalhe > 1 ? 10 : 4;
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    fuste.push([Math.sin(t * 2.5 + semente) * 0.03 * altura * t, t * altura * (copa + 0.04) - 0.5, Math.cos(t * 2 + semente) * 0.02 * altura * t]);
    raios.push(altura * 0.045 * (1 - t * 0.6) * (t < 0.1 ? 1.4 : 1));
  }
  tronco.tubo(fuste, raios, detalhe > 1 ? 10 : 5, { k: casca, e: vento });

  const cachos = [];
  for (let i = 0; i < galhos; i += 1) {
    const a = (i / galhos) * Math.PI * 2 + s() * 0.6;
    const y0 = altura * (copa - 0.3 + s() * 0.22);
    const alcance = largura * (0.45 + s() * 0.35);
    const fim = [Math.cos(a) * alcance, centro[1] + (s() - 0.3) * largura * 0.6, Math.sin(a) * alcance];
    const meio = [fim[0] * 0.45, y0 + (fim[1] - y0) * 0.6, fim[2] * 0.45];
    if (detalhe > 0) tronco.tubo([[0, y0, 0], meio, fim], [altura * 0.022, altura * 0.014, altura * 0.005], detalhe > 1 ? 6 : 3, { k: casca, e: vento });
    cachos.push(fim);
  }
  cachos.push([0, centro[1] + largura * 0.35, 0]);

  const porCacho = Math.ceil(cartoes / cachos.length);
  for (const cc of cachos) {
    const r = largura * 0.55;
    for (let i = 0; i < porCacho; i += 1) {
      const u = s() * Math.PI * 2;
      const v = Math.acos(2 * s() - 1);
      const d = r * (0.4 + 0.6 * Math.sqrt(s()));
      const p = [cc[0] + Math.sin(v) * Math.cos(u) * d, cc[1] + Math.cos(v) * d * 0.75, cc[2] + Math.sin(v) * Math.sin(u) * d];
      cartaoFolha(folhas, p, largura * (0.55 + s() * 0.3) * (detalhe > 1 ? 0.6 : 1), s, centro, raioCopa * 1.15, altura);
    }
  }
  return { tronco: tronco.geometria("aVento"), folhas: folhas.geometria("aVento"), cachos, centro };
}

/** Impostor distante: um cartão com a silhueta da árvore inteira, apoiado no chão. */
export function geometriaImpostor({ semente, altura = 10, largura = 4.5 }) {
  const s = criarSorteio(semente);
  const c = criarConstrutor({ extra: 2 });
  const fase = s();
  const ids = [[-1, 0, 0, 0], [1, 0, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]].map(([u, v, tu, tv]) => {
    // Levemente inclinado para trás, acompanhando a vista de cima.
    const p = [u * largura, v * altura, -v * altura * 0.25];
    const n = norm([u * 0.6, v * 0.8 + 0.2, 0.6]);
    const ao = v === 0 ? 0.55 : 1.15;
    return c.vertice(p, n, [tu, tv], [ao, ao, ao], [v * 0.5, fase]);
  });
  c.quad(...ids);
  return c.geometria("aVento");
}

/**
 * Árvore do vale: tronco visível e copa alta, feita de lóbulos de folhagem miúda.
 * Devolve tronco e folhas separados.
 */
export function geometriaArvoreVale({ semente, altura = 10, largura = 3.2, lobos = 5, cartoes = 18, alongar = 1, detalhe = 1 }) {
  const s = criarSorteio(semente);
  const tronco = criarConstrutor({ extra: 2 });
  const folhas = criarConstrutor({ extra: 2 });
  const vento = (t, p) => [suave(0, altura, p[1]) * 0.5, 0.3];
  const casca = (t) => {
    const v = 0.55 + t * 0.35;
    return [v, v, v];
  };
  const baseCopa = altura * 0.42;
  const centro = [0, altura * 0.7, 0];
  const raio = altura * 0.04;
  tronco.tubo([[0, -1, 0], [0.1, altura * 0.3, 0], [0, altura * 0.6, 0.05]], [raio * 1.3, raio, raio * 0.5], detalhe > 0 ? 5 : 4, { k: casca, e: vento });

  const centros = [];
  for (let i = 0; i < lobos; i += 1) {
    const a = (i / lobos) * Math.PI * 2 + s() * 0.8;
    const o = i === 0 ? 0 : largura * (0.45 + s() * 0.2);
    const y = i === 0 ? altura * 0.8 : altura * (0.58 + s() * 0.2);
    const c = [Math.cos(a) * o, y, Math.sin(a) * o];
    centros.push(c);
    if (i > 0 && i < 3 && detalhe > 0) {
      const y0 = baseCopa - altura * 0.06 + s() * altura * 0.06;
      const fim = [c[0] * 0.7, y - altura * 0.06, c[2] * 0.7];
      tronco.tubo([[0, y0, 0], [c[0] * 0.4, (y0 + fim[1]) / 2, c[2] * 0.4], fim], [raio * 0.5, raio * 0.3, raio * 0.12], 3, { k: casca, e: vento });
    }
  }

  const rLobo = largura * 0.62;
  const porLobo = Math.ceil(cartoes / centros.length);
  for (const c of centros) {
    // Dois cartões cruzados em pé seguram o volume de cada lóbulo.
    const giro = s() * Math.PI;
    for (let k = 0; k < 2; k += 1) {
      const a = giro + (k * Math.PI) / 2;
      const tx = Math.cos(a) * rLobo * 1.25;
      const tz = Math.sin(a) * rLobo * 1.25;
      const ty = rLobo * 1.15 * alongar;
      const fase = s();
      const ids = [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]].map(([i, j, tu, tv]) => {
        const incl = (k === 0 ? 0.3 : -0.3) * j;
        const p = [c[0] + tx * i - tz * incl, c[1] + ty * j, c[2] + tz * i + tx * incl];
        const rel = [p[0] - centro[0], p[1] - centro[1], p[2] - centro[2]];
        const ao = 0.55 + 0.55 * suave(-largura, largura, rel[1]);
        return folhas.vertice(p, norm([rel[0], rel[1] + largura * 0.4, rel[2]]), [tu, tv], [ao, ao, ao * 0.95], [suave(0, altura, p[1]), fase]);
      });
      folhas.quad(...ids);
    }
    for (let i = 0; i < porLobo; i += 1) {
      const u = s() * Math.PI * 2;
      const v = Math.acos(2 * s() - 1);
      const d = rLobo * (0.4 + s() * 0.5);
      const p = [c[0] + Math.sin(v) * Math.cos(u) * d, c[1] + Math.cos(v) * d * 0.85 * alongar, c[2] + Math.sin(v) * Math.sin(u) * d];
      cartaoFolha(folhas, p, rLobo * (1.2 + s() * 0.6), s, centro, largura * 1.3, altura);
    }
  }
  return { tronco: tronco.geometria("aVento"), folhas: folhas.geometria("aVento") };
}

/** Arbusto arredondado, feito de lóbulos rente ao chão cobertos de folhas. */
export function geometriaArbusto({ semente, altura = 10, largura = 5, lobos = 6, cartoes = 240 }) {
  const s = criarSorteio(semente);
  const folhas = criarConstrutor({ extra: 2 });
  const centro = [0, altura * 0.4, 0];
  const porLobo = Math.ceil(cartoes / lobos);
  for (let i = 0; i < lobos; i += 1) {
    const a = (i / lobos) * Math.PI * 2 + s() * 0.7;
    const o = i === 0 ? 0 : largura * (0.45 + s() * 0.25);
    const r = largura * (i === 0 ? 0.7 : 0.45 + s() * 0.15);
    const c = [Math.cos(a) * o, i === 0 ? altura * 0.55 : altura * (0.3 + s() * 0.2), Math.sin(a) * o];
    for (let k = 0; k < porLobo; k += 1) {
      const u = s() * Math.PI * 2;
      const v = Math.acos(1 - s() * 1.6);
      const d = r * (0.3 + 0.7 * Math.sqrt(s()));
      const p = [c[0] + Math.sin(v) * Math.cos(u) * d, c[1] + Math.cos(v) * d * 0.85, c[2] + Math.sin(v) * Math.sin(u) * d];
      cartaoFolha(folhas, p, largura * (0.45 + s() * 0.25), s, centro, largura * 1.3, altura);
    }
  }
  return folhas.geometria("aVento");
}
