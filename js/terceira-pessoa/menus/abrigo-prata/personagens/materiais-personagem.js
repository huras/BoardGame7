import * as THREE from "three";
import { criarMaterialPbr } from "../materiais/material-pbr.js";
import { PALETA } from "../materiais/paleta.js";
import { ROSTO } from "./escultura/cabeca.js";
import { O } from "./escultura/variantes.js";

const f = (v) => v.toFixed(4);
const v3 = (a) => `vec3(${a.map(f).join(", ")})`;
const cor = (c) => ({ value: new THREE.Color(c) });

const GLSL_MEMBRO = /* glsl */ `
  float gauss(float v) { return exp(-v * v); }
  // x = posição ao longo do segmento, yz = deslocamento lateral.
  vec3 membro(vec3 p, vec3 a, vec3 b) {
    vec3 d = b - a;
    float t = dot(p - a, d) / dot(d, d);
    vec3 r = p - (a + d * t);
    return vec3(t, r.x, r.z);
  }
`;

const COMUM_PECA = { oclusaoInterior: 0.3 };

/** Traje acetinado com zíper, costuras e vincos no espaço de repouso. */
export function criarMaterialTraje(atmosfera, d, V, { ruido, sonda }) {
  const j = (n) => new THREE.Vector3(...d.juntas[O[n]]);
  const juntas = ["E", "D"].flatMap((S) => [j(`braco${S}`), j(`antebraco${S}`), new THREE.Vector3(...d.punhos[S]), j(`coxa${S}`), j(`canela${S}`), j(`pe${S}`)]);
  return criarMaterialPbr(atmosfera, {
    ...COMUM_PECA,
    chave: "traje",
    fisico: true,
    color: 0xbcc4ce,
    metalness: 0.6,
    roughness: 0.38,
    sheen: 0.6,
    sheenRoughness: 0.4,
    sheenColor: new THREE.Color(0xdfe6ee),
    envMap: sonda,
    envMapIntensity: 1.3,
    uniformes: {
      tRuido: { value: ruido }, uJ: { value: juntas }, uZiper: { value: V.ziper }, uCorZiper: cor(PALETA.ziper),
      uEixo: { value: new THREE.Vector3(V.quadril[0], V.inclina, V.largura) },
    },
    verticeCabeca: "attribute vec4 aRegiao; attribute vec2 aExtra; varying vec4 vRegiao; varying vec2 vExtra;",
    vertice: "vRegiao = aRegiao; vExtra = aExtra;",
    fragmentoCabeca: `${GLSL_MEMBRO}
      uniform sampler2D tRuido; uniform vec3 uJ[12]; uniform float uZiper; uniform vec3 uCorZiper; uniform vec3 uEixo;
      varying vec4 vRegiao; varying vec2 vExtra;`,
    cor: /* glsl */ `
      vec3 p = vRepouso;
      vec3 nr = normalize(vNormalR);
      float cx = uEixo.x + uEixo.y * clamp((p.y - 0.9) / 0.5, 0.0, 1.0);
      float x = p.x - cx;
      int b = x > 0.0 ? 0 : 6;
      float lado = x > 0.0 ? 1.0 : -1.0;
      float wB = vRegiao.x, wP = vRegiao.y, wT = clamp(1.0 - wB - wP, 0.0, 1.0);
      float bota = smoothstep(0.3, 0.7, vRegiao.z), luva = smoothstep(0.3, 0.7, vRegiao.w);
      float grosso = max(bota, luva);
      vec4 nz = texture2D(tRuido, p.xy * vec2(0.9, 1.6) + p.z * 0.7);
      float frente = smoothstep(0.0, 0.04, p.z);

      // Zíper frontal com dentes.
      float zMask = wT * frente * smoothstep(uZiper - 0.004, uZiper, p.y);
      float ziper = linha(x, 0.0045) * zMask;
      float dentes = linha(x, 0.0016) * zMask * (0.6 + 0.4 * sin(p.y * 1400.0));
      float vivo = linha(abs(x) - 0.008, 0.0012) * zMask;

      // Recortes princesa na frente e nas costas.
      float curva = (0.062 + 0.03 * smoothstep(1.08, 0.9, p.y) + 0.012 * smoothstep(1.1, 1.24, p.y) + 0.06 * smoothstep(1.26, 1.36, p.y)) * uEixo.z;
      float costura = linha(abs(x) - curva, 0.0011) * wT * smoothstep(0.86, 0.92, p.y);
      costura = max(costura, linha(x, 0.0011) * wT * (1.0 - frente) * step(p.z, -0.02));
      costura = max(costura, linha(p.y - 1.075, 0.001) * wT * 0.6);

      // Membros.
      vec3 br = membro(p, uJ[b], uJ[b + 1]);
      vec3 an = membro(p, uJ[b + 1], uJ[b + 2]);
      vec3 cx3 = membro(p, uJ[b + 3], uJ[b + 4]);
      vec3 ca = membro(p, uJ[b + 4], uJ[b + 5]);
      vec3 pe = cx3.x < 1.0 ? cx3 : ca;
      float costuraP = linha(pe.z, 0.0011) * step(0.0, pe.y * lado) * wP * (1.0 - bota);
      float costuraB = linha(br.z, 0.001) * step(0.0, br.y * lado) * wB * (1.0 - luva) * step(br.x, 1.0);
      costura = max(costura, max(costuraP, costuraB));

      // Vincos nas articulações.
      float onda = (nz.a - 0.5) * 4.0;
      float cotov = gauss((br.x - 1.0) * 5.0) * wB;
      float joelh = gauss((cx3.x - 1.0) * 7.0) * wP;
      float cint = gauss((p.y - 1.06) * 14.0) * wT;
      float fino = sin(p.y * 190.0 + onda + p.x * 20.0) * (cotov + joelh) + sin(p.y * 160.0 + onda + abs(x) * 25.0) * cint * 0.4;
      float dobras = (sin(p.y * 140.0 + onda + p.x * 40.0) * 0.7 + sin(p.y * 95.0 - onda + p.z * 40.0) * 0.5) * smoothstep(0.03, 0.1, p.y);
      alturaRelevo = fino * 0.0004 + dobras * grosso * 0.0013 - costura * 0.0006 - vivo * 0.0005 + ziper * 0.0006;

      diffuseColor.rgb *= (1.0 - costura * 0.35) * (1.0 - vivo * 0.3) * mix(1.0, 0.92, grosso) * (0.98 + nz.g * 0.04) * (1.0 - vExtra.y * 0.06);
      diffuseColor.rgb = mix(diffuseColor.rgb, uCorZiper, ziper);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.35), dentes * 0.6);
      // Sola escura.
      float sola = 1.0 - smoothstep(0.012, 0.016, p.y);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05), sola);
      oclusao = mix(0.45, 1.0, vExtra.x);
    `,
    superficie: /* glsl */ `
      roughnessFactor = mix(0.42 + (nz.r - 0.5) * 0.06, 0.34, grosso);
      roughnessFactor = mix(roughnessFactor, 0.7, max(ziper, sola));
      metalnessFactor = mix(0.6, 0.0, max(ziper, sola));
    `,
    normal: "normal = relevo(-vViewPosition, normal, alturaRelevo);",
  });
}

export function criarMaterialLuva(atmosfera, { ruido, sonda }) {
  return criarMaterialPbr(atmosfera, {
    ...COMUM_PECA,
    chave: "luva",
    fisico: true,
    color: new THREE.Color(0xbcc4ce).multiplyScalar(0.92),
    metalness: 0.6,
    roughness: 0.32,
    sheen: 0.6,
    sheenRoughness: 0.4,
    sheenColor: new THREE.Color(0xdfe6ee),
    envMap: sonda,
    envMapIntensity: 1.3,
    uniformes: { tRuido: { value: ruido } },
    verticeCabeca: "attribute float aOclusao; varying float vOcl;",
    vertice: "vOcl = aOclusao;",
    fragmentoCabeca: "uniform sampler2D tRuido; varying float vOcl;",
    cor: `float n = texture2D(tRuido, vRepouso.zy * 9.0).g;
      alturaRelevo = sin(vRepouso.y * 320.0 + n * 10.0) * 0.0005 * smoothstep(-0.12, -0.02, vRepouso.y);
      oclusao = vOcl;`,
    normal: "normal = relevo(-vViewPosition, normal, alturaRelevo);",
  });
}

/** Anéis de vedação do traje: metal escovado com frisos escuros. */
export function criarMaterialMetal(atmosfera, { sonda }) {
  return criarMaterialPbr(atmosfera, {
    ...COMUM_PECA,
    chave: "metal",
    color: PALETA.metal,
    vertexColors: true,
    metalness: 0.85,
    roughness: 0.3,
    envMap: sonda,
    envMapIntensity: 1.5,
    superficie: "float esc = 1.0 - smoothstep(0.1, 0.4, vColor.r); metalnessFactor = mix(0.85, 0.1, esc); roughnessFactor = mix(0.3, 0.55, esc);",
  });
}

export function criarMaterialTouca(atmosfera, { ruido, sonda }) {
  return criarMaterialPbr(atmosfera, {
    ...COMUM_PECA,
    chave: "touca",
    fisico: true,
    color: PALETA.prata,
    metalness: 0.45,
    roughness: 0.4,
    sheen: 0.5,
    sheenColor: new THREE.Color(0xdfe6ee),
    side: THREE.DoubleSide,
    envMap: sonda,
    envMapIntensity: 1.3,
    uniformes: { tRuido: { value: ruido } },
    fragmentoCabeca: "uniform sampler2D tRuido;",
    cor: `float bainha = linha(vUvP.y - 0.45, 0.015);
      diffuseColor.rgb *= 1.0 - bainha * 0.35;
      alturaRelevo = (texture2D(tRuido, vUvP * vec2(2.0, 0.6)).r - 0.5) * 0.0012 - bainha * 0.0006;`,
    normal: "normal = relevo(-vViewPosition, normal, alturaRelevo);",
  });
}

/** Pele com espalhamento suave e dois lóbulos especulares; sobrancelhas e lábios pintados. */
export function criarMaterialPele(atmosfera, V, { ruido, sonda }) {
  const R = V.rosto;
  return criarMaterialPbr(atmosfera, {
    ...COMUM_PECA,
    chave: `pele-${R.largura}`,
    fisico: true,
    color: V.pele,
    roughness: 0.5,
    specularIntensity: 0.7,
    clearcoat: 0.12,
    clearcoatRoughness: 0.3,
    envMap: sonda,
    envMapIntensity: 1.2,
    uniformes: { tRuido: { value: ruido }, uLabio: cor(V.labio) },
    verticeCabeca: "attribute float aOclusao; varying float vOcl;",
    vertice: "vOcl = aOclusao;",
    fragmentoCabeca: "uniform sampler2D tRuido; uniform vec3 uLabio; varying float vOcl;",
    cor: /* glsl */ `
      vec3 p = vRepouso;
      vec2 q = vec2(abs(p.x), p.y);
      float frente = smoothstep(0.03, 0.05, p.z);
      vec4 nz = texture2D(tRuido, p.xy * 7.0 + p.z * 3.0);
      diffuseColor.rgb *= 0.96 + nz.g * 0.08;
      // Calor nas bochechas.
      float boch = exp(-dot(q - vec2(0.036, -0.03), q - vec2(0.036, -0.03)) / 0.0003) * frente;
      diffuseColor.rgb *= mix(vec3(1.0), vec3(1.05, 0.97, 0.96), boch);

      // Lábios.
      vec2 m = vec2(q.x / 0.0245, (p.y - ${f(ROSTO.boca - 0.001)}) / (p.y > ${f(ROSTO.boca)} ? ${f(0.0105 * R.labios)} : ${f(0.0125 * R.labios)}));
      m.y /= max(0.35, 1.0 - m.x * m.x * 0.55);
      float labio = (1.0 - smoothstep(0.7, 1.1, length(m))) * smoothstep(0.06, 0.068, p.z);
      diffuseColor.rgb = mix(diffuseColor.rgb, uLabio, labio * 0.85);
      float fenda = linha(p.y - ${f(ROSTO.boca - 0.0005)}, 0.0009) * (1.0 - smoothstep(0.02, 0.025, q.x)) * frente;
      diffuseColor.rgb *= 1.0 - fenda * 0.55;

      // Contorno dos olhos.
      vec2 o = (q - vec2(${f(ROSTO.olho[0])}, 0.0)) / vec2(${f(ROSTO.abertura[0] + 0.001)}, ${f(ROSTO.abertura[1] + 0.0012)});
      float ro = length(o);
      float contorno = (1.0 - smoothstep(0.95, o.y > 0.0 ? 1.3 : 1.1, ro)) * frente;
      diffuseColor.rgb *= 1.0 - (1.0 - smoothstep(1.0, 2.6, ro)) * frente * 0.12;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.01, 0.007, 0.006), contorno * (o.y > -0.2 ? 0.85 : 0.3));

      // Sobrancelhas arqueadas.
      float t = clamp((q.x - 0.013) / 0.04, 0.0, 1.0);
      float arco = 0.016 + ${f(R.sobrancelha)} + sin(t * 2.4) * 0.006 - t * 0.001;
      float esp = mix(0.0026, 0.001, t);
      float fios = texture2D(tRuido, vec2(q.x * 25.0 - q.y * 15.0, q.y * 8.0)).g;
      float sobr = (1.0 - smoothstep(esp * 0.4, esp * 1.3, abs(p.y - arco))) * smoothstep(0.011, 0.018, q.x) * (1.0 - smoothstep(0.048, 0.054, q.x)) * smoothstep(0.02, 0.04, p.z);
      sobr *= 0.75 + fios * 0.3;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012, 0.009, 0.008), clamp(sobr, 0.0, 0.85));

      // Narinas.
      float narina = 1.0 - smoothstep(0.0015, 0.0045, length(vec2(q.x - ${f(0.0065 * R.nariz)}, (p.y + 0.0465) * 1.4)));
      diffuseColor.rgb *= 1.0 - narina * frente * 0.4;

      // Couro cabeludo escurecido sob a borda do cabelo.
      vec3 hc = p - vec3(0.0, -0.062, 0.06);
      hc = vec3(hc.x, hc.y * 0.9553 + hc.z * 0.2955, -hc.y * 0.2955 + hc.z * 0.9553);
      float couro = smoothstep(0.97, 1.03, length(hc / vec3(0.12, 0.122, 0.1))) * smoothstep(-0.01, 0.02, p.y + max(0.0, -p.z - 0.05));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012, 0.009, 0.008), couro);

      alturaRelevo = (nz.g - 0.5) * 0.00006;
      oclusao = mix(0.7, 1.0, vOcl);
    `,
    superficie: "roughnessFactor = mix(0.5, 0.32, labio) + sobr * 0.3;",
    normal: "normal = relevo(-vViewPosition, normal, alturaRelevo);",
    luz: /* glsl */ `
      // Difusa envolvente, mais larga no vermelho, para simular espalhamento sob a pele.
      float nl = dot(N, uDirSol);
      vec3 envolve = clamp((vec3(nl) + vec3(0.45, 0.25, 0.18)) / vec3(1.45, 1.25, 1.18), 0.0, 1.0) - max(nl, 0.0);
      reflectedLight.directDiffuse += material.diffuseContribution * uCorSol * max(envolve, 0.0) * 0.35 * oclusao;
      // Preenchimento suave vindo da abertura do abrigo.
      float pr = clamp(dot(N, normalize(vec3(-0.3, 0.25, 1.0))) * 0.6 + 0.4, 0.0, 1.0);
      reflectedLight.indirectDiffuse += material.diffuseContribution * vec3(0.5, 0.47, 0.45) * pr * oclusao;
    `,
  });
}

export function criarMaterialCabelo(atmosfera, { ruido, sonda }) {
  return criarMaterialPbr(atmosfera, {
    ...COMUM_PECA,
    chave: "cabelo",
    color: PALETA.cabelo,
    roughness: 0.6,
    envMap: sonda,
    envMapIntensity: 0.5,
    fragmentoCabeca: "uniform sampler2D tRuido; varying float vOcl; varying vec3 vT;",
    uniformes: { tRuido: { value: ruido } },
    verticeCabeca: "attribute float aOclusao; varying float vOcl; varying vec3 vT;",
    vertice: "vOcl = aOclusao; vT = mat3(modelMatrix) * (vec3(0.0, -0.045, -0.118) - position);",
    cor: /* glsl */ `
      // Fios convergindo para o coque.
      vec3 r = vRepouso - ${v3(ROSTO.cabelo)};
      float ang = atan(r.y, r.z);
      float atravessa = r.x / (1.0 - clamp(-r.z * 4.0, 0.0, 0.6));
      float fio = texture2D(tRuido, vec2(atravessa * 14.0, ang * 0.15)).g;
      float fio2 = texture2D(tRuido, vec2(atravessa * 40.0, ang * 0.3)).g;
      diffuseColor.rgb *= 0.7 + fio * 0.6 + (fio2 - 0.5) * 0.5;
      alturaRelevo = (fio - 0.5) * 0.0002;
      oclusao = vOcl;
    `,
    normal: "normal = relevo(-vViewPosition, normal, alturaRelevo);",
    luz: /* glsl */ `
      // Brilho anisotrópico de Kajiya-Kay ao longo dos fios.
      vec3 T = normalize(vT);
      T = normalize(T - N * dot(T, N) + N * 0.0);
      vec3 L = normalize(vec3(-0.4, 0.6, 0.7));
      vec3 H = normalize(L + V);
      float th = dot(T, H);
      float esp = pow(sqrt(max(0.0, 1.0 - th * th)), 20.0) * clamp(dot(N, L) + 0.3, 0.0, 1.0);
      reflectedLight.directSpecular += vec3(0.016, 0.014, 0.012) * esp * (0.7 + fio2 * 0.5) * oclusao;
    `,
  });
}
