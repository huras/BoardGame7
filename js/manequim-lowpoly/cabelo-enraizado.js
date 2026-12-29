/**
 * Mechas longas que nascem de dentro da calota: a origem fica enterrada com contorno
 * arredondado, a mecha aflora aos poucos deitada sobre a calota e cai numa curva contínua.
 */
import * as THREE from "three";
import { CENTRO_CALOTA, COR_CABELO, bordaDaCalota, superficieDaCalota } from "./cabelo.js";
import { malhaDeAneis } from "./geometria.js";

const { lerp, smoothstep, clamp } = THREE.MathUtils;
const VOLTA = Math.PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/** Seção em lente: dorso abaulado e bordas que descem para dentro do cabelo. */
const SECAO = [
  [1, -0.15],
  [0.78, 0.5],
  [0.42, 0.9],
  [0, 1],
  [-0.42, 0.9],
  [-0.78, 0.5],
  [-1, -0.15],
  [0, -0.75],
];
/** Coordenada de listra de cada ponto da seção: uma linha no meio do dorso e outra na borda. */
const LISTRA = [0, 0.3, 0.65, 1, 1.35, 1.7, 2, 2.5];

const atrasDe = (az) => {
  const a = ((az % VOLTA) + VOLTA) % VOLTA;
  return Math.abs(a > Math.PI ? a - VOLTA : a) / Math.PI;
};

function normalDaCalota(az, phi, volume) {
  const d = 0.01;
  const desce = superficieDaCalota(az, phi + d, volume).sub(superficieDaCalota(az, phi - d, volume));
  const gira = superficieDaCalota(az + d, phi, volume).sub(superficieDaCalota(az - d, phi, volume));
  return desce.cross(gira).normalize();
}

/** Normal aproximada da calota no ponto mais próximo de `p`. */
function normalPerto(p, volume) {
  const q = p.clone().sub(CENTRO_CALOTA);
  const az = Math.atan2(q.x / 0.108, q.z / 0.122);
  const h = clamp(q.y / (0.142 * volume), -0.95, 0.995);
  return normalDaCalota(az, Math.acos(h), volume);
}

/** Contorno de ponta redonda: 0 na origem, 1 depois de `u = 1`. */
const pontaRedonda = (u) => {
  const c = clamp(u, 0, 1);
  return Math.sqrt(1 - (1 - c) * (1 - c));
};

/**
 * Calota base para cabelo longo: mesma forma da calota comum, mais lisa, com a parte de
 * baixo da nuca recolhida para ficar escondida sob as mechas.
 */
export function criarCalotaBase(sorteio, volume = 1, assento = 1 - 0.93 / volume) {
  const lados = 40;
  const faixas = 14;
  const aneis = [];
  for (let i = 0; i <= faixas; i += 1) {
    const t = i / faixas;
    const anel = [];
    for (let k = 0; k < lados; k += 1) {
      const az = (k / lados) * VOLTA;
      const phi = 0.06 + t * (bordaDaCalota(az) - 0.06);
      const atras = atrasDe(az);
      const recolhe = 0.1 * smoothstep(phi, 1.55, 2.1) * smoothstep(atras, 0.45, 0.62);
      const p = superficieDaCalota(az, phi, volume, 1 - recolhe);
      /* Na testa a borda assenta no crânio em vez de formar uma aba. */
      const assenta = smoothstep(t, 0.55, 1) * (1 - smoothstep(atras, 0.12, 0.3)) * assento;
      anel.push(p.lerp(CENTRO_CALOTA, assenta));
    }
    aneis.push(anel);
  }
  /* Dobra a borda para dentro da cabeça, sem deixar a aba reta aparecendo. */
  const borda = aneis[faixas];
  for (const [f, dy] of [[0.9, -0.006], [0.72, -0.004]]) {
    aneis.push(borda.map((p) => V(p.x * f, p.y + dy, CENTRO_CALOTA.z + (p.z - CENTRO_CALOTA.z) * f)));
  }
  return malhaDeAneis(aneis, { cor: COR_CABELO, sorteio, variacao: 0.05, fios: { listras: 16 } });
}

function malhaDaMecha(quadros, sorteio) {
  const aneis = quadros.map(({ p, normal, lado, l, e, curva }) =>
    SECAO.map(([a, b]) => {
      const x = a * l;
      return p.clone().addScaledVector(lado, x).addScaledVector(normal, b * e - x * x * curva);
    }),
  );
  const geo = malhaDeAneis(aneis, { cor: COR_CABELO, sorteio, variacao: 0.05, fios: { listras: 1 } });
  const fio = geo.attributes.fio;
  const n = SECAO.length;
  for (let i = 0; i < fio.count; i += 1) {
    const k = fio.getX(i) * n;
    const k0 = Math.floor(k);
    const f = k - k0;
    const a = k0 >= n ? 3 : LISTRA[k0];
    const b = k0 + 1 >= n ? 3 : LISTRA[k0 + 1];
    fio.setX(i, lerp(a, b, f));
  }
  return geo;
}

function quadro(p, tangente, fora, l, e, curva) {
  const normal = fora.clone().addScaledVector(tangente, -fora.dot(tangente)).normalize();
  const lado = new THREE.Vector3().crossVectors(tangente, normal).normalize();
  return { p, normal, lado, l, e, curva };
}

const tangenteEm = (pts, i) => pts[Math.min(pts.length - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize();

/** Spline de Hermite que sai do primeiro nó na direção `saida`. */
function splineDeQueda(nos, saida, passos = 12) {
  const dirs = nos.map((p, i) => {
    if (i === 0) return saida;
    const a = nos[i - 1];
    const b = nos[Math.min(nos.length - 1, i + 1)];
    return b.clone().sub(a).normalize();
  });
  const pts = [];
  for (let i = 0; i < nos.length - 1; i += 1) {
    const a = nos[i];
    const b = nos[i + 1];
    const d = a.distanceTo(b);
    const ma = dirs[i].clone().multiplyScalar(d);
    const mb = dirs[i + 1].clone().multiplyScalar(d);
    for (let k = 1; k <= passos; k += 1) {
      const t = k / passos;
      const t2 = t * t;
      const t3 = t2 * t;
      pts.push(
        V(0, 0, 0)
          .addScaledVector(a, 2 * t3 - 3 * t2 + 1)
          .addScaledVector(ma, t3 - 2 * t2 + t)
          .addScaledVector(b, -2 * t3 + 3 * t2)
          .addScaledVector(mb, t3 - t2),
      );
    }
  }
  return pts;
}

function reamostrar(pts, normais, n) {
  const arcos = [0];
  for (let i = 1; i < pts.length; i += 1) arcos.push(arcos[i - 1] + pts[i].distanceTo(pts[i - 1]));
  const total = arcos[arcos.length - 1];
  const amostras = [];
  let j = 1;
  for (let i = 0; i <= n; i += 1) {
    const s = (total * i) / n;
    while (j < pts.length - 1 && arcos[j] < s) j += 1;
    const f = clamp((s - arcos[j - 1]) / Math.max(1e-9, arcos[j] - arcos[j - 1]), 0, 1);
    amostras.push({
      s,
      p: pts[j - 1].clone().lerp(pts[j], f),
      n: normais[j - 1].clone().lerp(normais[j], f).normalize(),
    });
  }
  return { amostras, total };
}

/**
 * Mecha longa enraizada, pronta para `criarCabeloFisico`.
 * @param {{
 *   az: number, azRaiz?: number, volume: number, controles: number[][], largura: number,
 *   espessura: number, sorteio: () => number, inicio?: number, saida?: number, fundo?: number,
 *   passo?: number, relevo?: number, onda?: number, ondas?: number, ponta?: [number, number],
 *   amostras?: number, solta?: number, fora?: THREE.Vector3,
 * }} o
 *   inicio/saida: ângulos polares da raiz e de onde a mecha deixa a calota
 *   fundo: quanto a camada fica por baixo da camada de fora
 *   passo: distância angular até a mecha vizinha
 */
export function criarMechaEnraizada(o) {
  const {
    az, azRaiz = az, volume, controles, largura, espessura, sorteio,
    inicio = 0.3, fundo = 0, passo = 0.14, relevo = 0.009, onda = 0, ondas = 3.2,
    ponta = [0.78, 0.12], amostras: n = 34, solta = 1.45, fora = null,
  } = o;
  const saida = Math.min(o.saida ?? 1.68, bordaDaCalota(az) - 0.02);

  const pts = [];
  const normais = [];
  const trechos = 16;
  for (let i = 0; i <= trechos; i += 1) {
    const t = i / trechos;
    const phi = lerp(inicio, saida, t);
    const a = lerp(azRaiz, az, smoothstep(t, 0, 1));
    const nor = normalDaCalota(a, phi, volume);
    pts.push(superficieDaCalota(a, phi, volume).addScaledVector(nor, -fundo));
    normais.push(nor);
  }
  const fim = pts[pts.length - 1];
  const dirSaida = fim.clone().sub(pts[pts.length - 2]).normalize().lerp(V(0, -1, 0), 0.5).normalize();
  const nos = [fim, ...controles.map(([x, y, z]) => V(x, y, z))];
  const queda = splineDeQueda(nos, dirSaida);
  let descida = 0;
  let anterior = fim;
  for (const p of queda) {
    descida += p.distanceTo(anterior);
    anterior = p;
    const corpo = fora ? fora.clone() : V(p.x * 0.55, 0, p.z + 0.01).normalize();
    pts.push(p);
    normais.push(normais[trechos].clone().lerp(corpo, smoothstep(descida, 0, 0.16)).normalize());
  }
  let arcoCabeca = 0;
  for (let i = 1; i <= trechos; i += 1) arcoCabeca += pts[i].distanceTo(pts[i - 1]);

  const { amostras, total } = reamostrar(pts, normais, n);
  const fase = sorteio() * VOLTA;
  const pontos = amostras.map(({ s, p, n: nor }) => {
    const t = clamp((s - arcoCabeca) / Math.max(1e-6, total - arcoCabeca), 0, 1);
    const lado = V(-nor.z, 0, nor.x).normalize();
    return p.clone().addScaledVector(lado, Math.sin(t * Math.PI * ondas + fase) * onda * smoothstep(t, 0.1, 0.8));
  });

  const cresce = Math.min(0.11, arcoCabeca * 0.8);
  const raioCabeca = 0.12 * volume;
  const quadros = amostras.map(({ s, n: nor }, i) => {
    const p = pontos[i];
    const t = s / total;
    const abaixo = smoothstep(s, arcoCabeca - 0.03, arcoCabeca + 0.16);
    const r = Math.hypot(p.x - CENTRO_CALOTA.x, p.z - CENTRO_CALOTA.z);
    const naCabeca = Math.min(largura, Math.max(0.006, r * passo * 1.05));
    const nasce = Math.max(0.12, pontaRedonda(s / (cresce * 0.7)));
    const afina = lerp(1, ponta[1], smoothstep(t, ponta[0], 1) ** 1.4);
    const l = lerp(naCabeca, largura, abaixo) * nasce * afina;
    const e = lerp(Math.min(espessura, 0.006 + relevo), espessura, abaixo) * lerp(1, 0.3, smoothstep(t, 0.4, 1));
    /* O dorso começa abaixo da calota e sobe devagar até o relevo da mecha. */
    const dorso = lerp(-0.004, relevo, smoothstep(s, 0, cresce));
    const centro = p.clone().addScaledVector(nor, lerp(dorso - e, 0, abaixo));
    const curva = (1 - abaixo * 0.7) / (2 * Math.max(0.05, lerp(Math.min(raioCabeca, r + 0.02), 0.2, abaixo)));
    return quadro(centro, tangenteEm(pontos, i), nor, l, e, curva);
  });

  return {
    pontos,
    geo: malhaDaMecha(quadros, sorteio),
    soltaDesde: Math.min(n - 3, amostras.findIndex(({ s, p }) => s > arcoCabeca && (p.y < solta || s > arcoCabeca + 0.08))),
    folgaColisao: 0.012,
    raizSuave: true,
  };
}

/**
 * Mecha fixa deitada na calota, de [az, phi] a [az, phi]. Nasce enterrada e a ponta
 * afina, podendo seguir além da borda até o ponto `alem`.
 */
export function criarMechaPenteada({ de, ate, volume, largura, sorteio, relevo = 0.005, alem = null, afina = 0.5, levanta = 0.004 }) {
  const n = 14;
  const pts = [];
  const normais = [];
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    const az = lerp(de[0], ate[0], t);
    const phi = lerp(de[1], ate[1], t);
    pts.push(superficieDaCalota(az, phi, volume));
    normais.push(normalDaCalota(az, phi, volume));
  }
  if (alem) {
    const fim = pts[n];
    const extra = splineDeQueda([fim, alem], tangenteEm(pts, n), 6);
    for (const p of extra) {
      pts.push(p);
      normais.push(normais[n].clone().lerp(V(p.x, 0, p.z - CENTRO_CALOTA.z).normalize(), 0.5 * smoothstep(p.distanceTo(fim), 0, 0.05)).normalize());
    }
  }
  const ultimo = pts.length - 1;
  const quadros = pts.map((p, i) => {
    const t = i / ultimo;
    const nasce = Math.max(0.12, pontaRedonda(t / 0.35));
    const l = largura * nasce * lerp(1, 0.06, clamp((t - afina) / (1 - afina), 0, 1) ** 1.3);
    const e = 0.009 * lerp(1, 0.4, smoothstep(t, 0.6, 1));
    const dorso = lerp(-0.004, relevo, smoothstep(t, 0, 0.4)) + levanta * smoothstep(i / n, 0.6, 1.2);
    const centro = p.clone().addScaledVector(normais[i], dorso - e);
    return quadro(centro, tangenteEm(pts, i), normais[i], l, e, 1 / (2 * 0.12 * volume));
  });
  return malhaDaMecha(quadros, sorteio);
}

/** Mechas fixas que descem da coroa pelas têmporas e cobrem a lateral até o cabelo longo. */
export function criarLateraisEnraizadas(sorteio, volume, de = 1.05, ate = 1.65, n = 6) {
  const mechas = [];
  for (const s of [1, -1]) {
    for (let i = 0; i < n; i += 1) {
      const u = i / (n - 1);
      const az = s * lerp(de, ate, u);
      const borda = bordaDaCalota(az) - 0.04;
      const alem = superficieDaCalota(az, borda, volume);
      alem.y -= lerp(0.03, 0.06, u) + (i % 2) * 0.01;
      alem.z -= 0.015;
      alem.x *= 0.97;
      mechas.push(criarMechaPenteada({
        de: [az - s * 0.3, 0.3 + ((i * 0.618) % 1) * 0.25],
        ate: [az, borda],
        volume,
        largura: 0.022,
        relevo: 0.006 + (i % 2) * 0.0015,
        alem,
        sorteio,
      }));
    }
  }
  return mechas;
}

/**
 * Depois de montado o cabelo: aproxima as normais das mechas às da calota perto da raiz
 * e usa o mesmo degradê de raiz nas duas malhas, para a emenda não aparecer.
 */
export function fundirRaizes(cabelo, volume = 1) {
  const topo = CENTRO_CALOTA.y + 0.142 * volume;
  const p = new THREE.Vector3();
  const nor = new THREE.Vector3();
  for (const malha of cabelo.malhas) {
    const { position, normal, fio } = malha.geometry.attributes;
    for (let i = 0; i < position.count; i += 1) {
      p.fromBufferAttribute(position, i);
      const r = Math.hypot(p.x - CENTRO_CALOTA.x, p.z - CENTRO_CALOTA.z);
      const desce = Math.max(0, topo - p.y) + 0.35 * Math.min(r, 0.13 * volume);
      fio.setY(i, clamp(desce / 0.75, 0, 1));
      const peso = 0.6 * (1 - smoothstep(CENTRO_CALOTA.y - p.y, -0.02, 0.14));
      if (peso <= 0) continue;
      const alvo = normalPerto(p, volume);
      nor.fromBufferAttribute(normal, i);
      const w = peso * smoothstep(nor.dot(alvo), -0.1, 0.5);
      if (w <= 0) continue;
      nor.lerp(alvo, w).normalize();
      normal.setXYZ(i, nor.x, nor.y, nor.z);
    }
    fio.needsUpdate = true;
    normal.needsUpdate = true;
  }
  return cabelo;
}
