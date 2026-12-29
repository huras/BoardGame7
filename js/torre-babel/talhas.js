import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { ALTURA_NIVEL, MEIA_FURO_POCO, pocosDaBateria } from "./geometria-babel.js";
import { ALTURA_CARGA, NIVEIS_VIVOS_ABAIXO, NIVEIS_VIVOS_ACIMA, matrizCaixa, matrizEntre } from "./guindastes.js";

/**
 * Talhas dos poços de içamento: pórtico sobre o furo do terraço do topo,
 * moitão fixo de 3 roldanas e moitão móvel de 3 (6 pernas de corda),
 * roldana de desvio, sarilho com catraca e lingueta tocado por duas
 * alavancas de bombear, alavanca de freio, contrapeso e alçapões em cada furo.
 *
 * Referencial local: origem no centro do furo, na superfície do terraço do
 * topo; x tangente (sentido do ângulo crescente), z radial para fora.
 */

export const FASE_TALHA = {
  ABRIR: 0,
  DESCER_VAZIO: 1,
  AMARRAR: 2,
  ICAR: 3,
  FECHAR_TOPO: 4,
  POUSAR: 5,
  SOLTAR: 6,
  ARRASTAR: 7,
};
const DURACOES = [2, 7, 3, 13, 2, 1.5, 2.5, 4.5];
const INICIOS = DURACOES.map((_, i) => DURACOES.slice(0, i).reduce((a, b) => a + b, 0));
export const CICLO_TALHA = DURACOES.reduce((a, b) => a + b, 0);

const MAX_TALHAS = 40;
/** Golpes de alavanca para içar a carga do fundo ao topo. */
const GOLPES = 16;
const FOLGA_GANCHO = 0.35;
const GANCHO_RECOLHIDO = 0.4 + ALTURA_CARGA + FOLGA_GANCHO;
const GANCHO_POUSADO = ALTURA_CARGA + FOLGA_GANCHO;
const LARGURA_CARGA = 1.5;
const VANTAGEM = 6;

export const PORTICO = { x: MEIA_FURO_POCO + 0.5, z: MEIA_FURO_POCO + 0.2, altura: 6.6 };
const COROA_Y = PORTICO.altura - 0.8;
const RAIO_ROLDANA = 0.3;
const ZS_ROLDANAS = [-0.34, 0, 0.34];
export const SARILHO = { x: 4.6, y: 1.05, raioTambor: 0.38, meioTambor: 0.8, zCavalete: 1.15, zAlavanca: 1.4, alavanca: 2.6 };
const RAIO_CATRACA = 0.55;
const Z_CATRACA = 0.95;
const Z_FREIO = -0.6;
export const FREIO = { x: 0.7, comprimento: 1.4 };
const DESVIO = { x: PORTICO.x + 0.1, y: 0.95 };
const CONTRAPESO = { x: PORTICO.x + 0.6, z: -0.9 };
/** Onde a carga arrastada para, ao lado da pilha do terraço do topo. */
export const VAGA_CARGA = 4.0;
const PILHA_TOPO = 5.9;
const PILHA_FUNDO = 3.2;

const MADEIRA_POR = 46;
/** Só o contrapeso; carga, vaga e pilhas são fardos de tijolos. */
const PEDRA_POR = 1;
const FARDO_POR = 8;
const CORDA_POR = 12;
const ROLDANA_POR = 9;

function suave(x) {
  return x * x * (3 - 2 * x);
}

function saturar(x) {
  return Math.min(1, Math.max(0, x));
}

export function tempoNaTalha(info, t) {
  const tc = (t + info.semente * CICLO_TALHA) % CICLO_TALHA;
  return tc < 0 ? tc + CICLO_TALHA : tc;
}

export function alturaColeta(info) {
  return -info.k * ALTURA_NIVEL;
}

/**
 * Abertura (0 fechado, 1 de pé) do alçapão do furo `m` andares abaixo do
 * topo. Abre quando o gancho se aproxima descendo e fica aberto enquanto a
 * corda passa por ele; só fecha depois que a carga subiu e passou do furo.
 */
export function aberturaAlcapao(estado, m) {
  if (m === 0) return estado.portasTopo;
  const d = estado.gancho + m * ALTURA_NIVEL;
  if (estado.fase === FASE_TALHA.DESCER_VAZIO) return suave(saturar((6.5 - d) / 1.5));
  if (estado.fase === FASE_TALHA.AMARRAR) return 1;
  if (estado.fase === FASE_TALHA.ICAR) {
    const fundoCarga = d - FOLGA_GANCHO - ALTURA_CARGA;
    return suave(saturar((2.5 - fundoCarga) / 1.5));
  }
  return 0;
}

/**
 * Estado analítico da talha no instante t: altura do gancho, alavancas,
 * catraca, freio, contrapeso, alçapões do topo e posição da carga.
 */
export function estadoTalha(info, t, saida) {
  const tc = tempoNaTalha(info, t);
  let fase = DURACOES.length - 1;
  for (let i = 0; i < DURACOES.length; i++) {
    if (tc < INICIOS[i] + DURACOES[i]) {
      fase = i;
      break;
    }
  }
  const x = saturar((tc - INICIOS[fase]) / DURACOES[fase]);
  const coleta = alturaColeta(info) + GANCHO_POUSADO;
  const R = GANCHO_RECOLHIDO;

  let gancho = R;
  let portasTopo = 0;
  let alavanca = 0;
  let lingueta = 0;
  let freio = 0.25;
  let cancela = 0;
  if (fase === FASE_TALHA.ABRIR) {
    portasTopo = suave(x);
  } else if (fase === FASE_TALHA.DESCER_VAZIO) {
    gancho = R + (coleta - R) * suave(x);
    portasTopo = 1;
    lingueta = 0.5;
    freio = 0.62 + 0.08 * Math.sin(x * 23);
  } else if (fase === FASE_TALHA.AMARRAR) {
    gancho = coleta;
    portasTopo = 1;
  } else if (fase === FASE_TALHA.ICAR) {
    const w = Math.PI * 2 * GOLPES;
    gancho = coleta + (R - coleta) * (x - Math.sin(w * x) / w);
    portasTopo = 1;
    alavanca = Math.cos(w * x);
    lingueta = 0.14 * Math.abs(Math.sin((w / 2) * x));
  } else if (fase === FASE_TALHA.FECHAR_TOPO) {
    portasTopo = 1 - suave(x);
  } else if (fase === FASE_TALHA.POUSAR) {
    gancho = R + (GANCHO_POUSADO - R) * suave(x);
    lingueta = 0.5;
    freio = 0.5;
  } else if (fase === FASE_TALHA.SOLTAR) {
    gancho = GANCHO_POUSADO;
    cancela = suave(saturar(x * 2 - 1));
  } else {
    gancho = GANCHO_POUSADO + (R - GANCHO_POUSADO) * suave(saturar(x / 0.3));
    cancela = 1 - suave(saturar((x - 0.75) / 0.25));
  }

  saida.fase = fase;
  saida.progresso = x;
  saida.gancho = gancho;
  saida.portasTopo = portasTopo;
  saida.alavancaA = 0.35 + 0.45 * alavanca;
  saida.alavancaB = 0.35 - 0.45 * alavanca;
  saida.bombeando = fase === FASE_TALHA.ICAR;
  saida.lingueta = lingueta;
  saida.freio = freio;
  saida.cancela = cancela;
  const recolhido = R - gancho;
  saida.giroTambor = (VANTAGEM * recolhido) / SARILHO.raioTambor;
  saida.giroRoldana = recolhido / RAIO_ROLDANA;
  saida.contrapeso = 1.2 + 4.0 * saturar(recolhido / (R - coleta));
  saida.cargaPresa = fase >= FASE_TALHA.ICAR && fase <= FASE_TALHA.POUSAR;
  saida.amarrando = fase === FASE_TALHA.AMARRAR || fase === FASE_TALHA.SOLTAR;
  saida.cargaNaVaga = fase !== FASE_TALHA.ARRASTAR;
  saida.cargaX = 0;
  saida.cargaY = ALTURA_CARGA / 2;
  if (fase <= FASE_TALHA.AMARRAR) {
    saida.cargaY = alturaColeta(info) + ALTURA_CARGA / 2;
  } else if (saida.cargaPresa) {
    saida.cargaY = gancho - FOLGA_GANCHO - ALTURA_CARGA / 2;
  } else if (fase === FASE_TALHA.ARRASTAR) {
    saida.cargaX = info.lado * VAGA_CARGA * suave(saturar((x - 0.15) / 0.85));
  }
  return saida;
}

/**
 * Pedras da talha no referencial dela, em `saida` (lista de { x, y, z, guinada }):
 * a carga do ciclo e, fora do arrasto, a que já está na vaga. Devolve quantas.
 */
export function cargasTalha(info, estado, saida) {
  const movel = saida[0];
  movel.x = estado.cargaX;
  movel.y = estado.cargaY;
  movel.z = 0;
  movel.guinada = 0;
  if (!estado.cargaNaVaga) return 1;
  const vaga = saida[1];
  vaga.x = info.lado * VAGA_CARGA;
  vaga.y = ALTURA_CARGA / 2;
  vaga.z = 0;
  vaga.guinada = 0.12;
  return 2;
}

/** Matriz do referencial da talha (origem no centro do furo do topo). */
export function matrizBaseTalha(info, saida) {
  saida.makeRotationY(info.angulo);
  saida.setPosition(info.raio * Math.sin(info.angulo), info.yTopo, info.raio * Math.cos(info.angulo));
  return saida;
}

export function localParaMundoTalha(info, lx, ly, lz, saida) {
  const s = Math.sin(info.angulo);
  const c = Math.cos(info.angulo);
  saida.x = info.raio * s + c * lx + s * lz;
  saida.y = info.yTopo + ly;
  saida.z = info.raio * c - s * lx + c * lz;
  return saida;
}

/** Ponta da alavanca de bombear `qual` (0 ou 1) no referencial da talha. */
export function pontaAlavanca(info, estado, qual, saida) {
  const ang = qual === 0 ? estado.alavancaA : estado.alavancaB;
  saida.x = -info.lado * (SARILHO.x + SARILHO.alavanca * Math.cos(ang));
  saida.y = SARILHO.y + SARILHO.alavanca * Math.sin(ang);
  saida.z = (qual === 0 ? 1 : -1) * SARILHO.zAlavanca;
  return saida;
}

/** Ponta da alavanca de freio no referencial da talha. */
export function pontaFreio(info, estado, saida) {
  const px = -info.lado * (SARILHO.x - FREIO.x);
  saida.x = px + info.lado * FREIO.comprimento * Math.cos(estado.freio);
  saida.y = 0.35 + FREIO.comprimento * Math.sin(estado.freio);
  saida.z = Z_FREIO;
  return saida;
}

const matrizPeca = new THREE.Matrix4();

/**
 * Peças que não se mexem (pórtico, moitão fixo, cavaletes do sarilho,
 * roletes e pilhas de fardos), em caixas unitárias no referencial da talha:
 * chama `emitir(deMadeira, matrizLocal)`; o que não é madeira é fardo de
 * tijolos. A malha e a colisão saem daqui.
 */
export function pecasFixasTalha(info, emitir) {
  const L = info.lado;
  const { x: PX, z: PZ, altura: H } = PORTICO;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      emitir(true, matrizCaixa(sx * PX, H / 2, sz * PZ, 0, 0, 0.3, H, 0.3, matrizPeca));
      emitir(true, matrizEntre(sx * (PX + 1.0), 0, sz * PZ, sx * PX, 2.2, sz * PZ, 0.18, matrizPeca));
    }
    emitir(true, matrizCaixa(sx * PX, H - 0.2, 0, 0, 0, 0.3, 0.3, 2 * PZ + 0.5, matrizPeca));
  }
  emitir(true, matrizCaixa(0, H + 0.15, 0, 0, 0, 2 * (CONTRAPESO.x + 0.15), 0.35, 0.4, matrizPeca));
  emitir(true, matrizCaixa(-L * CONTRAPESO.x, H + 0.15, CONTRAPESO.z / 2, 0, 0, 0.25, 0.25, Math.abs(CONTRAPESO.z) + 0.3, matrizPeca));
  emitir(true, matrizCaixa(0, (COROA_Y + H) / 2, 0, 0, 0, 0.15, H - COROA_Y, 0.15, matrizPeca));
  for (const sz of [-1, 1]) emitir(true, matrizCaixa(0, COROA_Y, sz * 0.55, 0, 0, 0.9, 0.9, 0.08, matrizPeca));
  emitir(true, matrizCaixa(0, COROA_Y, 0, 0, 0, 0.1, 0.1, 1.2, matrizPeca));
  emitir(true, matrizCaixa(-L * DESVIO.x, DESVIO.y / 2, 0, 0, 0, 0.35, DESVIO.y, 0.5, matrizPeca));

  const W = -L * SARILHO.x;
  for (const z of [-SARILHO.zCavalete, SARILHO.zCavalete]) {
    emitir(true, matrizEntre(W - 0.6, 0, z, W, SARILHO.y + 0.15, z, 0.18, matrizPeca));
    emitir(true, matrizEntre(W + 0.6, 0, z, W, SARILHO.y + 0.15, z, 0.18, matrizPeca));
    emitir(true, matrizCaixa(W, 0.1, z, 0, 0, 1.6, 0.2, 0.25, matrizPeca));
  }
  emitir(true, matrizCaixa(W, SARILHO.y, 0, 0, 0, 0.12, 0.12, 2 * SARILHO.zAlavanca + 0.2, matrizPeca));
  emitir(true, matrizCaixa(W + L * 0.9, 0.9, Z_CATRACA, 0, 0, 0.18, 1.8, 0.18, matrizPeca));
  emitir(true, matrizCaixa(W + L * FREIO.x, 0.18, Z_FREIO, 0, 0, 0.3, 0.36, 0.3, matrizPeca));
  for (const r of [2.6, 3.2, 3.8]) emitir(true, matrizCaixa(L * r, 0.06, 0, 0, 0, 0.16, 0.12, 1.4, matrizPeca));

  emitir(false, matrizCaixa(L * PILHA_TOPO, 0.6, -0.85, 0, 0.1, LARGURA_CARGA, ALTURA_CARGA, LARGURA_CARGA, matrizPeca));
  emitir(false, matrizCaixa(L * PILHA_TOPO, 0.6, 0.85, 0, -0.08, LARGURA_CARGA, ALTURA_CARGA, LARGURA_CARGA, matrizPeca));
  emitir(false, matrizCaixa(L * PILHA_TOPO, 1.8, 0, 0, 0.2, LARGURA_CARGA, ALTURA_CARGA, LARGURA_CARGA, matrizPeca));
  const fundo = alturaColeta(info);
  emitir(false, matrizCaixa(L * PILHA_FUNDO, fundo + 0.6, -0.3, 0, 0.15, LARGURA_CARGA, ALTURA_CARGA, LARGURA_CARGA, matrizPeca));
  emitir(false, matrizCaixa(-L * PILHA_FUNDO, fundo + 0.6, 0.4, 0, -0.1, LARGURA_CARGA, ALTURA_CARGA, LARGURA_CARGA, matrizPeca));
  emitir(false, matrizCaixa(L * PILHA_FUNDO, fundo + 1.8, -0.2, 0, -0.2, LARGURA_CARGA, ALTURA_CARGA, LARGURA_CARGA, matrizPeca));
}

function criarGeometriaRoldana() {
  const geo = new THREE.CylinderGeometry(1, 1, 1, 12);
  geo.rotateZ(Math.PI / 2);
  return geo;
}

function criarGeometriaCatraca() {
  const partes = [];
  const disco = new THREE.CylinderGeometry(0.8, 0.8, 0.14, 16);
  disco.rotateZ(Math.PI / 2);
  partes.push(disco);
  const DENTES = 12;
  for (let k = 0; k < DENTES; k++) {
    const dente = new THREE.BoxGeometry(0.14, 0.26, 0.2);
    dente.translate(0, 0.86, 0.06);
    dente.rotateX((k / DENTES) * Math.PI * 2);
    partes.push(dente);
  }
  const geo = mergeGeometries(partes);
  partes.forEach((p) => p.dispose());
  return geo;
}

export function criarTalhas(grupo, mats, disposaveis) {
  const geoCaixa = new THREE.BoxGeometry(1, 1, 1);
  const geoRoldana = criarGeometriaRoldana();
  const geoCatraca = criarGeometriaCatraca();
  disposaveis.push(geoCaixa, geoRoldana, geoCatraca);

  function criarMalha(geo, mat, porTalha, sombra) {
    const mesh = new THREE.InstancedMesh(geo, mat, porTalha * MAX_TALHAS);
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
  const roldanas = criarMalha(geoRoldana, mats.matMadeira, ROLDANA_POR, true);
  const catracas = criarMalha(geoCatraca, mats.matMadeira, 1, true);

  const mBase = new THREE.Matrix4();
  const mLocal = new THREE.Matrix4();
  const mMundo = new THREE.Matrix4();
  const MATRIZ_OCULTA = new THREE.Matrix4().makeScale(0, 0, 0);
  const estado = {};
  const ponta = { x: 0, y: 0, z: 0 };
  const pedras = [{}, {}];

  /** Cursor de instâncias de uma malha dentro da faixa reservada a uma talha. */
  function criarCursor(mesh, porTalha) {
    return {
      mesh,
      porTalha,
      i: 0,
      fim: 0,
      comecar(n) {
        this.i = n * porTalha;
        this.fim = (n + 1) * porTalha;
      },
      escrever() {
        if (this.i >= this.fim) return;
        mMundo.multiplyMatrices(mBase, mLocal);
        mMundo.toArray(this.mesh.instanceMatrix.array, this.i++ * 16);
      },
      ocultarResto() {
        for (; this.i < this.fim; this.i++) MATRIZ_OCULTA.toArray(this.mesh.instanceMatrix.array, this.i * 16);
      },
    };
  }

  const cMadeira = criarCursor(madeira, MADEIRA_POR);
  const cPedra = criarCursor(pedra, PEDRA_POR);
  const cFardo = criarCursor(fardos, FARDO_POR);
  const cCorda = criarCursor(cordas, CORDA_POR);
  const cRoldana = criarCursor(roldanas, ROLDANA_POR);
  const cursores = [cMadeira, cPedra, cFardo, cCorda, cRoldana];

  function caixa(cursor, x, y, z, rotX, rotY, sx, sy, sz) {
    matrizCaixa(x, y, z, rotX, rotY, sx, sy, sz, mLocal);
    cursor.escrever();
  }

  function entre(cursor, ax, ay, az, bx, by, bz, espessura) {
    matrizEntre(ax, ay, az, bx, by, bz, espessura, mLocal);
    cursor.escrever();
  }

  /** Roldana (ou tambor) de eixo radial `z`, em disco no plano xy. */
  function roldana(x, y, z, giro, raio, largura) {
    caixa(cRoldana, x, y, z, giro, Math.PI / 2, largura, raio, raio);
  }

  function escreverPecaFixa(deMadeira, matriz) {
    mLocal.copy(matriz);
    (deMadeira ? cMadeira : cFardo).escrever();
  }

  function escreverTalha(n, info, t) {
    estadoTalha(info, t, estado);
    const L = info.lado;
    const meia = info.meia;
    matrizBaseTalha(info, mBase);
    for (const c of cursores) c.comecar(n);

    pecasFixasTalha(info, escreverPecaFixa);

    const W = -L * SARILHO.x;
    for (const qual of [0, 1]) {
      pontaAlavanca(info, estado, qual, ponta);
      const ang = qual === 0 ? estado.alavancaA : estado.alavancaB;
      const toco = -L * 0.4 * Math.cos(ang);
      entre(cMadeira, W - toco, SARILHO.y - 0.4 * Math.sin(ang), ponta.z, ponta.x, ponta.y, ponta.z, 0.14);
    }
    pontaFreio(info, estado, ponta);
    entre(cMadeira, W + L * FREIO.x, 0.35, Z_FREIO, ponta.x, ponta.y, ponta.z, 0.12);
    const ang = 0.5 - estado.lingueta;
    entre(cMadeira, W + L * 0.9, 1.75, Z_CATRACA, W + L * (0.9 - 0.75 * Math.cos(ang)), 1.75 - 0.75 * Math.sin(ang) + 0.2, Z_CATRACA, 0.1);

    const yMoitao = estado.gancho + 0.6;
    for (const sz of [-1, 1]) caixa(cMadeira, 0, yMoitao, sz * 0.55, 0, 0, 0.9, 0.9, 0.08);

    for (let m = 0; m < info.k; m++) {
      const a = aberturaAlcapao(estado, m) * Math.PI * 0.47;
      const y = -m * ALTURA_NIVEL;
      for (const s of [-1, 1]) {
        caixa(cMadeira, 0, y + 0.06 + (meia / 2) * Math.sin(a), s * (meia - (meia / 2) * Math.cos(a)), s * a, 0, 2 * meia, 0.12, meia);
      }
    }

    const pivo = { x: L * (meia + 0.22), y: 1.0, z: -(meia + 0.3) };
    const comp = 2 * (meia + 0.3);
    const ac = estado.cancela * Math.PI * 0.45;
    entre(cMadeira, pivo.x, pivo.y, pivo.z, pivo.x, pivo.y + comp * Math.sin(ac), pivo.z + comp * Math.cos(ac), 0.14);

    const quantas = cargasTalha(info, estado, pedras);
    for (let i = 0; i < quantas; i++) {
      const p = pedras[i];
      caixa(cFardo, p.x, p.y, p.z, 0, p.guinada, LARGURA_CARGA, ALTURA_CARGA, LARGURA_CARGA);
    }
    caixa(cPedra, -L * CONTRAPESO.x, estado.contrapeso, CONTRAPESO.z, 0, 0, 0.7, 0.9, 0.7);

    for (const z of ZS_ROLDANAS) {
      for (const s of [-1, 1]) entre(cCorda, s * RAIO_ROLDANA, COROA_Y, z, s * RAIO_ROLDANA, yMoitao, z, 0.05);
    }
    entre(cCorda, -L * RAIO_ROLDANA, COROA_Y, ZS_ROLDANAS[2], -L * DESVIO.x + L * RAIO_ROLDANA, DESVIO.y + 0.1, 0, 0.05);
    entre(cCorda, -L * DESVIO.x, DESVIO.y + RAIO_ROLDANA, 0, W, SARILHO.y + SARILHO.raioTambor, 0, 0.05);
    entre(cCorda, -L * CONTRAPESO.x, PORTICO.altura, CONTRAPESO.z, -L * CONTRAPESO.x, estado.contrapeso + 0.45, CONTRAPESO.z, 0.05);
    if (estado.cargaPresa || estado.amarrando) {
      const topo = estado.cargaY + ALTURA_CARGA / 2;
      for (const s of [-1, 1]) entre(cCorda, 0, estado.gancho, 0, s * 0.6, topo, 0, 0.04);
    }
    caixa(cCorda, 0, estado.gancho + 0.1, 0, 0, 0, 0.12, 0.35, 0.12);

    for (const z of ZS_ROLDANAS) {
      roldana(0, COROA_Y, z, estado.giroRoldana, RAIO_ROLDANA, 0.12);
      roldana(0, yMoitao, z, -estado.giroRoldana, RAIO_ROLDANA, 0.12);
    }
    roldana(-L * DESVIO.x, DESVIO.y, 0, estado.giroRoldana * 3, RAIO_ROLDANA, 0.14);
    roldana(-L * CONTRAPESO.x, PORTICO.altura, CONTRAPESO.z, estado.giroRoldana, 0.25, 0.12);
    roldana(W, SARILHO.y, 0, estado.giroTambor, SARILHO.raioTambor, SARILHO.meioTambor * 2);

    matrizCaixa(W, SARILHO.y, Z_CATRACA, estado.giroTambor, Math.PI / 2, RAIO_CATRACA / 0.8, RAIO_CATRACA / 0.8, RAIO_CATRACA / 0.8, mLocal);
    mMundo.multiplyMatrices(mBase, mLocal);
    mMundo.toArray(catracas.instanceMatrix.array, n * 16);

    for (const c of cursores) c.ocultarResto();
  }

  /** Do nível em foco para fora, para o teto de talhas cortar as mais distantes. */
  function animar(t, nivelFoco) {
    const alcance = Math.max(NIVEIS_VIVOS_ABAIXO, NIVEIS_VIVOS_ACIMA + 3);
    let n = 0;
    for (let d = 0; d <= alcance && n < MAX_TALHAS; d++) {
      for (const T of d === 0 ? [nivelFoco] : [nivelFoco + d, nivelFoco - d]) {
        if (T < 0 || T < nivelFoco - NIVEIS_VIVOS_ABAIXO || T > nivelFoco + NIVEIS_VIVOS_ACIMA + 3) continue;
        for (const info of pocosDaBateria(T)) {
          if (n >= MAX_TALHAS) break;
          escreverTalha(n, info, t);
          n++;
        }
      }
    }
    madeira.count = n * MADEIRA_POR;
    pedra.count = n * PEDRA_POR;
    fardos.count = n * FARDO_POR;
    cordas.count = n * CORDA_POR;
    roldanas.count = n * ROLDANA_POR;
    catracas.count = n;
    for (const mesh of [madeira, pedra, fardos, cordas, roldanas, catracas]) mesh.instanceMatrix.needsUpdate = true;
  }

  return { animar };
}
