import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { aneisEsfera, criarSorteio, malhaDeAneis } from "./geometria.js";

export const COR_CABELO = new THREE.Color(0x85604c);
const COR_CABELO_ESCURO = new THREE.Color(0x674636);

const CENTRO = new THREE.Vector3(0, 1.522, -0.026);
const RAIO = new THREE.Vector3(0.108, 0.142, 0.122);

const misturar = THREE.MathUtils.lerp;
const suavizar = THREE.MathUtils.smoothstep;

export const PENTEADOS = [
  { id: "coque", nome: "Coque" },
  { id: "chanel", nome: "Chanel bagunçado" },
  { id: "espetado", nome: "Curto espetado" },
  { id: "curto", nome: "Curto" },
  { id: "longo", nome: "Longo ondulado" },
  { id: "crespo", nome: "Crespo volumoso" },
];

/** Ponto na superfície do penteado. Azimute 0 = frente, positivo = +X. */
export function pontoNoCranio(azimute, y, folga = 0) {
  const h = (y - CENTRO.y) / (RAIO.y + folga);
  const f = h > 0 ? Math.sqrt(Math.max(0, 1 - h * h)) : 1 - 0.2 * h * h;
  return new THREE.Vector3(
    CENTRO.x + Math.sin(azimute) * (RAIO.x + folga) * f,
    y,
    CENTRO.z + Math.cos(azimute) * (RAIO.z + folga) * f,
  );
}

export const CENTRO_CALOTA = CENTRO;

/** Ângulo polar (0 = topo) em que a calota termina naquele azimute. */
export function bordaDaCalota(azimute) {
  const az = ((azimute % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  const atras = Math.abs(az > Math.PI ? az - Math.PI * 2 : az) / Math.PI;
  const limite =
    misturar(1.585, 1.475, suavizar(atras, 0.2, 0.5)) -
    0.065 * suavizar(atras, 0.52, 0.8);
  return Math.acos((limite - CENTRO.y) / RAIO.y);
}

/** Ponto da superfície da calota para um azimute e um ângulo polar. */
export function superficieDaCalota(az, phi, volume = 1, sulco = 1) {
  const nuca = 1 - 0.16 * suavizar(phi, 1.7, 2.5);
  const r = Math.max(Math.sin(phi), phi > 1.6 ? 0.82 : 0) * sulco * nuca;
  const inchaco = misturar(volume, 1, suavizar(phi, 1.9, 2.6));
  return new THREE.Vector3(
    CENTRO.x + Math.sin(az) * RAIO.x * r * inchaco,
    CENTRO.y + Math.cos(phi) * RAIO.y * inchaco,
    CENTRO.z + Math.cos(az) * RAIO.z * r * inchaco,
  );
}

/** @param {number} volume escala do volume do cabelo sobre o crânio */
export function criarCalota(sorteio, volume = 1) {
  const lados = 30;
  const faixas = 9;
  const aneis = [];
  for (let i = 0; i <= faixas; i += 1) {
    const t = i / faixas;
    const anel = [];
    for (let k = 0; k < lados; k += 1) {
      const az = (k / lados) * Math.PI * 2;
      const phi = 0.06 + t * (bordaDaCalota(az) - 0.06);
      const sulco = 1 + (k % 2 ? 0.014 : -0.012) * Math.min(1, t * 2.5);
      anel.push(superficieDaCalota(az, phi, volume, sulco));
    }
    aneis.push(anel);
  }
  return malhaDeAneis(aneis, { cor: COR_CABELO, sorteio, variacao: 0.07, fios: { listras: lados / 2 } });
}

/** Seção da mecha com 5 pontos: listra no meio do dorso e na quina lateral. */
const FIOS_MECHA = { listras: 2 };

/** Normal da mecha a partir do centro da cabeça; mechas longas usam o eixo do corpo. */
const foraDaCabeca = (p) => p.clone().sub(CENTRO);
export const foraDoCorpo = (p) => new THREE.Vector3(p.x, 0, p.z + 0.01);

/**
 * Mecha pontuda com seção em losango achatado, varrida por uma lista de pontos.
 * @param {THREE.Vector3[]} pontos
 * @param {(t: number) => number} largura
 * @param {number} espessura
 */
export function criarMecha(pontos, largura, espessura, sorteio, cor = COR_CABELO, fora = foraDaCabeca) {
  const aneis = pontos.map((p, i) => {
    const t = i / (pontos.length - 1);
    const antes = pontos[Math.max(0, i - 1)];
    const depois = pontos[Math.min(pontos.length - 1, i + 1)];
    const tangente = depois.clone().sub(antes).normalize();
    const normal = fora(p);
    normal.addScaledVector(tangente, -normal.dot(tangente)).normalize();
    const lado = new THREE.Vector3().crossVectors(tangente, normal).normalize();
    const l = largura(t);
    const e = espessura * Math.max(0.15, 1 - t * 0.8);
    return [
      [1, 0],
      [0.35, 1],
      [-0.35, 1],
      [-1, 0],
      [0, -0.8],
    ].map(([a, b]) =>
      p.clone().addScaledVector(lado, a * l).addScaledVector(normal, b * e),
    );
  });
  return malhaDeAneis(aneis, { cor, sorteio, variacao: 0.08, fios: FIOS_MECHA });
}

/** Largura que cresce até o meio e afina numa ponta. */
export const larguraPontuda = (meia, pico = 0.55, base = 0.7) => (t) =>
  meia * (t < pico ? misturar(base, 1, t / pico) : misturar(1, 0.06, (t - pico) / (1 - pico)));

/** Franja: [azimute da raiz, azimute da ponta, y da ponta, meia largura] */
const FRANJA = [
  [-0.12, -0.1, 1.498, 0.021],
  [0.14, 0.17, 1.508, 0.022],
  [-0.3, -0.42, 1.512, 0.025],
  [0.36, 0.46, 1.514, 0.025],
  [-0.5, -0.72, 1.502, 0.025],
  [0.56, 0.76, 1.5, 0.025],
  [0.02, 0.03, 1.522, 0.02],
  [-0.72, -0.98, 1.478, 0.02],
  [0.76, 1.0, 1.476, 0.02],
];

/** Mechas laterais compridas: [azimute raiz, azimute ponta, y ponta, meia largura] */
const LATERAIS = [
  [0.95, 1.02, 1.378, 0.017],
  [-0.95, -1.02, 1.372, 0.017],
  [1.2, 1.26, 1.432, 0.018],
  [-1.2, -1.26, 1.436, 0.018],
];

export function criarFranja(sorteio, { laterais = true, encurtar = 0 } = {}) {
  const passos = 7;
  const mechas = [];
  for (const [azRaiz, azPonta, yPonta, meia] of FRANJA) {
    const pontos = [];
    for (let i = 0; i <= passos; i += 1) {
      const t = i / passos;
      const y = misturar(1.652, yPonta + encurtar, t ** 1.25);
      const az = misturar(azRaiz * 0.75, azPonta, t);
      pontos.push(pontoNoCranio(az, y, 0.004 + 0.007 * Math.sin(t * Math.PI)));
    }
    mechas.push(criarMecha(pontos, larguraPontuda(meia), 0.0075, sorteio));
  }
  if (!laterais) return mechas;
  for (const [azRaiz, azPonta, yPonta, meia] of LATERAIS) {
    const pontos = [];
    for (let i = 0; i <= passos + 1; i += 1) {
      const t = i / (passos + 1);
      const y = misturar(1.61, yPonta, t);
      const az = misturar(azRaiz, azPonta, t);
      const curva = 0.007 * Math.sin(t * Math.PI) - 0.014 * suavizar(t, 0.7, 1);
      pontos.push(pontoNoCranio(az, y, 0.002 + curva));
    }
    mechas.push(criarMecha(pontos, larguraPontuda(meia, 0.6, 0.75), 0.008, sorteio));
  }
  return mechas;
}

function criarCoque(sorteio) {
  const centro = new THREE.Vector3(0, 1.662, -0.128);
  const direcao = new THREE.Vector3(0, 0.72, -0.7).normalize();
  const giro = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    direcao,
  );
  const posicionar = (geo, desloc = 0) =>
    geo
      .applyQuaternion(giro)
      .translate(
        centro.x + direcao.x * desloc,
        centro.y + direcao.y * desloc,
        centro.z + direcao.z * desloc,
      );

  const aneisCoque = aneisEsfera(0.05, { lados: 12, faixas: 6, ey: 0.88 });
  aneisCoque.forEach((anel, i) => {
    anel.forEach((p, k) => {
      const sulco = (k + i) % 3 === 0 ? 0.93 : 1.03;
      p.x *= sulco;
      p.z *= sulco;
    });
  });
  const coque = posicionar(
    malhaDeAneis(aneisCoque, { cor: COR_CABELO, sorteio, variacao: 0.1, fios: { listras: 6 } }),
  );

  const amarra = posicionar(
    malhaDeAneis(aneisEsfera(0.036, { lados: 10, faixas: 3, ey: 0.4 }), {
      cor: COR_CABELO_ESCURO,
      sorteio,
      fios: { listras: 5 },
    }),
    -0.042,
  );

  const pontas = [
    [[0.004, 1.695, -0.15], [0.008, 1.712, -0.164], [0.014, 1.718, -0.184]],
    [[-0.008, 1.7, -0.13], [-0.016, 1.716, -0.138], [-0.028, 1.722, -0.15]],
    [[0.014, 1.63, -0.152], [0.02, 1.6, -0.172], [0.026, 1.566, -0.178]],
    [[-0.014, 1.63, -0.152], [-0.022, 1.605, -0.168], [-0.03, 1.58, -0.17]],
  ].map((lista) =>
    criarMecha(
      lista.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
      (t) => misturar(0.007, 0.001, t),
      0.004,
      sorteio,
      COR_CABELO_ESCURO,
    ),
  );
  return [coque, amarra, ...pontas];
}

function penteadoCoque(sorteio) {
  return [criarCalota(sorteio), ...criarFranja(sorteio), ...criarCoque(sorteio)];
}

/** Chanel na altura do queixo, armado e com as pontas viradas para fora. */
function penteadoChanel(sorteio) {
  const geos = [criarCalota(sorteio, 1.08), ...criarFranja(sorteio, { laterais: false })];
  const quantidade = 18;
  const passos = 8;
  for (let i = 0; i < quantidade; i += 1) {
    const az = misturar(0.82, Math.PI * 2 - 0.82, i / (quantidade - 1)) + (sorteio() - 0.5) * 0.12;
    const yPonta = 1.395 + (sorteio() - 0.5) * 0.035;
    const virada = (sorteio() - 0.5) * 0.35;
    const pontos = [];
    for (let k = 0; k <= passos; k += 1) {
      const t = k / passos;
      const folga = 0.014 + 0.034 * t ** 1.7;
      pontos.push(
        pontoNoCranio(az + virada * suavizar(t, 0.6, 1), misturar(1.645, yPonta, t ** 1.1), folga),
      );
    }
    geos.push(criarMecha(pontos, larguraPontuda(0.03, 0.45, 0.85), 0.013, sorteio));
  }
  return geos;
}

/** Espeto do curto espetado: base larga até sair da calota, depois afina até a ponta. */
const larguraEspeto = (t) => (t < 0.25 ? 0.05 : misturar(0.05, 0.002, ((t - 0.25) / 0.75) ** 0.85));

/**
 * Franja do espetado: [azimute, altura onde sai da testa, comprimento solto, quanto sobe].
 * Cada mecha desce colada ao crânio até a linha do cabelo e sai para a frente, subindo um pouco.
 */
const FRANJA_ESPETADA = [
  [0, 1.575, 0.075, 0.32],
  [-0.24, 1.572, 0.07, 0.26],
  [0.26, 1.57, 0.072, 0.28],
  [-0.5, 1.565, 0.064, 0.2],
  [0.52, 1.562, 0.062, 0.22],
  [-0.78, 1.555, 0.052, 0.14],
  [0.8, 1.552, 0.05, 0.16],
];
const larguraFranjaEspetada = (t) => (t < 0.35 ? 0.03 : misturar(0.03, 0.0015, ((t - 0.35) / 0.65) ** 0.9));

function criarFranjaEspetada(sorteio) {
  return FRANJA_ESPETADA.map(([az, y, comprimento, subida]) => {
    const saida = pontoNoCranio(az, y, 0.012);
    const rumo = new THREE.Vector3(Math.sin(az) * 0.5, subida, Math.cos(az)).normalize();
    const pontos = [
      pontoNoCranio(az, 1.665, -0.004),
      pontoNoCranio(az, 1.625, 0.006),
      saida,
      ...[0.35, 0.7, 1].map((t) =>
        saida.clone().addScaledVector(rumo, t * comprimento).add(new THREE.Vector3(0, 0.01 * t * t, 0)),
      ),
    ];
    return criarMecha(pontos, larguraFranjaEspetada, 0.02, sorteio);
  });
}

/** Curto com pontas para cima e para trás, franja espetada para a frente e para cima. */
function penteadoEspetado(sorteio) {
  const geos = [criarCalota(sorteio, 1.04), ...criarFranjaEspetada(sorteio)];
  const quantidade = 28;
  const inclinar = new THREE.Vector3(0, 0.45, -0.35);
  for (let i = 0; i < quantidade; i += 1) {
    const y = 1 - (i + 0.5) / quantidade;
    const raio = Math.sqrt(1 - y * y);
    const theta = i * 2.39996;
    const dir = new THREE.Vector3(Math.sin(theta) * raio, y, Math.cos(theta) * raio);
    if (dir.y < -0.15 || (dir.z > 0.55 && dir.y < 0.55)) continue;
    const raiz = new THREE.Vector3(
      CENTRO.x + dir.x * RAIO.x * 1.02,
      CENTRO.y + dir.y * RAIO.y * 1.02,
      CENTRO.z + dir.z * RAIO.z * 1.02,
    );
    const rumo = dir.clone().add(inclinar).normalize();
    const comprimento = 0.062 + sorteio() * 0.04;
    const curva = new THREE.Vector3(0, -0.012, -0.01);
    // A raiz entra fundo na calota e fica larga até sair dela: a ponta nasce de uma base cheia.
    const pontos = [0, 0.2, 0.42, 0.7, 1].map((t) =>
      raiz
        .clone()
        .addScaledVector(rumo, t * comprimento - 0.024)
        .addScaledVector(curva, t * t),
    );
    geos.push(criarMecha(pontos, larguraEspeto, 0.03, sorteio));
  }
  for (const lado of [-1, 1]) {
    const pontos = [0, 0.35, 0.7, 1].map((t) =>
      pontoNoCranio(lado * 1.35, misturar(1.585, 1.47, t), 0.01 + 0.012 * t),
    );
    geos.push(criarMecha(pontos, larguraPontuda(0.02, 0.3, 0.9), 0.01, sorteio));
  }
  geos.push(...criarNucaEspetada(sorteio));
  return geos;
}

/** Nuca do espetado: [azimute, altura da raiz, comprimento, quanto sobe]. */
const NUCA_ESPETADA = [
  [Math.PI, 1.49, 0.06, 0.6],
  [2.75, 1.495, 0.058, 0.55],
  [-2.75, 1.495, 0.058, 0.55],
  [2.3, 1.505, 0.052, 0.5],
  [-2.3, 1.505, 0.052, 0.5],
  [1.85, 1.515, 0.045, 0.45],
  [-1.85, 1.515, 0.045, 0.45],
  [2.95, 1.46, 0.042, 0.45],
  [-2.95, 1.46, 0.042, 0.45],
];
const larguraNuca = (t) => (t < 0.3 ? 0.032 : misturar(0.032, 0.0015, ((t - 0.3) / 0.7) ** 0.85));

/** Pontas curtas que saem da nuca para trás e um pouco para cima, em vez de caírem. */
function criarNucaEspetada(sorteio) {
  return NUCA_ESPETADA.map(([az, y, comprimento, subida]) => {
    const raiz = pontoNoCranio(az, y, -0.004);
    const rumo = new THREE.Vector3(Math.sin(az), subida, Math.cos(az) - 0.25).normalize();
    const pontos = [0, 0.3, 0.65, 1].map((t) =>
      raiz
        .clone()
        .addScaledVector(rumo, t * (comprimento + 0.016) - 0.006)
        .add(new THREE.Vector3(0, 0.012 * t * t, 0)),
    );
    return criarMecha(pontos, larguraNuca, 0.022, sorteio);
  });
}

/** Ondulação lateral ao longo da mecha, mais forte nas pontas. */
function ondular(pontos, fase, amplitude) {
  const n = pontos.length;
  return pontos.map((p, i) => {
    const t = i / (n - 1);
    const fora = foraDoCorpo(p).normalize();
    const lado = new THREE.Vector3(-fora.z, 0, fora.x);
    return p.clone().addScaledVector(lado, Math.sin(t * Math.PI * 3.2 + fase) * amplitude * t);
  });
}

/** Mecha longa: desce colada ao crânio e depois segue os pontos de controle pelo corpo. */
function mechaLonga(az, controles, sorteio, meia = 0.026) {
  const cabeca = [1.635, 1.56, 1.48].map((y, i) => pontoNoCranio(az, y, 0.008 + i * 0.006));
  const curva = new THREE.CatmullRomCurve3([
    ...cabeca,
    ...controles.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
  ]);
  const pontos = ondular(curva.getPoints(16), sorteio() * Math.PI * 2, 0.014);
  return criarMecha(pontos, larguraPontuda(meia, 0.35, 0.8), 0.012, sorteio, COR_CABELO, foraDoCorpo);
}

/** Longo e ondulado: cortina nas costas e mechas caindo à frente dos ombros. */
function penteadoLongo(sorteio) {
  const geos = [criarCalota(sorteio, 1.06), ...criarFranja(sorteio)];
  const costas = 13;
  for (let i = 0; i < costas; i += 1) {
    const az = misturar(1.95, Math.PI * 2 - 1.95, i / (costas - 1));
    const x = Math.sin(az) * 0.1;
    const fim = 1.04 + sorteio() * 0.07;
    geos.push(
      mechaLonga(
        az,
        [
          [x * 1.05, 1.38, -0.105],
          [x * 1.15, 1.22, -0.098],
          [x * 1.2, fim, -0.09],
        ],
        sorteio,
      ),
    );
  }
  for (const lado of [-1, 1]) {
    for (const [az, x, z, fim] of [
      [0.98, 0.112, 0.05, 1.12],
      [1.18, 0.124, 0.03, 1.08],
    ]) {
      geos.push(
        mechaLonga(
          lado * az,
          [
            [lado * 0.104, 1.4, z * 0.6],
            [lado * x, 1.3, z + 0.012],
            [lado * (x + 0.006), 1.2, z + 0.03],
            [lado * (x + 0.002), fim, z + 0.022],
          ],
          sorteio,
          0.022,
        ),
      );
    }
    for (const az of [1.48, 1.72]) {
      geos.push(
        mechaLonga(
          lado * az,
          [
            [lado * 0.1, 1.38, -0.055],
            [lado * 0.104, 1.24, -0.072],
            [lado * 0.1, 1.1, -0.072],
          ],
          sorteio,
        ),
      );
    }
  }
  return geos;
}

/** Black power: muitos cachos facetados sobre uma casca em volta da cabeça. */
function penteadoCrespo(sorteio) {
  const geos = [criarCalota(sorteio, 1.02)];
  const centro = new THREE.Vector3(0, 1.588, -0.036);
  const raios = new THREE.Vector3(0.142, 0.136, 0.15);
  const quantidade = 130;
  const giro = new THREE.Quaternion();
  const eixo = new THREE.Vector3();
  for (let i = 0; i < quantidade; i += 1) {
    const y = 1 - (2 * (i + 0.5)) / quantidade;
    const raio = Math.sqrt(1 - y * y);
    const theta = i * 2.39996;
    const dir = new THREE.Vector3(Math.sin(theta) * raio, y, Math.cos(theta) * raio);
    const p = centro.clone().add(dir.clone().multiply(raios));
    const az = Math.atan2(dir.x, dir.z);
    const frente = Math.abs(az) < 1.05;
    if (p.y < (Math.abs(az) > 2.2 ? 1.44 : 1.49)) continue;
    if (frente && p.y < 1.625) continue;

    const tamanho = 0.03 + sorteio() * 0.012;
    eixo.set(sorteio() - 0.5, sorteio() - 0.5, sorteio() - 0.5).normalize();
    giro.setFromAxisAngle(eixo, sorteio() * Math.PI);
    const aneis = aneisEsfera(tamanho, { lados: 6, faixas: 4, ey: 0.85 }).map((anel) =>
      anel.map((v) => v.applyQuaternion(giro).add(p)),
    );
    geos.push(malhaDeAneis(aneis, { cor: COR_CABELO, sorteio, variacao: 0.12, fios: { listras: 3 } }));
  }
  return geos;
}

/** Corte curto: a mesma calota dos outros penteados, um pouco mais folgada, sem franja nem comprimento. */
function penteadoCurto(sorteio) {
  return [criarCalota(sorteio, 1.08)];
}

const CONSTRUTORES = {
  coque: penteadoCoque,
  chanel: penteadoChanel,
  espetado: penteadoEspetado,
  curto: penteadoCurto,
  longo: penteadoLongo,
  crespo: penteadoCrespo,
};

/** Penteado inteiro numa geometria só; cada estilo tem semente própria e sai sempre igual. */
export function criarGeometriaCabelo(id) {
  const construtor = CONSTRUTORES[id] ?? penteadoCoque;
  const indice = Math.max(0, PENTEADOS.findIndex((p) => p.id === id));
  const partes = construtor(criarSorteio(11 + indice * 97));
  const geo = mergeGeometries(partes);
  for (const parte of partes) parte.dispose();
  return geo;
}
