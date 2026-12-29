import * as THREE from "three";
import { ALCANCE, alturaTerreno } from "../layout/layout-savana.js";
import { PALETA } from "../materiais/paleta.js";

function geometriaTerreno(linhas, colunas) {
  const pos = new Float32Array((linhas + 1) * (colunas + 1) * 3);
  let k = 0;
  for (let i = 0; i <= linhas; i += 1) {
    const r = 1 + (ALCANCE - 1) * (i / linhas) ** 2.6;
    for (let j = 0; j <= colunas; j += 1) {
      const a = (j / colunas - 0.5) * 2.8;
      const x = Math.sin(a) * r;
      const z = -Math.cos(a) * r + 3;
      pos[k++] = x;
      pos[k++] = alturaTerreno(x, z);
      pos[k++] = z;
    }
  }
  const idx = new Uint32Array(linhas * colunas * 6);
  let n = 0;
  const w = colunas + 1;
  for (let i = 0; i < linhas; i += 1) {
    for (let j = 0; j < colunas; j += 1) {
      const a = i * w + j;
      idx[n++] = a;
      idx[n++] = a + 1;
      idx[n++] = a + w;
      idx[n++] = a + 1;
      idx[n++] = a + w + 1;
      idx[n++] = a + w;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeVertexNormals();
  return geo;
}

/** Planície da savana, com solo detalhado perto e capim distante pintado no chão. */
export function criarTerreno({ cena, atmosfera, texturas, qualidade }) {
  const baixa = qualidade.densidade < 0.5;
  const geo = geometriaTerreno(baixa ? 160 : 280, baixa ? 160 : 260);
  const material = atmosfera.aplicar(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 }), {
    chave: "terreno",
    uniformes: {
      tSolo: { value: texturas.solo.dados },
      tSoloN: { value: texturas.solo.normal },
      tRuido: { value: texturas.ruido },
      uCapim: { value: new THREE.Color(PALETA.capim) },
    },
    fragmentoCabeca: /* glsl */ `
      uniform sampler2D tSolo, tSoloN, tRuido;
      uniform vec3 uCapim;
      const mat2 GIRO = mat2(0.8, 0.6, -0.6, 0.8);`,
    cor: /* glsl */ `
      float distT = length(vMundo - cameraPosition);
      vec2 uvA = vMundo.xz / 2.2;
      vec2 uvB = GIRO * vMundo.xz / 7.0 + 0.3;
      vec4 sA = texture2D(tSolo, uvA);
      vec4 sB = texture2D(tSolo, uvB);
      float troca = smoothstep(8.0, 30.0, distT);
      vec4 solo = mix(sA, sB, troca);
      vec4 macro = texture2D(tRuido, vMundo.xz / 60.0);
      vec3 terra = vec3(0.04, 0.035, 0.07);
      vec3 relva = uCapim * (0.4 + smoothstep(15.0, 50.0, distT) * 0.7);
      float cobertura = clamp(0.55 + (macro.r - 0.5) * 1.5 + smoothstep(10.0, 60.0, distT) * 0.4, 0.0, 1.0);
      diffuseColor.rgb = mix(terra, relva, cobertura) * (0.35 + solo.r * 1.2) * (0.8 + macro.g * 0.4);`,
    rugosidade: "roughnessFactor = solo.g;",
    normal: /* glsl */ `
      vec2 nA = texture2D(tSoloN, uvA).xy * 2.0 - 1.0;
      vec2 nB = (texture2D(tSoloN, uvB).xy * 2.0 - 1.0) * GIRO;
      vec2 dn = mix(nA, nB, troca);
      vec3 nBase = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
      normal = normalize((viewMatrix * vec4(normalize(nBase + vec3(dn.x, 0.0, dn.y) * 1.2), 0.0)).xyz);`,
  });
  const malha = new THREE.Mesh(geo, material);
  malha.name = "savana-lunar:terreno";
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
