import * as THREE from "three";
import { GLSL_CURVAR } from "./curvatura.js";

export const CAPACIDADE_LAMPADAS = 1024;

/**
 * Buffer de lâmpadas em textura (linha 0: posição + intensidade, linha 1: cor + semente).
 * Cada instância carrega os índices das lâmpadas que a afetam, num esquema de
 * "luzes agrupadas" resolvido no CPU por zona (galeria, sala, andar).
 */
export function criarBufferLampadas() {
  const dados = new Float32Array(CAPACIDADE_LAMPADAS * 2 * 4);
  const textura = new THREE.DataTexture(dados, CAPACIDADE_LAMPADAS, 2, THREE.RGBAFormat, THREE.FloatType);
  textura.minFilter = THREE.NearestFilter;
  textura.magFilter = THREE.NearestFilter;
  textura.generateMipmaps = false;
  textura.needsUpdate = true;
  return {
    textura,
    gravar(indice, x, y, z, intensidade, cor, semente) {
      const a = indice * 4;
      const b = (CAPACIDADE_LAMPADAS + indice) * 4;
      dados[a] = x;
      dados[a + 1] = y;
      dados[a + 2] = z;
      dados[a + 3] = intensidade;
      dados[b] = cor[0];
      dados[b + 1] = cor[1];
      dados[b + 2] = cor[2];
      dados[b + 3] = semente;
    },
    publicar() {
      textura.needsUpdate = true;
    },
  };
}

const GLSL_LAMPADAS = /* glsl */ `
uniform highp sampler2D uLampadas;
uniform float uTempo;

vec3 luzDaLampada(float indice, vec3 posicao, vec3 normalMundo) {
  if (indice < -0.5) return vec3(0.0);
  int i = int(indice + 0.5);
  vec4 a = texelFetch(uLampadas, ivec2(i, 0), 0);
  vec4 b = texelFetch(uLampadas, ivec2(i, 1), 0);
  vec3 d = a.xyz - posicao;
  float dist2 = dot(d, d);
  float ndl = max((dot(normalMundo, d * inversesqrt(max(dist2, 1e-4))) + 0.3) / 1.3, 0.0);
  float corte = clamp(1.0 - dist2 / 420.0, 0.0, 1.0);
  float tremor = 0.88 + 0.08 * sin(uTempo * 9.3 + b.w * 61.0) + 0.05 * sin(uTempo * 23.1 + b.w * 17.0);
  return b.rgb * (a.w * ndl * corte * corte * tremor / (1.0 + dist2 * 0.12));
}
`;

export const GLSL_RUIDO = /* glsl */ `
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float hash11(float p) {
  p = fract(p * 0.1031);
  p *= p + 33.33;
  p *= p + p;
  return fract(p);
}
float ruido(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), f.x), f.y);
}
`;

const VARYINGS_CURVOS = /* glsl */ `
varying vec3 vPosMundo;
varying vec3 vNormalMundo;
varying vec3 vNormalLocal;
varying vec3 vLocal;
varying vec2 vUvPedra;
varying float vOclusao;
varying float vDireta;
varying float vSemSombra;
varying float vRelevo;
flat varying float vMaterial;
flat varying float vZona;
flat varying vec3 vLuzes;
flat varying vec3 vCorNivel;
`;

const CURVAR = GLSL_CURVAR;

const VERTICE_PARS = /* glsl */ `
attribute float aMaterial;
attribute float aZona;
attribute vec4 aBaia;
attribute vec4 aNivel;
attribute vec4 aLuzesA;
attribute vec4 aLuzesB;
attribute vec2 aLuzesC;
uniform float uAlturaParede;
${VARYINGS_CURVOS}
`;

const VERTICE_NORMAL = /* glsl */ `
${CURVAR}
  vec3 eixoTangente = vec3(cos(thetaCurva), 0.0, -sin(thetaCurva));
  vec3 eixoRadial = vec3(sin(thetaCurva), 0.0, cos(thetaCurva));
  vec3 objectNormal = normalize(normal.x * eixoTangente + vec3(0.0, normal.y, 0.0) + normal.z * eixoRadial);
#ifdef USE_TANGENT
  vec3 objectTangent = vec3(tangent.xyz);
#endif
`;

const VERTICE_POSICAO = /* glsl */ `
  vec3 transformed = vec3(rhoCurva * sin(thetaCurva), aBaia.w + position.y, rhoCurva * cos(thetaCurva));
  float profundidade = -position.z;
  vPosMundo = transformed;
  vNormalMundo = objectNormal;
  vNormalLocal = normal;
  vLocal = vec3(thetaCurva * aBaia.z, position.y, profundidade);
  vMaterial = aMaterial;
  vZona = aZona;
  vCorNivel = aNivel.rgb;
  vLuzes = vec3(-1.0);
  vOclusao = 1.0;
  vDireta = 1.0;
  vSemSombra = 1.0;
  if (aZona > 0.5 && aZona < 1.5) {
    vLuzes = aLuzesA.xyz;
    vOclusao = mix(0.62, 0.3, smoothstep(1.6, 6.6, profundidade)) * mix(1.0, 0.72, smoothstep(4.0, 9.0, position.y));
    vSemSombra = 0.1;
  } else if (aZona > 1.5 && aZona < 2.5) {
    vLuzes = vec3(aLuzesA.w, aLuzesB.x, -1.0);
    vOclusao = 0.15;
    vDireta = 0.0;
    vSemSombra = 0.0;
  } else if (aZona > 2.5 && aZona < 3.5) {
    vLuzes = aLuzesB.yzw;
    vOclusao = mix(0.64, 0.32, smoothstep(1.6, 6.6, profundidade));
    vSemSombra = 0.1;
  } else if (aZona > 3.5) {
    vLuzes = vec3(aLuzesC, -1.0);
    vOclusao = 0.15;
    vDireta = 0.0;
    vSemSombra = 0.0;
  }
  vec2 uvPedra;
  if (aZona < 0.5 && aMaterial < 0.5 && abs(normal.y) < 0.7) {
    uvPedra = vec2((thetaCurva - aNivel.w) / 6.28318530718 * 60.0, position.y / uAlturaParede * 3.0);
  } else if (abs(normal.y) > 0.7) {
    uvPedra = vec2(vLocal.x, profundidade) * 0.25;
  } else if (abs(normal.x) > 0.7) {
    uvPedra = vec2(profundidade, position.y) * 0.25;
  } else {
    uvPedra = vec2(vLocal.x, position.y) * 0.25;
  }
  vUvPedra = uvPedra;
#ifdef USE_MAP
  vMapUv = uvPedra;
#endif
#ifdef USE_BUMPMAP
  vBumpMapUv = uvPedra;
#endif
  vRelevo = aMaterial < 0.5 ? 1.0 : (aMaterial < 1.5 || (aMaterial > 4.5 && aMaterial < 5.5)) ? 0.45 : (aMaterial < 2.5 ? 0.12 : (aMaterial < 3.5 ? 0.3 : 0.0));
`;

const FRAGMENTO_PARS = /* glsl */ `
${VARYINGS_CURVOS}
${GLSL_LAMPADAS}
${GLSL_RUIDO}
`;

const FRAGMENTO_COR = /* glsl */ `
#include <color_fragment>
  vec3 amostraPedra = diffuseColor.rgb;
  float lumPedra = dot(amostraPedra, vec3(0.3333));
  float alturaAndar = vLocal.y < 9.6 ? vLocal.y : vLocal.y - 9.6;
  vec3 albedo;
  if (vMaterial < 0.5) {
    albedo = amostraPedra * vCorNivel;
  } else if (vMaterial < 1.5) {
    albedo = vec3(0.6, 0.45, 0.25) * (0.62 + 0.75 * lumPedra);
  } else if (vMaterial < 2.5) {
    float manchas = ruido(vLocal.xy * 0.9 + vLocal.z * 0.3) * 0.6 + ruido(vLocal.xy * 3.7) * 0.4;
    albedo = vec3(0.52, 0.4, 0.27) * (0.8 + 0.3 * manchas) * (0.9 + 0.2 * lumPedra);
    if (vZona > 0.5) {
      float barrado = 1.0 - smoothstep(1.12, 1.16, alturaAndar);
      float filete = smoothstep(1.16, 1.18, alturaAndar) * (1.0 - smoothstep(1.26, 1.28, alturaAndar));
      albedo = mix(albedo, vec3(0.36, 0.17, 0.09) * (0.85 + 0.3 * manchas), barrado);
      albedo = mix(albedo, vec3(0.12, 0.08, 0.05), filete);
      albedo *= mix(0.72, 1.0, smoothstep(0.0, 0.5, alturaAndar));
    }
  } else if (vMaterial < 3.5) {
    vec2 p = vUvPedra * 5.0;
    float fila = floor(p.y);
    p.x += mod(fila, 2.0) * 0.5;
    vec2 celula = floor(p);
    vec2 f = fract(p);
    float junta = smoothstep(0.0, 0.05, f.x) * smoothstep(0.0, 0.05, 1.0 - f.x) * smoothstep(0.0, 0.05, f.y) * smoothstep(0.0, 0.05, 1.0 - f.y);
    float variacao = hash12(celula);
    vec3 ladrilho = mix(vec3(0.4, 0.19, 0.085), vec3(0.56, 0.36, 0.19), variacao) * (0.8 + 0.4 * lumPedra) * (0.85 + 0.2 * ruido(p * 3.1));
    albedo = mix(vec3(0.09, 0.07, 0.05), ladrilho, junta);
  } else if (vMaterial < 4.5) {
    float veio = ruido(vec2(dot(vLocal, vec3(1.0, 0.13, 1.0)) * 0.5, vLocal.y * 6.0)) * 0.6 + ruido(vUvPedra * vec2(3.0, 40.0)) * 0.4;
    albedo = vec3(0.21, 0.125, 0.065) * (0.72 + 0.5 * veio);
  } else if (vMaterial < 5.5) {
    albedo = vec3(0.3, 0.2, 0.11) * (0.65 + 0.7 * lumPedra);
  } else {
    vec2 m = vUvPedra * 4.0;
    float tabua = floor(m.x / 0.34);
    float fx = fract(m.x / 0.34);
    float corrido = (m.y + hash11(tabua) * 3.0) / 3.1;
    float emenda = fract(corrido);
    float fenda = smoothstep(0.0, 0.07, fx) * smoothstep(0.0, 0.07, 1.0 - fx) * smoothstep(0.0, 0.012, emenda) * smoothstep(0.0, 0.012, 1.0 - emenda);
    vec3 madeira = vec3(0.25, 0.15, 0.08) * (0.72 + 0.45 * hash11(tabua * 3.7 + floor(corrido) * 11.0)) * (0.82 + 0.3 * ruido(vec2(m.x * 4.0, m.y * 0.35)));
    albedo = mix(vec3(0.03, 0.02, 0.014), madeira, fenda);
  }
  diffuseColor.rgb = albedo;
  float oclusaoCanto = 1.0;
  if (vZona > 0.5 && abs(vNormalLocal.y) < 0.7) {
    oclusaoCanto = mix(0.45, 1.0, smoothstep(0.0, 1.1, alturaAndar));
  }
`;

const FRAGMENTO_EMISSIVO = /* glsl */ `
#include <emissivemap_fragment>
  vec3 normalLuz = inverseTransformDirection(normal, viewMatrix);
  vec3 luzInterna = luzDaLampada(vLuzes.x, vPosMundo, normalLuz)
    + luzDaLampada(vLuzes.y, vPosMundo, normalLuz)
    + luzDaLampada(vLuzes.z, vPosMundo, normalLuz);
  totalEmissiveRadiance += diffuseColor.rgb * luzInterna * mix(0.7, 1.0, oclusaoCanto);
`;

const FRAGMENTO_OCLUSAO = /* glsl */ `
#include <aomap_fragment>
  reflectedLight.indirectDiffuse *= vOclusao * oclusaoCanto;
  reflectedLight.indirectSpecular *= vOclusao * oclusaoCanto;
`;

const BUMP_ESCALONADO = THREE.ShaderChunk.bumpmap_pars_fragment.replaceAll("bumpScale *", "bumpScale * vRelevo *");

/**
 * Luzes direcionais com sombra (sol) são atenuadas por vDireta; as sem sombra
 * (contraluz) não têm como respeitar paredes e somem por dentro via vSemSombra.
 */
export const LUZES_FILTRADAS = THREE.ShaderChunk.lights_fragment_begin.replace(
  "directionalLight = directionalLights[ i ];",
  `directionalLight = directionalLights[ i ];
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLight.color *= vDireta;
		#else
		directionalLight.color *= vSemSombra;
		#endif`,
);

/**
 * Material dos módulos do LOD0: dobra os módulos autorados sobre o cilindro do
 * nível (por instância), resolve materiais procedurais por triângulo, casa as
 * UVs da fachada com o LOD1 e aplica luzes internas, oclusão por zona e
 * atenuação do sol dentro das salas.
 */
export function criarMaterialCurvo(texParede, uniformes, alturaParede) {
  const material = new THREE.MeshStandardMaterial({
    map: texParede,
    bumpMap: texParede,
    bumpScale: 1.6,
    roughness: 0.9,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uLampadas = uniformes.uLampadas;
    shader.uniforms.uTempo = uniformes.uTempo;
    shader.uniforms.uAlturaParede = { value: alturaParede };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${VERTICE_PARS}`)
      .replace("#include <beginnormal_vertex>", VERTICE_NORMAL)
      .replace("#include <begin_vertex>", VERTICE_POSICAO);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${FRAGMENTO_PARS}`)
      .replace("#include <bumpmap_pars_fragment>", BUMP_ESCALONADO)
      .replace("#include <color_fragment>", FRAGMENTO_COR)
      .replace("#include <emissivemap_fragment>", FRAGMENTO_EMISSIVO)
      .replace("#include <lights_fragment_begin>", LUZES_FILTRADAS)
      .replace("#include <aomap_fragment>", FRAGMENTO_OCLUSAO);
  };
  material.customProgramCacheKey = () => "babel-lod0-curvo";
  return material;
}

/** Profundidade (sombras) dos módulos curvos. */
export function criarMaterialSombraCurvo() {
  const material = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec4 aBaia;")
      .replace(
        "#include <begin_vertex>",
        `${CURVAR}
  vec3 transformed = vec3(rhoCurva * sin(thetaCurva), aBaia.w + position.y, rhoCurva * cos(thetaCurva));`,
      );
  };
  material.customProgramCacheKey = () => "babel-lod0-curvo-sombra";
  return material;
}

/**
 * Material dos adereços (móveis, luminárias): cores por vértice, luzes internas
 * por instância e a mesma oclusão/atenuação de sol da zona onde estão.
 */
export function criarMaterialAderecos(uniformes) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uLampadas = uniformes.uLampadas;
    shader.uniforms.uTempo = uniformes.uTempo;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
attribute vec3 aLuzes;
attribute vec2 aAmbiente;
varying vec3 vPosMundo;
varying vec3 vNormalMundo;
varying float vOclusao;
varying float vDireta;
varying float vSemSombra;
flat varying vec3 vLuzes;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
  vec4 posicaoAdereco = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
  vPosMundo = posicaoAdereco.xyz;
  vNormalMundo = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal);
  vLuzes = aLuzes;
  vOclusao = aAmbiente.x;
  vDireta = aAmbiente.y;
  vSemSombra = aAmbiente.y > 0.5 ? 0.1 : 0.0;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec3 vPosMundo;
varying vec3 vNormalMundo;
varying float vOclusao;
varying float vDireta;
varying float vSemSombra;
flat varying vec3 vLuzes;
${GLSL_LAMPADAS}`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
  vec3 normalLuz = inverseTransformDirection(normal, viewMatrix);
  totalEmissiveRadiance += diffuseColor.rgb * (luzDaLampada(vLuzes.x, vPosMundo, normalLuz)
    + luzDaLampada(vLuzes.y, vPosMundo, normalLuz) + luzDaLampada(vLuzes.z, vPosMundo, normalLuz));`,
      )
      .replace("#include <lights_fragment_begin>", LUZES_FILTRADAS)
      .replace(
        "#include <aomap_fragment>",
        `#include <aomap_fragment>
  reflectedLight.indirectDiffuse *= vOclusao;`,
      );
  };
  material.customProgramCacheKey = () => "babel-lod0-aderecos";
  return material;
}
