import { REGIAO, ROSTO, VARIANTES } from "../escultura/anatomia.js";

/**
 * Penteado: mechas em fita que nascem da pele e seguem um campo de direções, desviando do
 * corpo. No macho forma a juba; na fêmea, os tufos das orelhas, bochechas e queixo.
 */

function sorteio(semente) {
  let s = semente >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const lim = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const suave = (a, b, v) => {
  const t = lim((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a + (b - a) * t;
const lin = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255].map((c) => Math.pow(c / 255, 2.2));
const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const norm = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

const OURO = lin(0xb08a5c), RUIVO = lin(0x86603c), ESCURO = lin(0x4a3626), CLARO = lin(0xd2c4ac), PELO = lin(0xa08462);

/** Sorteia pontos sobre a superfície proporcionalmente à área. */
function amostrador(m, aceita) {
  const tris = [], acum = [];
  let total = 0;
  const P = m.posicao;
  for (let i = 0; i < m.indice.length; i += 3) {
    const a = m.indice[i], b = m.indice[i + 1], c = m.indice[i + 2];
    if (!aceita(a)) continue;
    const u = [P[b * 3] - P[a * 3], P[b * 3 + 1] - P[a * 3 + 1], P[b * 3 + 2] - P[a * 3 + 2]];
    const v = [P[c * 3] - P[a * 3], P[c * 3 + 1] - P[a * 3 + 1], P[c * 3 + 2] - P[a * 3 + 2]];
    total += Math.hypot(...cruz(u, v)) * 0.5;
    tris.push(i);
    acum.push(total);
  }
  return (s) => {
    const alvo = s() * total;
    let lo = 0, hi = acum.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (acum[mid] < alvo) lo = mid + 1;
      else hi = mid;
    }
    const i = tris[lo];
    let u = s(), v = s();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const ids = [m.indice[i], m.indice[i + 1], m.indice[i + 2]];
    const w = [1 - u - v, u, v];
    const lerp3 = (A) => [0, 1, 2].map((k) => A[ids[0] * 3 + k] * w[0] + A[ids[1] * 3 + k] * w[1] + A[ids[2] * 3 + k] * w[2]);
    return { p: lerp3(P), n: norm(lerp3(m.normal)), v: ids[w.indexOf(Math.max(...w))] };
  };
}

function criarFitas(m) {
  const d = { posicao: [], normal: [], tangente: [], cor: [], uv: [], mecha: [], ossos: [], pesos: [], indice: [] };
  let n = 0;
  return {
    /** `pts` da raiz à ponta; `fora` orienta a face da fita. */
    fita(pts, { largura, fora, coluna, cor, ao, fase, v, torcao = 0 }) {
      const base = n;
      const seg = pts.length - 1;
      for (let i = 0; i <= seg; i += 1) {
        const t = i / seg;
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(seg, i + 1)];
        const T = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
        const F = fora(pts[i], t);
        let L = norm(cruz(T, F));
        const N = norm(cruz(L, T));
        L = norm([L[0] + N[0] * torcao, L[1] + N[1] * torcao, L[2] + N[2] * torcao]);
        const w = largura * (0.55 + 0.45 * Math.sin(Math.min(1, t * 1.6 + 0.2) * Math.PI * 0.75)) * 0.5;
        const c = cor(t);
        const o = ao(t);
        for (const lado of [-1, 1]) {
          d.posicao.push(pts[i][0] + L[0] * w * lado, pts[i][1] + L[1] * w * lado, pts[i][2] + L[2] * w * lado);
          d.normal.push(...F);
          d.tangente.push(...T);
          d.cor.push(...c);
          d.uv.push((coluna + (lado < 0 ? 0.02 : 0.98)) / 4, 0.01 + t * 0.98);
          d.mecha.push(t, fase, o);
          for (let q = 0; q < 4; q += 1) {
            d.ossos.push(m.ossos[v * 4 + q]);
            d.pesos.push(m.pesos[v * 4 + q]);
          }
          n += 1;
        }
        if (i > 0) {
          const k = base + (i - 1) * 2;
          d.indice.push(k, k + 1, k + 3, k, k + 3, k + 2);
        }
      }
    },
    fim: () => ({
      posicao: Float32Array.from(d.posicao), normal: Float32Array.from(d.normal), tangente: Float32Array.from(d.tangente),
      cor: Float32Array.from(d.cor), uv: Float32Array.from(d.uv), mecha: Float32Array.from(d.mecha),
      ossos: Uint8Array.from(d.ossos), pesos: Float32Array.from(d.pesos), indice: Uint32Array.from(d.indice),
    }),
  };
}

/** Faz crescer um fio-guia. */
function crescer(campo, p0, n0, { comp, seg, campoDir, inercia = 0.6, folga, onda = 0, fase = 0 }) {
  const pts = [[p0[0] - n0[0] * 0.01, p0[1] - n0[1] * 0.01, p0[2] - n0[2] * 0.01]];
  let p = [...p0];
  let dir = [...n0];
  const passo = comp / seg;
  const nn = [0, 0, 0];
  const lat = norm(cruz(n0, [0.3, 1, 0.2]));
  for (let i = 1; i <= seg; i += 1) {
    const t = i / seg;
    const alvo = norm(campoDir(p, t));
    const k = i === 1 ? 0.55 : 1 - inercia;
    const o = Math.sin(t * 7 + fase) * onda;
    dir = norm([mix(dir[0], alvo[0], k) + lat[0] * o, mix(dir[1], alvo[1], k) + lat[1] * o, mix(dir[2], alvo[2], k) + lat[2] * o]);
    p = [p[0] + dir[0] * passo, p[1] + dir[1] * passo, p[2] + dir[2] * passo];
    const f = folga(t);
    const dist = campo.distancia(p[0], p[1], p[2]);
    if (dist < f) {
      campo.normal(p[0], p[1], p[2], nn, 0.004);
      const e = Math.min(f, campo.alcance * 0.95) - dist;
      p = [p[0] + nn[0] * e, p[1] + nn[1] * e, p[2] + nn[2] * e];
    }
    pts.push(p);
  }
  return pts;
}

export function gerarPenteado(nome, m, campo, quantidade) {
  const V = VARIANTES[nome];
  const s = sorteio(V.macho ? 1234 : 4321);
  const fitas = criarFitas(m);
  const e = V.escalaCabeca;
  const H = V.cabeca;
  const cab = (p) => [p[0] / (e * V.largura), (p[1] - H[1]) / e, (p[2] - H[2]) / e];
  const posDe = (i) => [m.posicao[i * 3], m.posicao[i * 3 + 1], m.posicao[i * 3 + 2]];

  if (V.macho) {
    const centro = [0, H[1] - 0.14, H[2] - 0.22];
    const fora = (p) => norm([p[0] - centro[0], (p[1] - centro[1]) * 0.8, (p[2] - centro[2]) * 0.9 + 0.06]);
    const aceita = (i) => {
      const r = m.regioes[i];
      if (r === REGIAO.orelha || r === REGIAO.mandibula || r === REGIAO.cauda) return false;
      const p = posDe(i);
      const h = cab(p);
      if (r === REGIAO.cabeca) return h[2] < (h[1] > 0.05 ? -0.08 : Math.abs(h[0]) > 0.08 && h[1] < -0.02 ? -0.062 : -0.075) && h[1] > -0.2;
      return p[2] > -0.3 && p[1] > 0.52;
    };
    const amostra = amostrador(m, aceita);
    const moldura = amostrador(m, (i) => aceita(i) && m.regioes[i] === REGIAO.cabeca);
    const grupos = Math.round(quantidade / 4);
    for (let g = 0; g < grupos; g += 1) {
      const anel = g % 5 < 2;
      const { p, n, v } = (anel ? moldura : amostra)(s);
      const h = cab(p);
      const lado = p[0] >= 0 ? 1 : -1;
      const radial = norm([p[0], p[1] - (H[1] - 0.07), 0]);
      const topo = suave(0.0, 0.09, h[1]);
      const frente = suave(-0.24, -0.1, h[2]);
      const camada = s();
      const comp = anel ? mix(0.12, 0.19, s()) : mix(0.13, 0.27, s()) * mix(1.1, 0.8, topo) * mix(1.2, 0.8, suave(0.05, 0.22, Math.abs(p[0])));
      const volume = 0.02 + camada * (anel ? 0.09 : 0.07);
      const desvio = [(s() - 0.5) * 0.4, (s() - 0.5) * 0.3, (s() - 0.5) * 0.3];
      const fase = s() * 6.28;
      const solto = s() < 0.1;
      const guia = crescer(campo, p, n, {
        comp: comp * (solto ? 1.2 : 1),
        seg: 7,
        inercia: 0.6,
        onda: 0.1,
        fase,
        folga: (t) => 0.01 + volume * Math.sin(Math.min(1, t * 1.2) * Math.PI * 0.85),
        campoDir: (q, t) => {
          // Abre em leque a partir do rosto e depois cai, fechando em direção ao peito.
          const abre = (anel ? 1.2 - t * 0.9 : (1 - t * 0.8) * (0.6 + frente * 0.6)) + (solto ? 0.25 : 0);
          const peso = (anel ? 0.25 + t * 1.7 : 0.4 + t * 1.8) - topo * 0.6 * (1 - t);
          const fecha = -q[0] * (anel ? 1.4 : 4.0) * t;
          return [
            radial[0] * abre + fecha + desvio[0],
            radial[1] * abre * (1 + topo * 0.3) - peso + desvio[1],
            (anel ? -0.45 : mix(-0.8, -0.4, frente)) * (1 - t * 0.6) + (q[1] < H[1] - 0.2 && q[2] > 0 ? 0.3 : 0) + desvio[2],
          ];
        },
      });
      // Dourado na coroa e na moldura do rosto, castanho-escuro no peito.
      const altura = suave(H[1] - 0.28, H[1] + 0.1, p[1]);
      const ouro = lim(altura * 0.85 + frente * 0.4 * suave(H[1] - 0.32, H[1] - 0.12, p[1]) + (s() - 0.5) * 0.5 - (1 - camada) * 0.35 + (s() < 0.12 ? 0.35 : 0));
      const tom = ouro > 0.5 ? mix3(RUIVO, OURO, (ouro - 0.5) * 2) : mix3(ESCURO, RUIVO, ouro * 2);
      const ponta = mix3(tom, ESCURO, 0.15 + (1 - topo) * 0.2);
      const membros = solto ? 2 : 4;
      for (let k = 0; k < membros; k += 1) {
        const off = [(s() - 0.5) * 0.05, (s() - 0.5) * 0.05, (s() - 0.5) * 0.05];
        const corte = 0.8 + s() * 0.25;
        const pts = guia.map((q, i) => {
          const t = i / 7;
          const j = 1 - t * 0.7;
          return [0, 1, 2].map((a) => guia[0][a] + (q[a] - guia[0][a]) * corte + off[a] * j);
        });
        const brilho = 0.8 + s() * 0.4;
        const ocl = 0.55 + camada * 0.45;
        fitas.fita(pts, {
          largura: solto ? 0.025 : 0.045 + s() * 0.03,
          fora,
          coluna: solto ? 3 : Math.floor(s() * 3),
          cor: (t) => mix3(tom, ponta, t).map((c) => c * brilho),
          ao: (t) => ocl * mix(0.65, 1, suave(0, 0.6, t)),
          fase: fase + k * 0.3,
          v,
          torcao: (s() - 0.5) * 1.2,
        });
      }
    }
    return fitas.fim();
  }

  // Fêmea: franjas discretas.
  const tufo = (aceita, total, cfg) => {
    const amostra = amostrador(m, aceita);
    for (let i = 0; i < total; i += 1) {
      const { p, n, v } = amostra(s);
      const c = cfg(p, n, cab(p));
      const fase = s() * 6.28;
      const pts = crescer(campo, p, n, { comp: c.comp * (0.7 + s() * 0.6), seg: 4, inercia: 0.5, folga: (t) => 0.004 + t * c.folga, campoDir: () => c.dir, onda: 0.15, fase });
      const brilho = 0.85 + s() * 0.3;
      fitas.fita(pts, { largura: c.largura, fora: () => n, coluna: 2 + Math.floor(s() * 2), cor: () => c.cor.map((x) => x * brilho * 0.85), ao: (t) => 0.7 + t * 0.2, fase, v, torcao: (s() - 0.5) });
    }
  };
  const q = (k) => Math.max(4, Math.round(quantidade * k));
  tufo((i) => m.regioes[i] === REGIAO.orelha && m.normal[i * 3 + 2] > 0.5 && cab(posDe(i))[1] < ROSTO.orelha[1] + 0.01, q(0.15), (p, n, h) => ({
    comp: 0.028, folga: 0.006, largura: 0.012, dir: [Math.sign(h[0]) * 0.8, 0.6, 0.1], cor: mix3(CLARO, PELO, 0.6),
  }));
  tufo((i) => m.regioes[i] === REGIAO.mandibula && cab(posDe(i))[1] < -0.18, q(0.2), () => ({
    comp: 0.03, folga: 0.008, largura: 0.02, dir: [0, -1, -0.4], cor: mix3(CLARO, PELO, 0.2),
  }));
  tufo((i) => {
    const h = cab(posDe(i));
    return m.regioes[i] === REGIAO.cabeca && Math.abs(h[0]) > 0.09 && h[1] < -0.03 && h[2] < -0.05;
  }, q(0.3), (p, n, h) => ({ comp: 0.04, folga: 0.006, largura: 0.016, dir: [Math.sign(h[0]) * 0.1, -0.8, -0.9], cor: mix3(PELO, CLARO, 0.15) }));
  tufo((i) => {
    const p = posDe(i);
    return (m.regioes[i] === REGIAO.pescoco || m.regioes[i] === REGIAO.tronco) && p[2] > 0.08 && Math.abs(p[0]) < 0.1 && p[1] > 0.5;
  }, q(0.35), () => ({ comp: 0.045, folga: 0.006, largura: 0.016, dir: [0, -1, 0], cor: mix3(CLARO, PELO, 0.6) }));
  return fitas.fim();
}
