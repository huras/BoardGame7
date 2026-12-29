import * as THREE from "three";

export const DIRECAO_SOL = new THREE.Vector3(-0.62, 0.72, 0.3).normalize();
export const COR_NEVOA = 0x93a3a0;

const GLSL = /* glsl */ `
uniform float uTempo;
uniform float uVento;
uniform vec3 uCorNevoa;
uniform vec3 uCorAbismo;
uniform vec3 uDirSol;
uniform vec3 uCorSol;
uniform sampler2D tRuido;
`;

const NEVOA_PADRAO = {
  inicio: 25,
  distancia: 0.0032,
  base: -18,
  queda: 0.06,
  densidade: 0.008,
  corAltura: 0x6f8084,
  faixaAltura: [10, 80],
};

const glf = (v) => {
  const t = Number(v).toPrecision(6);
  return /[.e]/.test(t) ? t : `${t}.0`;
};

const fragmentoNevoa = (n) => /* glsl */ `
vec3 aplicarNevoa(vec3 cor, vec3 mundo) {
  vec3 raio = mundo - cameraPosition;
  float dist = length(raio);
  vec3 dir = raio / max(dist, 1e-3);
  /* Névoa de distância. */
  float longe = 1.0 - exp(-max(dist - ${glf(n.inicio)}, 0.0) * ${glf(n.distancia)});
  /* Névoa de altura acumulada no fundo do cânion. */
  float queda = ${glf(n.queda)};
  float base = ${glf(n.base)};
  float h0 = cameraPosition.y - base;
  float h1 = mundo.y - base;
  float dh = h1 - h0;
  float d0 = exp(-max(h0, -60.0) * queda);
  float integral = abs(dh) > 0.01 ? (d0 - exp(-max(h1, -60.0) * queda)) / (dh * queda) : d0;
  float sopro = texture2D(tRuido, mundo.xz * 0.012 + vec2(uTempo * 0.004, mundo.y * 0.01)).r;
  float abismo = 1.0 - exp(-max(integral, 0.0) * dist * ${glf(n.densidade)} * (0.6 + sopro * 0.8));
  float contra = pow(max(dot(dir, uDirSol), 0.0), 6.0);
  vec3 nevoa = mix(uCorNevoa, uCorAbismo, smoothstep(${glf(n.faixaAltura[0])}, ${glf(n.faixaAltura[1])}, -mundo.y)) + uCorSol * contra * 0.15;
  float total = clamp(1.0 - (1.0 - longe) * (1.0 - abismo), 0.0, 1.0);
  return mix(cor, nevoa, total);
}
`;

/**
 * Atmosfera da selva: névoa de distância e de altura, vento e tempo compartilhados.
 * `aplicar` injeta tudo num material padrão, com ganchos opcionais de shader.
 */
export function criarAtmosfera(ruido, { nome = "ponte-selva", dirSol = DIRECAO_SOL, corSol = 0xfff1d8, corNevoa = COR_NEVOA, nevoa = {} } = {}) {
  const n = { ...NEVOA_PADRAO, ...nevoa };
  const fragmento = fragmentoNevoa(n);
  const prefixo = Object.keys(nevoa).length === 0 ? nome : `${nome}:${Object.values(n).join(",")}`;
  const uniformes = {
    uTempo: { value: 0 },
    uVento: { value: 1 },
    uCorNevoa: { value: new THREE.Color(corNevoa) },
    uCorAbismo: { value: new THREE.Color(n.corAltura) },
    uDirSol: { value: dirSol.clone().normalize() },
    uCorSol: { value: new THREE.Color(corSol) },
    tRuido: { value: ruido },
  };

  function aplicar(material, extras = {}) {
    material.fog = false;
    const chave = `${prefixo}:${extras.chave ?? "base"}`;
    material.customProgramCacheKey = () => chave;
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniformes, extras.uniformes);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>\n${GLSL}\nvarying vec3 vMundo;\nvarying vec3 vNormalMundo;\n${extras.verticeCabeca ?? ""}`)
        .replace("#include <begin_vertex>", `#include <begin_vertex>\n${extras.vertice ?? ""}`)
        .replace(
          "#include <project_vertex>",
          `#include <project_vertex>
          vec4 mundoAtm = vec4(transformed, 1.0);
          vec3 normalAtm = objectNormal;
          #ifdef USE_INSTANCING
            mundoAtm = instanceMatrix * mundoAtm;
            normalAtm = mat3(instanceMatrix) * normalAtm;
          #endif
          mundoAtm = modelMatrix * mundoAtm;
          ${extras.mundo ? `${extras.mundo}\nmvPosition = viewMatrix * mundoAtm;\ngl_Position = projectionMatrix * mvPosition;` : ""}
          vMundo = mundoAtm.xyz;
          vNormalMundo = normalize(mat3(modelMatrix) * normalAtm);`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>\n${GLSL}\n${fragmento}\nvarying vec3 vMundo;\nvarying vec3 vNormalMundo;\n${extras.fragmentoCabeca ?? ""}`)
        .replace("#include <color_fragment>", `#include <color_fragment>\n${extras.cor ?? ""}`)
        .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\n${extras.rugosidade ?? ""}`)
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${extras.normal ?? ""}`)
        .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>\n${extras.luz ?? ""}`)
        .replace("#include <opaque_fragment>", "outgoingLight = aplicarNevoa(outgoingLight, vMundo);\n#include <opaque_fragment>");
    };
    return material;
  }

  /** Material de sombra com o mesmo deslocamento de vértices. */
  function profundidade(chave, { mapa = null, recorte = 0, verticeCabeca = "", vertice = "", mundo = "", uniformes: extra = {} } = {}) {
    const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: mapa, alphaTest: mapa ? recorte : 0 });
    m.customProgramCacheKey = () => `${nome}:prof-${chave}`;
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniformes, extra);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>\n${GLSL}\n${verticeCabeca}`)
        .replace("#include <begin_vertex>", `#include <begin_vertex>\n${vertice}`);
      if (mundo) {
        shader.vertexShader = shader.vertexShader.replace(
          "#include <project_vertex>",
          `#include <project_vertex>
          vec4 mundoAtm = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            mundoAtm = instanceMatrix * mundoAtm;
          #endif
          mundoAtm = modelMatrix * mundoAtm;
          ${mundo}
          mvPosition = viewMatrix * mundoAtm;
          gl_Position = projectionMatrix * mvPosition;`,
        );
      }
    };
    return m;
  }

  return {
    uniformes,
    aplicar,
    profundidade,
    atualizar(dt) {
      uniformes.uTempo.value += dt;
    },
  };
}
