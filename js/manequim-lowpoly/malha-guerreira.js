import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { esconderPenteado, tingirCabelo, tingirPele } from "./aparencia.js";
import { COR_CABELO } from "./cabelo.js";
import { CENTRO_CRANIO, FISICA_DREAD, alinharAoTronco, caminhoDread, geoDread, noCranio } from "./cabelo-dreads.js";
import { criarCabeloFisico } from "./cabelo-mechas.js";
import { criarCorpoPrincesa, definirFormaCorpo } from "./corpo-princesa.js";
import { criarSorteio, malhaDeAneis } from "./geometria.js";
import { criarLanca } from "./lanca.js";
import { SECOES_CORPO, criarManequimLowPoly } from "./malha-manequim.js";
import { PERFIL_CABECA } from "./rosto.js";
import { criarTrajeSavana } from "./traje-savana.js";

const { lerp, smoothstep } = THREE.MathUtils;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const VOLTA = Math.PI * 2;

const CORES = {
  pele: 0x6a3c26,
  cabelo: 0x2a1a12,
  corda: 0x8a5a3a,
};

/** Multiplicadores da pele para os detalhes do corpo. */
const PIGMENTOS = {
  areola: [0.62, 0.5, 0.48],
  mamilo: [0.5, 0.38, 0.36],
  umbigo: [0.5, 0.42, 0.4],
  vulva: [0.7, 0.56, 0.54],
  mucosa: [0.85, 0.55, 0.55],
};

const CORES_ROSTO = {
  esclera: "#efe6da",
  irisEscura: "#1a0e08",
  irisMedia: "#3e2414",
  irisClara: "#6a4226",
  contornoIris: "#100806",
  cilios: "#120a06",
  sobrancelha: "#1a0e0a",
  labio: "#5a2a22",
  contornoBoca: "#3a1a14",
};

const ESCALA_DREAD = 0.62;

/** Feixe de dreads finos que balançam juntos. */
function feixeDeDreads(caminhos, sorteio) {
  const geos = caminhos.map((pontos) => geoDread(pontos, sorteio, ESCALA_DREAD * (0.9 + sorteio() * 0.2)));
  const geo = mergeGeometries(geos);
  for (const g of geos) g.dispose();
  const pontos = caminhos[Math.floor(caminhos.length / 2)];
  return {
    pontos,
    geo,
    soltaDesde: Math.max(1, pontos.findIndex((p, i) => i > 4 && p.y < 1.48)),
    nos: 5,
    fisica: FISICA_DREAD,
    folgaColisao: 0.01,
  };
}

const PERFIL = [{ y: 1.64, rx: 0.004, zf: -0.018, zb: -0.026 }, { y: 1.636, rx: 0.024, zf: 0.004, zb: -0.048 }, ...PERFIL_CABECA];

/** Ponto sobre a cabeça humana no azimute e na altura dados, afastado de `folga`. */
export function naCabeca(az, y, folga) {
  let i = 1;
  while (i < PERFIL.length - 1 && PERFIL[i].y > y) i += 1;
  const p = PERFIL[i - 1];
  const q = PERFIL[i];
  const t = THREE.MathUtils.clamp((p.y - y) / (p.y - q.y), 0, 1);
  const rx = lerp(p.rx, q.rx, t);
  const zf = lerp(p.zf, q.zf, t);
  const zb = lerp(p.zb, q.zb, t);
  const cz = Math.max(Math.min(0.02, (zf + zb) / 2 + 0.03), (zf + zb) / 2);
  const s = Math.sin(az);
  const c = Math.cos(az);
  const e = 2 / 2.3;
  const x = Math.sign(s) * Math.abs(s) ** e * rx;
  const z = cz + Math.sign(c) * Math.abs(c) ** e * (c > 0 ? zf - cz : cz - zb);
  const fora = V(x, (y - 1.52) * 0.9, z - cz).normalize();
  return V(x, y, z).addScaledVector(fora, folga);
}

/** Altura da linha do cabelo em volta da cabeça. */
export function linhaDoCabelo(az) {
  const atras = Math.abs(Math.atan2(Math.sin(az), Math.cos(az))) / Math.PI;
  return lerp(1.588, 1.45, smoothstep(atras, 0.25, 0.75));
}

export function couroCabeludo(sorteio) {
  const lados = 40;
  const faixas = 14;
  const aneis = [];
  for (let i = 0; i <= faixas; i += 1) {
    const t = i / faixas;
    const anel = [];
    for (let k = 0; k < lados; k += 1) {
      const az = (k / lados) * VOLTA;
      anel.push(naCabeca(az, lerp(1.64, linhaDoCabelo(az), t), lerp(0.008, 0.002, smoothstep(t, 0.75, 1))));
    }
    aneis.push(anel);
  }
  return malhaDeAneis(aneis, { cor: COR_CABELO, sorteio, variacao: 0.05, fios: { listras: lados / 2 } });
}

/** Trecho de dread que sai da linha do cabelo e passa por cima da cabeça até as costas. */
export function sobreACabeca(frente, tras, folga) {
  const inicio = naCabeca(frente, linhaDoCabelo(frente), 0.002);
  const lateral = Math.abs(frente) / 1.6;
  const de = inicio.clone().sub(CENTRO_CRANIO).normalize();
  const ate = noCranio(tras, -0.1, 0).sub(CENTRO_CRANIO).normalize();
  const pontos = [inicio];
  for (let k = 1; k <= 6; k += 1) {
    const t = k / 6;
    /* Arco por cima do crânio, mais baixo nos lados. */
    const d = de.clone().lerp(ate, t);
    d.y += Math.sin(t * Math.PI) * lerp(1.6, 0.5, lateral);
    d.normalize();
    pontos.push(noCranio(Math.atan2(d.x, d.z), Math.asin(d.y), lerp(0.004, folga, smoothstep(t, 0, 0.35))));
  }
  return pontos;
}

function criarDreads(base, sorteio) {
  const { modelo, articulacoes } = base;
  const cabeca = modelo.Head;
  const mechas = [];

  /* Camada de cima: sai da testa, passa sobre a cabeça e cai nas costas. */
  const cima = 13;
  for (let i = 0; i < cima; i += 1) {
    const caminhos = [];
    for (let k = 0; k < 2; k += 1) {
      const u = (i * 2 + k) / (cima * 2 - 1);
      const frente = lerp(-1.25, 1.25, u);
      const s = frente < 0 ? -1 : 1;
      const tras = s * lerp(Math.PI, 1.9, Math.abs(u - 0.5) * 2);
      const meio = 1 - Math.abs(u - 0.5) * 2;
      const x = Math.sin(tras) * 0.135;
      const fim = lerp(1.14, 1.04, meio) + (sorteio() - 0.5) * 0.06;
      const folga = 0.016 + k * 0.005;
      caminhos.push(caminhoDread(sobreACabeca(frente, tras, folga), [
        [x * 1.0, 1.4, -0.128 - k * 0.008],
        [x * 1.1, 1.24, -0.134 - k * 0.008],
        [x * 1.02, fim, -0.12],
      ], sorteio));
    }
    mechas.push(feixeDeDreads(caminhos, sorteio));
  }

  /* Camada de baixo, da nuca e das laterais. */
  const baixo = 12;
  for (let i = 0; i < baixo; i += 1) {
    const caminhos = [];
    for (let k = 0; k < 2; k += 1) {
      const u = (i * 2 + k) / (baixo * 2 - 1);
      const az = lerp(1.7, VOLTA - 1.7, u);
      const x = Math.sin(az) * 0.13;
      const meio = 1 - Math.abs(u - 0.5) * 2;
      const fim = lerp(1.16, 1.06, meio) + (sorteio() - 0.5) * 0.06;
      caminhos.push(caminhoDread([
        naCabeca(az, 1.6, 0.008),
        naCabeca(az, 1.54, 0.01),
        naCabeca(az, 1.48, 0.014),
      ], [
        [x * 1.05, 1.38, -0.11 - k * 0.006],
        [x * 1.12, 1.24, -0.114 - k * 0.006],
        [x * 1.05, fim, -0.104],
      ], sorteio));
    }
    mechas.push(feixeDeDreads(caminhos, sorteio));
  }

  /* Dreads que caem à frente dos ombros. */
  for (const s of [1, -1]) {
    for (let g = 0; g < 2; g += 1) {
      const caminhos = [];
      for (let k = 0; k < 3; k += 1) {
        const i = g * 3 + k;
        const az = 1.05 + i * 0.08;
        const x = 0.108 + i * 0.007;
        const z = 0.055 - i * 0.01;
        const fim = 1.18 + i * 0.01 + sorteio() * 0.04;
        const f = 0.012 + (i % 2) * 0.005;
        caminhos.push(caminhoDread([
          naCabeca(s * (az - 0.25), 1.615, f),
          naCabeca(s * (az - 0.1), 1.57, f + 0.004),
          naCabeca(s * az, 1.5, f + 0.012),
        ], [
          [s * (x - 0.004), 1.41, z - 0.01],
          [s * (x + 0.008), 1.31, z + 0.012],
          [s * (x + 0.01), fim, z + 0.025],
        ], sorteio));
      }
      mechas.push(feixeDeDreads(caminhos, sorteio));
    }
    /* Dreads dos lados, cobrindo a lateral da cabeça e caindo atrás do ombro. */
    for (let g = 0; g < 2; g += 1) {
      const atras = [0, 1, 2].map((k) => {
        const i = g * 3 + k;
        const az = 1.5 + i * 0.1;
        return caminhoDread([
          naCabeca(s * (az - 0.4), 1.62, 0.014),
          naCabeca(s * (az - 0.1), 1.57, 0.02),
          naCabeca(s * az, 1.5, 0.024),
        ], [
          [s * (0.108 + i * 0.005), 1.4, -0.06 - i * 0.01],
          [s * (0.125 + i * 0.004), 1.27, -0.08 - i * 0.008],
          [s * (0.12 + i * 0.004), 1.13 + i * 0.008, -0.085 - i * 0.006],
        ], sorteio);
      });
      mechas.push(feixeDeDreads(atras, sorteio));
    }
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
  for (const l of ["Left", "Right"]) {
    colisores.push({ a: articulacoes[`${l}Arm`], b: articulacoes[`${l}ForeArm`], raio: 0.05 });
  }

  /* Dreads presos no alto da cabeça, cobrindo o couro. */
  const fixas = [couroCabeludo(sorteio)];
  for (let n = -6; n <= 6; n += 1) {
    const frente = n * 0.2 + 0.001;
    const s = frente < 0 ? -1 : 1;
    const tras = s * lerp(Math.PI, 1.95, Math.abs(n) / 6);
    const pontos = new THREE.CatmullRomCurve3(sobreACabeca(frente, tras, 0.01)).getPoints(18);
    fixas.push(geoDread(pontos, sorteio, ESCALA_DREAD * 1.15));
  }
  const cabelo = criarCabeloFisico({ cabeca, material: base.materialCabelo, sorteio, colisores, partesFixas: fixas, mechas });
  base.disposaveis.push(...cabelo.disposaveis);
  for (const m of cabelo.malhas) m.name = "dreads-guerreira";
  return alinharAoTronco(base, cabelo);
}
/** Guerreira da savana: dreads compridos, traje de couro e tecido e uma lança. */
export function criarGuerreira() {
  const base = criarManequimLowPoly({
    detalhesPele: false,
    coresRosto: CORES_ROSTO,
    tracoRosto: { espessuraSobrancelha: 1.15, asaCilio: 0.6 },
    expressao: "seria",
  });
  const { modelo, disposaveis, materialPele } = base;
  const sorteio = criarSorteio(67);
  tingirPele(base, CORES.pele);
  esconderPenteado(base);
  tingirCabelo(base, CORES.cabelo, { raiz: 0.2, tinta: 0.3, brilho: 0.12, corBrilho: [0.36, 0.26, 0.2] });
  const brilho = base.materialCabelo.userData.uniformes;
  brilho.uNitidez.value = 0;
  brilho.uExpoente.value = 40;

  for (const seio of base.seios.malhas) seio.visible = false;
  for (const nome of ["Hips", "Spine", "Spine1", "Spine2"]) {
    for (const o of modelo[nome].children) if (o.isMesh && o.material === materialPele) o.visible = false;
  }
  const { TORAX, CANELA } = SECOES_CORPO;
  const corpo = criarCorpoPrincesa(base, TORAX, CANELA, { liso: true, pigmentosLiso: PIGMENTOS });
  const corda = new THREE.MeshStandardMaterial({ color: CORES.corda, roughness: 0.9, vertexColors: true, side: THREE.DoubleSide });
  disposaveis.push(corda);
  const traje = criarTrajeSavana(base, corpo, { corda });
  const cabelo = criarDreads(base, sorteio);

  const lanca = criarLanca();
  disposaveis.push(...lanca.disposaveis);
  base.grupo.add(lanca.grupo);

  const pecas = Object.fromEntries(Object.entries(traje).map(([id, malhas]) => [id, (vestida) => {
    for (const m of malhas) m.visible = vestida;
    if (id === "top-savana") definirFormaCorpo(corpo, "semTop", !vestida);
    if (id === "cinto-savana") definirFormaCorpo(corpo, "semCalca", !vestida);
  }]));
  pecas["lanca-savana"] = (vestida) => {
    lanca.grupo.visible = vestida;
  };

  base.grupo.updateMatrixWorld(true);
  cabelo.ligar();
  base.grupo.name = "guerreira-savana";
  return {
    ...base,
    cabelo,
    pecas,
    lanca: { ...lanca, tronco: modelo.Spine2 },
    seios: { lados: [], malhas: [] },
    gluteos: { lados: [] },
  };
}
