import { ALTURA_NIVEL, guindastesDoTerraco, pocosDaBateria } from "../geometria-babel.js";
import { ALTURA_CARGA, cargaGuindaste, estadoGuindaste } from "../guindastes.js";
import { cargasTalha, estadoTalha } from "../talhas.js";
import { layoutCidade, estadoCarroca } from "../cidade/layout-cidade.js";
import { caixasCarroca, MAX_CAIXAS_CARROCA } from "../cidade/carrocas.js";
import { criarCuboide, fisicaPronta, moverColisor, moverColisorGirado, sincronizarFisica } from "./mundo-fisico.js";
import { RAIO_CAPSULA } from "./personagem.js";

/**
 * Caixas sólidas que se movem com as animações: cargas içadas pelas talhas e
 * guindastes e as caçambas das carroças. Quem sobe nelas é levado junto
 * (translação, giro da lança, balanço e curvas da estrada).
 */
const MAX_CAIXAS = 40;
const MEIA_LARGURA_CARGA = 0.75;
const MEIA_ALTURA_CARGA = ALTURA_CARGA / 2;
const ALCANCE = 12;
const NIVEIS_ABAIXO = 2;
const NIVEIS_ACIMA = 3;
/** Acima disso ninguém está no chão da cidade, então as carroças nem entram na conta. */
const ALTURA_MAXIMA_CARROCAS = 2 * ALTURA_NIVEL;
/** Chaves das carroças ficam bem longe das chaves das cargas da torre. */
const BASE_CHAVE_CARROCA = 1e7;
/** Folga vertical entre os pés e o topo da caixa para contar como apoiado. */
const TOLERANCIA_TOPO = 0.15;
/** Salto maior que isso num quadro é a caixa reaparecendo noutro lugar: solta quem estava em cima. */
const SALTO_MAXIMO = 2;
const Y_ESTACIONADO = -1e4;

const colisores = [];
const ocupados = [];
const medidas = [];
const poses = new Map();
const candidatas = [];
let usadas = 0;
const niveis = new Set();
const estadoG = {};
const estadoT = {};
const estadoC = {};
const cargaG = { x: 0, y: 0, z: 0, guinada: 0 };
const pedrasT = [{}, {}];
const caixasC = Array.from({ length: MAX_CAIXAS_CARROCA }, () => ({}));
const quaternion = { x: 0, y: 0, z: 0, w: 1 };
const meiasMedidas = { x: 0, y: 0, z: 0 };
let carrocas = null;

function candidata() {
  if (usadas === candidatas.length) {
    candidatas.push({ chave: 0, x: 0, y: 0, z: 0, guinada: 0, hx: 0, hy: 0, hz: 0, distancia: 0 });
  }
  return candidatas[usadas++];
}

/** Caixa com centro local `peca` num objeto com origem (ox, oy, oz) e guinada `angulo`. */
function registrar(chave, ox, oy, oz, angulo, peca, guinadaPeca, hx, hy, hz) {
  const s = Math.sin(angulo);
  const c = Math.cos(angulo);
  const item = candidata();
  item.chave = chave;
  item.x = ox + c * peca.x + s * peca.z;
  item.y = oy + peca.y;
  item.z = oz - s * peca.x + c * peca.z;
  item.guinada = angulo + guinadaPeca;
  item.hx = hx;
  item.hy = hy;
  item.hz = hz;
}

function juntarDaTorre(t) {
  for (const idx of niveis) {
    const guindastes = guindastesDoTerraco(idx);
    for (let i = 0; i < guindastes.length; i++) {
      const info = guindastes[i];
      estadoGuindaste(info, t, estadoG);
      if (!cargaGuindaste(info, estadoG, cargaG)) continue;
      const s = Math.sin(info.angulo);
      const c = Math.cos(info.angulo);
      registrar(idx * 64 + i, info.raioMastro * s, info.yBase, info.raioMastro * c, info.angulo, cargaG, cargaG.guinada,
        MEIA_LARGURA_CARGA, MEIA_ALTURA_CARGA, MEIA_LARGURA_CARGA);
    }
    for (const info of pocosDaBateria(idx)) {
      estadoTalha(info, t, estadoT);
      const quantas = cargasTalha(info, estadoT, pedrasT);
      const s = Math.sin(info.angulo);
      const c = Math.cos(info.angulo);
      for (let p = 0; p < quantas; p++) {
        const pedra = pedrasT[p];
        registrar(-(idx * 64 + info.indice * 2 + p + 1), info.raio * s, info.yTopo, info.raio * c, info.angulo, pedra, pedra.guinada,
          MEIA_LARGURA_CARGA, MEIA_ALTURA_CARGA, MEIA_LARGURA_CARGA);
      }
    }
  }
}

function juntarCarrocas(t, corpos) {
  if (!corpos.some((corpo) => corpo.y < ALTURA_MAXIMA_CARROCAS)) return;
  carrocas ??= layoutCidade().olarias.flatMap((o) => o.carrocas);
  for (let i = 0; i < carrocas.length; i++) {
    const e = estadoCarroca(carrocas[i], t, estadoC);
    const quantas = caixasCarroca(e, caixasC);
    for (let k = 0; k < quantas; k++) {
      const caixa = caixasC[k];
      registrar(BASE_CHAVE_CARROCA + i * 16 + k, e.x, 0, e.z, e.guinada, caixa, 0, caixa.hx, caixa.hy, caixa.hz);
    }
  }
}

function prepararPool() {
  if (colisores.length) return;
  for (let i = 0; i < MAX_CAIXAS; i++) {
    colisores.push(criarCuboide(0, Y_ESTACIONADO - i * 10, 0, null, MEIA_LARGURA_CARGA, MEIA_ALTURA_CARGA, MEIA_LARGURA_CARGA));
    ocupados.push(false);
    medidas.push({ x: MEIA_LARGURA_CARGA, y: MEIA_ALTURA_CARGA, z: MEIA_LARGURA_CARGA });
  }
}

function ajustarMedidas(i, item) {
  const atual = medidas[i];
  if (atual.x === item.hx && atual.y === item.hy && atual.z === item.hz) return;
  atual.x = meiasMedidas.x = item.hx;
  atual.y = meiasMedidas.y = item.hy;
  atual.z = meiasMedidas.z = item.hz;
  colisores[i].setHalfExtents(meiasMedidas);
}

/**
 * Põe as caixas mais próximas de `corpos` (lista de { x, y, z }) na pose do
 * instante `t` (o mesmo tempo das animações) e estaciona o resto do pool.
 */
export function atualizarCargas(t, corpos) {
  if (!fisicaPronta()) return;
  prepararPool();

  niveis.clear();
  for (const corpo of corpos) {
    const n = Math.floor(corpo.y / ALTURA_NIVEL);
    for (let idx = Math.max(0, n - NIVEIS_ABAIXO); idx <= n + NIVEIS_ACIMA; idx++) niveis.add(idx);
  }
  usadas = 0;
  juntarDaTorre(t);
  juntarCarrocas(t, corpos);

  const limite = ALCANCE * ALCANCE;
  let perto = 0;
  for (let i = 0; i < usadas; i++) {
    const item = candidatas[i];
    let menor = Infinity;
    for (const corpo of corpos) {
      const dx = item.x - corpo.x;
      const dy = item.y - corpo.y;
      const dz = item.z - corpo.z;
      const d = dx * dx + dy * dy + dz * dz;
      if (d < menor) menor = d;
    }
    if (menor > limite) continue;
    item.distancia = menor;
    candidatas[i] = candidatas[perto];
    candidatas[perto++] = item;
  }
  const escolhidas = candidatas.slice(0, perto).sort((a, b) => a.distancia - b.distancia);

  poses.clear();
  const total = Math.min(MAX_CAIXAS, escolhidas.length);
  for (let i = 0; i < total; i++) {
    const item = escolhidas[i];
    ajustarMedidas(i, item);
    quaternion.y = Math.sin(item.guinada / 2);
    quaternion.w = Math.cos(item.guinada / 2);
    moverColisorGirado(colisores[i], item.x, item.y, item.z, quaternion);
    ocupados[i] = true;
    poses.set(item.chave, item);
  }
  for (let i = total; i < MAX_CAIXAS; i++) {
    if (!ocupados[i]) continue;
    moverColisor(colisores[i], 0, Y_ESTACIONADO - i * 10, 0);
    ocupados[i] = false;
  }
  sincronizarFisica();
}

/** Leva o corpo apoiado numa caixa para onde ela foi desde o último quadro. */
export function transportar(corpo) {
  const apoio = corpo.apoioCarga;
  if (!apoio || !apoio.ativo) return;
  const pose = poses.get(apoio.chave);
  if (!pose) {
    apoio.ativo = false;
    return;
  }
  const s = Math.sin(pose.guinada);
  const c = Math.cos(pose.guinada);
  const x = pose.x + c * apoio.x + s * apoio.z;
  const y = pose.y + apoio.y;
  const z = pose.z - s * apoio.x + c * apoio.z;
  if (Math.hypot(x - corpo.x, y - corpo.y, z - corpo.z) > SALTO_MAXIMO) {
    apoio.ativo = false;
    return;
  }
  corpo.yVisual += y - corpo.y;
  corpo.x = x;
  corpo.y = y;
  corpo.z = z;
  corpo.guinada += pose.guinada - apoio.guinada;
  apoio.guinada = pose.guinada;
}

/** Depois de mover: se o corpo ficou de pé em cima de uma caixa, guarda onde, no referencial dela. */
export function apoiar(corpo) {
  if (!corpo.noChao) {
    if (corpo.apoioCarga) corpo.apoioCarga.ativo = false;
    return;
  }
  for (const pose of poses.values()) {
    const dy = corpo.y - (pose.y + pose.hy);
    if (Math.abs(dy) > TOLERANCIA_TOPO) continue;
    const s = Math.sin(pose.guinada);
    const c = Math.cos(pose.guinada);
    const dx = corpo.x - pose.x;
    const dz = corpo.z - pose.z;
    const lx = c * dx - s * dz;
    const lz = s * dx + c * dz;
    if (Math.abs(lx) > pose.hx + RAIO_CAPSULA || Math.abs(lz) > pose.hz + RAIO_CAPSULA) continue;
    const apoio = corpo.apoioCarga ?? (corpo.apoioCarga = { ativo: false, chave: 0, x: 0, y: 0, z: 0, guinada: 0 });
    apoio.ativo = true;
    apoio.chave = pose.chave;
    apoio.x = lx;
    apoio.y = corpo.y - pose.y;
    apoio.z = lz;
    apoio.guinada = pose.guinada;
    return;
  }
  if (corpo.apoioCarga) corpo.apoioCarga.ativo = false;
}
