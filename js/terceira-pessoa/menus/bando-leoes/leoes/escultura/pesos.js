import { O, OSSOS, ROSTO } from "./anatomia.js";
import { distanciaPeca, ehUniao } from "../../../comum/escultura/sdf.js";

const suave = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * Pesos de pele a partir das peças que cada osso possui. Devolve também a região dominante
 * de cada vértice.
 */
export function calcularPesos(campo, anatomia, posicao) {
  const total = posicao.length / 3;
  const ossos = new Uint8Array(total * 4);
  const pesos = new Float32Array(total * 4);
  const regioes = new Uint8Array(total);
  const dist = new Float32Array(OSSOS.length);
  const mist = new Float32Array(OSSOS.length);
  const { escalaCabeca: s, largura: L, cabeca: H } = anatomia.variante;

  for (let i = 0; i < total; i += 1) {
    const x = posicao[i * 3], y = posicao[i * 3 + 1], z = posicao[i * 3 + 2];
    dist.fill(Infinity);
    let melhor = Infinity, dono = O.peito, regiao = 0;
    const lista = campo.vizinhas(x, y, z);
    for (let q = 0; q < lista.length; q += 1) {
      const p = lista[q];
      if (!ehUniao(p)) continue;
      const d = distanciaPeca(p, x, y, z);
      if (d < dist[p.osso]) {
        dist[p.osso] = d;
        mist[p.osso] = p.mistura;
      }
      if (d < melhor) {
        melhor = d;
        dono = p.osso;
        regiao = p.regiao;
      }
    }
    regioes[i] = regiao;

    // Na frente da dobradiça, o plano da boca decide entre crânio e mandíbula.
    const hy = (y - H[1]) / s, hz = (z - H[2]) / s;
    const frente = suave(-0.09, -0.03, hz) * suave(-0.26, -0.21, hy);
    const cabeca = dist[O.cabeca], mand = dist[O.mandibula];

    const escolhidos = [];
    for (let b = 0; b < dist.length; b += 1) {
      if (dist[b] === Infinity) continue;
      const w = Math.exp(-(dist[b] - melhor) / Math.max(mist[b], mist[dono]) * 2.2);
      if (w > 0.01) escolhidos.push([b, w]);
    }
    if (!escolhidos.length) escolhidos.push([dono, 1]);
    let soma = escolhidos.reduce((a, [, w]) => a + w, 0);
    let lista4 = escolhidos.map(([b, w]) => [b, w / soma]);

    if (frente > 0 && Math.min(cabeca, mand) < 0.05) {
      const wCab = lista4.filter(([b]) => b === O.cabeca || b === O.mandibula).reduce((a, [, w]) => a + w, 0);
      if (wCab > 0) {
        const atual = (lista4.find(([b]) => b === O.mandibula)?.[1] ?? 0) / wCab;
        // Nos cantos da boca a transição se alarga para a pele esticar sem quinas.
        const hx = Math.abs(x) / (s * L);
        const canto = Math.max(suave(0.008, 0.045, hx), suave(0.05, 0.0, hz));
        const meio = ROSTO.boca - 0.007;
        let plano = suave(meio + 0.004 + canto * 0.02, meio - 0.004 - canto * 0.035, hy);
        // O lábio inferior desce mais no centro, arredondando a abertura.
        plano *= 1 - canto * 0.45 * suave(meio - 0.045, meio - 0.01, hy);
        const f = atual + (plano - atual) * frente;
        lista4 = lista4.filter(([b]) => b !== O.cabeca && b !== O.mandibula);
        if (f < 0.999) lista4.push([O.cabeca, wCab * (1 - f)]);
        if (f > 0.001) lista4.push([O.mandibula, wCab * f]);
      }
    }

    lista4.sort((a, b) => b[1] - a[1]);
    lista4 = lista4.slice(0, 4);
    soma = lista4.reduce((a, [, w]) => a + w, 0);
    for (let q = 0; q < 4; q += 1) {
      ossos[i * 4 + q] = lista4[q]?.[0] ?? dono;
      pesos[i * 4 + q] = lista4[q] ? lista4[q][1] / soma : 0;
    }
  }
  return { ossos, pesos, regioes };
}

/** Oclusão ambiente assada marchando pelo próprio campo. */
export function assarOclusao(campo, posicao, normal) {
  const total = posicao.length / 3;
  const ao = new Float32Array(total);
  const passos = [0.012, 0.03, 0.06, 0.1];
  for (let i = 0; i < total; i += 1) {
    const j = i * 3;
    let o = 0, w = 1, soma = 0;
    for (const h of passos) {
      const d = campo.distancia(posicao[j] + normal[j] * h, posicao[j + 1] + normal[j + 1] * h, posicao[j + 2] + normal[j + 2] * h);
      o += Math.max(0, (h - d) / h) * w;
      soma += w;
      w *= 0.8;
    }
    ao[i] = Math.max(0.15, 1 - (o / soma) * 1.5);
  }
  return ao;
}
