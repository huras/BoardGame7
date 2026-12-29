import * as THREE from "three";
import {
  ARTICULACAO,
  OSSO,
  POSE,
  FERRAMENTA,
  ALTURA_ASSENTO,
  ESPESSURA_DEITADO,
  COR,
  BRACO_TOCHA,
  BRACO_LANCA,
  BRACO_ESCUDO,
  REGIAO,
  BIT_ESCUDO,
  TIPO_GOLPE,
} from "./rig-pessoa.js";
import { ROUPA } from "./corpo-pessoa.js";
import { SAIA } from "./geometria-corpo.js";
import { glslCoreografias } from "./coreografias.js";

const f = (v) => Number(v).toFixed(4);
const A = ARTICULACAO;
const R = REGIAO;

/**
 * Atributos por vértice:
 *  aPeca  = (osso, tipo de cor, ferramenta, região)
 *  aMolde = parâmetros da região (saia: altura e lado; cabelo: peso do balanço)
 * Atributos por instância:
 *  aMarcha   = (fase do passo, amplitude do passo, abrigo, roupa)
 *  aEstilo   = (pose, carga na cabeça, semente, ferramenta)
 *  aForma    = (sexo + 2 se usa brinco, peso, ombros, busto)
 *  aSilhueta = (cintura, quadril, comprimento da saia, altura do cabelo)
 *  aTransicao = (progresso, pose de origem, dissolve, coreografia com o sinal do lado)
 * abrigo = 1 dentro de casa (menos céu, mais luz quente).
 */
export const CABECALHO_PESSOA = /* glsl */ `
attribute vec4 aPeca;
attribute vec2 aMolde;
attribute vec4 aMarcha;
attribute vec4 aEstilo;
attribute vec4 aForma;
attribute vec4 aSilhueta;
attribute vec4 aTransicao;
#define aOsso aPeca.x
#define aTipoCor aPeca.y
#define aFerramenta aPeca.z
#define aAbrigo aMarcha.z
uniform float uTempo;
varying vec4 vPadrao;
varying float vFenda;
varying float vDissolve;

mat3 rotX(float a) { float c = cos(a); float s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }
mat3 rotY(float a) { float c = cos(a); float s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
mat3 rotZ(float a) { float c = cos(a); float s = sin(a); return mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0); }

struct Junta { mat3 R; vec3 t; };

/** Junta filha: gira \`Rl\` em volta do pivô (no repouso) e herda a transformação do pai. */
Junta filha(Junta pai, mat3 Rl, vec3 pivo) {
  Junta j;
  j.R = pai.R * Rl;
  j.t = pai.R * (pivo - Rl * pivo) + pai.t;
  return j;
}

/**
 * Ângulos de uma pose num instante. Pares (x = esquerda, y = direita).
 * \`giro\` gira o corpo inteiro em volta do eixo vertical da raiz e
 * \`quadril\` é o alvo do quadril usado pelas coreografias (vira \`desloc\`).
 */
struct Pose {
  float deitar;
  float giro;
  vec3 quadril;
  vec3 desloc;
  float tronco;
  float torcao;
  float cabeceio;
  float olhar;
  vec2 coxa;
  vec2 joelho;
  vec2 ombro;
  vec2 abre;
  vec2 cotovelo;
  /** Dobra do punho no plano do antebraço; positivo leva o que está na mão para o lado do dedo mínimo. */
  vec2 punho;
};

float pulso(float x) { return 0.5 + 0.5 * sin(x); }

/** Punho direito de quem só carrega a ferramenta: o martelo pende com a cabeça para baixo e à frente. */
float punhoDaFerramenta(float ferramenta) {
  return abs(ferramenta - ${f(FERRAMENTA.MARTELO)}) < 0.5 ? 0.75 : 0.0;
}

void sentar(inout Pose p) {
  p.desloc.y = ${f(ALTURA_ASSENTO + 0.06 - A.quadril)};
  p.coxa = vec2(-1.5708);
  p.joelho = vec2(1.45, 1.62);
}

bool ehFerramenta(float valor, float alvo) { return abs(valor - alvo) < 0.5; }

/** Mesma regra de \`tipoGolpe\` da CPU: lança estoca, mão vazia/tigela/copo socam, o resto golpeia largo. */
int tipoDeGolpe(float ferramenta) {
  if (ehFerramenta(ferramenta, ${f(FERRAMENTA.LANCA)})) return ${TIPO_GOLPE.ESTOCADA};
  if (ferramenta < 0.5 || ehFerramenta(ferramenta, ${f(FERRAMENTA.TIGELA)}) || ehFerramenta(ferramenta, ${f(FERRAMENTA.COPO)})) return ${TIPO_GOLPE.SOCO};
  return ${TIPO_GOLPE.LARGO};
}

/** Pernas flexionadas de quem anda em guarda. */
void pernasEmGuarda(inout Pose p, float fase, float amp) {
  float passo = sin(fase);
  float c = cos(fase);
  p.coxa = vec2(-passo, passo) * 0.42 * amp + vec2(-0.14, 0.1);
  p.joelho = vec2(0.22, 0.16) + amp * 0.8 * vec2(pow(max(0.0, c), 2.0), pow(max(0.0, -c), 2.0));
  p.desloc.y = amp * 0.03 * abs(c) - 0.045;
}

/** Arma pronta na mão direita e, com escudo, o braço esquerdo à frente (ombro esquerdo adiantado). */
void bracosEmGuarda(inout Pose p, int tipo, float escudo) {
  if (tipo == ${TIPO_GOLPE.ESTOCADA}) {
    p.ombro.y = -0.3; p.cotovelo.y = -0.55; p.abre.y = 0.05;
  } else if (tipo == ${TIPO_GOLPE.LARGO}) {
    p.ombro.y = -0.55; p.cotovelo.y = -1.35; p.abre.y = 0.14;
  } else {
    p.ombro.y = -0.45; p.cotovelo.y = -2.0; p.abre.y = 0.05;
  }
  if (escudo > 0.5) {
    p.ombro.x = -0.35; p.cotovelo.x = -1.25; p.abre.x = -0.12;
    p.torcao = -0.3;
  } else {
    p.ombro.x = -0.45; p.cotovelo.x = -1.9; p.abre.x = 0.0;
  }
}

/** Guarda, golpe, defesa, esquiva, golpe recebido e queda. */
void poseCombate(inout Pose p, int ip, float fase, float amp, float ferramenta, float escudo, float progresso) {
  int tipo = tipoDeGolpe(ferramenta);
  pernasEmGuarda(p, fase, amp);
  p.tronco = 0.12;
  bracosEmGuarda(p, tipo, escudo);
  float u = clamp(progresso, 0.0, 1.0);

  if (ip == ${POSE.GOLPE}) {
    float variante = floor(progresso);
    u = clamp(progresso - variante, 0.0, 1.0);
    float arma = smoothstep(0.0, 0.32, u) * (1.0 - smoothstep(0.32, 0.46, u));
    float bate = smoothstep(0.32, 0.46, u) * (1.0 - smoothstep(0.62, 1.0, u));
    if (tipo == ${TIPO_GOLPE.ESTOCADA}) {
      p.ombro.y = mix(mix(p.ombro.y, 0.35, arma), -0.45 - 0.12 * variante, bate);
      p.cotovelo.y = mix(mix(p.cotovelo.y, -0.45, arma), 0.2, bate);
      p.punho.y += 0.45 * bate;
      p.torcao += -0.15 * arma + 0.7 * bate;
      p.tronco += 0.28 * bate;
      p.coxa += vec2(-0.55, 0.35) * bate;
      p.joelho.x += 0.4 * bate;
    } else if (tipo == ${TIPO_GOLPE.LARGO}) {
      if (variante > 1.5) {
        p.ombro.y = mix(mix(p.ombro.y, -2.75, arma), -0.75, bate);
        p.cotovelo.y = mix(mix(p.cotovelo.y, -0.95, arma), -0.2, bate);
        p.abre.y = mix(p.abre.y, 0.05, max(arma, bate));
        p.punho.y += -0.65 * arma + 1.1 * bate;
        p.tronco += -0.15 * arma + 0.45 * bate;
        p.coxa += vec2(-0.45, 0.3) * bate;
        p.joelho.x += 0.35 * bate;
      } else {
        float lado = variante < 0.5 ? 1.0 : -1.0;
        p.ombro.y = mix(p.ombro.y, -1.35, max(arma, bate));
        p.cotovelo.y = mix(mix(p.cotovelo.y, -0.65, arma), -0.15, bate);
        p.abre.y = mix(mix(p.abre.y, lado > 0.0 ? 0.95 : -0.55, arma), lado > 0.0 ? -0.55 : 0.95, bate);
        p.punho.y += -0.35 * arma + 0.6 * bate;
        p.torcao += -0.55 * lado * arma + 0.6 * lado * bate;
        p.tronco += 0.15 * bate;
        p.coxa += vec2(-0.3, 0.2) * bate;
      }
    } else {
      p.ombro.y = mix(mix(p.ombro.y, -0.3, arma), -1.5, bate);
      p.cotovelo.y = mix(mix(p.cotovelo.y, -2.2, arma), -0.1, bate);
      p.punho.y += -0.3 * arma;
      p.torcao += -0.2 * arma + 0.55 * bate;
      p.tronco += 0.12 * bate;
      p.coxa += vec2(-0.3, 0.2) * bate;
    }
  } else if (ip == ${POSE.DEFESA}) {
    p.tronco = 0.18;
    p.joelho += vec2(0.15);
    if (escudo > 0.5) {
      p.ombro.x = -0.6; p.cotovelo.x = -1.45; p.abre.x = -0.3;
      p.torcao = -0.75;
    } else {
      p.ombro = vec2(-1.0, -1.1);
      p.cotovelo = vec2(-1.6, -1.4);
      p.abre = vec2(-0.4, -0.5);
      p.torcao = 0.0;
    }
  } else if (ip == ${POSE.ESQUIVA}) {
    float k = sin(u * 3.1416);
    p.tronco += 0.35 * k;
    p.coxa += vec2(-0.6, -0.4) * k;
    p.joelho += vec2(0.9, 0.7) * k;
    p.desloc.y -= 0.18 * k;
    p.abre += vec2(0.25) * k;
  } else if (ip == ${POSE.ATINGIDO}) {
    float k = smoothstep(0.0, 0.08, u) * (1.0 - smoothstep(0.25, 1.0, u));
    p.tronco = mix(p.tronco, -0.4, k);
    p.cabeceio = -0.45 * k;
    p.ombro += vec2(0.5) * k;
    p.abre += vec2(0.6) * k;
    p.punho -= vec2(0.45) * k;
    p.coxa += vec2(0.3, -0.25) * k;
    p.joelho += vec2(0.3) * k;
    p.torcao *= 1.0 - k;
  } else if (ip == ${POSE.CAIDO}) {
    float queda = smoothstep(0.0, 0.45, u);
    p.deitar = -1.5708 * queda;
    p.desloc.y = mix(p.desloc.y, 0.05, queda);
    p.tronco = mix(p.tronco, 0.0, queda);
    p.torcao = mix(p.torcao, 0.0, queda);
    p.cabeceio = 0.2 * queda * (1.0 - queda) * 4.0;
    p.coxa = mix(p.coxa, vec2(-0.3, -0.05), queda);
    p.joelho = mix(p.joelho, vec2(0.55, 0.15), queda);
    p.ombro = mix(p.ombro, vec2(0.35, 0.5), queda);
    p.cotovelo = mix(p.cotovelo, vec2(-0.35, -0.25), queda);
    p.abre = mix(p.abre, vec2(0.7, 0.55), queda);
    p.punho = mix(p.punho, vec2(-0.25, 0.3), queda);
  }
  p.olhar = -p.torcao * 0.85;
}

/**
 * Corrida por cima da marcha (\`k\` de 0 a 1): coxa alta na frente, calcanhar
 * subindo atrás, cotovelos dobrados bombeando, tronco inclinado e o quadril
 * mais alto no voo, entre um apoio e outro.
 */
void correr(inout Pose p, float fase, float k) {
  float passo = sin(fase);
  float c = cos(fase);
  vec2 dobra = vec2(pow(max(0.0, c), 1.5), pow(max(0.0, -c), 1.5));
  Pose r = p;
  r.coxa = vec2(-passo, passo) * 0.78 - 0.22;
  r.joelho = vec2(0.3) + 1.55 * dobra;
  r.ombro = vec2(passo, -passo) * 0.8 - 0.2;
  r.cotovelo = vec2(-1.45) - 0.3 * vec2(max(0.0, -passo), max(0.0, passo));
  r.abre = vec2(0.14);
  r.tronco = 0.26;
  r.torcao = 0.12 * passo;
  r.olhar = -r.torcao * 0.8;
  r.cabeceio = -0.12;
  r.desloc.y = 0.07 * abs(passo) - 0.06;
  p.coxa = mix(p.coxa, r.coxa, k);
  p.joelho = mix(p.joelho, r.joelho, k);
  p.ombro = mix(p.ombro, r.ombro, k);
  p.cotovelo = mix(p.cotovelo, r.cotovelo, k);
  p.abre = mix(p.abre, r.abre, k);
  p.tronco = mix(p.tronco, r.tronco, k);
  p.torcao = mix(p.torcao, r.torcao, k);
  p.olhar = mix(p.olhar, r.olhar, k);
  p.cabeceio = mix(p.cabeceio, r.cabeceio, k);
  p.desloc.y = mix(p.desloc.y, r.desloc.y, k);
}

/**
 * Salto: \`u\` de 0 a 1 no ar (pernas recolhidas e braços para cima ao subir,
 * pernas estendidas e braços abertos ao cair) e de 1 a 2 o agachamento do pouso.
 * Com corrida, as pernas abrem em passada no ar.
 */
void saltar(inout Pose p, float u, float fase, float corrida) {
  float cai = smoothstep(0.3, 0.9, min(u, 1.0));
  float passada = sin(fase) * 0.5 * corrida;
  p.coxa = mix(vec2(-0.95, -0.25), vec2(-0.4, -0.12), cai) + vec2(-passada, passada);
  p.joelho = mix(vec2(1.35, 0.65), vec2(0.35, 0.25), cai);
  p.ombro = mix(vec2(-2.1, -1.95), vec2(-0.55, -0.6), cai);
  p.cotovelo = mix(vec2(-0.55), vec2(-0.35), cai);
  p.abre = mix(vec2(0.3), vec2(0.95), cai);
  p.tronco = mix(0.18, 0.06, cai);
  p.cabeceio = mix(-0.15, 0.1, cai);
  if (u > 1.0) {
    float k = 1.0 - smoothstep(0.0, 1.0, u - 1.0);
    p.coxa = mix(vec2(-0.12, 0.08), vec2(-0.95, -0.7), k);
    p.joelho = mix(vec2(0.06), vec2(1.45, 1.2), k);
    p.ombro = mix(vec2(0.0), vec2(-0.7, -0.65), k);
    p.cotovelo = mix(vec2(-0.15), vec2(-0.6), k);
    p.abre = mix(vec2(0.06), vec2(0.35), k);
    p.tronco = mix(0.0, 0.42, k);
    p.cabeceio = mix(0.0, -0.2, k);
    p.desloc.y = -0.24 * k;
  }
}

/**
 * Voo: pairando, uma perna dobrada e os braços soltos, balançando de leve;
 * com rapidez \`vai\`, o corpo deita para a frente em volta do quadril, punho
 * direito estendido à frente, braço esquerdo colado ao corpo e pernas
 * esticadas para trás. \`sobe\` (-1 a 1) puxa os braços para baixo ao subir
 * e recolhe os joelhos ao descer.
 */
void voar(inout Pose p, float vai, float sobe, float t, float sd) {
  float balanco = sin(t * 2.2 + sd);
  float parado = 1.0 - vai;
  float descendo = max(0.0, -sobe) * parado;
  float subindo = max(0.0, sobe) * parado;
  p.deitar = 1.3 * vai;
  p.desloc = vec3(0.0, ${f(A.quadril)}, 0.0) - rotX(p.deitar) * vec3(0.0, ${f(A.quadril)}, 0.0);
  p.desloc.y += 0.04 * balanco * parado;
  p.tronco = mix(0.06, -0.05, vai);
  p.cabeceio = mix(0.04 * balanco, -1.0, vai);
  p.coxa = mix(vec2(-0.6, -0.12), vec2(0.12, 0.28), vai) + vec2(-0.5, -0.4) * descendo + vec2(0.3, 0.1) * subindo;
  p.joelho = mix(vec2(1.15, 0.35), vec2(0.2, 0.55), vai) + vec2(0.4, 0.6) * descendo;
  p.ombro = mix(vec2(0.12, 0.12) + 0.05 * balanco, vec2(0.3, -2.95), vai) + vec2(0.3) * subindo;
  p.abre = mix(vec2(0.32), vec2(0.12, 0.05), vai) + vec2(0.15) * subindo;
  p.cotovelo = mix(vec2(-0.55), vec2(-0.15, -0.05), vai);
  p.punho = vec2(0.0);
}

/** Braços de quem anda, corre ou salta: carga na cabeça, tocha, lança e escudo mandam nos braços. */
void bracosDaMarcha(inout Pose p, float carga, float ferramenta, float escudo) {
  if (carga > 0.5) {
    p.ombro = vec2(-2.65);
    p.cotovelo = vec2(-0.45);
    p.abre = vec2(0.22);
  }
  if (ferramenta > ${f(FERRAMENTA.TOCHA - 0.5)} && ferramenta < ${f(FERRAMENTA.TOCHA + 0.5)}) {
    p.ombro.x = ${f(BRACO_TOCHA.ombro)};
    p.cotovelo.x = ${f(BRACO_TOCHA.cotovelo)};
    p.abre.x = ${f(BRACO_TOCHA.abre)};
  } else if (ferramenta > ${f(FERRAMENTA.LANCA - 0.5)} && ferramenta < ${f(FERRAMENTA.LANCA + 0.5)}) {
    p.ombro.y = ${f(BRACO_LANCA.ombro)};
    p.cotovelo.y = ${f(BRACO_LANCA.cotovelo)};
    p.abre.y = ${f(BRACO_LANCA.abre)};
    p.ombro.x *= 0.6;
  }
  if (escudo > 0.5 && carga < 0.5) {
    p.ombro.x = ${f(BRACO_ESCUDO.ombro)} + 0.15 * p.ombro.x;
    p.cotovelo.x = ${f(BRACO_ESCUDO.cotovelo)};
    p.abre.x = ${f(BRACO_ESCUDO.abre)};
  }
}

Pose calcularPose(float pose, float fase, float amp, float carga, float semente, float maos, float progresso) {
  float escudo = step(${f(BIT_ESCUDO - 0.5)}, maos);
  float ferramenta = maos - escudo * ${f(BIT_ESCUDO)};
  Pose p;
  p.deitar = 0.0;
  p.giro = 0.0;
  p.quadril = vec3(0.0);
  p.desloc = vec3(0.0);
  p.tronco = 0.0;
  p.torcao = 0.0;
  p.cabeceio = 0.0;
  p.olhar = 0.0;
  p.coxa = vec2(0.0);
  p.joelho = vec2(0.05);
  p.ombro = vec2(0.0);
  p.abre = vec2(0.06);
  p.cotovelo = vec2(-0.15);
  p.punho = vec2(0.0, punhoDaFerramenta(ferramenta));

  float t = uTempo;
  float sd = semente * 6.2831;
  int ip = int(pose + 0.5);
  float corrida = clamp(amp - 1.0, 0.0, 1.0);
  amp = min(amp, 1.0);

  if (ip == ${POSE.ANDAR} || ip == ${POSE.VARRER} || ip == ${POSE.EMPURRAR}) {
    float passo = sin(fase);
    float c = cos(fase);
    p.coxa = vec2(-passo, passo) * 0.5 * amp;
    p.joelho = vec2(0.06) + amp * 0.9 * vec2(pow(max(0.0, c), 2.0), pow(max(0.0, -c), 2.0));
    p.ombro = vec2(passo, -passo) * 0.45 * amp;
    p.cotovelo = -0.15 - 0.5 * amp * vec2(max(0.0, -passo), max(0.0, passo));
    p.desloc.y = amp * 0.035 * abs(c) - amp * 0.03;
    p.tronco = 0.05 * amp;
    p.olhar = 0.25 * sin(t * 0.23 + sd) * (1.0 - amp);
    if (corrida > 0.0) correr(p, fase, corrida);
    if (ip == ${POSE.VARRER}) {
      float vai = sin(t * 2.3 + sd);
      p.tronco = 0.32;
      p.torcao = 0.38 * vai;
      p.ombro = vec2(-0.95, -0.45);
      p.cotovelo = vec2(-0.85, -0.35);
      p.abre = vec2(-0.35, 0.05);
      p.cabeceio = 0.25;
    } else if (ip == ${POSE.EMPURRAR}) {
      p.tronco = 0.22 + 0.03 * amp;
      p.ombro = vec2(-0.3);
      p.cotovelo = vec2(-0.1);
      p.abre = vec2(0.0);
      p.cabeceio = 0.08;
    } else {
      bracosDaMarcha(p, carga, ferramenta, escudo);
    }
  } else if (ip == ${POSE.VOAR}) {
    voar(p, clamp(progresso, 0.0, 1.0), clamp(amp, -1.0, 1.0), t, sd);
  } else if (ip == ${POSE.SALTO}) {
    saltar(p, progresso, fase, corrida);
    bracosDaMarcha(p, carga, ferramenta, escudo);
  } else if (ip >= ${POSE.GUARDA} && ip <= ${POSE.CAIDO}) {
    poseCombate(p, ip, fase, amp, ferramenta, escudo, progresso);
  } else if (ip == ${POSE.SENTINELA}) {
    float ronda = sin(t * 0.17 + sd);
    p.olhar = 0.55 * ronda * smoothstep(0.2, 0.6, abs(ronda));
    p.tronco = -0.02;
    p.cabeceio = -0.04;
    p.coxa = vec2(0.02, -0.02);
    p.joelho = vec2(0.03);
    p.ombro = vec2(${f(BRACO_ESCUDO.ombro)}, ${f(BRACO_LANCA.ombro)});
    p.cotovelo = vec2(${f(BRACO_ESCUDO.cotovelo)}, ${f(BRACO_LANCA.cotovelo)});
    p.abre = vec2(${f(BRACO_ESCUDO.abre)}, ${f(BRACO_LANCA.abre)});
    p.torcao = 0.06 * ronda;
  } else if (ip == ${POSE.MARTELAR}) {
    float ciclo = fract(t * 0.95 + semente * 7.0);
    float ergue = ciclo < 0.68 ? smoothstep(0.0, 0.68, ciclo) : 1.0 - smoothstep(0.68, 0.8, ciclo);
    p.tronco = 0.22 + 0.05 * ergue;
    p.cabeceio = 0.35;
    p.ombro = vec2(-0.75, -0.5 - ergue * 0.55);
    p.cotovelo = vec2(-0.75, -0.8 - ergue * 1.4);
    p.punho = vec2(0.35, mix(1.45, -0.35, ergue));
    p.abre = vec2(-0.12, 0.08);
    p.coxa = vec2(-0.18, 0.12);
    p.joelho = vec2(0.22, 0.08);
  } else if (ip == ${POSE.PUXAR}) {
    float vai = sin(t * 2.4 + sd);
    p.tronco = -0.18 + 0.08 * vai;
    p.ombro = vec2(-1.3 + 0.3 * vai, -1.25 + 0.3 * sin(t * 2.4 + sd + 0.6));
    p.cotovelo = vec2(-0.35 - 0.25 * vai);
    p.coxa = vec2(-0.45, 0.25);
    p.joelho = vec2(0.5, 0.15);
    p.desloc.z = -0.06;
  } else if (ip == ${POSE.SERRAR}) {
    float vai = sin(t * 3.6 + sd);
    p.tronco = 0.3 + 0.04 * vai;
    p.cabeceio = 0.3;
    p.ombro = vec2(-0.8, -0.65 - 0.3 * vai);
    p.cotovelo = vec2(-0.6, -0.95 + 0.55 * vai);
    p.punho = vec2(0.5, 0.45 - 0.1 * vai);
    p.abre = vec2(-0.1, 0.12);
    p.coxa = vec2(-0.3, 0.2);
    p.joelho = vec2(0.3, 0.1);
    p.torcao = -0.08 * vai;
  } else if (ip == ${POSE.MEXER}) {
    float giro = t * 1.9 + sd;
    p.tronco = 0.2;
    p.cabeceio = 0.3;
    p.ombro = vec2(0.05, -0.5 + 0.1 * sin(giro));
    p.cotovelo = vec2(-1.3, -0.22 + 0.08 * cos(giro));
    p.abre = vec2(0.55, 0.16 + 0.1 * cos(giro));
    p.punho = vec2(0.6, 0.35 + 0.12 * sin(giro));
    p.joelho = vec2(0.1);
  } else if (ip == ${POSE.AJOELHAR}) {
    float vai = sin(t * 1.7 + sd);
    p.desloc.y = ${f(-(A.quadril - A.joelho) + 0.02)};
    p.coxa = vec2(-1.45, 0.0);
    p.joelho = vec2(1.45, 1.5708);
    p.tronco = 0.6;
    p.cabeceio = 0.25;
    p.ombro = vec2(-0.55, -0.85 + 0.18 * vai);
    p.cotovelo = vec2(-0.9, -0.35 - 0.2 * vai);
    p.abre = vec2(0.0, 0.1 + 0.12 * cos(t * 1.7 + sd));
    p.punho = vec2(0.4, 1.0 + 0.2 * vai);
    p.torcao = 0.1 * vai;
  } else if (ip == ${POSE.DORMIR}) {
    p.deitar = -1.5708;
    p.desloc.y = ${f(ESPESSURA_DEITADO)};
    p.tronco = 0.015 * sin(t * 1.1 + sd);
    p.olhar = 0.35 * sign(semente - 0.5);
    p.ombro = vec2(0.05);
    p.cotovelo = vec2(-0.25, -1.3);
    p.abre = vec2(0.02, -0.3);
    p.joelho = vec2(0.2, 0.05);
    p.coxa = vec2(-0.12, 0.0);
  } else {
    sentar(p);
    p.tronco = 0.08;
    if (ip == ${POSE.SENTAR_COMER} || ip == ${POSE.SENTAR_BEBER}) {
      float periodo = ip == ${POSE.SENTAR_COMER} ? 3.4 : 5.5;
      float ciclo = fract(t / periodo + semente * 3.1);
      float leva = smoothstep(0.0, 0.18, ciclo) * (1.0 - smoothstep(0.38, 0.55, ciclo));
      p.tronco = 0.14 + 0.06 * leva;
      p.cabeceio = 0.15 - (ip == ${POSE.SENTAR_BEBER} ? 0.45 : 0.1) * leva;
      p.ombro = vec2(-0.55, -0.35 - 0.05 * leva);
      p.cotovelo = vec2(-1.1, -1.15 - 1.35 * leva);
      p.abre = vec2(-0.05, -0.12 * leva);
      p.punho = vec2(0.5, mix(1.45, ip == ${POSE.SENTAR_BEBER} ? 1.3 : 1.9, leva));
      p.olhar = 0.3 * sin(t * 0.21 + sd) * (1.0 - leva);
    } else if (ip == ${POSE.SENTAR_CONVERSAR}) {
      float fala = pulso(t * 0.7 + sd);
      p.tronco = 0.1 + 0.08 * fala;
      p.olhar = 0.5 * sin(t * 0.31 + sd);
      p.cabeceio = 0.08 * sin(t * 2.1 + sd);
      p.ombro = vec2(-0.45, -0.45 - 0.45 * fala);
      p.cotovelo = vec2(-1.2, -1.0 - 0.5 * fala * pulso(t * 3.3 + sd));
      p.abre = vec2(-0.08, 0.25 * fala);
      p.punho = vec2(0.35, 0.2 - 0.45 * fala);
    } else if (ip == ${POSE.SENTAR_ESCREVER}) {
      float risco = sin(t * 7.0 + sd) * pulso(t * 0.9 + sd);
      p.tronco = 0.38;
      p.cabeceio = 0.42;
      p.ombro = vec2(-0.6, -0.55 + 0.04 * risco);
      p.cotovelo = vec2(-0.95, -1.05 + 0.06 * risco);
      p.abre = vec2(-0.18, -0.08 + 0.05 * risco);
      p.punho = vec2(0.8, 0.7 + 0.12 * risco);
    } else {
      float musica = sin(t * 4.2 + sd);
      p.tronco = 0.05 + 0.03 * musica;
      p.cabeceio = -0.12;
      p.olhar = 0.06 * musica;
      p.ombro = vec2(-0.75, -0.62);
      p.cotovelo = vec2(-1.55, -1.45);
      p.abre = vec2(-0.42, -0.38);
      p.joelho.x += 0.12 * pulso(t * 4.2 + sd);
    }
  }
  return p;
}

mat3 rotRaiz(Pose p) { return rotY(p.giro) * rotX(p.deitar); }

/** Onde o pivô do quadril cai com a raiz e o deslocamento da pose. */
vec3 quadrilDaPose(Pose p) {
  return rotRaiz(p) * vec3(0.0, ${f(A.quadril)}, 0.0) + p.desloc;
}

/** Recalcula o deslocamento para o quadril ficar no alvo, girando o corpo em volta dele. */
void ancorar(inout Pose p) {
  p.desloc = p.quadril - rotRaiz(p) * vec3(0.0, ${f(A.quadril)}, 0.0);
}

/** Espelha uma chave escrita para a saída pela esquerda. */
void espelhar(inout Pose p) {
  p.giro = -p.giro;
  p.quadril.x = -p.quadril.x;
  p.torcao = -p.torcao;
  p.olhar = -p.olhar;
  p.coxa = p.coxa.yx;
  p.joelho = p.joelho.yx;
  p.ombro = p.ombro.yx;
  p.abre = p.abre.yx;
  p.cotovelo = p.cotovelo.yx;
  p.punho = p.punho.yx;
}

Pose montarChave(float deitar, float giro, vec3 quadril, float tronco, float torcao, float cabeceio, float olhar,
    vec2 coxa, vec2 joelho, vec2 ombro, vec2 abre, vec2 cotovelo) {
  Pose p;
  p.deitar = deitar;
  p.giro = giro;
  p.quadril = quadril;
  p.desloc = vec3(0.0);
  p.tronco = tronco;
  p.torcao = torcao;
  p.cabeceio = cabeceio;
  p.olhar = olhar;
  p.coxa = coxa;
  p.joelho = joelho;
  p.ombro = ombro;
  p.abre = abre;
  p.cotovelo = cotovelo;
  p.punho = vec2(0.0);
  return p;
}

/** Pose de chegada (de pé) com a raiz em \`raiz\` (x, z), no chão e girada de \`giro\`. */
void posicionarDestino(inout Pose d, vec2 raiz, float chao, float giro) {
  vec3 q = quadrilDaPose(d);
  d.giro = giro;
  d.quadril = vec3(raiz.x, chao, raiz.y) + rotY(giro) * q;
}

/** Combinação linear de quatro poses (pesos de Hermite). */
Pose combinar(Pose a, Pose b, Pose c, Pose d, vec4 w) {
  Pose p;
  p.deitar = dot(w, vec4(a.deitar, b.deitar, c.deitar, d.deitar));
  p.giro = dot(w, vec4(a.giro, b.giro, c.giro, d.giro));
  p.quadril = a.quadril * w.x + b.quadril * w.y + c.quadril * w.z + d.quadril * w.w;
  p.desloc = vec3(0.0);
  p.tronco = dot(w, vec4(a.tronco, b.tronco, c.tronco, d.tronco));
  p.torcao = dot(w, vec4(a.torcao, b.torcao, c.torcao, d.torcao));
  p.cabeceio = dot(w, vec4(a.cabeceio, b.cabeceio, c.cabeceio, d.cabeceio));
  p.olhar = dot(w, vec4(a.olhar, b.olhar, c.olhar, d.olhar));
  p.coxa = a.coxa * w.x + b.coxa * w.y + c.coxa * w.z + d.coxa * w.w;
  p.joelho = a.joelho * w.x + b.joelho * w.y + c.joelho * w.z + d.joelho * w.w;
  p.ombro = a.ombro * w.x + b.ombro * w.y + c.ombro * w.z + d.ombro * w.w;
  p.abre = a.abre * w.x + b.abre * w.y + c.abre * w.z + d.abre * w.w;
  p.cotovelo = a.cotovelo * w.x + b.cotovelo * w.y + c.cotovelo * w.z + d.cotovelo * w.w;
  p.punho = a.punho * w.x + b.punho * w.y + c.punho * w.z + d.punho * w.w;
  return p;
}

${glslCoreografias()}

/** Pose da instância: as de rotina saem direto de \`calcularPose\`; as de transição, da coreografia. */
Pose poseDaInstancia() {
  if (int(aEstilo.x + 0.5) == ${POSE.TRANSICAO}) {
    float invS = 1.0 / max(1e-4, length(instanceMatrix[0].xyz));
    return poseDeCoreografia(aTransicao, aMarcha.x, aMarcha.y, aEstilo.y, aEstilo.z, aEstilo.w, invS);
  }
  return calcularPose(aEstilo.x, aMarcha.x, aMarcha.y, aEstilo.y, aEstilo.z, aEstilo.w, aTransicao.x);
}

/** Transformação do osso do vértice para a pose calculada; \`ombro\` afasta ou aproxima os braços. */
Junta juntaDoOsso(Pose p, float osso, float ombro) {
  Junta raiz;
  raiz.R = rotRaiz(p);
  raiz.t = p.desloc;
  int io = int(osso + 0.5);
  if (io == ${OSSO.QUADRIL}) return raiz;

  if (io >= ${OSSO.COXA_E} && io <= ${OSSO.CANELA_D}) {
    bool esquerda = io == ${OSSO.COXA_E} || io == ${OSSO.CANELA_E};
    float lado = esquerda ? 1.0 : -1.0;
    Junta coxa = filha(raiz, rotX(esquerda ? p.coxa.x : p.coxa.y), vec3(lado * ${f(A.ladoQuadril)}, ${f(A.quadril)}, 0.0));
    if (io <= ${OSSO.COXA_D}) return coxa;
    return filha(coxa, rotX(esquerda ? p.joelho.x : p.joelho.y), vec3(lado * ${f(A.ladoQuadril)}, ${f(A.joelho)}, 0.0));
  }

  Junta tronco = filha(raiz, rotY(p.torcao) * rotX(p.tronco), vec3(0.0, ${f(A.quadril)}, 0.0));
  if (io == ${OSSO.TRONCO} || io == ${OSSO.CARGA}) return tronco;
  if (io == ${OSSO.CABECA}) return filha(tronco, rotY(p.olhar) * rotX(p.cabeceio), vec3(0.0, ${f(A.pescoco)}, 0.0));

  bool esquerda = io == ${OSSO.BRACO_E} || io == ${OSSO.ANTEBRACO_E} || io == ${OSSO.MAO_E};
  float lado = esquerda ? 1.0 : -1.0;
  float xOmbro = lado * ${f(A.ladoOmbro)} * ombro;
  float abre = (esquerda ? p.abre.x : p.abre.y) * lado;
  Junta braco = filha(tronco, rotZ(abre) * rotX(esquerda ? p.ombro.x : p.ombro.y), vec3(xOmbro, ${f(A.ombro)}, 0.0));
  if (io <= ${OSSO.BRACO_D}) return braco;
  Junta antebraco = filha(braco, rotX(esquerda ? p.cotovelo.x : p.cotovelo.y), vec3(xOmbro, ${f(A.cotovelo)}, 0.0));
  if (io <= ${OSSO.ANTEBRACO_D}) return antebraco;
  return filha(antebraco, rotX(esquerda ? p.punho.x : p.punho.y), vec3(xOmbro, ${f(A.punho)}, 0.0));
}

float sino(float x, float centro, float largura) {
  float d = (x - centro) / largura;
  return exp(-d * d);
}

/** Fatores de largura (x) e profundidade (z) do tronco numa altura de repouso. */
vec2 escalaTronco(float y) {
  float peso = aForma.y;
  float quadril = aSilhueta.y - 1.0;
  float cintura = aSilhueta.x - 1.0;
  float ombro = aForma.z - 1.0;
  float wq = sino(y, 0.86, 0.09);
  float wc = sino(y, 1.03, 0.07);
  float wo = smoothstep(1.2, 1.36, y);
  return vec2(
    1.0 + quadril * wq + cintura * wc + ombro * wo + peso * 0.16,
    1.0 + quadril * 0.6 * wq + cintura * 0.7 * wc + peso * 0.2
  );
}

/** Corpo-base neutro para as proporções da instância (ainda em repouso, antes do esqueleto). */
vec3 morfar(vec3 p, int regiao, int osso) {
  float mulher = mod(aForma.x, 2.0);
  float peso = aForma.y;
  int roupa = int(aMarcha.w + 0.5);

  if ((osso >= ${OSSO.BRACO_E} && osso <= ${OSSO.ANTEBRACO_D}) || osso >= ${OSSO.MAO_E}) {
    float lado = (osso == ${OSSO.BRACO_E} || osso == ${OSSO.ANTEBRACO_E} || osso == ${OSSO.MAO_E}) ? 1.0 : -1.0;
    if (regiao == ${R.BRACO} || regiao == ${R.ANTEBRACO}) {
      float eixo = lado * ${f(A.ladoOmbro)};
      float musculo = regiao == ${R.BRACO} ? 1.0 + 0.1 * (1.0 - mulher) : 1.0;
      float largura = (1.0 - 0.16 * mulher) * (1.0 + peso * 0.22) * musculo;
      p.x = eixo + (p.x - eixo) * largura;
      p.z *= largura;
    }
    p.x += lado * ${f(A.ladoOmbro)} * (aForma.z - 1.0);
    return p;
  }

  if (regiao >= ${R.PELVE} && regiao <= ${R.PEITO}) {
    vec2 e = escalaTronco(p.y);
    p.x *= e.x;
    p.z *= e.y;
    float frente = smoothstep(0.02, 0.12, p.z);
    p.z += max(peso, 0.0) * 0.07 * sino(p.y, 1.0, 0.09) * frente;
    p.z += mulher * (0.025 + aForma.w * 0.04) * sino(p.y, 1.2, 0.055) * frente;
    return p;
  }

  if (regiao == ${R.BUSTO}) {
    vec3 c = vec3(aMolde.y * 0.08, 1.215, 0.06);
    vec2 e = escalaTronco(c.y);
    float busto = aForma.w;
    float tamanho = mulher * (0.75 + busto * 0.55);
    vec3 centro = vec3(c.x * e.x, c.y - busto * 0.018, c.z * e.y + 0.01 + busto * 0.018);
    return centro + (p - c) * tamanho * vec3(1.15, 1.0, 0.9);
  }

  if (regiao == ${R.GLUTEO}) {
    vec3 c = vec3(aMolde.y * 0.078, 0.85, -0.06);
    vec2 e = escalaTronco(c.y);
    float tamanho = mix(0.55 + peso * 0.25, 0.85 + (aSilhueta.y - 1.0) * 2.4 + peso * 0.25, mulher);
    vec3 centro = vec3(c.x * e.x, c.y, c.z * e.y - mulher * 0.012);
    return centro + (p - c) * tamanho;
  }

  if (regiao == ${R.SAIA}) {
    float comprimento = aSilhueta.z;
    if (comprimento < 0.01) return vec3(0.0, 0.9, 0.0);
    float v = aMolde.x;
    float y = ${f(SAIA.topo)} - v * comprimento;
    vec2 e = escalaTronco(max(y, 0.86));
    float roda = (roupa == ${ROUPA.VESTIDO_JUSTO} || roupa == ${ROUPA.VESTIDO_ESTAMPADO}) ? 0.03
      : roupa == ${ROUPA.VESTIDO_FENDA} ? 0.05
      : roupa == ${ROUPA.TOP_SAIA} ? 0.09
      : 0.07;
    float abre = roda * v * (0.5 + comprimento);
    float gluteo = mulher * (0.03 + max(aSilhueta.y - 1.0, 0.0) * 0.12) * max(-p.z, 0.0) * sino(y, 0.84, 0.09);
    float cintura = smoothstep(0.87, ${f(SAIA.topo)}, y);
    float rx = mix(0.205, 0.198, cintura) * e.x + 0.01 + abre;
    float rz = mix(0.14, 0.136, cintura) * e.y + 0.01 + abre + gluteo;
    return vec3(p.x * rx, y, p.z * rz);
  }

  if (regiao == ${R.COXA} || regiao == ${R.CANELA}) {
    bool esquerda = osso == ${OSSO.COXA_E} || osso == ${OSSO.CANELA_E};
    float eixo = (esquerda ? 1.0 : -1.0) * ${f(A.ladoQuadril)};
    float largura = regiao == ${R.COXA}
      ? 1.0 + (aSilhueta.y - 1.0) * 1.1 + peso * 0.3
      : 1.0 + peso * 0.18 - mulher * 0.06;
    if (roupa == ${ROUPA.TOP_CALCA}) {
      largura *= regiao == ${R.COXA} ? 1.15 : 1.0 + 1.1 * (1.0 - clamp(p.y / 0.46, 0.0, 1.0));
    }
    p.x = eixo + (p.x - eixo) * largura;
    p.z *= largura;
    return p;
  }

  if (regiao == ${R.PESCOCO}) {
    float fino = 1.0 - 0.16 * mulher;
    p.x *= fino;
    p.z = 0.005 + (p.z - 0.005) * fino;
    return p;
  }
  if (regiao == ${R.BRINCO} && aForma.x < 1.5) return vec3(0.0, 1.58, 0.0);
  if (regiao == ${R.CARGA}) p.y += aSilhueta.w;
  return p;
}

/**
 * Leva o vértice já moldado para a pose. A saia gira em volta do quadril
 * com a média dos ângulos das coxas (lado esquerdo segue a coxa esquerda) e
 * as mechas soltas balançam em volta da nuca, contra a inclinação da cabeça.
 */
vec3 posarVertice(Pose p, Junta j, vec3 r, int regiao) {
  if (regiao == ${R.SAIA}) {
    float naCoxa = clamp((${f(SAIA.topo)} - r.y) / 0.4, 0.0, 1.0) * 0.92;
    float naCanela = clamp((0.52 - r.y) / 0.14, 0.0, 1.0) * 0.9;
    float angulo = mix(p.coxa.y, p.coxa.x, aMolde.y) * naCoxa;
    float dobra = mix(p.joelho.y, p.joelho.x, aMolde.y) * naCanela;
    r.z *= mix(1.0, 0.45, min(1.0, abs(angulo) / 1.5708));
    Junta perna = filha(j, rotX(angulo), vec3(0.0, ${f(A.quadril)}, 0.0));
    Junta canela = filha(perna, rotX(dobra), vec3(0.0, ${f(A.joelho)}, 0.0));
    return canela.R * r + canela.t;
  }
  if (regiao == ${R.CABELO} && aMolde.x > 0.0) {
    vec3 nuca = vec3(0.0, 1.6, -0.06);
    float sd = aEstilo.z * 6.2831;
    float balanco = sin(aMarcha.x) * 0.16 * aMarcha.y + 0.05 * sin(uTempo * 1.3 + sd);
    float pende = -(p.cabeceio + p.tronco) * 0.85 + 0.1 * aMarcha.y * abs(cos(aMarcha.x));
    r = nuca + rotZ(balanco * aMolde.x) * rotX(pende * aMolde.x) * (r - nuca);
  }
  return j.R * r + j.t;
}
`;

const ANGULO_FENDA = ((SAIA.colunaFenda / SAIA.lados) * Math.PI * 2).toFixed(4);

/** Pose, junta e posição final do vértice; decide se ele some (ferramenta de outra pessoa, carga ausente). */
const ESQUELETO = /* glsl */ `
int regiaoPessoa = int(aPeca.w + 0.5);
Pose poseAtual = poseDaInstancia();
vDissolve = aTransicao.z;
Junta juntaAtual = juntaDoOsso(poseAtual, aOsso, aForma.z);
vec3 posicaoPessoa = posarVertice(poseAtual, juntaAtual, morfar(position, regiaoPessoa, int(aOsso + 0.5)), regiaoPessoa);
bool escudoNaMao = aEstilo.w > ${f(BIT_ESCUDO - 0.5)};
float ferramentaNaMao = aEstilo.w - (escudoNaMao ? ${f(BIT_ESCUDO)} : 0.0);
bool pecaDeEscudo = abs(aFerramenta - ${f(FERRAMENTA.ESCUDO)}) < 0.5;
bool sumir = (aFerramenta > 0.5 && (pecaDeEscudo ? !escudoNaMao : abs(aFerramenta - ferramentaNaMao) > 0.5))
  || (abs(aOsso - ${f(OSSO.CARGA)}) < 0.5 && aEstilo.y < 0.5);
vFenda = 0.0;
if (regiaoPessoa == ${R.SAIA} && int(aMarcha.w + 0.5) == ${ROUPA.VESTIDO_FENDA}) {
  vFenda = step(abs(atan(position.x, position.z) - ${ANGULO_FENDA}), 0.05) * smoothstep(0.3, 0.7, aMolde.x);
}
`;

/** Segundo tom da roupa (saia, calça, saiote): terracota, preto, creme, ocre e índigo. */
const FUNCOES_COR = /* glsl */ `
vec3 corSaia(float semente) {
  float k = fract(semente * 5.13);
  if (k < 0.24) return vec3(0.35, 0.09, 0.035);
  if (k < 0.44) return vec3(0.022, 0.016, 0.012);
  if (k < 0.66) return vec3(0.7, 0.55, 0.35);
  if (k < 0.84) return vec3(0.45, 0.22, 0.04);
  return vec3(0.03, 0.04, 0.12);
}

/** 0 = liso, 1 = faixas, 2 = chevrons, 3 = círculos. */
float estampa(int roupa, float semente, bool parteDeBaixo) {
  if (roupa == ${ROUPA.UNIFORME}) return 0.0;
  if (roupa == ${ROUPA.VESTIDO_ESTAMPADO}) return 2.0 + step(0.5, fract(semente * 13.7));
  if (roupa == ${ROUPA.TOP_SAIA} && parteDeBaixo) return fract(semente * 9.1) < 0.5 ? 3.0 : 1.0;
  return fract(semente * 5.7) < 0.22 ? 1.0 : 0.0;
}
`;

const COR_SHADER = /* glsl */ `
#ifdef USE_INSTANCING_COLOR
  int regiaoCor = int(aPeca.w + 0.5);
  int roupaCor = int(aMarcha.w + 0.5);
  vec3 corPele = mix(vec3(0.3, 0.16, 0.09), vec3(0.11, 0.055, 0.03), fract(aEstilo.z * 7.31));
  vec3 corCarga = mix(vec3(0.45, 0.17, 0.08), vec3(0.55, 0.45, 0.3), step(0.5, fract(aEstilo.z * 3.7)));
  int tipoCor = int(aTipoCor + 0.5);
  bool vestido = roupaCor == ${ROUPA.TUNICA_LONGA} || roupaCor == ${ROUPA.VESTIDO_JUSTO}
    || roupaCor == ${ROUPA.VESTIDO_FENDA} || roupaCor == ${ROUPA.VESTIDO_ESTAMPADO};
  bool barrigaDeFora = roupaCor == ${ROUPA.TORSO_NU} || roupaCor == ${ROUPA.TOP_CALCA} || roupaCor == ${ROUPA.TOP_SAIA};
  bool semManga = roupaCor == ${ROUPA.TORSO_NU} || (roupaCor >= ${ROUPA.VESTIDO_JUSTO} && roupaCor <= ${ROUPA.TOP_SAIA});
  if (regiaoCor == ${R.VENTRE} && barrigaDeFora) tipoCor = ${COR.PELE};
  else if ((regiaoCor == ${R.PEITO} || regiaoCor == ${R.BUSTO}) && roupaCor == ${ROUPA.TORSO_NU}) tipoCor = ${COR.PELE};
  else if (regiaoCor == ${R.BRACO} && semManga) tipoCor = ${COR.PELE};
  else if (regiaoCor == ${R.COXA}) tipoCor = roupaCor == ${ROUPA.TOP_CALCA} ? ${COR.SAIA} : ${COR.PELE};
  else if (regiaoCor == ${R.CANELA} && roupaCor == ${ROUPA.TOP_CALCA}) tipoCor = ${COR.SAIA};
  if (tipoCor == ${COR.SAIA} && vestido) tipoCor = ${COR.TUNICA};

  vPadrao = vec4(position, 0.0);
  bool roupaDoCorpo = regiaoCor != ${R.CABELO} && regiaoCor != ${R.RIGIDA};
  if (roupaDoCorpo && (tipoCor == ${COR.TUNICA} || tipoCor == ${COR.SAIA})) {
    vPadrao.w = estampa(roupaCor, aEstilo.z, tipoCor == ${COR.SAIA});
  }

  if (tipoCor == ${COR.PELE}) vColor.rgb = corPele;
  else if (tipoCor == ${COR.SAIA}) vColor.rgb = roupaCor == ${ROUPA.UNIFORME} ? vec3(0.11, 0.06, 0.035) : corSaia(aEstilo.z);
  else if (tipoCor == ${COR.CARGA}) vColor.rgb = corCarga;
  else if (tipoCor == ${COR.MADEIRA}) vColor.rgb = vec3(0.24, 0.14, 0.07);
  else if (tipoCor == ${COR.METAL}) vColor.rgb = vec3(0.42, 0.3, 0.18);
  else if (tipoCor == ${COR.BARRO}) vColor.rgb = vec3(0.62, 0.32, 0.17);
  else if (tipoCor == ${COR.PALHA}) vColor.rgb = vec3(0.62, 0.52, 0.28);
  else if (tipoCor == ${COR.COURO}) vColor.rgb = vec3(0.16, 0.09, 0.05);
  else if (tipoCor == ${COR.OURO}) vColor.rgb = vec3(0.78, 0.5, 0.12);
#endif
`;

const APLICAR_POSICAO = /* glsl */ `
transformed = posicaoPessoa;
if (sumir) transformed = vec3(0.0, 1.0, 0.0);
`;

const VARYINGS_FRAGMENTO = /* glsl */ `
varying vec4 vPadrao;
varying float vFenda;
varying float vDissolve;

/** Dither estável na tela (interleaved gradient noise) para sumir aos poucos sem transparência. */
bool dissolvido() {
  if (vDissolve < 0.001) return false;
  float ruido = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  return ruido < vDissolve;
}
`;

/** Fenda do vestido e estampas em coordenadas de repouso (a estampa acompanha o corpo). */
const ESTAMPA_FRAGMENTO = /* glsl */ `
if (vFenda > 0.3 || dissolvido()) discard;
if (vPadrao.w > 0.5) {
  vec3 q = vPadrao.xyz;
  float giro = atan(q.x, q.z);
  float marca;
  if (vPadrao.w < 1.5) {
    marca = step(0.64, fract(q.y * 12.0));
  } else if (vPadrao.w < 2.5) {
    marca = step(0.6, fract(q.y * 8.0 + abs(fract(giro * 1.9) - 0.5) * 1.4));
  } else {
    vec2 celula = fract(vec2(giro * 1.4, q.y * 6.0)) - 0.5;
    float d = length(celula);
    marca = max(step(d, 0.1), step(0.2, d) * step(d, 0.3));
  }
  float claro = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
  vec3 acento = claro > 0.3 ? vec3(0.3, 0.08, 0.03) : vec3(0.75, 0.6, 0.38);
  diffuseColor.rgb = mix(diffuseColor.rgb, acento, marca * 0.85);
}
`;

/**
 * Material das pessoas (corpo e cabelos usam o mesmo programa). `ambienteVertice`
 * é GLSL extra rodado no vertex shader (já com `instanceMatrix` disponível) e
 * `substituicoesFragmento` vale para quem usa luz filtrada por zona.
 */
export function criarMaterialPessoa(uTempo, { cabecalhoComum = "", ambienteVertice = "", substituicoesFragmento = [], chave }) {
  const material = new THREE.MeshStandardMaterial({ roughness: 0.92, flatShading: true });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTempo = uTempo;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${CABECALHO_PESSOA}\n${FUNCOES_COR}\n${cabecalhoComum}`)
      .replace("#include <color_vertex>", `#include <color_vertex>\n${COR_SHADER}`)
      .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>\n${ESQUELETO}\nobjectNormal = juntaAtual.R * objectNormal;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${APLICAR_POSICAO}\n${ambienteVertice}`);
    let frag = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${VARYINGS_FRAGMENTO}\n${cabecalhoComum}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${ESTAMPA_FRAGMENTO}`);
    for (const [de, para] of substituicoesFragmento) frag = frag.replace(de, para);
    shader.fragmentShader = frag;
  };
  material.customProgramCacheKey = () => `pessoa-${chave}`;
  return material;
}

/** Profundidade para as sombras, com o mesmo esqueleto e a mesma fenda. */
export function criarMaterialSombraPessoa(uTempo, chave) {
  const material = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTempo = uTempo;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${CABECALHO_PESSOA}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${ESQUELETO}\n${APLICAR_POSICAO}`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${VARYINGS_FRAGMENTO}`)
      .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>\nif (vFenda > 0.3 || dissolvido()) discard;`);
  };
  material.customProgramCacheKey = () => `pessoa-sombra-${chave}`;
  return material;
}

