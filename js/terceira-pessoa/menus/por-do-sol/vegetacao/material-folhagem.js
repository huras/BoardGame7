import * as THREE from "three";

/** Vento em GPU: balanço do tronco e tremor das folhas. `aVento` = peso do balanço e fase. */
export const VENTO_CABECA = /* glsl */ `
  attribute vec2 aVento;
  varying float vAlturaFolha;
`;
export const VENTO = /* glsl */ `
  vec3 origemInst = vec3(0.0);
  #ifdef USE_INSTANCING
    origemInst = instanceMatrix[3].xyz;
  #endif
  float fase = aVento.y * 6.2831 + dot(origemInst.xz, vec2(0.071, 0.113));
  float onda = sin(uTempo * 1.3 + fase) * 0.6 + sin(uTempo * 2.9 + fase * 1.7) * 0.25;
  float rajada = sin(uTempo * 0.5 + origemInst.x * 0.02 + origemInst.z * 0.015) * 0.5 + 0.5;
  float amp = aVento.x * uVento * (0.5 + rajada);
  transformed.x += onda * amp * 0.35;
  transformed.z += cos(uTempo * 1.1 + fase) * amp * 0.2;
  transformed.y += sin(uTempo * 4.0 + fase * 3.0 + position.x) * amp * 0.05;
  vAlturaFolha = aVento.x;
`;

/**
 * Folhagem com luz envolvente, translucidez em contraluz e tom que vai do oliva ao carmim
 * conforme a distância.
 */
export function criarMaterialFolhagem(atmosfera, { mapa = null, chave, dirLuz, cor = 0xffffff, translucidez = 1, recorte = 0.45, detalhe = null, doisLados = false }) {
  const material = new THREE.MeshStandardMaterial({
    color: cor,
    map: mapa,
    roughness: 0.8,
    metalness: 0,
    vertexColors: true,
    side: mapa || doisLados ? THREE.DoubleSide : THREE.FrontSide,
    alphaTest: mapa ? recorte : 0,
  });
  const det = detalhe
    ? /* glsl */ `
      vec3 pD = vMundo / (distF * 0.035 + 0.5);
      vec4 det = texture2D(tDetalhe, pD.xy + pD.z * 0.37) * 0.5 + texture2D(tDetalhe, pD.zy * 1.7) * 0.5;
      diffuseColor.rgb *= 0.35 + det.r * 1.2;`
    : "";
  return atmosfera.aplicar(material, {
    chave: `folhagem-${chave}`,
    uniformes: { uDirLuz: { value: dirLuz }, uTrans: { value: translucidez }, tDetalhe: { value: detalhe?.dados ?? null }, tDetalheN: { value: detalhe?.normal ?? null } },
    verticeCabeca: VENTO_CABECA,
    vertice: VENTO,
    fragmentoCabeca: "uniform vec3 uDirLuz; uniform float uTrans; uniform sampler2D tDetalhe, tDetalheN; varying float vAlturaFolha;",
    cor: /* glsl */ `
      float distF = length(vMundo - cameraPosition);
      vec3 tomF = mix(uFolhaPerto, uFolhaVale, smoothstep(110.0, 300.0, distF));
      diffuseColor.rgb *= tomF;
      ${det}`,
    // Normais esféricas valem dos dois lados do cartão.
    normal: mapa || doisLados
      ? "normal = normalize(vNormal);"
      : detalhe
        ? "vec3 nD = texture2D(tDetalheN, pD.xy + pD.z * 0.37).xyz * 2.0 - 1.0; normal = normalize(normal + vec3(nD.xy * 0.9, 0.0));"
        : "",
    luz: /* glsl */ `
      vec3 vF = normalize(vMundo - cameraPosition);
      vec3 nF = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
      float envolve = max(dot(nF, uDirLuz) * 0.5 + 0.5, 0.0);
      float contraF = pow(max(dot(vF, uDirSol), 0.0), 3.0);
      float atravessa = max(dot(-nF, uDirLuz), 0.0);
      vec3 trans = uCorSol * diffuseColor.rgb * (contraF * 0.9 + atravessa * 0.35) * uTrans * (0.4 + vAlturaFolha);
      reflectedLight.directDiffuse += trans + diffuseColor.rgb * envolve * 0.18 * uCorSol;`,
  });
}

/** Material de profundidade com o mesmo vento, para a sombra acompanhar as folhas. */
export function criarProfundidadeFolhagem(atmosfera, mapa) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: mapa, alphaTest: mapa ? 0.45 : 0 });
  m.customProgramCacheKey = () => "por-do-sol:folhagem-prof";
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uTempo = atmosfera.uniformes.uTempo;
    shader.uniforms.uVento = atmosfera.uniformes.uVento;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\nuniform float uTempo; uniform float uVento;\n${VENTO_CABECA}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${VENTO}`);
  };
  return m;
}
