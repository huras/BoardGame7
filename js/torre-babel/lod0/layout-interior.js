import {
  ALTURA_NIVEL,
  VOLTA,
  ANGULO_PORTAO_BABEL,
  raioNivel,
  hash,
  distanciaAngular,
  baiasDoNivel,
  zonaPortao,
  arcoBaixoAceso,
  janelaAltaAcesa,
  escadasDoNivel,
  chegadasDoNivel,
  DESTINO_SUBIDA,
} from "../geometria-babel.js";
import {
  LARGURA_BAIA,
  ESPESSURA_FACHADA,
  FIM_GALERIA,
  FIM_PAREDE_INTERNA,
  FIM_SALAS,
  PISO_SUPERIOR,
  ESCADA,
  ESCADA_SUPERIOR,
  ALTURA_LUMINARIA,
  U_ARANDELA,
  O_ARANDELA,
} from "./medidas.js";

export const SALA = {
  OFICINA: 0,
  DEPOSITO: 1,
  DORMITORIO: 2,
  ESCADA: 3,
  INACABADA: 4,
  SALAO: 5,
  PATAMAR: 6,
  /** Caserna da Guarda da Torre: beliches e armaria (uma por nível). */
  CASERNA: 7,
  /** Quartel-general da Guarda: sala do comandante com a mesa de mapas. */
  QUARTEL: 8,
  /** Sala térrea onde desemboca o segundo lance da escada do nível de baixo. */
  CHEGADA: 9,
};
const CHANCE_LUZ_SALA = [0.75, 0.45, 0.55, 0.9, 0.15, 1, 0.55, 1, 1, 0.9];

/** De quantos em quantos níveis a Guarda mantém um quartel-general. */
export const INTERVALO_QUARTEL = 8;
/** Quanto o colchão de cima do beliche fica acima do de baixo. */
export const ANDAR_BELICHE = 1.06;

export function temQuartel(idx) {
  return idx % INTERVALO_QUARTEL === 0;
}

export const ADERECO = {
  CAIXOTE: 0,
  ANFORA: 1,
  SACO: 2,
  MESA: 3,
  BANCADA: 4,
  CAMA: 5,
  TIJOLOS: 6,
  BANCO: 7,
  CESTO: 8,
  ESCADA_MAO: 9,
  ENTULHO: 10,
  BELICHE: 11,
  SUPORTE_LANCAS: 12,
  ESTANDARTE: 13,
  MESA_MAPA: 14,
};

/** Dimensões nominais [ao longo da fachada, radial, altura] de cada adereço, em metros. */
export const DIMENSOES_ADERECO = [
  [1.0, 0.8, 0.8],
  [0.55, 0.55, 1.08],
  [0.72, 0.62, 0.55],
  [2.2, 0.9, 0.86],
  [2.4, 0.9, 0.95],
  [0.95, 2.0, 0.5],
  [1.24, 0.92, 0.75],
  [1.8, 0.4, 0.46],
  [0.62, 0.62, 0.5],
  [0.62, 0.9, 3.9],
  [1.8, 1.5, 0.75],
  [0.95, 2.0, 1.9],
  [2.2, 0.6, 2.5],
  [1.4, 0.2, 4.6],
  [2.8, 1.4, 0.9],
];
/** Adereços que bloqueiam a passagem (escada de mão e estandarte ficam encostados na parede). */
export const ADERECO_SOLIDO = [true, true, true, true, true, true, true, true, true, false, true, true, true, false, true];

export const LUZ = { ARANDELA: 0, SUSPENSA: 1, BRASEIRO: 2 };
const COR_CHAMA = [1.0, 0.52, 0.2];
const COR_BRASA = [1.0, 0.42, 0.14];

const cache = new Map();
const LIMITE_CACHE = 48;

/**
 * Layout procedural e determinístico do interior de um nível: galerias,
 * salas de 1 a 3 baias com funções distintas, escadas entre os andares,
 * portas, luminárias, móveis e postos de trabalho.
 */
export function layoutInterior(idx) {
  let layout = cache.get(idx);
  if (layout) return layout;
  layout = gerarLayout(idx);
  if (cache.size >= LIMITE_CACHE) cache.delete(cache.keys().next().value);
  cache.set(idx, layout);
  return layout;
}

function sortearTipoSala(h, nb) {
  if (nb >= 3 && h < 0.22) return SALA.SALAO;
  const t = nb >= 3 ? (h - 0.22) / 0.78 : h;
  if (t < 0.32) return SALA.OFICINA;
  if (t < 0.62) return SALA.DEPOSITO;
  if (t < 0.84) return SALA.DORMITORIO;
  return SALA.INACABADA;
}

function sortearTipoSalaSuperior(h) {
  if (h < 0.3) return SALA.DORMITORIO;
  if (h < 0.58) return SALA.DEPOSITO;
  if (h < 0.86) return SALA.OFICINA;
  return SALA.INACABADA;
}

function gerarLayout(idx) {
  const s = idx + 1;
  const r = raioNivel(idx);
  const { n, passo, giro } = baiasDoNivel(idx);
  const zp = zonaPortao(idx, r);
  const layout = {
    idx,
    r,
    y0: idx * ALTURA_NIVEL,
    n,
    passo,
    giro,
    radPorMetro: passo / LARGURA_BAIA,
    baias: [],
    salasInf: [],
    salasSup: [],
    escadas: [],
    chegadas: [],
    lampadas: [],
    aderecos: [],
    aderecosPorBaia: [],
    trabalhadores: [],
    convivas: [],
    dormentes: [],
    assentosGaleria: [],
    sentinelas: [],
    guardasDormindo: [],
    comando: [],
    caserna: -1,
    quartel: -1,
  };

  for (let k = 0; k < n; k++) {
    const theta = giro + (k + 0.5) * passo;
    const cega = zp > 0 && distanciaAngular(theta, ANGULO_PORTAO_BABEL) < zp;
    layout.baias.push({
      k,
      theta,
      cega,
      salaInf: -1,
      salaSup: -1,
      inicioSala: false,
      fimSala: false,
      portaInf: false,
      portaSup: false,
      luzGalInf: -1,
      luzGalSup: -1,
      escada: null,
      furo: 0,
      subida: null,
      chegadaGaleria: false,
      chegadaSala: false,
    });
    layout.aderecosPorBaia.push([]);
  }

  for (const baia of layout.baias) {
    if (baia.cega) continue;
    const thetaArandela = baia.theta + U_ARANDELA * layout.radPorMetro;
    if (arcoBaixoAceso(idx, baia.k)) {
      baia.luzGalInf = adicionarLampada(layout, LUZ.ARANDELA, thetaArandela, O_ARANDELA, ALTURA_LUMINARIA.galeriaInferior, 5.5, COR_CHAMA, 1);
    }
    if (janelaAltaAcesa(idx, baia.k, 0) || janelaAltaAcesa(idx, baia.k, 1)) {
      baia.luzGalSup = adicionarLampada(layout, LUZ.ARANDELA, thetaArandela, O_ARANDELA, ALTURA_LUMINARIA.galeriaSuperior, 5.0, COR_CHAMA, 3);
    }
  }

  marcarChegadas(layout);
  dividirEmSalas(layout, s);
  aquartelarGuarda(layout, s);
  for (let i = 0; i < layout.salasInf.length; i++) {
    iluminarSala(layout, layout.salasInf[i], hash(s, 1230 + i));
    iluminarSala(layout, layout.salasSup[i], hash(s, 1250 + i));
  }
  for (const sala of layout.salasInf) mobiliar(layout, sala, s);
  for (const sala of layout.salasSup) mobiliar(layout, sala, s);
  mobiliarGalerias(layout, s);
  postarSentinelas(layout);
  return layout;
}

/**
 * Aposentos da Guarda da Torre: uma sala térrea de 2+ baias vira caserna
 * (com o dormitório da guarda logo acima) e, a cada INTERVALO_QUARTEL
 * níveis, outra de preferência com 3 baias vira o quartel-general.
 */
function aquartelarGuarda(layout, s) {
  const candidatas = layout.salasInf.filter((sala) => sala.tipo !== SALA.ESCADA && sala.tipo !== SALA.CHEGADA && sala.nb >= 2);
  if (!candidatas.length) return;
  const caserna = candidatas[Math.floor(hash(s, 1290) * candidatas.length)];
  caserna.tipo = SALA.CASERNA;
  layout.caserna = caserna.indice;
  const acima = layout.salasSup[caserna.indice];
  acima.tipo = SALA.DORMITORIO;
  acima.daGuarda = true;

  if (!temQuartel(layout.idx)) return;
  const restantes = candidatas.filter((sala) => sala !== caserna);
  if (!restantes.length) return;
  const grandes = restantes.filter((sala) => sala.nb >= 3);
  const opcoes = grandes.length ? grandes : restantes;
  const quartel = opcoes[Math.floor(hash(s, 1291) * opcoes.length)];
  quartel.tipo = SALA.QUARTEL;
  layout.quartel = quartel.indice;
}

/** Profundidade das sentinelas na galeria, encostadas na parede interna ao lado das portas. */
const O_SENTINELA = FIM_GALERIA - 0.55;
const AFASTAMENTO_PORTA = 1.75;

/** Par de sentinelas ladeando a porta da caserna e do quartel; uma ao pé de cada escada. */
function postarSentinelas(layout) {
  const { baias, radPorMetro } = layout;
  for (const indice of [layout.quartel, layout.caserna]) {
    if (indice < 0) continue;
    const sala = layout.salasInf[indice];
    const theta = baias[sala.baiaPorta].theta;
    for (const lado of [-1, 1]) {
      layout.sentinelas.push({
        theta: theta + lado * AFASTAMENTO_PORTA * radPorMetro,
        o: O_SENTINELA,
        giro: 0,
        semente: hash(sala.semente, 3900 + lado),
      });
    }
  }
  for (const escada of layout.escadas) {
    const theta = baias[escada.k0].theta;
    layout.sentinelas.push({
      theta: theta + AFASTAMENTO_PORTA * radPorMetro,
      o: O_SENTINELA,
      giro: 0,
      semente: hash(layout.idx + 1, 3950 + escada.k0),
    });
  }
}

function adicionarLampada(layout, tipo, theta, o, y, intensidade, cor, zona) {
  layout.lampadas.push({ tipo, theta, o, y, intensidade, cor, zona, semente: hash(layout.idx + 1, 4000 + layout.lampadas.length) });
  return layout.lampadas.length - 1;
}

/** Diferença angular com sinal, em (-π, π]. */
function deltaAngular(a, b) {
  let d = (a - b) % VOLTA;
  if (d > Math.PI) d -= VOLTA;
  if (d <= -Math.PI) d += VOLTA;
  return d;
}

/**
 * Furos dos lances que sobem do nível de baixo: marca as baias tocadas
 * (galeria sem piso ou sala de chegada) e guarda o que o módulo único de
 * chegada precisa, no referencial reto centrado no furo.
 */
function marcarChegadas(layout) {
  const { n, baias, passo, giro, radPorMetro } = layout;
  const margem = 0.8 * radPorMetro;
  chegadasDoNivel(layout.idx).forEach((c, i) => {
    const naGaleria = c.destino === DESTINO_SUBIDA.GALERIA;
    const k0 = baiaDoAngulo(layout, c.theta - c.meiaAng - margem);
    const k1 = baiaDoAngulo(layout, c.theta + c.meiaAng + margem);
    const ks = [];
    for (let k = k0; ; k = (k + 1) % n) {
      ks.push(k);
      if (k === k1 || ks.length >= n) break;
    }
    for (const k of ks) {
      if (naGaleria) baias[k].chegadaGaleria = true;
      else baias[k].chegadaSala = true;
    }
    const uIni = deltaAngular(giro + k0 * passo, c.theta) / radPorMetro;
    layout.chegadas.push({
      nome: `chegada-${layout.idx}-${i}`,
      theta: c.theta,
      o: c.o,
      naGaleria,
      ks,
      meiaU: c.meiaAng / radPorMetro,
      meiaO: ESCADA_SUPERIOR.meiaFuro,
      uIni,
      uFim: uIni + ks.length * LARGURA_BAIA,
      faixa: naGaleria ? [ESPESSURA_FACHADA, FIM_GALERIA] : [FIM_PAREDE_INTERNA, FIM_SALAS],
    });
  });
}

/**
 * Salas de 1 a 3 baias em volta do nível. As salas de escada (posições
 * fixas de `escadasDoNivel`) e as de chegada vêm primeiro; o resto é sorteado.
 */
function dividirEmSalas(layout, s) {
  const { n, baias, passo, giro } = layout;
  const forcadas = new Map();
  const ocupada = new Array(n).fill(false);
  const forcar = (k0, nb, dados) => {
    for (let b = 0; b < nb; b++) if (ocupada[(k0 + b) % n]) return;
    for (let b = 0; b < nb; b++) ocupada[(k0 + b) % n] = true;
    forcadas.set(k0, { nb, ...dados });
  };
  for (const e of escadasDoNivel(layout.idx)) forcar(e.k0, ESCADA.baias, { tipo: SALA.ESCADA, subida: e });
  for (const c of layout.chegadas) {
    if (!c.naGaleria) forcar(c.ks[0], c.ks.length, { tipo: SALA.CHEGADA });
  }
  const inicio = forcadas.size ? forcadas.keys().next().value : Math.floor(hash(s, 1100) * n);
  let k = 0;
  let i = 0;
  while (k < n) {
    const kk = (inicio + k) % n;
    const forcada = forcadas.get(kk);
    let tipo;
    let nb;
    if (forcada) {
      tipo = forcada.tipo;
      nb = forcada.nb;
    } else {
      let livres = 0;
      while (livres < 3 && k + livres < n && !ocupada[(inicio + k + livres) % n]) livres++;
      nb = Math.max(1, Math.min(livres, 1 + Math.floor(hash(s, 1130 + i) * 3)));
      tipo = sortearTipoSala(hash(s, 1150 + i), nb);
    }
    const k0 = kk;
    const a0 = giro + k0 * passo;
    const a1 = a0 + nb * passo;
    const inferior = {
      indice: layout.salasInf.length,
      k0,
      nb,
      tipo,
      a0,
      a1,
      andar: 0,
      luzes: [],
      portaDivisoria: hash(s, 1210 + i) < 0.42,
      semente: s * 1000 + i * 2,
    };
    const superior = {
      indice: layout.salasSup.length,
      k0,
      nb,
      tipo: tipo === SALA.ESCADA ? SALA.PATAMAR : sortearTipoSalaSuperior(hash(s, 1170 + i)),
      a0,
      a1,
      andar: 1,
      luzes: [],
      portaDivisoria: hash(s, 1220 + i) < 0.36,
      semente: s * 1000 + i * 2 + 1,
    };
    layout.salasInf.push(inferior);
    layout.salasSup.push(superior);

    let escada = null;
    if (tipo === SALA.ESCADA) {
      const subida = forcada.subida;
      escada = {
        theta: a0 + 1.5 * passo,
        k0,
        sala: inferior.indice,
        variante: subida.variante,
        destino: subida.destino,
      };
      layout.escadas.push(escada);
    }
    for (let b = 0; b < nb; b++) {
      const baia = baias[(k0 + b) % n];
      baia.salaInf = inferior.indice;
      baia.salaSup = superior.indice;
      baia.inicioSala = b === 0;
      baia.fimSala = b === nb - 1;
      if (escada) {
        baia.escada = escada;
        baia.furo = b < ESCADA.baias - 1 ? 1 : 2;
        if (escada.variante) baia.subida = escada;
      }
    }

    const portaInf = tipo === SALA.ESCADA ? 0 : Math.floor(hash(s, 1180 + i) * nb);
    baias[(k0 + portaInf) % n].portaInf = true;
    inferior.baiaPorta = (k0 + portaInf) % n;
    if (tipo === SALA.SALAO) baias[(k0 + (portaInf === 0 ? nb - 1 : 0)) % n].portaInf = true;
    const lanceNasSalas = escada && escada.variante && escada.variante.anel === "salas";
    const portaSup =
      superior.tipo === SALA.PATAMAR ? (lanceNasSalas ? 0 : nb - 1) : Math.floor(hash(s, 1190 + i) * nb);
    baias[(k0 + portaSup) % n].portaSup = true;

    k += nb;
    i++;
  }
}

function iluminarSala(layout, sala, h) {
  if (h >= CHANCE_LUZ_SALA[sala.tipo]) return;
  const superior = sala.andar === 1;
  const zona = superior ? 4 : 2;
  const meio = (sala.a0 + sala.a1) / 2;
  const span = sala.a1 - sala.a0;
  if (sala.tipo === SALA.SALAO) {
    for (const f of [1 / 3, 2 / 3]) {
      sala.luzes.push(adicionarLampada(layout, LUZ.BRASEIRO, sala.a0 + span * f, 14.4, (superior ? PISO_SUPERIOR : 0) + 1.05, 9, COR_BRASA, zona));
    }
    return;
  }
  const yLuz = superior ? ALTURA_LUMINARIA.salaSuperior : ALTURA_LUMINARIA.salaInferior;
  if (sala.tipo === SALA.ESCADA || sala.tipo === SALA.PATAMAR || sala.tipo === SALA.CHEGADA) {
    sala.luzes.push(adicionarLampada(layout, LUZ.SUSPENSA, meio, 10.2, yLuz, 7, COR_CHAMA, zona));
    return;
  }
  if (sala.nb >= 3) {
    for (const f of [0.27, 0.73]) {
      sala.luzes.push(adicionarLampada(layout, LUZ.SUSPENSA, sala.a0 + span * f, 11.6, yLuz, 6.5, COR_CHAMA, zona));
    }
    return;
  }
  sala.luzes.push(adicionarLampada(layout, LUZ.SUSPENSA, meio, 11.6, yLuz, 7, COR_CHAMA, zona));
}

function baiaDoAngulo(layout, theta) {
  let t = (theta - layout.giro) / layout.passo;
  t -= Math.floor(t / layout.n) * layout.n;
  return Math.min(layout.n - 1, Math.floor(t));
}

function adicionarAdereco(layout, tipo, theta, o, y, giro = 0, escala = 1) {
  const k = baiaDoAngulo(layout, theta);
  const adereco = { tipo, theta, o, y, giro, escala, k };
  layout.aderecos.push(adereco);
  if (ADERECO_SOLIDO[tipo]) layout.aderecosPorBaia[k].push(adereco);
  return adereco;
}

function mobiliar(layout, sala, semente) {
  const superior = sala.andar === 1;
  const yPiso = superior ? PISO_SUPERIOR : 0;
  const comp = sala.nb * LARGURA_BAIA;
  let q = 0;
  const h = () => hash(sala.semente, 3000 + q++);
  const angulo = (sm) => sala.a0 + sm * layout.radPorMetro;
  const colocar = (tipo, sm, o, giro = 0, escala = 1, y = yPiso) =>
    adicionarAdereco(layout, tipo, angulo(sm), o, y, giro, escala);
  const junto = (tipo, escala = 1) => FIM_SALAS - (DIMENSOES_ADERECO[tipo][1] * escala) / 2 - 0.12;

  switch (sala.tipo) {
    case SALA.DEPOSITO: {
      let sm = 1.0;
      while (sm < comp - 1.0) {
        const t = h();
        const tipo = t < 0.55 ? ADERECO.CAIXOTE : t < 0.82 ? ADERECO.ANFORA : ADERECO.SACO;
        const [du, , alto] = DIMENSOES_ADERECO[tipo];
        if (sm + du > comp - 1.0) break;
        const centro = sm + du / 2;
        colocar(tipo, centro, junto(tipo), (h() - 0.5) * 0.18);
        if (tipo === ADERECO.CAIXOTE && h() < 0.5) {
          colocar(ADERECO.CAIXOTE, centro + (h() - 0.5) * 0.12, junto(tipo), (h() - 0.5) * 0.3, 0.86, yPiso + alto);
        }
        if (tipo === ADERECO.ANFORA && h() < 0.6) {
          colocar(ADERECO.ANFORA, centro + (h() - 0.5) * 0.2, junto(tipo) - 0.62, h() * VOLTA, 0.9);
        }
        sm += du + 0.15 + h() * 0.55;
      }
      if (comp > 10) {
        for (let m = 0; m < 3; m++) {
          if (h() < 0.55) colocar(ADERECO.SACO, comp * (0.25 + m * 0.25), 12.2, h() * VOLTA, 0.9 + h() * 0.2);
        }
      }
      break;
    }
    case SALA.OFICINA: {
      const centro = comp / 2 + (h() - 0.5) * (comp - 8) * 0.5;
      colocar(ADERECO.BANCADA, centro, junto(ADERECO.BANCADA));
      layout.trabalhadores.push({
        theta: angulo(centro + (h() - 0.5) * 0.8),
        o: FIM_SALAS - 0.12 - DIMENSOES_ADERECO[ADERECO.BANCADA][1] - 0.5,
        y: yPiso,
        semente: h(),
      });
      colocar(ADERECO.TIJOLOS, 1.75, junto(ADERECO.TIJOLOS), (h() - 0.5) * 0.1);
      if (h() < 0.6) colocar(ADERECO.TIJOLOS, 1.75, junto(ADERECO.TIJOLOS), (h() - 0.5) * 0.2, 0.9, yPiso + 0.75);
      colocar(ADERECO.ANFORA, comp - 1.3, junto(ADERECO.ANFORA), h() * VOLTA);
      colocar(ADERECO.CESTO, comp - 2.2, junto(ADERECO.CESTO), h() * VOLTA);
      if (comp >= 16) {
        const outro = centro < comp / 2 ? comp - 5 : 5;
        colocar(ADERECO.BANCADA, outro, junto(ADERECO.BANCADA));
        layout.trabalhadores.push({
          theta: angulo(outro),
          o: FIM_SALAS - 0.12 - DIMENSOES_ADERECO[ADERECO.BANCADA][1] - 0.5,
          y: yPiso,
          semente: h(),
        });
      }
      break;
    }
    case SALA.DORMITORIO: {
      let sm = 1.4;
      let cama = 0;
      while (sm < comp - 1.2) {
        const giro = (h() - 0.5) * 0.08;
        colocar(ADERECO.CAMA, sm, junto(ADERECO.CAMA), giro);
        const sorte = hash(sala.semente, 3800 + cama++);
        if (sorte < 0.4) {
          const destino = sala.daGuarda ? layout.guardasDormindo : layout.dormentes;
          destino.push({ theta: angulo(sm), o: junto(ADERECO.CAMA), y: yPiso, andar: 0, giro, semente: sorte / 0.4 });
        }
        sm += 1.55 + h() * 0.3;
      }
      colocar(ADERECO.CESTO, comp - 0.9, 12.6, h() * VOLTA, 0.9);
      break;
    }
    case SALA.SALAO: {
      const passoMesa = 2.3;
      const mesas = Math.floor((comp - 6) / passoMesa);
      const inicioMesas = (comp - mesas * passoMesa) / 2;
      for (let m = 0; m < mesas; m++) {
        const sm = inicioMesas + (m + 0.5) * passoMesa;
        colocar(ADERECO.MESA, sm, 11.8);
        colocar(ADERECO.BANCO, sm, 11.8 - 0.88);
        colocar(ADERECO.BANCO, sm, 11.8 + 0.88);
        if (h() < 0.5) colocar(ADERECO.ANFORA, sm + (h() - 0.5), 11.8, h() * VOLTA, 0.42, yPiso + 0.86);
        for (const lado of [-1, 1]) {
          for (const du of [-0.5, 0.5]) {
            const sorte = hash(sala.semente, 3600 + m * 8 + (lado + 1) * 2 + (du > 0 ? 1 : 0));
            if (sorte < 0.62) {
              layout.convivas.push({
                theta: angulo(sm + du + (sorte - 0.3) * 0.2),
                o: 11.8 + lado * (0.88 + 0.06),
                y: yPiso,
                lado,
                semente: hash(sala.semente, 3700 + m * 8 + (lado + 1) * 2 + (du > 0 ? 1 : 0)),
              });
            }
          }
        }
      }
      break;
    }
    case SALA.CASERNA: {
      const fimBeliches = comp * 0.62;
      let sm = 1.3;
      let leito = 0;
      while (sm < fimBeliches) {
        const giro = (h() - 0.5) * 0.04;
        const o = junto(ADERECO.BELICHE);
        colocar(ADERECO.BELICHE, sm, o, giro);
        for (const andar of [0, 1]) {
          const sorte = hash(sala.semente, 4000 + leito++);
          if (sorte < (andar ? 0.3 : 0.45)) {
            layout.guardasDormindo.push({ theta: angulo(sm), o, y: yPiso + andar * ANDAR_BELICHE, andar, giro, semente: sorte });
          }
        }
        sm += 1.45;
      }
      const meiaArmaria = DIMENSOES_ADERECO[ADERECO.SUPORTE_LANCAS][0] / 2;
      for (let su = fimBeliches + 0.6 + meiaArmaria; su + meiaArmaria < comp - 1.6; su += meiaArmaria * 2 + 0.3) {
        colocar(ADERECO.SUPORTE_LANCAS, su, junto(ADERECO.SUPORTE_LANCAS));
      }
      colocar(ADERECO.ESTANDARTE, comp - 0.9, FIM_SALAS - 0.12, 0, 0.8);
      const mesa = comp * 0.78;
      colocar(ADERECO.MESA, mesa, 11.0);
      colocar(ADERECO.BANCO, mesa, 11.0 - 0.88);
      colocar(ADERECO.BANCO, mesa, 11.0 + 0.88);
      colocar(ADERECO.CAIXOTE, comp * 0.66, 11.2, (h() - 0.5) * 0.2);
      colocar(ADERECO.ANFORA, mesa + 0.4, 11.0, h() * VOLTA, 0.42, yPiso + 0.86);
      break;
    }
    case SALA.QUARTEL: {
      const centro = comp / 2;
      const oMesa = 11.4;
      const meiaMesa = DIMENSOES_ADERECO[ADERECO.MESA_MAPA][0] / 2;
      colocar(ADERECO.MESA_MAPA, centro, oMesa);
      colocar(ADERECO.ESTANDARTE, centro, FIM_SALAS - 0.12);
      for (const lado of [-1, 1]) {
        colocar(ADERECO.BANCO, centro, oMesa + lado * 1.12, 0, 1);
        for (const du of [-0.7, 0.7]) {
          const sorte = hash(sala.semente, 4100 + (lado + 1) * 2 + (du > 0 ? 1 : 0));
          if (sorte < 0.7) {
            layout.comando.push({
              theta: angulo(centro + du),
              o: oMesa + lado * 1.18,
              y: yPiso,
              giro: lado < 0 ? Math.PI : 0,
              semente: hash(sala.semente, 4200 + (lado + 1) * 2 + (du > 0 ? 1 : 0)),
              comandante: false,
            });
          }
        }
      }
      const cabeceira = centro - meiaMesa - 0.55;
      colocar(ADERECO.BANCO, cabeceira, oMesa, Math.PI / 2);
      layout.comando.push({
        theta: angulo(cabeceira - 0.06),
        o: oMesa,
        y: yPiso,
        giro: Math.PI / 2,
        semente: hash(sala.semente, 4300),
        comandante: true,
      });
      colocar(ADERECO.SUPORTE_LANCAS, 1.8, junto(ADERECO.SUPORTE_LANCAS));
      colocar(ADERECO.SUPORTE_LANCAS, comp - 1.8, junto(ADERECO.SUPORTE_LANCAS));
      colocar(ADERECO.CAIXOTE, comp - 1.3, 13.6, (h() - 0.5) * 0.2);
      colocar(ADERECO.CAIXOTE, 1.3, 13.6, (h() - 0.5) * 0.2);
      if (comp >= 20) {
        colocar(ADERECO.ESTANDARTE, comp * 0.18, FIM_SALAS - 0.12, 0, 0.8);
        colocar(ADERECO.ESTANDARTE, comp * 0.82, FIM_SALAS - 0.12, 0, 0.8);
      }
      break;
    }
    case SALA.INACABADA: {
      colocar(ADERECO.ENTULHO, comp * (0.25 + h() * 0.2), 13.4, h() < 0.5 ? 0 : Math.PI);
      colocar(ADERECO.TIJOLOS, comp * 0.68, junto(ADERECO.TIJOLOS));
      colocar(ADERECO.TIJOLOS, comp * 0.68 + 1.4, junto(ADERECO.TIJOLOS), 0.05, 0.9);
      colocar(ADERECO.ESCADA_MAO, comp * 0.84, FIM_SALAS - 0.5);
      if (h() < 0.6) colocar(ADERECO.SACO, comp * 0.15 + 0.6, 14.6, h() * VOLTA);
      break;
    }
    case SALA.ESCADA: {
      colocar(ADERECO.CAIXOTE, comp - 1.4, junto(ADERECO.CAIXOTE));
      colocar(ADERECO.ANFORA, comp - 2.6, junto(ADERECO.ANFORA), h() * VOLTA);
      if (h() < 0.6) colocar(ADERECO.CAIXOTE, comp - 1.4, junto(ADERECO.CAIXOTE), 0.12, 0.85, yPiso + 0.8);
      break;
    }
    case SALA.PATAMAR: {
      colocar(ADERECO.CAIXOTE, comp - 1.3, junto(ADERECO.CAIXOTE), (h() - 0.5) * 0.2);
      if (h() < 0.5) colocar(ADERECO.SACO, comp - 2.4, junto(ADERECO.SACO), h() * VOLTA);
      break;
    }
    default:
      break;
  }
}

function mobiliarGalerias(layout, s) {
  const { radPorMetro } = layout;
  for (const baia of layout.baias) {
    const k = baia.k;
    const lanceNaGaleria = baia.subida && baia.subida.variante.anel === "galeria";
    const h = baia.chegadaGaleria ? 1 : hash(s, 1400 + k);
    const em = (u) => baia.theta + u * radPorMetro;
    if (h < 0.28) {
      adicionarAdereco(layout, ADERECO.ANFORA, em(2.75), ESPESSURA_FACHADA + 0.5, 0, hash(s, 1410 + k) * VOLTA);
      if (hash(s, 1420 + k) < 0.6) {
        adicionarAdereco(layout, ADERECO.ANFORA, em(3.3), ESPESSURA_FACHADA + 0.45, 0, hash(s, 1430 + k) * VOLTA, 0.85);
      }
    } else if (h < 0.46) {
      adicionarAdereco(layout, ADERECO.BANCO, em(-2.55), FIM_GALERIA - 0.26, 0);
      sentarNaGaleria(layout, s, em, 0, k);
    } else if (h < 0.56) {
      adicionarAdereco(layout, ADERECO.SACO, em(-2.8), ESPESSURA_FACHADA + 0.5, 0, hash(s, 1440 + k) * VOLTA);
      adicionarAdereco(layout, ADERECO.SACO, em(-3.0), ESPESSURA_FACHADA + 0.48, 0.5, hash(s, 1450 + k) * VOLTA, 0.85);
    }
    const hs = lanceNaGaleria ? 1 : hash(s, 1500 + k);
    if (hs < 0.2) {
      adicionarAdereco(layout, ADERECO.CAIXOTE, em(-2.6), FIM_GALERIA - 0.55, PISO_SUPERIOR, (hash(s, 1510 + k) - 0.5) * 0.2);
    } else if (hs < 0.32) {
      adicionarAdereco(layout, ADERECO.BANCO, em(-2.55), FIM_GALERIA - 0.26, PISO_SUPERIOR);
      sentarNaGaleria(layout, s, em, PISO_SUPERIOR, k);
    }
  }
}

/** Gente sentada nos bancos encostados na parede da galeria, de frente para as arcadas. */
function sentarNaGaleria(layout, s, em, y, k) {
  for (const du of [-0.45, 0.45]) {
    const sorte = hash(s, 1600 + k * 4 + (du > 0 ? 1 : 0) + (y > 0 ? 2 : 0));
    if (sorte < 0.55) {
      layout.assentosGaleria.push({ theta: em(-2.55 + du), o: FIM_GALERIA - 0.22, y, semente: sorte / 0.55 });
    }
  }
}