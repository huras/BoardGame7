import * as THREE from "three";
import { esconderPenteado, tingirCabelo, tingirPele } from "./aparencia.js";
import { COR_CABELO, criarCalota, criarFranja, criarMecha, foraDoCorpo, larguraPontuda, pontoNoCranio } from "./cabelo.js";
import { criarCabeloFisico } from "./cabelo-mechas.js";
import { criarCorpoPrincesa } from "./corpo-princesa.js";
import { criarSorteio } from "./geometria.js";
import { SECOES_CORPO, criarManequimLowPoly } from "./malha-manequim.js";
import { secaoDaPernaNua } from "./pernas-princesa.js";
import { alisarRegiao, normaisDaMalha, vizinhosDaMalha } from "./refinamento-malha.js";
import { criarVestidoDamaVeu } from "./vestido-dama-veu.js";

const { lerp, smoothstep, clamp } = THREE.MathUtils;
const gauss = (d, r) => Math.exp(-((d / r) ** 2));

const CORES = {
  pele: 0xe2b796,
  vestido: 0xf2efe9,
  friso: 0xd8c4a2,
  sandalia: 0xd2bc9a,
  sola: 0xb39a78,
  cabelo: 0x2a1a14,
};

const CORES_ROSTO = {
  esclera: "#f4ede6",
  irisEscura: "#1e100a",
  irisMedia: "#4a2a18",
  irisClara: "#7a4c2c",
  contornoIris: "#140a06",
  cilios: "#120a08",
  sobrancelha: "#2a1a12",
  labio: "#a05a50",
  contornoBoca: "#6a3028",
};

/** Quanto o tronco e as pernas mudam em cada altura: [y, largura, frente, costas]. */
const PORTE = [
  [0.15, 1.0, 1.0, 1.0],
  [0.4, 1.03, 1.02, 1.03],
  [0.6, 1.04, 1.04, 1.04],
  [0.78, 1.04, 1.04, 1.06],
  [0.88, 1.04, 1.04, 1.08],
  [0.96, 1.03, 1.02, 1.05],
  [1.04, 0.98, 0.98, 0.98],
  [1.09, 0.96, 0.97, 0.97],
  [1.15, 1.0, 1.0, 1.0],
  [1.3, 1.0, 1.0, 1.0],
];

function porteEm(y) {
  if (y <= PORTE[0][0]) return [1, 1, 1];
  for (let i = 1; i < PORTE.length; i += 1) {
    const b = PORTE[i];
    if (y > b[0]) continue;
    const a = PORTE[i - 1];
    const t = smoothstep(y, a[0], b[0]);
    return [1, 2, 3].map((k) => lerp(a[k], b[k], t));
  }
  return [1, 1, 1];
}

/** Busto e quadril mais cheios, com a cintura marcada. */
function moldarCorpoDama(pontos, indices, pesos) {
  const braco = pesos.map((w) => w.reduce((s, [o, v]) => (/Arm|Hand/.test(o) ? s + v : s), 0));
  const normais = normaisDaMalha(pontos, indices);
  const regiao = new Map();
  const meio = new Set();
  pontos.forEach((p, i) => {
    const k = 1 - braco[i];
    if (k <= 0 || p.y < 0.15 || p.y > 1.34) return;
    const [lx, lf, lc] = porteEm(p.y).map((v) => 1 + (v - 1) * k);
    const lado = p.x < 0 ? -1 : 1;
    const ax = Math.abs(p.x);
    const perna = 1 - smoothstep(p.y, 0.74, 0.86);
    const s = secaoDaPernaNua(clamp(p.y, 0.16, 0.86));
    const cx = s.cx * perna;
    const cz = s.cz * perna;
    const dx = ax - cx;
    const dz = p.z - cz;
    let nx = cx + dx * (dx < 0 ? lerp(1, lx, 0.3) : lx);
    if (perna > 0) nx = Math.max(nx, Math.min(ax, 0.004));
    p.x = lado * nx;
    p.z = cz + dz * (dz > 0 ? lf : lc);

    /* Busto um pouco mais cheio, empurrado para a frente. */
    const busto = k * gauss(ax - 0.056, 0.05) * gauss(p.y - 1.215, 0.055) * smoothstep(p.z, 0.03, 0.09);
    if (busto > 1e-3) {
      p.z += 0.012 * busto;
      p.x += lado * 0.004 * busto * smoothstep(ax, 0, 0.04);
      p.addScaledVector(normais[i], 0.002 * busto);
      const preso = busto * 0.8;
      pesos[i] = [...pesos[i].map(([o, w]) => [o, w * (1 - preso)]), ["Spine2", preso]];
    }
    const alisar = k * smoothstep(p.y, 0.7, 0.8) * (1 - smoothstep(p.y, 1.28, 1.33));
    if (alisar > 1e-3) {
      regiao.set(i, alisar * 0.6);
      if (Math.abs(p.x) < 1e-6) meio.add(i);
    }
  });
  alisarRegiao(pontos, vizinhosDaMalha(pontos.length, indices), regiao, 4, 0.5, meio);
}

/** Cabelo escuro e comprido, caindo todo pelas costas. */
function criarCabeloDama(base) {
  const { modelo, articulacoes } = base;
  const sorteio = criarSorteio(41);
  tingirCabelo(base, CORES.cabelo, { raiz: 0.35, tinta: 0.1, brilho: 0.08, corBrilho: [0.2, 0.15, 0.12] });
  const mechas = [];
  const total = 20;
  for (let i = 0; i < total; i += 1) {
    const t = i / (total - 1);
    const az = lerp(1.4, Math.PI * 2 - 1.4, t);
    const x = lerp(0.1, -0.1, t);
    const camada = i % 2 ? 0.008 : 0;
    const fim = 1.04 + 0.06 * Math.abs(t - 0.5) * 2 + sorteio() * 0.02;
    const curva = new THREE.CatmullRomCurve3([
      ...[1.635, 1.56, 1.48].map((y, k) => pontoNoCranio(az, y, 0.004 + k * 0.003)),
      new THREE.Vector3(x * 0.95, 1.38, -0.085 - camada + 0.02 * (x / 0.1) ** 2),
      new THREE.Vector3(x * 1.05, 1.22, -0.095 - camada + 0.015 * (x / 0.1) ** 2),
      new THREE.Vector3(x, fim, -0.09 - camada),
    ]);
    const fase = sorteio() * Math.PI * 2;
    const pontos = curva.getPoints(18).map((p, k, lista) => {
      const t = k / (lista.length - 1);
      const fora = foraDoCorpo(p).normalize();
      return p.addScaledVector(new THREE.Vector3(-fora.z, 0, fora.x), Math.sin(t * Math.PI * 3 + fase) * 0.008 * t);
    });
    mechas.push({
      pontos,
      geo: criarMecha(pontos, larguraPontuda(0.036, 0.4, 0.9), 0.012, sorteio, COR_CABELO, foraDoCorpo),
      soltaDesde: Math.max(1, pontos.findIndex((p) => p.y < 1.47)),
      folgaColisao: 0.01,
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
    colisores.push({ a: marcador(modelo.Spine2, x, 1.3, 0), b: marcador(modelo.Spine, x, 1.02, 0), raio: 0.075 });
  }
  for (const l of ["Left", "Right"]) colisores.push({ a: articulacoes[`${l}Arm`], b: articulacoes[`${l}ForeArm`], raio: 0.06 });
  const cabelo = criarCabeloFisico({
    cabeca: modelo.Head,
    material: base.materialCabelo,
    sorteio,
    colisores,
    partesFixas: [criarCalota(sorteio, 1.04), ...criarFranja(sorteio, { laterais: false, encurtar: 0.025 })],
    mechas,
  });
  base.disposaveis.push(...cabelo.disposaveis);
  for (const malha of cabelo.malhas) malha.name = "cabelo-dama";
  return cabelo;
}

function criarMateriais() {
  const tecido = (cor, extra = {}) =>
    new THREE.MeshPhysicalMaterial({ color: cor, roughness: 0.72, metalness: 0, vertexColors: true, side: THREE.DoubleSide, ...extra });
  return {
    vestido: tecido(CORES.vestido, { sheen: 0.6, sheenRoughness: 0.45, sheenColor: new THREE.Color(0xfff4e0) }),
    friso: tecido(CORES.friso, { roughness: 0.5, metalness: 0.15 }),
    sandalia: tecido(CORES.sandalia, { roughness: 0.55, metalness: 0.05 }),
    sola: tecido(CORES.sola, { roughness: 0.7 }),
  };
}

/**
 * Dama de Véu: vestido branco longo e justo com frisos dourados, hijab com véu no rosto e sandálias.
 * @returns {ReturnType<typeof criarManequimLowPoly> & {
 *   saia: ReturnType<typeof criarVestidoDamaVeu>["saia"],
 *   cabelo: ReturnType<typeof criarCabeloFisico>,
 *   pecas: Record<string, (vestida: boolean) => void>,
 * }}
 */
export function criarDamaVeu() {
  const base = criarManequimLowPoly({
    detalhesPele: false,
    coresRosto: CORES_ROSTO,
    tracoRosto: { espessuraSobrancelha: 1.25, asaCilio: 0.8 },
    expressao: "serena",
  });
  const { modelo, disposaveis, materialPele } = base;
  const mat = criarMateriais();
  disposaveis.push(...Object.values(mat));
  tingirPele(base, CORES.pele);
  esconderPenteado(base);

  for (const seio of base.seios.malhas) seio.visible = false;
  for (const nome of ["Hips", "Spine", "Spine1", "Spine2"]) {
    for (const o of modelo[nome].children) if (o.isMesh && o.material === materialPele) o.visible = false;
  }
  const [, nariz, ...orelhas] = modelo.Head.children.filter((o) => o.isMesh && o.material === materialPele);
  const boca = base.rosto.grupo.children[1];

  const { TORAX, CANELA } = SECOES_CORPO;
  const corpo = criarCorpoPrincesa(base, TORAX, CANELA, { liso: true, porte: { moldar: moldarCorpoDama } });
  const { saia, cobertura } = criarVestidoDamaVeu(base, corpo, mat);
  const cabelo = criarCabeloDama(base);

  /* Cada camada da cabeça sai sozinha e mostra o que estava por baixo. */
  const vestido = { hijab: true, touca: true, veu: true };
  const mostrar = () => {
    const coberta = vestido.hijab || vestido.touca;
    cobertura.hijab.visible = vestido.hijab;
    cobertura.forro.visible = vestido.hijab && !vestido.touca;
    cobertura.touca.visible = vestido.touca;
    cobertura.veu.visible = vestido.veu && vestido.hijab;
    cobertura.veuSolto.visible = vestido.veu && !vestido.hijab;
    cobertura.faixa.visible = vestido.veu && !vestido.hijab && vestido.touca;
    cobertura.faixaCabelo.visible = vestido.veu && !coberta;
    for (const m of cabelo.malhas) m.visible = !coberta;
    for (const o of orelhas) o.visible = !coberta;
    nariz.visible = !vestido.veu;
    boca.visible = !vestido.veu;
  };
  const camada = (nome) => (vestida) => {
    vestido[nome] = vestida;
    mostrar();
  };
  mostrar();
  const pecas = {
    "hijab-branco": camada("hijab"),
    "touca-hijab": camada("touca"),
    "veu-rosto": camada("veu"),
  };

  base.grupo.updateMatrixWorld(true);
  cabelo.ligar();
  base.grupo.name = "dama-veu";
  return {
    ...base,
    saia,
    cabelo,
    pecas,
    seios: { lados: [], malhas: [] },
    gluteos: { lados: [] },
  };
}
