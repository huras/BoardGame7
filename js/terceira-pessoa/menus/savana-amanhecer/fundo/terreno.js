import * as THREE from "three";
import { POSICAO_CAMERA } from "../layout/enquadramento.js";
import { ALCANCE, alturaTerreno, margemRio } from "../layout/layout-amanhecer.js";
import { PALETA } from "../materiais/paleta.js";

function geometriaTerreno(linhas, colunas) {
  const n = (linhas + 1) * (colunas + 1);
  const pos = new Float32Array(n * 3);
  const margem = new Float32Array(n);
  let k = 0;
  for (let i = 0; i <= linhas; i += 1) {
    const r = 3 + (ALCANCE - 3) * (i / linhas) ** 2.5;
    for (let j = 0; j <= colunas; j += 1) {
      const a = (j / colunas - 0.5) * 2.6;
      const x = Math.sin(a) * r;
      const z = -Math.cos(a) * r + 5;
      pos[k * 3] = x;
      pos[k * 3 + 1] = alturaTerreno(x, z);
      pos[k * 3 + 2] = z;
      margem[k] = margemRio(x, z);
      k += 1;
    }
  }
  const idx = new Uint32Array(linhas * colunas * 6);
  let m = 0;
  const w = colunas + 1;
  for (let i = 0; i < linhas; i += 1) {
    for (let j = 0; j < colunas; j += 1) {
      const a = i * w + j;
      idx[m++] = a;
      idx[m++] = a + 1;
      idx[m++] = a + w;
      idx[m++] = a + 1;
      idx[m++] = a + w + 1;
      idx[m++] = a + w;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aMargem", new THREE.BufferAttribute(margem, 1));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeVertexNormals();
  return geo;
}

/** Encosta e planície cobertas de capim dourado. */
export function criarTerreno({ cena, atmosfera, texturas, qualidade, geometria = null }) {
  const baixa = qualidade.densidade < 0.5;
  const geo = geometria ?? geometriaTerreno(baixa ? 220 : 360, baixa ? 200 : 320);
  const referencia = new THREE.Vector3(...POSICAO_CAMERA);
  const material = atmosfera.aplicar(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 }), {
    chave: "terreno",
    uniformes: {
      tSolo: { value: texturas.solo.dados },
      tSoloN: { value: texturas.solo.normal },
      tRuido: { value: texturas.ruido },
      uCapim: { value: new THREE.Color(PALETA.capim) },
      uVerde: { value: new THREE.Color(PALETA.capimVerde) },
      uRef: { value: referencia },
    },
    verticeCabeca: "attribute float aMargem; varying float vMargem;",
    vertice: "vMargem = aMargem;",
    fragmentoCabeca: /* glsl */ `
      varying float vMargem;
      uniform sampler2D tSolo, tSoloN, tRuido;
      uniform vec3 uCapim, uVerde, uRef;
      const mat2 GIRO = mat2(0.8, 0.6, -0.6, 0.8);`,
    cor: /* glsl */ `
      // O ladrilho do solo cresce com a distância para manter o detalhe.
      vec2 pS = vec2(vMundo.x, vMundo.z + vMundo.y * 0.5);
      vec2 gx = dFdx(pS);
      vec2 gy = dFdy(pS);
      float nivel = clamp(log2(max(length(vMundo - uRef), 1.0) / 3.0) * 0.9, 0.0, 8.0);
      float n0 = floor(nivel);
      float mist = smoothstep(0.2, 0.8, nivel - n0);
      float e0 = 1.5 * exp2(n0);
      float e1 = e0 * 2.0;
      vec2 uv0 = pS / e0 + n0 * 0.31;
      vec2 uv1 = pS / e1 + (n0 + 1.0) * 0.31;
      vec4 solo = mix(textureGrad(tSolo, uv0, gx / e0, gy / e0), textureGrad(tSolo, uv1, gx / e1, gy / e1), mist);
      vec2 dn = mix(textureGrad(tSoloN, uv0, gx / e0, gy / e0).xy, textureGrad(tSoloN, uv1, gx / e1, gy / e1).xy, mist) * 2.0 - 1.0;
      vec4 macro = texture2D(tRuido, GIRO * vMundo.xz / 180.0);
      vec4 medio = texture2D(tRuido, vMundo.xz / 30.0 + 0.4);
      vec3 relva = mix(uVerde, uCapim, smoothstep(0.3, 0.7, macro.r * 0.6 + medio.g * 0.4));
      vec3 terra = vec3(0.12, 0.07, 0.04);
      vec3 chao = mix(terra, relva * 0.5, smoothstep(0.3, 0.6, medio.r + solo.b * 0.3));
      chao *= (0.4 + solo.r * 1.1) * (0.8 + macro.g * 0.4);
      diffuseColor.rgb = mix(terra * 0.8, chao, smoothstep(0.0, 2.0, vMargem));`,
    rugosidade: "roughnessFactor = solo.g;",
    normal: /* glsl */ `
      vec3 nBase = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
      normal = normalize((viewMatrix * vec4(normalize(nBase + vec3(dn.x, 0.0, dn.y) * 1.1), 0.0)).xyz);`,
  });
  const malha = new THREE.Mesh(geo, material);
  malha.name = "savana-amanhecer:terreno";
  malha.receiveShadow = true;
  cena.add(malha);
  return {
    malha,
    referencia,
    liberar() {
      malha.removeFromParent();
      geo.dispose();
      material.dispose();
    },
  };
}
