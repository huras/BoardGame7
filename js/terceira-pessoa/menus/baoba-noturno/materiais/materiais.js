import * as THREE from "three";
import { criarTexturaRuido } from "../../comum/texturas.js";
import { criarTexturaAcacia, criarTexturaCapim, criarTexturaImpostorAcacia, criarTexturaLua, criarTexturaRochaSavana, criarTexturaSolo } from "../../comum/texturas-savana.js";
import { PALETA } from "./paleta.js";
import { criarTexturaCascaBaoba, criarTexturaPalha } from "./texturas.js";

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
  float fase = aVento.y * 6.2831 + dot(origemInst.xz, vec2(0.19, 0.15));
  float rajada = sin(uTempo * 0.6 + origemInst.x * 0.07 + origemInst.z * 0.05) * 0.5 + 0.5;
  float amp = aVento.x * uVento * (0.4 + rajada);
  transformed.x += (sin(uTempo * 1.3 + fase) * 0.6 + rajada * 0.5) * amp * 0.16;
  transformed.z += cos(uTempo * 1.1 + fase) * amp * 0.09;
  vAlturaFolha = aVento.x;
`;

const LUZ_NOTURNA = /* glsl */ `
  vec3 nB = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
  vec3 vB = normalize(cameraPosition - vMundo);
  float borda = pow(1.0 - max(dot(nB, vB), 0.0), 3.0);
  float ladoLua = max(dot(nB, uDirLua) * 0.5 + 0.5, 0.0);
  reflectedLight.directDiffuse += uCorLua * diffuseColor.rgb * borda * ladoLua * uBorda;
  reflectedLight.directDiffuse += luzFogo(vMundo, nB) * diffuseColor.rgb;
`;

function materialTriplanar(atmosfera, superficie, { chave, cor, escala, forca = 1, borda = 1, vento = false }) {
  return atmosfera.aplicar(new THREE.MeshStandardMaterial({ color: cor, roughness: 0.85, metalness: 0, vertexColors: true }), {
    chave,
    uniformes: {
      tDados: { value: superficie.dados },
      tNormal: { value: superficie.normal },
      uEscalaTri: { value: escala },
      uBorda: { value: borda },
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
      uniform float uEscalaTri, uBorda;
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
      diffuseColor.rgb *= dados.r * (0.7 + macro.r * 0.6);`,
    rugosidade: "roughnessFactor = clamp(dados.g, 0.4, 1.0);",
    normal: /* glsl */ `
      vec3 tx = texture2D(tNormal, pTri.zy).xyz * 2.0 - 1.0;
      vec3 ty = texture2D(tNormal, pTri.xz).xyz * 2.0 - 1.0;
      vec3 tz = texture2D(tNormal, pTri.xy).xyz * 2.0 - 1.0;
      vec3 desvio = vec3(0.0, tx.y, tx.x) * wTri.x + vec3(ty.x, 0.0, ty.y) * wTri.y + vec3(tz.x, tz.y, 0.0) * wTri.z;
      normal = normalize((viewMatrix * vec4(normalize(nW + desvio * ${forca.toFixed(2)}), 0.0)).xyz);`,
    luz: LUZ_NOTURNA,
  });
}

/** Material fosco das construções distantes da aldeia. */
function materialAldeia(atmosfera, chave, cor, dados = null) {
  return atmosfera.aplicar(new THREE.MeshLambertMaterial({ color: cor, vertexColors: true, side: THREE.DoubleSide }), {
    chave,
    nevoa: 0.5,
    uniformes: dados ? { tDados: { value: dados } } : {},
    fragmentoCabeca: dados ? "uniform sampler2D tDados;" : "",
    cor: dados ? "diffuseColor.rgb *= 0.5 + texture2D(tDados, vMundo.xy * 0.8).r;" : "",
    luz: "reflectedLight.directDiffuse += luzFogo(vMundo, normalize((vec4(normal, 0.0) * viewMatrix).xyz)) * diffuseColor.rgb;",
  });
}

/** Material simples iluminado pela lua e pela fogueira. */
export function criarMaterialSimples(atmosfera, { chave, cor = 0xffffff, borda = 0.8, vento = false, doisLados = false, nevoa = 1 }) {
  return atmosfera.aplicar(new THREE.MeshStandardMaterial({ color: cor, roughness: 0.9, vertexColors: true, side: doisLados ? THREE.DoubleSide : THREE.FrontSide }), {
    chave,
    nevoa,
    uniformes: { uBorda: { value: borda } },
    verticeCabeca: vento ? VENTO_CABECA : "",
    vertice: vento ? VENTO : "",
    fragmentoCabeca: "uniform float uBorda;",
    luz: LUZ_NOTURNA,
  });
}

export function criarMaterialFolhagem(atmosfera, { chave, mapa = null, cor = PALETA.folha, recorte = 0.4, borda = 1, ponta = false, nevoa = 1 }) {
  const material = new THREE.MeshStandardMaterial({
    color: cor,
    map: mapa,
    roughness: 0.85,
    metalness: 0,
    vertexColors: true,
    side: THREE.DoubleSide,
    alphaTest: mapa ? recorte : 0,
  });
  return atmosfera.aplicar(material, {
    chave: `folhagem-${chave}`,
    nevoa,
    uniformes: { uBorda: { value: borda } },
    verticeCabeca: VENTO_CABECA,
    vertice: VENTO,
    fragmentoCabeca: "varying float vAlturaFolha; uniform float uBorda;",
    cor: ponta ? "diffuseColor.rgb *= 0.35 + 1.1 * smoothstep(0.1, 0.9, vAlturaFolha);" : "",
    normal: "normal = normalize(vNormal);",
    luz: /* glsl */ `
      vec3 nF = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
      float envolve = max(dot(nF, uDirLua) * 0.5 + 0.5, 0.0);
      reflectedLight.directDiffuse += uCorLua * diffuseColor.rgb * envolve * (0.15 + vAlturaFolha * 0.4) * uBorda;
      reflectedLight.directDiffuse += luzFogo(vMundo, nF) * diffuseColor.rgb;`,
  });
}

/** Silhueta das acácias distantes. */
export function criarMaterialImpostor(atmosfera, mapa) {
  return atmosfera.aplicar(new THREE.MeshLambertMaterial({ color: PALETA.folha, map: mapa, alphaTest: 0.35, side: THREE.DoubleSide, vertexColors: true }), {
    chave: "impostor",
    nevoa: 0.65,
    verticeCabeca: VENTO_CABECA,
    vertice: VENTO,
    normal: "normal = normalize(vNormal);",
  });
}

export function criarProfundidadeFolhagem(atmosfera, mapa) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: mapa, alphaTest: mapa ? 0.4 : 0 });
  m.customProgramCacheKey = () => "baoba-noturno:folhagem-prof";
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uTempo = atmosfera.uniformes.uTempo;
    shader.uniforms.uVento = atmosfera.uniformes.uVento;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\nuniform float uTempo; uniform float uVento;\n${VENTO_CABECA}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${VENTO}`);
  };
  return m;
}

export function criarMateriais(atmosfera, qualidade) {
  const lado = qualidade.textura;
  const texturas = {
    ruido: criarTexturaRuido(256),
    rocha: criarTexturaRochaSavana(lado),
    casca: criarTexturaCascaBaoba(lado),
    palha: criarTexturaPalha(256),
    solo: criarTexturaSolo(lado),
    acacia: criarTexturaAcacia(256),
    capim: criarTexturaCapim(256),
    impostor: criarTexturaImpostorAcacia(256),
    lua: criarTexturaLua(lado),
  };

  const rocha = materialTriplanar(atmosfera, texturas.rocha, { chave: "rocha", cor: PALETA.rocha, escala: 1.4, forca: 1.2, borda: 1.1 });
  const casca = materialTriplanar(atmosfera, texturas.casca, { chave: "casca", cor: PALETA.casca, escala: 2.2, forca: 1.4, borda: 1.3, vento: true });
  const barro = materialAldeia(atmosfera, "barro", PALETA.barro);
  const palha = materialAldeia(atmosfera, "palha", PALETA.palha, texturas.palha.dados);
  const madeira = materialAldeia(atmosfera, "madeira", PALETA.madeira);
  const tronco = criarMaterialSimples(atmosfera, { chave: "tronco", cor: PALETA.casca, vento: true, nevoa: 0.55 });
  const folhas = criarMaterialFolhagem(atmosfera, { chave: "folhas", mapa: texturas.acacia, nevoa: 0.55 });
  const profFolhas = criarProfundidadeFolhagem(atmosfera, texturas.acacia);

  return {
    texturas,
    rocha,
    casca,
    barro,
    palha,
    madeira,
    tronco,
    folhas,
    profFolhas,
    liberar() {
      for (const t of Object.values(texturas)) {
        if (t.isTexture) t.dispose();
        else for (const parte of Object.values(t)) parte.dispose();
      }
      for (const m of [rocha, casca, barro, palha, madeira, tronco, folhas, profFolhas]) m.dispose();
    },
  };
}
