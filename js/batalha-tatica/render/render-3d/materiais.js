import * as THREE from "three";

const cacheTextura = new Map();
/** @type {Map<string, Promise<THREE.Texture> | THREE.Texture>} */
const cacheTexturaTile = new Map();
const loader = new THREE.TextureLoader();

const DIR_TEX = "assets/fire-emblem/cat-womans/textures";

/** Catálogo de albedos seamless (paths reais no disco). */
export const TEXTURAS_SOLO = Object.freeze({
  musgo: `${DIR_TEX}/moss-texture.jpg`,
  pedraEscura: `${DIR_TEX}/dark-stone.jfif`,
  madeiraBruta: `${DIR_TEX}/rough-timber.jpg`,
  tabuas: `${DIR_TEX}/horizontal-planks.jpg`,
  palha: `${DIR_TEX}/dry-tach-straw.avif`,
  grama: `${DIR_TEX}/grass.jfif`,
  soloEscuro: `${DIR_TEX}/dark-soil.jfif`,
  casca: `${DIR_TEX}/tree-bark-none-3k2yrz.jpg`,
});

/** Solo andável: noise procedural (mapas seamless nos tiles piscavam branco no remount). */
const PALETA = {
  plano: {
    base: new THREE.Color(0x5e9a58),
    terra: new THREE.Color(0x8a7450),
    fibra: new THREE.Color(0x6eb05a),
  },
  floresta: {
    base: new THREE.Color(0x3a6a48),
    terra: new THREE.Color(0x6a5840),
    fibra: new THREE.Color(0x4a8058),
  },
  colina: {
    base: new THREE.Color(0x8a8a55),
    terra: new THREE.Color(0x9a8055),
    fibra: new THREE.Color(0x7a8a4a),
  },
  agua: {
    base: new THREE.Color(0x2a6a8e),
    terra: new THREE.Color(0x245a78),
    fibra: new THREE.Color(0x3a7a9e),
  },
  muro: {
    base: new THREE.Color(0x6a6a72),
    terra: new THREE.Color(0x5a5a62),
    fibra: new THREE.Color(0x7a7a82),
  },
  forte: {
    base: new THREE.Color(0x8a6a4a),
    terra: new THREE.Color(0x7a5a40),
    fibra: new THREE.Color(0x9a7a5a),
  },
};

/**
 * @param {string} url
 * @returns {Promise<THREE.Texture>}
 */
export function carregarTextura(url) {
  if (!url) return Promise.resolve(null);
  if (cacheTextura.has(url)) return cacheTextura.get(url);
  const p = new Promise((resolve, reject) => {
    loader.load(
      url,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        tex.needsUpdate = true;
        resolve(tex);
      },
      undefined,
      reject,
    );
  });
  cacheTextura.set(url, p);
  return p;
}

const cacheTexturaCinza = new Map();

/**
 * Textura desaturada (unidades que já agiram). Cache por URL.
 * @param {string} url
 * @returns {Promise<THREE.Texture | null>}
 */
export function carregarTexturaCinza(url) {
  if (!url) return Promise.resolve(null);
  if (cacheTexturaCinza.has(url)) return cacheTexturaCinza.get(url);
  const p = carregarTextura(url).then((tex) => {
    if (!tex?.image) return tex;
    const img = tex.image;
    const w = img.width || img.videoWidth || 0;
    const h = img.height || img.videoHeight || 0;
    if (!w || !h) return tex;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    ctx.filter = "grayscale(1) brightness(0.92)";
    ctx.drawImage(img, 0, 0, w, h);
    const cinza = new THREE.CanvasTexture(canvas);
    cinza.colorSpace = THREE.SRGBColorSpace;
    cinza.anisotropy = 4;
    cinza.needsUpdate = true;
    return cinza;
  });
  cacheTexturaCinza.set(url, p);
  return p;
}

/**
 * @param {string} url
 * @returns {THREE.Texture | null}
 */
export function texturaSincrona(url) {
  const p = cacheTextura.get(url);
  if (p && typeof p.then !== "function") return p;
  return null;
}

/**
 * Albedo tileável (RepeatWrapping). Cache por url+repeat.
 * @param {string} url
 * @param {number} [repeatX=2]
 * @param {number} [repeatY]
 * @returns {Promise<THREE.Texture | null>}
 */
export function carregarTexturaTile(url, repeatX = 2, repeatY = repeatX) {
  if (!url) return Promise.resolve(null);
  const chave = `${url}@${repeatX}x${repeatY}`;
  if (cacheTexturaTile.has(chave)) return Promise.resolve(cacheTexturaTile.get(chave));
  const p = carregarTextura(url)
    .then((base) => {
      if (!base) return null;
      const tex = base.clone();
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeatX, repeatY);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      cacheTexturaTile.set(chave, tex);
      return tex;
    })
    .catch((erro) => {
      console.warn("[materiais] falha textura tile", url, erro);
      cacheTexturaTile.delete(chave);
      return null;
    });
  cacheTexturaTile.set(chave, p);
  return p;
}

/**
 * Material sólido com mapa seamless (anexa async; cor de fallback imediata).
 * @param {{
 *   mapa?: string,
 *   cor?: number | string | THREE.Color,
 *   roughness?: number,
 *   metalness?: number,
 *   repeat?: number,
 * }} opts
 */
export function materialTexturizado(opts = {}) {
  const {
    mapa = null,
    cor = 0xffffff,
    roughness = 0.9,
    metalness = 0.02,
    repeat = 2,
  } = opts;
  const mat = new THREE.MeshStandardMaterial({
    color: cor,
    roughness,
    metalness,
  });
  if (mapa) {
    const pronta = cacheTexturaTile.get(`${mapa}@${repeat}x${repeat}`);
    if (pronta && typeof pronta.then !== "function") {
      mat.map = pronta;
      mat.needsUpdate = true;
    } else {
      carregarTexturaTile(mapa, repeat).then((tex) => {
        if (!tex || !mat) return;
        mat.map = tex;
        mat.needsUpdate = true;
      });
    }
  }
  return mat;
}

/**
 * Pré-aquece albedos do solo / estruturas (não bloqueia o 1º frame).
 * @returns {Promise<void>}
 */
export function aquecerTexturasSolo() {
  return Promise.all(
    Object.values(TEXTURAS_SOLO).map((url) =>
      carregarTexturaTile(url, 2).catch(() => null),
    ),
  ).then(() => undefined);
}

/**
 * Material de tile com noise world-space (fibras / manchas de terra).
 * Estruturas (ruínas/cabanas) usam materialTexturizado à parte.
 * @param {string} terrenoId
 */
export function materialTerreno(terrenoId) {
  const pal = PALETA[terrenoId] || PALETA.plano;
  const mat = new THREE.MeshStandardMaterial({
    color: pal.base.clone(),
    roughness: 0.82,
    metalness: 0.02,
  });

  mat.userData.paleta = pal;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTerra = { value: pal.terra };
    shader.uniforms.uFibra = { value: pal.fibra };
    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      /* glsl */ `
      #include <common>
      varying vec3 vPosMundo;
      `,
    );
    shader.vertexShader = shader.vertexShader.replace(
      "#include <project_vertex>",
      /* glsl */ `
      {
        vec4 posMundo = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          posMundo = instanceMatrix * posMundo;
        #endif
        posMundo = modelMatrix * posMundo;
        vPosMundo = posMundo.xyz;
      }
      #include <project_vertex>
      `,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      /* glsl */ `
      #include <common>
      varying vec3 vPosMundo;
      uniform vec3 uTerra;
      uniform vec3 uFibra;
      float hash21(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
      }
      `,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      /* glsl */ `
      #include <color_fragment>
      {
        vec2 xz = vPosMundo.xz;
        float macro = noise2(xz * 1.7);
        float micro = noise2(xz * 7.3 + 17.0);
        float fibra = noise2(xz * vec2(14.0, 3.2) + 3.1);
        float terraMask = smoothstep(0.55, 0.82, macro + micro * 0.25);
        float fibraMask = smoothstep(0.45, 0.75, fibra) * (1.0 - terraMask * 0.7);
        diffuseColor.rgb = mix(diffuseColor.rgb, uTerra, terraMask * 0.35);
        diffuseColor.rgb = mix(diffuseColor.rgb, uFibra, fibraMask * 0.35);
        diffuseColor.rgb *= 1.02 + micro * 0.16;
      }
      `,
    );
    mat.userData.shader = shader;
  };
  mat.customProgramCacheKey = () => `solo-proc-${terrenoId}`;
  return mat;
}

export function limparCacheTexturas() {
  for (const v of cacheTextura.values()) {
    if (v && typeof v.then !== "function") v.dispose?.();
  }
  cacheTextura.clear();
  for (const v of cacheTexturaTile.values()) {
    if (v && typeof v.then !== "function") v.dispose?.();
  }
  cacheTexturaTile.clear();
}
