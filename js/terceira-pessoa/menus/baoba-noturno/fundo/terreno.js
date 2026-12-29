import * as THREE from "three";
import { POSICAO_CAMERA } from "../layout/enquadramento.js";
import { ALCANCE, alturaTerreno } from "../layout/layout-baoba.js";
import { PALETA } from "../materiais/paleta.js";

function geometriaTerreno(linhas, colunas) {
  const n = (linhas + 1) * (colunas + 1);
  const pos = new Float32Array(n * 3);
  let k = 0;
  for (let i = 0; i <= linhas; i += 1) {
    const t = i / linhas;
    // Mantém a densidade perto da câmera e estende o restante até a serra.
    const r = t < 0.8 ? 2 + 998 * (t / 0.8) ** 2.4 : 1000 + (ALCANCE - 1000) * ((t - 0.8) / 0.2) ** 1.2;
    for (let j = 0; j <= colunas; j += 1) {
      const a = (j / colunas - 0.5) * 2.8;
      const x = Math.sin(a) * r;
      const z = -Math.cos(a) * r + 4;
      pos[k * 3] = x;
      pos[k * 3 + 1] = alturaTerreno(x, z);
      pos[k * 3 + 2] = z;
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
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeVertexNormals();
  return geo;
}

/** Planície da savana sob o luar. */
export function criarTerreno({ cena, atmosfera, texturas, qualidade }) {
  const baixa = qualidade.densidade < 0.5;
  const geo = geometriaTerreno(baixa ? 200 : 340, baixa ? 200 : 320);
  const material = atmosfera.aplicar(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 }), {
    chave: "terreno",
    uniformes: {
      tSolo: { value: texturas.solo.dados },
      tSoloN: { value: texturas.solo.normal },
      tRuido: { value: texturas.ruido },
      uCapim: { value: new THREE.Color(PALETA.capim) },
      uRef: { value: new THREE.Vector3(...POSICAO_CAMERA) },
    },
    fragmentoCabeca: /* glsl */ `
      uniform sampler2D tSolo, tSoloN, tRuido;
      uniform vec3 uCapim, uRef;`,
    cor: /* glsl */ `
      vec2 pS = vMundo.xz;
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
      vec4 macro = texture2D(tRuido, pS / 80.0);
      float distT = length(vMundo - cameraPosition);
      vec3 relva = uCapim * (0.22 + smoothstep(20.0, 80.0, distT) * 0.55);
      float serra = smoothstep(15.0, 50.0, vMundo.y);
      vec3 chao = relva * (0.4 + solo.r * 1.1) * (0.8 + macro.g * 0.4);
      diffuseColor.rgb = mix(chao, uCapim * 0.12, serra);
      dn *= 1.0 - serra;`,
    rugosidade: "roughnessFactor = solo.g;",
    normal: /* glsl */ `
      vec3 nBase = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
      normal = normalize((viewMatrix * vec4(normalize(nBase + vec3(dn.x, 0.0, dn.y) * 1.1), 0.0)).xyz);`,
    luz: /* glsl */ `
      reflectedLight.directDiffuse += luzFogo(vMundo, normalize((vec4(normal, 0.0) * viewMatrix).xyz)) * diffuseColor.rgb;`,
  });
  const malha = new THREE.Mesh(geo, material);
  malha.name = "baoba-noturno:terreno";
  malha.receiveShadow = true;
  cena.add(malha);
  return {
    liberar() {
      malha.removeFromParent();
      geo.dispose();
      material.dispose();
    },
  };
}
