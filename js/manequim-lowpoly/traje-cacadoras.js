/**
 * Traje comum das caçadoras goblin: placas de osso entalhado sobre couro, presas por cordas.
 * O entalhe é a mesma espiral em todas as placas, medida nas coordenadas locais de cada uma.
 */
import * as THREE from "three";
import { criarContexto, tubo } from "./traje-ossos.js";
import { vestirPeca } from "./peca-vestida.js";

const { lerp, smoothstep } = THREE.MathUtils;
const VOLTA = Math.PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/** Tom do osso conforme a espiral entalhada no ponto local (u, v), em metros. */
export function tomEntalhe(u, v) {
  const r = Math.hypot(u, v);
  const a = Math.atan2(v, u);
  const espiral = 0.5 + 0.5 * Math.sin(a * 2 + r * 140);
  const sulco = 0.5 + 0.5 * Math.sin(r * 190);
  return 0.22 + 0.62 * espiral + 0.16 * sulco;
}

/**
 * Placa oval. `amostra(u, v)` devolve o ponto da pele, a normal e os pesos.
 * A frente fica afastada da pele e o verso fecha a espessura.
 */
function placaOval(peca, amostra, ru, rv, folga = 0.012) {
  const aneis = 7;
  const lados = 18;
  const frente = [];
  const verso = [];
  const centro = amostra(0, 0);
  const tom0 = tomEntalhe(0, 0);
  const cFrente = peca.vertice(centro.p.clone().addScaledVector(centro.n, folga + 0.004), centro.pesos, tom0);
  const cVerso = peca.vertice(centro.p.clone().addScaledVector(centro.n, folga - 0.005), centro.pesos, tom0 * 0.8);
  for (let i = 1; i <= aneis; i += 1) {
    const anelF = [];
    const anelV = [];
    const borda = i === aneis;
    for (let k = 0; k < lados; k += 1) {
      const ang = (k / lados) * VOLTA;
      const u = Math.cos(ang) * ru * (i / aneis);
      const v = Math.sin(ang) * rv * (i / aneis);
      const a = amostra(u, v);
      const tom = tomEntalhe(u, v) * (borda ? 0.78 : 1);
      const relevo = (tom - 0.55) * 0.004;
      anelF.push(peca.vertice(a.p.clone().addScaledVector(a.n, folga + relevo + (borda ? 0.001 : 0.003)), a.pesos, tom));
      anelV.push(peca.vertice(a.p.clone().addScaledVector(a.n, folga - 0.005), a.pesos, tom * 0.72));
    }
    frente.push(anelF);
    verso.push(anelV);
  }
  for (let k = 0; k < lados; k += 1) {
    const n = (k + 1) % lados;
    peca.tri(cFrente, frente[0][k], frente[0][n]);
    peca.tri(cVerso, verso[0][n], verso[0][k]);
  }
  for (let i = 0; i < aneis - 1; i += 1) {
    for (let k = 0; k < lados; k += 1) {
      const n = (k + 1) % lados;
      peca.quad(frente[i][k], frente[i][n], frente[i + 1][k], frente[i + 1][n]);
      peca.quad(verso[i][n], verso[i][k], verso[i + 1][n], verso[i + 1][k]);
    }
  }
  const ultimo = aneis - 1;
  for (let k = 0; k < lados; k += 1) {
    const n = (k + 1) % lados;
    peca.quad(frente[ultimo][k], frente[ultimo][n], verso[ultimo][k], verso[ultimo][n]);
  }
}

function amostraTronco(ctx, cx, cy, sentido, achatar = 0) {
  return (u, v) => {
    const toque = ctx.noTronco(cx + u, cy + v, sentido);
    const n = V(0, 0, sentido);
    if (!toque) {
      return { p: V(cx + u, cy + v, sentido * 0.1), n, pesos: ctx.corpo.porNome([["Spine2", 1]]) };
    }
    const p = toque.ponto.clone();
    if (achatar) {
      const cupula = 0.003 * (1 - Math.min(1, Math.hypot(u / 0.05, v / 0.09)));
      p.z = sentido * (achatar + cupula);
    }
    return { p, n: achatar ? n : toque.normal, pesos: toque.pesos };
  };
}

function alcasDoTop(ctx, plano) {
  for (const s of [1, -1]) {
    const toques = [];
    for (let k = 0; k <= 10; k += 1) {
      const t = k / 10;
      const toque = ctx.noTronco(lerp(s * 0.046, s * 0.028, t), lerp(1.328, 1.4, t), 1);
      if (toque) toques.push(toque);
    }
    for (let k = 0; k <= 8; k += 1) {
      const toque = ctx.emVolta(ctx.tronco, V(0, 1.4, -0.012), s * lerp(0.35, 2.5, k / 8));
      if (toque) toques.push(toque);
    }
    if (toques.length < 3) continue;
    /* A placa fica à frente da pele: a alça sai do topo dela e encontra a corda no peito. */
    const pele = ctx.afastar(toques[0], 0.0028);
    const placa = V(s * 0.05, 1.308, plano + 0.012);
    const ponte = [placa];
    for (let k = 1; k <= 6; k += 1) {
      const t = k / 6;
      const recuo = smoothstep(t, 0.2, 1);
      ponte.push(V(lerp(placa.x, pele.x, recuo), lerp(placa.y, pele.y, t), lerp(placa.z, pele.z, recuo)));
    }
    ctx.cordaSolta(ponte, toques[0].pesos, 0.0034);
    ctx.corda(toques, { raio: 0.0034 });
  }
  ctx.no(ctx.noTronco(0, 1.385, -1), 0.9);
}

function montarTop(ctx, osso) {
  const peito = ctx.noTronco(0.056, 1.22, 1);
  const plano = (peito?.ponto.z ?? 0.145) + 0.004;
  alcasDoTop(ctx, plano);
  for (const s of [1, -1]) placaOval(osso, amostraTronco(ctx, s * 0.054, 1.215, 1, plano), 0.044, 0.098, 0.008);
  const meio = ctx.noTronco(0, 1.228, 1);
  if (meio) {
    const c = ctx.afastar(meio, 0.016);
    for (const dx of [-0.011, 0, 0.011]) {
      osso.juntar(new THREE.SphereGeometry(0.007, 8, 6).translate(c.x + dx, c.y, c.z), meio.pesos, 0.95);
    }
  }
}

function montarTanga(ctx, osso) {
  ctx.tanga({
    topoFrente: () => 0.905,
    topoCostas: () => 0.9,
    frente: 0.105,
    costas: 0.115,
    gancho: 0.024,
    folga: 0.004,
  });
  ctx.volta(ctx.tronco, () => V(0, 0.908, -0.01), { raio: 0.007, tom: 0.62 }, 40);
  const frente = ctx.noTronco(0, 0.9, 1);
  const costas = ctx.noTronco(0, 0.9, -1);
  placaOval(osso, amostraTronco(ctx, 0, 0.9, 1, (frente?.ponto.z ?? 0.12) + 0.01), 0.058, 0.04, 0.01);
  placaOval(osso, amostraTronco(ctx, 0, 0.9, -1, Math.abs(costas?.ponto.z ?? 0.12) + 0.01), 0.052, 0.036, 0.01);
}

/** Face de fora da coxa: o raio vem de fora, senão acerta o vão entre as pernas. */
function ladoDaCoxa(ctx, s, y, z = 0) {
  const origem = V(s * 0.55, y, z);
  const dir = V(-s, 0, 0);
  const toque = ctx.pernas.tocar(origem, dir) ?? ctx.tronco.tocar(origem, dir);
  if (toque && toque.normal.x * s < 0) toque.normal.negate();
  return toque;
}

function montarPlacasQuadril(ctx, osso) {
  for (const s of [1, -1]) {
    /* Placa dura: todos os vértices seguem a mesma coxa, sem misturar o quadril. */
    const pesos = ctx.corpo.porNome([[s > 0 ? "LeftUpLeg" : "RightUpLeg", 1]]);
    placaOval(osso, (u, v) => {
      const y = 0.74 + v;
      const toque = ladoDaCoxa(ctx, s, y, u);
      if (toque) return { p: toque.ponto, n: toque.normal, pesos };
      const meio = ladoDaCoxa(ctx, s, y, 0);
      const x = meio ? Math.abs(meio.ponto.x) : 0.165;
      return { p: V(s * x, y, u), n: V(s, 0, 0), pesos };
    }, 0.042, 0.16, 0.012);
  }
}

function montarBracos(ctx, base, osso) {
  for (const l of ["Left", "Right"]) {
    const m = ctx.corpo.paraModelo(base.articulacoes[`${l}Arm`]);
    const centro = (d) => V(0, -d, 0).applyMatrix4(m);
    ctx.volta(ctx.bracos, () => centro(0.075), { raio: 0.0045, tom: 0.58 }, 22);
    ctx.volta(ctx.bracos, () => centro(0.098), { raio: 0.0036, tom: 0.58 }, 22);
  }
  const ante = ctx.corpo.paraModelo(base.articulacoes.LeftForeArm);
  const eixo = (d) => V(0, -d, 0).applyMatrix4(ante);
  placaOval(osso, (u, v) => {
    const d = 0.1 - v;
    const toque = ctx.emVolta(ctx.bracos, eixo(d), 1.2 + (u / 0.032) * 0.85);
    if (!toque) return { p: eixo(d), n: V(1, 0, 0), pesos: ctx.corpo.porNome([["LeftForeArm", 1]]) };
    return { p: toque.ponto, n: toque.normal, pesos: toque.pesos };
  }, 0.032, 0.07, 0.01);
  for (const d of [0.055, 0.145]) ctx.volta(ctx.bracos, () => eixo(d), { raio: 0.0026, tom: 0.66 }, 20);

  for (const l of ["Left", "Right"]) {
    const punho = ctx.corpo.paraModelo(base.articulacoes[`${l}ForeArm`]);
    for (const d of [0.172, 0.18, 0.188]) {
      ctx.volta(ctx.bracos, () => V(0, -d, 0).applyMatrix4(punho), { raio: 0.0022, tom: 0.72 }, 18);
    }
  }
}

function montarPerneiras(ctx, partes) {
  const osso = partes.osso;
  for (const s of [1, -1]) {
    const eixo = (y) => V(s * lerp(0.061, 0.072, smoothstep(y, 0.15, 0.5)), y, lerp(-0.04, -0.012, smoothstep(y, 0.15, 0.5)));
    /* A perneira é dura: a placa e as tiras acompanham só a canela. */
    const pesos = ctx.corpo.porNome([[s > 0 ? "LeftLeg" : "RightLeg", 1]]);
    placaOval(osso, (u, v) => {
      const y = 0.29 + v;
      const toque = ctx.emVolta(ctx.pernas, eixo(y), (u / 0.048) * 1.05);
      if (!toque) return { p: eixo(y).add(V(0, 0, 0.05)), n: V(0, 0, 1), pesos };
      return { p: toque.ponto, n: toque.normal, pesos };
    }, 0.052, 0.19, 0.012);
    for (const y of [0.43, 0.35, 0.25, 0.16]) ctx.volta(ctx.pernas, () => eixo(y), { raio: 0.0032, tom: 0.58 }, 26);
  }
  for (let i = 0; i < partes.corda.pesos.length; i += 1) {
    const esquerda = partes.corda.pontos[i].x >= 0;
    partes.corda.pesos[i] = ctx.corpo.porNome([[esquerda ? "LeftLeg" : "RightLeg", 1]]);
  }
}

/** Altura da sola do pé no espaço do osso Foot, a mesma dos outros calçados. */
const CHAO_PE = -0.088;

function montarSandalias(ctx, base) {
  const partes = ctx.itens.get("sandalias-couro");
  for (const l of ["Left", "Right"]) {
    const pe = ctx.corpo.paraModelo(base.articulacoes[`${l}Foot`]);
    const inv = pe.clone().invert();
    const pesos = ctx.corpo.porNome([[`${l}Foot`, 1]]);
    const lado = l === "Left" ? 1 : -1;
    /* A sola apoia no chão e sobe o bastante para a borda aparecer em volta do pé. */
    const espessura = 0.004;
    const apoio = 0.005;
    const sola = new THREE.BoxGeometry(0.072, espessura, 0.2);
    sola.translate(0, CHAO_PE + apoio + espessura / 2, 0.048);
    sola.applyMatrix4(pe);
    partes.forro.juntar(sola, pesos, 0.55);

    const pontosPe = [];
    ctx.corpo.pontos.forEach((p, i) => {
      if (p.x * lado <= 0) return;
      if (ctx.corpo.pesoDe(ctx.corpo.pesos[i], (n) => n.startsWith(l) && /Foot|ToeBase/.test(n)) < 0.45) return;
      pontosPe.push(p.clone().applyMatrix4(inv));
    });
    const topoDoPe = (z) => {
      let y = CHAO_PE + 0.02;
      let meia = 0.03;
      for (const q of pontosPe) {
        if (Math.abs(q.z - z) > 0.012) continue;
        y = Math.max(y, q.y);
        meia = Math.max(meia, Math.abs(q.x));
      }
      return { y, meia };
    };
    for (const z of [0.012, 0.052, 0.092]) {
      const { y, meia } = topoDoPe(z);
      const arco = [];
      for (let k = 0; k <= 6; k += 1) {
        const t = k / 6;
        const x = lerp(-(meia + 0.002), meia + 0.002, t);
        const baseTira = CHAO_PE + apoio + espessura;
        const altura = baseTira + Math.sin(t * Math.PI) * Math.max(0.004, y - baseTira + 0.002);
        arco.push(V(x, altura, z).applyMatrix4(pe));
      }
      tubo(partes.forro, arco, 0.0032, pesos, { lados: 5, tom: 0.58 });
    }
  }
}

/**
 * Veste o traje das caçadoras.
 * @returns {Record<string, THREE.SkinnedMesh[]>}
 */
export function criarTrajeCacadoras(base, malhaCorpo, mat) {
  const ctx = criarContexto(base, malhaCorpo);
  const item = (id, montar) => {
    ctx.usarItem(id);
    montar(ctx.itens.get(id));
  };
  item("top-osso-cacadora", (partes) => montarTop(ctx, partes.osso));
  item("tanga-couro-cacadora", (partes) => montarTanga(ctx, partes.osso));
  item("placas-quadril", (partes) => montarPlacasQuadril(ctx, partes.osso));
  item("bracadeira-osso", (partes) => montarBracos(ctx, base, partes.osso));
  item("perneiras-osso-cacadora", (partes) => montarPerneiras(ctx, partes));
  item("sandalias-couro", () => montarSandalias(ctx, base));

  const malhas = {};
  for (const [id, partes] of ctx.itens) {
    malhas[id] = Object.entries(partes)
      .filter(([, peca]) => peca.pontos.length > 0)
      .map(([parte, peca]) => vestirPeca(base, malhaCorpo, `${id}-${parte}`, peca.geometria(), mat[parte]));
  }
  return malhas;
}
