/** Trajes das nove personagens dos planetas. */
import * as THREE from "three";
import { pesosDoTronco } from "./corpo-princesa.js";
import {
  alcasNoPescoco, angulo, bojos, braceletes, brincos, calcinha, centroEnv, coberturaDaPele, colar, conta, cordao, criarContextoRoupa,
  decoteV, ehBraco, faixaTronco, frisoDecote, gargantilha, mangaJusta, mangaLarga, naTesta, no, noAntebraco, painel, pano,
  pecaJusta, pesCobertos, saia, sandalias, tiara, vestirItens,
} from "./roupas-planetas.js";
import { criarGema, criarMetal, criarTecido } from "./tecidos-planetas.js";
import { amostrar, faixa, friso, losango } from "./traje-princesa-lilas.js";

const { lerp, smoothstep, clamp } = THREE.MathUtils;
const VOLTA = Math.PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const OURO = 0xd4a85a;
const PRATA = 0xc8ccd6;

/* ---------- vestido longo ---------- */

/**
 * Vestido longo: corpete justo e saia que cai até o chão.
 * `frente` e `costas` são decotes em V.
 */
function vestido(ctx, item, { frente, costas, cintura = 1.02, gola = 1.37, manga = -0.12, roda = 0.04, fendas = [], pregas = 12, cinto = true, frisos = true }) {
  const campo = (p) => Math.min(p.y - (cintura - 0.03), gola - p.y, frente ? decoteV(p, frente) : 1, costas ? decoteV(p, costas) : 1);
  pecaJusta(ctx, item.tecido, campo, { manga, folga: 0.0045 });
  const s = saia(ctx, item.tecido, { topo: cintura + 0.01, roda, fendas, pregas, folga: 0.008 });
  /* Sob a saia fechada as pernas ficam escondidas, para não atravessarem o tecido no passo. */
  if (!fendas.length && ctx.cobertura) {
    ctx.cobertura[ctx.itemAtual] = coberturaDaPele(ctx, (p, w) => p.y < cintura - 0.02 && p.y > 0.16 && ctx.corpo.pesoDe(w, ehBraco) < 0.1);
  }
  if (frisos) {
    if (frente) frisoDecote(ctx, item.metal, frente);
    if (costas) frisoDecote(ctx, item.metal, costas);
    for (const b of s.bordas) friso(item.metal, b, 0.0022);
  }
  if (cinto) {
    const sup = (a, y, f) => s.sup(a, y, f);
    faixa(item.metal, sup, cintura + 0.025, cintura - 0.012, 0.004, { linhas: 3, lados: 64, espessura: 0.004 });
    const c = s.sup(0, cintura + 0.005, 0.01);
    losango(item.metal, c, 0.04, 0.05, 0.01);
    losango(item.gema, { ...c, p: c.p.clone().addScaledVector(c.normal, 0.005) }, 0.02, 0.028, 0.008);
  }
  return s;
}

/** Superfície contínua do vestido, do peito à barra, para panos por cima. */
function sobreOVestido(ctx, s, cintura = 1.02) {
  const tronco = ctx.emVolta(ctx.pele(), (a, y, p) => ctx.corpo.porNome(pesosDoTronco(p)));
  return (a, y, f = 0) => {
    if (y <= cintura) return s.sup(a, y, f);
    const c = tronco(a, y, f + (ctx.cheio ? 0.016 : 0.011));
    const k = 1 - smoothstep(y, cintura, cintura + 0.06);
    if (k > 0) {
      const b = s.sup(a, cintura, f);
      const r0 = Math.hypot(c.p.x, c.p.z);
      const r1 = Math.hypot(b.p.x, b.p.z);
      if (r1 > r0) c.p.addScaledVector(c.normal, (r1 - r0) * k);
    }
    return c;
  };
}

/** Painéis de tecido que descem dos ombros pela frente do vestido. */
function paineisFrontais(ctx, peca, s, { largura = 0.35, afasta = 0.45, topo = 1.33, cintura = 1.02, metal = null } = {}) {
  const sup = sobreOVestido(ctx, s, cintura);
  for (const lado of [1, -1]) {
    const g = painel(peca, sup, (v) => {
      const y = lerp(topo, 0.05, v);
      const centro = lado * lerp(afasta + 0.25, afasta, smoothstep(v, 0, 0.25)) * lerp(1, 1.2, smoothstep(v, 0.3, 1));
      const meia = largura * lerp(0.5, 1, smoothstep(v, 0, 0.25)) * lerp(1, 1.3, smoothstep(v, 0.3, 1));
      return [centro - meia / 2, centro + meia / 2, y];
    }, { colunas: 10, linhas: 48, folga: 0.006 });
    if (metal) {
      friso(metal, g.map((l) => l[0]), 0.002);
      friso(metal, g.map((l) => l[10]), 0.002);
    }
  }
}

/* ---------- Terra ---------- */

function terra(ctx) {
  const mat = {
    tecido: criarTecido(0x2a4fb8, { desenho: "ondas", corDesenho: 0x9ab8f0, rugosidade: 0.55 }),
    metal: criarMetal(0x3a5cc8),
    gema: criarGema(0x4a8cff),
  };
  return vestirItens(ctx, mat, [
    ["tiara-terra", (it) => tiara(ctx, it.tecido, it.gema, { largura: 0.012, metalJoia: it.metal, joia: 0.02 })],
    ["top-terra", (it) => {
      const c = bojos(ctx, it.tecido, { borda: it.metal });
      alcasNoPescoco(ctx, it.tecido, c, { raio: 0.0028 });
      const y = ctx.seio.y - 0.06;
      faixaTronco(ctx, it.tecido, (a) => y + 0.012 + 0.01 * Math.max(0, -Math.cos(a)), (a) => y - 0.01 + 0.01 * Math.max(0, -Math.cos(a)), 0.005);
    }],
    ["biquini-terra", (it) => calcinha(ctx, it.tecido, { borda: it.metal })],
  ]);
}

/* ---------- Marte ---------- */

function marte(ctx) {
  const mat = {
    tecido: criarTecido(0xa3221a, { desenho: "arabesco", corDesenho: 0xe0a040, rugosidade: 0.6, metal: 0.05 }),
    metal: criarMetal(OURO),
    gema: criarGema(0xd8402a),
  };
  return vestirItens(ctx, mat, [
    ["tiara-marte", (it) => tiara(ctx, it.metal, it.gema, { largura: 0.004, joia: 0.014 })],
    ["brincos-marte", (it) => brincos(ctx, it.metal, { raio: 0.02, gota: true })],
    ["colar-marte", (it) => colar(ctx, it.metal, it.gema, { voltas: 2, queda: 0.045 })],
    ["top-marte", (it) => {
      const c = bojos(ctx, it.tecido, { borda: it.metal });
      alcasNoPescoco(ctx, it.metal, c, { raio: 0.002, laco: false });
      const y = ctx.seio.y - 0.06;
      const sup = ctx.emVolta();
      const pts = [];
      for (let k = 0; k < 64; k += 1) {
        const a = (k / 64) * VOLTA;
        pts.push(sup(a, y + 0.012 * Math.max(0, -Math.cos(a)), 0.005));
      }
      cordao(it.tecido, pts, 0.003, true);
      no(ctx, it.tecido, Math.PI, y + 0.012, 0.1);
      const meio = sup(0, y + 0.004, 0.01);
      losango(it.metal, meio, 0.014, 0.022, 0.006);
    }],
    ["saia-marte", (it) => {
      calcinha(ctx, it.tecido, { frente: 0.1, costas: 0.1, altura: 0.91, lado: 0.95 });
      const topo = (a) => lerp(Math.cos(a) >= 0 ? 0.92 : 0.94, 0.975, Math.abs(Math.sin(a)));
      const s = saia(ctx, it.tecido, {
        topo, roda: 0.03, pregas: 14, dobra: 0.01, folga: 0.01,
        fendas: [{ a: 0.42, y: 0.9, largura: 0.75 }, { a: -0.42, y: 0.9, largura: 0.75 }],
      });
      for (const b of s.bordas) friso(it.metal, b, 0.0022);
      faixa(it.metal, s.sup, (a) => topo(a) + 0.012, (a) => topo(a) - 0.014, 0.004, { linhas: 2, lados: 64, espessura: 0.004 });
      const c = s.sup(0, topo(0), 0.01);
      losango(it.metal, c, 0.03, 0.04, 0.008);
      losango(it.gema, { ...c, p: c.p.clone().addScaledVector(c.normal, 0.004) }, 0.016, 0.022, 0.006);
    }],
  ]);
}

/* ---------- Júpiter ---------- */

function coroa(ctx, it) {
  const base = (a) => 1.57 - 0.03 * smoothstep(Math.abs(angulo(a)), 0.4, 2.4);
  const afasta = (a) => lerp(0.008, 0.018, smoothstep(Math.abs(angulo(a)), 0.3, 1.1));
  /* Aro com pontas recortadas, mais altas na frente. */
  const total = 12;
  const ponta = (a) => {
    const t = ((a / VOLTA) * total) % 1;
    const altura = lerp(0.05, 0.022, smoothstep(Math.abs(angulo(a)), 0, 2.2));
    return altura * (1 - Math.abs(t * 2 - 1)) ** 1.4;
  };
  const g = amostrar(96, 4, (u, v) => {
    const a = u * VOLTA;
    const c = naTesta(ctx, a, base(a) + 0.01, afasta(a));
    const sobe = (1 - v) * (0.02 + ponta(a));
    c.p.y += sobe - 0.01;
    c.p.addScaledVector(V(c.normal.x, 0, c.normal.z).normalize(), sobe * 0.12);
    return c;
  }, true);
  pano(it.metal, g, { fechada: true, espessura: 0.005 });
  friso(it.metal, g[4], 0.0025, { fechado: true });
  for (let i = 0; i < total; i += 1) {
    const az = ((i + 0.5) / total) * VOLTA;
    const topo = naTesta(ctx, az, base(az) + 0.01, afasta(az));
    const sobe = 0.02 + ponta(az);
    topo.p.y += sobe - 0.008;
    topo.p.addScaledVector(V(topo.normal.x, 0, topo.normal.z).normalize(), sobe * 0.12);
    conta(it.metal, topo, 0.0045);
  }
  /* Crista frontal com gemas. */
  const cristaEm = (u, v, f = 0) => {
    const c = naTesta(ctx, 0, 1.575, 0.012 + f);
    const meia = 0.022 * Math.sin(Math.PI * clamp(v * 0.85 + 0.1, 0, 1)) + 0.002;
    c.p.add(V((u * 2 - 1) * meia, v * 0.085, -0.012 * v));
    c.normal.set(0, 0.15, 1).normalize();
    return c;
  };
  pano(it.metal, amostrar(8, 12, (u, v) => cristaEm(u, v)), { espessura: 0.005 });
  for (const [v, r] of [[0.15, 0.018], [0.5, 0.02], [0.82, 0.012]]) losango(it.gema, cristaEm(0.5, v, 0.004), r * 0.8, r, 0.008);
  for (const s of [1, -1]) for (const az of [0.5, 0.95]) conta(it.gema, naTesta(ctx, s * az, base(az) + 0.01, afasta(az) + 0.003), 0.0045);
}

function jupiter(ctx) {
  const mat = {
    tecido: criarTecido(0x7a4a32, { desenho: "faixas", corDesenho: 0xa87a58, rugosidade: 0.62, metal: 0.05 }),
    creme: criarTecido(0xe6dccb, { desenho: "cetim", corDesenho: 0xc8b8a0, rugosidade: 0.55, metal: 0 }),
    metal: criarMetal(OURO),
    gema: criarGema(0x3a6ad8),
  };
  return vestirItens(ctx, mat, [
    ["coroa-jupiter", (it) => coroa(ctx, it)],
    ["brincos-jupiter", (it) => brincos(ctx, it.metal, { raio: 0.022 })],
    ["colar-jupiter", (it) => colar(ctx, it.metal, it.gema, { voltas: 2, queda: 0.05, pingente: 0.024 })],
    ["vestido-jupiter", (it) => {
      const frente = { fundo: 1.17, largura: 0.07, topo: 1.36 };
      const s = vestido(ctx, it, { frente, costas: { fundo: 1.27, largura: 0.09, topo: 1.36, sentido: -1 }, cintura: 1.0, roda: 0.03, cinto: false, pregas: 10 });
      const sup = sobreOVestido(ctx, s, 1.0);
      /* Faixa creme cruzando o corpo na diagonal. */
      const g = painel(it.creme, sup, (v) => {
        const y = lerp(1.34, 0.06, v);
        const c = lerp(0.85, -0.55, smoothstep(v, 0.02, 0.55));
        const meia = lerp(0.22, 0.5, smoothstep(v, 0, 0.35));
        return [c - meia, c + meia, y];
      }, { colunas: 20, linhas: 50, folga: 0.006, dobra: 0.006 });
      friso(it.metal, g.map((l) => l[0]), 0.0025);
      friso(it.metal, g.map((l) => l[20]), 0.0025);
      /* Xale drapeado que cruza as costas e desce pelos lados. */
      const solto = ctx.emVolta(ctx.solta(0.002, 1.3));
      const xale = amostrar(56, 30, (u, v) => {
        const a = lerp(1.2, VOLTA - 1.2, u);
        const topo = 1.29 - 0.05 * Math.max(0, -Math.cos(a));
        const barra = lerp(0.5, 0.62, Math.abs(u - 0.5) * 2);
        const y = lerp(topo, barra, v);
        const c = sup(a, y, lerp(0.004, 0.014, smoothstep(v, 0, 0.3)));
        const l = solto(a, y, 0.018);
        const r0 = Math.hypot(c.p.x, c.p.z - centroEnv(y));
        const r1 = Math.hypot(l.p.x, l.p.z - centroEnv(y));
        if (r1 > r0) c.p.addScaledVector(c.normal, (r1 - r0) * smoothstep(v, 0, 0.25));
        const drapeado = Math.sin(u * 30 + v * 9);
        c.p.addScaledVector(c.normal, 0.008 * (1 + drapeado) * smoothstep(v, 0, 0.2));
        return c;
      });
      pano(it.tecido, xale, { tom: (u, v) => 0.88 + 0.12 * (0.5 + 0.5 * Math.sin(u * 30 + v * 9)) });
      friso(it.metal, xale[0], 0.003);
      friso(it.metal, xale[30], 0.0025);
      mangaLarga(ctx, it.tecido, { inicio: 0.03, fim: 0.13, folga: 0.01, abertura: 0.04, queda: 0.14 });
    }],
    ["braceletes-jupiter", (it) => braceletes(ctx, it.metal, { de: 0.16, ate: 0.195, aneis: 3 })],
  ]);
}

/* ---------- Saturno ---------- */

function saturno(ctx) {
  const mat = {
    tecido: criarTecido(0xd2ae66, { desenho: "cetim", corDesenho: 0xa8823c, rugosidade: 0.62, metal: 0.06 }),
    creme: criarTecido(0xf0e6d0, { desenho: "cetim", corDesenho: 0xd8c8a8, rugosidade: 0.55, metal: 0 }),
    metal: criarMetal(OURO),
    gema: criarGema(0xe8c070),
  };
  return vestirItens(ctx, mat, [
    ["tiara-saturno", (it) => {
      tiara(ctx, it.metal, it.gema, { largura: 0.004, joia: 0.016 });
      for (const s of [1, -1]) {
        const pts = Array.from({ length: 12 }, (_, k) => naTesta(ctx, s * lerp(0, 0.7, k / 11), 1.565 - 0.012 * Math.sin((k / 11) * Math.PI), 0.003 + 0.006 * (k / 11)));
        cordao(it.metal, pts, 0.0015);
      }
    }],
    ["colar-saturno", (it) => {
      gargantilha(ctx, it.metal);
      colar(ctx, it.metal, it.gema, { queda: 0.06, pingente: 0.02 });
    }],
    ["vestido-saturno", (it) => {
      const s = vestido(ctx, it, {
        frente: { fundo: 1.1, largura: 0.06, topo: 1.36 },
        costas: { fundo: 1.1, largura: 0.07, topo: 1.36, sentido: -1 },
        roda: 0.04, pregas: 14,
      });
      paineisFrontais(ctx, it.creme, s, { largura: 0.4, afasta: 0.5, metal: it.metal });
      mangaLarga(ctx, it.tecido, { inicio: 0.03, fim: 0.13, abertura: 0.05, queda: 0.2 });
    }],
    ["braceletes-saturno", (it) => braceletes(ctx, it.metal, { de: 0.15, ate: 0.195, aneis: 4 })],
  ]);
}

/* ---------- Urano ---------- */

function urano(ctx) {
  const mat = {
    tecido: criarTecido(0x1e3c8a, { desenho: "estrelas", corDesenho: 0x8ac8f0, rugosidade: 0.6, metal: 0.03 }),
    veu: criarTecido(0x8ad0e8, { desenho: "estrelas", corDesenho: 0xe0f8ff, rugosidade: 0.6, metal: 0, opacidade: 0.45 }),
    metal: criarMetal(0xa8c8e0),
    gema: criarGema(0x60c8f0),
  };
  return vestirItens(ctx, mat, [
    ["tiara-urano", (it) => tiara(ctx, it.metal, it.gema, { largura: 0.004, joia: 0.014 })],
    ["colar-urano", (it) => {
      gargantilha(ctx, it.metal, { altura: 0.02 });
      colar(ctx, it.metal, it.gema, { queda: 0.06, pingente: 0.02 });
    }],
    ["vestido-urano", (it) => {
      const s = vestido(ctx, it, {
        frente: { fundo: 1.1, largura: 0.06, topo: 1.36 },
        costas: { fundo: 1.08, largura: 0.08, topo: 1.36, sentido: -1 },
        roda: 0.03, fendas: [{ a: 0.4, y: 0.72, largura: 0.6 }],
      });
      /* Manto translúcido por cima. */
      const sup = sobreOVestido(ctx, s);
      const manto = amostrar(64, 44, (u, v) => {
        const y = lerp(1.34, 0.06, v);
        const abre = lerp(0.55, 0.15, smoothstep(v, 0, 0.25)) + 0.5 * smoothstep(v, 0.3, 1);
        const a = lerp(abre, VOLTA - abre, u);
        return sup(a, y, lerp(0.004, 0.012, smoothstep(v, 0, 0.1)) + 0.015 * smoothstep(v, 0.3, 1));
      });
      pano(it.veu, manto);
      mangaLarga(ctx, it.veu, { inicio: 0.03, fim: 0.15, abertura: 0.045, queda: 0.18 });
    }],
  ]);
}

/* ---------- Netuno ---------- */

function netuno(ctx) {
  const mat = {
    tecido: criarTecido(0x4a2a9a, { desenho: "estrelas", corDesenho: 0xa080f0, rugosidade: 0.6, metal: 0.04 }),
    metal: criarMetal(0x9a78d8),
    gema: criarGema(0x8a50ff),
  };
  return vestirItens(ctx, mat, [
    ["colar-netuno", (it) => {
      gargantilha(ctx, it.metal, { altura: 0.022 });
      colar(ctx, it.metal, it.gema, { queda: 0.07, pingente: 0.024 });
    }],
    ["vestido-netuno", (it) => {
      const s = vestido(ctx, it, {
        frente: { fundo: 1.12, largura: 0.055, topo: 1.36 },
        costas: { fundo: 1.1, largura: 0.07, topo: 1.36, sentido: -1 },
        roda: 0.04, pregas: 14,
      });
      paineisFrontais(ctx, it.tecido, s, { largura: 0.3, afasta: 0.55, metal: it.metal });
      mangaLarga(ctx, it.tecido, { inicio: 0.03, fim: 0.14, abertura: 0.05, queda: 0.22 });
    }],
  ]);
}

/* ---------- macacões ---------- */

function macacao(ctx, peca, { costas = null, gola = 1.4 } = {}) {
  const campo = (p) => Math.min(gola - p.y, costas ? decoteV(p, costas) : 1);
  pecaJusta(ctx, peca, campo, { manga: 0.2, folga: 0.003, esticar: false, alisarVezes: 2 });
  pesCobertos(ctx, peca);
  return coberturaDaPele(ctx, (p, w) => {
    if (ctx.corpo.pesoDe(w, ehBraco) > 0.5) return noAntebraco(ctx, p) < 0.18;
    if (costas && decoteV(p, costas) < 0.02) return false;
    return p.y < gola - 0.02;
  });
}

/* ---------- Plutão ---------- */

function plutao(ctx, extra) {
  const mat = {
    tecido: criarTecido(0x1c2230, { desenho: "geada", corDesenho: 0xe8f0ff, rugosidade: 0.5, metal: 0.1 }),
    metal: criarMetal(PRATA),
    gema: criarGema(0xc0d8ff),
  };
  return vestirItens(ctx, mat, [
    ["tiara-plutao", (it) => tiara(ctx, it.metal, it.gema, { largura: 0.003, joia: 0.014 })],
    ["macacao-plutao", (it) => {
      extra.cobertura["macacao-plutao"] = macacao(ctx, it.tecido, { costas: { fundo: 1.1, largura: 0.06, topo: 1.38, sentido: -1 } });
      gargantilha(ctx, it.metal, { y: 1.4, altura: 0.014, folga: 0.006 });
    }],
  ]);
}

/* ---------- Vênus ---------- */

function venus(ctx) {
  const mat = {
    tecido: criarTecido(0xb8bcc8, { desenho: "estrelas", corDesenho: 0xffffff, rugosidade: 0.4, metal: 0.35 }),
    veu: criarTecido(0xc8ccd8, { desenho: "estrelas", corDesenho: 0xffffff, rugosidade: 0.5, metal: 0.1, opacidade: 0.45 }),
    metal: criarMetal(PRATA),
    gema: criarGema(0xd0e0ff),
  };
  return vestirItens(ctx, mat, [
    ["tiara-venus", (it) => tiara(ctx, it.metal, it.gema, { largura: 0.003, joia: 0.014 })],
    ["colar-venus", (it) => {
      gargantilha(ctx, it.metal, { altura: 0.022 });
      colar(ctx, it.metal, it.gema, { queda: 0.07, pingente: 0.02 });
    }],
    ["top-venus", (it) => {
      const c = bojos(ctx, it.tecido, { borda: it.metal, redondo: 0.4 });
      alcasNoPescoco(ctx, it.tecido, c, { raio: 0.004, laco: false });
      const y = ctx.seio.y - 0.06;
      faixaTronco(ctx, it.tecido, y + 0.01, y - 0.012, 0.005);
      /* Tiras cruzadas sob o busto. */
      const sup = ctx.emVolta();
      for (const s of [1, -1]) {
        const g = amostrar(20, 2, (u, v) => sup(s * lerp(0.05, 1.3, u), y - 0.01 - 0.04 * u - v * 0.012, 0.006));
        pano(it.tecido, g);
      }
    }],
    ["mangas-venus", (it) => mangaJusta(ctx, it.veu, { inicio: 0.1, fim: 0.2, folga: 0.005 })],
    ["saia-venus", (it) => {
      calcinha(ctx, it.tecido, { frente: 0.11, costas: 0.11, altura: 0.92, lado: 0.96 });
      const topo = (a) => lerp(0.93, 0.98, Math.abs(Math.sin(a)));
      const s = saia(ctx, it.veu, {
        topo, roda: 0.03, pregas: 12, folga: 0.01,
        fendas: [{ a: 0.4, y: 0.88, largura: 0.7 }, { a: -0.4, y: 0.88, largura: 0.7 }],
      });
      for (const b of s.bordas) friso(it.metal, b, 0.0018);
      faixa(it.tecido, s.sup, (a) => topo(a) + 0.015, (a) => topo(a) - 0.03, 0.004, { linhas: 3, lados: 64, espessura: 0.004 });
      const c = s.sup(0, topo(0) - 0.005, 0.01);
      losango(it.metal, c, 0.03, 0.04, 0.008);
    }],
  ]);
}

/* ---------- Mercúrio ---------- */

function mercurio(ctx, extra) {
  const mat = {
    tecido: criarTecido(0x2e3038, { desenho: "costuras", corDesenho: 0xe0782a, rugosidade: 0.32, metal: 0.3 }),
    metal: criarMetal(0x3a3c44, 0.25),
    gema: criarGema(0xe0782a),
  };
  return vestirItens(ctx, mat, [
    ["tiara-mercurio", (it) => tiara(ctx, it.metal, it.gema, { largura: 0.003, joia: 0.012 })],
    ["macacao-mercurio", (it) => {
      extra.cobertura["macacao-mercurio"] = macacao(ctx, it.tecido);
      gargantilha(ctx, it.tecido, { y: 1.4, altura: 0.02, folga: 0.005 });
    }],
  ]);
}

const TRAJES = { mercurio, venus, terra, marte, jupiter, saturno, urano, netuno, plutao };

/** Cor das sandálias de cada personagem; os macacões cobrem os pés. */
const SANDALIAS = { venus: 0xb8bcc8, terra: 0x2a4fb8, marte: OURO, jupiter: OURO, saturno: OURO, urano: 0x8ad0e8, netuno: 0x4a2a9a };

/**
 * Veste uma personagem dos planetas.
 * @returns {{ malhas: Record<string, THREE.SkinnedMesh[]>, cobertura: Record<string, (vestida: boolean) => void>, saia: { atualizar: () => void, empurrar: () => void } | null }}
 */
export function criarTrajePlaneta(base, malhaCorpo, id) {
  const ctx = criarContextoRoupa(base, malhaCorpo);
  const extra = { cobertura: {} };
  ctx.cobertura = extra.cobertura;
  const malhas = TRAJES[id](ctx, extra);
  if (SANDALIAS[id]) malhas[`sandalias-${id}`] = sandalias(ctx, `sandalias-${id}`, criarMetal(SANDALIAS[id], 0.4));
  const saiaFisica = ctx.saia ? { atualizar: ctx.saia.atualizar, empurrar() {} } : null;
  return { malhas, cobertura: extra.cobertura, saia: saiaFisica };
}
