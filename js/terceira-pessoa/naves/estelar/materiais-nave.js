import * as THREE from "three";
import { criarMaterialChama } from "../../extras/propulsores.js";
import { METROS_LADRILHO, criarTexturasCasco } from "./textura-casco.js";

/**
 * Materiais da nave. O casco é um só material com a pintura resolvida no shader: caixas no
 * espaço da nave (simétricas em X) pintam laranja ou grafite com borda antisserrilhada, então
 * faixas e divisas atravessam fuselagem, nacelas e asas sem emenda e sem textura própria.
 */

/** Máximo de caixas de pintura (tamanho fixo do vetor no shader). */
const MAX_PINTURA = 16;

const TIPO_TINTA = { laranja: 0, grafite: 1, escudo: 2 };

const CORES = {
  branco: 0xf1f0ec,
  laranja: 0xe8641e,
  grafite: 0x34373d,
  /** Ladrilho do escudo térmico e a massa das juntas. */
  escudo: 0x1a1b1f,
  junta: 0x7a7c82,
  brilho: 0x5cc8ff,
};

/** Ladrilho hexagonal do escudo térmico: distância (m) entre centros vizinhos. */
const LADRILHO_ESCUDO = 0.2;

/**
 * Caixa de pintura no espaço da nave, com x medido como |x| (vale para os dois lados).
 * @typedef {{ tinta: "laranja" | "grafite" | "escudo", min: [number, number, number], max: [number, number, number], inclinacao?: number }} CaixaPintura
 *   inclinacao: deslocamento em z por metro de y (divisas em diagonal) · escudo: ladrilhos hexagonais pretos
 */

const VERTICE_DECLARACOES = /* glsl */ `
  varying vec3 vPosNave;
`;

const FRAGMENTO_DECLARACOES = /* glsl */ `
  #define MAX_PINTURA ${MAX_PINTURA}
  uniform vec3 uPintMin[MAX_PINTURA];
  uniform vec3 uPintMax[MAX_PINTURA];
  uniform vec2 uPintInfo[MAX_PINTURA];
  uniform int uPintN;
  uniform vec3 uTintaBranca;
  uniform vec3 uTintaLaranja;
  uniform vec3 uTintaGrafite;
  uniform vec3 uTintaEscudo;
  uniform vec3 uTintaJunta;
  varying vec3 vNormNave;

  const vec2 HEX = vec2(1.0, 1.7320508);

  float acasoHex(vec2 id) {
    return fract(sin(dot(id, vec2(127.1, 311.7))) * 43758.5453);
  }

  // Ladrilho hexagonal num plano: tom do ladrilho (varia um pouco por peça) com a junta clara
  // entre eles, antisserrilhada pela derivada.
  vec3 ladrilhoHex(vec2 uv) {
    vec4 centros = floor(vec4(uv, uv - vec2(0.5, 1.0)) / HEX.xyxy) + 0.5;
    vec4 h = vec4(uv - centros.xy * HEX, uv - (centros.zw + 0.5) * HEX);
    bool primeiro = dot(h.xy, h.xy) < dot(h.zw, h.zw);
    vec2 local = primeiro ? h.xy : h.zw;
    vec2 id = primeiro ? centros.xy : centros.zw + 0.5;
    vec2 a = abs(local);
    float borda = 0.5 - max(dot(a, HEX * 0.5), a.x);
    float w = fwidth(borda) * 1.2 + 1e-4;
    float junta = 1.0 - smoothstep(0.035, 0.035 + w, borda);
    // Peça a peça o tom varia (ladrilhos trocados em épocas diferentes) e escurece para a borda.
    vec3 peca = uTintaEscudo * (0.6 + 0.8 * acasoHex(id)) * (0.75 + 0.25 * smoothstep(0.0, 0.3, borda));
    return mix(peca, uTintaJunta, junta);
  }

  // Triplanar pela normal da geometria (espaço da nave): o hexágono não estica nas laterais curvas.
  vec3 tintaEscudo(vec3 p) {
    vec3 n = abs(normalize(vNormNave));
    n = pow(n, vec3(6.0));
    n /= n.x + n.y + n.z;
    vec3 q = p / ${LADRILHO_ESCUDO.toFixed(3)};
    return ladrilhoHex(q.zy) * n.x + ladrilhoHex(q.xz) * n.y + ladrilhoHex(q.xy) * n.z;
  }

  vec3 tintaCasco() {
    vec3 p = vec3(abs(vPosNave.x), vPosNave.y, vPosNave.z);
    vec3 tinta = uTintaBranca;
    vec3 escudo = vec3(-1.0);
    for (int i = 0; i < MAX_PINTURA; i++) {
      if (i >= uPintN) break;
      vec3 q = p;
      q.z += uPintInfo[i].y * (q.y - uPintMin[i].y);
      vec3 w = fwidth(q) * 0.75 + 1e-4;
      vec3 dentro = smoothstep(uPintMin[i] - w, uPintMin[i] + w, q) * (1.0 - smoothstep(uPintMax[i] - w, uPintMax[i] + w, q));
      float m = dentro.x * dentro.y * dentro.z;
      vec3 cor;
      if (uPintInfo[i].x < 0.5) cor = uTintaLaranja;
      else if (uPintInfo[i].x < 1.5) cor = uTintaGrafite;
      else {
        // Hexágonos no x real (com sinal): os dois lados não ficam espelhados.
        if (escudo.x < 0.0) escudo = tintaEscudo(vPosNave);
        cor = escudo;
      }
      tinta = mix(tinta, cor, m);
    }
    return tinta;
  }
`;

/** Máximo de recortes de cockpit no casco. */
const MAX_RECORTES = 4;

/**
 * Recorte elíptico de cockpit: centro da base (z, y), inclinação e meias-medidas da elipse.
 * @typedef {{ z: number, y: number, inclinacao: number, largura: number, comprimento: number }} RecorteCasco
 */

const RECORTE_DECLARACOES = /* glsl */ `
  #define MAX_RECORTES ${MAX_RECORTES}
  uniform vec4 uRecorte[MAX_RECORTES];
  uniform vec2 uRecorteEixos[MAX_RECORTES];
  uniform int uRecorteN;
  varying vec3 vPosNave;

  // Abre a elipse da capota só na casca de cima (a barriga, bem abaixo da base, fica inteira).
  void recortarCabines() {
    for (int i = 0; i < MAX_RECORTES; i++) {
      if (i >= uRecorteN) break;
      vec4 r = uRecorte[i];
      vec2 d = vec2(vPosNave.y - r.y, vPosNave.z - r.x);
      float ly = d.x * r.z + d.y * r.w;
      float lz = -d.x * r.w + d.y * r.z;
      vec2 e = vec2(vPosNave.x, lz) / uRecorteEixos[i];
      if (dot(e, e) < 1.0 && ly > -0.45 && ly < 0.4) discard;
    }
  }
`;

/**
 * Uniforms dos recortes (z, y, cos e sen da inclinação; eixos já com a folga).
 * @param {RecorteCasco[]} recortes
 * @param {number} folga
 */
function uniformsRecorte(recortes, folga) {
  if (recortes.length > MAX_RECORTES) throw new Error(`${recortes.length} recortes de cockpit (máximo ${MAX_RECORTES})`);
  const recorte = Array.from({ length: MAX_RECORTES }, () => new THREE.Vector4());
  const eixos = Array.from({ length: MAX_RECORTES }, () => new THREE.Vector2(1, 1));
  recortes.forEach((c, i) => {
    recorte[i].set(c.z, c.y, Math.cos(c.inclinacao), Math.sin(c.inclinacao));
    eixos[i].set(c.largura + folga, c.comprimento + folga);
  });
  return { uRecorte: { value: recorte }, uRecorteEixos: { value: eixos }, uRecorteN: { value: recortes.length } };
}

/** Injeta o recorte no começo do fragment shader (cor e sombra usam o mesmo teste). */
function injetarRecorte(shader, uniforms) {
  Object.assign(shader.uniforms, uniforms);
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", `#include <common>\n${VERTICE_DECLARACOES}`)
    .replace("#include <begin_vertex>", "#include <begin_vertex>\n  vPosNave = position;");
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>\n${RECORTE_DECLARACOES}`)
    .replace("void main() {", "void main() {\n  recortarCabines();");
}

/**
 * Casco pintado: painéis do ladrilho (cor, normal, rugosidade) vezes a tinta do esquema.
 * @param {{ mapa: THREE.Texture, normal: THREE.Texture, rugosidade: THREE.Texture }} texturas
 * @param {CaixaPintura[]} esquema
 * @param {object} recorte uniforms de `uniformsRecorte`
 */
function criarMaterialCasco(texturas, esquema, recorte) {
  if (esquema.length > MAX_PINTURA) throw new Error(`esquema de pintura com ${esquema.length} caixas (máximo ${MAX_PINTURA})`);
  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: texturas.mapa,
    normalMap: texturas.normal,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughnessMap: texturas.rugosidade,
    roughness: 0.9,
    metalness: 0.12,
  });
  const vazio = () => new THREE.Vector3();
  const uniforms = {
    uPintMin: { value: Array.from({ length: MAX_PINTURA }, vazio) },
    uPintMax: { value: Array.from({ length: MAX_PINTURA }, vazio) },
    uPintInfo: { value: Array.from({ length: MAX_PINTURA }, () => new THREE.Vector2()) },
    uPintN: { value: esquema.length },
    uTintaBranca: { value: new THREE.Color(CORES.branco) },
    uTintaLaranja: { value: new THREE.Color(CORES.laranja) },
    uTintaGrafite: { value: new THREE.Color(CORES.grafite) },
    uTintaEscudo: { value: new THREE.Color(CORES.escudo) },
    uTintaJunta: { value: new THREE.Color(CORES.junta) },
  };
  esquema.forEach((c, i) => {
    uniforms.uPintMin.value[i].fromArray(c.min);
    uniforms.uPintMax.value[i].fromArray(c.max);
    uniforms.uPintInfo.value[i].set(TIPO_TINTA[c.tinta], c.inclinacao ?? 0);
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\n  varying vec3 vNormNave;")
      .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\n  vNormNave = normal;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${FRAGMENTO_DECLARACOES}`)
      .replace("#include <color_fragment>", "#include <color_fragment>\n  diffuseColor.rgb *= tintaCasco();");
    // Por último: as declarações do recorte (com o varying) entram antes das da pintura.
    injetarRecorte(shader, recorte);
  };
  material.customProgramCacheKey = () => "casco-nave";
  return material;
}

/** Profundidade do casco para a sombra, com os mesmos recortes (a luz entra no cockpit). */
function criarProfundidadeCasco(recorte) {
  const material = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  material.onBeforeCompile = (shader) => injetarRecorte(shader, recorte);
  material.customProgramCacheKey = () => "casco-nave-sombra";
  return material;
}

/** Brilho que passa do limiar do bloom: cor × fator, sem luz de cena. */
function brilho(cor, fator) {
  return new THREE.MeshBasicMaterial({ color: new THREE.Color(cor).multiplyScalar(fator) });
}

/**
 * @param {CaixaPintura[]} esquema
 * @param {{ recortes?: RecorteCasco[], folga?: number }} [cockpits] elipses abertas no casco
 * @returns {{ materiais: Record<string, THREE.Material>, decalque: THREE.MeshStandardMaterial,
 *   profundidadeCasco: THREE.MeshDepthMaterial,
 *   chama: THREE.ShaderMaterial, nucleoChama: THREE.ShaderMaterial, atualizar: (dt: number, estado: { motor: number, piscar: number }) => void,
 *   liberar: () => void }}
 */
export function criarMateriaisNave(esquema, { recortes = [], folga = 0 } = {}) {
  const recorte = uniformsRecorte(recortes, folga);
  const profundidadeCasco = criarProfundidadeCasco(recorte);
  const texturas = criarTexturasCasco();
  for (const t of [texturas.mapa, texturas.normal, texturas.rugosidade]) t.repeat.set(1 / METROS_LADRILHO, 1 / METROS_LADRILHO);

  const comPaineis = (opcoes) =>
    new THREE.MeshStandardMaterial({ normalMap: texturas.normal, normalScale: new THREE.Vector2(0.6, 0.6), map: texturas.mapa, ...opcoes });

  const materiais = {
    casco: criarMaterialCasco(texturas, esquema, recorte),
    laranja: comPaineis({ color: CORES.laranja, roughness: 0.42, metalness: 0.1 }),
    grafite: comPaineis({ color: 0x55585e, roughness: 0.55, metalness: 0.45 }),
    metalEscuro: new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.38, metalness: 0.85 }),
    cromo: new THREE.MeshStandardMaterial({ color: 0xd4d8de, roughness: 0.16, metalness: 1 }),
    borracha: new THREE.MeshStandardMaterial({ color: 0x18181a, roughness: 0.92, metalness: 0 }),
    amarelo: new THREE.MeshStandardMaterial({ color: 0xf0b21a, roughness: 0.5, metalness: 0.2 }),
    interior: new THREE.MeshStandardMaterial({ color: 0x3b3e44, roughness: 0.7, metalness: 0.2 }),
    // Parede da cuba vista por dentro.
    cuba: new THREE.MeshStandardMaterial({ color: 0x4a4e56, roughness: 0.75, metalness: 0.25, side: THREE.BackSide }),
    estofado: new THREE.MeshStandardMaterial({ color: 0x8a3a1c, roughness: 0.85, metalness: 0 }),
    entrada: new THREE.MeshStandardMaterial({ color: 0x111316, roughness: 0.6, metalness: 0.6, side: THREE.DoubleSide }),
    vidro: new THREE.MeshStandardMaterial({
      color: 0xa9c9e0,
      roughness: 0.04,
      metalness: 0.1,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
      envMapIntensity: 2.2,
      side: THREE.DoubleSide,
    }),
    brilhoAzul: brilho(CORES.brilho, 3.2),
    brilhoBocal: brilho(0x3a8cff, 2.2),
    telas: brilho(0x48d0ff, 1.6),
    telasAmbar: brilho(0xffa13a, 1.6),
    navVermelha: brilho(0xff2a1a, 5),
    navVerde: brilho(0x22ff6a, 5),
    estrobo: brilho(0xffffff, 6),
  };
  const corEstrobo = materiais.estrobo.color.clone();

  const decalque = new THREE.MeshStandardMaterial({
    map: texturas.decalques,
    transparent: true,
    alphaTest: 0.05,
    roughness: 0.5,
    metalness: 0.05,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const coresChama = { nucleo: 0xe9f7ff, chama: 0x4fb2ff, borda: 0x1f3dff };
  const chama = criarMaterialChama(coresChama, 1.3, 0.25);
  const nucleoChama = criarMaterialChama({ ...coresChama, chama: coresChama.nucleo }, 2, 0);
  let tempo = 0;

  return {
    materiais,
    decalque,
    profundidadeCasco,
    chama,
    nucleoChama,
    /**
     * @param {number} dt
     * @param {{ motor: number, piscar: number }} estado motor: 0..1 · piscar: 0..1 do estrobo
     */
    atualizar(dt, { motor, piscar }) {
      tempo = (tempo + dt) % 1000;
      chama.uniforms.uTempo.value = tempo;
      nucleoChama.uniforms.uTempo.value = tempo * 1.3;
      chama.uniforms.uIntensidade.value = 0.45 + motor * 0.9;
      nucleoChama.uniforms.uIntensidade.value = 0.6 + motor * 1.1;
      materiais.brilhoAzul.color.setHex(CORES.brilho).multiplyScalar(1.6 + motor * 2.4);
      materiais.estrobo.color.copy(corEstrobo).multiplyScalar(piscar);
    },
    liberar() {
      for (const m of Object.values(materiais)) m.dispose();
      decalque.dispose();
      profundidadeCasco.dispose();
      chama.dispose();
      nucleoChama.dispose();
      texturas.liberar();
    },
  };
}
