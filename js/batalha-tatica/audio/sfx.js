/** One-shots de UI da batalha tática (respeita mute da OST). */

const CHAVE_PREFS_OST = "boardgame7-batalha-tatica-ost";
const VOLUME_SFX = 0.48;

export const SFX_PAGE_FLIP =
  "assets/fire-emblem/cat-womans/freesound_community-page-flip-47177.mp3";

export const SFX_FLIPCARD =
  "assets/fire-emblem/cat-womans/freesound_community-flipcard-91468.mp3";

export const SFX_NEXT_LEVEL =
  "assets/fire-emblem/cat-womans/universfield-next-level-114480.mp3";

export const SFX_SLIME_ATAQUE =
  "assets/fire-emblem/cat-womans/daviddumaisaudio-small-monster-attack-195712.mp3";

export const SFX_GOBLIN_ATAQUE =
  "assets/fire-emblem/cat-womans/phatphrogstudio-rpg-female-attack-grunt-no-ai-481720.mp3";

export const SFX_VIOLONCELLO_ATAQUE =
  "assets/fire-emblem/cat-womans/freesound_community-accordion-attack-12-98096.mp3";

export const SFX_BASS_CLARINET_ATAQUE =
  "assets/fire-emblem/cat-womans/freesound_community-bass-clarinet-attack-4-41962.mp3";

export const SFX_PROTAGONISTA_GRUNIDO =
  "assets/fire-emblem/cat-womans/phatphrogstudio-male-soldier-voice-attack-grunt-2-520933.mp3";

export const SFX_PROTAGONISTA_CORTE =
  "assets/fire-emblem/cat-womans/daviddumaisaudio-sword-slash-and-swing-185432.mp3";

function estaMudoOst() {
  try {
    const bruto = localStorage.getItem(CHAVE_PREFS_OST);
    if (!bruto) return false;
    return Boolean(JSON.parse(bruto)?.mudo);
  } catch {
    return false;
  }
}

/** @type {Map<string, HTMLAudioElement>} */
const cache = new Map();

/**
 * @param {string} caminho
 * @param {{ volume?: number }} [opcoes]
 */
export function tocarSfx(caminho, opcoes = {}) {
  if (!caminho || estaMudoOst()) return;
  const url = String(caminho);
  let audio = cache.get(url);
  if (!audio) {
    audio = new Audio();
    audio.preload = "auto";
    audio.src = new URL(url, window.location.href).href;
    cache.set(url, audio);
  }
  audio.volume = Math.min(1, Math.max(0, opcoes.volume ?? VOLUME_SFX));
  try {
    audio.currentTime = 0;
  } catch {
    // ignore
  }
  void audio.play().catch(() => {
    // Autoplay / gesto — silencioso
  });
}

export function tocarPageFlip() {
  tocarSfx(SFX_PAGE_FLIP);
}

export function tocarFlipcard() {
  tocarSfx(SFX_FLIPCARD);
}

export function tocarNextLevel() {
  tocarSfx(SFX_NEXT_LEVEL, { volume: 0.52 });
}

/**
 * SFX de ataque por classe (protagonista / slime azul / goblins).
 * @param {object | null | undefined} unidade
 */
export function tocarAtaqueUnidade(unidade) {
  const c = unidade?.classe;
  if (c === "espadachim" || unidade?.id === "j1") {
    tocarSfx(SFX_PROTAGONISTA_GRUNIDO, { volume: 0.58 });
    return;
  }
  if (c === "slime") {
    tocarSfx(SFX_SLIME_ATAQUE, { volume: 0.55 });
    return;
  }
  if (
    c === "boneSkirmisher" ||
    c === "goblinGuerrilha" ||
    c === "goblinRival" ||
    c === "goblinChefe"
  ) {
    tocarSfx(SFX_GOBLIN_ATAQUE, { volume: 0.55 });
  }
}

/** Corte de espada no impacto do protagonista. */
export function tocarCorteProtagonista() {
  tocarSfx(SFX_PROTAGONISTA_CORTE, { volume: 0.6 });
}

function ehProtagonista(unidade) {
  return Boolean(
    unidade && (unidade.classe === "espadachim" || unidade.id === "j1"),
  );
}

/**
 * @param {object | null | undefined} unidade
 */
export function tocarHitAtaqueUnidade(unidade) {
  if (ehProtagonista(unidade)) {
    tocarCorteProtagonista();
  }
}

/** Sting antes da emboscada / entrada cinemática de inimigos (sem BGM). */
export function tocarVioloncelloAtaque() {
  tocarSfx(SFX_VIOLONCELLO_ATAQUE, { volume: 0.62 });
}

/** Slime Girl invocando slime. */
export function tocarBassClarinetAtaque() {
  tocarSfx(SFX_BASS_CLARINET_ATAQUE, { volume: 0.58 });
}
