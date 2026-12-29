import { pisoEm, bloqueado } from "./colisao-babel.js";
import { deslocarPersonagem, personagemPreso } from "./fisica/personagem.js";
import { apoiar, transportar } from "./fisica/cargas-moveis.js";
import { raizFinal, ancoraParaMundo } from "./pessoas/coreografias.js";

const ACELERACAO = 10;
const GIRO_CORPO = 12;
const GRAVIDADE = 30;
const QUEDA_MAXIMA = -40;
const SUAVIZAR_DEGRAU = 14;
const VOLTA = Math.PI * 2;

export const VELOCIDADE_ANDAR = 2.4;
export const VELOCIDADE_CORRER = 5.6;
/** Sobe ~1,6 m com a gravidade da torre (altura = v² / 2g). */
const VELOCIDADE_SALTO = 7 * Math.SQRT2;
/** Caindo mais rápido que isso (sem ter pulado) já conta como no ar. */
const QUEDA_NO_AR = -4;
const DURACAO_POUSO = 0.28;
/** Na corrida a passada alonga: a fase anda mais devagar por metro. */
const ALONGAR_CORRIDA = 0.7;
/** Inércia do voo (por segundo) e quão rápido o corpo vira no ar. */
const ACELERACAO_VOO = 3;
const GIRO_VOO = 5;
export const VELOCIDADE_VOO = 16;
export const VELOCIDADE_VOO_TURBO = 70;

export function anguloMaisCurto(de, para) {
  let d = (para - de) % VOLTA;
  if (d > Math.PI) d -= VOLTA;
  if (d < -Math.PI) d += VOLTA;
  return d;
}

const movimento = { x: 0, y: 0, z: 0 };

/**
 * Corpo que anda pela torre com o controlador cinemático do Rapier:
 * desliza nas paredes, sobe degraus, cola no chão nas descidas e cai com
 * gravidade. Usado pelo jogador e pelos corpos que voltam sozinhos ao lugar.
 */
export function criarCorpo() {
  return {
    x: 0,
    y: 0,
    z: 0,
    guinada: 0,
    vx: 0,
    vz: 0,
    vy: 0,
    yVisual: 0,
    andado: 0,
    amplitude: 0,
    fasePasso: 0,
    noChao: true,
    saltando: false,
    pouso: 0,
  };
}

/** Pula se estiver apoiado; devolve se pulou. */
export function pular(corpo) {
  if (!corpo.noChao) return false;
  corpo.vy = VELOCIDADE_SALTO;
  corpo.noChao = false;
  corpo.saltando = true;
  corpo.pouso = 0;
  return true;
}

/** No ar depois de pular ou caindo de verdade (não conta descer degrau). */
export function corpoNoAr(corpo) {
  return !corpo.noChao && (corpo.saltando || corpo.vy < QUEDA_NO_AR);
}

/**
 * Progresso da pose de salto: 0 a 1 no ar (subindo, ápice, caindo) e 1 a 2
 * no agachamento do pouso; -1 fora do salto.
 */
export function progressoSalto(corpo) {
  if (corpoNoAr(corpo)) return Math.min(1, Math.max(0, 0.5 - corpo.vy / (2 * VELOCIDADE_SALTO)));
  if (corpo.pouso > 0) return 2 - corpo.pouso / DURACAO_POUSO;
  return -1;
}

/** Põe o corpo parado em (x, z), apoiado no piso alcançável a partir de `yRef`. */
export function posicionarCorpo(corpo, x, yRef, z, guinada) {
  corpo.x = x;
  corpo.z = z;
  const piso = pisoEm(x, z, yRef + 0.3);
  corpo.y = Number.isFinite(piso) ? piso : yRef;
  corpo.yVisual = corpo.y;
  corpo.guinada = guinada;
  corpo.vx = corpo.vz = corpo.vy = 0;
}

/**
 * Um passo de simulação: acelera para a direção (dx, dz) normalizada (ou
 * para parar, se for zero), desliza nas paredes, cai, sobe degraus e vira o
 * corpo para onde anda (ou para `virarPara`, em guarda diante de um alvo).
 * `passada` é o comprimento da passada da pessoa. Devolve quanto andou neste quadro.
 */
export function moverCorpo(corpo, dt, dx, dz, velocidade, passada, virarPara = null) {
  transportar(corpo);
  const querAndar = dx !== 0 || dz !== 0;
  const k = 1 - Math.exp(-ACELERACAO * dt);
  corpo.vx += ((querAndar ? dx * velocidade : 0) - corpo.vx) * k;
  corpo.vz += ((querAndar ? dz * velocidade : 0) - corpo.vz) * k;

  // Apoiado não pede descida: o Rapier barrava o passo inteiro ao tocar o piso; o snap leva degrau abaixo.
  if (!corpo.noChao || corpo.vy > 0) corpo.vy = Math.max(QUEDA_MAXIMA, corpo.vy - GRAVIDADE * dt);
  corpo.pouso = Math.max(0, corpo.pouso - dt);
  const estavaNoAr = corpoNoAr(corpo);
  let passo;
  if (personagemPreso(corpo.x, corpo.y, corpo.z)) {
    passo = soltarDeDentro(corpo, dt);
    corpo.noChao = corpo.vy === 0;
  } else {
    const subindo = corpo.vy > 0;
    const apoiado = deslocarPersonagem(corpo.x, corpo.y, corpo.z, corpo.vx * dt, corpo.vy * dt, corpo.vz * dt, movimento);
    corpo.x += movimento.x;
    corpo.y += movimento.y;
    corpo.z += movimento.z;
    if (dt > 0) {
      corpo.vx = movimento.x / dt;
      corpo.vz = movimento.z / dt;
      if (subindo && movimento.y < corpo.vy * dt - 1e-4) corpo.vy = Math.max(0, movimento.y / dt);
    }
    corpo.noChao = apoiado && !subindo;
    if (corpo.noChao) corpo.vy = 0;
    passo = Math.hypot(movimento.x, movimento.z);
  }
  if (corpo.noChao) {
    if (estavaNoAr) corpo.pouso = DURACAO_POUSO;
    corpo.saltando = false;
  }
  apoiar(corpo);

  if (corpo.y > corpo.yVisual && !corpo.saltando) corpo.yVisual += (corpo.y - corpo.yVisual) * (1 - Math.exp(-SUAVIZAR_DEGRAU * dt));
  else corpo.yVisual = corpo.y;

  const rapidez = Math.hypot(corpo.vx, corpo.vz);
  if (virarPara !== null) {
    girarCorpo(corpo, virarPara, dt);
  } else if (rapidez > 0.2) {
    girarCorpo(corpo, Math.atan2(corpo.vx, corpo.vz), dt);
  }
  const corrida = Math.min(1, Math.max(0, (rapidez - VELOCIDADE_ANDAR) / (VELOCIDADE_CORRER - VELOCIDADE_ANDAR)));
  const amplitudeAlvo = Math.min(1, rapidez / 1.6) + corrida;
  corpo.amplitude += (amplitudeAlvo - corpo.amplitude) * (1 - Math.exp(-10 * dt));
  corpo.andado += passo / (1 + ALONGAR_CORRIDA * Math.max(0, corpo.amplitude - 1));
  corpo.fasePasso = (corpo.andado / passada) * VOLTA;
  return passo;
}

/**
 * Um passo de voo: sem gravidade, acelera com inércia até (vx, vy, vz) em
 * m/s e desliza no cenário sem colar no chão. Vira o corpo para onde voa ou,
 * pairando, para `virarPara`. Devolve se encostou num piso.
 */
export function voarCorpo(corpo, dt, vx, vy, vz, virarPara = null) {
  const k = 1 - Math.exp(-ACELERACAO_VOO * dt);
  corpo.vx += (vx - corpo.vx) * k;
  corpo.vy += (vy - corpo.vy) * k;
  corpo.vz += (vz - corpo.vz) * k;
  let apoiado = false;
  if (personagemPreso(corpo.x, corpo.y, corpo.z)) {
    corpo.x += corpo.vx * dt;
    corpo.y += corpo.vy * dt;
    corpo.z += corpo.vz * dt;
  } else {
    apoiado = deslocarPersonagem(corpo.x, corpo.y, corpo.z, corpo.vx * dt, corpo.vy * dt, corpo.vz * dt, movimento, true);
    corpo.x += movimento.x;
    corpo.y += movimento.y;
    corpo.z += movimento.z;
    if (dt > 0) {
      corpo.vx = movimento.x / dt;
      corpo.vy = movimento.y / dt;
      corpo.vz = movimento.z / dt;
    }
  }
  if (corpo.vy < 0) {
    const piso = pisoEm(corpo.x, corpo.z, corpo.y + 0.3);
    if (Number.isFinite(piso) && corpo.y < piso) {
      corpo.y = piso;
      corpo.vy = 0;
      apoiado = true;
    }
  }
  corpo.noChao = false;
  corpo.saltando = false;
  corpo.pouso = 0;
  corpo.yVisual = corpo.y;
  corpo.amplitude = 0;
  if (Math.hypot(corpo.vx, corpo.vz) > 1.5) girarCorpo(corpo, Math.atan2(corpo.vx, corpo.vz), dt, GIRO_VOO);
  else if (virarPara !== null) girarCorpo(corpo, virarPara, dt, GIRO_VOO);
  return apoiado;
}

/**
 * Quem começa dentro de algo (levantou ao lado de um móvel, cenário recém
 * carregado) anda sem colisão lateral, apoiado no piso, até sair.
 */
function soltarDeDentro(corpo, dt) {
  const dx = corpo.vx * dt;
  const dz = corpo.vz * dt;
  corpo.x += dx;
  corpo.z += dz;
  const piso = pisoEm(corpo.x, corpo.z, corpo.y);
  if (Number.isFinite(piso) && piso >= corpo.y) {
    corpo.y = piso;
    corpo.vy = 0;
  } else {
    corpo.y = Math.max(piso, corpo.y + corpo.vy * dt);
  }
  return Math.hypot(dx, dz);
}

/** Vira o corpo suavemente para `alvo` (radianos). */
export function girarCorpo(corpo, alvo, dt, rapidez = GIRO_CORPO) {
  corpo.guinada += anguloMaisCurto(corpo.guinada, alvo) * (1 - Math.exp(-rapidez * dt));
}

const raiz = { x: 0, y: 0, z: 0, giro: 0 };

/**
 * Onde quem sai de um apoio fica de pé (metros do mundo) e para onde olha.
 * `s` é a escala da instância e `lado` o lado de saída.
 */
export function pontoDeAproximacao(ancora, apoio, s, lado, saida) {
  const r = raizFinal(apoio, s, lado, raiz);
  ancoraParaMundo(ancora, r.x, r.y, r.z, saida);
  saida.guinada = ancora.guinada + r.giro;
  return saida;
}

const candidato = { x: 0, y: 0, z: 0, guinada: 0 };

/** Lado de saída com chão livre: o preferido, senão o espelhado; sem nenhum, fica o preferido. */
export function ladoLivre(ancora, apoio, s, preferido) {
  for (const lado of [preferido, -preferido]) {
    const p = pontoDeAproximacao(ancora, apoio, s, lado, candidato);
    const piso = pisoEm(p.x, p.z, p.y + 0.3);
    if (!bloqueado(p.x, p.z, p.y) && Number.isFinite(piso) && Math.abs(piso - p.y) < 0.35) return lado;
  }
  return preferido;
}

/** Andado equivalente a uma fase de passo, para continuar a passada de quem já andava. */
export function andadoDaFase(fasePasso, passada) {
  return (fasePasso / VOLTA) * passada;
}
