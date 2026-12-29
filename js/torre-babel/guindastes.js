import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { ALTURA_NIVEL, guindastesDoTerraco } from "./geometria-babel.js";

export const FASE = {
  DESCER_VAZIO: 0,
  AMARRAR: 1,
  ICAR: 2,
  GIRAR_IDA: 3,
  DESCER_CARGA: 4,
  SOLTAR: 5,
  SUBIR_VAZIO: 6,
  GIRAR_VOLTA: 7,
};
const DURACOES = [5, 2.5, 7, 4.5, 4, 2.5, 3, 4];
const INICIOS = DURACOES.map((_, i) => DURACOES.slice(0, i).reduce((a, b) => a + b, 0));
export const CICLO_GUINDASTE = DURACOES.reduce((a, b) => a + b, 0);

export const NIVEIS_VIVOS_ABAIXO = 8;
export const NIVEIS_VIVOS_ACIMA = 14;
const MAX_GUINDASTES = 32;

const CORDA_RECOLHIDA = 2.2;
export const ALTURA_CARGA = 1.2;
const LARGURA_CARGA = 1.5;
const FOLGA_GANCHO = 0.35;
export const RAIO_RODA = 3.15;
export const LARGURA_RODA = 1.6;
export const RODA = { x: 2.4, y: 3.45, z: -0.6, piso: 3.45 - 3.02 };

const MADEIRA_POR = 11;
/** Só o contrapeso; a carga e as pilhas são fardos de tijolos. */
const PEDRA_POR = 1;
const FARDO_POR = 6;
const CORDA_POR = 3;

function suave(x) {
  return x * x * (3 - 2 * x);
}

function derivadaSuave(x) {
  return 6 * x * (1 - x);
}

export function inicioFase(fase) {
  return INICIOS[fase];
}

export function duracaoFase(fase) {
  return DURACOES[fase];
}

/** Tempo dentro do ciclo do guindaste, já com a defasagem própria dele. */
export function tempoNoCiclo(info, t) {
  const tc = (t + info.semente * CICLO_GUINDASTE) % CICLO_GUINDASTE;
  return tc < 0 ? tc + CICLO_GUINDASTE : tc;
}

export function alturaPisoColeta(info) {
  return info.temPisoColeta ? -ALTURA_NIVEL : -ALTURA_NIVEL + 2.2;
}

function alturaPonta(info) {
  return info.altura + info.comprimento * Math.sin(info.inclinacao);
}

/**
 * Estado analítico do guindaste no instante t: giro da lança, corda,
 * carga presa, rotação da roda de tração e balanço do pêndulo.
 */
export function estadoGuindaste(info, t, saida) {
  const tc = tempoNoCiclo(info, t);
  let fase = DURACOES.length - 1;
  for (let i = 0; i < DURACOES.length; i++) {
    if (tc < INICIOS[i] + DURACOES[i]) {
      fase = i;
      break;
    }
  }
  const dur = DURACOES[fase];
  const x = Math.min(1, Math.max(0, (tc - INICIOS[fase]) / dur));
  const ponta = alturaPonta(info);
  const cordaColeta = ponta - (alturaPisoColeta(info) + ALTURA_CARGA + FOLGA_GANCHO);
  const cordaEntrega = ponta - (ALTURA_CARGA + FOLGA_GANCHO);
  const sobe = CORDA_RECOLHIDA;

  let corda = sobe;
  let de = sobe;
  let para = sobe;
  let giro = 0;
  if (fase === FASE.DESCER_VAZIO) { de = sobe; para = cordaColeta; }
  else if (fase === FASE.AMARRAR) { de = para = cordaColeta; }
  else if (fase === FASE.ICAR) { de = cordaColeta; para = sobe; }
  else if (fase === FASE.GIRAR_IDA) { giro = Math.PI * suave(x); }
  else if (fase === FASE.DESCER_CARGA) { de = sobe; para = cordaEntrega; giro = Math.PI; }
  else if (fase === FASE.SOLTAR) { de = para = cordaEntrega; giro = Math.PI; }
  else if (fase === FASE.SUBIR_VAZIO) { de = cordaEntrega; para = sobe; giro = Math.PI; }
  else { giro = Math.PI * (1 - suave(x)); }
  corda = de + (para - de) * suave(x);

  let tempoBalanco = -1;
  if (fase === FASE.GIRAR_IDA) tempoBalanco = x * dur;
  else if (fase === FASE.DESCER_CARGA) tempoBalanco = DURACOES[FASE.GIRAR_IDA] + x * dur;
  else if (fase === FASE.GIRAR_VOLTA) tempoBalanco = x * dur;

  saida.fase = fase;
  saida.progresso = x;
  saida.giro = giro;
  saida.corda = corda;
  saida.velocidadeCorda = ((para - de) / dur) * derivadaSuave(x);
  saida.anguloRoda = (corda - sobe) / RAIO_RODA;
  saida.balanco = tempoBalanco < 0 ? 0 : 0.16 * Math.sin(tempoBalanco * 2.4) * Math.exp(-tempoBalanco * 0.5);
  saida.carregando = fase >= FASE.ICAR && fase <= FASE.DESCER_CARGA;
  saida.cargaNaColeta = fase === FASE.GIRAR_VOLTA || fase <= FASE.AMARRAR;
  saida.cargaNaEntrega = fase === FASE.SOLTAR || fase === FASE.SUBIR_VAZIO;
  return saida;
}

/** Ponta do gancho no referencial do guindaste, com o giro da lança e o balanço do pêndulo. */
export function pontaDoGancho(info, estado, saida) {
  const sinG = Math.sin(estado.giro);
  const cosG = Math.cos(estado.giro);
  const pontaH = info.comprimento * Math.cos(info.inclinacao);
  const desvio = estado.corda * Math.sin(estado.balanco);
  saida.x = info.lado * sinG * pontaH + cosG * desvio;
  saida.y = alturaPonta(info) - estado.corda;
  saida.z = cosG * pontaH - info.lado * sinG * desvio;
  return saida;
}

const ganchoCarga = { x: 0, y: 0, z: 0 };

/**
 * Centro e guinada da carga no referencial do guindaste (presa ao gancho,
 * esperando na coleta ou deixada na entrega); devolve se ela existe agora.
 */
export function cargaGuindaste(info, estado, saida) {
  saida.guinada = 0;
  if (estado.carregando) {
    pontaDoGancho(info, estado, ganchoCarga);
    saida.x = ganchoCarga.x;
    saida.y = ganchoCarga.y - FOLGA_GANCHO - ALTURA_CARGA / 2;
    saida.z = ganchoCarga.z;
    saida.guinada = Math.atan2(info.lado * Math.sin(estado.giro), Math.cos(estado.giro));
    return true;
  }
  if (estado.cargaNaColeta) {
    saida.x = 0;
    saida.y = alturaPisoColeta(info) + ALTURA_CARGA / 2;
    saida.z = info.alcance;
    return true;
  }
  if (estado.cargaNaEntrega) {
    saida.x = 0;
    saida.y = ALTURA_CARGA / 2;
    saida.z = -info.alcance;
    return true;
  }
  return false;
}

/** Converte um ponto no referencial do guindaste (x tangente, z radial para fora) para o mundo. */
export function localParaMundo(info, lx, ly, lz, saida) {
  const s = Math.sin(info.angulo);
  const c = Math.cos(info.angulo);
  saida.x = info.raioMastro * s + c * lx + s * lz;
  saida.y = info.yBase + ly;
  saida.z = info.raioMastro * c - s * lx + c * lz;
  return saida;
}

const vPos = new THREE.Vector3();
const vEsc = new THREE.Vector3();
const vDir = new THREE.Vector3();
const quat = new THREE.Quaternion();
const euler = new THREE.Euler(0, 0, 0, "YXZ");
const EIXO_Y = new THREE.Vector3(0, 1, 0);

/** Matriz local de uma caixa unitária centrada em (x, y, z), girada (rotX, rotY) e escalada. */
export function matrizCaixa(x, y, z, rotX, rotY, sx, sy, sz, saida) {
  euler.set(rotX, rotY, 0);
  quat.setFromEuler(euler);
  vPos.set(x, y, z);
  vEsc.set(sx, sy, sz);
  return saida.compose(vPos, quat, vEsc);
}

/** Matriz local de uma viga de seção `espessura` ligando os pontos a e b. */
export function matrizEntre(ax, ay, az, bx, by, bz, espessura, saida) {
  vDir.set(bx - ax, by - ay, bz - az);
  const comp = Math.max(1e-4, vDir.length());
  quat.setFromUnitVectors(EIXO_Y, vDir.multiplyScalar(1 / comp));
  vPos.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
  vEsc.set(espessura, comp, espessura);
  return saida.compose(vPos, quat, vEsc);
}

const matrizPeca = new THREE.Matrix4();

/**
 * Peças que não se mexem no ciclo do guindaste (base, cavaletes e eixo da
 * roda, pilhas de fardos de tijolos), em caixas unitárias no referencial do
 * guindaste: chama `emitir(deMadeira, matrizLocal)`; o que não é madeira é
 * fardo. A malha e a colisão saem daqui.
 */
export function pecasFixasGuindaste(info, emitir) {
  const L = info.lado;
  const alcance = info.alcance;
  const rx = -L * RODA.x;
  emitir(true, matrizCaixa(0, 0.2, 0, 0, 0, 5, 0.4, 0.5, matrizPeca));
  emitir(true, matrizCaixa(0, 0.2, 0, 0, Math.PI / 2, 5, 0.4, 0.5, matrizPeca));
  for (const ox of [-0.95, 0.95]) {
    for (const oz of [-1.5, 1.5]) {
      emitir(true, matrizEntre(rx + ox, 0, RODA.z + oz, rx + ox, RODA.y, RODA.z, 0.22, matrizPeca));
    }
  }
  emitir(true, matrizCaixa(rx, RODA.y, RODA.z, 0, 0, 2.6, 0.22, 0.22, matrizPeca));

  const piso = alturaPisoColeta(info);
  if (info.temPisoColeta) {
    emitir(false, matrizCaixa(L * 1.9, piso + 0.35, alcance + 0.3, 0, 0.1, 1.4, 0.7, 1.4, matrizPeca));
    emitir(false, matrizCaixa(L * 1.9, piso + 1.05, alcance + 0.2, 0, -0.15, 1.3, 0.7, 1.3, matrizPeca));
    emitir(false, matrizCaixa(L * 1.9, piso + 0.35, alcance + 1.9, 0, 0.05, 1.4, 0.7, 1.4, matrizPeca));
  }
  emitir(false, matrizCaixa(0.2, 0.35, -alcance - 1.9, 0, 0.2, 1.5, 0.7, 1.4, matrizPeca));
  emitir(false, matrizCaixa(0, 1.05, -alcance - 1.9, 0, -0.1, 1.4, 0.7, 1.3, matrizPeca));
}

/** Matriz do referencial do guindaste (origem no pé do mastro, z radial para fora). */
export function matrizBaseGuindaste(info, saida) {
  saida.makeRotationY(info.angulo);
  saida.setPosition(info.raioMastro * Math.sin(info.angulo), info.yBase, info.raioMastro * Math.cos(info.angulo));
  return saida;
}

function criarGeometriaRoda() {
  const partes = [];
  for (const lado of [-1, 1]) {
    const aro = new THREE.TorusGeometry(RAIO_RODA, 0.11, 4, 20);
    aro.rotateY(Math.PI / 2);
    aro.translate(lado * (LARGURA_RODA / 2), 0, 0);
    partes.push(aro);
    for (let k = 0; k < 4; k++) {
      const raio = new THREE.BoxGeometry(0.1, RAIO_RODA * 2, 0.14);
      raio.rotateX((k * Math.PI) / 4);
      raio.translate(lado * (LARGURA_RODA / 2), 0, 0);
      partes.push(raio);
    }
  }
  const SARRAFOS = 18;
  for (let k = 0; k < SARRAFOS; k++) {
    const ang = (k / SARRAFOS) * Math.PI * 2;
    const sarrafo = new THREE.BoxGeometry(LARGURA_RODA + 0.1, 0.08, 0.7);
    sarrafo.translate(0, RAIO_RODA - 0.09, 0);
    sarrafo.rotateX(ang);
    partes.push(sarrafo);
  }
  const cubo = new THREE.CylinderGeometry(0.4, 0.4, LARGURA_RODA + 0.3, 8);
  cubo.rotateZ(Math.PI / 2);
  partes.push(cubo);
  const geo = mergeGeometries(partes);
  partes.forEach((p) => p.dispose());
  return geo;
}

/**
 * Guindastes de roda de tração (à la Bruegel) montados na borda dos terraços:
 * içam fardos de tijolos do terraço de baixo (ou do chão, nos pátios de
 * carga da base), giram a lança e depositam no próprio terraço.
 */
export function criarGuindastes(grupo, mats, disposaveis) {
  const geoCaixa = new THREE.BoxGeometry(1, 1, 1);
  const geoRoda = criarGeometriaRoda();
  disposaveis.push(geoCaixa, geoRoda);

  function criarMalha(geo, mat, porGuindaste, sombra) {
    const mesh = new THREE.InstancedMesh(geo, mat, porGuindaste * MAX_GUINDASTES);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.castShadow = sombra;
    mesh.receiveShadow = true;
    mesh.count = 0;
    grupo.add(mesh);
    return mesh;
  }

  const madeira = criarMalha(geoCaixa, mats.matMadeira, MADEIRA_POR, true);
  const pedra = criarMalha(geoCaixa, mats.matArenito, PEDRA_POR, true);
  const fardos = criarMalha(mats.geoFardo, mats.matTijolo, FARDO_POR, true);
  const cordas = criarMalha(geoCaixa, mats.matCorda, CORDA_POR, false);
  const rodas = criarMalha(geoRoda, mats.matMadeira, 1, true);

  const mBase = new THREE.Matrix4();
  const mLocal = new THREE.Matrix4();
  const mMundo = new THREE.Matrix4();
  const MATRIZ_OCULTA = new THREE.Matrix4().makeScale(0, 0, 0);
  const estado = {};

  function caixa(x, y, z, rotX, rotY, sx, sy, sz) {
    matrizCaixa(x, y, z, rotX, rotY, sx, sy, sz, mLocal);
  }

  function entre(ax, ay, az, bx, by, bz, espessura) {
    matrizEntre(ax, ay, az, bx, by, bz, espessura, mLocal);
  }

  function escrever(mesh, indice) {
    mMundo.multiplyMatrices(mBase, mLocal);
    mMundo.toArray(mesh.instanceMatrix.array, indice * 16);
  }

  let indiceMadeira = 0;
  let indiceFardo = 0;
  const gancho = { x: 0, y: 0, z: 0 };
  const carga = { x: 0, y: 0, z: 0, guinada: 0 };

  function escreverPecaFixa(deMadeira, matriz) {
    mLocal.copy(matriz);
    if (deMadeira) escrever(madeira, indiceMadeira++);
    else escrever(fardos, indiceFardo++);
  }

  function escreverGuindaste(n, info, t) {
    estadoGuindaste(info, t, estado);
    const L = info.lado;
    const H = info.altura;
    const comp = info.comprimento;
    const incl = info.inclinacao;
    const sinG = Math.sin(estado.giro);
    const cosG = Math.cos(estado.giro);
    const dx = L * sinG;
    const dz = cosG;
    const guinada = Math.atan2(dx, dz);

    matrizBaseGuindaste(info, mBase);

    const pontaH = comp * Math.cos(incl);
    const tx = dx * pontaH;
    const ty = H + comp * Math.sin(incl);
    const tz = dz * pontaH;
    pontaDoGancho(info, estado, gancho);
    const { x: gx, y: gy, z: gz } = gancho;

    const rx = -L * RODA.x;
    let m = n * MADEIRA_POR;
    caixa(0, H / 2, 0, 0, guinada, 0.7, H, 0.7); escrever(madeira, m++);
    caixa(dx * pontaH / 2, H + (comp / 2) * Math.sin(incl), dz * pontaH / 2, -incl, guinada, 0.45, 0.45, comp); escrever(madeira, m++);
    caixa(-dx * 1.4, H - 0.5, -dz * 1.4, 0, guinada, 0.4, 0.4, 2.8); escrever(madeira, m++);
    entre(0, H * 0.62, 0, dx * pontaH * 0.45, H + comp * 0.45 * Math.sin(incl), dz * pontaH * 0.45, 0.25); escrever(madeira, m++);

    caixa(-dx * 2.6, H - 0.7, -dz * 2.6, 0, guinada, 1.3, 1.3, 1.3); escrever(pedra, n * PEDRA_POR);
    let p = n * FARDO_POR;
    if (cargaGuindaste(info, estado, carga)) {
      caixa(carga.x, carga.y, carga.z, 0, carga.guinada, LARGURA_CARGA, ALTURA_CARGA, LARGURA_CARGA);
    } else {
      caixa(0, 0, 0, 0, 0, 0, 0, 0);
    }
    escrever(fardos, p++);

    indiceMadeira = m;
    indiceFardo = p;
    pecasFixasGuindaste(info, escreverPecaFixa);
    for (let i = indiceMadeira; i < (n + 1) * MADEIRA_POR; i++) MATRIZ_OCULTA.toArray(madeira.instanceMatrix.array, i * 16);
    for (let i = indiceFardo; i < (n + 1) * FARDO_POR; i++) MATRIZ_OCULTA.toArray(fardos.instanceMatrix.array, i * 16);

    let c = n * CORDA_POR;
    entre(tx, ty, tz, gx, gy, gz, 0.07); escrever(cordas, c++);
    entre(0, H, 0, rx, RODA.y, RODA.z, 0.06); escrever(cordas, c++);
    caixa(gx, gy - 0.15, gz, 0, guinada, 0.32, 0.3, 0.32); escrever(cordas, c++);

    caixa(rx, RODA.y, RODA.z, estado.anguloRoda, 0, 1, 1, 1); escrever(rodas, n);
  }

  function animar(t, nivelFoco) {
    const inicio = Math.max(0, nivelFoco - NIVEIS_VIVOS_ABAIXO);
    let n = 0;
    for (let idx = inicio; idx <= nivelFoco + NIVEIS_VIVOS_ACIMA && n < MAX_GUINDASTES; idx++) {
      for (const info of guindastesDoTerraco(idx)) {
        if (n >= MAX_GUINDASTES) break;
        escreverGuindaste(n, info, t);
        n++;
      }
    }
    madeira.count = n * MADEIRA_POR;
    pedra.count = n * PEDRA_POR;
    fardos.count = n * FARDO_POR;
    cordas.count = n * CORDA_POR;
    rodas.count = n;
    for (const mesh of [madeira, pedra, fardos, cordas, rodas]) mesh.instanceMatrix.needsUpdate = true;
  }

  return { animar };
}
