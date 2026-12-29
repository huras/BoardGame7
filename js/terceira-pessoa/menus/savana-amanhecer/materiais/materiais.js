import * as THREE from "three";
import { criarTexturaCasca, criarTexturaRuido } from "../../comum/texturas.js";
import { criarTexturaAcacia, criarTexturaAgua, criarTexturaCapim, criarTexturaImpostorAcacia, criarTexturaRochaSavana, criarTexturaSolo } from "../../comum/texturas-savana.js";
import { PALETA } from "./paleta.js";

/** Vento em GPU. `aVento` = peso do balanço e fase. */
export const VENTO_CABECA = /* glsl */ `
  attribute vec2 aVento;
  varying float vAlturaFolha;
`;
export const VENTO = /* glsl */ `
  vec3 origemInst = vec3(0.0);
  #ifdef USE_INSTANCING
    origemInst = instanceMatrix[3].xyz;
  #endif
  float fase = aVento.y * 6.2831 + dot(origemInst.xz, vec2(0.17, 0.13));
  float rajada = sin(uTempo * 0.7 + origemInst.x * 0.06 + origemInst.z * 0.04) * 0.5 + 0.5;
  float amp = aVento.x * uVento * (0.4 + rajada);
  transformed.x += (sin(uTempo * 1.5 + fase) * 0.6 + rajada * 0.6) * amp * 0.18;
  transformed.z += cos(uTempo * 1.2 + fase) * amp * 0.1;
  vAlturaFolha = aVento.x;
`;

const BORDA_SOL = /* glsl */ `
  vec3 nB = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
  vec3 vB = normalize(cameraPosition - vMundo);
  float borda = pow(1.0 - max(dot(nB, vB), 0.0), 3.0);
  float ladoSol = max(dot(nB, uDirSol) * 0.5 + 0.5, 0.0);
  reflectedLight.directDiffuse += uCorSol * diffuseColor.rgb * borda * ladoSol * uBorda;
`;

function materialTriplanar(atmosfera, superficie, { chave, cor, escala, forca = 1, borda = 1, vento = false, musgo = 0 }) {
  return atmosfera.aplicar(new THREE.MeshStandardMaterial({ color: cor, roughness: 0.85, metalness: 0, vertexColors: true }), {
    chave,
    uniformes: {
      tDados: { value: superficie.dados },
      tNormal: { value: superficie.normal },
      uEscalaTri: { value: escala },
      uBorda: { value: borda },
      uMusgo: { value: new THREE.Color(PALETA.musgo) },
      uQtdMusgo: { value: musgo },
    },
    verticeCabeca: `varying vec3 vNormalMundo;${vento ? VENTO_CABECA : ""}`,
    vertice: /* glsl */ `
      ${vento ? VENTO : ""}
      vec3 nObj = objectNormal;
      #ifdef USE_INSTANCING
        nObj = mat3(instanceMatrix) * nObj;
      #endif
      vNormalMundo = normalize(mat3(modelMatrix) * nObj);`,
    fragmentoCabeca: /* glsl */ `
      uniform sampler2D tDados, tNormal;
      uniform float uEscalaTri, uBorda, uQtdMusgo;
      uniform vec3 uMusgo;
      varying vec3 vNormalMundo;
      vec4 triplanar(sampler2D t, vec3 p, vec3 w) {
        return texture2D(t, p.zy) * w.x + texture2D(t, p.xz) * w.y + texture2D(t, p.xy) * w.z;
      }`,
    cor: /* glsl */ `
      vec3 nW = normalize(vNormalMundo);
      vec3 wTri = pow(abs(nW), vec3(4.0));
      wTri /= dot(wTri, vec3(1.0));
      vec3 pTri = vMundo / uEscalaTri;
      vec4 dados = triplanar(tDados, pTri, wTri);
      vec4 macro = triplanar(tDados, pTri * 0.27 + 0.5, wTri);
      diffuseColor.rgb *= dados.r * (0.7 + macro.r * 0.6);
      // Musgo nas faces voltadas para cima.
      float musgo = smoothstep(0.5, 0.85, nW.y + (macro.b - 0.5) * 1.2 + (dados.b - 0.5) * 0.5) * uQtdMusgo;
      diffuseColor.rgb = mix(diffuseColor.rgb, uMusgo * (0.5 + dados.r), musgo);`,
    rugosidade: "roughnessFactor = clamp(dados.g, 0.4, 1.0);",
    normal: /* glsl */ `
      vec3 tx = texture2D(tNormal, pTri.zy).xyz * 2.0 - 1.0;
      vec3 ty = texture2D(tNormal, pTri.xz).xyz * 2.0 - 1.0;
      vec3 tz = texture2D(tNormal, pTri.xy).xyz * 2.0 - 1.0;
      vec3 desvio = vec3(0.0, tx.y, tx.x) * wTri.x + vec3(ty.x, 0.0, ty.y) * wTri.y + vec3(tz.x, tz.y, 0.0) * wTri.z;
      normal = normalize((viewMatrix * vec4(normalize(nW + desvio * ${forca.toFixed(2)}), 0.0)).xyz);`,
    luz: BORDA_SOL,
  });
}

/** Folhagem com translucidez dourada em contraluz. */
export function criarMaterialFolhagem(atmosfera, { chave, mapa = null, cor = PALETA.folha, recorte = 0.4, translucidez = 1 }) {
  const material = new THREE.MeshStandardMaterial({
    color: cor,
    map: mapa,
    roughness: 0.8,
    metalness: 0,
    vertexColors: true,
    side: THREE.DoubleSide,
    alphaTest: mapa ? recorte : 0,
  });
  return atmosfera.aplicar(material, {
    chave: `folhagem-${chave}`,
    uniformes: { uTrans: { value: translucidez } },
    verticeCabeca: VENTO_CABECA,
    vertice: VENTO,
    fragmentoCabeca: "varying float vAlturaFolha; uniform float uTrans;",
    normal: "normal = normalize(vNormal);",
    luz: /* glsl */ `
      vec3 vF = normalize(vMundo - cameraPosition);
      vec3 nF = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
      float envolve = max(dot(nF, uDirSol) * 0.5 + 0.5, 0.0);
      float contra = pow(max(dot(vF, uDirSol), 0.0), 2.0);
      float topo = 0.3 + vAlturaFolha;
      reflectedLight.directDiffuse += uCorSol * diffuseColor.rgb * (contra * 0.8 + envolve * 0.25) * topo * uTrans;`,
  });
}

export function criarProfundidadeFolhagem(atmosfera, mapa) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: mapa, alphaTest: mapa ? 0.4 : 0 });
  m.customProgramCacheKey = () => "savana-amanhecer:folhagem-prof";
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uTempo = atmosfera.uniformes.uTempo;
    shader.uniforms.uVento = atmosfera.uniformes.uVento;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\nuniform float uTempo; uniform float uVento;\n${VENTO_CABECA}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${VENTO}`);
  };
  return m;
}

/** Biblioteca de texturas e materiais do amanhecer. */
export function criarMateriais(atmosfera, qualidade) {
  const lado = qualidade.textura;
  const texturas = {
    ruido: criarTexturaRuido(256),
    rocha: criarTexturaRochaSavana(lado),
    casca: criarTexturaCasca(lado / 2),
    solo: criarTexturaSolo(lado),
    agua: criarTexturaAgua(256),
    acacia: criarTexturaAcacia(256),
    capim: criarTexturaCapim(256),
    impostor: criarTexturaImpostorAcacia(256),
  };

  const rocha = materialTriplanar(atmosfera, texturas.rocha, { chave: "rocha", cor: PALETA.rocha, escala: 1.0, forca: 1.5, borda: 1.0, musgo: 0.8 });
  const casca = materialTriplanar(atmosfera, texturas.casca, { chave: "casca", cor: PALETA.casca, escala: 0.8, forca: 1.2, borda: 0.8, vento: true });
  const tronco = atmosfera.aplicar(new THREE.MeshStandardMaterial({ color: PALETA.casca, roughness: 0.9, vertexColors: true }), {
    chave: "tronco",
    uniformes: { uBorda: { value: 0.8 } },
    verticeCabeca: VENTO_CABECA,
    vertice: VENTO,
    fragmentoCabeca: "uniform float uBorda;",
    luz: BORDA_SOL,
  });
  const folhas = criarMaterialFolhagem(atmosfera, { chave: "acacia", mapa: texturas.acacia });
  const profFolhas = criarProfundidadeFolhagem(atmosfera, texturas.acacia);

  return {
    texturas,
    rocha,
    casca,
    tronco,
    folhas,
    profFolhas,
    liberar() {
      for (const t of Object.values(texturas)) {
        if (t.isTexture) t.dispose();
        else for (const parte of Object.values(t)) parte.dispose();
      }
      for (const m of [rocha, casca, tronco, folhas, profFolhas]) m.dispose();
    },
  };
}
