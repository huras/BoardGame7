import * as THREE from "three";
import { SPRITE_SPARKLE } from "../../dados/itens.js";
import { carregarTextura } from "./materiais.js";
import { tileParaMundo } from "./coordenadas.js";

/** Poucos brilhos por item — ritmo BotW, não chuva de partículas. */
const MAX_POR_ITEM = 2;
const MAX_FONTES = 12;
const CAP = MAX_POR_ITEM * MAX_FONTES;

/**
 * @param {number} n
 */
function hash01(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Preto do PNG → alpha; RGB vira branco pra tingir no material.
 * @param {THREE.Texture} texBase
 * @returns {THREE.CanvasTexture | null}
 */
function texturaSparkleComAlpha(texBase) {
  const img = texBase?.image;
  if (!img) return null;
  const w = img.width || img.videoWidth || 0;
  const h = img.height || img.videoHeight || 0;
  if (!w || !h) return null;

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, w, h);
  const px = data.data;
  for (let i = 0; i < px.length; i += 4) {
    const lum = Math.max(px[i], px[i + 1], px[i + 2]);
    px[i] = 255;
    px[i + 1] = 255;
    px[i + 2] = 255;
    px[i + 3] = lum;
  }
  ctx.putImageData(data, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  tex.premultiplyAlpha = false;
  return tex;
}

/**
 * Envelope tipo BotW: aparece rápido, some rápido.
 * @param {number} t 0..1
 */
function envelopeTwinkle(t) {
  if (t < 0.18) return t / 0.18;
  if (t < 0.42) return 1;
  return Math.max(0, (1 - t) / 0.58);
}

/**
 * Brilho de itens no chão — sparkles pontuais como em BotW.
 * @param {THREE.Scene} cena
 */
export function criarBrilhoItensChao(cena) {
  const grupo = new THREE.Group();
  grupo.name = "itens-chao-brilho";
  cena.add(grupo);

  /** @type {THREE.Texture | null} */
  let tex = null;
  let pronta = false;

  /**
   * @type {{
   *   sprite: THREE.Sprite,
   *   ativa: boolean,
   *   vida: number,
   *   max: number,
   *   ox: number,
   *   oy: number,
   *   oz: number,
   *   escala: number,
   *   rot: number,
   *   fonteId: string | null,
   * }[]}
   */
  const pool = [];
  for (let i = 0; i < CAP; i++) {
    const mat = new THREE.SpriteMaterial({
      map: null,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.NormalBlending,
      opacity: 0,
      color: new THREE.Color(0xfff6d0),
      alphaTest: 0.04,
    });
    const sp = new THREE.Sprite(mat);
    sp.center.set(0.5, 0.5);
    sp.visible = false;
    sp.renderOrder = 5;
    sp.scale.set(0.01, 0.01, 1);
    grupo.add(sp);
    pool.push({
      sprite: sp,
      ativa: false,
      vida: 0,
      max: 0.45,
      ox: 0,
      oy: 0,
      oz: 0,
      escala: 0.28,
      rot: 0,
      fonteId: null,
    });
  }

  /** @type {Map<string, number>} próximo spawn (ms) por item */
  const proximoSpawn = new Map();

  carregarTextura(SPRITE_SPARKLE)
    .then((base) => {
      const comAlpha = texturaSparkleComAlpha(base);
      if (!comAlpha) return;
      tex = comAlpha;
      pronta = true;
      for (const p of pool) {
        p.sprite.material.map = tex;
        p.sprite.material.needsUpdate = true;
      }
    })
    .catch(() => {});

  /**
   * @param {string} id
   * @param {number} seed
   */
  function spawnSparkle(id, seed) {
    const livre = pool.find((p) => !p.ativa);
    if (!livre || !pronta) return;
    const ang = hash01(seed * 2.1) * Math.PI * 2;
    const rad = 0.06 + hash01(seed * 5.7) * 0.2;
    livre.ativa = true;
    livre.fonteId = id;
    livre.vida = 0;
    livre.max = 0.32 + hash01(seed * 8.3) * 0.28;
    livre.ox = Math.cos(ang) * rad;
    livre.oz = Math.sin(ang) * rad;
    livre.oy = 0.32 + hash01(seed * 3.9) * 0.42;
    livre.escala = 0.2 + hash01(seed * 11.2) * 0.2;
    livre.rot = hash01(seed * 6.4) * Math.PI * 2;
  }

  /**
   * @param {number} dtMs
   * @param {number} agora
   * @param {(x: number, y: number) => number} alturaEm
   * @param {{ id: string, x: number, y: number }[]} ativos
   */
  function atualizar(dtMs, agora, alturaEm, ativos) {
    const lista = ativos.slice(0, MAX_FONTES);
    const vivos = new Set(lista.map((a) => a.id));

    for (const id of [...proximoSpawn.keys()]) {
      if (!vivos.has(id)) proximoSpawn.delete(id);
    }

    /** @type {Map<string, { mx: number, my: number, mz: number }>} */
    const mundo = new Map();
    /** @type {Map<string, number>} */
    const contagem = new Map();

    for (const a of lista) {
      const h = alturaEm(a.x, a.y);
      const m = tileParaMundo(a.x, a.y, h);
      mundo.set(a.id, { mx: m.x, my: m.y, mz: m.z });
      contagem.set(a.id, 0);
      if (!proximoSpawn.has(a.id)) {
        proximoSpawn.set(a.id, agora + hash01(a.x * 9.1 + a.y) * 400);
      }
    }

    for (const p of pool) {
      if (p.ativa && p.fonteId && !vivos.has(p.fonteId)) {
        p.ativa = false;
        p.sprite.visible = false;
      }
      if (p.ativa && p.fonteId) {
        contagem.set(p.fonteId, (contagem.get(p.fonteId) || 0) + 1);
      }
    }

    if (pronta) {
      for (const a of lista) {
        const n = contagem.get(a.id) || 0;
        const quando = proximoSpawn.get(a.id) ?? agora;
        if (agora < quando || n >= MAX_POR_ITEM) continue;
        spawnSparkle(a.id, agora * 0.01 + a.x * 17 + n * 31);
        contagem.set(a.id, n + 1);
        // Intervalo folgado entre twinkles (estilo BotW).
        proximoSpawn.set(
          a.id,
          agora + 480 + hash01(agora * 0.02 + a.y) * 1400,
        );
      }
    }

    const dt = Math.min(0.05, dtMs / 1000);

    for (const p of pool) {
      const sp = p.sprite;
      if (!p.ativa || !p.fonteId) {
        sp.visible = false;
        continue;
      }
      const m = mundo.get(p.fonteId);
      if (!m) {
        p.ativa = false;
        sp.visible = false;
        continue;
      }

      p.vida += dt;
      const t = Math.min(1, p.vida / p.max);
      if (t >= 1) {
        p.ativa = false;
        sp.visible = false;
        continue;
      }

      const env = envelopeTwinkle(t);
      // Pico de escala no meio do flash.
      const punch = env * (0.85 + Math.sin(t * Math.PI) * 0.35);
      const esc = p.escala * punch;

      sp.position.set(m.mx + p.ox, m.my + p.oy, m.mz + p.oz);
      sp.scale.set(esc, esc, 1);
      sp.material.rotation = p.rot;
      sp.material.opacity = env * 0.95;
      sp.visible = pronta && env > 0.02 && esc > 0.01;
    }
  }

  function limpar() {
    for (const p of pool) {
      grupo.remove(p.sprite);
      p.sprite.material.dispose();
    }
    tex?.dispose();
    proximoSpawn.clear();
    grupo.parent?.remove(grupo);
  }

  return { atualizar, limpar, grupo };
}
