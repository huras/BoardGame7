import * as THREE from "three";
import {
  carregarPackOpcional,
  criarAmostrador,
  extrairDeslocamento,
  extrairFasesPulo,
  extrairGuinada,
  mapearOssos,
  medirFase,
} from "./preparar-clipes.js";

/** Slots do Pro Sword and Shield Pack, já com nomes normalizados. */
export const SLOTS_ESPADA = [
  "parada",
  "parada-2",
  "parada-3",
  "parada-4",
  "andando",
  "andando-tras",
  "correndo",
  "correndo-tras",
  "estrafe-esq",
  "estrafe-dir",
  "estrafe-esq-andando",
  "estrafe-dir-andando",
  "virar-esq",
  "virar-dir",
  "virar-180",
  "virar-180-2",
  "pulo",
  "pulo-correndo",
  "agachar",
  "levantar",
  "agachado-parado",
  "agachado-parado-2",
  "agachado-frente",
  "sacar",
  "sacar-2",
  "guardar",
  "guardar-2",
  "bloquear",
  "bloquear-sair",
  "bloqueio-parado",
  "agachado-bloquear",
  "agachado-bloquear-sair",
  "agachado-bloqueio-parado",
  "slash",
  "slash-2",
  "slash-3",
  "slash-4",
  "slash-agachado",
  "ataque",
  "ataque-2",
  "ataque-3",
  "ataque-4",
  "chute",
  "impacto",
  "impacto-2",
  "impacto-3",
  "morte",
  "morte-2",
  "conjurar",
  "conjurar-2",
  "fortalecer",
];

const CICLICOS = [
  "andando",
  "andando-tras",
  "correndo",
  "correndo-tras",
  "estrafe-esq",
  "estrafe-dir",
  "estrafe-esq-andando",
  "estrafe-dir-andando",
  "agachado-frente",
];
const VIRADAS = ["virar-esq", "virar-dir", "virar-180", "virar-180-2"];
const PULOS = ["pulo", "pulo-correndo"];
const GOLPES = ["slash", "slash-2", "slash-3", "slash-4", "slash-agachado", "ataque", "ataque-2", "ataque-3", "ataque-4", "chute"];

const URLS = import.meta.glob("../../../assets/mixamo/espada-escudo/*.fbx", {
  query: "?url",
  import: "default",
  eager: true,
});

export function carregarPackEspada() {
  return carregarPackOpcional(URLS, SLOTS_ESPADA, { rotulo: "de espada e escudo", avisarIgnorado: true });
}

function poseDeRepouso(ossos) {
  return new Map([...ossos].map(([nome, osso]) => [nome, { q: osso.quaternion.clone(), p: osso.position.clone() }]));
}

function restaurar(ossos, pose, raiz) {
  for (const [nome, osso] of ossos) {
    osso.quaternion.copy(pose.get(nome).q);
    osso.position.copy(pose.get(nome).p);
  }
  raiz.updateMatrixWorld(true);
}

/** Instante do pico de velocidade da mão direita, fração 0..1 do clipe. */
function medirImpacto(amostrador, clipe) {
  const n = 24;
  let melhor = 0.42;
  let pico = -1;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  amostrador.posar(clipe, 0);
  amostrador.pos("RightHand", a);
  for (let i = 1; i <= n; i += 1) {
    const t = (i / n) * clipe.duration;
    amostrador.posar(clipe, t);
    amostrador.pos("RightHand", b);
    const v = a.distanceTo(b);
    if (v > pico && i / n > 0.18 && i / n < 0.78) {
      pico = v;
      melhor = i / n;
    }
    a.copy(b);
  }
  return melhor;
}

/**
 * Analisa o pack no mesmo esqueleto fonte da locomoção.
 * @param {THREE.Object3D} raiz
 * @param {Map<string, THREE.AnimationClip>} clipes
 */
export function prepararClipesEspada(raiz, clipes) {
  if (!clipes.size) return null;
  raiz.updateMatrixWorld(true);
  const ossos = mapearOssos(raiz);
  const quadril = ossos.get("Hips");
  const pose = poseDeRepouso(ossos);
  const deslocamentos = new Map(
    [...clipes].map(([nome, clipe]) => [nome, extrairDeslocamento(clipe, quadril)]),
  );
  const info = {};
  for (const nome of VIRADAS) {
    const clipe = clipes.get(nome);
    if (clipe) info[nome] = { clipe, duracao: clipe.duration, ...extrairGuinada(clipe, quadril) };
  }
  for (const nome of PULOS) {
    const clipe = clipes.get(nome);
    if (clipe) info[nome] = { clipe, duracao: clipe.duration, ...extrairFasesPulo(clipe) };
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
  for (const [nome, clipe] of clipes) {
    if (info[nome]) continue;
    const velocidade = deslocamentos.get(nome);
    info[nome] = {
      clipe,
      duracao: clipe.duration,
      velocidade,
      modulo: velocidade ? Math.hypot(velocidade.x, velocidade.z) : 0,
    };
    if (GOLPES.includes(nome)) info[nome].impacto = medirImpacto(amostrador, clipe);
  }
  amostrador.liberar();
  restaurar(ossos, pose, raiz);
  if (!info.parada || !info.andando || !info.correndo) return null;
  return info;
}

/** Prefixa as chaves para o grafo tocar especiais sem colidir com a locomoção livre. */
export function prefixarEspada(info) {
  const saida = {};
  for (const [nome, dados] of Object.entries(info)) saida[`espada-${nome}`] = dados;
  return saida;
}
