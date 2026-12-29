import * as THREE from "three";

/**
 * Iluminação interna compartilhada pelos materiais de um prédio:
 * - luz indireta e oclusão lidas da grade 3D assada;
 * - reflexo de uma sonda com projeção em caixa;
 * - variação em grande escala que disfarça a repetição das texturas.
 * Fora do volume interno vale a luz do ambiente externo.
 */

/** Empilha os seis lobos ao longo de Z, com uma fatia de borda repetida em cada um. */
function texturaDaGrade(grade) {
  const [nx, ny, nz] = grade.resolucao;
  const fatia = nz + 2;
  const dados = new Uint16Array(nx * ny * fatia * 6 * 4);
  const meio = THREE.DataUtils.toHalfFloat;
  for (let l = 0; l < 6; l += 1) {
    for (let s = 0; s < fatia; s += 1) {
      const k = Math.min(nz - 1, Math.max(0, s - 1));
      for (let c = 0; c < nx * ny; c += 1) {
        const de = c + nx * ny * k;
        const para = (c + nx * ny * (l * fatia + s)) * 4;
        dados[para] = meio(grade.luz[de * 18 + l * 3]);
        dados[para + 1] = meio(grade.luz[de * 18 + l * 3 + 1]);
        dados[para + 2] = meio(grade.luz[de * 18 + l * 3 + 2]);
        dados[para + 3] = meio(grade.ao[de]);
      }
    }
  }
  const t = new THREE.Data3DTexture(dados, nx, ny, fatia * 6);
  t.format = THREE.RGBAFormat;
  t.type = THREE.HalfFloatType;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}

const VERT_PARS = /* glsl */ `
uniform mat4 uUniParaLocal;
varying vec3 vUniLocal;
`;
const VERT = /* glsl */ `
{
  vec4 uniP = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    uniP = instanceMatrix * uniP;
  #endif
  vUniLocal = (uUniParaLocal * modelMatrix * uniP).xyz;
}
`;

const FRAG_PARS = /* glsl */ `
uniform mat4 uUniParaLocal;
uniform highp sampler3D uUniGrade;
uniform sampler2D uUniRuido;
uniform vec3 uUniMin, uUniMax, uUniRes;
uniform vec3 uUniSonda, uUniSondaMin, uUniSondaMax;
uniform vec4 uUniAjuste; // x: ganho da luz, y: ganho do reflexo, z: sonda pronta, w: sol direto
uniform vec3 uUniForaCeu, uUniForaChao;
uniform float uUniVariacao;
varying vec3 vUniLocal;

vec4 uniLobo(vec3 c, float l) {
  float fatia = uUniRes.z + 2.0;
  float z = (l * fatia + 1.0 + clamp(c.z, 0.5 / uUniRes.z, 1.0 - 0.5 / uUniRes.z) * uUniRes.z) / (fatia * 6.0);
  return texture(uUniGrade, vec3(c.xy, z));
}
vec4 uniLuz(vec3 p, vec3 n) {
  vec3 c = (p + n * 0.6 - uUniMin) / (uUniMax - uUniMin);
  vec3 w = n * n;
  return uniLobo(c, n.x > 0.0 ? 0.0 : 1.0) * w.x + uniLobo(c, n.y > 0.0 ? 2.0 : 3.0) * w.y + uniLobo(c, n.z > 0.0 ? 4.0 : 5.0) * w.z;
}
float uniDentro(vec3 p, vec3 n) {
  vec3 q = p + n * 0.08;
  vec3 d = max(uUniMin - q, q - uUniMax);
  return 1.0 - smoothstep(0.0, 0.12, max(d.x, max(d.y, d.z)));
}
vec3 uniCaixa(vec3 r) {
  vec3 p = clamp(vUniLocal, uUniSondaMin + 0.05, uUniSondaMax - 0.05);
  vec3 rs = r + vec3(equal(r, vec3(0.0))) * 1e-5;
  vec3 t = max((uUniSondaMax - p) / rs, (uUniSondaMin - p) / rs);
  return normalize(p + r * min(t.x, min(t.y, t.z)) - uUniSonda);
}
vec3 uniFora(vec3 n) { return mix(uUniForaChao, uUniForaCeu, n.y * 0.5 + 0.5); }
`;

const FRAG_COR = /* glsl */ `
vec3 uniNGeo = normalize(mat3(uUniParaLocal) * transformDirectionByInverseViewMatrix(normal, viewMatrix));
float uniInt = uniDentro(vUniLocal, uniNGeo);
{
  vec3 an = abs(uniNGeo);
  vec2 muv = an.y > 0.6 ? vUniLocal.xz : (an.x > an.z ? vUniLocal.zy : vUniLocal.xy);
  float m1 = texture2D(uUniRuido, muv * 0.043).a;
  float m2 = texture2D(uUniRuido, muv * 0.19 + 0.37).r;
  float mv = (m1 - 0.5) * 0.7 + (m2 - 0.5) * 0.4;
  diffuseColor.rgb *= 1.0 + mv * uUniVariacao;
  roughnessFactor = clamp(roughnessFactor + mv * uUniVariacao * 0.6, 0.04, 1.0);
}
`;

const FRAG_LUZ = /* glsl */ `
{
  reflectedLight.directDiffuse *= uUniAjuste.w;
  reflectedLight.directSpecular *= uUniAjuste.w;
  vec3 uniN = normalize(mat3(uUniParaLocal) * transformDirectionByInverseViewMatrix(geometryNormal, viewMatrix));
  vec4 uniG = uniLuz(vUniLocal, uniN);
  vec3 uniIrr = uniG.rgb * uUniAjuste.x * mix(0.55, 1.0, uniG.a);
  irradiance = mix(irradiance, uniIrr, uniInt);
  iblIrradiance *= 1.0 - uniInt;
  #if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_PMREM )
    vec3 uniV = normalize(mat3(uUniParaLocal) * transformDirectionByInverseViewMatrix(geometryViewDir, viewMatrix));
    vec3 uniR = reflect(-uniV, uniN);
    uniR = normalize(mix(uniR, uniN, material.roughness * material.roughness));
    vec3 uniMundo = transpose(mat3(uUniParaLocal)) * mix(uniCaixa(uniR), uniR, material.roughness * 0.5);
    vec3 uniRef = textureLod(envMap, uniMundo, roughnessToMip(material.roughness)).rgb * uUniAjuste.y;
    uniRef = mix(uniIrr * RECIPROCAL_PI, uniRef, uUniAjuste.z) * mix(0.5, 1.0, uniG.a);
    vec3 uniRefFora = mix(radiance, uniFora(uniR) * RECIPROCAL_PI, uUniAjuste.z);
    radiance = mix(uniRefFora, uniRef, uniInt);
  #else
    radiance = mix(radiance, uniIrr * RECIPROCAL_PI, uniInt);
  #endif
}
`;

/**
 * @param {{ posicionamento: object, grade: ReturnType<typeof import("./grade-luz.js").assarGradeLuz>,
 *   ruido: THREE.Texture, sonda?: { posicao:number[], min:number[], max:number[] }, ganho?: number, ganhoReflexo?: number }} o
 */
export function criarLuzInterior({ posicionamento, grade, ruido, sonda, ganho = 1, ganhoReflexo = 1 }) {
  const mundo = new THREE.Matrix4().makeRotationY(posicionamento.giro).setPosition(...posicionamento.origem);
  const textura = texturaDaGrade(grade);
  const { min, max } = grade.caixa;
  const s = sonda ?? { posicao: min.map((v, i) => (v + max[i]) / 2), min, max };
  const uniformes = {
    uUniParaLocal: { value: mundo.clone().invert() },
    uUniGrade: { value: textura },
    uUniRuido: { value: ruido },
    uUniMin: { value: new THREE.Vector3(...min) },
    uUniMax: { value: new THREE.Vector3(...max) },
    uUniRes: { value: new THREE.Vector3(...grade.resolucao) },
    uUniSonda: { value: new THREE.Vector3(...s.posicao) },
    uUniSondaMin: { value: new THREE.Vector3(...s.min) },
    uUniSondaMax: { value: new THREE.Vector3(...s.max) },
    uUniAjuste: { value: new THREE.Vector4(ganho, ganhoReflexo, 0, 1) },
    uUniForaCeu: { value: new THREE.Color(1.6, 1.9, 2.4) },
    uUniForaChao: { value: new THREE.Color(0.6, 0.6, 0.5) },
  };
  const materiais = [];
  let alvoSonda = null;

  return {
    uniformes,
    grade,
    /**
     * Liga o material à luz interna. `extra` permite estender o shader:
     * { chave, uniformes, pars, cor (depois da cor base), luz (depois da luz indireta) }.
     */
    aplicar(material, { variacao = 0.12, extra = null } = {}) {
      const proprios = { uUniVariacao: { value: variacao }, ...(extra?.uniformes ?? {}) };
      material.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, uniformes, proprios);
        sh.vertexShader = sh.vertexShader
          .replace("#include <common>", `#include <common>\n${VERT_PARS}`)
          .replace("#include <project_vertex>", `#include <project_vertex>\n${VERT}`);
        sh.fragmentShader = sh.fragmentShader
          .replace("#include <common>", `#include <common>\n${FRAG_PARS}\n${extra?.pars ?? ""}`)
          .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${FRAG_COR}\n${extra?.cor ?? ""}`)
          .replace("#include <lights_fragment_maps>", `#include <lights_fragment_maps>\n${FRAG_LUZ}\n${extra?.luz ?? ""}`);
      };
      material.customProgramCacheKey = () => `uni-interior:${extra?.chave ?? ""}`;
      if (alvoSonda) material.envMap = alvoSonda.texture;
      materiais.push(material);
      return material;
    },

    /** Fotografa o interior e passa a usá-lo nos reflexos. */
    capturar(renderer, cena, { ocultar = [], resolucao = 256 } = {}) {
      if (!renderer) return null;
      const escondidos = ocultar.filter((o) => o?.visible);
      for (const o of escondidos) o.visible = false;
      const cuboAlvo = new THREE.WebGLCubeRenderTarget(resolucao, { type: THREE.HalfFloatType });
      const cubo = new THREE.CubeCamera(0.1, 1500, cuboAlvo);
      const p = posicionamento.paraMundo(s.posicao);
      cubo.position.set(p.x, p.y, p.z);
      cena.add(cubo);
      cubo.updateMatrixWorld(true);
      uniformes.uUniAjuste.value.z = 0;
      cubo.update(renderer, cena);
      cena.remove(cubo);
      const pmrem = new THREE.PMREMGenerator(renderer);
      const novo = pmrem.fromCubemap(cuboAlvo.texture);
      pmrem.dispose();
      cuboAlvo.dispose();
      for (const o of escondidos) o.visible = true;
      alvoSonda?.dispose();
      alvoSonda = novo;
      for (const m of materiais) {
        if (!m.envMap) m.needsUpdate = true;
        m.envMap = novo.texture;
      }
      uniformes.uUniAjuste.value.z = 1;
      return novo.texture;
    },
    get reflexo() {
      return alvoSonda?.texture ?? null;
    },
    liberar() {
      textura.dispose();
      alvoSonda?.dispose();
      alvoSonda = null;
    },
  };
}
