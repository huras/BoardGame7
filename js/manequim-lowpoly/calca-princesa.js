import * as THREE from "three";
import { suavizarGeometria } from "./geometria.js";
import { inflar, secaoEm } from "./armadura-comum.js";

/** Pontos em volta do quadril; cada perna usa a mesma quantidade. */
const LADOS = 32;
const METADE = LADOS / 2;
const EXP = 2.2;
const ANGULO_DOBRA = THREE.MathUtils.degToRad(70);
const { lerp } = THREE.MathUtils;

/** Barriga e quadril da pele, da cintura até dentro da calça. */
const PELVE = [
  { y: 1.2, rx: 0.096, zf: 0.068, zb: 0.064 },
  { y: 1.17, rx: 0.099, zf: 0.07, zb: 0.064 },
  { y: 1.145, rx: 0.093, zf: 0.062, zb: 0.06 },
  { y: 1.085, rx: 0.084, zf: 0.062, zb: 0.05 },
  { y: 1.03, rx: 0.098, zf: 0.067, zb: 0.056 },
  { y: 0.99, rx: 0.118, zf: 0.076, zb: 0.074 },
  { y: 0.955, rx: 0.142, zf: 0.083, zb: 0.096 },
  { y: 0.92, rx: 0.158, zf: 0.087, zb: 0.114 },
  { y: 0.885, rx: 0.166, zf: 0.088, zb: 0.122 },
  { y: 0.85, rx: 0.168, zf: 0.087, zb: 0.12 },
  { y: 0.81, rx: 0.166, zf: 0.084, zb: 0.112 },
];

/** Altura da cintura em V: alta nos quadris, funda na frente e rasa nas costas. */
const CINTURA = { lado: 1.0, frente: 0.858, costas: 0.948 };
const ALTURA_CINTO = 0.034;
const BASE_QUADRIL = 0.815;

/** Coxa esquerda da calça; a direita é o espelho. */
const COXA_CALCA = [
  { y: 0.735, cx: 0.09, rx: 0.089, zf: 0.093, zb: 0.104, cz: -0.001 },
  { y: 0.7, cx: 0.087, rx: 0.088, zf: 0.092, zb: 0.095, cz: -0.003 },
  { y: 0.65, cx: 0.082, rx: 0.083, zf: 0.087, zb: 0.087, cz: -0.006 },
  { y: 0.6, cx: 0.077, rx: 0.077, zf: 0.081, zb: 0.08, cz: -0.01 },
  { y: 0.55, cx: 0.072, rx: 0.071, zf: 0.075, zb: 0.075, cz: -0.014 },
  { y: 0.52, cx: 0.069, rx: 0.068, zf: 0.072, zb: 0.072, cz: -0.017 },
  { y: 0.5, cx: 0.067, rx: 0.067, zf: 0.071, zb: 0.071, cz: -0.018 },
  { y: 0.48, cx: 0.066, rx: 0.066, zf: 0.07, zb: 0.07, cz: -0.02 },
  { y: 0.46, cx: 0.065, rx: 0.065, zf: 0.068, zb: 0.07, cz: -0.021 },
];

/** Canela da calça: altura e folga sobre a perna do corpo. */
const CANELA_CALCA = [
  [0.44, 0.022],
  [0.42, 0.022],
  [0.39, 0.024],
  [0.35, 0.026],
  [0.3, 0.025],
  [0.25, 0.022],
  [0.2, 0.019],
  [0.16, 0.016],
  [0.13, 0.015],
  [0.104, 0.014],
];

const OSSOS = ["Hips", "LeftUpLeg", "RightUpLeg", "LeftLeg", "RightLeg"];
const QUADRIL = 0;
const COXA_E = 1;
const COXA_D = 2;
const CANELA_E = 3;
const CANELA_D = 4;

const potencia = (v) => Math.sign(v) * Math.abs(v) ** (2 / EXP);
const suave = (a, b, v) => THREE.MathUtils.smoothstep(v, a, b);
/** 0 em `cima` e 1 em `baixo`. */
const descendo = (cima, baixo, y) => 1 - suave(baixo, cima, y);

function pontoDoAnel({ y, rx, zf, zb = zf, cx = 0, cz = 0 }, ang) {
  const cos = potencia(Math.cos(ang));
  return new THREE.Vector3(cx + potencia(Math.sin(ang)) * rx, y, cz + cos * (cos > 0 ? zf : zb));
}

/** Altura do alto da cintura no ângulo `ang` (0 = frente). */
function alturaCintura(ang) {
  const s = Math.abs(Math.sin(ang));
  const ponta = Math.cos(ang) >= 0 ? CINTURA.frente : CINTURA.costas;
  return lerp(ponta, CINTURA.lado, potencia(s));
}

/** Seção da pele com passagem arredondada entre os anéis. */
function secaoPelve(y) {
  const d = 0.012;
  const a = secaoEm(PELVE, y + d);
  const b = secaoEm(PELVE, y);
  const c = secaoEm(PELVE, y - d);
  const s = { y };
  for (const k of ["rx", "zf", "zb"]) s[k] = (a[k] + 2 * b[k] + c[k]) / 4;
  return s;
}

/** Ponto da calça no quadril: rente à pele na cintura e mais folgado para baixo. */
function pontoQuadril(ang, y, extra = 0) {
  const abaixo = alturaCintura(ang) - y;
  const folga = lerp(0.004, 0.014, suave(0, 0.08, abaixo)) + extra;
  const s = inflar(secaoPelve(y), folga);
  const p = pontoDoAnel(s, ang);
  /* Vinco leve entre as nádegas. */
  if (p.z < 0) p.z += 0.012 * descendo(0.95, 0.84, y) * Math.max(0, 1 - Math.abs(p.x) / 0.07);
  return p;
}

function anelDoQuadril(t) {
  const anel = [];
  for (let k = 0; k < LADOS; k += 1) {
    const ang = (k / LADOS) * Math.PI * 2;
    const topo = alturaCintura(ang) - 0.006;
    const meio = Math.abs(Math.cos(ang));
    const base = BASE_QUADRIL - 0.028 * meio;
    anel.push(pontoQuadril(ang, lerp(topo, base, t)));
  }
  return anel;
}

/** Costura do gancho, das costas para a frente, passando por baixo do quadril. */
function costuraDoGancho(frente, tras) {
  const pontos = [];
  for (let i = 1; i < METADE; i += 1) {
    const u = i / METADE;
    const p = tras.clone().lerp(frente, u);
    p.x = 0;
    p.y -= 0.04 * Math.sin(u * Math.PI) ** 0.8;
    pontos.push(p);
  }
  return pontos;
}

function anelDaPerna(s, lado) {
  const secao = { ...s, cx: s.cx * lado };
  const inicio = lado > 0 ? 0 : Math.PI;
  return Array.from({ length: LADOS }, (_, k) => pontoDoAnel(secao, inicio + (k / LADOS) * Math.PI * 2));
}

/**
 * Pesos de um ponto da calça. `lado` 0 é a costura do meio, dividida entre as duas pernas.
 * @returns {[number[], number[]]}
 */
function pesosDoPonto(p, lado) {
  const perna = descendo(0.965, 0.77, p.y);
  const canela = descendo(0.535, 0.42, p.y);
  if (lado === 0) {
    const cada = perna * 0.32;
    return [[QUADRIL, COXA_E, COXA_D, 0], [1 - 2 * cada, cada, cada, 0]];
  }
  const coxa = lado > 0 ? COXA_E : COXA_D;
  const outra = lado > 0 ? COXA_D : COXA_E;
  const baixo = lado > 0 ? CANELA_E : CANELA_D;
  if (canela > 0) return [[coxa, baixo, 0, 0], [1 - canela, canela, 0, 0]];

  /* Perto do meio do quadril o peso se mistura com o da costura. */
  const fora = Math.max(suave(0, 0.075, p.x * lado), descendo(0.8, 0.74, p.y));
  const propria = lerp(perna * 0.32, perna, fora);
  const alheia = perna * 0.32 * (1 - fora);
  return [[QUADRIL, coxa, outra, 0], [1 - propria - alheia, propria, alheia, 0]];
}

/** Pesos da barriga: segue a coluna em cima e passa para os pesos da calça perto da cintura. */
export function pesosDaBarriga(p) {
  if (p.y >= 1.03) {
    const meio = suave(1.05, 1.12, p.y);
    const alto = suave(1.12, 1.165, p.y);
    return [["Spine", 1 - meio], ["Spine1", meio * (1 - alto)], ["Spine2", meio * alto]];
  }
  const coluna = suave(0.94, 1.03, p.y);
  const [i, w] = pesosDoPonto(p, ladoDoX(p.x));
  return [...i.map((o, k) => [OSSOS[o], w[k] * (1 - coluna)]), ["Spine", coluna]];
}

/** Pesos de um ponto da perna, iguais aos da calça. `lado` 0 é o meio. */
export function pesosDaPerna(p, lado) {
  const [i, w] = pesosDoPonto(p, lado);
  return i.map((o, k) => [OSSOS[o], w[k]]);
}

/** Seções da perna esquerda da calça, da coxa à barra. */
export const secoesDaPernaCalca = (canela) => [
  ...COXA_CALCA,
  ...CANELA_CALCA.map(([y, folga]) => inflar(secaoEm(canela, y), folga)),
];

/** Ponto da pele da barriga. */
export const pontoDaBarriga = (ang, y) => pontoDoAnel(secaoPelve(y), ang);

/** Altura em que a barriga termina, escondida dentro da calça. */
export const fimDaBarriga = (ang) => alturaCintura(ang) - ALTURA_CINTO - 0.01;

function criarConstrutor(pesar = pesosDoPonto, lados = LADOS) {
  const pos = [];
  const indices = [];
  const pesos = [];
  const vertice = ({ p, lado }) => {
    pos.push(p.x, p.y, p.z);
    const [i, w] = pesar(p, lado);
    indices.push(...i);
    pesos.push(...w);
  };
  const ligar = (cima, baixo) => {
    for (let k = 0; k < lados; k += 1) {
      const n = (k + 1) % lados;
      vertice(cima[k]);
      vertice(baixo[k]);
      vertice(cima[n]);
      vertice(cima[n]);
      vertice(baixo[k]);
      vertice(baixo[n]);
    }
  };
  const tampar = (anel, paraCima) => {
    const c = new THREE.Vector3();
    for (const { p } of anel) c.add(p);
    c.divideScalar(anel.length);
    const centro = { p: c, lado: anel[lados / 4].lado };
    for (let k = 0; k < lados; k += 1) {
      const n = (k + 1) % lados;
      vertice(centro);
      vertice(paraCima ? anel[k] : anel[n]);
      vertice(paraCima ? anel[n] : anel[k]);
    }
  };
  const geometria = () => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(indices, 4));
    geo.setAttribute("skinWeight", new THREE.Float32BufferAttribute(pesos, 4));
    geo.computeVertexNormals();
    const lisa = suavizarGeometria(geo, ANGULO_DOBRA);
    geo.dispose();
    return lisa;
  };
  return { ligar, tampar, geometria };
}

const ladoDoX = (x) => (Math.abs(x) < 1e-6 ? 0 : Math.sign(x));
const comLado = (anel) => anel.map((p) => ({ p, lado: ladoDoX(p.x) }));

/** Geometria contínua da calça em coordenadas do modelo, já com os pesos de pele. */
function geometriaCalca(canela) {
  const { ligar, tampar, geometria } = criarConstrutor();
  const faixas = 10;
  const quadril = Array.from({ length: faixas + 1 }, (_, i) => comLado(anelDoQuadril(i / faixas)));
  for (let i = 0; i < quadril.length - 1; i += 1) ligar(quadril[i], quadril[i + 1]);

  const base = quadril[quadril.length - 1];
  const costura = costuraDoGancho(base[0].p, base[METADE].p).map((p) => ({ p, lado: 0 }));
  const aberturas = {
    1: [...base.slice(0, METADE + 1), ...costura],
    [-1]: [...base.slice(METADE), base[0], ...[...costura].reverse()],
  };

  const secoes = [...COXA_CALCA, ...CANELA_CALCA.map(([y, folga]) => inflar(secaoEm(canela, y), folga))];
  for (const lado of [1, -1]) {
    const abertura = aberturas[lado];
    const aneis = secoes.map((s) => anelDaPerna(s, lado).map((p) => ({ p, lado })));
    const primeiro = aneis[0];
    const transicao = [0.25, 0.5, 0.75].map((t) =>
      abertura.map(({ p }, k) => ({ p: p.clone().lerp(primeiro[k].p, t), lado })),
    );
    const perna = [abertura, ...transicao, ...aneis];
    for (let i = 0; i < perna.length - 1; i += 1) ligar(perna[i], perna[i + 1]);
    tampar(perna[perna.length - 1], false);
  }
  return geometria();
}

/** Faixas que acompanham o V da cintura. Cada perfil lista [descida a partir do topo, quanto sai do tecido]. */
function geometriaFaixas(...perfis) {
  const lados = 96;
  const { ligar, geometria } = criarConstrutor(pesosDoPonto, lados);
  for (const perfil of perfis) {
    const aneis = perfil.map(([desce, sai]) =>
      comLado(
        Array.from({ length: lados }, (_, k) => {
          const ang = (k / lados) * Math.PI * 2;
          return pontoQuadril(ang, alturaCintura(ang) - desce, sai);
        }),
      ),
    );
    for (let i = 0; i < aneis.length - 1; i += 1) ligar(aneis[i], aneis[i + 1]);
  }
  return geometria();
}

/** Cinto largo de bronze que acompanha o V da cintura. */
function geometriaCinto() {
  return geometriaFaixas([
    [0.004, -0.008],
    [0, -0.002],
    [0.001, 0.003],
    [0.003, 0.0045],
    [ALTURA_CINTO / 2, 0.0048],
    [ALTURA_CINTO - 0.003, 0.0045],
    [ALTURA_CINTO - 0.001, 0.003],
    [ALTURA_CINTO, -0.002],
    [ALTURA_CINTO - 0.004, -0.006],
  ]);
}

/** Frisos dourados nas duas bordas do cinto. */
function geometriaFrisosCinto() {
  const friso = (c) =>
    Array.from({ length: 9 }, (_, i) => {
      const a = (i / 8) * Math.PI;
      return [c - 0.0022 * Math.cos(a), 0.004 + 0.0024 * Math.sin(a)];
    });
  return geometriaFaixas(friso(0.0025), friso(ALTURA_CINTO - 0.0025));
}

/** Geometrias da calça e do cinto em coordenadas do modelo, para vestir em outro corpo. */
export function criarGeometriasCalca(canela) {
  return { calca: geometriaCalca(canela), cinto: geometriaCinto(), frisos: geometriaFrisosCinto() };
}

/** Seção da pelve da princesa e altura da cintura, usadas para ajustar a calça a outro corpo. */
export const pelveDaCalca = secaoPelve;
export const cinturaDaCalca = alturaCintura;

/** A pele que fica toda dentro da calça some, para não atravessar o tecido quando a perna dobra. */
function esconderPeleSobCalca({ articulacoes, modelo, materialPele }) {
  const nos = [modelo.Hips, modelo.LeftUpLeg, modelo.RightUpLeg, articulacoes.LeftLeg, articulacoes.RightLeg];
  for (const no of nos) {
    for (const o of no.children) if (o.isMesh && o.material === materialPele) o.visible = false;
  }
  const pele = (no) => no.children.filter((o) => o.isMesh && o.material === materialPele);
  const [abdomen, ...umbigo] = pele(modelo.Spine);
  abdomen.visible = false;
  for (const o of pele(modelo.Spine1)) o.visible = false;
  const frente = secaoPelve(1.035).zf;
  for (const o of umbigo) o.position.z += frente - 0.0645;
}

/**
 * Calça de uma malha só, com pele presa ao quadril e às duas pernas, mais o cinto em V.
 * @param {ReturnType<typeof import("./malha-manequim.js").criarManequimLowPoly>} base
 * @param {object[]} canela seções da canela do corpo
 * @param {{ tecido: THREE.Material, cinto: THREE.Material, friso: THREE.Material }} mat
 */
export function criarCalcaPrincesa(base, canela, mat) {
  const { modelo, disposaveis } = base;
  esconderPeleSobCalca(base);
  const ossos = OSSOS.map((nome) => {
    const osso = new THREE.Bone();
    osso.name = `Calca${nome}`;
    modelo[nome].add(osso);
    return osso;
  });
  const pecas = [
    ["calca", geometriaCalca(canela), mat.tecido],
    ["cinto-v", geometriaCinto(), mat.cinto],
    ["frisos-cinto", geometriaFrisosCinto(), mat.friso],
  ].map(([nome, geo, material]) => {
    const malha = new THREE.SkinnedMesh(geo, material);
    malha.name = nome;
    malha.castShadow = true;
    malha.receiveShadow = true;
    malha.frustumCulled = false;
    modelo.Hips.add(malha);
    disposaveis.push(geo);
    return malha;
  });
  modelo.Hips.updateWorldMatrix(true, true);
  for (const osso of ossos) osso.updateWorldMatrix(true, false);
  const esqueleto = new THREE.Skeleton(ossos);
  for (const malha of pecas) malha.bind(esqueleto);
  disposaveis.push(esqueleto);
  return pecas[0];
}
