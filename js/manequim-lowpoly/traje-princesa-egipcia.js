/**
 * Traje da princesa egípcia: toucado com uraeus e véu translúcido até o chão, colar usekh,
 * braçadeiras de ouro, cinto listrado com saia branca aberta e sandálias de tiras douradas.
 */
import * as THREE from "three";
import { CENTRO_PERUCA, naPeruca, normalDaPeruca, phiNaAltura, sobreAPeruca } from "./cabelo-princesa-egipcia.js";
import { pesosDoTronco } from "./corpo-princesa.js";
import { criarPeca, criarSuperficieCorpo, misturarPesos, vestirPeca } from "./peca-vestida.js";
import { centroEnv, criarContextoRoupa, ehBraco, pesosDaSaia, vestirItens } from "./roupas-planetas.js";
import { gradeDaTanga, montarTanga } from "./tanga-continua.js";
import { tubo } from "./traje-ossos.js";
import { amostrar, faixa, friso, losango, placa, tabela } from "./traje-princesa-lilas.js";
import { criarSandalias } from "./vestido-dama-veu.js";

const { lerp, smoothstep, clamp } = THREE.MathUtils;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const VOLTA = Math.PI * 2;

const OURO = 0xd9a94c;
const LAPIS = 0x1a3c8c;
const LINHO = 0xddd6c8;

/* ---------- estampas ---------- */

const rgb = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
const T_OURO = rgb(0xe2b257);
const T_OURO_ESCURO = rgb(0x8a5e22);
const T_LAPIS = rgb(0x1c44a0);
const T_LAPIS_CLARO = rgb(0x3f78c8);
const T_MARFIM = rgb(0xeadfc4);

function textura(dados, w, h, srgb) {
  const t = new THREE.DataTexture(dados, w, h, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

/**
 * Material de incrustação: `desenho(u, v)` devolve [cor, ouro (0 ou 1), relevo].
 * O ouro sai metálico e o lápis-lazúli fosco.
 */
function criarIncrustacao(base, w, h, desenho) {
  const cor = new Uint8Array(w * h * 4);
  const dados = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const [c, ouro, relevo] = desenho((x + 0.5) / w, (y + 0.5) / h);
      const k = (y * w + x) * 4;
      const tom = 0.72 + 0.32 * relevo;
      for (let i = 0; i < 3; i += 1) cor[k + i] = clamp(c[i] * tom, 0, 255);
      cor[k + 3] = 255;
      dados[k] = relevo * 255;
      dados[k + 1] = (ouro ? 0.36 : 0.5) * 255;
      dados[k + 2] = (ouro ? 0.3 : 0.05) * 255;
      dados[k + 3] = 255;
    }
  }
  const mapa = textura(cor, w, h, true);
  const orm = textura(dados, w, h, false);
  base.disposaveis.push(mapa, orm);
  return new THREE.MeshStandardMaterial({
    map: mapa, roughnessMap: orm, metalnessMap: orm, bumpMap: orm, bumpScale: 0.6,
    roughness: 1, metalness: 1, vertexColors: true, side: THREE.DoubleSide,
  });
}

const frac = (x) => x - Math.floor(x);
const ouro = (r = 0.8) => [T_OURO, 1, r];
const sulco = () => [T_OURO_ESCURO, 1, 0.2];
const lapis = (r = 0.6, claro = false) => [claro ? T_LAPIS_CLARO : T_LAPIS, 0, r];
const abaula = (t) => 0.35 + 0.65 * Math.sin(clamp(t, 0, 1) * Math.PI);

/** Fileira de contas tubulares entre `a` e `b`. */
function contas(u, v, a, b, n, tipo) {
  const t = (v - a) / (b - a);
  const c = frac(u * n);
  if (c < 0.12 || t < 0.06 || t > 0.94) return sulco();
  const r = abaula((c - 0.12) / 0.88);
  return tipo === "ouro" ? ouro(r) : lapis(r, tipo === "claro");
}

function criarMateriais(base) {
  const metal = (cor, rugosidade = 0.34) => new THREE.MeshStandardMaterial({ color: cor, vertexColors: true, roughness: rugosidade, metalness: 0.35, side: THREE.DoubleSide });
  return {
    ouro: metal(OURO),
    lapis: new THREE.MeshStandardMaterial({ color: LAPIS, vertexColors: true, roughness: 0.4, metalness: 0.1, side: THREE.DoubleSide }),
    linho: new THREE.MeshStandardMaterial({ color: LINHO, vertexColors: true, roughness: 0.85, metalness: 0, side: THREE.DoubleSide }),
    /* Colar: fileiras concêntricas de contas; v = 0 junto ao pescoço. */
    usekh: criarIncrustacao(base, 128, 256, (u, v) => {
      if (v < 0.1) return contas(u, v, 0, 0.1, 8, "ouro");
      if (v < 0.13) return ouro();
      if (v < 0.36) return contas(u, v, 0.13, 0.36, 6, "lapis");
      if (v < 0.4) return ouro();
      if (v < 0.5) return Math.floor(u * 8) % 2 ? contas(u, v, 0.4, 0.5, 8, "ouro") : contas(u, v, 0.4, 0.5, 8, "claro");
      if (v < 0.54) return ouro();
      if (v < 0.78) return contas(u, v, 0.54, 0.78, 6, "lapis");
      if (v < 0.83) return ouro();
      return contas(u, v, 0.83, 1, 6, "ouro");
    }),
    /* Cinto: faixa larga de ouro em cima e contas azuis embaixo. */
    cinto: criarIncrustacao(base, 128, 128, (u, v) => {
      if (v < 0.08) return ouro(abaula(v / 0.08));
      if (v < 0.11) return sulco();
      if (v < 0.52) return contas(u, v, 0.11, 0.52, 6, "ouro");
      if (v < 0.58) return ouro();
      if (v < 0.86) return contas(u, v, 0.58, 0.86, 8, "lapis");
      if (v < 0.9) return sulco();
      return ouro(abaula((v - 0.9) / 0.1));
    }),
    /* Avental: listras verticais de ouro e lápis; u atravessa o painel inteiro. */
    avental: criarIncrustacao(base, 256, 64, (u, v) => {
      const x = Math.abs(u - 0.5) * 2;
      if (x > 0.93) return [T_MARFIM, 0, 0.7];
      if (x > 0.9) return sulco();
      const faixas = [[0.07, "ouro"], [0.2, "lapis"], [0.27, "ouro"], [0.47, "placa"], [0.54, "ouro"], [0.68, "lapis"], [0.75, "ouro"], [0.9, "placa"]];
      let a = 0;
      for (const [b, tipo] of faixas) {
        if (x <= b) {
          const t = (x - a) / (b - a);
          if (t < 0.06 && a > 0) return sulco();
          if (tipo === "ouro") return ouro(abaula(t));
          if (tipo === "lapis") {
            const c = frac(v * 4);
            return c < 0.14 ? ouro(0.6) : lapis(abaula(c));
          }
          const d = Math.abs(t - 0.5) + Math.abs(frac(v * 2) - 0.5);
          if (d < 0.16) return lapis(0.7, true);
          if (d > 0.3 && d < 0.36) return sulco();
          return ouro(0.8);
        }
        a = b;
      }
      return ouro();
    }),
    /* Borda do véu: losangos e blocos de lápis sobre ouro; u corre ao longo da borda. */
    borda: criarIncrustacao(base, 128, 64, (u, v) => {
      if (v < 0.14 || v > 0.86) return ouro();
      if (v < 0.2 || v > 0.8) return sulco();
      const t = (v - 0.2) / 0.6;
      const c = frac(u * 2);
      const d = Math.abs(c - 0.5) + Math.abs(t - 0.5);
      if (Math.floor(u * 2) % 2 === 0) return d < 0.36 ? lapis(abaula(d / 0.36)) : ouro();
      return c > 0.3 && c < 0.7 && t > 0.3 && t < 0.7 ? lapis(0.6, true) : ouro();
    }),
    /* Braçadeira gravada. */
    gravado: criarIncrustacao(base, 128, 64, (u, v) => {
      if (v < 0.14 || v > 0.86) return ouro(0.95);
      if (v < 0.19 || v > 0.81) return sulco();
      const t = (v - 0.19) / 0.62;
      const c = frac(u * 2);
      const d = Math.abs(c - 0.5) + Math.abs(t - 0.5);
      if (Math.abs(d - 0.4) < 0.05 || d < 0.1) return sulco();
      return ouro(0.55 + 0.3 * (1 - d));
    }),
    veu: criarVeu(),
  };
}

/** Tule translúcido, mais denso quando visto de lado. */
function criarVeu() {
  const material = new THREE.MeshStandardMaterial({
    color: 0xaab6c8, vertexColors: true, roughness: 0.7, metalness: 0,
    transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide,
  });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", `
float rasante = 1.0 - abs( dot( normalize( normal ), normalize( vViewPosition ) ) );
diffuseColor.a = clamp( diffuseColor.a + 0.4 * rasante * rasante, 0.0, 0.7 );
#include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => "veu-egipcio";
  return material;
}

/* ---------- ferramentas ---------- */

/** Malha simples com coordenadas de textura a partir de uma grade { p, normal, pesos }. */
function estampar(peca, grade, uv, { fechada = false, tom = () => 1 } = {}) {
  peca.uv ??= [];
  const linhas = grade.length - 1;
  const nc = grade[0].length;
  const colunas = fechada ? nc : nc - 1;
  const ids = grade.map((l, j) => {
    const linha = [];
    for (let i = 0; i <= colunas; i += 1) {
      const c = l[i % nc];
      const u = i / colunas;
      const v = j / linhas;
      linha.push(peca.vertice(c.p, c.pesos, tom(u, v)));
      peca.uv[linha[i]] = uv(u, v, c);
    }
    return linha;
  });
  const a = grade[0][0].p;
  const n = new THREE.Vector3().crossVectors(grade[0][1].p.clone().sub(a), grade[1][0].p.clone().sub(a));
  const virar = n.dot(grade[0][0].normal) < 0;
  for (let j = 0; j < linhas; j += 1) {
    for (let i = 0; i < colunas; i += 1) {
      const [p0, p1, p2, p3] = [ids[j][i], ids[j][i + 1], ids[j + 1][i], ids[j + 1][i + 1]];
      if (virar) {
        peca.tri(p0, p2, p1);
        peca.tri(p1, p2, p3);
      } else {
        peca.tri(p0, p1, p2);
        peca.tri(p1, p3, p2);
      }
    }
  }
  return grade;
}

/** Recalcula as normais de uma grade aberta, viradas para o lado da normal original. */
function renormar(grade) {
  const nj = grade.length - 1;
  const ni = grade[0].length - 1;
  for (let j = 0; j <= nj; j += 1) {
    for (let i = 0; i <= ni; i += 1) {
      const du = grade[j][Math.min(ni, i + 1)].p.clone().sub(grade[j][Math.max(0, i - 1)].p);
      const dv = grade[Math.min(nj, j + 1)][i].p.clone().sub(grade[Math.max(0, j - 1)][i].p);
      const n = du.cross(dv);
      if (n.lengthSq() < 1e-14) continue;
      n.normalize();
      if (n.dot(grade[j][i].normal) < 0) n.negate();
      grade[j][i].normal = n;
    }
  }
  return grade;
}

const afastar = (c, f) => ({ ...c, p: c.p.clone().addScaledVector(c.normal, f) });

/** Interpola uma tabela [[x, y], ...] numa curva suave. */
function curva(pontos) {
  const n = pontos.length;
  const incl = pontos.map((_, i) => {
    const [x0, y0] = pontos[Math.max(0, i - 1)];
    const [x1, y1] = pontos[Math.min(n - 1, i + 1)];
    return (y1 - y0) / (x1 - x0);
  });
  return (x) => {
    if (x <= pontos[0][0]) return pontos[0][1];
    if (x >= pontos[n - 1][0]) return pontos[n - 1][1];
    let i = 0;
    while (pontos[i + 1][0] < x) i += 1;
    const [x0, y0] = pontos[i];
    const [x1, y1] = pontos[i + 1];
    const h = x1 - x0;
    const t = (x - x0) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * h * incl[i] + (3 * t2 - 2 * t3) * y1 + (t3 - t2) * h * incl[i + 1];
  };
}

/* ---------- toucado ---------- */

function toucado(ctx, it) {
  const pesos = ctx.cabeca;
  const naTesta = (az, phi, f) => ({ p: naPeruca(az, phi, f), normal: normalDaPeruca(az, phi), pesos });
  /* Faixas de ouro e lápis nas têmporas, que seguem por baixo do véu. */
  const alturaFaixa = (az) => 1.56 - 0.01 * smoothstep(az, 0.6, 1.6);
  for (const s of [1, -1]) {
    const g = amostrar(24, 2, (u, v) => {
      const az = lerp(0.7, 1.75, u);
      return naTesta(s * az, phiNaAltura(alturaFaixa(az) + (0.5 - v) * 0.013), 0.0055);
    });
    placa(it.ouro, g.map((l) => l.map((c) => afastar(c, -0.001))), { espessura: 0.004 });
    estampar(it.borda, g, (u, v) => [u * 2.5, v]);
    friso(it.ouro, g[0], 0.0015);
    friso(it.ouro, g[2], 0.0015);
    friso(it.ouro, g.map((l) => l[0]), 0.0018);
  }

  /* Fio de ouro do alto da cabeça até a testa. */
  const fio = [];
  for (let k = 0; k <= 16; k += 1) {
    const phi = lerp(-0.3, 0.8, k / 16);
    fio.push(naTesta(phi < 0 ? Math.PI : 0, Math.max(0.03, Math.abs(phi)), 0.003));
  }
  friso(it.ouro, fio, 0.0024);

  /* Uraeus: corpo erguido da naja com o capelo aberto e a cabeça inclinada para a frente. */
  const eixo = (v) => {
    const phi = lerp(phiNaAltura(1.538), 0.72, v);
    const c = naTesta(0, phi, 0.009 + 0.004 * Math.sin(v * Math.PI));
    return c;
  };
  const meia = tabela([[0, 0.004], [0.08, 0.007], [0.4, 0.0065], [0.62, 0.008], [0.78, 0.012], [0.9, 0.0095], [1, 0.004]]);
  const corpoNaja = amostrar(8, 20, (u, v) => {
    const c = eixo(v);
    const d = u * 2 - 1;
    c.p.x += d * meia(v);
    c.p.addScaledVector(c.normal, 0.003 * (1 - d * d));
    return c;
  });
  placa(it.ouro, corpoNaja, { espessura: 0.006 });
  friso(it.ouro, corpoNaja.map((l) => l[0]), 0.0014);
  friso(it.ouro, corpoNaja.map((l) => l[8]), 0.0014);
  for (const v of [0.14, 0.3, 0.46, 0.62]) {
    const g = amostrar(4, 3, (a, b) => {
      const vv = v + (b - 0.5) * 0.11;
      const c = eixo(vv);
      const d = a * 2 - 1;
      c.p.x += d * meia(vv) * 0.6;
      c.p.addScaledVector(c.normal, 0.0042 - 0.001 * d * d);
      return c;
    });
    placa(it.lapis, g, { espessura: 0.002 });
  }
  losango(it.lapis, afastar(eixo(0.8), 0.004), 0.012, 0.014, 0.004);
  const cabecaNaja = eixo(0.98).p;
  it.ouro.juntar(new THREE.SphereGeometry(0.0065, 10, 8).scale(0.9, 0.8, 1.5).translate(0, cabecaNaja.y + 0.002, cabecaNaja.z + 0.006), pesos);
}

/* ---------- véu ---------- */

const TOPO_VEU = 1.3;
const MEIO_VEU = 0.85;
const BARRA_VEU = 0.03;
const ABAIXO = V(0, -1, 0);

/**
 * Ossos próprios do traje: os do véu, pendurados no peito, balançam com o movimento do corpo;
 * os dos aventais giram inteiros quando as pernas os empurram.
 */
function criarOssosTraje(ctx) {
  const { base } = ctx;
  const ossos = [...ctx.saia.esqueleto.bones];
  const peito = base.modelo.Spine2;
  const criar = (pai, nome, x, y, z) => {
    const o = new THREE.Bone();
    o.name = nome;
    o.position.set(x, y, z);
    pai.add(o);
    ossos.push(o);
    return ossos.length - 1;
  };
  const cima = criar(peito, "VeuCima", 0, TOPO_VEU, -0.08);
  const baixo = criar(ossos[cima], "VeuBaixo", 0, MEIO_VEU - TOPO_VEU, -0.04);
  const coxaY = base.articulacoes.LeftUpLeg.position.y;
  const aventalFrente = criar(base.articulacoes.Hips, "AventalFrente", 0, coxaY, 0);
  const aventalTras = criar(base.articulacoes.Hips, "AventalTras", 0, coxaY, 0);
  base.grupo.updateMatrixWorld(true);
  const esqueleto = new THREE.Skeleton(ossos);
  base.disposaveis.push(esqueleto);

  const oCima = ossos[cima];
  const oBaixo = ossos[baixo];
  const { LeftUpLeg, RightUpLeg, Hips } = base.articulacoes;
  const pos = new THREE.Vector3();
  const anterior = new THREE.Vector3();
  const vel = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const qPai = new THREE.Quaternion();
  const qPe = new THREE.Quaternion();
  const qGiro = new THREE.Quaternion();
  const euler = new THREE.Euler(0, 0, 0, "YXZ");
  const perna = new THREE.Vector3();
  const dc = new THREE.Vector3();
  const dl = new THREE.Vector3();
  const pernas = ["Left", "Right"].map((l) => ({ coxa: base.articulacoes[`${l}UpLeg`], canela: base.articulacoes[`${l}Leg`], dc: V(0, -1, 0), dl: V(0, -1, 0) }));
  const estado = { x: 0, vx: 0, z: 0, vz: 0, x2: 0, vx2: 0, z2: 0, vz2: 0 };
  let tempo = 0;
  let iniciado = false;

  const mola = (k, alvo, dt, rigidez) => {
    const vk = `v${k}`;
    estado[vk] += ((alvo - estado[k]) * rigidez - estado[vk] * 2 * Math.sqrt(rigidez) * 0.7) * dt;
    estado[k] += estado[vk] * dt;
  };

  return {
    esqueleto, cima, baixo, aventalFrente, aventalTras,
    atualizarSaia() {
      let avanco = 0;
      let recuo = 0;
      for (const l of pernas) {
        l.dc.copy(ABAIXO).applyQuaternion(l.coxa.quaternion);
        l.dl.copy(ABAIXO).applyQuaternion(q.multiplyQuaternions(l.coxa.quaternion, l.canela.quaternion));
        const ang = Math.atan2(l.dc.z, -l.dc.y);
        avanco = Math.max(avanco, ang);
        recuo = Math.max(recuo, -ang);
      }
      /* Folga para o avental pender reto com as pernas quase paradas. */
      ossos[aventalFrente].rotation.x = -clamp((avanco - 0.1) * 1.15, 0, 1.3);
      ossos[aventalTras].rotation.x = clamp((recuo - 0.1) * 1.2, 0, 1.0);
      /* Cada pano lateral acompanha a perna do seu lado. */
      const { tabela } = ctx.saia;
      tabela.forEach((painel, i) => {
        const s = Math.sin((i / tabela.length) * VOLTA);
        const lado = smoothstep(s, -0.5, 0.5);
        dc.copy(pernas[0].dc).multiplyScalar(lado).addScaledVector(pernas[1].dc, 1 - lado).normalize();
        dl.copy(pernas[0].dl).multiplyScalar(lado).addScaledVector(pernas[1].dl, 1 - lado).normalize().lerp(dc, 0.25).normalize();
        const coxa = ossos[painel.coxa];
        coxa.quaternion.setFromUnitVectors(ABAIXO, dc);
        ossos[painel.canela].quaternion.setFromUnitVectors(ABAIXO, dl).premultiply(q.copy(coxa.quaternion).invert());
      });
    },
    atualizar(dt = 1 / 60) {
      dt = clamp(dt, 1e-4, 1 / 20);
      tempo += dt;
      peito.updateWorldMatrix(true, false);
      pos.setFromMatrixPosition(peito.matrixWorld);
      peito.getWorldQuaternion(qPai);
      if (!iniciado || pos.distanceTo(anterior) > 1) {
        anterior.copy(pos);
        iniciado = true;
      }
      vel.subVectors(pos, anterior).divideScalar(dt).applyQuaternion(q.copy(qPai).invert());
      anterior.copy(pos);
      /* A perna que recua empurra o véu para trás. */
      let recuo = 0;
      for (const l of [LeftUpLeg, RightUpLeg]) {
        perna.set(0, -1, 0).applyQuaternion(l.quaternion);
        recuo = Math.max(recuo, Math.asin(clamp(-perna.z, -1, 1)));
      }
      const brisa = Math.sin(tempo * 1.3) * 0.012 + Math.sin(tempo * 2.1 + 1) * 0.006;
      const alvoX = clamp(0.02 + recuo * 0.35 + Math.max(0, vel.z) * 0.07 + brisa, 0, 0.55);
      const alvoZ = clamp(-vel.x * 0.08 + Math.sin(tempo * 0.9) * 0.012, -0.25, 0.25);
      mola("x", alvoX, dt, 40);
      mola("z", alvoZ, dt, 30);
      mola("x2", estado.x * 0.5 + brisa, dt, 22);
      mola("z2", estado.z * 0.6, dt, 18);

      /* O véu pende na vertical mesmo com o tronco inclinado. */
      Hips.getWorldQuaternion(q);
      perna.set(0, 0, 1).applyQuaternion(q);
      qPe.setFromEuler(euler.set(0, Math.atan2(perna.x, perna.z), 0));
      qGiro.setFromEuler(euler.set(Math.max(-0.02, estado.x), 0, estado.z));
      qPe.multiply(qGiro);
      oCima.quaternion.copy(qPai).invert().multiply(qPe);
      oBaixo.quaternion.setFromEuler(euler.set(estado.x2, 0, estado.z2));
    },
    empurrar(deltaV) {
      estado.vx += clamp(Math.abs(deltaV.y) * 0.4 + 0.3, 0, 2);
    },
  };
}

function veu(ctx, it, ossos) {
  const { corpo } = ctx;
  const FOLGA = 0.014;
  const OMBRO = 1.33;
  /* Seção do véu em cada altura: meia largura, fundo atrás e frente das bordas. */
  const largura = curva([[0, 0.44], [0.1, 0.35], [0.4, 0.305], [0.9, 0.28], [1.2, 0.255], [1.33, 0.225]]);
  const fundo = curva([[0, 0.4], [0.1, 0.29], [0.4, 0.235], [0.9, 0.215], [1.2, 0.175], [1.33, 0.165]]);
  const frente = curva([[0, 0.08], [0.15, 0.02], [0.6, -0.04], [1.0, -0.075], [1.33, -0.065]]);

  const pesar = (y) => {
    const cabeca = 1 - smoothstep(1.53 - y, 0, 0.17);
    const solto = smoothstep(TOPO_VEU - y, 0, 0.22);
    const baixo = smoothstep(MEIO_VEU + 0.1 - y, 0, 0.35);
    return corpo.porNome([["Head", cabeca], ["Spine2", (1 - cabeca) * (1 - solto)]])
      .concat([[ossos.cima, solto * (1 - baixo)], [ossos.baixo, solto * baixo]]);
  };

  const caida = (u, y) => {
    const a = u * Math.PI * 0.5;
    const s = Math.sin(a);
    const c = Math.max(0, Math.cos(a));
    /* Superelipse: as bordas ficam ao lado dos braços e o pano contorna as costas. */
    return V(Math.sign(s) * Math.abs(s) ** 0.8 * largura(y), y, lerp(frente(y), -fundo(y), c ** 0.75));
  };

  /* Cada coluna é uma curva contínua da borda da frente, por cima da cabeça, até a barra. */
  const INCLINA = 0.42;
  const colunas = 64;
  const linhas = 72;
  const trilhas = [];
  for (let i = 0; i <= colunas; i += 1) {
    const u = (i / colunas) * 2 - 1;
    const a = u * Math.PI * 0.5;
    const s = Math.sin(a);
    const c = Math.max(0, Math.cos(a));
    const controles = [];
    const passos = 8;
    for (let k = 0; k <= passos; k += 1) {
      if (k > 0 && c < 0.02) break;
      /* Gira em torno do eixo das têmporas, da borda até a nuca. */
      const g = lerp(INCLINA, -1.62, k / passos);
      const d = V(s, Math.cos(g) * c - 0.08 * (1 - c), Math.sin(g) * c - 0.1 * (1 - c));
      controles.push(sobreAPeruca(d, FOLGA));
    }
    const ultimo = controles[controles.length - 1];
    const ombro = caida(u, OMBRO);
    const meio = ultimo.clone().lerp(ombro, 0.45);
    /* O pano desce junto ao pescoço antes de abrir sobre os ombros. */
    meio.x = lerp(ultimo.x, ombro.x, 0.38);
    meio.z = lerp(ultimo.z, ombro.z, 0.4);
    controles.push(meio, ombro);
    for (const y of [1.25, 1.12, 1.0, 0.8, 0.6, 0.4, 0.25, 0.15, 0.08, BARRA_VEU]) controles.push(caida(u, y));
    const trilha = new THREE.CatmullRomCurve3(controles, false, "centripetal");
    trilha.arcLengthDivisions = 400;
    trilhas.push(trilha.getSpacedPoints(linhas));
  }

  const grade = [];
  for (let j = 0; j <= linhas; j += 1) {
    const l = [];
    for (let i = 0; i <= colunas; i += 1) {
      const u = (i / colunas) * 2 - 1;
      const a = u * Math.PI * 0.5;
      const p = trilhas[i][j];
      const normal = V(Math.sin(a), 0, -Math.cos(a)).normalize();
      if (p.y > 1.45) normal.lerp(p.clone().sub(CENTRO_PERUCA).normalize(), smoothstep(p.y, 1.45, 1.52)).normalize();
      const solto = smoothstep(1.4 - p.y, 0, 0.6);
      const prega = (Math.sin(u * 26 + p.y * 1.2) * 0.7 + Math.sin(u * 11 - p.y * 2) * 0.3) * 0.014 * solto;
      p.addScaledVector(normal, prega);
      l.push({ p, normal, pesos: pesar(p.y), prega });
    }
    grade.push(l);
  }
  renormar(grade);
  estampar(it.veu, grade, (u, v) => [u, v], { tom: (u, v) => 0.92 + 5 * grade[Math.round(v * linhas)][Math.round(u * colunas)].prega });

  /* Borda bordada contínua: sobe por um lado, cruza a cabeça e desce pelo outro. */
  const caminho = [];
  for (let j = linhas; j >= 0; j -= 1) caminho.push([grade[j][0], grade[j][3]]);
  for (let i = 1; i < colunas; i += 1) caminho.push([grade[0][i], grade[2][i]]);
  for (let j = 0; j <= linhas; j += 1) caminho.push([grade[j][colunas], grade[j][colunas - 3]]);
  const dirs = caminho.map(([c, dentro]) => dentro.p.clone().sub(c.p).normalize());
  for (let vez = 0; vez < 4; vez += 1) {
    for (let i = 1; i < dirs.length - 1; i += 1) dirs[i].lerp(dirs[i - 1].clone().add(dirs[i + 1]).normalize(), 0.5).normalize();
  }
  const LARGURA_BORDA = 0.02;
  let arco = 0;
  const arcos = [];
  const borda = caminho.map(([c], i) => {
    if (i) arco += c.p.distanceTo(caminho[i - 1][0].p);
    arcos.push(arco);
    const tg = caminho[Math.min(caminho.length - 1, i + 1)][0].p.clone().sub(caminho[Math.max(0, i - 1)][0].p).normalize();
    const d = dirs[i].clone().addScaledVector(tg, -dirs[i].dot(tg)).normalize();
    /* Abaixo do pescoço a borda vira um pouco para dentro, para aparecer de frente. */
    d.x -= Math.sign(c.p.x) * 0.9 * smoothstep(1.5 - c.p.y, 0, 0.15);
    d.normalize();
    const n = new THREE.Vector3().crossVectors(tg, d).normalize();
    if (n.dot(c.normal) < 0) n.negate();
    return [0, 0.5, 1].map((t) => ({ p: c.p.clone().addScaledVector(d, t * LARGURA_BORDA).addScaledVector(n, 0.002), normal: n, pesos: c.pesos }));
  });
  estampar(it.borda, borda, (u, v) => [arcos[Math.round(v * (borda.length - 1))] / 0.04, u]);
  friso(it.ouro, borda.map((l) => l[0]), 0.0016, { afastar: 0 });
  /* Barra dourada fina. */
  friso(it.ouro, grade[linhas], 0.002, { afastar: 0 });
}

/* ---------- colar usekh ---------- */

/** Superfície do alto do tronco vista de dentro do peito, para o colar assentar nos ombros. */
function medirOmbros(ctx) {
  const { corpo } = ctx;
  const P = corpo.pontos;
  const idx = corpo.indices;
  const centro = V(0, 1.29, -0.012);
  /* Triângulos separados por setor em volta do pescoço. */
  const SETORES = 36;
  const setores = Array.from({ length: SETORES }, () => []);
  const setorDe = (az) => Math.floor(((((az / VOLTA) % 1) + 1) % 1) * SETORES) % SETORES;
  for (let i = 0; i < idx.length; i += 3) {
    const p = P[idx[i]];
    if (p.y < 1.22 || Math.abs(p.x) > 0.2) continue;
    const ks = [0, 1, 2].map((k) => setorDe(Math.atan2(P[idx[i + k]].x - centro.x, P[idx[i + k]].z - centro.z)));
    const usados = new Set();
    for (const k of ks) for (const o of [-1, 0, 1]) usados.add((k + o + SETORES) % SETORES);
    for (const k of usados) setores[k].push(i);
  }
  const raio = new THREE.Ray();
  const toque = new THREE.Vector3();
  return (az, el) => {
    const d = V(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    /* De fora para dentro, parando antes de cruzar o pescoço. */
    const origem = centro.clone().addScaledVector(d, 0.2);
    raio.set(origem, d.clone().negate());
    let melhor = -1;
    let dist = 0.2;
    for (const i of setores[setorDe(az)]) {
      if (!raio.intersectTriangle(P[idx[i]], P[idx[i + 1]], P[idx[i + 2]], false, toque)) continue;
      const q = toque.distanceTo(origem);
      if (q < dist) {
        dist = q;
        melhor = i;
      }
    }
    return { d, centro, r: melhor < 0 ? NaN : 0.2 - dist, pesos: melhor < 0 ? ctx.peito : corpo.pesos[idx[melhor]] };
  };
}

function colarUsekh(ctx, it) {
  const medir = medirOmbros(ctx);
  const colunas = 72;
  const linhas = 10;
  /* Elevações da borda de dentro e de fora: largo na frente, estreito nos ombros e nas costas. */
  const dentro = (a) => lerp(0.98, 1.08, Math.max(0, -Math.cos(a)));
  const fora = (a) => {
    const c = Math.cos(a);
    return c > 0 ? lerp(0.42, -0.08, c ** 0.8) : lerp(0.42, 0.55, -c);
  };
  const amostras = [];
  for (let j = 0; j <= linhas; j += 1) {
    const l = [];
    for (let i = 0; i < colunas; i += 1) {
      const a = (i / colunas) * VOLTA;
      l.push(medir(a, lerp(dentro(a), fora(a), j / linhas)));
    }
    amostras.push(l);
  }
  for (const l of amostras) {
    for (let vez = 0; vez < colunas; vez += 1) {
      l.forEach((c, i) => {
        if (!Number.isNaN(c.r)) return;
        const viz = [l[(i + 1) % colunas], l[(i + colunas - 1) % colunas]].find((o) => !Number.isNaN(o.r));
        if (viz) c.r = viz.r;
      });
    }
    for (const c of l) if (Number.isNaN(c.r)) c.r = 0.08;
  }
  const bruto = amostras.map((l) => l.map((c) => c.r));
  for (let vez = 0; vez < 6; vez += 1) {
    const atual = amostras.map((l) => l.map((c) => c.r));
    amostras.forEach((l, j) => l.forEach((c, i) => {
      const m = (atual[j][(i + 1) % colunas] + atual[j][(i + colunas - 1) % colunas] + atual[Math.max(0, j - 1)][i] + atual[Math.min(linhas, j + 1)][i]) / 4;
      c.r = Math.max(bruto[j][i], lerp(atual[j][i], m, 0.6));
    }));
  }
  const grade = amostras.map((l, j) => l.map((c) => {
    const p = c.centro.clone().addScaledVector(c.d, c.r + 0.006 + 0.002 * Math.sin((j / linhas) * Math.PI));
    const tronco = ctx.corpo.porNome(pesosDoTronco(V(p.x, Math.min(p.y, 1.37), p.z)));
    return { p, normal: c.d.clone(), pesos: misturarPesos(c.pesos, tronco, 0.6) };
  }));
  for (let j = 0; j <= linhas; j += 1) {
    for (let i = 0; i < colunas; i += 1) {
      const c = grade[j][i];
      const du = grade[j][(i + 1) % colunas].p.clone().sub(grade[j][(i + colunas - 1) % colunas].p);
      const dv = grade[Math.min(linhas, j + 1)][i].p.clone().sub(grade[Math.max(0, j - 1)][i].p);
      const n = du.cross(dv).normalize();
      if (n.dot(c.normal) < 0) n.negate();
      c.normal = n;
    }
  }
  estampar(it.usekh, grade, (u, v) => [u * 12, v], { fechada: true });
  friso(it.ouro, grade[0], 0.0028, { fechado: true, afastar: 0 });
  friso(it.ouro, grade[linhas], 0.0032, { fechado: true, afastar: 0 });
  /* Terminais de ouro sobre os ombros. */
  for (const s of [1, -1]) {
    const i0 = s > 0 ? colunas / 4 : (3 * colunas) / 4;
    const g = grade.map((l) => [-2, -1, 0, 1, 2].map((k) => afastar(l[i0 + k], 0.0025)));
    placa(it.ouro, g, { espessura: 0.004 });
    losango(it.lapis, afastar(grade[linhas / 2][i0], 0.004), 0.012, 0.02, 0.005, V(0, 0, 1));
  }
  return grade.flat().map((c) => c.p);
}

/* ---------- braçadeiras ---------- */

function bracadeiras(ctx, it) {
  for (const l of ["Left", "Right"]) {
    const mb = ctx.membro(`${l}Arm`);
    const peso = ctx.corpo.porNome([[`${l}Arm`, 1]]);
    const sup = (a, d, f) => ({ ...mb.ponto(a, d, f), pesos: peso });
    const g = amostrar(32, 4, (u, v) => sup(u * VOLTA, lerp(0.1, 0.132, v), 0.0045), true);
    estampar(it.gravado, g, (u, v) => [u * 5, v], { fechada: true });
    friso(it.ouro, g[0], 0.0026, { fechado: true, afastar: 0 });
    friso(it.ouro, g[4], 0.0026, { fechado: true, afastar: 0 });
  }
}

/* ---------- saia ---------- */

/** Profundidade de um painel que cai reto do cinto, sem entrar no corpo. */
function quedaDoPainel(ctx, sentido, topo, base, meia) {
  const passo = 0.01;
  const n = Math.ceil((topo - base) / passo);
  const zs = [];
  for (let j = 0; j <= n; j += 1) {
    const y = topo - j * passo;
    let z = -1;
    for (let k = -16; k <= 16; k += 1) {
      const a = (sentido > 0 ? 0 : Math.PI) + k * 0.05;
      const r = ctx.raio(y, a);
      if (Math.abs(Math.sin(a) * r) > meia + 0.01) continue;
      z = Math.max(z, sentido * (centroEnv(y) + Math.cos(a) * r));
    }
    zs.push(j ? Math.max(z, zs[j - 1] - 0.0008) : z);
  }
  for (let vez = 0; vez < 6; vez += 1) {
    for (let j = 1; j < n; j += 1) zs[j] = Math.max(zs[j], (zs[j - 1] + zs[j + 1]) / 2);
  }
  return (y) => {
    const f = clamp((topo - y) / passo, 0, n - 1e-4);
    const j = Math.floor(f);
    return sentido * lerp(zs[j], zs[j + 1], f - j);
  };
}

function saiaEgipcia(ctx, it, ossos) {
  /* Cinto em V suave, mais baixo na frente. */
  const meioCinto = (a) => {
    const c = Math.cos(a);
    return 0.95 - 0.035 * Math.max(0, c) ** 1.3 - 0.02 * Math.max(0, -c) ** 1.3;
  };
  const MEIA = 0.032;
  const topoCinto = (a) => meioCinto(a) + MEIA;
  const baseCinto = (a) => meioCinto(a) - MEIA;

  /* Forro sob o avental. */
  const forro = gradeDaTanga(ctx.corpo, {
    topoFrente: () => meioCinto(0), topoCostas: () => meioCinto(Math.PI),
    frente: 0.05, costas: 0.055, gancho: 0.022, folga: 0.003, linhas: 48, colunas: 16, curvaFrente: 1.4, curvaCostas: 1.2,
  });
  montarTanga(it.lapis, forro, 0.002);

  /* Cinto. */
  const pesarCinto = (a, y) => misturarPesos(ctx.pesosEnv(y, a), ctx.quadril, 0.5);
  const supCinto = ctx.emVolta(ctx.justo, pesarCinto);
  const cinto = amostrar(96, 6, (u, v) => {
    const a = u * VOLTA;
    return supCinto(a, lerp(topoCinto(a), baseCinto(a), v), 0.01);
  }, true);
  estampar(it.cinto, cinto, (u, v) => [u * 22, v], { fechada: true });
  friso(it.ouro, cinto[0], 0.003, { fechado: true, afastar: 0 });
  friso(it.ouro, cinto[6], 0.003, { fechado: true, afastar: 0 });
  faixa(it.lapis, supCinto, (a) => topoCinto(a) - 0.001, (a) => baseCinto(a) + 0.001, 0.007, { linhas: 3, lados: 64, espessura: 0.006 });

  /* Panos de linho: saem de baixo do avental e abrem em diagonal, deixando as pernas à mostra. */
  const pesarSaia = pesosDaSaia(ctx, 0.96);
  const caimento = ctx.emVolta(ctx.solta(0.0012, 0.95));
  const abreFrente = curva([[0, 0.3], [0.12, 0.58], [0.3, 0.92], [0.55, 1.12], [1, 1.2]]);
  const abreTras = curva([[0, 0.3], [0.12, 0.56], [0.3, 0.88], [0.55, 1.04], [1, 1.08]]);
  for (const s of [1, -1]) {
    const colunas = 40;
    const linhas = 48;
    const g = amostrar(colunas, linhas, (u, v) => {
      const a0 = abreFrente(v);
      const a1 = Math.PI - abreTras(v);
      const ang = lerp(a0, a1, u);
      const a = s * ang;
      /* O alto do pano desce um pouco no quadril, abrindo um vão sob o cinto. */
      const topo = meioCinto(a) - 0.075 * Math.sin(u * Math.PI) ** 1.5;
      const barra = 0.06 + 0.03 * Math.sin(u * Math.PI);
      const y = lerp(topo, barra, v);
      const solto = smoothstep(0.88 - y, 0, 0.8);
      /* Pregas que correm ao longo do pano, da cintura para a barra. */
      const prega = Math.sin(u * Math.PI * 8 + v * 3) * 0.7 + Math.sin(u * Math.PI * 3 - v * 4) * 0.3;
      const forca = smoothstep(v, 0, 0.25);
      const folga = 0.008 + 0.01 * smoothstep(v, 0, 0.15) + 0.01 * smoothstep(0.9 - y, 0, 0.2) * Math.max(0, Math.cos(a)) + 0.03 * solto;
      const dobra = (prega + 1) * lerp(0.003, 0.007, v) * forca;
      const c = caimento(a, y, folga + dobra);
      c.pesos = pesarSaia(a, Math.min(y, 0.95), c.p);
      c.prega = prega * forca;
      return c;
    });
    renormar(g);
    placa(it.linho, g, { espessura: 0.0025, tom: (u, v) => 0.88 + 0.12 * g[Math.round(v * linhas)][Math.min(colunas, Math.round(u * (colunas + 1)))].prega });
    friso(it.ouro, g.map((l) => l[0]), 0.0016);
    friso(it.ouro, g.map((l) => l[colunas]), 0.0016);
  }

  /* Aventais listrados na frente e atrás, por cima do cinto, cada um num osso próprio. */
  for (const [sentido, osso] of [[1, ossos.aventalFrente], [-1, ossos.aventalTras]]) {
    const a = sentido > 0 ? 0 : Math.PI;
    const topo = topoCinto(a) + 0.004;
    const fim = 0.6;
    const LARG = 0.06;
    const fundo = quedaDoPainel(ctx, sentido, topo, fim, LARG + 0.01);
    const preso = pesarCinto(a, meioCinto(a));
    const g = amostrar(12, 36, (u, v) => {
      const d = u * 2 - 1;
      const ponta = clamp((v - 0.88) / 0.12, 0, 1);
      const meia = LARG * lerp(1, 0.06, ponta);
      const y = lerp(topo, fim, v);
      const x = d * meia;
      const folga = 0.017 + 0.016 * smoothstep(v, 0.15, 0.6);
      const z = fundo(y) + sentido * (folga - 0.006 * d * d * (1 - ponta));
      const pesos = misturarPesos(preso, [[osso, 1]], smoothstep(v, 0.05, 0.35));
      return { p: V(x, y, z), normal: V(d * 0.15, 0, sentido).normalize(), pesos, u: 0.5 + x / (2 * LARG) };
    });
    estampar(it.avental, g, (u, v, c) => [c.u, (topo - c.p.y) / 0.03]);
    placa(it.lapis, g.map((l) => l.map((c) => afastar(c, -0.0015))), { espessura: 0.003 });
    friso(it.ouro, g.map((l) => l[0]), 0.002, { afastar: 0 });
    friso(it.ouro, g.map((l) => l[12]), 0.002, { afastar: 0 });
    friso(it.ouro, g[0], 0.0025, { afastar: 0 });
  }
}

/* ---------- sandálias ---------- */

const CHAO_PE = -0.088;

function sandaliasEgipcias(ctx) {
  const { base, corpo, malhaCorpo } = ctx;
  const { sola, tira } = criarSandalias(corpo, base);
  tira.dispose();
  const azul = new THREE.MeshStandardMaterial({ color: 0x1a3a80, vertexColors: true, roughness: 0.5, side: THREE.DoubleSide });
  const dourado = new THREE.MeshStandardMaterial({ color: OURO, vertexColors: true, roughness: 0.34, metalness: 0.5, side: THREE.DoubleSide });
  base.disposaveis.push(azul, dourado);
  const tiras = criarPeca();
  for (const s of [1, -1]) {
    const l = s > 0 ? "Left" : "Right";
    const m = corpo.paraModelo(base.articulacoes[`${l}Foot`]);
    const inv = m.clone().invert();
    const pe = criarSuperficieCorpo(corpo, (p, w) => p.x * s > 0 && p.y < 0.2 && corpo.pesoDe(w, ehBraco) === 0);
    const centro = V(0, 0, 0).setFromMatrixPosition(m);
    const pesar = (z) => {
      const ponta = smoothstep(z, 0.07, 0.11);
      return corpo.porNome([[`${l}Foot`, 1 - ponta], [`${l}ToeBase`, ponta]]);
    };
    const noPe = (x, y, z) => V(x, CHAO_PE + y, z).applyMatrix4(m);

    /* Medidas do pé em cada trecho, no espaço do tornozelo. */
    const pontos = [];
    corpo.pontos.forEach((p, i) => {
      if (p.x * s > 0 && p.y < 0.12 && corpo.pesoDe(corpo.pesos[i], (n) => n.startsWith(l) && /Foot|ToeBase/.test(n)) > 0.5) pontos.push(p.clone().applyMatrix4(inv));
    });
    /* Contorno do peito do pé medido em volta de um eixo rente à sola. */
    const FATIAS = 30;
    const SETORES = 16;
    const Z0 = 0.02;
    const Z1 = 0.12;
    const EIXO = 0.004;
    const contorno = [];
    for (let f = 0; f <= FATIAS; f += 1) {
      const z = lerp(Z0, Z1, f / FATIAS);
      const r = new Array(SETORES + 1).fill(0);
      for (const q of pontos) {
        if (Math.abs(q.z - z) > 0.007) continue;
        const dy = Math.max(0, q.y - CHAO_PE - EIXO);
        const k = Math.round((Math.atan2(q.x, dy) / Math.PI + 0.5) * SETORES);
        r[k] = Math.max(r[k], Math.hypot(q.x, dy));
      }
      for (let vez = 0; vez < SETORES; vez += 1) for (let k = 0; k <= SETORES; k += 1) if (!r[k]) r[k] = Math.max(r[k - 1] ?? 0, r[k + 1] ?? 0);
      contorno.push(r.map((v) => v || 0.02));
    }
    const bruto = contorno.map((r) => [...r]);
    for (let vez = 0; vez < 3; vez += 1) {
      const atual = contorno.map((r) => [...r]);
      contorno.forEach((r, f) => r.forEach((_, k) => {
        const m = (atual[Math.max(0, f - 1)][k] + atual[Math.min(FATIAS, f + 1)][k] + atual[f][Math.max(0, k - 1)] + atual[f][Math.min(SETORES, k + 1)]) / 4;
        r[k] = Math.max(bruto[f][k], lerp(atual[f][k], m, 0.6));
      }));
    }
    /* Ponto sobre o peito do pé: `lado` vai de -1 a 1 de uma borda da sola à outra. */
    const sobrePe = (lado, z, f = 0.003) => {
      const ff = clamp(((z - Z0) / (Z1 - Z0)) * FATIAS, 0, FATIAS - 1e-4);
      const kk = clamp((lado * 0.5 + 0.5) * SETORES, 0, SETORES - 1e-4);
      const i = Math.floor(ff);
      const k = Math.floor(kk);
      const em = (r) => lerp(r[k], r[k + 1], kk - k);
      const r = lerp(em(contorno[i]), em(contorno[i + 1]), ff - i) + f;
      const a = lado * Math.PI * 0.5;
      const sn = Math.sin(a);
      const cs = Math.cos(a);
      return { p: noPe(sn * r, EIXO + cs * r, z), normal: V(sn, cs, 0).transformDirection(m), pesos: pesar(z) };
    };
    const fita = (de, ate, largura = 0.008) => {
      const g = amostrar(2, 20, (u, v) => {
        const lado = lerp(de[0], ate[0], v);
        const z = lerp(de[1], ate[1], v) + (u - 0.5) * largura;
        return sobrePe(lado, z);
      });
      placa(tiras, g, { espessura: 0.0025 });
    };
    /* Tiras em V, do meio dos dedos até as laterais. */
    fita([0, 0.108], [1, 0.06]);
    fita([0, 0.108], [-1, 0.06]);
    fita([-1, 0.045], [1, 0.045], 0.007);
    const no = sobrePe(0, 0.106, 0.004);
    tiras.juntar(new THREE.SphereGeometry(0.006, 10, 8).scale(1, 0.6, 1.2).translate(no.p.x, no.p.y, no.p.z), no.pesos);

    /* Tiras do tornozelo. */
    let baixo = null;
    for (const y of [0.112, 0.124]) {
      const pts = [];
      for (let k = 0; k < 32; k += 1) {
        const a = (k / 32) * VOLTA;
        const d = V(Math.sin(a), 0, Math.cos(a));
        const c = V(centro.x, y, centro.z);
        const t = pe.tocar(c.addScaledVector(d, 0.1), d.clone().negate());
        if (t) pts.push({ p: t.ponto.addScaledVector(d, 0.0025), normal: d, pesos: t.pesos });
      }
      if (pts.length > 8) tubo(tiras, pts.map((c) => c.p), 0.003, (i) => pts[i].pesos, { lados: 6, fechado: true });
      baixo ??= pts[0];
    }
    /* Tira central descendo do tornozelo pelo peito do pé. */
    if (baixo) {
      const pts = [baixo];
      for (let k = 0; k <= 10; k += 1) {
        const z = lerp(0.035, 0.106, k / 10);
        const c = sobrePe(0, z, 0.004);
        if (c.p.y < baixo.p.y - 0.01) pts.push(c);
      }
      friso(tiras, pts, 0.0032, { afastar: 0 });
    }
  }
  return [
    vestirPeca(base, malhaCorpo, "sandalias-egipcias-sola", sola, azul),
    vestirPeca(base, malhaCorpo, "sandalias-egipcias-tira", tiras.geometria(), dourado),
  ];
}

/* ---------- montagem ---------- */

/**
 * Veste a princesa egípcia.
 * @param {ReturnType<typeof import("./malha-manequim.js").criarManequimLowPoly>} base
 * @param {THREE.SkinnedMesh} malhaCorpo
 */
export function criarTrajePrincesaEgipcia(base, malhaCorpo) {
  const ctx = criarContextoRoupa(base, malhaCorpo);
  pesosDaSaia(ctx, 0.96);
  const ossosVeu = criarOssosTraje(ctx);
  const materiais = criarMateriais(base);
  const estampas = new Map();
  let pontosColar = [];
  const malhas = vestirItens(ctx, materiais, [
    ["toucado-egipcio", (it) => {
      toucado(ctx, it);
      veu(ctx, it, ossosVeu);
      guardar(ctx.itemAtual, it);
    }],
    ["colar-usekh", (it) => {
      pontosColar = colarUsekh(ctx, it);
      guardar(ctx.itemAtual, it);
    }],
    ["bracadeiras-egipcias", (it) => {
      bracadeiras(ctx, it);
      guardar(ctx.itemAtual, it);
    }],
    ["saia-egipcia", (it) => {
      saiaEgipcia(ctx, it, ossosVeu);
      guardar(ctx.itemAtual, it);
    }],
  ]);
  function guardar(id, it) {
    for (const [nome, p] of Object.entries(it)) if (p.uv) estampas.set(`${id}-${nome}`, p);
  }
  for (const lista of Object.values(malhas)) {
    for (const m of lista) {
      const p = estampas.get(m.name);
      if (p) {
        const uv = new Float32Array(p.pontos.length * 2);
        p.uv.forEach((c, i) => c && uv.set(c, i * 2));
        m.geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
      }
      m.bind(ossosVeu.esqueleto, malhaCorpo.bindMatrix);
    }
  }
  malhas["sandalias-egipcias"] = sandaliasEgipcias(ctx);

  /* Onde as tranças se apoiam: o corpo ou o colar, o que estiver mais para fora. */
  const apoio = (sentido) => (x, y) => {
    const t = ctx.noTronco(x, Math.min(y, 1.36), sentido);
    let z = t ? t.ponto.z * sentido : -0.2;
    for (const p of pontosColar) {
      if (Math.abs(p.x - x) < 0.012 && Math.abs(p.y - y) < 0.012) z = Math.max(z, p.z * sentido);
    }
    return z * sentido;
  };

  return {
    malhas,
    veu: { atualizar: ossosVeu.atualizar, empurrar: ossosVeu.empurrar },
    saia: { atualizar: ossosVeu.atualizarSaia, empurrar() {} },
    apoio: { frente: apoio(1), costas: apoio(-1) },
  };
}
