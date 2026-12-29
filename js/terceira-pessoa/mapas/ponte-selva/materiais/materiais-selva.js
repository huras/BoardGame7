import * as THREE from "three";
import { criarTexturaRuido } from "../../../menus/comum/texturas.js";
import { criarTexturaChao } from "../../../menus/por-do-sol/materiais/chao.js";
import { criarAtmosfera } from "./atmosfera.js";
import {
  criarTexturaCascaSelva, criarTexturaCopaDensa, criarTexturaCorda, criarTexturaFolhaLarga, criarTexturaFolhasSelva,
  criarTexturaFronde, criarTexturaImpostorSelva, criarTexturaMadeira, criarTexturaMusgo, criarTexturaRochaUmida,
} from "./texturas.js";

/** Vento em GPU. `aVento` guarda o peso do balanço e a fase. */
export const VENTO_CABECA = "attribute vec2 aVento;\nvarying float vVento;";
export const VENTO = /* glsl */ `
  vec3 origemInst = vec3(0.0);
  #ifdef USE_INSTANCING
    origemInst = instanceMatrix[3].xyz;
  #endif
  float faseV = aVento.y * 6.2831 + dot(origemInst.xz, vec2(0.071, 0.113));
  float rajada = 0.5 + 0.5 * sin(uTempo * 0.45 + origemInst.x * 0.05 + origemInst.z * 0.03);
  float ampV = aVento.x * uVento * (0.45 + rajada);
  transformed.x += (sin(uTempo * 1.2 + faseV) * 0.7 + sin(uTempo * 2.7 + faseV * 1.9) * 0.3) * ampV * 0.12;
  transformed.z += cos(uTempo * 1.05 + faseV * 1.3) * ampV * 0.08;
  transformed.y += sin(uTempo * 3.6 + faseV * 3.0 + position.x * 2.0) * ampV * 0.025;
  vVento = aVento.x;
`;

/** Amostragem triplanar em coordenadas do mundo. */
export const TRIPLANAR = /* glsl */ `
vec4 triplanar(sampler2D t, vec3 p, vec3 w) {
  return texture2D(t, p.zy) * w.x + texture2D(t, p.xz) * w.y + texture2D(t, p.xy) * w.z;
}
vec3 normalTriplanar(sampler2D t, vec3 p, vec3 n, vec3 w, float forca) {
  vec2 a = (texture2D(t, p.zy).xy * 2.0 - 1.0) * forca;
  vec2 b = (texture2D(t, p.xz).xy * 2.0 - 1.0) * forca;
  vec2 c = (texture2D(t, p.xy).xy * 2.0 - 1.0) * forca;
  vec3 d = vec3(0.0, a.y, a.x) * w.x + vec3(b.x, 0.0, b.y) * w.y + vec3(c.x, c.y, 0.0) * w.z;
  return normalize(n + d);
}
`;

const CABECA_PBR = "uniform sampler2D tCor, tDados, tNormal, tMusgo, tMusgoN;";

function uniformesPbr(pbr, musgo) {
  return {
    tCor: { value: pbr.cor },
    tDados: { value: pbr.dados },
    tNormal: { value: pbr.normal },
    tMusgo: { value: musgo.cor },
    tMusgoN: { value: musgo.normal },
  };
}

/** Materiais compartilhados da Ponte da Selva. */
export function criarMateriaisSelva(opcoesAtmosfera) {
  const disposaveis = [];
  const guardar = (x) => {
    if (x.isTexture || x.isMaterial) disposaveis.push(x);
    else for (const t of Object.values(x)) disposaveis.push(t);
    return x;
  };

  const ruido = guardar(criarTexturaRuido(256));
  const atmosfera = criarAtmosfera(ruido, opcoesAtmosfera);
  const rocha = guardar(criarTexturaRochaUmida(512));
  const madeira = guardar(criarTexturaMadeira(512));
  const corda = guardar(criarTexturaCorda(256));
  const casca = guardar(criarTexturaCascaSelva(512));
  const musgo = guardar(criarTexturaMusgo(256));
  const chao = guardar(criarTexturaChao(1024));
  const folhas = {
    copa: guardar(criarTexturaFolhasSelva()),
    densa: guardar(criarTexturaCopaDensa()),
    samambaia: guardar(criarTexturaFronde(256, { foliolos: 20, largura: 0.4 })),
    palmeira: guardar(criarTexturaFronde(256, { foliolos: 34, largura: 0.46, semente: 641 })),
    larga: guardar(criarTexturaFolhaLarga()),
    impostor: guardar(criarTexturaImpostorSelva()),
  };

  const padrao = (o = {}) => guardar(new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, vertexColors: true, ...o }));

  /* Rocha úmida com musgo nas faces voltadas para cima. */
  const matRocha = atmosfera.aplicar(padrao(), {
    chave: "rocha",
    uniformes: uniformesPbr(rocha, musgo),
    fragmentoCabeca: CABECA_PBR + TRIPLANAR,
    cor: /* glsl */ `
      vec3 nR = normalize(vNormalMundo);
      vec3 wR = pow(abs(nR), vec3(4.0));
      wR /= wR.x + wR.y + wR.z;
      vec3 pR = vMundo * 0.16;
      vec4 macro = texture2D(tRuido, vMundo.xz * 0.013 + vMundo.y * 0.004);
      vec3 corR = triplanar(tCor, pR, wR).rgb;
      vec3 corR2 = triplanar(tCor, vMundo * 0.043 + 0.37, wR).rgb;
      vec4 dadosR = triplanar(tDados, pR, wR);
      corR = mix(corR, corR2, 0.35) * (0.75 + macro.g * 0.5);
      float musgoR = smoothstep(0.35, 0.75, nR.y + (macro.r - 0.5) * 0.7 + (dadosR.b - 0.5) * 0.4);
      musgoR = max(musgoR, smoothstep(0.62, 0.8, texture2D(tRuido, vec2(vMundo.x * 0.05, vMundo.y * 0.012)).b) * 0.7);
      vec3 corM = triplanar(tMusgo, vMundo * 0.45, wR).rgb;
      diffuseColor.rgb *= mix(corR * dadosR.r, corM, musgoR);`,
    rugosidade: "roughnessFactor = mix(dadosR.g, 0.95, musgoR);",
    normal: /* glsl */ `
      vec3 nT = normalTriplanar(tNormal, pR, nR, wR, 1.8);
      nT = normalize(mix(nT, normalTriplanar(tMusgoN, vMundo * 0.45, nR, wR, 0.8), musgoR));
      normal = normalize((viewMatrix * vec4(nT, 0.0)).xyz);`,
  });

  /* Chão da selva: terra e folhas em várias escalas, com trilha de terra batida. */
  const matChao = atmosfera.aplicar(padrao({ vertexColors: false }), {
    chave: "chao",
    uniformes: { ...uniformesPbr(chao, musgo), tRocha: { value: rocha.cor }, tRochaN: { value: rocha.normal } },
    verticeCabeca: "attribute float aTrilha;\nvarying float vTrilha;",
    vertice: "vTrilha = aTrilha;",
    fragmentoCabeca: CABECA_PBR + TRIPLANAR + "uniform sampler2D tRocha, tRochaN;\nvarying float vTrilha;",
    cor: /* glsl */ `
      float distC = length(vMundo - cameraPosition);
      vec2 uvC = vMundo.xz;
      vec2 dxC = dFdx(uvC);
      vec2 dyC = dFdy(uvC);
      vec4 macroC = texture2D(tRuido, uvC * 0.021);
      vec4 medioC = texture2D(tRuido, uvC * 0.11 + 0.3);
      mat2 giro = mat2(0.8, 0.6, -0.6, 0.8);
      float e0 = 0.42;
      float e1 = 0.11;
      float e2 = 1.7;
      vec3 c0 = textureGrad(tCor, uvC * e0, dxC * e0, dyC * e0).rgb;
      vec3 c1 = textureGrad(tCor, giro * uvC * e1, giro * dxC * e1, giro * dyC * e1).rgb;
      vec3 c2 = textureGrad(tCor, giro * uvC * e2 + 0.5, giro * dxC * e2, giro * dyC * e2).rgb;
      vec4 d0 = textureGrad(tDados, uvC * e0, dxC * e0, dyC * e0);
      float pertoC = 1.0 - smoothstep(4.0, 18.0, distC);
      float longeC = smoothstep(10.0, 45.0, distC);
      vec3 corC = mix(c0, c1, 0.3 + longeC * 0.4);
      corC *= mix(1.0, 0.55 + dot(c2, vec3(0.33)) * 2.6, pertoC * 0.6);
      /* Fora da trilha, o chão fica coberto de musgo e mato rasteiro. */
      float trilhaC = smoothstep(0.25, 0.75, vTrilha + (medioC.g - 0.5) * 0.6);
      vec3 musgoC = textureGrad(tMusgo, uvC * 0.35, dxC * 0.35, dyC * 0.35).rgb;
      float verdeC = (1.0 - trilhaC) * smoothstep(0.25, 0.6, macroC.r * 0.7 + medioC.b * 0.4 + d0.a * 0.3);
      corC = mix(corC * vec3(0.82, 0.86, 0.78), musgoC * (0.7 + d0.b * 0.6), verdeC * 0.75);
      corC = mix(corC, corC * vec3(1.08, 0.95, 0.85), trilhaC);
      corC *= 0.8 + macroC.g * 0.4;
      /* Nas encostas íngremes aparece a rocha. */
      vec3 nC = normalize(vNormalMundo);
      float rochaC = 1.0 - smoothstep(0.6, 0.78, nC.y + (medioC.r - 0.5) * 0.2);
      vec3 wC = pow(abs(nC), vec3(4.0));
      wC /= wC.x + wC.y + wC.z;
      corC = mix(corC, triplanar(tRocha, vMundo * 0.16, wC).rgb, rochaC);
      diffuseColor.rgb = corC;`,
    rugosidade: "roughnessFactor = mix(d0.r * 0.85, 0.7, trilhaC * smoothstep(0.55, 0.75, medioC.r));",
    normal: /* glsl */ `
      vec2 n0 = textureGrad(tNormal, uvC * e0, dxC * e0, dyC * e0).xy * 2.0 - 1.0;
      vec2 n2 = textureGrad(tNormal, giro * uvC * e2 + 0.5, giro * dxC * e2, giro * dyC * e2).xy * 2.0 - 1.0;
      vec2 nM = textureGrad(tMusgoN, uvC * 0.35, dxC * 0.35, dyC * 0.35).xy * 2.0 - 1.0;
      vec2 dn = mix(n0 + n2 * pertoC * 0.5, nM, verdeC * 0.6);
      vec3 nF = normalize(nC + vec3(dn.x, 0.0, dn.y) * 1.1);
      nF = normalize(mix(nF, normalTriplanar(tRochaN, vMundo * 0.16, nC, wC, 1.0), rochaC));
      normal = normalize((viewMatrix * vec4(nF, 0.0)).xyz);`,
  });

  /** Material PBR com UV próprio e musgo opcional nas faces de cima. */
  function pbrUv(chave, pbr, { musgo: quanto = 0, cor = 0xffffff, extras = {} } = {}) {
    const m = padrao({ color: cor, map: pbr.cor, normalMap: pbr.normal, roughnessMap: pbr.dados, aoMap: pbr.dados, roughness: 1 });
    return atmosfera.aplicar(m, {
      ...extras,
      chave,
      uniformes: { tMusgo: { value: musgo.cor }, uMusgo: { value: quanto }, ...extras.uniformes },
      fragmentoCabeca: `uniform sampler2D tMusgo; uniform float uMusgo;\n${extras.fragmentoCabeca ?? ""}`,
      cor: /* glsl */ `
        float mU = uMusgo * smoothstep(0.5, 0.9, vNormalMundo.y) * smoothstep(0.45, 0.7, texture2D(tRuido, vMundo.xz * 0.2).r);
        diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(tMusgo, vMundo.xz * 0.6).rgb, mU);
        ${extras.cor ?? ""}`,
    });
  }

  const matMadeira = pbrUv("madeira", madeira, { musgo: 0.35 });
  const matCorda = pbrUv("corda", corda);
  const matCasca = pbrUv("casca", casca, { extras: { verticeCabeca: VENTO_CABECA, vertice: VENTO } });

  /** Folhagem com vento, luz envolvente e translucidez. */
  function folhagem(chave, mapa, { cor = 0xffffff, recorte = 0.45, translucidez = 1 } = {}) {
    const m = padrao({ color: cor, map: mapa, side: THREE.DoubleSide, alphaTest: recorte, roughness: 0.72 });
    return atmosfera.aplicar(m, {
      chave: `folha-${chave}`,
      uniformes: { uTrans: { value: translucidez } },
      verticeCabeca: VENTO_CABECA,
      vertice: VENTO,
      fragmentoCabeca: "uniform float uTrans; varying float vVento;",
      cor: /* glsl */ `
        float varF = texture2D(tRuido, vMundo.xz * 0.017 + vMundo.y * 0.01).g;
        diffuseColor.rgb *= mix(vec3(0.82, 0.95, 0.8), vec3(1.12, 1.05, 0.85), varF);`,
      normal: "normal = normalize(vNormal);",
      luz: /* glsl */ `
        vec3 vF = normalize(vMundo - cameraPosition);
        vec3 nF = normalize(vNormalMundo);
        float contraF = pow(max(dot(vF, uDirSol), 0.0), 3.0);
        float atravessa = max(dot(-nF, uDirSol), 0.0);
        reflectedLight.directDiffuse += uCorSol * diffuseColor.rgb * (contraF * 0.5 + atravessa * 0.25 + 0.08) * uTrans;`,
    });
  }

  const matFolhas = {
    copa: folhagem("copa", folhas.copa, { cor: 0x4f7a2e }),
    densa: folhagem("densa", folhas.densa, { cor: 0x4c762c, recorte: 0.35 }),
    samambaia: folhagem("samambaia", folhas.samambaia, { cor: 0x5a8a30, recorte: 0.4, translucidez: 1.2 }),
    palmeira: folhagem("palmeira", folhas.palmeira, { cor: 0x5d8430, recorte: 0.4 }),
    larga: folhagem("larga", folhas.larga, { cor: 0x3f6e28, recorte: 0.5 }),
    impostor: folhagem("impostor", folhas.impostor, { cor: 0x46702a, recorte: 0.4, translucidez: 0.6 }),
  };
  const profundidades = Object.fromEntries(Object.entries(folhas).map(([k, t]) => [k, guardar(atmosfera.profundidade(`folha-${k}`, { mapa: t, recorte: 0.45, verticeCabeca: VENTO_CABECA, vertice: VENTO }))]));
  profundidades.casca = guardar(atmosfera.profundidade("casca", { verticeCabeca: VENTO_CABECA, vertice: VENTO }));

  return {
    atmosfera,
    ruido,
    texturas: { rocha, madeira, corda, casca, musgo, chao, folhas },
    materiais: { rocha: matRocha, chao: matChao, madeira: matMadeira, corda: matCorda, casca: matCasca, folhas: matFolhas },
    profundidades,
    pbrUv,
    guardar,
    liberar() {
      for (const d of disposaveis) d.dispose();
    },
  };
}
