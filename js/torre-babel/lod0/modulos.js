import * as THREE from "three";
import {
  MAT,
  ZONA,
  fixo,
  porNormal,
  setorAnular,
  contornoComArco,
  furoArqueado,
  perfil,
  criarConstrutorModulo,
} from "./construtor-malha.js";
import {
  MEIA_BAIA,
  ALTURA_PAREDE,
  ESPESSURA_FACHADA,
  FIM_GALERIA,
  FIM_PAREDE_INTERNA,
  FIM_SALAS,
  FIM_FUNDO,
  BASE_CINTA,
  TOPO_CINTA,
  PISO_SUPERIOR,
  FUNDO_VIGAS,
  BASE_TABUADO,
  FUNDO_TETO,
  BASE_FORRO,
  ARCADA,
  ABOBADA,
  JANELA,
  PORTA_INFERIOR,
  PORTA_SUPERIOR,
  PORTA_DIVISORIA,
  MEIA_DIVISORIA,
  PILASTRA,
  RESPONDO,
  ESCADA,
  FIM_ESCADA_U,
  ESPELHO_DEGRAU,
  PISADA_DEGRAU,
  FIM_FURO_PARCIAL,
  ESCADA_SUPERIOR,
  VARIANTE_SUBIDA,
} from "./medidas.js";

const EXTERIOR_FACHADA = { material: MAT.FACHADA, zona: ZONA.EXTERIOR };
const EXTERIOR_ARENITO = { material: MAT.ARENITO, zona: ZONA.EXTERIOR };
const EXTERIOR_ESCURA = { material: MAT.PEDRA_ESCURA, zona: ZONA.EXTERIOR };
const VIGAS_U = [-3, -1, 1, 3];
const MEIA_VIGA = 0.14;

/** Faixa de u na borda da baia: lado -1 = esquerda, +1 = direita. */
function naBorda(lado, largura) {
  return lado > 0 ? [MEIA_BAIA - largura, MEIA_BAIA] : [-MEIA_BAIA, -MEIA_BAIA + largura];
}

function aduelas(c, centro, nascente, meia, largura, profundidade, quantidade, alternar) {
  const folga = 0.022;
  const meio = Math.floor(quantidade / 2);
  for (let i = 0; i < quantidade; i++) {
    const a0 = (i / quantidade) * Math.PI + folga;
    const a1 = ((i + 1) / quantidade) * Math.PI - folga;
    const chave = i === meio;
    const externo = meia + largura * (chave ? 1.35 : 1);
    const material = alternar && i % 2 === 1 ? EXTERIOR_ESCURA : EXTERIOR_ARENITO;
    c.frente(
      setorAnular(centro, nascente, meia, externo, a0, a1),
      -(chave ? profundidade * 1.7 : profundidade),
      0,
      fixo(material.material, material.zona),
      2,
    );
  }
}

function pilastrasInferiores(c) {
  for (const lado of [-1, 1]) {
    const [p0, p1] = naBorda(lado, PILASTRA.meia + 0.2);
    c.caixa(p0, p1, 0, 0.6, -(PILASTRA.saliencia + 0.2), 0, fixo(MAT.ARENITO, ZONA.EXTERIOR));
    const [f0, f1] = naBorda(lado, PILASTRA.meia);
    c.caixa(f0, f1, 0.6, 8.5, -PILASTRA.saliencia, 0, fixo(MAT.ARENITO, ZONA.EXTERIOR));
    const [k0, k1] = naBorda(lado, PILASTRA.meia + 0.1);
    c.caixa(k0, k1, 8.5, 8.8, -(PILASTRA.saliencia + 0.12), 0, fixo(MAT.ARENITO, ZONA.EXTERIOR));
    const [b0, b1] = naBorda(lado, PILASTRA.meia + 0.25);
    c.caixa(b0, b1, 8.8, BASE_CINTA, -(PILASTRA.saliencia + 0.27), 0, fixo(MAT.ARENITO, ZONA.EXTERIOR));
    const filete = lado > 0 ? MEIA_BAIA - PILASTRA.meia + 0.18 : -MEIA_BAIA + PILASTRA.meia - 0.34;
    c.caixa(filete, filete + 0.16, 0.9, 8.2, -(PILASTRA.saliencia + 0.06), -PILASTRA.saliencia, fixo(MAT.PEDRA_ESCURA, ZONA.EXTERIOR));
  }
}

function cintaCorrida(c) {
  c.lateral(
    perfil([
      [0, BASE_CINTA],
      [0.45, BASE_CINTA],
      [0.62, BASE_CINTA + 0.12],
      [0.62, BASE_CINTA + 0.22],
      [0.85, BASE_CINTA + 0.4],
      [0.9, BASE_CINTA + 0.52],
      [0.9, BASE_CINTA + 0.68],
      [0.78, TOPO_CINTA],
      [0, TOPO_CINTA],
    ]),
    -MEIA_BAIA,
    MEIA_BAIA,
    fixo(MAT.ARENITO, ZONA.EXTERIOR),
    1,
  );
}

/** Fachada inferior: arcada aberta para a galeria (ou cega, nas baias do portão). */
function criarFachadaInferior(comArcada) {
  const c = criarConstrutorModulo();
  const arco = comArcada ? { centro: 0, meia: ARCADA.meia, nascente: ARCADA.nascente } : null;
  c.frente(
    contornoComArco(-MEIA_BAIA, MEIA_BAIA, 0, TOPO_CINTA, arco),
    0,
    ESPESSURA_FACHADA,
    porNormal({
      frente: EXTERIOR_FACHADA,
      tras: { material: MAT.REBOCO, zona: ZONA.GALERIA_INF },
      lados: { material: MAT.ARENITO, zona: comArcada ? ZONA.GALERIA_INF : ZONA.EXTERIOR },
    }),
    22,
  );
  aduelas(c, 0, ARCADA.nascente, ARCADA.meia, 0.55, 0.16, 13, true);
  for (const lado of [-1, 1]) {
    const u = lado * ARCADA.meia;
    c.caixa(u, u + lado * 0.7, ARCADA.nascente - 0.32, ARCADA.nascente, -0.24, 0, fixo(MAT.ARENITO, ZONA.EXTERIOR));
    if (comArcada) {
      c.caixa(u, u + lado * 0.5, 0, 0.45, -0.3, 0, fixo(MAT.ARENITO, ZONA.EXTERIOR));
      c.caixa(u, u - lado * 0.16, 0, ARCADA.nascente, 0, 0.18, fixo(MAT.ARENITO, ZONA.GALERIA_INF));
    }
    c.caixa(lado * (ARCADA.meia + 0.5), lado * MEIA_BAIA, 0, 0.45, -0.25, 0, fixo(MAT.ARENITO, ZONA.EXTERIOR));
  }
  if (!comArcada) {
    c.caixa(-ARCADA.meia, ARCADA.meia, 0, 0.45, -0.25, 0, fixo(MAT.ARENITO, ZONA.EXTERIOR));
  }
  pilastrasInferiores(c);
  cintaCorrida(c);
  return c.geometria();
}

/** Fachada superior: duas janelas em arco com peitoril e sobrancelha, pilastras e cornija. */
function criarFachadaSuperior() {
  const c = criarConstrutorModulo();
  const parede = contornoComArco(-MEIA_BAIA, MEIA_BAIA, TOPO_CINTA, ALTURA_PAREDE, null);
  for (const centro of JANELA.centros) {
    parede.holes.push(furoArqueado(centro, JANELA.meia, JANELA.peitoril, JANELA.nascente));
  }
  c.frente(
    parede,
    0,
    ESPESSURA_FACHADA,
    porNormal({
      frente: EXTERIOR_FACHADA,
      tras: { material: MAT.REBOCO, zona: ZONA.GALERIA_SUP },
      lados: { material: MAT.ARENITO, zona: ZONA.GALERIA_SUP },
    }),
    10,
  );
  for (const centro of JANELA.centros) {
    c.caixa(centro - JANELA.meia - 0.2, centro + JANELA.meia + 0.2, JANELA.peitoril - 0.22, JANELA.peitoril, -0.3, 0.02, fixo(MAT.ARENITO, ZONA.EXTERIOR));
    c.caixa(centro - JANELA.meia - 0.12, centro + JANELA.meia + 0.12, JANELA.peitoril - 0.42, JANELA.peitoril - 0.22, -0.14, 0, fixo(MAT.ARENITO, ZONA.EXTERIOR));
    c.frente(setorAnular(centro, JANELA.nascente, JANELA.meia + 0.04, JANELA.meia + 0.26, 0, Math.PI), -0.13, 0, fixo(MAT.ARENITO, ZONA.EXTERIOR), 8);
    for (const lado of [-1, 1]) {
      const u = centro + lado * (JANELA.meia + 0.04);
      c.caixa(u, u + lado * 0.36, JANELA.nascente - 0.12, JANELA.nascente, -0.13, 0, fixo(MAT.ARENITO, ZONA.EXTERIOR));
    }
  }
  for (const lado of [-1, 1]) {
    const [f0, f1] = naBorda(lado, PILASTRA.meiaSuperior);
    c.caixa(f0, f1, TOPO_CINTA, FUNDO_TETO - 0.3, -PILASTRA.salienciaSuperior, 0, fixo(MAT.ARENITO, ZONA.EXTERIOR));
    const [k0, k1] = naBorda(lado, PILASTRA.meiaSuperior + 0.12);
    c.caixa(k0, k1, FUNDO_TETO - 0.3, FUNDO_TETO, -(PILASTRA.salienciaSuperior + 0.12), 0, fixo(MAT.ARENITO, ZONA.EXTERIOR));
  }
  c.lateral(
    perfil([
      [0, FUNDO_TETO],
      [0.26, FUNDO_TETO],
      [0.4, FUNDO_TETO + 0.1],
      [0.55, FUNDO_TETO + 0.25],
      [0.74, FUNDO_TETO + 0.4],
      [0.74, ALTURA_PAREDE],
      [0, ALTURA_PAREDE],
    ]),
    -MEIA_BAIA,
    MEIA_BAIA,
    fixo(MAT.ARENITO, ZONA.EXTERIOR),
    1,
  );
  for (let i = 0; i < 7; i++) {
    const u = -MEIA_BAIA + 0.6 + i * ((2 * MEIA_BAIA - 1.2) / 6);
    c.caixa(u - 0.16, u + 0.16, FUNDO_TETO - 0.26, FUNDO_TETO, -0.4, 0, fixo(MAT.PEDRA_ESCURA, ZONA.EXTERIOR));
  }
  return c.geometria();
}

const SOLEIRA = 0.02;

/**
 * Galeria inferior: piso, abóbada de berço segmentada com nervuras e responsões.
 * Sem piso nas baias do furo de chegada (o módulo de chegada põe o piso furado).
 * A soleira sob a fachada liga o piso à laje do terraço, que para 1 m antes da
 * face externa; fica um pouco acima dela para não disputar profundidade.
 * Os frisos ao longo do anel são embutidos no piso: um meio-fio fino demais
 * para o autostep travaria quem anda.
 */
function criarGaleria(comPiso) {
  const c = criarConstrutorModulo();
  if (comPiso) c.caixa(-MEIA_BAIA, MEIA_BAIA, -0.4, 0, ESPESSURA_FACHADA, FIM_GALERIA, fixo(MAT.PISO, ZONA.GALERIA_INF));
  c.caixa(-MEIA_BAIA, MEIA_BAIA, -0.4, SOLEIRA, 0, ESPESSURA_FACHADA, fixo(MAT.PISO, ZONA.GALERIA_INF));

  const { centroO, centroY, raio, anguloInicio } = ABOBADA;
  const anguloFim = Math.PI - anguloInicio;
  const abobada = new THREE.Shape();
  abobada.moveTo(-ESPESSURA_FACHADA, ABOBADA.nascente);
  abobada.absarc(-centroO, centroY, raio, anguloInicio, anguloFim, false);
  abobada.lineTo(-FIM_GALERIA, PISO_SUPERIOR);
  abobada.lineTo(-ESPESSURA_FACHADA, PISO_SUPERIOR);
  abobada.closePath();
  c.lateral(
    abobada,
    -MEIA_BAIA,
    MEIA_BAIA,
    porNormal({
      cima: { material: MAT.PISO, zona: ZONA.GALERIA_SUP },
      lados: { material: MAT.REBOCO, zona: ZONA.GALERIA_INF },
    }),
    20,
  );
  for (const lado of [-1, 1]) {
    const [u0, u1] = naBorda(lado, 0.32);
    c.lateral(
      setorAnular(-centroO, centroY, raio - 0.34, raio + 0.01, anguloInicio - 0.04, anguloFim + 0.04),
      u0,
      u1,
      fixo(MAT.ARENITO, ZONA.GALERIA_INF),
      10,
    );
    for (const [o0, o1, oc0, oc1] of [
      [ESPESSURA_FACHADA, ESPESSURA_FACHADA + RESPONDO.profundidade, ESPESSURA_FACHADA, ESPESSURA_FACHADA + RESPONDO.profundidade + 0.14],
      [FIM_GALERIA - RESPONDO.profundidade, FIM_GALERIA, FIM_GALERIA - RESPONDO.profundidade - 0.14, FIM_GALERIA],
    ]) {
      const [r0, r1] = naBorda(lado, RESPONDO.meia);
      c.caixa(r0, r1, 0, RESPONDO.nascente, o0, o1, fixo(MAT.ARENITO, ZONA.GALERIA_INF));
      const [p0, p1] = naBorda(lado, RESPONDO.meia + 0.1);
      c.caixa(p0, p1, 0, 0.3, oc0, oc1, fixo(MAT.ARENITO, ZONA.GALERIA_INF));
      const [k0, k1] = naBorda(lado, RESPONDO.meia + 0.12);
      c.caixa(k0, k1, RESPONDO.nascente, ABOBADA.nascente, oc0, oc1, fixo(MAT.ARENITO, ZONA.GALERIA_INF));
    }
  }
  c.caixa(-MEIA_BAIA, MEIA_BAIA, 0, SOLEIRA, ESPESSURA_FACHADA + RESPONDO.profundidade, ESPESSURA_FACHADA + RESPONDO.profundidade + 0.08, fixo(MAT.PEDRA_ESCURA, ZONA.GALERIA_INF));
  c.caixa(-MEIA_BAIA, MEIA_BAIA, 0, SOLEIRA, FIM_GALERIA - RESPONDO.profundidade - 0.08, FIM_GALERIA - RESPONDO.profundidade, fixo(MAT.PEDRA_ESCURA, ZONA.GALERIA_INF));
  return c.geometria();
}

const FAIXA_TETO = {
  galeria: [ESPESSURA_FACHADA, FIM_GALERIA, ZONA.GALERIA_SUP],
  salas: [FIM_PAREDE_INTERNA, FIM_SALAS, ZONA.SALA_SUP],
};

/**
 * Forro de tábuas com vigas a cada 2 m entre u0 e u1 na faixa o0..o1,
 * opcionalmente com um furo retangular {u0, u1, o0, o1}.
 */
function forro(c, u0, u1, o0, o1, zona, furo = null) {
  const tabuas = fixo(MAT.TABUADO, zona);
  const madeira = fixo(MAT.MADEIRA, zona);
  const pedacos = furo
    ? [
        [u0, furo.u0, o0, o1],
        [furo.u1, u1, o0, o1],
        [furo.u0, furo.u1, o0, furo.o0],
        [furo.u0, furo.u1, furo.o1, o1],
      ]
    : [[u0, u1, o0, o1]];
  for (const [a, b, p, q] of pedacos) {
    if (b - a > 0.01 && q - p > 0.01) c.caixa(a, b, BASE_FORRO, ALTURA_PAREDE, p, q, tabuas);
  }
  for (let u = u0 + 1; u < u1; u += 2) {
    const corta = furo && u + 0.13 > furo.u0 && u - 0.13 < furo.u1;
    if (!corta) {
      c.caixa(u - 0.13, u + 0.13, FUNDO_TETO, BASE_FORRO, o0, o1, madeira);
      continue;
    }
    if (furo.o0 - o0 > 0.05) c.caixa(u - 0.13, u + 0.13, FUNDO_TETO, BASE_FORRO, o0, furo.o0, madeira);
    if (o1 - furo.o1 > 0.05) c.caixa(u - 0.13, u + 0.13, FUNDO_TETO, BASE_FORRO, furo.o1, o1, madeira);
  }
  c.caixa(u0, u1, FUNDO_TETO + 0.12, BASE_FORRO, o0, o0 + 0.24, madeira);
  c.caixa(u0, u1, FUNDO_TETO + 0.12, BASE_FORRO, o1 - 0.24, o1, madeira);
}

/** Forro do andar superior (galeria e salas); `semFaixa` deixa uma faixa para o módulo do segundo lance. */
function criarTeto(semFaixa = null) {
  const c = criarConstrutorModulo();
  for (const [nome, [o0, o1, zona]] of Object.entries(FAIXA_TETO)) {
    if (nome !== semFaixa) forro(c, -MEIA_BAIA, MEIA_BAIA, o0, o1, zona);
  }
  return c.geometria();
}

/** Parede entre galeria e salas no andar inferior, com ou sem porta em arco. */
function criarParedeInternaInferior(comPorta) {
  const c = criarConstrutorModulo();
  const arco = comPorta ? { centro: 0, meia: PORTA_INFERIOR.meia, nascente: PORTA_INFERIOR.nascente } : null;
  c.frente(
    contornoComArco(-MEIA_BAIA, MEIA_BAIA, 0, PISO_SUPERIOR, arco),
    FIM_GALERIA,
    FIM_PAREDE_INTERNA,
    porNormal({
      frente: { material: MAT.REBOCO, zona: ZONA.GALERIA_INF },
      tras: { material: MAT.REBOCO, zona: ZONA.SALA_INF },
      lados: { material: MAT.ARENITO, zona: ZONA.GALERIA_INF },
    }),
    14,
  );
  if (comPorta) {
    const { meia, nascente } = PORTA_INFERIOR;
    c.frente(setorAnular(0, nascente, meia, meia + 0.34, 0, Math.PI), FIM_GALERIA - 0.14, FIM_GALERIA, fixo(MAT.ARENITO, ZONA.GALERIA_INF), 8);
    for (const lado of [-1, 1]) {
      c.caixa(lado * meia, lado * (meia + 0.34), 0, nascente, FIM_GALERIA - 0.14, FIM_GALERIA, fixo(MAT.ARENITO, ZONA.GALERIA_INF));
    }
    c.caixa(-meia, meia, 0, 0.05, FIM_GALERIA, FIM_PAREDE_INTERNA, fixo(MAT.PEDRA_ESCURA, ZONA.GALERIA_INF));
  }
  return c.geometria();
}

/** Parede entre galeria e salas no andar superior. */
function criarParedeInternaSuperior(comPorta) {
  const c = criarConstrutorModulo();
  const contorno = new THREE.Shape();
  const { meia, nascente } = PORTA_SUPERIOR;
  contorno.moveTo(-MEIA_BAIA, PISO_SUPERIOR);
  if (comPorta) {
    contorno.lineTo(-meia, PISO_SUPERIOR);
    contorno.lineTo(-meia, nascente);
    contorno.absarc(0, nascente, meia, Math.PI, 0, true);
    contorno.lineTo(meia, PISO_SUPERIOR);
  }
  contorno.lineTo(MEIA_BAIA, PISO_SUPERIOR);
  contorno.lineTo(MEIA_BAIA, ALTURA_PAREDE);
  contorno.lineTo(-MEIA_BAIA, ALTURA_PAREDE);
  contorno.closePath();
  c.frente(
    contorno,
    FIM_GALERIA,
    FIM_PAREDE_INTERNA,
    porNormal({
      frente: { material: MAT.REBOCO, zona: ZONA.GALERIA_SUP },
      tras: { material: MAT.REBOCO, zona: ZONA.SALA_SUP },
      lados: { material: MAT.MADEIRA, zona: ZONA.GALERIA_SUP },
    }),
    12,
  );
  if (comPorta) {
    c.frente(setorAnular(0, nascente, meia, meia + 0.26, 0, Math.PI), FIM_GALERIA - 0.12, FIM_GALERIA, fixo(MAT.ARENITO, ZONA.GALERIA_SUP), 8);
    for (const lado of [-1, 1]) {
      c.caixa(lado * meia, lado * (meia + 0.26), PISO_SUPERIOR, nascente, FIM_GALERIA - 0.12, FIM_GALERIA, fixo(MAT.ARENITO, ZONA.GALERIA_SUP));
    }
  }
  return c.geometria();
}

/**
 * Piso inferior, vigamento e tabuado do andar superior das salas.
 * variante: 0 = inteiro, 1 = furo da escada na baia toda, 2 = furo parcial (topo da escada).
 * Sem chão nas baias da sala de chegada (o módulo de chegada põe o chão furado).
 */
function criarPisoSala(variante, comChao = true) {
  const c = criarConstrutorModulo();
  if (comChao) c.caixa(-MEIA_BAIA, MEIA_BAIA, -0.4, 0, FIM_PAREDE_INTERNA, FIM_SALAS, fixo(MAT.PISO, ZONA.SALA_INF));
  const tabuado = porNormal({
    cima: { material: MAT.TABUADO, zona: ZONA.SALA_SUP },
    lados: { material: MAT.MADEIRA, zona: ZONA.SALA_INF },
  });
  const madeira = fixo(MAT.MADEIRA, ZONA.SALA_INF);
  for (const u of VIGAS_U) {
    const inteira = variante === 0 || (variante === 2 && u - MEIA_VIGA > FIM_FURO_PARCIAL);
    c.caixa(u - MEIA_VIGA, u + MEIA_VIGA, FUNDO_VIGAS, BASE_TABUADO, FIM_PAREDE_INTERNA, inteira ? FIM_SALAS : ESCADA.o0, madeira);
  }
  if (variante === 0) {
    c.caixa(-MEIA_BAIA, MEIA_BAIA, BASE_TABUADO, PISO_SUPERIOR, FIM_PAREDE_INTERNA, FIM_SALAS, tabuado);
  } else {
    c.caixa(-MEIA_BAIA, MEIA_BAIA, BASE_TABUADO, PISO_SUPERIOR, FIM_PAREDE_INTERNA, ESCADA.o0, tabuado);
    const fimTrave = variante === 2 ? FIM_FURO_PARCIAL : MEIA_BAIA;
    c.caixa(-MEIA_BAIA, fimTrave, FUNDO_VIGAS, PISO_SUPERIOR, ESCADA.o0 - 0.22, ESCADA.o0, tabuado);
    if (variante === 2) {
      c.caixa(FIM_FURO_PARCIAL, MEIA_BAIA, BASE_TABUADO, PISO_SUPERIOR, ESCADA.o0, FIM_SALAS, tabuado);
      c.caixa(FIM_FURO_PARCIAL, FIM_FURO_PARCIAL + 0.22, FUNDO_VIGAS, PISO_SUPERIOR, ESCADA.o0, FIM_SALAS, tabuado);
    }
  }
  return c.geometria();
}

/** Parede do fundo das salas (face do núcleo maciço). */
function criarParedeFundo() {
  const c = criarConstrutorModulo();
  c.caixa(-MEIA_BAIA, MEIA_BAIA, 0, PISO_SUPERIOR, FIM_SALAS, FIM_FUNDO, fixo(MAT.REBOCO, ZONA.SALA_INF));
  c.caixa(-MEIA_BAIA, MEIA_BAIA, PISO_SUPERIOR, ALTURA_PAREDE, FIM_SALAS, FIM_FUNDO, fixo(MAT.REBOCO, ZONA.SALA_SUP));
  c.caixa(-MEIA_BAIA, MEIA_BAIA, 0, 0.3, FIM_SALAS - 0.1, FIM_SALAS, fixo(MAT.MADEIRA, ZONA.SALA_INF));
  c.caixa(-MEIA_BAIA, MEIA_BAIA, PISO_SUPERIOR, PISO_SUPERIOR + 0.25, FIM_SALAS - 0.1, FIM_SALAS, fixo(MAT.MADEIRA, ZONA.SALA_SUP));
  return c.geometria();
}

/** Divisória radial entre salas, centrada na fronteira (u = 0), opcionalmente com porta. */
function criarDivisoria(superior, comPorta) {
  const c = criarConstrutorModulo();
  const base = superior ? PISO_SUPERIOR : 0;
  const topo = superior ? FUNDO_TETO : BASE_TABUADO;
  const porta = superior ? PORTA_DIVISORIA.superior : PORTA_DIVISORIA.inferior;
  const zona = superior ? ZONA.SALA_SUP : ZONA.SALA_INF;
  const contorno = new THREE.Shape();
  contorno.moveTo(-FIM_PAREDE_INTERNA, base);
  if (comPorta) {
    contorno.lineTo(-porta.o0, base);
    contorno.lineTo(-porta.o0, porta.topo);
    contorno.lineTo(-porta.o1, porta.topo);
    contorno.lineTo(-porta.o1, base);
  }
  contorno.lineTo(-FIM_SALAS, base);
  contorno.lineTo(-FIM_SALAS, topo);
  contorno.lineTo(-FIM_PAREDE_INTERNA, topo);
  contorno.closePath();
  c.lateral(
    contorno,
    -MEIA_DIVISORIA,
    MEIA_DIVISORIA,
    porNormal({
      eixoU: { material: MAT.REBOCO, zona },
      lados: { material: MAT.ARENITO, zona },
    }),
    1,
  );
  if (comPorta) {
    c.caixa(-MEIA_DIVISORIA - 0.06, MEIA_DIVISORIA + 0.06, porta.topo, porta.topo + 0.24, porta.o0 - 0.2, porta.o1 + 0.2, fixo(MAT.MADEIRA, zona));
  }
  c.caixa(-MEIA_DIVISORIA - 0.08, MEIA_DIVISORIA + 0.08, base, base + 0.3, FIM_PAREDE_INTERNA, comPorta ? porta.o0 : FIM_SALAS, fixo(MAT.MADEIRA, zona));
  if (comPorta) {
    c.caixa(-MEIA_DIVISORIA - 0.08, MEIA_DIVISORIA + 0.08, base, base + 0.3, porta.o1, FIM_SALAS, fixo(MAT.MADEIRA, zona));
  }
  return c.geometria();
}

/** Escada de pedra de um lance, junto à parede do fundo, ocupando três baias. */
function criarEscada() {
  const c = criarConstrutorModulo();
  const pedra = porNormal({
    cima: { material: MAT.ARENITO, zona: ZONA.SALA_INF },
    lados: { material: MAT.PEDRA_ESCURA, zona: ZONA.SALA_INF },
  });
  for (let i = 0; i < ESCADA.degraus; i++) {
    const u0 = ESCADA.inicioU + i * PISADA_DEGRAU;
    c.caixa(u0, u0 + PISADA_DEGRAU, 0, (i + 1) * ESPELHO_DEGRAU, ESCADA.o0, ESCADA.o1, pedra);
    c.caixa(u0 - 0.05, u0 + 0.06, (i + 1) * ESPELHO_DEGRAU - 0.05, (i + 1) * ESPELHO_DEGRAU, ESCADA.o0 - 0.05, ESCADA.o1, pedra);
  }
  const lajePatamar = porNormal({
    cima: { material: MAT.ARENITO, zona: ZONA.SALA_INF },
    lados: { material: MAT.PEDRA_ESCURA, zona: ZONA.SALA_INF },
  });
  c.caixa(ESCADA.inicioFuroU + MEIA_DIVISORIA, ESCADA.inicioU, 0, 0.05, ESCADA.o0 - 0.9, ESCADA.o1, lajePatamar);
  const pilarInicio = fixo(MAT.MADEIRA, ZONA.SALA_INF);
  c.caixa(ESCADA.inicioU + 0.05, ESCADA.inicioU + 0.25, 0, 1.15, ESCADA.o0 + 0.02, ESCADA.o0 + 0.22, pilarInicio);
  c.caixa(ESCADA.inicioU + 0.01, ESCADA.inicioU + 0.29, 1.15, 1.25, ESCADA.o0 - 0.02, ESCADA.o0 + 0.26, pilarInicio);
  const corrimaoLivre = new THREE.BoxGeometry(Math.hypot(PISO_SUPERIOR, ESCADA.comprimento), 0.08, 0.08);
  corrimaoLivre.rotateZ(Math.atan2(PISO_SUPERIOR, ESCADA.comprimento));
  corrimaoLivre.translate(ESCADA.inicioU + ESCADA.comprimento / 2 + 0.15, PISO_SUPERIOR / 2 + 1.1, -(ESCADA.o0 + 0.12));
  c.adicionar(corrimaoLivre, pilarInicio);
  for (let u = ESCADA.inicioU + 1.6; u < FIM_ESCADA_U - 0.5; u += 1.6) {
    const degrau = (Math.floor((u - ESCADA.inicioU) / PISADA_DEGRAU) + 1) * ESPELHO_DEGRAU;
    const topo = ((u - ESCADA.inicioU - 0.15) / ESCADA.comprimento) * PISO_SUPERIOR + 1.1;
    c.caixa(u - 0.035, u + 0.035, degrau, topo, ESCADA.o0 + 0.09, ESCADA.o0 + 0.15, pilarInicio);
  }

  const madeira = fixo(MAT.MADEIRA, ZONA.SALA_SUP);
  const oCorrimao = ESCADA.o0 - 0.1;
  for (let u = ESCADA.inicioFuroU + 0.35; u < FIM_ESCADA_U - 0.2; u += 1.1) {
    c.caixa(u - 0.06, u + 0.06, PISO_SUPERIOR, PISO_SUPERIOR + 1.0, oCorrimao - 0.06, oCorrimao + 0.06, madeira);
  }
  c.caixa(FIM_ESCADA_U - 0.24, FIM_ESCADA_U - 0.04, PISO_SUPERIOR, PISO_SUPERIOR + 1.18, oCorrimao - 0.1, oCorrimao + 0.1, madeira);
  c.caixa(ESCADA.inicioFuroU, FIM_ESCADA_U - 0.04, PISO_SUPERIOR + 0.95, PISO_SUPERIOR + 1.07, oCorrimao - 0.08, oCorrimao + 0.08, madeira);
  c.caixa(ESCADA.inicioFuroU, FIM_ESCADA_U - 0.04, PISO_SUPERIOR + 0.48, PISO_SUPERIOR + 0.55, oCorrimao - 0.04, oCorrimao + 0.04, madeira);
  const corrimao = new THREE.BoxGeometry(Math.hypot(PISO_SUPERIOR, ESCADA.comprimento), 0.09, 0.09);
  corrimao.rotateZ(Math.atan2(PISO_SUPERIOR, ESCADA.comprimento));
  corrimao.translate(ESCADA.inicioU + ESCADA.comprimento / 2, PISO_SUPERIOR / 2 + 0.95, -(FIM_SALAS - 0.08));
  c.adicionar(corrimao, fixo(MAT.MADEIRA, ZONA.SALA_INF));
  for (let u = ESCADA.inicioU + 1.2; u < FIM_ESCADA_U; u += 3.2) {
    const altura = ((u - ESCADA.inicioU) / ESCADA.comprimento) * PISO_SUPERIOR + 0.95;
    c.caixa(u - 0.05, u + 0.05, altura - 0.05, altura + 0.04, FIM_SALAS - 0.08, FIM_SALAS, fixo(MAT.MADEIRA, ZONA.SALA_INF));
  }
  return c.geometria();
}

/** Guarda-corpo reto de u0 a u1 na profundidade o, com balaústres, corrimão e travessa. */
function guardaCorpo(c, u0, u1, y, o, classificar) {
  const vaos = Math.max(1, Math.round((u1 - u0) / 1.1));
  for (let i = 0; i <= vaos; i++) {
    const u = u0 + ((u1 - u0) * i) / vaos;
    c.caixa(u - 0.06, u + 0.06, y, y + 1.0, o - 0.06, o + 0.06, classificar);
  }
  c.caixa(u0 - 0.06, u1 + 0.06, y + 0.95, y + 1.07, o - 0.08, o + 0.08, classificar);
  c.caixa(u0, u1, y + 0.48, y + 0.55, o - 0.04, o + 0.04, classificar);
}

/**
 * Segundo lance da sala de escada (variante B/A nas salas, G na galeria):
 * degraus maciços do andar superior até o piso do nível de cima, corrimão
 * do lado aberto, o forro da faixa com o furo e o revestimento do furo
 * até o piso de cima. Ocupa as três baias da sala de escada.
 */
function criarEscadaSuperior(variante) {
  const c = criarConstrutorModulo();
  const naGaleria = variante.anel === "galeria";
  const zona = naGaleria ? ZONA.GALERIA_SUP : ZONA.SALA_SUP;
  const { inicioU, comprimento, degraus, meia, furoU0, furoU1, meiaFuro, topo } = ESCADA_SUPERIOR;
  const o0 = variante.oc - meia;
  const o1 = variante.oc + meia;
  const pisada = comprimento / degraus;
  const espelho = topo / degraus;
  const pedra = porNormal({
    cima: { material: MAT.ARENITO, zona },
    lados: { material: MAT.PEDRA_ESCURA, zona },
  });
  for (let i = 0; i < degraus; i++) {
    const u1 = inicioU - i * pisada;
    const alto = PISO_SUPERIOR + (i + 1) * espelho;
    c.caixa(u1 - pisada, u1, PISO_SUPERIOR, alto, o0, o1, pedra);
    c.caixa(u1 - pisada - 0.05, u1 - pisada + 0.06, alto - 0.05, alto, o0, o1 + 0.05, pedra);
  }

  const madeira = fixo(MAT.MADEIRA, zona);
  const lados = naGaleria ? [-1, 1] : variante.oc > 10 ? [-1] : [1];
  const inclinacao = Math.atan2(topo, comprimento);
  for (const lado of lados) {
    const o = variante.oc + lado * (meia + 0.1);
    const corrimao = new THREE.BoxGeometry(Math.hypot(topo, comprimento), 0.09, 0.09);
    corrimao.rotateZ(-inclinacao);
    corrimao.translate(inicioU - comprimento / 2, PISO_SUPERIOR + topo / 2 + 0.95, -o);
    c.adicionar(corrimao, madeira);
    for (let u = inicioU - 0.3; u > inicioU - comprimento; u -= 1.6) {
      const degrau = PISO_SUPERIOR + (Math.floor((inicioU - u) / pisada) + 1) * espelho;
      const alto = PISO_SUPERIOR + ((inicioU - u + 0.15) / comprimento) * topo + 0.95;
      c.caixa(u - 0.035, u + 0.035, degrau, alto, o - 0.03, o + 0.03, madeira);
    }
  }

  const [f0, f1] = naGaleria ? [ESPESSURA_FACHADA, FIM_GALERIA] : [FIM_PAREDE_INTERNA, FIM_SALAS];
  const furo = { u0: furoU0, u1: furoU1, o0: variante.oc - meiaFuro, o1: variante.oc + meiaFuro };
  forro(c, -3 * MEIA_BAIA, 3 * MEIA_BAIA, f0, f1, zona, furo);
  const revestimento = fixo(MAT.REBOCO, zona);
  const fundoPiso = topo + PISO_SUPERIOR - 0.4;
  for (const o of [furo.o0 - 0.075, furo.o1 + 0.075]) {
    c.caixa(furo.u0 - 0.15, furo.u1 + 0.15, FUNDO_TETO, fundoPiso, o - 0.075, o + 0.075, revestimento);
  }
  for (const u of [furo.u0 - 0.075, furo.u1 + 0.075]) {
    c.caixa(u - 0.075, u + 0.075, FUNDO_TETO, fundoPiso, furo.o0, furo.o1, revestimento);
  }
  return c.geometria();
}

/**
 * Módulo único da chegada de um lance no piso deste nível: o chão das
 * baias tocadas com o furo recortado e o guarda-corpo em volta dele, aberto
 * do lado -u (por onde se sai do lance). Referencial centrado no furo.
 */
export function criarModuloChegada(chegada) {
  const c = criarConstrutorModulo();
  const { uIni, uFim, faixa, o, meiaU, meiaO, naGaleria } = chegada;
  const zona = naGaleria ? ZONA.GALERIA_INF : ZONA.SALA_INF;
  const piso = fixo(MAT.PISO, zona);
  const [p0, p1] = faixa;
  const fo0 = Math.max(p0, o - meiaO);
  const fo1 = Math.min(p1, o + meiaO);
  const pedacos = [
    [uIni, -meiaU, p0, p1],
    [meiaU, uFim, p0, p1],
    [-meiaU, meiaU, p0, fo0],
    [-meiaU, meiaU, fo1, p1],
  ];
  for (const [a, b, q0, q1] of pedacos) {
    if (b - a > 0.01 && q1 - q0 > 0.01) c.caixa(a, b, -0.4, 0, q0, q1, piso);
  }
  const madeira = fixo(MAT.MADEIRA, zona);
  for (const lado of [-1, 1]) guardaCorpo(c, -meiaU + 0.3, meiaU + 0.1, 0, o + lado * (meiaO + 0.08), madeira);
  const balaustres = Math.max(1, Math.round((2 * meiaO) / 1.1));
  for (let i = 0; i <= balaustres; i++) {
    const oi = o - meiaO + (2 * meiaO * i) / balaustres;
    c.caixa(meiaU + 0.04, meiaU + 0.16, 0, 1.0, oi - 0.06, oi + 0.06, madeira);
  }
  c.caixa(meiaU + 0.02, meiaU + 0.18, 0.95, 1.07, o - meiaO - 0.08, o + meiaO + 0.08, madeira);
  return c.geometria();
}

/** Cria todas as geometrias de módulo usadas pelo LOD0. */
export function criarModulos() {
  return {
    fachadaArcada: criarFachadaInferior(true),
    fachadaCega: criarFachadaInferior(false),
    fachadaSuperior: criarFachadaSuperior(),
    galeria: criarGaleria(true),
    galeriaSemPiso: criarGaleria(false),
    teto: criarTeto(),
    tetoSemGaleria: criarTeto("galeria"),
    tetoSemSalas: criarTeto("salas"),
    internaInferiorPorta: criarParedeInternaInferior(true),
    internaInferiorLisa: criarParedeInternaInferior(false),
    internaSuperiorPorta: criarParedeInternaSuperior(true),
    internaSuperiorLisa: criarParedeInternaSuperior(false),
    pisoSala: criarPisoSala(0),
    pisoSalaSemChao: criarPisoSala(0, false),
    pisoSalaFuro: criarPisoSala(1),
    pisoSalaFuroParcial: criarPisoSala(2),
    fundo: criarParedeFundo(),
    divisoriaInferiorPorta: criarDivisoria(false, true),
    divisoriaInferiorLisa: criarDivisoria(false, false),
    divisoriaSuperiorPorta: criarDivisoria(true, true),
    divisoriaSuperiorLisa: criarDivisoria(true, false),
    escada: criarEscada(),
    escadaSuperiorB: criarEscadaSuperior(VARIANTE_SUBIDA.B),
    escadaSuperiorA: criarEscadaSuperior(VARIANTE_SUBIDA.A),
    escadaSuperiorG: criarEscadaSuperior(VARIANTE_SUBIDA.G),
  };
}
