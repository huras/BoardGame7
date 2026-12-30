import { distanciaPeca, ehUniao } from "../../../comum/escultura/sdf.js";
import { O, REGIAO } from "./variantes.js";
import { dot, suave, sub } from "./vetores.js";

const ao = (p, a, b) => {
  const d = sub(b, a);
  return dot(sub(p, a), d) / dot(d, d);
};

/**
 * Pesos de pele por região e máscaras do traje.
 * regiao = [braço, perna, bota, luva]; extra = [oclusão, sobre-manga].
 */
export function pesarCorpo(campo, corpo, malha) {
  const { posicao } = malha;
  const J = corpo.juntas;
  const n = posicao.length / 3;
  const ossos = new Uint8Array(n * 4), pesos = new Float32Array(n * 4);
  const regiao = new Float32Array(n * 4), extra = new Float32Array(n * 2);
  const oclusao = assarOclusao(campo, malha, [0.015, 0.035, 0.07]);
  const dist = new Float32Array(6);

  for (let i = 0; i < n; i += 1) {
    const p = [posicao[i * 3], posicao[i * 3 + 1], posicao[i * 3 + 2]];
    dist.fill(1);
    for (const q of campo.vizinhas(p[0], p[1], p[2])) {
      if (!ehUniao(q)) continue;
      const d = distanciaPeca(q, p[0], p[1], p[2]);
      if (d < dist[q.regiao]) dist[q.regiao] = d;
    }
    const m = Math.min(...dist);
    const w = (r, f = 0.006) => Math.exp(-(dist[r] - m) / f);
    let wt = w(REGIAO.tronco, 0.012), wb = Math.max(w(REGIAO.braco, 0.012), w(REGIAO.luva, 0.012), w(REGIAO.manga, 0.012));
    let wp = Math.max(w(REGIAO.perna, 0.012), w(REGIAO.bota, 0.012));
    const tot = wt + wb + wp;
    wt /= tot; wb /= tot; wp /= tot;

    const S = p[0] > corpo.xEm(p[1]) ? "E" : "D";
    const acc = new Map();
    const add = (o, v) => v > 0.001 && acc.set(o, (acc.get(o) ?? 0) + v);

    // Tronco por altura.
    const c1 = suave(0.95, 1.08, p[1]), c2 = suave(1.1, 1.24, p[1]);
    add(O.quadril, wt * (1 - c1));
    add(O.coluna, wt * c1 * (1 - c2));
    add(O.peito, wt * c1 * c2);

    const om = J[`braco${S}`], co = J[`antebraco${S}`];
    const tb = ao(p, om, co);
    const ombro = suave(-0.05, 0.3, tb), cot = suave(0.88, 1.12, tb);
    add(O.peito, wb * (1 - ombro));
    add(O[`braco${S}`], wb * ombro * (1 - cot));
    add(O[`antebraco${S}`], wb * ombro * cot);

    const q = J[`coxa${S}`], jo = J[`canela${S}`], to = J[`pe${S}`];
    const tp = ao(p, q, jo);
    const virilha = suave(-0.05, 0.25, tp), joe = suave(0.9, 1.1, tp), pe = suave(0.16, 0.06, p[1]);
    add(O.quadril, wp * (1 - virilha));
    add(O[`coxa${S}`], wp * virilha * (1 - joe));
    add(O[`canela${S}`], wp * virilha * joe * (1 - pe));
    add(O[`pe${S}`], wp * virilha * joe * pe);

    const lista = [...acc].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const soma = lista.reduce((s, [, v]) => s + v, 0);
    lista.forEach(([o, v], k) => {
      ossos[i * 4 + k] = o;
      pesos[i * 4 + k] = v / soma;
    });

    // Cobertura de uma camada sobre as demais regiões; ausentes na célula ficam em 1.
    const cobre = (r) => {
      if (dist[r] >= 1) return 0;
      let sob = 1;
      for (let o = 0; o < 6; o += 1) if (o !== r && dist[o] < sob) sob = dist[o];
      return suave(0.004, -0.002, dist[r] - sob);
    };
    regiao.set([wb, wp, cobre(REGIAO.bota), cobre(REGIAO.luva)], i * 4);
    extra[i * 2] = oclusao[i];
    extra[i * 2 + 1] = cobre(REGIAO.manga);
  }
  return { ossos, pesos, regiao, extra };
}

/** Oclusão ambiente assada marchando pelo próprio campo. */
export function assarOclusao(campo, { posicao, normal }, passos) {
  const n = posicao.length / 3;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    const j = i * 3;
    let o = 0, w = 1, soma = 0;
    for (const h of passos) {
      const d = campo.distancia(posicao[j] + normal[j] * h, posicao[j + 1] + normal[j + 1] * h, posicao[j + 2] + normal[j + 2] * h);
      o += Math.max(0, (h - d) / h) * w;
      soma += w;
      w *= 0.8;
    }
    out[i] = Math.max(0.2, 1 - (o / soma) * 1.4);
  }
  return out;
}
