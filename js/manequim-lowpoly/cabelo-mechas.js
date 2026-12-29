import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { criarCadeiaFisica } from "./cadeia-fisica.js";
import {
  COR_CABELO,
  criarCalota,
  criarFranja,
  criarMecha,
  foraDoCorpo,
  larguraPontuda,
  pontoNoCranio,
} from "./cabelo.js";
import { malhaDeAneis, suavizarGeometria } from "./geometria.js";

const ANGULO_DOBRA_CABELO = THREE.MathUtils.degToRad(55);

/** Nós de física por mecha (mais a ponta); a parte antes de soltar fica presa à cabeça. */
const NOS_POR_MECHA = 5;
/** Abaixo desta altura a mecha longa sai do crânio e passa a balançar. */
const ALTURA_SOLTA = 1.47;
const PASSO_FISICA = 1 / 60;

const FISICA = {
  gravidade: new THREE.Vector3(0, -4.5, 0),
  amortecimento: 0.9,
  rigidezRaiz: 0.32,
  rigidezPonta: 0.05,
  rigidezHorizontal: 0.55,
  iteracoes: 3,
  colidirDesde: 2,
};

/** Cortina das costas: quantidade de mechas e o arco atrás da cabeça que elas cobrem. */
const COSTAS = { quantidade: 8, azimute: 1.95, fimMin: 0.97, fimMax: 1.03 };

/** Mechas dos lados: [azimute, pontos de controle (x positivo = lado esquerdo), meia largura]. */
const LATERAIS = [
  {
    az: 1.18,
    controles: [
      [0.104, 1.4, 0.018],
      [0.126, 1.3, 0.044],
      [0.13, 1.2, 0.062],
      [0.126, 1.1, 0.054],
    ],
    meia: 0.022,
  },
  {
    az: 1.68,
    controles: [
      [0.102, 1.38, -0.056],
      [0.112, 1.24, -0.074],
      [0.108, 1.1, -0.074],
    ],
    meia: 0.026,
  },
];

/**
 * Mecha que balança.
 * @typedef {{
 *   pontos: THREE.Vector3[],
 *   geo: THREE.BufferGeometry,
 *   soltaDesde: number,
 *   nos?: number,
 *   fisica?: object,
 *   folgaColisao?: number,
 *   raizSuave?: boolean,
 * }} DefinicaoMecha
 *   pontos: caminho em coordenadas da cabeça; geo: malha facetada com um anel por ponto (atributo `fio`)
 *   soltaDesde: índice do ponto onde a mecha deixa de seguir a cabeça
 *   raizSuave: espalha a dobra da primeira junta ao longo do trecho inicial
 *   fisica: troca parâmetros de criarCadeiaFisica; folgaColisao: soma ao raio dos colisores (mechas grossas)
 */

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

/** Caminho da mecha longa: desce colada ao crânio e depois segue os pontos de controle pelo corpo. */
function caminhoMecha(az, controles, sorteio) {
  const cabeca = [1.635, 1.56, 1.48].map((y, i) => pontoNoCranio(az, y, 0.008 + i * 0.006));
  const curva = new THREE.CatmullRomCurve3([...cabeca, ...controles.map(([x, y, z]) => new THREE.Vector3(x, y, z))]);
  return ondular(curva.getPoints(18), sorteio() * Math.PI * 2, 0.012);
}

/**
 * Cabelo longo e liso: cortina nas costas e duas mechas de cada lado (uma à frente do ombro).
 * @returns {DefinicaoMecha[]}
 */
export function mechasLongas(sorteio) {
  const lista = [];
  const adicionar = (az, controles, meia) => {
    const pontos = caminhoMecha(az, controles, sorteio);
    lista.push({
      pontos,
      geo: criarMecha(pontos, larguraPontuda(meia, 0.3, 0.85), 0.012, sorteio, COR_CABELO, foraDoCorpo),
      soltaDesde: Math.max(1, pontos.findIndex((p) => p.y < ALTURA_SOLTA)),
    });
  };
  for (let i = 0; i < COSTAS.quantidade; i += 1) {
    const az = THREE.MathUtils.lerp(COSTAS.azimute, Math.PI * 2 - COSTAS.azimute, i / (COSTAS.quantidade - 1));
    const x = Math.sin(az) * 0.1;
    const fim = THREE.MathUtils.lerp(COSTAS.fimMin, COSTAS.fimMax, sorteio());
    adicionar(
      az,
      [
        [x * 1.05, 1.38, -0.106],
        [x * 1.15, 1.22, -0.1],
        [x * 1.2, fim, -0.094],
      ],
      0.028,
    );
  }
  for (const lado of [1, -1]) {
    for (const { az, controles, meia } of LATERAIS) {
      adicionar(az * lado, controles.map(([x, y, z]) => [x * lado, y, z]), meia);
    }
  }
  return lista;
}

/**
 * Raio ao longo de um caminho dado por trechos `[t, raio]` (t de 0 a 1, crescente), com
 * transição suave entre eles.
 * @param {[number, number][]} tabela
 * @returns {(t: number) => number}
 */
export function raioPorTrechos(tabela) {
  return (t) => {
    const i = tabela.findIndex(([u]) => u >= t);
    if (i <= 0) return tabela[0][1];
    const [u0, r0] = tabela[i - 1];
    const [u1, r1] = tabela[i];
    return THREE.MathUtils.lerp(r0, r1, THREE.MathUtils.smoothstep(t, u0, u1));
  };
}

/**
 * Tubo de cabelo ao longo de um caminho (rabo, maria-chiquinha), com listras de fio.
 * @param {THREE.Vector3[]} pontos
 * @param {(t: number) => number} raio raio ao longo do caminho (t de 0 a 1)
 * @param {{ sorteio: () => number, lados?: number, achatar?: number, listras?: number }} opcoes
 *   achatar: raio na direção do corpo em relação ao raio lateral
 */
export function tuboDeCabelo(pontos, raio, { sorteio, lados = 12, achatar = 0.8, listras = 8 }) {
  const ultimo = pontos.length - 1;
  const referencia = new THREE.Vector3();
  const aneis = pontos.map((p, i) => {
    const tangente = pontos[Math.min(ultimo, i + 1)].clone().sub(pontos[Math.max(0, i - 1)]).normalize();
    referencia.set(p.x, 0, p.z + 0.01).normalize();
    if (Math.abs(referencia.dot(tangente)) > 0.95) referencia.set(0, 1, 0);
    const fora = referencia.clone().addScaledVector(tangente, -referencia.dot(tangente)).normalize();
    const lado = new THREE.Vector3().crossVectors(tangente, fora).normalize();
    const r = raio(i / ultimo);
    const anel = [];
    for (let k = 0; k < lados; k += 1) {
      const ang = ((k + 0.5) / lados) * Math.PI * 2;
      anel.push(
        p
          .clone()
          .addScaledVector(lado, Math.cos(ang) * r)
          .addScaledVector(fora, Math.sin(ang) * r * achatar),
      );
    }
    return anel;
  });
  return malhaDeAneis(aneis, { cor: COR_CABELO, sorteio, variacao: 0.06, fios: { listras } });
}

/** Ponto a uma distância `s` ao longo da polilinha (comprimentos acumulados em `arcos`). */
function pontoNoArco(pontos, arcos, s) {
  const i = arcos.findIndex((a) => a >= s);
  if (i <= 0) return pontos[Math.max(0, i)].clone();
  const t = (s - arcos[i - 1]) / Math.max(1e-9, arcos[i] - arcos[i - 1]);
  return pontos[i - 1].clone().lerp(pontos[i], t);
}

/**
 * Pesos de pele da mecha: até soltar tudo segue a raiz (presa à cabeça); daí para baixo
 * cada trecho segue o seu nó, com transição suave perto das juntas.
 */
function pesarMecha(geo, arcos, inicioSolto, passo, primeiroOsso, nos, raizSuave = false) {
  const fio = geo.attributes.fio;
  const ultimoAnel = arcos.length - 1;
  const indices = new Uint16Array(fio.count * 4);
  const pesos = new Float32Array(fio.count * 4);
  for (let v = 0; v < fio.count; v += 1) {
    const s = arcos[Math.round(fio.getY(v) * ultimoAnel)];
    const base = v * 4;
    if (s <= inicioSolto) {
      pesos[base] = 1;
      continue;
    }
    const u = (s - inicioSolto) / passo;
    const no = Math.min(nos - 1, Math.floor(u));
    const f = u - no;
    const proprio = primeiroOsso + no;
    const anterior = no === 0 ? 0 : proprio - 1;
    const pesoAnterior = raizSuave && no === 0
      ? 1 - THREE.MathUtils.smoothstep(f, 0, 0.75)
      : 0.5 * THREE.MathUtils.clamp((0.3 - f) / 0.3, 0, 1);
    const pesoSeguinte = no < nos - 1 ? 0.5 * THREE.MathUtils.clamp((f - 0.7) / 0.3, 0, 1) : 0;
    indices.set([proprio, anterior, Math.min(proprio + 1, primeiroOsso + nos - 1), 0], base);
    pesos.set([1 - pesoAnterior - pesoSeguinte, pesoAnterior, pesoSeguinte, 0], base);
  }
  geo.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(indices, 4));
  geo.setAttribute("skinWeight", new THREE.Float32BufferAttribute(pesos, 4));
}

/**
 * Cabelo com física: partes fixas presas à cabeça e mechas que balançam, cada uma numa cadeia
 * de nós com molas (`criarCadeiaFisica`), todas numa só malha com pele.
 * @param {{
 *   cabeca: THREE.Object3D,
 *   material: THREE.Material,
 *   sorteio: () => number,
 *   colisores: { a: THREE.Object3D, b: THREE.Object3D, raio: number }[],
 *   partesFixas?: THREE.BufferGeometry[],
 *   mechas?: DefinicaoMecha[],
 * }} opcoes
 *   cabeca: nó em coordenadas do modelo que carrega o cabelo (o interno da articulação Head)
 *   colisores: cápsulas do corpo que as mechas não atravessam
 *   partesFixas: malhas facetadas com fios (padrão: calota e franja); mechas: padrão cabelo longo
 */
export function criarCabeloFisico({ cabeca, material, sorteio, colisores, partesFixas = null, mechas = null }) {
  const disposaveis = [];

  const fixas = partesFixas ?? [criarCalota(sorteio, 1.05), ...criarFranja(sorteio)];
  const geoFixa = mergeGeometries(fixas);
  for (const parte of fixas) parte.dispose();
  const fixa = new THREE.Mesh(suavizarGeometria(geoFixa, ANGULO_DOBRA_CABELO), material);
  geoFixa.dispose();
  fixa.castShadow = true;
  fixa.receiveShadow = true;
  cabeca.add(fixa);
  disposaveis.push(fixa.geometry);

  const raiz = new THREE.Bone();
  raiz.name = "RaizCabelo";
  cabeca.add(raiz);
  const ossos = [raiz];
  const cadeias = [];
  const geos = [];
  const medidos = colisores.map((c) => ({ ...c, mundoA: new THREE.Vector3(), mundoB: new THREE.Vector3() }));

  for (const { pontos, geo: facetada, soltaDesde, nos = NOS_POR_MECHA, fisica = {}, folgaColisao = 0, raizSuave = false } of mechas ?? mechasLongas(sorteio)) {
    const arcos = [0];
    for (let i = 1; i < pontos.length; i += 1) arcos.push(arcos[i - 1] + pontos[i].distanceTo(pontos[i - 1]));
    const inicioSolto = arcos[soltaDesde];
    const passo = (arcos[arcos.length - 1] - inicioSolto) / nos;

    const primeiroOsso = ossos.length;
    const cadeia = [];
    let pai = raiz;
    let anterior = new THREE.Vector3();
    for (let k = 0; k < nos; k += 1) {
      const p = pontoNoArco(pontos, arcos, inicioSolto + k * passo);
      const osso = new THREE.Bone();
      osso.position.copy(p).sub(anterior);
      pai.add(osso);
      ossos.push(osso);
      cadeia.push(osso);
      pai = osso;
      anterior = p;
    }
    const colisoresMecha = folgaColisao ? medidos.map((c) => ({ ...c, raio: c.raio + folgaColisao })) : medidos;
    cadeias.push(
      criarCadeiaFisica(cadeia, { ...FISICA, ...fisica, comprimentoPonta: passo, colisores: colisoresMecha }),
    );

    const geo = suavizarGeometria(facetada, ANGULO_DOBRA_CABELO);
    facetada.dispose();
    pesarMecha(geo, arcos, inicioSolto, passo, primeiroOsso, nos, raizSuave);
    geos.push(geo);
  }

  const geoMechas = mergeGeometries(geos);
  for (const geo of geos) geo.dispose();
  const malhaMechas = new THREE.SkinnedMesh(geoMechas, material);
  malhaMechas.castShadow = true;
  malhaMechas.receiveShadow = true;
  malhaMechas.frustumCulled = false;
  cabeca.add(malhaMechas);
  disposaveis.push(geoMechas);

  let ligado = false;
  /** A pele só liga com as matrizes de mundo prontas (o corpo já montado). */
  function ligar() {
    if (ligado) return;
    cabeca.updateWorldMatrix(true, true);
    malhaMechas.bind(new THREE.Skeleton(ossos));
    ligado = true;
  }

  function medirColisores() {
    for (const c of medidos) {
      c.a.getWorldPosition(c.mundoA);
      c.b.getWorldPosition(c.mundoB);
    }
  }

  const empurraoPorParticula = new THREE.Vector3();
  return {
    malhas: [fixa, malhaMechas],
    disposaveis,
    ligar,
    atualizar(dt) {
      ligar();
      medirColisores();
      for (const cadeia of cadeias) cadeia.atualizar(dt);
    },
    /** Tranco do corpo (coice, pouso): as pontas ganham mais velocidade que as raízes. */
    empurrar(deltaV) {
      for (const cadeia of cadeias) {
        const { particulas } = cadeia;
        for (let i = 1; i < particulas.length; i += 1) {
          empurraoPorParticula.copy(deltaV).multiplyScalar(PASSO_FISICA * (i / (particulas.length - 1)));
          particulas[i].add(empurraoPorParticula);
        }
      }
    },
    reiniciar() {
      for (const cadeia of cadeias) cadeia.reiniciar();
    },
  };
}
