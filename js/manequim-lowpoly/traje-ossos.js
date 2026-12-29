import * as THREE from "three";
import { criarPeca, criarSuperficieCorpo, lerCorpo, misturarPesos, vestirPeca } from "./peca-vestida.js";
import { gradeDaTanga, montarTanga } from "./tanga-continua.js";

const { lerp, smoothstep, clamp } = THREE.MathUtils;
const VOLTA = Math.PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/** Quanto da cabeça do osso há neste ponto do comprimento (0 na haste, 1 nas pontas). */
function cabecaOsso(t, comprimento, raio) {
  const ponta = Math.min(t, 1 - t) * comprimento;
  const centro = raio * 1.1;
  return Math.exp(-(((ponta - centro) / (raio * 0.95)) ** 2));
}

/** Tubo ao longo de pontos, com raio variável e pesos por ponto. */
export function tubo(peca, pontos, raio, pesos, { lados = 8, fechado = false, tom = 1, achatar = 1, cima = null, lobos = null } = {}) {
  const n = pontos.length;
  let anterior = null;
  let primeiro = null;
  let ref = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i < n; i += 1) {
    const a = pontos[fechado ? (i - 1 + n) % n : Math.max(0, i - 1)];
    const b = pontos[fechado ? (i + 1) % n : Math.min(n - 1, i + 1)];
    const tg = b.clone().sub(a).normalize();
    if (cima) ref = cima(i).clone();
    else if (Math.abs(ref.dot(tg)) > 0.95) ref = new THREE.Vector3(1, 0, 0);
    const u = ref.clone().addScaledVector(tg, -ref.dot(tg)).normalize();
    ref = u;
    const w = new THREE.Vector3().crossVectors(tg, u);
    const t = i / (n - 1);
    const r = typeof raio === "function" ? raio(t) : raio;
    const lobo = lobos ? lobos(t) : 0;
    const peso = typeof pesos === "function" ? pesos(i) : pesos;
    const anel = [];
    for (let k = 0; k < lados; k += 1) {
      const ang = (k / lados) * VOLTA;
      const c = Math.cos(ang);
      const s = Math.sin(ang);
      /* As pontas do osso abrem em dois lóbulos. */
      const lx = c * r * (1 + 0.25 * lobo);
      const ly = s * r * achatar * (1 - 0.35 * lobo * (1 - Math.abs(c)));
      const p = pontos[i].clone().addScaledVector(w, lx).addScaledVector(u, ly);
      anel.push(peca.vertice(p, peso, tom * (s < -0.3 ? 0.82 : 1)));
    }
    if (anterior) peca.ligar(anterior, anel);
    else primeiro = anel;
    anterior = anel;
  }
  if (fechado) peca.ligar(anterior, primeiro);
  else {
    peca.tampar(primeiro, false);
    peca.tampar(anterior, true);
  }
}

/** Amostras ao longo do osso, mais densas nas pontas. */
const AMOSTRAS_OSSO = [0, 0.02, 0.045, 0.075, 0.11, 0.16, 0.24, 0.36, 0.5, 0.64, 0.76, 0.84, 0.89, 0.925, 0.955, 0.98, 1];

/** Contexto de montagem do traje sobre o corpo. */
export function criarContexto(base, malhaCorpo) {
  base.grupo.updateMatrixWorld(true);
  const corpo = lerCorpo(malhaCorpo, base);
  const ehBraco = (n) => /Arm|Hand/.test(n);
  const tronco = criarSuperficieCorpo(corpo, (p, w) => p.y > 0.7 && corpo.pesoDe(w, ehBraco) < 0.6);
  const pernas = criarSuperficieCorpo(corpo, (p, w) => p.y < 0.8 && corpo.pesoDe(w, ehBraco) === 0);
  const bracos = criarSuperficieCorpo(corpo, (p, w) => corpo.pesoDe(w, ehBraco) > 0.5);

  /* Cada item do traje tem as próprias malhas, para poder sair do corpo sozinho. */
  const itens = new Map();
  let ossos;
  let cordas;
  let forro;
  const usarItem = (id) => {
    if (!itens.has(id)) itens.set(id, { osso: criarPeca(), corda: criarPeca(), forro: criarPeca() });
    ({ osso: ossos, corda: cordas, forro } = itens.get(id));
  };
  const quadril = corpo.porNome([["Hips", 1]]);
  const cache = new Map();

  /** Ponto da pele do tronco visto de frente (`sentido` 1) ou de trás (-1). */
  const noTronco = (x, y, sentido = 1) => {
    const chave = `${x.toFixed(4)},${y.toFixed(4)},${sentido}`;
    if (!cache.has(chave)) {
      let t = tronco.tocar(V(x, y, sentido), V(0, 0, -sentido));
      /* No meio do quadril o traje acompanha mais a bacia do que as coxas. */
      if (t && y < 1.0) t = { ...t, pesos: misturarPesos(t.pesos, quadril, 0.55 * (1 - smoothstep(Math.abs(x), 0.03, 0.12))) };
      cache.set(chave, t);
    }
    return cache.get(chave);
  };
  /** Ponto da pele em volta de um eixo vertical. */
  const emVolta = (sup, centro, ang) => {
    const d = V(Math.sin(ang), 0, Math.cos(ang));
    /* De dentro para fora, para não pegar o outro membro. */
    const t = sup.tocar(centro.clone(), d);
    if (t && t.normal.dot(d) < 0) t.normal.negate();
    return t;
  };

  const afastar = (t, d) => t.ponto.clone().addScaledVector(t.normal, d);

  const osso = (pontos, pesos, normal, raio, tom = 1) => {
    const curva = new THREE.CatmullRomCurve3(pontos);
    const comprimento = curva.getLength();
    const amostras = AMOSTRAS_OSSO.map((t) => curva.getPointAt(t));
    const indice = (i) => Math.round(AMOSTRAS_OSSO[i] * (pontos.length - 1));
    const cabeca = (i) => cabecaOsso(AMOSTRAS_OSSO[i], comprimento, raio);
    const iDe = (t) => Math.round(t * (AMOSTRAS_OSSO.length - 1));
    tubo(
      ossos,
      amostras,
      (t) => {
        const i = iDe(t);
        const ponta = Math.min(AMOSTRAS_OSSO[i], 1 - AMOSTRAS_OSSO[i]) * comprimento;
        const fecha = Math.sqrt(clamp(ponta / (raio * 0.7), 0.12, 1));
        return raio * (0.72 + 0.5 * cabeca(i)) * fecha;
      },
      (i) => (typeof pesos === "function" ? pesos(indice(i)) : pesos),
      {
        lados: 10,
        achatar: 0.82,
        cima: (i) => normal(indice(i)),
        lobos: (t) => cabeca(iDe(t)),
        tom,
      },
    );
  };

  const tomDe = (a, b) => 0.9 + 0.1 * Math.abs(Math.sin(a * 311 + b * 127));

  /** Faixa de forro sob o osso, para a pele não aparecer entre eles. */
  const forrar = (toques, largura) => {
    let anterior = null;
    toques.forEach((t, i) => {
      const a = toques[Math.max(0, i - 1)].ponto;
      const b = toques[Math.min(toques.length - 1, i + 1)].ponto;
      const lado = new THREE.Vector3().crossVectors(b.clone().sub(a), t.normal).normalize();
      const c = afastar(t, 0.0022);
      const linha = [-1, 0, 1].map((s) => forro.vertice(c.clone().addScaledVector(lado, s * largura), t.pesos));
      if (anterior) forro.ligar(anterior, linha, false);
      anterior = linha;
    });
  };

  /** Osso deitado sobre a pele, de (x0, y0) a (x1, y1). */
  const ossoNoTronco = (x0, y0, x1, y1, raio, sentido = 1, folga = 0.002) => {
    const passos = 10;
    const toques = [];
    for (let i = 0; i <= passos; i += 1) {
      const t = i / passos;
      const toque = noTronco(lerp(x0, x1, t), lerp(y0, y1, t), sentido);
      if (toque) toques.push(toque);
    }
    if (toques.length < 3) return null;
    forrar(toques, raio * 0.95);
    /* O osso é rígido: segue a pele, mas alisado e sem afundar nela. */
    const base0 = toques.map((t) => afastar(t, folga + raio * 0.75));
    const pontos = base0.map((p) => p.clone());
    for (let v = 0; v < 4; v += 1) {
      for (let i = 1; i < pontos.length - 1; i += 1) {
        pontos[i].lerp(pontos[i - 1].clone().add(pontos[i + 1]).multiplyScalar(0.5), 0.5);
        const n = toques[i].normal;
        const falta = base0[i].clone().sub(pontos[i]).dot(n);
        if (falta > 0) pontos[i].addScaledVector(n, falta);
      }
    }
    osso(pontos, (i) => toques[i].pesos, (i) => toques[i].normal, raio, tomDe(x0, y0));
    return { pontos, toques, raio };
  };

  /** Osso reto entre dois pontos. */
  const ossoReto = (a, b, raio, pesos, normal = V(0, 0, 1)) => {
    osso([a, a.clone().lerp(b, 0.5), b], pesos, () => normal, raio, tomDe(a.x, a.y));
  };

  /** Corda que passa pelos toques da pele. */
  const corda = (toques, { raio = 0.0026, folga = 0.0028, fechado = false } = {}) => {
    const lista = toques.filter(Boolean);
    if (lista.length < 2) return;
    tubo(cordas, lista.map((t) => afastar(t, folga)), raio, (i) => lista[i].pesos, { lados: 6, fechado });
  };

  /** Corda solta entre pontos livres. */
  const cordaSolta = (pontos, pesos, raio = 0.002) => {
    const curva = new THREE.CatmullRomCurve3(pontos).getPoints(Math.max(6, pontos.length * 4));
    tubo(cordas, curva, raio, pesos, { lados: 5 });
  };

  /** Amarra de corda em volta de um osso no ponto `t` do comprimento. */
  const amarrar = (o, t, voltas = 2) => {
    if (!o) return;
    const i = Math.round(t * (o.pontos.length - 1));
    const c = o.pontos[i];
    const tg = o.pontos[Math.min(o.pontos.length - 1, i + 1)].clone().sub(o.pontos[Math.max(0, i - 1)]).normalize();
    const n = o.toques[i].normal.clone().addScaledVector(tg, -o.toques[i].normal.dot(tg)).normalize();
    const l = new THREE.Vector3().crossVectors(tg, n);
    for (let v = 0; v < voltas; v += 1) {
      const centro = c.clone().addScaledVector(tg, (v - (voltas - 1) / 2) * 0.0045);
      const anel = Array.from({ length: 10 }, (_, k) => {
        const a = (k / 10) * VOLTA;
        return centro.clone().addScaledVector(l, Math.cos(a) * o.raio * 0.85).addScaledVector(n, Math.sin(a) * o.raio * 0.72);
      });
      tubo(cordas, anel, 0.0019, o.toques[i].pesos, { lados: 5, fechado: true });
    }
  };

  /** Volta de corda em torno de um eixo. */
  const volta = (sup, centroEm, opcoes = {}, passos = 40) => {
    const toques = [];
    for (let k = 0; k < passos; k += 1) {
      const ang = (k / passos) * VOLTA;
      toques.push(emVolta(sup, centroEm(ang), ang));
    }
    corda(toques, { ...opcoes, fechado: true });
    return toques;
  };

  /** Corda sobre a frente ou as costas do tronco, passando por pontos (x, y). */
  const cordaNoTronco = (controles, sentido = 1, opcoes = {}) => {
    const curva = new THREE.CatmullRomCurve3(controles.map(([x, y]) => V(x, y, 0)));
    const toques = curva.getPoints(controles.length * 6).map((p) => noTronco(p.x, p.y, sentido));
    corda(toques, opcoes);
    return toques;
  };

  /** Laço de corda amarrado num ponto da pele. */
  const no = (toque, tamanho = 1) => {
    if (!toque) return;
    const c = afastar(toque, 0.006);
    const n = toque.normal;
    const lado = new THREE.Vector3().crossVectors(V(0, 1, 0), n).normalize();
    const p = (x, y, z = 0) => c.clone().addScaledVector(lado, x * tamanho).add(V(0, y * tamanho, 0)).addScaledVector(n, z * tamanho);
    const r = 0.0022 * Math.max(0.7, tamanho);
    for (const s of [1, -1]) {
      cordaSolta([p(0, 0), p(s * 0.014, 0.01, 0.004), p(s * 0.026, -0.002, 0.005), p(s * 0.012, -0.01, 0.002), p(0, 0)], toque.pesos, r);
      cordaSolta([p(0, 0), p(s * 0.007, -0.025, 0.004), p(s * 0.012, -0.06, 0.006)], toque.pesos, r);
    }
    cordas.juntar(new THREE.SphereGeometry(0.0045 * tamanho, 8, 6).translate(c.x, c.y, c.z), toque.pesos);
  };

  /** Tanga de couro contínua sob os ossos, da frente às costas passando pela virilha. */
  const tanga = (medidas) => {
    const grade = gradeDaTanga(corpo, medidas);
    montarTanga(forro, grade);
    /* Cordão nas bordas das pernas. */
    const ultima = grade[0].length - 1;
    for (const i of [0, ultima]) {
      const borda = grade.map((l) => l[i]);
      tubo(cordas, borda.map((c) => c.p.clone().addScaledVector(c.normal, 0.0006)), 0.0018, (k) => borda[k].pesos, { lados: 5 });
    }
    return grade;
  };

  return {
    corpo, tronco, pernas, bracos, itens, usarItem, noTronco, emVolta, afastar, tanga,
    osso, ossoNoTronco, ossoReto, corda, cordaSolta, amarrar, volta, cordaNoTronco, no,
  };
}

/* ---------- partes comuns ---------- */

const ALTURA_FAIXA = 1.172;
const EIXO_PESCOCO = -0.012;

/** Corda que sobe do top, contorna o pescoço e amarra atrás. */
function alcaDoPescoco(ctx, x, y, { raio = 0.0026, laco = true, altura = 1.378 } = {}) {
  for (const s of [1, -1]) {
    const toques = [];
    const chegada = ctx.emVolta(ctx.tronco, V(0, altura, EIXO_PESCOCO), s * 0.8);
    if (!chegada) continue;
    for (let k = 0; k < 16; k += 1) {
      const t = k / 16;
      const toque = ctx.noTronco(lerp(s * x, chegada.ponto.x, t), lerp(y, altura, t), 1);
      if (toque) toques.push(toque);
    }
    for (let k = 0; k <= 14; k += 1) {
      const toque = ctx.emVolta(ctx.tronco, V(0, altura, EIXO_PESCOCO), s * lerp(0.8, Math.PI, k / 14));
      if (toque) toques.push(toque);
    }
    ctx.corda(toques, { raio });
  }
  if (laco) ctx.no(ctx.noTronco(0, altura, -1), 1.1);
}

function cordasDoTop(ctx, topoX, topoY) {
  ctx.volta(ctx.tronco, (ang) => V(0, ALTURA_FAIXA + 0.018 * Math.max(0, -Math.cos(ang)), 0), { raio: 0.003 }, 48);
  ctx.no(ctx.noTronco(0, ALTURA_FAIXA + 0.018, -1), 1.3);
  alcaDoPescoco(ctx, topoX, topoY);
}

/** Altura da corda do quadril em volta do corpo: alta nos lados, baixa na frente e atrás. */
const alturaQuadril = (ang) => {
  const s = Math.abs(Math.sin(ang));
  const meio = Math.cos(ang) >= 0 ? 0.872 : 0.905;
  return lerp(meio, 0.962, s ** 0.9);
};

/** Altura da corda do quadril sobre um x visto de frente ou de trás. */
function quadrilEm(ctx, x, sentido) {
  let y = alturaQuadril(sentido > 0 ? 0 : Math.PI);
  for (let i = 0; i < 4; i += 1) {
    const t = ctx.noTronco(Math.abs(x), y, sentido);
    if (!t) break;
    y = alturaQuadril(Math.atan2(t.ponto.x, t.ponto.z + 0.01));
  }
  return y;
}

function cordasDoQuadril(ctx) {
  for (const dy of [0, -0.006]) ctx.volta(ctx.tronco, (ang) => V(0, alturaQuadril(ang) + dy, -0.01), { raio: 0.0026 }, 64);
}

function tangaDeCouro(ctx, frente, costas) {
  ctx.tanga({
    topoFrente: (x) => quadrilEm(ctx, x, 1) - 0.002,
    topoCostas: (x) => quadrilEm(ctx, x, -1) - 0.002,
    frente, costas, gancho: 0.022, folga: 0.0035,
  });
}

/** Feixe de ossos em pé no meio do painel. */
function feixeCentral(ctx, sentido, y0, y1, quantidade, passo, raio) {
  const feixe = [];
  for (let i = 0; i < quantidade; i += 1) {
    const x = (i - (quantidade - 1) / 2) * passo;
    const borda = Math.abs(x) / ((quantidade / 2) * passo);
    feixe.push(ctx.ossoNoTronco(x * 0.55, y0 + borda * 0.014, x, y1 - borda * 0.004, raio, sentido, 0.006));
  }
  for (const o of feixe) ctx.amarrar(o, 0.6);
  return feixe;
}

/* ---------- Brekka ---------- */

const TOPO_BREKKA = [0.07, 1.288];

function topBrekka(ctx) {
  for (const s of [1, -1]) {
    /* Ossos menores em leque, do lado de fora para o meio do peito. */
    const leque = [];
    for (let i = 0; i < 6; i += 1) {
      const t = i / 5;
      const x0 = lerp(0.064, 0.1, t);
      const y0 = lerp(1.282, 1.208, t);
      const x1 = lerp(0.018, 0.02, t);
      const y1 = lerp(1.246, 1.176, t);
      leque.push(ctx.ossoNoTronco(s * x0, y0, s * x1, y1, 0.0082, 1, 0.003));
    }
    for (const o of leque) ctx.amarrar(o, 0.6);
    /* Osso maior na borda de fora. */
    const [tx, ty] = TOPO_BREKKA;
    const maior = ctx.ossoNoTronco(s * tx, ty + 0.004, s * 0.104, 1.196, 0.011, 1, 0.009);
    ctx.amarrar(maior, 0.7);
    ctx.cordaNoTronco([[s * 0.1, 1.2], [s * 0.09, ALTURA_FAIXA]]);
  }
}

function baixoBrekka(ctx) {
  tangaDeCouro(ctx, 0.1, 0.1);
  for (const sentido of [1, -1]) {
    const topo = quadrilEm(ctx, 0, sentido);
    for (const s of [1, -1]) {
      const asa = [];
      for (let i = 0; i < 4; i += 1) {
        const t = i / 3;
        const x1 = lerp(0.072, 0.094, t);
        const y1 = quadrilEm(ctx, x1, sentido) + lerp(0.002, -0.04, t);
        const x0 = lerp(0.012, 0.006, t);
        const y0 = lerp(topo - 0.012, 0.808, t);
        asa.push(ctx.ossoNoTronco(s * x0, y0, s * x1, y1, 0.0078, sentido, 0.004));
      }
      for (const o of asa) ctx.amarrar(o, 0.8);
    }
    feixeCentral(ctx, sentido, 0.805, topo + 0.004, 5, 0.0125, 0.0072);
  }
  for (const s of [1, -1]) {
    const t = ctx.emVolta(ctx.tronco, V(0, alturaQuadril(1.15), -0.01), s * 1.15);
    if (t) {
      const c = ctx.afastar(t, 0.008);
      ctx.ossoReto(c.clone().add(V(0, 0.014, 0)), c.clone().add(V(0, -0.04, 0)), 0.0065, t.pesos, t.normal);
    }
  }
}

/** Osso deitado ao longo de um membro, entre duas alturas do eixo. */
function ossoNoMembro(ctx, sup, eixoEm, d0, d1, ang, raio) {
  const toques = [];
  for (let i = 0; i <= 12; i += 1) {
    const t = ctx.emVolta(sup, eixoEm(lerp(d0, d1, i / 12)), ang);
    if (t) toques.push(t);
  }
  if (toques.length < 3) return null;
  const pontos = toques.map((t) => ctx.afastar(t, raio * 0.8 + 0.002));
  for (let v = 0; v < 3; v += 1) {
    for (let i = 1; i < pontos.length - 1; i += 1) pontos[i].lerp(pontos[i - 1].clone().add(pontos[i + 1]).multiplyScalar(0.5), 0.5);
  }
  ctx.osso(pontos, (i) => toques[i].pesos, (i) => toques[i].normal, raio, 0.95);
  return { pontos, toques, raio };
}

function bracadeiras(ctx, base) {
  for (const l of ["Left", "Right"]) {
    const s = l === "Left" ? 1 : -1;
    const m = ctx.corpo.paraModelo(base.articulacoes[`${l}Arm`]);
    const centro = (d) => V(0, -d, 0).applyMatrix4(m);
    for (const d of [0.095, 0.1, 0.15, 0.155]) ctx.volta(ctx.bracos, () => centro(d), { raio: 0.0022 }, 24);
    const ossos = [
      ossoNoMembro(ctx, ctx.bracos, centro, 0.07, 0.18, s * 1.75, 0.0095),
      ossoNoMembro(ctx, ctx.bracos, centro, 0.08, 0.17, s * 1.2, 0.0075),
      ossoNoMembro(ctx, ctx.bracos, centro, 0.085, 0.165, s * 2.3, 0.0075),
    ];
    for (const o of ossos) {
      ctx.amarrar(o, 0.25);
      ctx.amarrar(o, 0.75);
    }
  }
}

function pulseiras(ctx, base) {
  for (const l of ["Left", "Right"]) {
    const s = l === "Left" ? 1 : -1;
    const ante = ctx.corpo.paraModelo(base.articulacoes[`${l}ForeArm`]);
    for (const d of [0.168, 0.174]) ctx.volta(ctx.bracos, () => V(0, -d, 0).applyMatrix4(ante), { raio: 0.002 }, 20);
    ctx.no(ctx.emVolta(ctx.bracos, V(0, -0.171, 0).applyMatrix4(ante), s * 0.9), 0.7);
  }
}

function perna(ctx, s) {
  const eixo = (y) => V(s * lerp(0.061, 0.075, smoothstep(y, 0.15, 0.6)), y, lerp(-0.042, -0.01, smoothstep(y, 0.15, 0.6)));
  const dupla = (y) => {
    for (const dy of [-0.003, 0.003]) ctx.volta(ctx.pernas, () => eixo(y + dy), { raio: 0.0022 }, 28);
  };
  return { eixo, dupla };
}

function cintasDeCoxa(ctx) {
  for (const s of [1, -1]) {
    const { eixo, dupla } = perna(ctx, s);
    /* Coxa: duas voltas com um osso por fora e ossinhos na frente e atrás. */
    dupla(0.61);
    dupla(0.592);
    const coxa = ossoNoMembro(ctx, ctx.pernas, eixo, 0.645, 0.555, s * Math.PI / 2, 0.009);
    ctx.amarrar(coxa, 0.4);
    ctx.amarrar(coxa, 0.6);
    for (const ang of [0, Math.PI]) ossoNoMembro(ctx, ctx.pernas, eixo, 0.62, 0.582, ang, 0.005);
  }
}

function perneiras(ctx) {
  for (const s of [1, -1]) {
    const { eixo, dupla } = perna(ctx, s);
    /* Canela: dois ossos compridos presos por três voltas. */
    const alturas = [0.405, 0.28, 0.16];
    for (const y of alturas) dupla(y);
    for (const ang of [-0.28, 0.28]) {
      const o = ossoNoMembro(ctx, ctx.pernas, eixo, 0.42, 0.145, ang, 0.0082);
      for (const y of alturas) ctx.amarrar(o, (0.42 - y) / 0.275);
    }
    ctx.no(ctx.emVolta(ctx.pernas, eixo(0.16), Math.PI), 0.6);
  }
}

/* ---------- Brika ---------- */

const TOPO_BRIKA = [0.078, 1.29];

function topBrika(ctx) {
  for (const s of [1, -1]) {
    /* Fileiras de ossos deitados, presos por um osso em cada lado. */
    const fileiras = 7;
    for (let i = 0; i < fileiras; i += 1) {
      const t = i / (fileiras - 1);
      const y = lerp(1.18, 1.262, t);
      const dentro = lerp(0.012, 0.04, t);
      const fora = lerp(0.102, 0.086, t);
      ctx.ossoNoTronco(s * dentro, y - 0.004, s * fora, y + 0.02, 0.0082);
    }
    const interno = ctx.ossoNoTronco(s * 0.014, 1.17, s * 0.044, 1.268, 0.0064, 1, 0.012);
    ctx.amarrar(interno, 0.3, 1);
    ctx.amarrar(interno, 0.7, 1);
    const [tx, ty] = TOPO_BRIKA;
    const externo = ctx.ossoNoTronco(s * (tx + 0.006), ty, s * 0.102, 1.19, 0.007, 1, 0.012);
    ctx.amarrar(externo, 0.3, 1);
    ctx.amarrar(externo, 0.7, 1);
  }
}

function baixoBrika(ctx) {
  tangaDeCouro(ctx, 0.108, 0.108);
  for (const sentido of [1, -1]) {
    const topo = quadrilEm(ctx, 0, sentido);
    for (const s of [1, -1]) {
      const x1 = 0.1;
      const y1 = quadrilEm(ctx, x1, sentido) + 0.004;
      const grande = ctx.ossoNoTronco(s * 0.018, topo - 0.018, s * x1, y1, 0.0105, sentido, 0.006);
      ctx.amarrar(grande, 0.2);
      for (let i = 0; i < 2; i += 1) {
        const menor = ctx.ossoNoTronco(s * 0.01, 0.835 - i * 0.022, s * (0.085 - i * 0.02), lerp(topo, y1, 0.8 - i * 0.25) - 0.018 - i * 0.006, 0.0075, sentido, 0.004);
        ctx.amarrar(menor, 0.6, 1);
      }
    }
    feixeCentral(ctx, sentido, 0.805, topo + 0.002, 4, 0.0135, 0.0078);
  }
  const t = ctx.noTronco(0.1, quadrilEm(ctx, 0.1, 1), 1);
  if (t) {
    const c = ctx.afastar(t, 0.016);
    for (const [dx, comp] of [[-0.006, 0.07], [0.004, 0.085], [0.013, 0.065]]) {
      ctx.cordaSolta([c, c.clone().add(V(dx, -comp / 2, 0.006)), c.clone().add(V(dx * 1.5, -comp, 0.004))], t.pesos, 0.0018);
    }
  }
}

function colarBrika(ctx) {
  alcaDoPescoco(ctx, 0.001, 1.3, { raio: 0.0016, laco: false, altura: 1.39 });
  const t = ctx.noTronco(0, 1.3, 1);
  if (!t) return;
  const c = ctx.afastar(t, 0.008);
  for (const dx of [-0.012, -0.006, 0, 0.006, 0.012]) {
    ctx.ossoReto(c.clone().add(V(dx * 0.4, 0, 0)), c.clone().add(V(dx, -0.036 + Math.abs(dx) * 0.8, 0.012)), 0.0034, t.pesos, t.normal);
  }
}

/**
 * Traje tribal de ossos amarrados com cordas, vestido no corpo liso.
 * @param {ReturnType<typeof import("./malha-manequim.js").criarManequimLowPoly>} base
 * @param {THREE.SkinnedMesh} malhaCorpo
 * @param {"brekka" | "brika"} estilo
 * @param {{ osso: THREE.Material, corda: THREE.Material, forro: THREE.Material }} mat
 * @returns {Record<string, THREE.SkinnedMesh[]>} malhas de cada item do inventário
 */
export function criarTrajeOssos(base, malhaCorpo, estilo, mat) {
  const ctx = criarContexto(base, malhaCorpo);
  const item = (id, montar) => {
    ctx.usarItem(id);
    montar();
  };
  if (estilo === "brekka") {
    item("top-ossos-leque", () => {
      cordasDoTop(ctx, ...TOPO_BREKKA);
      topBrekka(ctx);
    });
    item("bracadeiras-osso", () => bracadeiras(ctx, base));
    item("pulseiras-corda", () => pulseiras(ctx, base));
    item("tanga-ossos-v", () => {
      cordasDoQuadril(ctx);
      baixoBrekka(ctx);
    });
    item("cintas-coxa-osso", () => cintasDeCoxa(ctx));
    item("perneiras-osso", () => perneiras(ctx));
  } else {
    item("colar-osso", () => colarBrika(ctx));
    item("top-ossos-fileiras", () => {
      cordasDoTop(ctx, ...TOPO_BRIKA);
      topBrika(ctx);
    });
    item("tanga-ossos-diagonal", () => {
      cordasDoQuadril(ctx);
      baixoBrika(ctx);
    });
  }
  const malhas = {};
  for (const [id, partes] of ctx.itens) {
    malhas[id] = Object.entries(partes)
      .filter(([, peca]) => peca.pontos.length > 0)
      .map(([parte, peca]) => vestirPeca(base, malhaCorpo, `${id}-${parte}`, peca.geometria(), mat[parte]));
  }
  return malhas;
}
