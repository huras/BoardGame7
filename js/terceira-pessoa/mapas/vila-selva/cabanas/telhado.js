import * as THREE from "three";
import { criarRuido, suave } from "../../../menus/comum/ruido.js";

/** As quatro águas: ponto(u, t) com u de −1 a 1 ao longo do beiral e t da cumeeira (0) ao beiral (1). */
export function aguas(p) {
  const T = p.telhado;
  const lista = [
    { nome: "frente", lado: "z", s: 1 },
    { nome: "fundo", lado: "z", s: -1 },
    { nome: "direita", lado: "x", s: 1 },
    { nome: "esquerda", lado: "x", s: -1 },
  ];
  for (const a of lista) {
    a.ponto = (u, t, saida = new THREE.Vector3()) => {
      const y = T.cume + (T.beiralY - T.cume) * t;
      if (a.lado === "z") {
        const meia = T.meiaCumeeira + (T.x - T.meiaCumeeira) * t;
        return saida.set(u * meia * a.s, y, t * T.z * a.s);
      }
      const x = T.meiaCumeeira + (T.x - T.meiaCumeeira) * t;
      return saida.set(x * a.s, y, -u * t * T.z * a.s);
    };
    const queda = Math.hypot(T.cume - T.beiralY, a.lado === "z" ? T.z : T.x - T.meiaCumeeira);
    a.comprimento = queda;
    const o = a.ponto(0, 0);
    const d = a.ponto(0, 1).sub(o).normalize();
    const l = a.lado === "z" ? new THREE.Vector3(a.s, 0, 0) : new THREE.Vector3(0, 0, -a.s);
    a.normal = new THREE.Vector3().crossVectors(d, l).normalize();
    a.meiaEm = (t) => (a.lado === "z" ? T.meiaCumeeira + (T.x - T.meiaCumeeira) * t : t * T.z);
  }
  return lista;
}

function grade(c, nu, nv, amostra, normalRef) {
  const inicio = c.total;
  const pontos = [];
  for (let j = 0; j <= nv; j += 1) {
    for (let i = 0; i <= nu; i += 1) {
      const r = amostra(i / nu, j / nv);
      pontos.push(r);
    }
  }
  const A = new THREE.Vector3();
  const B = new THREE.Vector3();
  const N = new THREE.Vector3();
  let virar = false;
  for (let j = 0; j <= nv; j += 1) {
    for (let i = 0; i <= nu; i += 1) {
      const r = pontos[j * (nu + 1) + i];
      const pL = pontos[j * (nu + 1) + Math.max(0, i - 1)].p;
      const pR = pontos[j * (nu + 1) + Math.min(nu, i + 1)].p;
      const pU = pontos[Math.max(0, j - 1) * (nu + 1) + i].p;
      const pD = pontos[Math.min(nv, j + 1) * (nu + 1) + i].p;
      A.subVectors(pR, pL);
      B.subVectors(pD, pU);
      N.crossVectors(A, B);
      if (N.lengthSq() < 1e-10) N.copy(normalRef);
      N.normalize();
      const ref = r.n ?? normalRef;
      if (i === 1 && j === 1) virar = N.dot(normalRef) < 0;
      if (N.dot(ref) < 0) N.negate();
      c.vertice([r.p.x, r.p.y, r.p.z], [N.x, N.y, N.z], r.uv, r.k, r.e);
    }
  }
  for (let j = 0; j < nv; j += 1) {
    for (let i = 0; i < nu; i += 1) {
      const a = inicio + j * (nu + 1) + i;
      const b = a + 1;
      const d = a + nu + 1;
      const e = d + 1;
      if (virar) c.quad(a, d, e, b);
      else c.quad(a, b, e, d);
    }
  }
}

/** Telhado de quatro águas de palha em fiadas. */
export function montarTelhado(lote, p) {
  const T = p.telhado;
  const s = lote.s;
  const ruido = criarRuido(p.semente + 11);
  const c = lote.obter("palha");
  const tom = [1.02 - p.tom * 0.1, 0.98 - p.tom * 0.06, 0.95];
  const lista = aguas(p);
  const simples = lote.simples;

  /* Barriga e irregularidade da palha. */
  const relevo = (q) => ruido(q.x * 0.7 + 3, q.z * 0.7 + q.y) * 0.05 + ruido(q.x * 2.3, q.z * 2.3) * 0.015;
  const cor = (k) => [tom[0] * k, tom[1] * k, tom[2] * k];

  for (const a of lista) {
    const larg = a.meiaEm(1);
    const nu = simples ? 4 : Math.max(6, Math.round(larg * 3));
    /* Forro por baixo das fiadas. */
    grade(c, nu, simples ? 3 : 8, (fu, fv) => {
      const q = a.ponto(fu * 2 - 1, fv);
      q.addScaledVector(a.normal, relevo(q) * 0.6);
      return { p: q, uv: [(fu - 0.5) * a.meiaEm(fv) * 1.6, 1 - fv * a.comprimento * 0.5], k: cor(simples ? 1 : 0.7) };
    }, a.normal);
    /* Face de baixo, escura. */
    const baixo = a.normal.clone().negate();
    grade(c, 4, 3, (fu, fv) => {
      const q = a.ponto(fu * 2 - 1, fv).addScaledVector(baixo, 0.12);
      return { p: q, uv: [(fu - 0.5) * a.meiaEm(fv) * 1.6, fv * 3], k: cor(0.32) };
    }, baixo);

    if (simples) continue;
    const fiadas = Math.round(a.comprimento / 0.55);
    const fora = a.ponto(0, 1).sub(a.ponto(0, 0)).normalize();
    const fr = lote.obter("franja");
    for (let f = 0; f < fiadas; f += 1) {
      const t1 = Math.min(1, (f + 1) / fiadas);
      const t0 = Math.max(0, t1 - 1.6 / fiadas);
      const ofU = s() * 4;
      const luz = 0.92 + s() * 0.12;
      const fases = s() * 10;
      const ponto = (fu, fv) => {
        const u = fu * 2 - 1;
        const ao0 = u * a.meiaEm(t1);
        const onda = ruido(ao0 * 1.2 + fases, f * 0.7) * 0.025 + ruido(ao0 * 4 + fases, f) * 0.008;
        const t = Math.min(1.01, t0 + (t1 - t0) * fv + onda * fv);
        const q = a.ponto(u, t);
        const ao = u * a.meiaEm(t);
        const tufo = ruido(ao * 2.5 + fases, fv + f) * 0.04;
        const espessura = 0.02 + fv * 0.07 + tufo * fv;
        return { q: q.addScaledVector(a.normal, relevo(q) + espessura), ao };
      };
      grade(c, nu, 3, (fu, fv) => {
        const { q, ao } = ponto(fu, fv);
        const sombraF = 0.84 + 0.18 * suave(0, 0.9, fv);
        return { p: q, uv: [ao * 0.9 + ofU, 0.1 + (1 - fv) * 0.8], k: cor(luz * sombraF * (1 - p.desgaste * 0.1 * ruido(ao, f))) };
      }, a.normal);
      if (f % 2 === 1 && f < fiadas - 1 && s() < 0.7) {
        /* Fios soltos na ponta de algumas fiadas. */
        grade(fr, nu, 1, (fu, fv) => {
          const { q, ao } = ponto(fu, 1);
          const comp = 0.02 + Math.max(0, ruido(ao * 1.1 + f, ofU) + 0.1) * 0.4;
          q.addScaledVector(fora, -0.04 + fv * comp);
          q.addScaledVector(a.normal, 0.004);
          return { p: q, uv: [ao * 1.4 + ofU, 0.8 - fv * 0.8], k: cor(luz * 0.72), e: [fv * 0.05, (ao * 0.4 + f * 0.2) % 1] };
        }, a.normal);
      }
    }
    /* Espessura do beiral. */
    grade(c, nu, 1, (fu, fv) => {
      const u = fu * 2 - 1;
      const q = a.ponto(u, 1);
      q.addScaledVector(a.normal, relevo(q) + 0.08 - fv * 0.2);
      return { p: q, uv: [u * larg * 1.5, fv * 0.2], k: cor(0.8 - fv * 0.3) };
    }, fora);
  }

  /* Ressalto da cumeeira e cantos. */
  const cm = T.meiaCumeeira;
  lote.tora([-cm - 0.15, T.cume + 0.02, 0], [cm + 0.15, T.cume + 0.02, 0], 0.18, { mat: "palha", r1: 0.18, tom: cor(0.85), escalaUv: 1.5, lados: 10 });
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      lote.tora([sx * cm, T.cume + 0.02, 0], [sx * T.x, T.beiralY + 0.04, sz * T.z], 0.16, { mat: "palha", r1: 0.16, tom: cor(0.88), lados: 8 });
    }
  }

  /* Óculo em duas águas sobre cada ponta da cumeeira. */
  for (const sx of [-1, 1]) {
    const x = sx * (cm + 0.25);
    const y0 = T.cume - 0.75;
    const alt = 0.6;
    const meio = 0.6;
    const tomEscuro = [0.08, 0.07, 0.06];
    const M = new THREE.Matrix4().makeRotationY((sx * Math.PI) / 2).setPosition(x, y0, 0);
    lote.face(lote.obter("madeiraSeca"), M, [[-meio * 0.8, 0.05, 0.02], [meio * 0.8, 0.05, 0.02], [0, alt - 0.08, 0.02]], [0, 0, 1], tomEscuro, (q) => [q[0], q[1]]);
    for (const sz of [-1, 1]) {
      const ponta = [x + sx * 0.12, y0 + alt + 0.05, 0];
      const pe = [x + sx * 0.12, y0 - 0.05, sz * (meio + 0.15)];
      const tras = [x - sx * 0.9, y0 + alt + 0.12, 0];
      const trasPe = [x - sx * 0.7, y0 - 0.1, sz * (meio + 0.1)];
      const V = [tras, ponta, pe, trasPe].map((q) => new THREE.Vector3(...q));
      const n = new THREE.Vector3().crossVectors(V[1].clone().sub(V[0]), V[3].clone().sub(V[0])).normalize();
      if (n.y < 0) n.negate();
      grade(c, 3, 3, (fu, fv) => {
        const a0 = V[0].clone().lerp(V[1], fu);
        const b0 = V[3].clone().lerp(V[2], fu);
        return { p: a0.lerp(b0, fv), uv: [fu * 1.2, 1 - fv], k: cor(0.75 + fv * 0.3) };
      }, n);
      lote.tora(ponta, pe, 0.04, { mat: "bambu", tom: [0.8, 0.75, 0.65] });
    }
    if (!simples) {
      for (let i = -2; i <= 2; i += 1) {
        const h = alt * (1 - Math.abs(i) / 2.6) - 0.1;
        lote.tora([x + sx * 0.05, y0, i * 0.16], [x + sx * 0.05, y0 + h, i * 0.16], 0.018, { mat: "bambu", lados: 4 });
      }
    }
  }

  /* Varas de bambu cruzadas sobre a cumeeira e amarrando as águas. */
  const frente = lista[0];
  const fundo = lista[1];
  const n = p.porte === "grande" ? 4 : 3;
  const bambu = [0.62, 0.55, 0.45];
  for (let i = 0; i < n; i += 1) {
    const x = -cm * 0.85 + (i / (n - 1)) * cm * 1.7 + (s() - 0.5) * 0.15;
    const torce = 0.35 + s() * 0.25;
    for (const [a, lado] of [[frente, 1], [fundo, -1]]) {
      const t = 0.5 + s() * 0.1;
      const u0 = ((x - lado * torce) / a.meiaEm(t)) * lado;
      const pe = a.ponto(u0, t).addScaledVector(a.normal, 0.13);
      const topo = new THREE.Vector3(x, T.cume + 0.25, 0);
      const dir = topo.clone().sub(pe);
      topo.addScaledVector(dir.normalize(), 0.6 + s() * 0.3);
      lote.tora(pe.toArray(), topo.toArray(), 0.055, { mat: "bambu", tom: bambu, r1: 0.045, lados: 7 });
    }
    lote.amarra([x, T.cume + 0.25, 0], [1, 0, 0], 0.08, 3);
  }
  for (const a of [frente, fundo]) {
    for (const t of [0.18, 0.46]) {
      const y = a.ponto(0, t).addScaledVector(a.normal, 0.16);
      const m = Math.min(a.meiaEm(t), cm + 0.6);
      lote.tora([-m, y.y, y.z], [m, y.y + 0.03, y.z], 0.035, { mat: "bambu", tom: [0.52, 0.46, 0.38], lados: 5 });
    }
  }

  /* Franja solta no beiral. */
  const f = lote.obter("franja");
  for (const a of lista) {
    const faixas = simples ? 1 : 2;
    for (let k = 0; k < faixas; k += 1) {
      const m = a.meiaEm(1);
      const seg = Math.max(2, Math.round(m * 2));
      const ou = s();
      grade(f, seg, 2, (fu, fv) => {
        const u = fu * 2 - 1;
        const q = a.ponto(u, 1);
        const ao = u * m;
        const comp = (0.24 + ruido(ao * 3 + k, p.semente) * 0.08) * (k ? 0.75 : 1);
        const fora = new THREE.Vector3(a.normal.x, 0, a.normal.z).normalize();
        q.addScaledVector(fora, 0.06 - k * 0.1 + fv * 0.08);
        q.y += 0.06 - fv * comp;
        return {
          p: q,
          uv: [ao * 0.8 + ou, 1 - fv],
          k: cor(0.95 - fv * 0.1 - k * 0.3),
          e: [fv * 0.18, (ao * 0.37 + k * 0.3) % 1],
        };
      }, new THREE.Vector3(a.normal.x, 0.2, a.normal.z).normalize());
    }
  }
}
