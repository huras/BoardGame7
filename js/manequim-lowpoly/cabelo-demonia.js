/** Penteados das demônias: curto espetado, chanel e longo ondulado. */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RAIZ_ASA, RAIZ_CHIFRE } from "./apendices-demonia.js";
import { COR_CABELO, criarCalota, criarFranja, criarMecha, foraDoCorpo, larguraPontuda, pontoNoCranio } from "./cabelo.js";
import { alinharAoTronco } from "./cabelo-dreads.js";
import { criarCabeloFisico } from "./cabelo-mechas.js";
import { malhaDeAneis, suavizarGeometria } from "./geometria.js";

const { lerp, smoothstep } = THREE.MathUtils;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const VOLTA = Math.PI * 2;
const ANGULO_DOBRA_CABELO = THREE.MathUtils.degToRad(55);
const CENTRO = V(0, 1.522, -0.026);

/** Afasta os pontos da base dos chifres, para as mechas contornarem cada um. */
function contornarChifres(pontos, folga = 0.03) {
  return pontos.map((p) => {
    const q = p.clone();
    for (const s of [1, -1]) {
      const c = V(RAIZ_CHIFRE.x * s * 1.15, RAIZ_CHIFRE.y + 0.01, RAIZ_CHIFRE.z);
      const d = q.clone().sub(c);
      const dist = d.length();
      if (dist < folga && dist > 1e-6) q.addScaledVector(d.normalize(), folga - dist);
    }
    return q;
  });
}

/** Mecha que desce pela superfície do penteado. */
function mechaDescendo(sorteio, { az0, az1 = az0, y0 = 1.65, y1, folga0 = 0.004, folga1 = 0.02, largura = 0.028, espessura = 0.012, curva = 1.2, pico = 0.45 }) {
  const passos = 10;
  const pontos = [];
  for (let k = 0; k <= passos; k += 1) {
    const t = k / passos;
    pontos.push(pontoNoCranio(lerp(az0, az1, t), lerp(y0, y1, t ** 1.1), lerp(folga0, folga1, t ** curva)));
  }
  return criarMecha(contornarChifres(pontos), larguraPontuda(largura, pico, 0.8), espessura, sorteio);
}

function fixar(base, geos, nome) {
  const junta = mergeGeometries(geos);
  for (const g of geos) g.dispose();
  const geo = suavizarGeometria(junta, ANGULO_DOBRA_CABELO);
  junta.dispose();
  const m = new THREE.Mesh(geo, base.materialCabelo);
  m.name = nome;
  m.castShadow = true;
  m.receiveShadow = true;
  base.modelo.Head.add(m);
  base.disposaveis.push(geo);
  return m;
}

/** Curto e bagunçado, com pontas espetadas para os lados e franja. */
function cabeloEspetado(base, sorteio) {
  const geos = [criarCalota(sorteio, 1.06), ...criarFranja(sorteio, { laterais: false, encurtar: -0.004 })];
  /* Camadas de mechas curtas que abrem para fora nas pontas. */
  const camadas = [
    { n: 16, y0: 1.66, y1: 1.5, f1: 0.05 },
    { n: 18, y0: 1.62, y1: 1.45, f1: 0.055 },
    { n: 16, y0: 1.56, y1: 1.41, f1: 0.04 },
  ];
  for (const { n, y0, y1, f1 } of camadas) {
    for (let i = 0; i < n; i += 1) {
      const az = lerp(0.95, VOLTA - 0.95, i / (n - 1)) + (sorteio() - 0.5) * 0.15;
      const s = az < Math.PI ? 1 : -1;
      geos.push(mechaDescendo(sorteio, {
        az0: az, az1: az + s * (0.1 + sorteio() * 0.15), y0, y1: y1 + (sorteio() - 0.5) * 0.04,
        folga0: 0.002, folga1: f1 + sorteio() * 0.02, largura: 0.026 + sorteio() * 0.008, espessura: 0.014, curva: 1.8, pico: 0.35,
      }));
    }
  }
  /* Mechas deitadas no alto da cabeça, entre os chifres. */
  for (let i = -2; i <= 2; i += 1) {
    const pontos = [];
    for (let k = 0; k <= 10; k += 1) {
      const a = lerp(0.35, Math.PI - 0.6, k / 10);
      const x = i * 0.018;
      const f = 1 - Math.abs(x) * 5;
      pontos.push(V(x, CENTRO.y + Math.sin(a) * 0.148 * f, CENTRO.z + Math.cos(a) * 0.128 * f));
    }
    geos.push(criarMecha(contornarChifres(pontos, 0.034), larguraPontuda(0.016, 0.5, 0.6), 0.008, sorteio));
  }
  /* Mechas na frente das orelhas. */
  for (const s of [1, -1]) {
    geos.push(mechaDescendo(sorteio, { az0: s * 0.85, az1: s * 0.95, y0: 1.6, y1: 1.44, folga1: 0.012, largura: 0.018 }));
  }
  fixar(base, geos, "cabelo-espetado");
  return null;
}

/** Chanel liso na altura do queixo, com a franja penteada de lado. */
function cabeloChanel(base, sorteio) {
  const geos = [criarCalota(sorteio, 1.04)];
  /* Casca lisa que dá o volume do corte. */
  const lados = 36;
  const faixas = 12;
  const aneis = [];
  for (let i = 0; i <= faixas; i += 1) {
    const t = i / faixas;
    const anel = [];
    for (let k = 0; k <= lados; k += 1) {
      const az = lerp(0.9, VOLTA - 0.9, k / lados);
      const y = lerp(1.64, 1.405, t);
      const f = lerp(0.004, 0.014, smoothstep(t, 0, 0.5)) - 0.01 * smoothstep(t, 0.8, 1);
      anel.push(pontoNoCranio(az, y, f));
    }
    /* Fecha a casca por dentro, rente à cabeça. */
    for (let k = lados; k >= 0; k -= 1) {
      const az = lerp(0.9, VOLTA - 0.9, k / lados);
      anel.push(pontoNoCranio(az, lerp(1.64, 1.41, t), -0.012));
    }
    aneis.push(anel);
  }
  geos.push(malhaDeAneis(aneis, { cor: COR_CABELO, sorteio, variacao: 0.05, fios: { listras: lados } }));

  const n = 22;
  for (let i = 0; i < n; i += 1) {
    const az = lerp(0.85, VOLTA - 0.85, i / (n - 1));
    const pontos = [];
    for (let k = 0; k <= 10; k += 1) {
      const t = k / 10;
      const f = lerp(0.004, 0.018, smoothstep(t, 0, 0.5)) - 0.012 * smoothstep(t, 0.8, 1);
      pontos.push(pontoNoCranio(az, lerp(1.65, 1.4 + (sorteio() - 0.5) * 0.004, t), f));
    }
    geos.push(criarMecha(contornarChifres(pontos), (t) => 0.024 * lerp(0.7, 1, smoothstep(t, 0, 0.4)) * lerp(1, 0.5, smoothstep(t, 0.85, 1)), 0.01, sorteio));
  }
  /* Franja de lado, caindo sobre um dos olhos. */
  for (let i = 0; i < 10; i += 1) {
    const u = i / 9;
    const az0 = lerp(0.7, -0.1, u);
    const az1 = lerp(0.25, -0.95, u);
    const y1 = lerp(1.55, 1.49, u);
    const pontos = [];
    for (let k = 0; k <= 10; k += 1) {
      const t = k / 10;
      pontos.push(pontoNoCranio(lerp(az0, az1, t ** 0.8), lerp(1.655, y1, t ** 1.2), 0.006 + 0.008 * Math.sin(t * Math.PI)));
    }
    geos.push(criarMecha(contornarChifres(pontos, 0.028), larguraPontuda(0.024, 0.5, 0.7), 0.008, sorteio));
  }
  /* Do outro lado a franja vai curta para trás. */
  for (let i = 0; i < 5; i += 1) {
    const u = i / 4;
    const pontos = [];
    for (let k = 0; k <= 8; k += 1) {
      const t = k / 8;
      pontos.push(pontoNoCranio(lerp(0.45 + u * 0.1, 0.6 + u * 0.4, t), lerp(1.65, 1.56 - u * 0.06, t), 0.008));
    }
    geos.push(criarMecha(contornarChifres(pontos, 0.028), larguraPontuda(0.02, 0.5, 0.7), 0.008, sorteio));
  }
  fixar(base, geos, "cabelo-chanel");
  return null;
}

/** Longo e ondulado, caindo pelas costas entre as asas. */
function cabeloLongo(base, sorteio) {
  const { modelo, articulacoes } = base;
  const mechas = [];
  const adicionar = (az, controles, largura, amplitude = 0.016) => {
    const cabeca = [1.64, 1.57, 1.49].map((y, i) => pontoNoCranio(az, y, 0.008 + i * 0.007));
    const caminho = new THREE.CatmullRomCurve3([...cabeca, ...controles.map(([x, y, z]) => V(x, y, z))]).getPoints(28);
    const fase = sorteio() * VOLTA;
    const pontos = contornarChifres(caminho.map((p, i) => {
      const t = i / 28;
      const fora = foraDoCorpo(p).normalize();
      const lado = V(-fora.z, 0, fora.x);
      const a = amplitude * smoothstep(t, 0.2, 0.6);
      return p.addScaledVector(lado, Math.sin(t * Math.PI * 5 + fase) * a).addScaledVector(fora, Math.cos(t * Math.PI * 4 + fase) * a * 0.35);
    }));
    mechas.push({
      pontos,
      geo: criarMecha(pontos, larguraPontuda(largura, 0.55, 0.85), 0.016, sorteio, COR_CABELO, foraDoCorpo),
      soltaDesde: Math.max(1, pontos.findIndex((p, i) => i > 3 && p.y < 1.47)),
      folgaColisao: 0.012,
    });
  };

  /* Cortina das costas, em duas camadas. */
  for (const [n, recuo, largura] of [[13, 0.0, 0.036], [11, 0.016, 0.032]]) {
    for (let i = 0; i < n; i += 1) {
      const u = i / (n - 1);
      const az = lerp(1.85, VOLTA - 1.85, u);
      const x = Math.sin(az) * 0.11;
      const meio = 1 - Math.abs(u - 0.5) * 2;
      const fim = lerp(1.12, 1.02, meio) + (sorteio() - 0.5) * 0.05;
      adicionar(az, [
        [x * 1.0, 1.39, -0.115 - recuo],
        [x * 1.05, 1.27, -0.125 - recuo],
        [x * 0.95, 1.16, -0.115 - recuo],
        [x * 0.9, fim, -0.1 - recuo * 0.6],
      ], largura);
    }
  }
  for (const s of [1, -1]) {
    /* Mechas à frente dos ombros. */
    [[1.0, 0.115, 0.07, 1.18], [1.15, 0.13, 0.05, 1.14], [1.3, 0.14, 0.03, 1.16]].forEach(([az, x, z, fim]) => {
      adicionar(s * az, [
        [s * 0.1, 1.41, z * 0.5],
        [s * x, 1.33, z],
        [s * (x + 0.01), 1.25, z + 0.015],
        [s * (x + 0.005), fim, z + 0.01],
      ], 0.022, 0.012);
    });
    /* Mechas atrás das orelhas. */
    [1.5, 1.7].forEach((az, i) => {
      adicionar(s * az, [
        [s * 0.105, 1.39, -0.06 - i * 0.015],
        [s * 0.115, 1.27, -0.09 - i * 0.01],
        [s * 0.1, 1.1, -0.1 - i * 0.01],
      ], 0.026);
    });
  }

  const marcador = (pai, x, y, z) => {
    const no = new THREE.Object3D();
    no.position.set(x, y, z);
    pai.add(no);
    return no;
  };
  const colisores = [];
  for (const x of [-0.045, 0.045]) {
    colisores.push({ a: marcador(modelo.Spine2, x, 1.3, 0), b: marcador(modelo.Spine, x, 1.02, 0), raio: 0.085 });
  }
  for (const l of ["Left", "Right"]) colisores.push({ a: articulacoes[`${l}Arm`], b: articulacoes[`${l}ForeArm`], raio: 0.05 });
  /* As mechas passam por cima da raiz das asas. */
  for (const s of [1, -1]) {
    colisores.push({
      a: marcador(modelo.Spine2, RAIZ_ASA.x * s, RAIZ_ASA.y, RAIZ_ASA.z - 0.01),
      b: marcador(modelo.Spine2, (RAIZ_ASA.x + 0.08) * s, RAIZ_ASA.y + 0.05, RAIZ_ASA.z - 0.07),
      raio: 0.025,
    });
  }

  /* Repartido ao meio, sem franja reta. */
  const fixas = [criarCalota(sorteio, 1.06)];
  for (const s of [1, -1]) {
    for (let i = 0; i < 6; i += 1) {
      const u = i / 5;
      const pontos = [];
      for (let k = 0; k <= 10; k += 1) {
        const t = k / 10;
        const az = s * lerp(0.02 + u * 0.05, 0.75 + u * 0.5, t ** 0.9);
        const y = lerp(1.655 - u * 0.01, 1.5 - u * 0.03, t ** 1.3);
        pontos.push(pontoNoCranio(az, y, 0.004 + 0.01 * Math.sin(t * Math.PI)));
      }
      fixas.push(criarMecha(contornarChifres(pontos, 0.028), larguraPontuda(0.022, 0.5, 0.7), 0.009, sorteio));
    }
  }
  const cabelo = criarCabeloFisico({ cabeca: modelo.Head, material: base.materialCabelo, sorteio, colisores, partesFixas: fixas, mechas });
  base.disposaveis.push(...cabelo.disposaveis);
  for (const m of cabelo.malhas) m.name = "cabelo-longo";
  return alinharAoTronco(base, cabelo);
}

const ESTILOS = { espetado: cabeloEspetado, chanel: cabeloChanel, longo: cabeloLongo };

/**
 * Põe o penteado na cabeça. Devolve a física do cabelo longo, ou null nos cortes curtos.
 * @param {"espetado" | "chanel" | "longo"} estilo
 */
export function criarCabeloDemonia(base, estilo, sorteio) {
  return ESTILOS[estilo](base, sorteio);
}
