/**
 * Roupas de Glacia: o macacão laranja da prisão e o body azul-marinho brilhante que ela veste
 * ao se libertar, com luvas longas e botas até a coxa.
 */
import * as THREE from "three";
import { pesosDoTronco } from "./corpo-princesa.js";
import { alisar, criarPeca, criarSuperficieCorpo, dobrarBorda, misturarPesos, recortar, vestirPeca } from "./peca-vestida.js";
import { angulo, centroEnv, criarContextoRoupa, decoteV, ehBraco, noAntebraco, pano, pecaJusta, pesCobertos, vestirItens } from "./roupas-planetas.js";
import { gradeDaTanga, montarTanga } from "./tanga-continua.js";
import { criarMetal, criarTecido } from "./tecidos-planetas.js";
import { amostrar, contornar, faixa, friso, superficieEsferica } from "./traje-princesa-lilas.js";

export const MACACAO_PRISAO = "macacao-prisao";
export const TRAJE_GLACIA = "traje-glacia";

const { lerp, smoothstep, clamp } = THREE.MathUtils;
const VOLTA = Math.PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const CHAO_PE = -0.088;

const GOLA = 1.385;
const BARRA = 0.075;
const MANGA = 0.12;
const CINTURA = 1.0;
const DECOTE = { fundo: 0.92, largura: 0.062, topo: 1.38, sentido: 1 };
const TOPO_BOTA = 0.64;

const lado = (p) => (p.x >= 0 ? "Left" : "Right");

function anexar(destino, peca) {
  const inicio = destino.pontos.length;
  peca.pontos.forEach((p, i) => destino.vertice(p, peca.pesos[i], peca.cores[i]));
  for (const i of peca.indices) destino.indices.push(inicio + i);
}

/** Superfície de uma peça pronta, para assentar bolsos e estampas sobre ela. */
function superficieDaPeca(peca, filtro) {
  const geo = peca.geometria();
  const n = geo.attributes.normal;
  const normais = peca.pontos.map((_, i) => V(n.getX(i), n.getY(i), n.getZ(i)));
  geo.dispose();
  return criarSuperficieCorpo({ pontos: peca.pontos, normais, pesos: peca.pesos, indices: peca.indices }, filtro);
}

/** Mede cada perna em fatias, para a calça cair reta. */
function medirPernas(ctx) {
  const { corpo } = ctx;
  const P = corpo.pontos;
  const I = corpo.indices;
  const semBraco = corpo.pesos.map((w) => corpo.pesoDe(w, ehBraco) === 0);
  return [1, -1].map((s) => {
    const fatias = Array.from({ length: 43 }, (_, k) => ({ y: 0.06 + k * 0.02, x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity }));
    for (let i = 0; i < I.length; i += 3) {
      for (let e = 0; e < 3; e += 1) {
        const ia = I[i + e];
        const ib = I[i + ((e + 1) % 3)];
        if (!semBraco[ia] || !semBraco[ib]) continue;
        const a = P[ia];
        const b = P[ib];
        if (a.x * s <= 0 || b.x * s <= 0) continue;
        const k0 = Math.max(0, Math.ceil((Math.min(a.y, b.y) - 0.06) / 0.02));
        const k1 = Math.min(fatias.length - 1, Math.floor((Math.max(a.y, b.y) - 0.06) / 0.02));
        for (let k = k0; k <= k1; k += 1) {
          const f = fatias[k];
          const t = a.y === b.y ? 0 : (f.y - a.y) / (b.y - a.y);
          const x = lerp(a.x, b.x, t);
          const z = lerp(a.z, b.z, t);
          f.x0 = Math.min(f.x0, x); f.x1 = Math.max(f.x1, x);
          f.z0 = Math.min(f.z0, z); f.z1 = Math.max(f.z1, z);
        }
      }
    }
    for (const f of fatias) {
      f.cx = (f.x0 + f.x1) / 2; f.cz = (f.z0 + f.z1) / 2;
      f.rx = (f.x1 - f.x0) / 2; f.rz = (f.z1 - f.z0) / 2;
    }
    /* De cima para baixo o tecido só estreita devagar. */
    for (let k = fatias.length - 2; k >= 0; k -= 1) {
      const a = fatias[k + 1];
      const b = fatias[k];
      if (b.y > 0.72) continue;
      b.rx = Math.max(b.rx, a.rx - 0.0018);
      b.rz = Math.max(b.rz, a.rz - 0.0018);
      b.cx = lerp(b.cx, a.cx, 0.5);
      b.cz = lerp(b.cz, a.cz, 0.5);
    }
    return (y) => {
      const f = clamp((y - 0.06) / 0.02, 0, fatias.length - 1.001);
      const k = Math.floor(f);
      const t = f - k;
      const a = fatias[k];
      const b = fatias[k + 1];
      return { cx: lerp(a.cx, b.cx, t), cz: lerp(a.cz, b.cz, t), rx: lerp(a.rx, b.rx, t), rz: lerp(a.rz, b.rz, t) };
    };
  });
}

const campoMacacao = (p) => Math.min(GOLA - p.y, p.y - BARRA, decoteV(p, DECOTE));

/* ---------- macacão ---------- */

function macacao(ctx, item) {
  const { corpo } = ctx;
  const { peca, origem } = recortar(corpo, (p, w) => {
    const b = corpo.pesoDe(w, ehBraco);
    return lerp(campoMacacao(p), MANGA - noAntebraco(ctx, p), smoothstep(b, 0.2, 0.6));
  });
  const solta = ctx.emVolta(ctx.solta(0.0025, 1.3));
  const quadril = ctx.emVolta(ctx.solta(0.003, 0.92));
  const pernas = medirPernas(ctx);
  const mistura = origem.map((_, i) => smoothstep(corpo.pesoDe(peca.pesos[i], ehBraco), 0.1, 0.8));

  origem.forEach(({ p, n }, i) => {
    const a = Math.atan2(p.x, p.z - centroEnv(p.y));
    const casca = p.clone().addScaledVector(n, 0.008);
    /* Tronco solto, preso na cintura pelo elástico. */
    const cintura = 1 - smoothstep(Math.abs(p.y - CINTURA), 0.01, 0.06);
    const folgaTronco = lerp(0.018, 0.008, cintura);
    const alvo = p.y < CINTURA ? quadril(a, p.y, 0.01).p : solta(a, p.y, folgaTronco).p;
    const livre = (1 - smoothstep(p.y, 1.27, 1.35)) * smoothstep(p.y, 0.8, 0.9);
    const tronco = casca.clone().lerp(alvo, livre * lerp(0.85, 0.4, cintura));

    /* Calça reta. */
    const s = p.x >= 0 ? 1 : -1;
    const sec = pernas[s > 0 ? 0 : 1](p.y);
    const ang = Math.atan2(p.x - sec.cx, p.z - sec.cz);
    const dobra = 1 + 0.04 * Math.sin(ang * 5 + p.y * 18);
    const calca = V(sec.cx + Math.sin(ang) * (sec.rx + 0.008) * dobra, p.y, sec.cz + Math.cos(ang) * (sec.rz + 0.008) * dobra);
    if (calca.x * s < 0.004) calca.x = s * 0.004;
    const kCalca = 1 - smoothstep(p.y, 0.7, 0.84);
    const baixo = tronco.lerp(calca, kCalca * 0.85);

    if (mistura[i] <= 0) {
      peca.pontos[i] = baixo;
      return;
    }

    /* Manga larga. */
    const l = lado(p);
    const braco = ctx.membro(`${l}Arm`);
    const ante = ctx.membro(`${l}ForeArm`);
    const comp = -ctx.base.articulacoes[`${l}ForeArm`].position.y;
    const d = -p.clone().applyMatrix4(braco.inv).y;
    const noAnte = d > comp;
    const mb = noAnte ? ante : braco;
    const loc = p.clone().applyMatrix4(mb.inv);
    const c = mb.ponto(Math.atan2(loc.x, loc.z), -loc.y, lerp(0.008, 0.016, smoothstep(d, 0.02, 0.2)));
    const manga = casca.clone().lerp(c.p, smoothstep(d, 0.02, 0.08));
    peca.pontos[i] = baixo.lerp(manga, mistura[i]);
  });

  alisar(peca, (i) => (origem[i].borda ? 0 : 0.8), 10);
  origem.forEach(({ p, n }, i) => {
    const q = peca.pontos[i];
    const falta = 0.005 - q.clone().sub(p).dot(n);
    if (falta > 0) q.addScaledVector(n, falta);
    peca.cores[i] = 0.94 + 0.06 * Math.sin(q.y * 40 + q.x * 30);
  });
  dobrarBorda(peca, (v) => peca.pontos[v].clone().lerp(origem[v].p, 0.7));
  const sup = superficieDaPeca(peca, (p, w) => corpo.pesoDe(w, ehBraco) < 0.3);
  anexar(item.laranja, peca);

  const sobre = (x, y, sentido, f = 0.002) => {
    const t = sup.tocar(V(x, y, sentido), V(0, 0, -sentido)) ?? ctx.noTronco(x, y, sentido);
    if (!t) return { p: V(x, y, sentido * 0.1), normal: V(0, 0, sentido), pesos: corpo.porNome(pesosDoTronco(V(x, y, 0))) };
    const normal = t.normal.clone();
    if (normal.z * sentido < 0) normal.negate();
    normal.lerp(V(0, 0, sentido), 0.4).normalize();
    return { p: t.ponto.clone().addScaledVector(normal, f), normal, pesos: t.pesos };
  };
  const emVolta = (a, y, f = 0.002) => {
    const d = V(Math.sin(a), 0, Math.cos(a));
    const c = V(0, y, centroEnv(y));
    const t = sup.tocar(c.clone().addScaledVector(d, 0.5), d.clone().negate());
    if (!t) return solta(a, y, 0.012 + f);
    return { p: t.ponto.clone().addScaledVector(d, f), normal: d, pesos: t.pesos };
  };

  /* Zíper aberto. */
  for (const s of [1, -1]) {
    const pts = [];
    for (let k = 0; k <= 40; k += 1) {
      const t = k / 40;
      const y = lerp(DECOTE.fundo, DECOTE.topo - 0.01, t);
      const x = s * (DECOTE.largura * ((y - DECOTE.fundo) / (DECOTE.topo - DECOTE.fundo)) + 0.003);
      pts.push(sobre(x, y, 1, 0.0015));
    }
    friso(item.metal, pts, 0.0018);
    pts.forEach((c) => {
      item.metal.juntar(new THREE.BoxGeometry(0.005, 0.004, 0.003).translate(c.p.x - s * 0.0015, c.p.y, c.p.z + 0.001), c.pesos);
    });
  }
  const fecho = sobre(0, DECOTE.fundo - 0.004, 1, 0.003);
  item.metal.juntar(new THREE.BoxGeometry(0.01, 0.012, 0.006).translate(fecho.p.x, fecho.p.y, fecho.p.z), fecho.pesos);
  item.metal.juntar(new THREE.BoxGeometry(0.006, 0.018, 0.003).translate(fecho.p.x, fecho.p.y - 0.014, fecho.p.z + 0.003), fecho.pesos);
  friso(item.metal, Array.from({ length: 8 }, (_, k) => sobre(0, lerp(DECOTE.fundo, 0.86, k / 7), 1, 0.001)), 0.0018);

  /* Colarinho de camisa. */
  const abertura = 0.5;
  const volta = ctx.emVolta();
  const pescoco = (a, y, f) => {
    const c = volta(a, 1.395, f);
    c.p.y = y;
    return c;
  };
  const topoGola = (aa) => lerp(1.385, 1.41, smoothstep(aa, 0.5, 1.8));
  const colarinho = amostrar(56, 6, (u, v) => {
    const a = lerp(abertura, VOLTA - abertura, u);
    const aa = Math.abs(angulo(a));
    const topo = topoGola(aa);
    const alto = pescoco(a, topo, 0.01);
    /* Pontas do colarinho caem sobre o peito. */
    const ponta = 1 - smoothstep(aa, abertura, 1.5);
    const yBaixo = lerp(topo - 0.04, 1.315, ponta ** 1.4);
    const aBaixo = a + Math.sign(Math.sin(a)) * 0.25 * ponta;
    const baixo = emVolta(aBaixo, yBaixo, 0.008);
    if (ponta > 0) {
      const x = Math.sign(Math.sin(a)) * lerp(0.075, 0.1, smoothstep(aa, abertura, 1.2));
      const frente = sobre(x, yBaixo, 1, 0.008);
      baixo.p.lerp(frente.p, ponta);
      baixo.pesos = misturarPesos(baixo.pesos, frente.pesos, ponta);
    }
    const p = alto.p.clone().lerp(baixo.p, v);
    const normal = V(Math.sin(a), 0.4, Math.cos(a)).normalize();
    p.addScaledVector(normal, 0.006 * Math.sin(v * Math.PI));
    return { p, normal, pesos: misturarPesos(alto.pesos, baixo.pesos, v) };
  });
  pano(item.laranja, colarinho, { espessura: 0.003, tom: 1.02 });
  const iniGola = item.laranja.cores.length;
  friso(item.laranja, colarinho[colarinho.length - 1], 0.0013);
  for (let i = iniGola; i < item.laranja.cores.length; i += 1) item.laranja.cores[i] = 0.75;
  const pe = amostrar(40, 2, (u, v) => {
    const a = lerp(abertura, VOLTA - abertura, u);
    return pescoco(a, lerp(1.37, topoGola(Math.abs(angulo(a))), v), 0.006);
  });
  pano(item.laranja, pe, { espessura: 0.002 });

  /* Mangas dobradas. */
  for (const l of ["Left", "Right"]) {
    const ante = ctx.membro(`${l}ForeArm`);
    faixa(item.laranja, ante.ponto, MANGA - 0.05, MANGA + 0.004, (v) => 0.019 + 0.004 * Math.abs(Math.sin(v * Math.PI * 2)), { linhas: 8, lados: 24, espessura: 0.006, tom: 0.9 });
  }

  /* Cós elástico e passantes. */
  const cos = amostrar(64, 3, (u, v) => {
    const a = lerp(0.12, VOLTA - 0.12, u);
    return emVolta(a, CINTURA + 0.014 - v * 0.028, 0.004 + 0.0015 * Math.sin(u * 200));
  });
  pano(item.laranja, cos, { espessura: 0.003, tom: 0.9 });
  const iniCos = item.laranja.cores.length;
  friso(item.laranja, cos[0], 0.0012);
  friso(item.laranja, cos[cos.length - 1], 0.0012);
  for (let i = iniCos; i < item.laranja.cores.length; i += 1) item.laranja.cores[i] = 0.7;
  for (const a of [0.7, 1.6, 2.5, -0.7, -1.6, -2.5, Math.PI]) {
    const passante = amostrar(1, 3, (u, v) => emVolta(a + (u - 0.5) * 0.1, CINTURA + 0.024 - v * 0.048, 0.009));
    pano(item.laranja, passante, { espessura: 0.003, tom: 0.8 });
  }

  /* Bolsos. */
  const bolso = (cx, cy, mx, my, sentido, f = 0.003) => {
    const g = amostrar(8, 8, (u, v) => {
      const canto = v > 0.8 ? 1 - (v - 0.8) * 0.8 : 1;
      return sobre(cx + (u * 2 - 1) * mx * canto, cy + my - v * 2 * my, sentido, f);
    });
    pano(item.laranja, g, { espessura: 0.003, tom: 0.93 });
    const ini = item.laranja.cores.length;
    contornar(item.laranja, g, 0.0012);
    for (let i = ini; i < item.laranja.cores.length; i += 1) item.laranja.cores[i] = 0.7;
  };
  bolso(0.08, 1.2, 0.032, 0.035, 1);
  for (const s of [1, -1]) {
    bolso(s * 0.075, 0.88, 0.045, 0.05, -1);
    bolso(s * 0.1, 0.62, 0.04, 0.06, 1, 0.004);
  }

  return sobre;
}

/** Estampa "DEPT OF CORRECTIONS" com coordenadas de textura próprias. */
function estampa(ctx, sobre, material, nome, cx, cy, largura, altura, sentido, f = 0.0025) {
  const peca = criarPeca();
  const uv = [];
  const nx = 12;
  const ny = 6;
  for (let j = 0; j <= ny; j += 1) {
    for (let i = 0; i <= nx; i += 1) {
      const u = i / nx;
      const v = j / ny;
      const x = cx + sentido * (u - 0.5) * largura;
      const c = sobre(x, cy + (v - 0.5) * altura, sentido, f);
      peca.vertice(c.p, c.pesos);
      uv.push(u, v);
    }
  }
  for (let j = 0; j < ny; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      const a = j * (nx + 1) + i;
      const b = a + 1;
      const c = a + nx + 1;
      const d = c + 1;
      peca.tri(a, b, c);
      peca.tri(b, d, c);
    }
  }
  const geo = peca.geometria();
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  const malha = vestirPeca(ctx.base, ctx.malhaCorpo, nome, geo, material);
  malha.userData.semSombra = true;
  malha.castShadow = false;
  malha.renderOrder = 1;
  return malha;
}

function materialEstampa(base) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const c = canvas.getContext("2d");
  c.clearRect(0, 0, 512, 256);
  c.fillStyle = "#1c1410";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.font = "900 96px Impact, 'Arial Narrow', Arial, sans-serif";
  c.fillText("DEPT OF", 256, 70, 480);
  c.fillText("CORRECTIONS", 256, 186, 490);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = new THREE.MeshStandardMaterial({
    map: tex, transparent: true, alphaTest: 0.3, roughness: 0.9, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  base.disposaveis.push(tex, mat);
  return mat;
}

/* ---------- calçados ---------- */

const PE = [[-0.068, 0.002, 0.03], [-0.062, 0.02, 0.06], [-0.046, 0.031, 0.068], [-0.02, 0.034, 0.064], [0.01, 0.035, 0.062], [0.04, 0.038, 0.06], [0.08, 0.041, 0.046], [0.11, 0.041, 0.038], [0.135, 0.035, 0.032], [0.155, 0.022, 0.024], [0.168, 0.002, 0.012]];

function secaoPe(z) {
  let k = PE.findIndex((s) => s[0] > z);
  if (k <= 0) k = k === 0 ? 1 : PE.length - 1;
  const t = clamp((z - PE[k - 1][0]) / (PE[k][0] - PE[k - 1][0]), 0, 1);
  return { w: lerp(PE[k - 1][1], PE[k][1], t) * 1.08, h: lerp(PE[k - 1][2], PE[k][2], t) };
}

function tenis(ctx, item) {
  const z0 = PE[0][0];
  const z1 = PE[PE.length - 1][0];
  for (const l of ["Left", "Right"]) {
    const m = ctx.corpo.paraModelo(ctx.base.articulacoes[`${l}Foot`]);
    const tubo = (peca, forma, tom = 1) => {
      let anterior = null;
      for (let i = 0; i <= 40; i += 1) {
        const z = lerp(z0, z1, i / 40);
        const ponta = smoothstep(z, 0.07, 0.11);
        const pesos = ctx.corpo.porNome([[`${l}Foot`, 1 - ponta], [`${l}ToeBase`, ponta]]);
        const anel = Array.from({ length: 20 }, (_, k) => {
          const [x, y] = forma(z, (k / 20) * VOLTA);
          return peca.vertice(V(x, CHAO_PE + y, z).applyMatrix4(m), pesos, tom);
        });
        if (anterior) peca.ligar(anterior, anel);
        else peca.tampar(anel, true);
        anterior = anel;
      }
      peca.tampar(anterior, false);
    };
    const sola = 0.016;
    tubo(item.sola, (z, a) => {
      const { w } = secaoPe(z);
      const fecha = smoothstep(Math.min(z - z0, z1 - z), 0, 0.012);
      const h = sola * lerp(0.3, 1, fecha);
      const c = Math.cos(a);
      const s = Math.sin(a);
      return [Math.sign(s) * Math.abs(s) ** 0.4 * (w + 0.003 * fecha), sola / 2 + Math.sign(c) * Math.abs(c) ** 0.4 * (h / 2)];
    });
    tubo(item.lona, (z, a) => {
      const { w, h } = secaoPe(z);
      const b0 = sola - 0.002;
      const alto = Math.max(0.004, h - b0 + 0.008);
      const c = Math.cos(a);
      const s = Math.sin(a);
      const y = c > 0 ? b0 + alto * 0.3 + alto * 0.7 * c ** 0.8 : b0 + alto * 0.3 * (1 + c);
      return [Math.sign(s) * Math.abs(s) ** (c > 0 ? 0.75 : 0.25) * w, y];
    });
  }
}

/* ---------- traje de quando se liberta ---------- */

function medidasBody(ctx) {
  const { seio } = ctx;
  const topo = (x, z) => {
    const ax = Math.abs(x);
    const frente = smoothstep(z, -0.04, 0.04);
    const copa = Math.exp(-(((ax - seio.x) / 0.045) ** 2));
    const f = seio.y + 0.012 + 0.045 * copa;
    const costas = 1.09 + 0.04 * smoothstep(ax, 0, 0.12);
    return lerp(costas, f, frente);
  };
  /* Cava alta: sobe nas laterais do quadril. */
  const cava = (x, z) => {
    const ax = Math.abs(x);
    const atras = smoothstep(-z, 0, 0.06);
    const frente = 0.74 + 0.23 * clamp((ax - 0.02) / 0.14, 0, 1) ** 0.8;
    const costas = 0.74 + 0.23 * clamp((ax - 0.015) / 0.15, 0, 1) ** 0.7;
    return lerp(frente, costas, atras);
  };
  return { topo, cava, campo: (p) => Math.min(topo(p.x, p.z) - p.y, p.y - cava(p.x, p.z)) };
}

function body(ctx, item, med) {
  const { corpo, seio } = ctx;
  pecaJusta(ctx, item.latex, med.campo, { folga: 0.005, esticar: false, alisarVezes: 2 });
  const tanga = gradeDaTanga(corpo, {
    topoFrente: () => 0.9, topoCostas: () => 0.9, frente: 0.07, costas: 0.05, gancho: 0.024, folga: 0.007, linhas: 48, colunas: 16,
  });
  montarTanga(item.latex, tanga, 0.002);

  /* Bojos moldados. */
  for (const s of [1, -1]) {
    const centro = V(s * (seio.x - 0.006), seio.y - 0.006, 0.06);
    const medir = superficieEsferica(corpo, centro, 0.15);
    const g = amostrar(24, 18, (u, v) => {
      const az = lerp(-0.75, 1.6, u);
      const alto = 0.62 * Math.sin(Math.PI * lerp(0.15, 0.85, u)) - 0.05;
      const el = lerp(alto, -1.15 + 0.3 * Math.abs(u - 0.5), v);
      const d = V(s * Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
      const m = medir(d);
      const r = m.pesos ? m.r : 0.07;
      const volume = 0.007 + 0.002 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v);
      const p = centro.clone().addScaledVector(d, r + volume);
      if (p.x * s < 0.001) p.x = s * 0.001;
      return { p, normal: d, pesos: misturarPesos(m.pesos ?? ctx.peito, ctx.peito, 0.5) };
    });
    pano(item.latex, g, { espessura: 0.003, tom: 1.1 });
    friso(item.costura, g[g.length - 1], 0.0016);
    friso(item.costura, g[0], 0.0014);
    friso(item.costura, g.map((l) => l[12]), 0.001);
  }

  /* Costuras verticais. */
  const frente = ctx.frente(-0.14, 0.14, 0.86, 1.3, 1, { nx: 28, ny: 44 });
  const costas = ctx.frente(-0.14, 0.14, 0.86, 1.2, -1, { nx: 28, ny: 34 });
  for (const s of [1, -1]) {
    const f = Array.from({ length: 30 }, (_, k) => {
      const t = k / 29;
      return frente(s * lerp(seio.x, 0.035, t), lerp(seio.y - 0.06, 0.88, t), 0.006);
    });
    friso(item.costura, f, 0.0014);
    const c = Array.from({ length: 24 }, (_, k) => costas(s * lerp(0.06, 0.035, k / 23), lerp(1.1, 0.92, k / 23), 0.006));
    friso(item.costura, c, 0.0014);
  }
}

function luvas(ctx, item) {
  const { corpo } = ctx;
  for (const l of ["Left", "Right"]) {
    const s = l === "Left" ? 1 : -1;
    const braco = ctx.membro(`${l}Arm`);
    const { peca, origem } = recortar(corpo, (p, w) => {
      if (p.x * s <= 0) return -1;
      const b = corpo.pesoDe(w, ehBraco);
      const d = -p.clone().applyMatrix4(braco.inv).y;
      return Math.min(d - 0.13, (b - 0.5) * 0.1);
    });
    origem.forEach(({ p, n }, i) => peca.pontos[i].copy(p).addScaledVector(n, 0.0022));
    dobrarBorda(peca, (v) => peca.pontos[v].clone().lerp(origem[v].p, 0.8));
    anexar(item.latex, peca);
  }
}

function botas(ctx, item) {
  const { corpo } = ctx;
  const { peca, origem } = recortar(corpo, (p, w) => {
    if (corpo.pesoDe(w, ehBraco) > 0) return -1;
    const dedos = corpo.pesoDe(w, (n) => n.endsWith("ToeBase"));
    return Math.min(TOPO_BOTA - p.y, p.y - 0.012, (0.9 - dedos) * 0.05);
  });
  origem.forEach(({ p, n }, i) => peca.pontos[i].copy(p).addScaledVector(n, 0.003 + 0.0015 * smoothstep(p.y, TOPO_BOTA - 0.03, TOPO_BOTA - 0.02)));
  dobrarBorda(peca, (v) => peca.pontos[v].clone().lerp(origem[v].p, 0.8), (p) => p.y > 0.3);
  anexar(item.latex, peca);
  pesCobertos(ctx, item.latex);
}

/* ---------- montagem ---------- */

function indicesVisiveis(ctx, coberta) {
  const escondido = ctx.corpo.pontos.map((p, i) => coberta(p, ctx.corpo.pesos[i]));
  const idx = ctx.corpo.indices;
  const visiveis = [];
  for (let i = 0; i < idx.length; i += 3) {
    if (escondido[idx[i]] && escondido[idx[i + 1]] && escondido[idx[i + 2]]) continue;
    visiveis.push(idx[i], idx[i + 1], idx[i + 2]);
  }
  return new THREE.Uint32BufferAttribute(visiveis, 1);
}

/**
 * Veste os dois trajes de Glacia.
 * @returns {{ malhas: Record<string, THREE.SkinnedMesh[]>, cobrir: (id: string | null) => void }}
 */
export function criarTrajeGlacia(base, malhaCorpo) {
  const ctx = criarContextoRoupa(base, malhaCorpo);
  const { corpo } = ctx;
  const materiais = {
    laranja: criarTecido(0xd9621c, { desenho: "cetim", corDesenho: 0xc4541a, rugosidade: 0.88, metal: 0 }),
    metal: criarMetal(0xb8bcc4, 0.35),
    lona: new THREE.MeshStandardMaterial({ color: 0x2c2e34, vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }),
    sola: new THREE.MeshStandardMaterial({ color: 0xe8e4dc, vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }),
    latex: new THREE.MeshPhysicalMaterial({ color: 0x14286a, vertexColors: true, roughness: 0.2, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.1, side: THREE.DoubleSide }),
    costura: new THREE.MeshStandardMaterial({ color: 0x050a1e, vertexColors: true, roughness: 0.35, side: THREE.DoubleSide }),
  };
  const med = medidasBody(ctx);
  let sobre = null;
  const malhas = vestirItens(ctx, materiais, [
    [MACACAO_PRISAO, (it) => {
      sobre = macacao(ctx, it);
      tenis(ctx, it);
    }],
    [TRAJE_GLACIA, (it) => {
      body(ctx, it, med);
      luvas(ctx, it);
      botas(ctx, it);
    }],
  ]);
  const tinta = materialEstampa(base);
  malhas[MACACAO_PRISAO].push(
    estampa(ctx, sobre, tinta, `${MACACAO_PRISAO}-estampa-costas`, 0, 1.23, 0.2, 0.1, -1),
    estampa(ctx, sobre, tinta, `${MACACAO_PRISAO}-estampa-peito`, 0.08, 1.205, 0.054, 0.027, 1, 0.0055),
  );

  const geo = malhaCorpo.geometry;
  const todos = geo.index;
  const coberturas = {
    [MACACAO_PRISAO]: indicesVisiveis(ctx, (p, w) => {
      if (corpo.pesoDe(w, ehBraco) > 0.5) return noAntebraco(ctx, p) < MANGA - 0.03;
      if (p.y < 0.05) return true;
      return campoMacacao(p) > 0.02;
    }),
    [TRAJE_GLACIA]: indicesVisiveis(ctx, (p, w) => {
      if (corpo.pesoDe(w, ehBraco) > 0.5) return -p.clone().applyMatrix4(ctx.membro(`${lado(p)}Arm`).inv).y > 0.16;
      if (p.y < TOPO_BOTA - 0.03) return true;
      return med.campo(p) > 0.008;
    }),
  };
  return {
    malhas,
    cobrir: (id) => geo.setIndex(coberturas[id] ?? todos),
  };
}
