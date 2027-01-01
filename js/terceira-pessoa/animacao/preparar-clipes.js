import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { PREFIXO_MIXAMO } from "../../manequim-lowpoly/retarget-mixamo.js";

/** Arquivos do Female Basic Locomotion Pack (Mixamo), já com nomes normalizados. */
export const ARQUIVOS_LOCOMOCAO = [
  "parada",
  "andando",
  "correndo",
  "disparada",
  "estrafe-esq",
  "estrafe-dir",
  "estrafe-esq-andando",
  "estrafe-dir-andando",
  "virar-esq",
  "virar-dir",
  "virar-esq-2",
  "virar-dir-2",
  "pulo",
];
const CICLICOS = [
  "andando",
  "correndo",
  "disparada",
  "estrafe-esq",
  "estrafe-dir",
  "estrafe-esq-andando",
  "estrafe-dir-andando",
  "agachado-frente",
  "agachado-esq",
  "agachado-tras",
  "agachado-dir",
];
const VIRADAS = ["virar-esq", "virar-dir", "virar-esq-2", "virar-dir-2", "agachado-virar-esq", "agachado-virar-dir"];
/** Clipes tocados uma vez, sem análise além da duração. */
const UNICOS = [
  "parada",
  "agachado-parado",
  "agachar",
  "levantar",
  "agachado-para-corrida",
  "sentada",
  "falando",
  "falando-2",
  "falando-3",
  "discutindo",
  "discutindo-2",
  "gritando",
];
/** Fração da altura final do quadril a partir da qual o levantar do chão já conta como de pé. */
const FRACAO_DE_PE = 0.9;
const AMOSTRAS = 64;
/** Salto de guinada entre amostras que indica o quadro final "voltando" ao início. */
const SALTO_GUINADA = THREE.MathUtils.degToRad(30);
/** Abaixo disso, a virada é só passo no lugar (a rotação foi tirada do arquivo). */
const GUINADA_MINIMA = THREE.MathUtils.degToRad(20);

/** Primeira animação com trilhas: FBX exportado com malha pode trazer um "Take 001" vazio antes. */
export function animacaoDoArquivo(raiz) {
  return raiz.animations.find((a) => a.tracks.length > 0) ?? null;
}

/**
 * Baixa os FBX do pack em paralelo. O esqueleto do primeiro (parada) vira a fonte única:
 * todos os clipes usam os mesmos nomes de osso e tocam nele.
 * @param {string} base URL da pasta
 */
export async function carregarPackLocomocao(base) {
  const carregador = new FBXLoader();
  const lidos = await Promise.all(
    ARQUIVOS_LOCOMOCAO.map(async (nome) => {
      const resposta = await fetch(`${base}/${nome}.fbx`);
      if (!resposta.ok) throw new Error(`Falha ao baixar "${nome}" (${resposta.status}).`);
      const raiz = carregador.parse(await resposta.arrayBuffer(), "");
      const clipe = animacaoDoArquivo(raiz);
      if (!clipe) throw new Error(`"${nome}" não tem animação.`);
      clipe.name = nome;
      return { nome, raiz, clipe };
    }),
  );
  return { raiz: lidos[0].raiz, clipes: new Map(lidos.map(({ nome, clipe }) => [nome, clipe])) };
}

/**
 * Clipes opcionais da camada de combate (upper body). O nome do arquivo é o slot.
 * Só entram os arquivos que existem na pasta: sem nenhum, a mira é toda procedural.
 */
export const SLOTS_COMBATE = ["transformar", "mira-parada", "disparo", "disparo-carregado", "carregando"];
const URLS_COMBATE = import.meta.glob("../../../assets/mixamo/combate-feminino/*.fbx", {
  query: "?url",
  import: "default",
  eager: true,
});

/**
 * Baixa os FBX opcionais de uma pasta (o nome do arquivo é o slot). Arquivo fora da lista ou que
 * falha só gera aviso: o jogo segue sem aquele clipe.
 * @param {Record<string, string>} urls caminho → URL (de `import.meta.glob`)
 * @param {readonly string[]} slots nomes aceitos
 * @param {{ rotulo: string, avisarIgnorado?: boolean }} opcoes
 * @returns {Promise<Map<string, THREE.AnimationClip>>} slot → clipe
 */
export async function carregarPackOpcional(urls, slots, { rotulo, avisarIgnorado = false }) {
  const carregador = new FBXLoader();
  const arquivos = Object.entries(urls)
    .map(([caminho, url]) => ({ slot: caminho.split("/").pop().replace(/\.fbx$/i, ""), url }))
    .filter(({ slot }) => {
      if (slots.includes(slot)) return true;
      if (avisarIgnorado) console.warn(`Clipe ${rotulo} "${slot}" ignorado: use um destes nomes: ${slots.join(", ")}.`);
      return false;
    });
  const lidos = await Promise.all(
    arquivos.map(async ({ slot, url }) => {
      try {
        const resposta = await fetch(url);
        if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
        const clipe = animacaoDoArquivo(carregador.parse(await resposta.arrayBuffer(), ""));
        if (!clipe) throw new Error("sem animação");
        clipe.name = slot;
        return [slot, clipe];
      } catch (erro) {
        console.warn(`Clipe ${rotulo} "${slot}" não carregou (${erro.message}).`);
        return null;
      }
    }),
  );
  return new Map(lidos.filter(Boolean));
}

/** @returns {Promise<Map<string, THREE.AnimationClip>>} slot → clipe */
export function carregarPackCombate() {
  return carregarPackOpcional(URLS_COMBATE, SLOTS_COMBATE, { rotulo: "de combate", avisarIgnorado: true });
}

/**
 * Clipes opcionais do pack extra (agachar e levantar do chão). O nome do arquivo é o slot.
 * Sem eles o jogo roda sem agachar e as desligadas nascem de pé.
 */
export const SLOTS_EXTRAS = [
  "agachado-parado",
  "agachado-frente",
  "agachado-tras",
  "agachado-esq",
  "agachado-dir",
  "agachado-virar-esq",
  "agachado-virar-dir",
  "agachar",
  "levantar",
  "agachado-para-corrida",
  "levantar-do-chao",
];
const URLS_EXTRAS = import.meta.glob("../../../assets/mixamo/agachar-feminino/*.fbx", {
  query: "?url",
  import: "default",
  eager: true,
});

/** @returns {Promise<Map<string, THREE.AnimationClip>>} slot → clipe */
export function carregarPackExtras() {
  return carregarPackOpcional(URLS_EXTRAS, SLOTS_EXTRAS, { rotulo: "extra" });
}

/**
 * Clipes opcionais da pilotagem: sentada no cockpit e levantando para sair (toca no desembarque,
 * antes da tela escurecer). Sem eles, a piloto fica na pose de pé e a troca é só no escuro.
 */
export const SLOTS_PILOTAGEM = ["sentada", "sair-cabine"];
const URLS_PILOTAGEM = import.meta.glob("../../../assets/mixamo/pilotagem-feminino/*.fbx", {
  query: "?url",
  import: "default",
  eager: true,
});

/** @returns {Promise<Map<string, THREE.AnimationClip>>} slot → clipe */
export function carregarPackPilotagem() {
  return carregarPackOpcional(URLS_PILOTAGEM, SLOTS_PILOTAGEM, { rotulo: "de pilotagem" });
}

/**
 * Clipes opcionais da escada de marinheiro: o ciclo de subir e a saída por cima. Sem o ciclo, as
 * escadas ficam só de enfeite (com colisão).
 */
export const SLOTS_ESCADA = ["subir-escada", "sair-escada-topo"];
const URLS_ESCADA = import.meta.glob("../../../assets/mixamo/escada-feminino/*.fbx", {
  query: "?url",
  import: "default",
  eager: true,
});

/** @returns {Promise<Map<string, THREE.AnimationClip>>} slot → clipe */
export function carregarPackEscada() {
  return carregarPackOpcional(URLS_ESCADA, SLOTS_ESCADA, { rotulo: "de escada" });
}

/**
 * Clipes opcionais da borda: o pulo que agarra, a pendurada e a subida. Sem os três, as bordas
 * continuam só puláveis. Deslocar, descer e pular da parede entram quando o arquivo existe.
 */
export const SLOTS_BORDA = [
  "pular-pendurar",
  "pendurada",
  "subir-borda",
  "deslocar-esq",
  "deslocar-dir",
  "descer-borda",
  "pular-parede",
];
const URLS_BORDA = import.meta.glob("../../../assets/mixamo/borda-feminino/*.fbx", {
  query: "?url",
  import: "default",
  eager: true,
});

/** @returns {Promise<Map<string, THREE.AnimationClip>>} slot → clipe */
export function carregarPackBorda() {
  return carregarPackOpcional(URLS_BORDA, SLOTS_BORDA, { rotulo: "de borda" });
}

/** Clipe opcional do arremesso da lança. Sem ele, o arremesso usa só a pose procedural. */
export const SLOTS_LANCA = ["arremessar-lanca"];
const URLS_LANCA = import.meta.glob("../../../assets/mixamo/lanca-feminino/*.fbx", {
  query: "?url",
  import: "default",
  eager: true,
});

/** @returns {Promise<Map<string, THREE.AnimationClip>>} slot → clipe */
export function carregarPackLanca() {
  return carregarPackOpcional(URLS_LANCA, SLOTS_LANCA, { rotulo: "de lança" });
}

/** Clipes de conversa em pé, do Female Basic Locomotion Pack. */
export const SLOTS_FALA = ["falando", "falando-2", "falando-3", "discutindo", "discutindo-2", "gritando"];
const URLS_FALA = import.meta.glob("../../../assets/mixamo/fala-feminina/*.fbx", {
  query: "?url",
  import: "default",
  eager: true,
});

/** @returns {Promise<Map<string, THREE.AnimationClip>>} slot → clipe */
export function carregarPackFala() {
  return carregarPackOpcional(URLS_FALA, SLOTS_FALA, { rotulo: "de fala" });
}

export function mapearOssos(raiz) {
  const ossos = new Map();
  raiz.traverse((obj) => {
    const chave = obj.name.replace(PREFIXO_MIXAMO, "");
    if (!ossos.has(chave) || (obj.isBone && !ossos.get(chave).isBone)) ossos.set(chave, obj);
  });
  return ossos;
}

export function trilhaDoQuadril(clipe, propriedade) {
  return clipe.tracks.find((t) => t.name.replace(PREFIXO_MIXAMO, "").startsWith(`Hips.${propriedade}`));
}

/** Rumo (rad) de um quaternion no plano: para onde ele leva o +Z. */
function rumo(q) {
  const v = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
  return Math.atan2(v.x, v.z);
}

/**
 * Amostrador de pose: põe o esqueleto fonte no tempo pedido de um clipe e lê ossos no espaço da raiz.
 * Usa um mixer próprio, descartado no fim da análise.
 */
export function criarAmostrador(raiz, ossos) {
  const mixer = new THREE.AnimationMixer(raiz);
  const invMatriz = new THREE.Matrix4();
  return {
    posar(clipe, t) {
      const acao = mixer.clipAction(clipe);
      mixer.stopAllAction();
      acao.reset().play();
      acao.time = t;
      mixer.update(0);
      raiz.updateMatrixWorld(true);
      invMatriz.copy(raiz.matrixWorld).invert();
    },
    pos(nome, alvo = new THREE.Vector3()) {
      return ossos.get(nome).getWorldPosition(alvo).applyMatrix4(invMatriz);
    },
    liberar() {
      mixer.stopAllAction();
      mixer.uncacheRoot(raiz);
    },
  };
}

/**
 * Root motion: o quadril do arquivo anda pelo chão. O deslocamento do ciclo vira a velocidade
 * nativa e só a parte linear (deriva) sai da trilha: o balanço lateral e o vaivém ficam.
 * @returns {{ x: number, z: number }} velocidade no espaço da raiz (unidades da fonte/s)
 */
export function extrairDeslocamento(clipe, quadril) {
  const trilha = trilhaDoQuadril(clipe, "position");
  if (!trilha) return { x: 0, z: 0 };
  const v = trilha.values;
  const tempos = trilha.times;
  const n = tempos.length;
  const ultimo = (n - 1) * 3;
  const total = new THREE.Vector3(v[ultimo] - v[0], 0, v[ultimo + 2] - v[2]);
  const duracao = tempos[n - 1] - tempos[0];
  if (duracao <= 0) return { x: 0, z: 0 };
  for (let i = 0; i < n; i += 1) {
    const u = (tempos[i] - tempos[0]) / duracao;
    v[i * 3] -= total.x * u;
    v[i * 3 + 2] -= total.z * u;
  }
  const escalaPai = quadril.parent.getWorldScale(new THREE.Vector3());
  total.multiply(escalaPai).applyQuaternion(quadril.parent.getWorldQuaternion(new THREE.Quaternion()));
  return { x: total.x / duracao, z: total.z / duracao };
}

/**
 * Fase de referência de um clipe cíclico já no lugar: o pé esquerdo mais à frente na direção
 * do movimento (toque do calcanhar). Tocado ao contrário, a referência é o pé esquerdo mais atrás.
 */
export function medirFase(amostrador, clipe, velocidade) {
  const modulo = Math.hypot(velocidade.x, velocidade.z);
  if (modulo < 1e-3) return { fase: 0, faseTras: 0 };
  const dx = velocidade.x / modulo;
  const dz = velocidade.z / modulo;
  const n = AMOSTRAS;
  let fase = 0;
  let faseTras = 0;
  let maisFrente = -Infinity;
  let maisTras = Infinity;
  for (let i = 0; i < n; i += 1) {
    amostrador.posar(clipe, (i / n) * clipe.duration);
    const pe = amostrador.pos("LeftFoot");
    const frente = pe.x * dx + pe.z * dz;
    if (frente > maisFrente) {
      maisFrente = frente;
      fase = i / n;
    }
    if (frente < maisTras) {
      maisTras = frente;
      faseTras = i / n;
    }
  }
  return { fase, faseTras };
}

/**
 * Viradas no lugar: a guinada do quadril vira uma curva (para girar a cápsula) e é tirada
 * do clipe, para o corpo ficar parado enquanto a cápsula gira. O quadro final que volta ao
 * início é tratado como continuação do último giro.
 */
export function extrairGuinada(clipe, quadril) {
  const trilha = trilhaDoQuadril(clipe, "quaternion");
  const qPai = quadril.parent.getWorldQuaternion(new THREE.Quaternion());
  const invPai = qPai.clone().invert();
  const q = new THREE.Quaternion();
  const qMundo = new THREE.Quaternion();
  const inicio = new THREE.Quaternion().fromArray(trilha.values, 0).premultiply(qPai);
  const invInicio = inicio.clone().invert();
  const tempos = Array.from(trilha.times);
  const guinadas = [];
  let anterior = 0;
  let travada = null;
  for (let i = 0; i < tempos.length; i += 1) {
    qMundo.fromArray(trilha.values, i * 4).premultiply(qPai);
    let g = rumo(q.copy(qMundo).multiply(invInicio));
    g = anterior + Math.atan2(Math.sin(g - anterior), Math.cos(g - anterior));
    if (travada === null && i > 0 && Math.abs(g - anterior) > SALTO_GUINADA) travada = anterior;
    guinadas.push(travada ?? g);
    anterior = g;
  }
  const total = guinadas[guinadas.length - 1];
  if (Math.abs(total) < GUINADA_MINIMA) return { total: 0, guinadaEm: () => 0 };

  const giro = new THREE.Quaternion();
  const eixoY = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < tempos.length; i += 1) {
    qMundo.fromArray(trilha.values, i * 4).premultiply(qPai);
    // Tira só a guinada acumulada do quadro (sem o salto final, que já não tem giro).
    const g = rumo(q.copy(qMundo).multiply(invInicio));
    giro.setFromAxisAngle(eixoY, -g);
    qMundo.premultiply(giro).premultiply(invPai);
    qMundo.toArray(trilha.values, i * 4);
  }

  return {
    total,
    /** Guinada acumulada (rad) no tempo t do clipe, interpolada entre quadros. */
    guinadaEm(t) {
      if (t <= tempos[0]) return guinadas[0];
      for (let i = 1; i < tempos.length; i += 1) {
        if (t <= tempos[i]) {
          const u = (t - tempos[i - 1]) / (tempos[i] - tempos[i - 1]);
          return guinadas[i - 1] + (guinadas[i] - guinadas[i - 1]) * u;
        }
      }
      return total;
    },
  };
}

/**
 * Pulo: acha agachamento, decolagem, ápice, pouso e assentamento pela altura do quadril.
 * Entre decolagem e pouso a altura vira a de pé, porque quem sobe é a cápsula (física).
 */
export function extrairFasesPulo(clipe) {
  const trilha = trilhaDoQuadril(clipe, "position");
  const tempos = trilha.times;
  const y = (i) => trilha.values[i * 3 + 1];
  const n = tempos.length;
  const dePe = y(0);
  let iAgacha = 0;
  for (let i = 0; i < n; i += 1) if (y(i) < y(iAgacha)) iAgacha = i;
  let iApice = iAgacha;
  for (let i = iAgacha; i < n; i += 1) if (y(i) > y(iApice)) iApice = i;
  let iDecola = iAgacha;
  while (iDecola < iApice && y(iDecola) < dePe) iDecola += 1;
  let iPouso = iApice;
  while (iPouso < n - 1 && y(iPouso) > dePe) iPouso += 1;
  let iFundo = iPouso;
  for (let i = iPouso; i < n; i += 1) if (y(i) < y(iFundo)) iFundo = i;
  let iAssenta = iFundo;
  while (iAssenta < n - 1 && Math.abs(y(iAssenta) - dePe) > 1.5) iAssenta += 1;

  for (let i = iDecola; i <= iPouso; i += 1) trilha.values[i * 3 + 1] = dePe;

  return {
    agacha: tempos[iAgacha],
    decolagem: tempos[iDecola],
    apice: tempos[iApice],
    pouso: tempos[iPouso],
    fundoPouso: tempos[iFundo],
    assentado: tempos[iAssenta],
    /** Quanto o quadril sobe no arquivo (unidades da fonte): referência da altura do pulo. */
    alturaArquivo: y(iApice) - dePe,
  };
}

/**
 * Levantar do chão: em que tempo o quadril já chegou perto da altura final (de pé).
 * A deriva horizontal sai como velocidade (root motion aplicado na cápsula).
 */
function extrairLevantarDoChao(clipe) {
  const trilha = trilhaDoQuadril(clipe, "position");
  if (!trilha) return { dePe: clipe.duration };
  const n = trilha.times.length;
  const final = trilha.values[(n - 1) * 3 + 1];
  const inicial = trilha.values[1];
  const limiar = inicial + (final - inicial) * FRACAO_DE_PE;
  let i = 0;
  while (i < n - 1 && trilha.values[i * 3 + 1] < limiar) i += 1;
  return { dePe: trilha.times[i] };
}

/** Altura média do quadril num clipe (unidades da fonte), ou null sem trilha de posição. */
function alturaMediaQuadril(clipe) {
  const trilha = trilhaDoQuadril(clipe, "position");
  if (!trilha) return null;
  const n = trilha.times.length;
  let soma = 0;
  for (let i = 0; i < n; i += 1) soma += trilha.values[i * 3 + 1];
  return soma / n;
}

/**
 * Tempo em que o quadril cruza `altura` (interpolado entre quadros): descendo (agachar) ou
 * subindo (levantar). Os clipes de transição agacham mais fundo que o agachado parado; cortados
 * nessa altura, entram e saem casando com ele em vez de afundar e voltar.
 */
function tempoNaAltura(clipe, altura, descendo) {
  const trilha = trilhaDoQuadril(clipe, "position");
  if (!trilha) return null;
  const { times, values } = trilha;
  for (let i = 1; i < times.length; i += 1) {
    const a = values[(i - 1) * 3 + 1];
    const b = values[i * 3 + 1];
    const cruzou = descendo ? a > altura && b <= altura : a < altura && b >= altura;
    if (cruzou) return times[i - 1] + ((altura - a) / (b - a)) * (times[i] - times[i - 1]);
  }
  return null;
}

/* ---------- escada de marinheiro ---------- */

const EIXO_Y = new THREE.Vector3(0, 1, 0);
const MEMBROS = ["LeftHand", "RightHand", "LeftFoot", "RightFoot"];
/** Fim do clipe de topo: a partir de quando o quadril já não anda mais que isto (unidades da fonte). */
const QUADRIL_PARADO = 2;

/**
 * Deixa um clipe de escada no referencial da escada: quadro 0 com o quadril em x = z = 0 e de
 * frente para +Z (degraus à frente). O rumo vai para o múltiplo de 90° mais perto: as escadas da
 * Mixamo são alinhadas aos eixos e o quadril balança, a escada não.
 */
function normalizarEscada(clipe, quadril) {
  const tp = trilhaDoQuadril(clipe, "position");
  const tq = trilhaDoQuadril(clipe, "quaternion");
  if (!tp || !tq) return false;
  const qPai = quadril.parent.getWorldQuaternion(new THREE.Quaternion());
  const invPai = qPai.clone().invert();
  const escalaPai = quadril.parent.getWorldScale(new THREE.Vector3());
  const rumo0 = rumo(new THREE.Quaternion().fromArray(tq.values, 0).premultiply(qPai));
  const giro = new THREE.Quaternion().setFromAxisAngle(EIXO_Y, -Math.round(rumo0 / (Math.PI / 2)) * (Math.PI / 2));
  const origem = new THREE.Vector3().fromArray(tp.values, 0).multiply(escalaPai).applyQuaternion(qPai);
  origem.y = 0;
  const p = new THREE.Vector3();
  for (let i = 0; i < tp.times.length; i += 1) {
    p.fromArray(tp.values, i * 3).multiply(escalaPai).applyQuaternion(qPai);
    p.sub(origem).applyQuaternion(giro).applyQuaternion(invPai).divide(escalaPai);
    p.toArray(tp.values, i * 3);
  }
  const q = new THREE.Quaternion();
  for (let i = 0; i < tq.times.length; i += 1) {
    q.fromArray(tq.values, i * 4).premultiply(qPai).premultiply(giro).premultiply(invPai);
    q.toArray(tq.values, i * 4);
  }
  return true;
}

/** Tornozelo e quadril de pé (quadro 0 da parada): referências de chão para as pegadas. */
function medirReferenciaDePe(amostrador, parada) {
  amostrador.posar(parada, 0);
  return {
    tornozelo: Math.min(amostrador.pos("LeftFoot").y, amostrador.pos("RightFoot").y),
    quadrilEmPe: amostrador.pos("Hips").y,
  };
}

/** Mãos no quadro já posado: altura da esquerda e o centro das duas em relação ao quadril. */
function lerMaos(amostrador) {
  const esquerda = amostrador.pos("LeftHand");
  const direita = amostrador.pos("RightHand");
  const quadril = amostrador.pos("Hips");
  return {
    maoRef: esquerda.y,
    maosFrente: (esquerda.z + direita.z) / 2 - quadril.z,
    maosLado: (esquerda.x + direita.x) / 2 - quadril.x,
    quadril,
  };
}

/**
 * Ciclo de subir: a subida do ciclo sai da trilha (quem sobe é o corpo, travado nos degraus) e
 * vira `subidaCiclo`. Mede a pegada do quadro 0 e as fases de descanso (uma em cada metade do
 * ciclo) onde os membros, somados, menos andam em relação à escada.
 */
function analisarSubida(clipe, quadril, amostrador, referencia) {
  if (!normalizarEscada(clipe, quadril)) return null;
  const tp = trilhaDoQuadril(clipe, "position");
  const v = tp.values;
  const n = tp.times.length;
  const ultimo = (n - 1) * 3;
  const deriva = new THREE.Vector3(v[ultimo] - v[0], v[ultimo + 1] - v[1], v[ultimo + 2] - v[2]);
  const duracao = tp.times[n - 1] - tp.times[0];
  for (let i = 0; i < n; i += 1) {
    const u = (tp.times[i] - tp.times[0]) / duracao;
    v[i * 3] -= deriva.x * u;
    v[i * 3 + 1] -= deriva.y * u;
    v[i * 3 + 2] -= deriva.z * u;
  }
  const escalaPai = quadril.parent.getWorldScale(new THREE.Vector3());
  const subidaCiclo = deriva.multiply(escalaPai).applyQuaternion(quadril.parent.getWorldQuaternion(new THREE.Quaternion())).y;

  amostrador.posar(clipe, 0);
  const maos = lerMaos(amostrador);
  const pes = Math.min(amostrador.pos("LeftFoot").y, amostrador.pos("RightFoot").y);

  const amostras = [];
  for (let i = 0; i <= AMOSTRAS; i += 1) {
    amostrador.posar(clipe, Math.min(clipe.duration - 1e-4, (i / AMOSTRAS) * clipe.duration));
    amostras.push(MEMBROS.map((nome) => amostrador.pos(nome).add(new THREE.Vector3(0, (subidaCiclo * i) / AMOSTRAS, 0))));
  }
  const andar = (i) => MEMBROS.reduce((soma, _, k) => soma + amostras[i + 1][k].distanceTo(amostras[i][k]), 0);
  const fasesDescanso = [0, 0.5].map((inicio) => {
    let melhor = inicio;
    let menor = Infinity;
    for (let i = Math.round(inicio * AMOSTRAS); i < Math.round((inicio + 0.5) * AMOSTRAS); i += 1) {
      const a = andar(i);
      if (a < menor) {
        menor = a;
        melhor = (i + 0.5) / AMOSTRAS;
      }
    }
    return melhor;
  });

  return {
    clipe,
    duracao: clipe.duration,
    fasesDescanso,
    metros: {
      subidaCiclo,
      maoRef: maos.maoRef,
      maosFrente: maos.maosFrente,
      maosLado: maos.maosLado,
      quadril0: maos.quadril.y,
      maoMontar: maos.maoRef - (pes - referencia.tornozelo),
      quadrilEmPe: referencia.quadrilEmPe,
    },
  };
}

/**
 * Sair por cima: começa na mesma pegada do ciclo (mão esquerda num degrau) e termina de pé no piso,
 * à frente da escada. O deslocamento fica na trilha; mede onde o piso fica em relação à pegada e
 * onde ela termina. `inicioReverso`: o fim parado não conta para entrar pelo topo.
 */
function analisarSaidaTopo(clipe, quadril, amostrador, referencia) {
  if (!normalizarEscada(clipe, quadril)) return null;
  amostrador.posar(clipe, 0);
  const maos = lerMaos(amostrador);
  amostrador.posar(clipe, clipe.duration);
  const pes = Math.min(amostrador.pos("LeftFoot").y, amostrador.pos("RightFoot").y);
  const quadrilFim = amostrador.pos("Hips");
  const chaoFinal = pes - referencia.tornozelo;

  const tp = trilhaDoQuadril(clipe, "position");
  const v = tp.values;
  const n = tp.times.length;
  const fim = new THREE.Vector3().fromArray(v, (n - 1) * 3);
  const p = new THREE.Vector3();
  let i = n - 1;
  while (i > 0 && p.fromArray(v, (i - 1) * 3).distanceTo(fim) < QUADRIL_PARADO) i -= 1;

  return {
    clipe,
    duracao: clipe.duration,
    inicioReverso: tp.times[i],
    metros: {
      maoRef: maos.maoRef,
      maosFrente: maos.maosFrente,
      maosLado: maos.maosLado,
      maoTopo: chaoFinal - maos.maoRef,
      fimFrente: quadrilFim.z - maos.quadril.z,
      fimLado: quadrilFim.x - maos.quadril.x,
    },
  };
}

/** Média das duas mãos no quadro já posado, no espaço da raiz. */
function maosMedias(amostrador) {
  const e = amostrador.pos("LeftHand");
  const d = amostrador.pos("RightHand");
  const q = amostrador.pos("Hips");
  return {
    y: (e.y + d.y) / 2,
    frente: (e.z + d.z) / 2 - q.z,
    lado: (e.x + d.x) / 2 - q.x,
    quadrilY: q.y,
    quadrilZ: q.z,
    quadrilX: q.x,
  };
}

/** Trava o quadril no quadro 0: o corpo do jogo é quem leva a pose até o lábio. */
function travarQuadril(clipe) {
  const tp = trilhaDoQuadril(clipe, "position");
  if (!tp) return;
  for (let i = 1; i < tp.times.length; i += 1) {
    tp.values[i * 3] = tp.values[0];
    tp.values[i * 3 + 1] = tp.values[1];
    tp.values[i * 3 + 2] = tp.values[2];
  }
}

/**
 * Pendurada, agarre e subida no referencial da borda (+Z para a face). A pendurada ancora as mãos
 * no lábio; o agarre toca até a pose assentar na pendurada do próprio clipe; a subida guarda
 * quando as mãos largam o lábio e onde os pés terminam em cima.
 * Os limiares saem do quadril em pé, porque a análise ainda está em unidades da fonte.
 */
function analisarBorda(pendurada, agarre, subida, quadril, amostrador, referencia) {
  if (!normalizarEscada(pendurada, quadril) || !normalizarEscada(agarre, quadril) || !normalizarEscada(subida, quadril)) return null;
  travarQuadril(agarre);
  const raizSubida = extrairCurvaRaiz(subida, quadril);
  const porMetro = Math.max(1, referencia.quadrilEmPe / 0.9);

  amostrador.posar(pendurada, 0);
  const maosPendurada = maosMedias(amostrador);
  const pesPendurada = Math.min(amostrador.pos("LeftToeBase").y, amostrador.pos("RightToeBase").y);

  amostrador.posar(agarre, Math.max(0, agarre.duration - 1e-3));
  const fimAgarre = maosMedias(amostrador);
  let tempoMaos = agarre.duration;
  const passosAgarre = 24;
  for (let i = 0; i <= passosAgarre; i += 1) {
    const t = (i / passosAgarre) * agarre.duration;
    if (t < agarre.duration * 0.45) continue;
    amostrador.posar(agarre, Math.min(agarre.duration - 1e-3, t));
    const m = maosMedias(amostrador);
    if (Math.abs(m.y - fimAgarre.y) < 0.06 * porMetro && Math.abs(m.quadrilY - fimAgarre.quadrilY) < 0.08 * porMetro) {
      tempoMaos = t;
      break;
    }
  }

  amostrador.posar(subida, 0);
  const maosSubida = maosMedias(amostrador);
  let tempoSolta = subida.duration * 0.45;
  for (let i = 1; i <= 32; i += 1) {
    const t = (i / 32) * subida.duration;
    amostrador.posar(subida, Math.min(subida.duration - 1e-3, t));
    const m = maosMedias(amostrador);
    if (m.y < maosSubida.y - 0.1 * porMetro || Math.abs(m.frente - maosSubida.frente) > 0.18 * porMetro) {
      tempoSolta = t;
      break;
    }
  }
  // Pés e avanço do fim saem da curva: o quadril já foi travado no quadro 0.
  const fimCurva = raizSubida[raizSubida.length - 1] ?? { x: 0, y: 0, z: 0 };
  amostrador.posar(subida, subida.duration - 1e-3);
  const pesFim = Math.min(amostrador.pos("LeftToeBase").y, amostrador.pos("RightToeBase").y) + fimCurva.y;

  return {
    pendurada: {
      clipe: pendurada,
      duracao: pendurada.duration,
      metros: {
        maoAltura: maosPendurada.y,
        maosFrente: maosPendurada.frente,
        maosLado: maosPendurada.lado,
        quadrilY: maosPendurada.quadrilY,
        pesAbaixo: maosPendurada.y - pesPendurada,
        quadrilEmPe: referencia.quadrilEmPe,
      },
    },
    "pular-pendurar": {
      clipe: agarre,
      duracao: agarre.duration,
      tempoMaos,
      metros: { maoAltura: maosPendurada.y },
    },
    "subir-borda": {
      clipe: subida,
      duracao: subida.duration,
      tempoSolta,
      metros: {
        maoAltura: maosSubida.y,
        maosFrente: maosSubida.frente,
        maosLado: maosSubida.lado,
        quadrilY: maosSubida.quadrilY,
        fimPes: pesFim,
        fimFrente: fimCurva.z,
        fimLado: fimCurva.x,
        labioAcimaMaos: pesFim - maosSubida.y,
      },
      raiz: raizSubida,
    },
  };
}

/** Mãos e pés da pose braced, no quadro 0, já no referencial da borda. */
function metricasBraced(amostrador) {
  const maos = maosMedias(amostrador);
  const pes = Math.min(amostrador.pos("LeftToeBase").y, amostrador.pos("RightToeBase").y);
  return {
    maoAltura: maos.y,
    maosFrente: maos.frente,
    maosLado: maos.lado,
    quadrilY: maos.quadrilY,
    pesAbaixo: maos.y - pes,
  };
}

/**
 * Shimmy braced: a curva lateral move o lábio; o quadril fica travado e a pose balança no lugar.
 * `avancoLado` é o deslocamento do ciclo no eixo X local, depois da normalização.
 */
function analisarDeslocamento(clipe, quadril, amostrador) {
  if (!normalizarEscada(clipe, quadril)) return null;
  const raiz = extrairCurvaRaiz(clipe, quadril);
  amostrador.posar(clipe, 0);
  const fim = raiz[raiz.length - 1] ?? { x: 0, y: 0, z: 0 };
  return {
    clipe,
    duracao: clipe.duration,
    metros: { ...metricasBraced(amostrador), avancoLado: fim.x, avancoFrente: fim.z },
    raiz,
  };
}

/**
 * Descida braced: as mãos ficam no lábio até `tempoSolta`. O resto do clipe é aterrissagem e
 * não toca no ar.
 */
function analisarDescida(clipe, quadril, amostrador, referencia) {
  if (!normalizarEscada(clipe, quadril)) return null;
  const raiz = extrairCurvaRaiz(clipe, quadril);
  const porMetro = Math.max(1, referencia.quadrilEmPe / 0.9);
  amostrador.posar(clipe, 0);
  const maos0 = maosMedias(amostrador);
  let tempoSolta = clipe.duration * 0.35;
  for (let i = 1; i <= 32; i += 1) {
    const t = (i / 32) * clipe.duration;
    amostrador.posar(clipe, Math.min(clipe.duration - 1e-3, t));
    const m = maosMedias(amostrador);
    if (m.y < maos0.y - 0.12 * porMetro) {
      tempoSolta = t;
      break;
    }
  }
  amostrador.posar(clipe, 0);
  return {
    clipe,
    duracao: clipe.duration,
    tempoSolta,
    metros: metricasBraced(amostrador),
    raiz,
  };
}

/**
 * Pulo para trás a partir da pendurada livre. `tempoSolta` é quando as mãos largam o lábio;
 * `tempoLancamento` é o ápice, quando o corpo sai da parede com a velocidade da curva.
 */
function analisarPuloParede(clipe, quadril, amostrador, referencia) {
  if (!normalizarEscada(clipe, quadril)) return null;
  const raiz = extrairCurvaRaiz(clipe, quadril);
  const porMetro = Math.max(1, referencia.quadrilEmPe / 0.9);
  amostrador.posar(clipe, 0);
  const maos0 = maosMedias(amostrador);
  let tempoSolta = clipe.duration * 0.35;
  for (let i = 1; i <= 32; i += 1) {
    const t = (i / 32) * clipe.duration;
    amostrador.posar(clipe, Math.min(clipe.duration - 1e-3, t));
    const m = maosMedias(amostrador);
    if (m.y > maos0.y + 0.08 * porMetro || Math.abs(m.frente - maos0.frente) > 0.12 * porMetro) {
      tempoSolta = t;
      break;
    }
  }
  let tempoLancamento = clipe.duration * 0.62;
  let melhorY = -Infinity;
  for (const p of raiz) {
    if (p.y > melhorY) {
      melhorY = p.y;
      tempoLancamento = p.t;
    }
  }
  amostrador.posar(clipe, 0);
  return {
    clipe,
    duracao: clipe.duration,
    tempoSolta,
    tempoLancamento,
    metros: metricasBraced(amostrador),
    raiz,
  };
}

/**
 * Tira a translação do quadril e devolve a curva (espaço da raiz, quadro 0 na origem).
 * O jogo soma essa curva na posição do corpo; o retarget fica só com o balanço.
 */
function extrairCurvaRaiz(clipe, quadril) {
  const tp = trilhaDoQuadril(clipe, "position");
  if (!tp) return [];
  const escalaPai = quadril.parent.getWorldScale(new THREE.Vector3());
  const qPai = quadril.parent.getWorldQuaternion(new THREE.Quaternion());
  const p = new THREE.Vector3();
  const local0 = [tp.values[0], tp.values[1], tp.values[2]];
  const origem = new THREE.Vector3().fromArray(local0).multiply(escalaPai).applyQuaternion(qPai);
  const curva = [];
  for (let i = 0; i < tp.times.length; i += 1) {
    p.fromArray(tp.values, i * 3).multiply(escalaPai).applyQuaternion(qPai).sub(origem);
    curva.push({ t: tp.times[i], x: p.x, y: p.y, z: p.z });
    local0.forEach((v, k) => {
      tp.values[i * 3 + k] = v;
    });
  }
  return curva;
}

/**
 * Passa velocidades e alturas da análise para a escala de um personagem
 * (os clipes em si são os mesmos para todos).
 * @param {ReturnType<typeof prepararClipes>} info
 * @param {number} escala metros do personagem por unidade da fonte (`escala` do retarget)
 */
export function escalarClipes(info, escala) {
  const escalado = {};
  for (const [nome, dados] of Object.entries(info)) {
    escalado[nome] = { ...dados };
    if (dados.velocidade) {
      escalado[nome].velocidade = { x: dados.velocidade.x * escala, z: dados.velocidade.z * escala };
      escalado[nome].modulo = dados.modulo * escala;
    }
    if (dados.alturaArquivo !== undefined) escalado[nome].alturaArquivo = dados.alturaArquivo * escala;
    if (dados.metros) {
      escalado[nome].metros = Object.fromEntries(Object.entries(dados.metros).map(([chave, valor]) => [chave, valor * escala]));
    }
    if (dados.raiz) {
      escalado[nome].raiz = dados.raiz.map((p) => ({ t: p.t, x: p.x * escala, y: p.y * escala, z: p.z * escala }));
    }
  }
  return escalado;
}

/**
 * Analisa o pack uma vez ao carregar (e ajusta as trilhas de virada e pulo).
 * Velocidades e alturas saem em unidades da fonte por segundo; use `escalarClipes` por personagem.
 * @param {THREE.Object3D} raiz esqueleto fonte (ainda na pose de repouso)
 * @param {Map<string, THREE.AnimationClip>} clipes
 */
export function prepararClipes(raiz, clipes) {
  raiz.updateMatrixWorld(true);
  const ossos = mapearOssos(raiz);
  const quadril = ossos.get("Hips");
  const pose = new Map([...ossos].map(([nome, osso]) => [nome, { q: osso.quaternion.clone(), p: osso.position.clone() }]));
  const restaurar = () => {
    for (const [nome, osso] of ossos) {
      osso.quaternion.copy(pose.get(nome).q);
      osso.position.copy(pose.get(nome).p);
    }
    raiz.updateMatrixWorld(true);
  };

  // Todos os clipes ficam no lugar; nos cíclicos o deslocamento vira a velocidade nativa. Os de
  // escada ficam no referencial da escada (ver `normalizarEscada`).
  const deslocamentos = new Map(
    [...clipes]
      .filter(([nome]) => !SLOTS_ESCADA.includes(nome) && !SLOTS_BORDA.includes(nome))
      .map(([nome, clipe]) => [nome, extrairDeslocamento(clipe, quadril)]),
  );

  const info = {};
  for (const nome of VIRADAS) {
    const clipe = clipes.get(nome);
    if (clipe) info[nome] = { clipe, duracao: clipe.duration, ...extrairGuinada(clipe, quadril) };
  }
  const pulo = clipes.get("pulo");
  if (pulo) {
    const fases = extrairFasesPulo(pulo);
    info.pulo = { clipe: pulo, duracao: pulo.duration, ...fases };
  }
  for (const nome of UNICOS) {
    const clipe = clipes.get(nome);
    if (clipe) info[nome] = { clipe, duracao: clipe.duration };
  }
  const alturaAgachada = info["agachado-parado"] ? alturaMediaQuadril(info["agachado-parado"].clipe) : null;
  if (alturaAgachada !== null) {
    if (info.agachar) info.agachar.fim = tempoNaAltura(info.agachar.clipe, alturaAgachada, true) ?? undefined;
    if (info.levantar) info.levantar.inicio = tempoNaAltura(info.levantar.clipe, alturaAgachada, false) ?? undefined;
  }
  const levantarDoChao = clipes.get("levantar-do-chao");
  if (levantarDoChao) {
    const velocidade = deslocamentos.get("levantar-do-chao");
    info["levantar-do-chao"] = {
      clipe: levantarDoChao,
      duracao: levantarDoChao.duration,
      ...extrairLevantarDoChao(levantarDoChao),
      velocidade,
      modulo: Math.hypot(velocidade.x, velocidade.z),
    };
  }

  const amostrador = criarAmostrador(raiz, ossos);
  for (const nome of CICLICOS) {
    const clipe = clipes.get(nome);
    if (!clipe) continue;
    const velocidade = deslocamentos.get(nome);
    info[nome] = {
      clipe,
      duracao: clipe.duration,
      ...medirFase(amostrador, clipe, velocidade),
      velocidade,
      modulo: Math.hypot(velocidade.x, velocidade.z),
    };
  }
  const parada = clipes.get("parada");
  const subir = clipes.get("subir-escada");
  if (parada && subir) {
    const referencia = medirReferenciaDePe(amostrador, parada);
    const ciclo = analisarSubida(subir, quadril, amostrador, referencia);
    if (ciclo) info["subir-escada"] = ciclo;
    const topo = clipes.get("sair-escada-topo");
    const saida = topo && ciclo ? analisarSaidaTopo(topo, quadril, amostrador, referencia) : null;
    if (saida) info["sair-escada-topo"] = saida;
  }
  const pendurada = clipes.get("pendurada");
  const agarre = clipes.get("pular-pendurar");
  const subidaBorda = clipes.get("subir-borda");
  if (parada && pendurada && agarre && subidaBorda) {
    const referencia = medirReferenciaDePe(amostrador, parada);
    const borda = analisarBorda(pendurada, agarre, subidaBorda, quadril, amostrador, referencia);
    if (borda) Object.assign(info, borda);
    const deslocEsq = clipes.get("deslocar-esq");
    const deslocDir = clipes.get("deslocar-dir");
    const descida = clipes.get("descer-borda");
    const puloParede = clipes.get("pular-parede");
    if (deslocEsq) {
      const analisado = analisarDeslocamento(deslocEsq, quadril, amostrador);
      if (analisado) info["deslocar-esq"] = analisado;
    }
    if (deslocDir) {
      const analisado = analisarDeslocamento(deslocDir, quadril, amostrador);
      if (analisado) info["deslocar-dir"] = analisado;
    }
    if (descida) {
      const analisado = analisarDescida(descida, quadril, amostrador, referencia);
      if (analisado) info["descer-borda"] = analisado;
    }
    if (puloParede) {
      const analisado = analisarPuloParede(puloParede, quadril, amostrador, referencia);
      if (analisado) info["pular-parede"] = analisado;
    }
  }
  amostrador.liberar();
  restaurar();
  return info;
}
