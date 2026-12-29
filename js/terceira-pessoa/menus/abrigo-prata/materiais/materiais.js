import * as THREE from "three";
import { criarTexturaRuido } from "../../comum/texturas.js";
import { ELENCO } from "../layout/layout-abrigo.js";
import { criarMaterialPbr, criarProfundidade } from "./material-pbr.js";
import { PALETA } from "./paleta.js";
import { criarTexturaJunco, criarTexturaMadeira, criarTexturaPalha, criarTexturaTerra } from "./texturas.js";

const cor = (c, k = 1) => ({ value: new THREE.Color(c).multiplyScalar(k) });

// aVento = peso do balanço e fase.
const CABECA_FIAPO = "attribute vec2 aVento;";
const VENTO_FIAPO = /* glsl */ `
  float g = rajada(transformed.xz);
  float fase = aVento.y * 6.2831;
  float k = aVento.x * aVento.x;
  transformed.x += (g * 0.07 + sin(uTempo * 2.3 + fase) * 0.018) * k;
  transformed.z += sin(uTempo * 1.7 + fase * 1.7) * 0.025 * k;
`;

// aFolha = altura relativa, fase e posição ao longo da folha.
const CABECA_LAVOURA = "attribute vec3 aFolha;";
const VENTO_LAVOURA = /* glsl */ `
  mat4 inst = modelMatrix * instanceMatrix;
  vec3 base = inst[3].xyz;
  float g = rajada(base.xz);
  float fase = aFolha.y * 6.2831 + base.x * 1.7 + base.z;
  float k = aFolha.x * aFolha.x;
  vec3 desl = vec3(0.04 + 0.16 * g, -0.02 * g, sin(uTempo * 1.3 + fase) * 0.03) * k;
  desl += vec3(sin(uTempo * 3.1 + fase), sin(uTempo * 4.3 + fase * 2.0), cos(uTempo * 2.7 + fase)) * 0.018 * aFolha.z * (0.4 + g);
  mat3 mi = mat3(inst);
  vec3 esc2 = vec3(dot(mi[0], mi[0]), dot(mi[1], mi[1]), dot(mi[2], mi[2]));
  transformed += (transpose(mi) * desl) / esc2;
`;

export function criarMateriais(atmosfera, qualidade) {
  const lista = [];
  const g = (x) => (lista.push(x), x);
  const sup = (t) => (g(t.dados), g(t.normal), t);
  const lado = qualidade.textura;
  const texturas = {
    ruido: g(criarTexturaRuido(256)),
    madeira: sup(criarTexturaMadeira(lado)),
    palha: sup(criarTexturaPalha(lado)),
    junco: sup(criarTexturaJunco(lado)),
    terra: sup(criarTexturaTerra(lado)),
  };
  const tRuido = { value: texturas.ruido };

  /** Superfície com dados (r = tom, g = rugosidade) e normal. */
  const superficie = (chave, tex, base, { escala = [1, 1], forca = 1, extra = "", ...resto } = {}) =>
    g(criarMaterialPbr(atmosfera, {
      chave,
      color: base,
      vertexColors: true,
      normalMap: tex.normal,
      normalScale: new THREE.Vector2(forca, forca),
      roughness: 0.9,
      uniformes: { tDados: { value: tex.dados }, tRuido },
      fragmentoCabeca: "uniform sampler2D tDados, tRuido;",
      vertice: `vUvP = uv * vec2(${escala[0].toFixed(3)}, ${escala[1].toFixed(3)});
        #ifdef USE_NORMALMAP
          vNormalMapUv = vUvP;
        #endif`,
      cor: `vec4 dados = texture2D(tDados, vUvP);
        float macro = texture2D(tRuido, vMundo.xy * 0.37 + vMundo.z * 0.21).r;
        float veio = texture2D(tRuido, vec2((vMundo.x + vMundo.z) * 1.3, vMundo.y * 0.15)).g;
        diffuseColor.rgb *= dados.r * (1.0 + (macro - 0.5) * 0.9 + (veio - 0.5) * 0.6) * 1.35;
        oclusao = mix(0.55, 1.0, dados.b);
        ${extra}`,
      superficie: "roughnessFactor = dados.g;",
      ...resto,
    }));

  const madeira = superficie("madeira", texturas.madeira, PALETA.madeira, { escala: [0.6, 0.6], forca: 0.7 });
  const palha = superficie("palha", texturas.palha, PALETA.palha, { escala: [1.2, 0.7], side: THREE.DoubleSide });
  const junco = superficie("junco", texturas.junco, PALETA.junco, { escala: [1.1, 0.6], forca: 0.8, side: THREE.DoubleSide });
  const corda = superficie("corda", texturas.palha, PALETA.corda, { escala: [0.5, 3], forca: 0.6 });
  const monte = superficie("monte", texturas.terra, PALETA.monte, { escala: [2, 1.5], forca: 0.3, extra: "diffuseColor.rgb = diffuseColor.rgb / max(dados.r, 0.1) * (0.6 + dados.r * 0.4);" });

  const fiapo = g(criarMaterialPbr(atmosfera, {
    chave: "fiapo",
    color: PALETA.palha,
    vertexColors: true,
    roughness: 0.8,
    side: THREE.DoubleSide,
    verticeCabeca: CABECA_FIAPO,
    vertice: VENTO_FIAPO,
    luz: "reflectedLight.directDiffuse += material.diffuseContribution * luzDireta * 0.08;",
  }));

  const solo = g(criarMaterialPbr(atmosfera, {
    chave: "solo",
    oclusaoInterior: 0.45,
    // Rebote quente das paredes sobre o chão sombreado.
    luz: "reflectedLight.indirectDiffuse += material.diffuseContribution * vec3(0.17, 0.12, 0.075) * oclusao * (1.0 - dentro * 0.9);",
    roughness: 0.95,
    uniformes: {
      tRuido, tTerra: { value: texturas.terra.dados }, tTerraN: { value: texturas.terra.normal }, uSolo: cor(PALETA.solo), uEscuro: cor(PALETA.soloEscuro),
      uPes: { value: ELENCO.map((c) => new THREE.Vector2(c.x, c.z)) },
    },
    fragmentoCabeca: "uniform sampler2D tRuido, tTerra, tTerraN; uniform vec3 uSolo, uEscuro; uniform vec2 uPes[2];",
    cor: /* glsl */ `
      vec2 p = vMundo.xz;
      vec4 macro = texture2D(tRuido, p * 0.11);
      vec4 media = texture2D(tRuido, p * 0.45);
      vec2 uv1 = p * 1.2;
      vec4 t1 = texture2D(tTerra, uv1);
      vec4 t2 = texture2D(tTerra, mat2(0.8, 0.6, -0.6, 0.8) * p * 0.27 + 0.3);
      float tom = mix(t1.r, t2.r, 0.45);
      vec2 q = noAbrigo(vMundo);
      float cob = smoothstep(-1.0, 0.4, q.x) * smoothstep(-1.4, 0.8, q.y);
      vec3 alb = mix(uSolo, uEscuro, clamp(cob * 0.7 + (macro.r - 0.5) * 1.0, 0.0, 1.0));
      // Serrapilheira sob a lavoura.
      alb = mix(alb, vec3(0.12, 0.11, 0.05), smoothstep(-1.8, -3.5, p.x) * smoothstep(-3.0, -5.0, p.y) * 0.8);
      diffuseColor.rgb = alb * max(0.3, 1.0 + (tom - 0.55) * 1.0) * (0.8 + macro.g * 0.4 + (media.r - 0.5) * 0.4);
      oclusao = mix(0.8, 1.0, smoothstep(0.2, 0.7, t1.b));
      for (int i = 0; i < 2; i++) oclusao *= mix(0.45, 1.0, smoothstep(0.08, 0.42, length((p - uPes[i]) * vec2(1.0, 1.2))));
    `,
    normal: `vec2 n1 = texture2D(tTerraN, uv1).xy * 2.0 - 1.0;
      vec2 n2 = texture2D(tTerraN, mat2(0.8, 0.6, -0.6, 0.8) * p * 0.27 + 0.3).xy * 2.0 - 1.0;
      vec2 nn = n1 * 0.45 + (n2 * mat2(0.8, 0.6, -0.6, 0.8)) * 0.35;
      normal = normalize(normal + (viewMatrix * vec4(nn.x, 0.0, nn.y, 0.0)).xyz);`,
  }));

  const pedra = g(criarMaterialPbr(atmosfera, { chave: "pedra", color: PALETA.solo, roughness: 0.9 }));

  const lavoura = g(criarMaterialPbr(atmosfera, {
    chave: "lavoura",
    vertexColors: true,
    roughness: 0.7,
    side: THREE.DoubleSide,
    verticeCabeca: `${CABECA_LAVOURA} varying vec3 vFolha;`,
    vertice: `vFolha = aFolha; ${VENTO_LAVOURA}`,
    fragmentoCabeca: "varying vec3 vFolha;",
    cor: /* glsl */ `
      float nervura = 1.0 - smoothstep(0.0, 0.12, abs(vUvP.x - 0.5));
      diffuseColor.rgb *= 1.0 + nervura * 0.35 * step(0.001, vFolha.z);
      oclusao = mix(0.35, 1.0, smoothstep(0.0, 0.8, vFolha.x));
      #ifndef USE_SHADOWMAP
        // Sem mapa de sombra, a autossombra da touceira é aproximada.
        diffuseColor.rgb *= mix(0.4, 0.85, smoothstep(0.1, 1.0, vFolha.x));
      #endif
    `,
    // Normais suavizadas para cima, sem virar no verso.
    normal: "normal = normalize(mix(normalize(vNormal), (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, 0.3));",
    luz: /* glsl */ `
      float contra = pow(clamp(dot(-V, uDirSol) * 0.5 + 0.5, 0.0, 1.0), 2.0);
      reflectedLight.directDiffuse += material.diffuseContribution * vec3(1.05, 1.2, 0.55) * luzDireta * (0.02 + contra * 0.1) * oclusao;
    `,
  }));

  const fundoVerde = g(criarMaterialPbr(atmosfera, {
    chave: "fundo-verde",
    color: PALETA.folha,
    roughness: 1,
    uniformes: { tRuido },
    fragmentoCabeca: "uniform sampler2D tRuido;",
    cor: `float e = texture2D(tRuido, vec2(vMundo.x * 0.5, vMundo.y * 0.08)).g;
      diffuseColor.rgb *= 0.15 + e * 0.35;`,
  }));

  return {
    texturas, madeira, palha, junco, corda, monte, fiapo, solo, pedra, lavoura, fundoVerde,
    profFiapo: g(criarProfundidade(atmosfera, { chave: "fiapo", verticeCabeca: CABECA_FIAPO, vertice: VENTO_FIAPO })),
    profLavoura: g(criarProfundidade(atmosfera, { chave: "lavoura", verticeCabeca: CABECA_LAVOURA, vertice: VENTO_LAVOURA })),
    liberar() {
      for (const x of lista) x.dispose();
    },
  };
}
