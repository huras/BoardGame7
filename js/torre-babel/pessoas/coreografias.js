import { ARTICULACAO, ALTURA_ASSENTO, POSE } from "./rig-pessoa.js";

/**
 * Coreografias de transição: levantar da cama, descer do beliche, sair do
 * banco e largar o trabalho. Uma tabela de keyframes por apoio alimenta ao
 * mesmo tempo a CPU (raiz, câmera e ponto final) e o vertex shader (gerado
 * daqui), então corpo e raiz andam sempre juntos. As poses ficam escritas
 * para a saída pela esquerda (+x do corpo); a direita é espelhada.
 *
 * Referencial da âncora: a raiz da pessoa como o NPC estava (pés do deitado
 * no colchão, assento de quem está sentado), olhando para +z. Ângulos e
 * posições em unidades de repouso do corpo; a altura do chão vem em metros.
 */

/** Onde a pessoa estava apoiada quando o jogador a assumiu. O valor também é o id da coreografia. */
export const APOIO = { DE_PE: 0, CAMA: 1, BELICHE_ALTO: 2, ASSENTO_MESA: 3, ASSENTO_LIVRE: 4, TRABALHO: 5, CHAO: 6 };

/** Altura do quadril de chave: em relação ao colchão (âncora) ou ao chão. */
const BASE = { CAMA: 0, CHAO: 1 };

const Q = ARTICULACAO.quadril;
const SENTADO = ALTURA_ASSENTO + 0.06;
const MEIA_VOLTA = Math.PI / 2;

const NEUTRA = {
  deitar: 0,
  giro: 0,
  tronco: 0,
  torcao: 0,
  cabeceio: 0,
  olhar: 0,
  coxa: [0, 0],
  joelho: [0.05, 0.05],
  ombro: [0, 0],
  abre: [0.06, 0.06],
  cotovelo: [-0.15, -0.15],
};

const par = (v) => (Array.isArray(v) ? v : [v, v]);

/** Chave com pose própria; `q` = [x, altura, z] do quadril e `base` diz de onde a altura conta. */
function chave(t, base, q, pose) {
  const p = { ...NEUTRA, ...pose };
  for (const k of ["coxa", "joelho", "ombro", "abre", "cotovelo"]) p[k] = par(p[k]);
  return { t, base, q, pose: p };
}

/** Primeira chave: a pose viva do NPC. `q` só serve à CPU (a GPU usa a pose de verdade). */
function origem(base, q) {
  return { t: 0, origem: true, base, q };
}

/** Última chave: de pé (pose de andar parada) com a raiz em [x, z] e o giro final. */
function destino(x, z, giro) {
  return { t: 1, destino: true, base: BASE.CHAO, q: [x, Q, z], raiz: [x, z], giro };
}

const ACORDAR = {
  deitar: -MEIA_VOLTA,
  cabeceio: 0.35,
  olhar: 0.55,
  coxa: [-0.12, 0],
  joelho: [0.25, 0.08],
  ombro: [0.1, 0.05],
  cotovelo: [-0.5, -0.35],
  abre: [0.12, 0.05],
};
const RECLINAR = {
  deitar: -0.32,
  coxa: -MEIA_VOLTA + 0.32,
  joelho: [0.25, 0.15],
  tronco: 0.12,
  cabeceio: 0.15,
  olhar: 0.4,
  ombro: 0.55,
  cotovelo: -0.1,
  abre: 0.22,
};
const GIRAR_NA_CAMA = {
  giro: 0.55,
  coxa: [-1.45, -1.5],
  joelho: [0.7, 0.55],
  tronco: 0.12,
  cabeceio: 0.1,
  olhar: 0.3,
  ombro: [0.25, 0.3],
  cotovelo: -0.15,
  abre: [0.2, 0.25],
};

const COREOGRAFIAS = {
  [APOIO.CAMA]: {
    nome: "cama",
    duracao: 3.0,
    /** Daqui em diante o peso já está nos pés e o input acelera o resto. */
    cancelavel: 0.71,
    alturaApoio: 0.45,
    chaves: [
      origem(BASE.CAMA, [0, 0.16, -Q]),
      chave(0.09, BASE.CAMA, [0, 0.16, -Q], ACORDAR),
      chave(0.27, BASE.CAMA, [0, 0.1, -Q], RECLINAR),
      chave(0.38, BASE.CAMA, [0.12, 0.1, -Q], GIRAR_NA_CAMA),
      chave(0.5, BASE.CHAO, [0.3, SENTADO, -Q], {
        giro: MEIA_VOLTA, coxa: -MEIA_VOLTA, joelho: [1.5, 1.58], tronco: 0.15, cabeceio: 0.15,
        ombro: -0.3, cotovelo: -0.7, abre: -0.04,
      }),
      chave(0.6, BASE.CHAO, [0.33, SENTADO - 0.02, -Q], {
        giro: MEIA_VOLTA, coxa: -MEIA_VOLTA, joelho: [1.55, 1.6], tronco: 0.62, cabeceio: 0.15,
        ombro: -0.65, cotovelo: -0.35, abre: 0.02,
      }),
      chave(0.71, BASE.CHAO, [0.45, 0.7, -Q], {
        giro: MEIA_VOLTA, coxa: -0.9, joelho: 1.0, tronco: 0.5, cabeceio: 0.1, ombro: -0.3, cotovelo: -0.35,
      }),
      chave(0.84, BASE.CHAO, [0.7, Q, -Q], {
        giro: MEIA_VOLTA, joelho: 0.04, tronco: -0.12, cabeceio: -0.3, ombro: -2.75, cotovelo: -0.35, abre: 0.25,
      }),
      destino(0.7, -Q, MEIA_VOLTA),
    ],
  },
  [APOIO.BELICHE_ALTO]: {
    nome: "beliche",
    duracao: 3.4,
    cancelavel: 0.8,
    alturaApoio: 1.5,
    chaves: [
      origem(BASE.CAMA, [0, 0.16, -Q]),
      chave(0.07, BASE.CAMA, [0, 0.16, -Q], ACORDAR),
      chave(0.22, BASE.CAMA, [0, 0.1, -Q], RECLINAR),
      chave(0.32, BASE.CAMA, [0.12, 0.1, -Q], GIRAR_NA_CAMA),
      chave(0.44, BASE.CAMA, [0.3, 0.1, -Q], {
        giro: MEIA_VOLTA, coxa: -MEIA_VOLTA, joelho: [1.25, 1.4], tronco: 0.12, cabeceio: 0.25,
        ombro: 0.2, cotovelo: -0.1, abre: 0.18,
      }),
      chave(0.55, BASE.CAMA, [0.36, 0.12, -Q], {
        giro: MEIA_VOLTA, coxa: -1.45, joelho: 1.35, tronco: 0.4, cabeceio: 0.3, ombro: 0.4, cotovelo: -0.05, abre: 0.15,
      }),
      chave(0.63, BASE.CAMA, [0.58, 0.02, -Q], {
        giro: MEIA_VOLTA, coxa: [-1.0, -1.1], joelho: [0.8, 0.9], tronco: 0.2, ombro: 0.75, cotovelo: -0.05, abre: 0.2,
      }),
      chave(0.71, BASE.CHAO, [0.74, 1.08, -Q], {
        giro: MEIA_VOLTA, coxa: [-0.35, -0.25], joelho: [0.35, 0.3], tronco: 0.12, ombro: [-0.6, -0.5],
        cotovelo: -0.4, abre: 0.4,
      }),
      chave(0.78, BASE.CHAO, [0.8, 0.55, -Q], {
        giro: MEIA_VOLTA, coxa: [-1.4, -1.3], joelho: [1.9, 1.8], tronco: 0.6, cabeceio: 0.1,
        ombro: -0.7, cotovelo: -0.6, abre: 0.2,
      }),
      chave(0.89, BASE.CHAO, [0.8, 0.8, -Q], {
        giro: MEIA_VOLTA, coxa: -0.4, joelho: 0.6, tronco: 0.25, ombro: -0.2, cotovelo: -0.3,
      }),
      destino(0.8, -Q, MEIA_VOLTA),
    ],
  },
  [APOIO.ASSENTO_MESA]: {
    nome: "mesa",
    duracao: 1.3,
    cancelavel: 0.55,
    alturaApoio: 0,
    /** Tigela, copo e estilete ficam na mesa quando as mãos se apoiam. */
    soltaFerramenta: 0.22,
    chaves: [
      origem(BASE.CHAO, [0, SENTADO, 0]),
      chave(0.22, BASE.CHAO, [0, SENTADO, 0], {
        coxa: -MEIA_VOLTA, joelho: [1.45, 1.62], tronco: 0.3, cabeceio: 0.1, ombro: -0.8, cotovelo: -0.85, abre: 0.05,
      }),
      chave(0.45, BASE.CHAO, [0, SENTADO + 0.04, -0.12], {
        coxa: [-1.2, -1.45], joelho: [1.7, 1.55], tronco: 0.5, ombro: -0.95, cotovelo: -0.35, abre: 0.08,
      }),
      chave(0.7, BASE.CHAO, [0, 0.74, -0.26], {
        coxa: [-0.6, -0.85], joelho: [0.95, 1.0], tronco: 0.35, cabeceio: 0.05, ombro: -0.45, cotovelo: -0.4,
      }),
      destino(0, -0.3, 0),
    ],
  },
  [APOIO.ASSENTO_LIVRE]: {
    nome: "banco",
    duracao: 1.0,
    cancelavel: 0.5,
    alturaApoio: 0,
    soltaFerramenta: 0.35,
    chaves: [
      origem(BASE.CHAO, [0, SENTADO, 0]),
      chave(0.35, BASE.CHAO, [0, SENTADO, 0.02], {
        coxa: -MEIA_VOLTA, joelho: [1.65, 1.7], tronco: 0.6, cabeceio: 0.15, ombro: -0.45, cotovelo: -0.55,
      }),
      chave(0.66, BASE.CHAO, [0, 0.74, 0.18], {
        coxa: -0.85, joelho: 0.95, tronco: 0.42, ombro: -0.25, cotovelo: -0.3,
      }),
      destino(0, 0.4, 0),
    ],
  },
  [APOIO.TRABALHO]: {
    nome: "trabalho",
    duracao: 0.85,
    cancelavel: 0.4,
    alturaApoio: 0,
    chaves: [
      origem(BASE.CHAO, [0, 0.6, 0]),
      chave(0.5, BASE.CHAO, [0, 0.8, 0], {
        tronco: 0.18, cabeceio: 0.1, coxa: [-0.25, 0.08], joelho: [0.35, 0.15], ombro: [-0.15, -0.2],
        cotovelo: [-0.45, -0.4], abre: 0.08,
      }),
      destino(0, 0, 0),
    ],
  },
  /** Quem caiu de costas no combate (pés na âncora, cabeça para -z) senta, agacha e fica de pé. */
  [APOIO.CHAO]: {
    nome: "chao",
    duracao: 1.7,
    cancelavel: 0.75,
    alturaApoio: 0,
    chaves: [
      origem(BASE.CHAO, [0, 0.05, -Q]),
      chave(0.3, BASE.CHAO, [0, 0.1, -Q * 0.85], {
        coxa: -MEIA_VOLTA, joelho: [0.9, 0.35], tronco: 0.35, cabeceio: 0.15, ombro: [0.35, 0.25], cotovelo: -0.2, abre: 0.15,
      }),
      chave(0.55, BASE.CHAO, [0, 0.42, -0.42], {
        coxa: [-1.45, -1.3], joelho: [2.1, 1.9], tronco: 0.75, cabeceio: 0.1, ombro: -0.6, cotovelo: -0.5, abre: 0.1,
      }),
      chave(0.8, BASE.CHAO, [0, 0.74, -0.2], {
        coxa: [-0.7, -0.6], joelho: [1.0, 0.9], tronco: 0.4, cabeceio: 0.05, ombro: -0.3, cotovelo: -0.35,
      }),
      destino(0, -0.15, 0),
    ],
  },
};

export function coreografia(apoio) {
  return COREOGRAFIAS[apoio] ?? null;
}

/**
 * Pesos de Hermite (Catmull-Rom com tempos desiguais) das chaves i-1, i, i+1
 * e i+2 no instante `u`. Nas pontas a tangente é zero: começa e termina parado.
 */
const pesos = { i: 0, w: [0, 0, 0, 0] };
export function pesosHermite(tempos, u) {
  const n = tempos.length;
  let i = 0;
  for (let k = 1; k < n - 1; k++) if (u >= tempos[k]) i = k;
  const t1 = tempos[i];
  const t2 = tempos[i + 1];
  const dt = t2 - t1;
  const x = Math.min(1, Math.max(0, (u - t1) / dt));
  const a = i === 0 ? 0 : dt / (t2 - tempos[i - 1]);
  const b = i + 2 >= n ? 0 : dt / (tempos[i + 2] - t1);
  const x2 = x * x;
  const x3 = x2 * x;
  const h00 = 2 * x3 - 3 * x2 + 1;
  const h10 = x3 - 2 * x2 + x;
  const h01 = -2 * x3 + 3 * x2;
  const h11 = x3 - x2;
  pesos.i = i;
  pesos.w[0] = -h10 * a;
  pesos.w[1] = h00 - h11 * b;
  pesos.w[2] = h01 + h10 * a;
  pesos.w[3] = h11 * b;
  return pesos;
}

const temposCache = new Map();
function tempos(c) {
  let t = temposCache.get(c);
  if (!t) {
    t = c.chaves.map((k) => k.t);
    temposCache.set(c, t);
  }
  return t;
}

/** Quadril e giro de uma chave em metros no referencial da âncora (sem espelhar). */
function quadrilDaChave(c, k, s, saida) {
  const ch = c.chaves[k];
  saida.x = ch.q[0] * s;
  saida.y = ch.base === BASE.CHAO ? -c.alturaApoio + ch.q[1] * s : ch.q[1] * s;
  saida.z = ch.q[2] * s;
  saida.giro = ch.origem ? 0 : ch.destino ? ch.giro : ch.pose.giro;
}

const auxChave = { x: 0, y: 0, z: 0, giro: 0 };
const indices = [0, 0, 0, 0];

/**
 * Quadril (x, y, z em metros) e giro da coreografia no progresso `u`, no
 * referencial da âncora e já espelhado por `lado`. `s` é a escala da instância.
 */
export function amostrarQuadril(apoio, u, s, lado, saida) {
  const c = COREOGRAFIAS[apoio];
  const t = tempos(c);
  const { i, w } = pesosHermite(t, u);
  const n = t.length;
  saida.x = saida.y = saida.z = saida.giro = 0;
  indices[0] = Math.max(0, i - 1);
  indices[1] = i;
  indices[2] = i + 1;
  indices[3] = Math.min(n - 1, i + 2);
  for (let j = 0; j < 4; j++) {
    quadrilDaChave(c, indices[j], s, auxChave);
    saida.x += auxChave.x * w[j];
    saida.y += auxChave.y * w[j];
    saida.z += auxChave.z * w[j];
    saida.giro += auxChave.giro * w[j];
  }
  saida.x *= lado;
  saida.giro *= lado;
  return saida;
}

/** Raiz de quem terminou de levantar, em metros no referencial da âncora (y = chão). */
export function raizFinal(apoio, s, lado, saida) {
  const c = COREOGRAFIAS[apoio];
  const d = c.chaves[c.chaves.length - 1];
  saida.x = d.raiz[0] * s * lado;
  saida.y = -c.alturaApoio;
  saida.z = d.raiz[1] * s;
  saida.giro = d.giro * lado;
  return saida;
}

/** Leva um ponto do referencial da âncora para o mundo. */
export function ancoraParaMundo(ancora, lx, ly, lz, saida) {
  const c = Math.cos(ancora.guinada);
  const sn = Math.sin(ancora.guinada);
  saida.x = ancora.x + lx * c + lz * sn;
  saida.y = ancora.y + ly;
  saida.z = ancora.z - lx * sn + lz * c;
  return saida;
}

/** Código da coreografia no atributo da instância: id com o sinal do lado de saída. */
export function codigoCoreografia(apoio, lado) {
  return apoio * (lado < 0 ? -1 : 1);
}

const f = (v) => Number(v).toFixed(4);
const v2 = (p) => `vec2(${f(p[0])}, ${f(p[1])})`;

function glslChave(c, ch) {
  const p = ch.pose;
  const y = ch.base === BASE.CHAO ? `chao + ${f(ch.q[1])}` : f(ch.q[1]);
  return `montarChave(${f(p.deitar)}, ${f(p.giro)}, vec3(${f(ch.q[0])}, ${y}, ${f(ch.q[2])}), ${f(p.tronco)}, ${f(p.torcao)}, ${f(p.cabeceio)}, ${f(p.olhar)}, ${v2(p.coxa)}, ${v2(p.joelho)}, ${v2(p.ombro)}, ${v2(p.abre)}, ${v2(p.cotovelo)})`;
}

function glslCoreografia(id, c) {
  const n = c.chaves.length;
  const ultima = n - 1;
  const fim = c.chaves[ultima];
  const casos = c.chaves
    .map((ch, k) => (ch.origem || ch.destino ? "" : `  ${k === 1 ? "if" : "else if"} (k == ${k}) p = ${glslChave(c, ch)};`))
    .filter(Boolean)
    .join("\n");
  return /* glsl */ `
Pose chaveCoreografia${id}(int k, Pose origem, Pose destino, float chao, float lado) {
  if (k == 0) return origem;
  if (k == ${ultima}) return destino;
  Pose p = origem;
${casos}
  if (lado < 0.0) espelhar(p);
  return p;
}

Pose coreografia${id}(float u, Pose origem, Pose destino, float invS, float lado) {
  float chao = ${f(-c.alturaApoio)} * invS;
  float T[${n}] = float[${n}](${c.chaves.map((ch) => f(ch.t)).join(", ")});
  int i = 0;
  for (int k = 1; k < ${n - 1}; k++) { if (u >= T[k]) i = k; }
  posicionarDestino(destino, vec2(${f(fim.raiz[0])} * lado, ${f(fim.raiz[1])}), chao, ${f(fim.giro)} * lado);
  float t0 = T[max(i - 1, 0)];
  float t1 = T[i];
  float t2 = T[i + 1];
  float t3 = T[min(i + 2, ${ultima})];
  vec4 w = pesosHermite(u, t0, t1, t2, t3, i == 0, i + 2 > ${ultima});
  return combinar(
    chaveCoreografia${id}(max(i - 1, 0), origem, destino, chao, lado),
    chaveCoreografia${id}(i, origem, destino, chao, lado),
    chaveCoreografia${id}(i + 1, origem, destino, chao, lado),
    chaveCoreografia${id}(min(i + 2, ${ultima}), origem, destino, chao, lado),
    w
  );
}
`;
}

/**
 * GLSL das coreografias para o vertex shader das pessoas: monta as chaves,
 * combina quatro com os pesos de Hermite (os mesmos da CPU) e escolhe a
 * coreografia pelo código da instância.
 */
export function glslCoreografias() {
  const ids = Object.keys(COREOGRAFIAS).map(Number);
  const despacho = ids
    .map((id, k) => `  ${k === 0 ? "if" : "else if"} (id == ${id}) p = coreografia${id}(u, origem, destino, invS, lado);`)
    .join("\n");
  return /* glsl */ `
vec4 pesosHermite(float u, float t0, float t1, float t2, float t3, bool inicio, bool fim) {
  float dt = t2 - t1;
  float x = clamp((u - t1) / dt, 0.0, 1.0);
  float a = inicio ? 0.0 : dt / (t2 - t0);
  float b = fim ? 0.0 : dt / (t3 - t1);
  float x2 = x * x;
  float x3 = x2 * x;
  float h00 = 2.0 * x3 - 3.0 * x2 + 1.0;
  float h10 = x3 - 2.0 * x2 + x;
  float h01 = -2.0 * x3 + 3.0 * x2;
  float h11 = x3 - x2;
  return vec4(-h10 * a, h00 - h11 * b, h01 + h10 * a, h11 * b);
}

${ids.map((id) => glslCoreografia(id, COREOGRAFIAS[id])).join("\n")}

/** Pose de quem está em coreografia: (progresso, pose de origem, dissolve, código com o lado). */
Pose poseDeCoreografia(vec4 transicao, float fase, float amp, float carga, float semente, float ferramenta, float invS) {
  float u = clamp(transicao.x, 0.0, 1.0);
  float lado = transicao.w < 0.0 ? -1.0 : 1.0;
  int id = int(abs(transicao.w) + 0.5);
  Pose origem = calcularPose(transicao.y, fase, amp, carga, semente, ferramenta, 1.0);
  origem.quadril = quadrilDaPose(origem);
  Pose destino = calcularPose(${f(POSE.ANDAR)}, fase, 0.0, carga, semente, ferramenta, 0.0);
  Pose p = origem;
${despacho}
  ancorar(p);
  return p;
}
`;
}
