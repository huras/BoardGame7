import * as THREE from "three";
import { TRIPLANAR, VENTO, VENTO_CABECA, criarMateriaisSelva } from "../../ponte-selva/materiais/materiais-selva.js";
import {
  criarTexturaBambu, criarTexturaBarro, criarTexturaCapimChao, criarTexturaFolhico, criarTexturaFranja,
  criarTexturaMadeiraSeca, criarTexturaPalha, criarTexturaTerra, criarTexturaTrama,
} from "./texturas-vila.js";

export const DIRECAO_SOL_VILA = new THREE.Vector3(0.35, 0.85, 0.4).normalize();
export const COR_NEVOA_VILA = 0xa9bfc4;
export const COR_SOL_VILA = 0xffe6c2;

/**
 * Materiais da Vila da Selva, sobre o conjunto da selva. A cor por vértice das peças carrega o
 * escurecimento pré-calculado e o tom de cada uma.
 */
export function criarMateriaisVila() {
  const base = criarMateriaisSelva({
    nome: "vila-selva",
    dirSol: DIRECAO_SOL_VILA,
    corSol: COR_SOL_VILA,
    corNevoa: COR_NEVOA_VILA,
    nevoa: { inicio: 30, distancia: 0.0026, base: -6, queda: 0.05, densidade: 0.0045, corAltura: 0xb4c6c8, faixaAltura: [0, 30] },
  });
  const { atmosfera, guardar, pbrUv, texturas: t0 } = base;

  const palha = guardar(criarTexturaPalha(512));
  const madeira = guardar(criarTexturaMadeiraSeca(512));
  const trama = guardar(criarTexturaTrama(256));
  const barro = guardar(criarTexturaBarro(256));
  const bambu = guardar(criarTexturaBambu(256));
  const terra = guardar(criarTexturaTerra(512));
  const capim = guardar(criarTexturaCapimChao(512));
  const folhico = guardar(criarTexturaFolhico(512));
  const franja = guardar(criarTexturaFranja(256));

  const matChao = atmosfera.aplicar(guardar(new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0 })), {
    chave: "chao-vila",
    uniformes: {
      tTerra: { value: terra.cor }, tTerraD: { value: terra.dados }, tTerraN: { value: terra.normal },
      tCapim: { value: capim.cor }, tCapimD: { value: capim.dados }, tCapimN: { value: capim.normal },
      tFolhico: { value: folhico.cor }, tFolhicoD: { value: folhico.dados }, tFolhicoN: { value: folhico.normal },
      tRocha: { value: t0.rocha.cor }, tRochaN: { value: t0.rocha.normal },
    },
    verticeCabeca: "attribute vec4 aSolo;\nvarying vec4 vSolo;",
    vertice: "vSolo = aSolo;",
    fragmentoCabeca: /* glsl */ `
      uniform sampler2D tTerra, tTerraD, tTerraN, tCapim, tCapimD, tCapimN, tFolhico, tFolhicoD, tFolhicoN, tRocha, tRochaN;
      varying vec4 vSolo;
      ${TRIPLANAR}`,
    cor: /* glsl */ `
      float distV = length(vMundo - cameraPosition);
      vec2 uvV = vMundo.xz;
      vec2 dxV = dFdx(uvV);
      vec2 dyV = dFdy(uvV);
      mat2 giroV = mat2(0.8, 0.6, -0.6, 0.8);
      vec4 macroV = texture2D(tRuido, uvV * 0.017);
      vec4 medioV = texture2D(tRuido, uvV * 0.13 + 0.41);
      vec4 finoV = texture2D(tRuido, uvV * 0.9 + 0.17);
      float pertoV = 1.0 - smoothstep(3.0, 16.0, distV);
      float longeV = smoothstep(12.0, 50.0, distV);
      float e0 = 0.38;
      float e1 = 0.085;
      float e2 = 1.9;
      #define AMOSTRA(t, e) textureGrad(t, uvV * e, dxV * e, dyV * e)
      #define GIRADA(t, e) textureGrad(t, giroV * uvV * e + 0.3, giroV * dxV * e, giroV * dyV * e)
      vec3 terraV = mix(AMOSTRA(tTerra, e0).rgb, GIRADA(tTerra, e1).rgb, 0.25 + longeV * 0.4);
      vec3 capimV = mix(AMOSTRA(tCapim, e0).rgb, GIRADA(tCapim, e1).rgb, 0.25 + longeV * 0.4);
      vec3 folhaV = mix(AMOSTRA(tFolhico, e0).rgb, GIRADA(tFolhico, e1).rgb, 0.25 + longeV * 0.4);
      vec4 dT = AMOSTRA(tTerraD, e0);
      vec4 dC = AMOSTRA(tCapimD, e0);
      vec4 dF = AMOSTRA(tFolhicoD, e0);
      /* Mistura guiada pela altura: o capim invade a terra pelas frestas. */
      float ruidoV = (medioV.r - 0.5) * 0.45 + (finoV.g - 0.5) * 0.3;
      vec3 pesosV = vSolo.xyz + vec3(dT.b, dC.b, dF.b) * 0.3;
      pesosV.x += ruidoV;
      pesosV.y += (macroV.b - 0.5) * 0.5;
      pesosV.z += (medioV.b - 0.5) * 0.4;
      float altoV = max(pesosV.x, max(pesosV.y, pesosV.z));
      pesosV = max(pesosV - (altoV - 0.18), 0.0);
      pesosV /= pesosV.x + pesosV.y + pesosV.z;
      vec4 detV = GIRADA(tTerraD, e2);
      terraV *= mix(1.0, 0.75 + detV.b * 0.6, pertoV);
      capimV *= mix(1.0, 0.8 + GIRADA(tCapimD, e2 * 0.8).b * 0.5, pertoV);
      folhaV *= mix(1.0, 0.8 + detV.b * 0.4, pertoV);
      vec3 corV = terraV * dT.r * pesosV.x + capimV * dC.r * pesosV.y + folhaV * dF.r * pesosV.z;
      corV = mix(corV, terraV * 0.8, pesosV.y * smoothstep(0.45, 0.8, medioV.g) * 0.35);
      corV *= 0.86 + macroV.g * 0.3;
      float umidoV = smoothstep(0.2, 0.9, vSolo.w + (medioV.g - 0.5) * 0.4) * step(0.001, vSolo.w);
      corV = mix(corV, corV * vec3(0.5, 0.47, 0.44) + vec3(0.01, 0.015, 0.005), umidoV);
      vec3 nV = normalize(vNormalMundo);
      float rochaV = 1.0 - smoothstep(0.6, 0.8, nV.y + (medioV.r - 0.5) * 0.25);
      vec3 wV = pow(abs(nV), vec3(4.0));
      wV /= wV.x + wV.y + wV.z;
      corV = mix(corV, triplanar(tRocha, vMundo * 0.16, wV).rgb, rochaV);
      diffuseColor.rgb = corV;`,
    rugosidade: "roughnessFactor = mix(dT.g * pesosV.x + dC.g * pesosV.y + dF.g * pesosV.z, 0.42, umidoV);",
    normal: /* glsl */ `
      vec2 nT = AMOSTRA(tTerraN, e0).xy * 2.0 - 1.0;
      vec2 nC = AMOSTRA(tCapimN, e0).xy * 2.0 - 1.0;
      vec2 nFo = AMOSTRA(tFolhicoN, e0).xy * 2.0 - 1.0;
      vec2 nD = GIRADA(tTerraN, e2).xy * 2.0 - 1.0;
      vec2 dnV = nT * pesosV.x + nC * pesosV.y + nFo * pesosV.z + nD * pertoV * 0.6;
      vec3 nG = normalize(nV + vec3(dnV.x, 0.0, dnV.y) * 1.2);
      nG = normalize(mix(nG, nV, umidoV * 0.8));
      nG = normalize(mix(nG, normalTriplanar(tRochaN, vMundo * 0.16, nV, wV, 1.0), rochaV));
      normal = normalize((viewMatrix * vec4(nG, 0.0)).xyz);`,
  });

  /* Penhascos mais secos e claros que a rocha do chão. */
  const matPenhasco = atmosfera.aplicar(guardar(new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, vertexColors: true })), {
    chave: "penhasco",
    uniformes: { tCor: { value: t0.rocha.cor }, tDados: { value: t0.rocha.dados }, tNormal: { value: t0.rocha.normal }, tMusgo: { value: t0.musgo.cor } },
    fragmentoCabeca: `uniform sampler2D tCor, tDados, tNormal, tMusgo;\n${TRIPLANAR}`,
    cor: /* glsl */ `
      vec3 nP = normalize(vNormalMundo);
      vec3 wP = pow(abs(nP), vec3(4.0));
      wP /= wP.x + wP.y + wP.z;
      vec3 pP = vMundo * 0.08;
      vec4 macroP = texture2D(tRuido, vMundo.xz * 0.01 + vMundo.y * 0.006);
      vec3 corP = triplanar(tCor, pP, wP).rgb * 0.6 + triplanar(tCor, vMundo * 0.022, wP).rgb * 0.4;
      vec4 dP = triplanar(tDados, pP, wP);
      float escorreP = texture2D(tRuido, vec2((vMundo.x + vMundo.z) * 0.08, vMundo.y * 0.008)).r;
      float camadaP = 0.5 + 0.5 * sin(vMundo.y * 1.3 + macroP.r * 8.0);
      corP = mix(corP, vec3(dot(corP, vec3(0.33))) * vec3(1.0, 1.0, 0.98), 0.55) * 1.9;
      corP *= 0.7 + macroP.g * 0.5 - smoothstep(0.55, 0.8, escorreP) * 0.3 + camadaP * 0.15;
      float verdeP = smoothstep(0.55, 0.85, nP.y + (macroP.r - 0.5) * 0.6);
      verdeP = max(verdeP, smoothstep(0.68, 0.8, texture2D(tRuido, vec2(vMundo.x + vMundo.z, vMundo.y) * 0.03).b) * 0.6);
      diffuseColor.rgb *= mix(corP * dP.r, triplanar(tMusgo, vMundo * 0.2, wP).rgb * 0.9, verdeP);`,
    normal: /* glsl */ `
      vec3 nQ = normalTriplanar(tNormal, pP, nP, wP, 1.4);
      normal = normalize((viewMatrix * vec4(nQ, 0.0)).xyz);`,
  });

  /* Pedras da vila, cinzentas, com musgo só no alto das grandes. */
  const pedra = (chave, escala, musgo, brilho) => atmosfera.aplicar(guardar(new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, vertexColors: true })), {
    chave,
    uniformes: { tCor: { value: t0.rocha.cor }, tDados: { value: t0.rocha.dados }, tNormal: { value: t0.rocha.normal }, tMusgo: { value: t0.musgo.cor } },
    fragmentoCabeca: `uniform sampler2D tCor, tDados, tNormal, tMusgo;\n${TRIPLANAR}`,
    cor: /* glsl */ `
      vec3 nS = normalize(vNormalMundo);
      vec3 wS = pow(abs(nS), vec3(4.0));
      wS /= wS.x + wS.y + wS.z;
      vec3 pS = vMundo * ${escala.toFixed(3)};
      vec4 mS = texture2D(tRuido, vMundo.xz * 0.35 + vMundo.y * 0.1);
      vec3 cS = triplanar(tCor, pS, wS).rgb;
      vec4 dS = triplanar(tDados, pS, wS);
      cS = mix(vec3(dot(cS, vec3(0.33))) * vec3(1.08, 1.0, 0.9), cS, 0.7) * ${brilho.toFixed(2)} * (0.8 + mS.g * 0.4);
      float muS = ${musgo.toFixed(2)} * smoothstep(0.55, 0.9, nS.y + (mS.r - 0.5) * 0.6);
      diffuseColor.rgb *= mix(cS * (0.4 + dS.r * 0.6), triplanar(tMusgo, vMundo * 0.6, wS).rgb, muS);`,
    rugosidade: "roughnessFactor = mix(max(dS.g, 0.6), 0.95, muS);",
    normal: /* glsl */ `
      vec3 nB = normalTriplanar(tNormal, pS, nS, wS, 1.2);
      normal = normalize((viewMatrix * vec4(nB, 0.0)).xyz);`,
  });
  const matPedra = pedra("pedra", 0.35, 0.6, 1.9);
  const matSeixo = pedra("seixo", 0.8, 0, 1.35);

  /* Manchas largas que variam a cor de cada cabana e quebram a repetição. */
  const variacao = /* glsl */ `
    float varM = texture2D(tRuido, vMundo.xz * 0.09 + vMundo.y * 0.07).r;
    diffuseColor.rgb *= 0.9 + varM * 0.2;`;

  const matPalha = pbrUv("palha", palha, {
    musgo: 0.12,
    extras: {
      cor: `${variacao}
        float velhaP = smoothstep(0.5, 0.75, texture2D(tRuido, vMundo.xz * 0.23).g);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.84, 0.86, 0.84), velhaP * 0.4);`,
    },
  });
  matPalha.normalScale.set(1, 1);

  const matFranja = atmosfera.aplicar(guardar(new THREE.MeshStandardMaterial({
    map: franja, color: 0xa3967f, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.95, vertexColors: true,
  })), {
    chave: "franja",
    verticeCabeca: VENTO_CABECA,
    vertice: VENTO,
    cor: `${variacao}
      diffuseColor.a *= smoothstep(0.5, 1.4, length(vMundo - cameraPosition));`,
    normal: "normal = normalize(vNormal);",
  });
  const profFranja = guardar(atmosfera.profundidade("franja", { mapa: franja, recorte: 0.4, verticeCabeca: VENTO_CABECA, vertice: VENTO }));

  const matMadeira = pbrUv("madeira-seca", madeira, { musgo: 0.1, cor: 0xfff4e6, extras: { cor: variacao } });
  matMadeira.normalScale.set(0.9, 0.9);
  matMadeira.aoMapIntensity = 0.6;
  const matTrama = pbrUv("trama", trama, { extras: { cor: variacao } });
  const matBarro = pbrUv("barro", barro, { extras: { cor: variacao } });
  const matBambu = pbrUv("bambu", bambu, { extras: { cor: variacao } });

  const matTecido = pbrUv("tecido", trama, { cor: 0xc8b8a0 });

  const matErvas = atmosfera.aplicar(guardar(new THREE.MeshStandardMaterial({
    map: t0.folhas.copa, color: 0x8a8a4a, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.9, vertexColors: true,
  })), { chave: "ervas" });

  /* Chama do lampião. */
  const matChama = guardar(new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.6, 1.0), toneMapped: true }));

  return {
    ...base,
    texturas: { ...t0, palha, madeiraSeca: madeira, trama, barro, bambu, terra, capim, folhico, franja },
    materiais: {
      ...base.materiais,
      chao: matChao,
      penhasco: matPenhasco,
      pedra: matPedra,
      seixo: matSeixo,
      palha: matPalha,
      franja: matFranja,
      madeiraSeca: matMadeira,
      trama: matTrama,
      tecido: matTecido,
      barro: matBarro,
      bambu: matBambu,
      ervas: matErvas,
      chama: matChama,
    },
    profundidades: { ...base.profundidades, franja: profFranja },
  };
}
