import * as THREE from "three";
import { ALCANCE, alturaTerreno, margemRio } from "../layout/layout-vale.js";

/** Leque de terreno centrado na câmera, mais denso perto e aberto para telas largas. */
function geometriaTerreno(linhasBase, colunas) {
  // Linhas extras na borda do mirante, que fica rente à câmera.
  const raios = [];
  for (let i = 0; i <= linhasBase; i += 1) {
    const r = 4 + (ALCANCE - 4) * (i / linhasBase) ** 2.2;
    const anterior = raios[raios.length - 1];
    if (anterior !== undefined && r < 14) {
      const passos = Math.ceil((r - anterior) / 0.06);
      for (let k = 1; k < passos; k += 1) raios.push(anterior + ((r - anterior) * k) / passos);
    }
    raios.push(r);
  }
  const linhas = raios.length - 1;
  const pos = new Float32Array((linhas + 1) * (colunas + 1) * 3);
  const margem = new Float32Array((linhas + 1) * (colunas + 1));
  const abertura = 1.25;
  let k = 0;
  for (let i = 0; i <= linhas; i += 1) {
    const r = raios[i];
    for (let j = 0; j <= colunas; j += 1) {
      const a = (j / colunas - 0.5) * 2 * abertura;
      const x = Math.sin(a) * r;
      const z = -Math.cos(a) * r + 6;
      pos[k * 3] = x;
      pos[k * 3 + 1] = alturaTerreno(x, z);
      pos[k * 3 + 2] = z;
      margem[k] = margemRio(x, z);
      k += 1;
    }
  }
  const idx = new Uint32Array(linhas * colunas * 6);
  let n = 0;
  const w = colunas + 1;
  for (let i = 0; i < linhas; i += 1) {
    for (let j = 0; j < colunas; j += 1) {
      const a = i * w + j;
      const b = a + 1;
      const c = a + w;
      const d = c + 1;
      idx[n++] = a;
      idx[n++] = b;
      idx[n++] = c;
      idx[n++] = b;
      idx[n++] = d;
      idx[n++] = c;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aMargem", new THREE.BufferAttribute(margem, 1));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeVertexNormals();
  return geo;
}

export function criarTerreno({ cena, atmosfera, texturas, qualidade }) {
  const geo = geometriaTerreno(qualidade.densidade < 0.5 ? 220 : 360, qualidade.densidade < 0.5 ? 200 : 320);
  const material = atmosfera.aplicar(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 }), {
    chave: "terreno",
    uniformes: {
      tCopa: { value: texturas.copa.dados },
      tCopaN: { value: texturas.copa.normal },
      tRuido: { value: texturas.ruido },
      tChao: { value: texturas.chao.cor },
      tChaoD: { value: texturas.chao.dados },
      tChaoN: { value: texturas.chao.normal },
      tRocha: { value: texturas.rocha.dados },
    },
    verticeCabeca: "attribute float aMargem; varying float vMargem;",
    vertice: "vMargem = aMargem;",
    fragmentoCabeca: /* glsl */ `
      varying float vMargem;
      uniform sampler2D tCopa, tCopaN, tRuido, tChao, tChaoD, tChaoN, tRocha;
      const mat2 GIRO = mat2(0.8, 0.6, -0.6, 0.8);

      // Um nível do chão: duas rotações alternadas por ruído, com derivadas explícitas.
      void nivelChao(vec2 p, vec2 gx, vec2 gy, float n, out vec3 c, out vec4 d, out vec2 q) {
        float e = 0.9 * exp2(n);
        vec2 uvA = p / e + n * 0.37;
        vec2 uvB = GIRO * (p / e) + n * 0.71 + 0.5;
        vec2 ax = gx / e, ay = gy / e;
        vec2 bx = GIRO * ax, by = GIRO * ay;
        float alt = smoothstep(0.42, 0.58, textureGrad(tRuido, p / (e * 3.1) + n * 0.13, gx / (e * 3.1), gy / (e * 3.1)).g);
        vec4 dA = textureGrad(tChaoD, uvA, ax, ay);
        vec4 dB = textureGrad(tChaoD, uvB, bx, by);
        alt = smoothstep(0.3, 0.7, alt + (dB.b - dA.b) * 0.6);
        c = mix(textureGrad(tChao, uvA, ax, ay).rgb, textureGrad(tChao, uvB, bx, by).rgb, alt);
        d = mix(dA, dB, alt);
        q = mix(textureGrad(tChaoN, uvA, ax, ay).xy * 2.0 - 1.0, (textureGrad(tChaoN, uvB, bx, by).xy * 2.0 - 1.0) * GIRO, alt);
      }`,
    cor: /* glsl */ `
      float distT = length(vMundo - cameraPosition);
      vec2 uvC = vMundo.xz / 90.0;
      vec4 copa = texture2D(tCopa, uvC);
      vec4 copa2 = texture2D(tCopa, vMundo.xz / 37.0 + 0.3);
      float mancha = texture2D(tRuido, vMundo.xz / 600.0).r;
      vec3 base = mix(uFolhaPerto * 0.4, uFolhaVale * 0.32, smoothstep(110.0, 300.0, distT));
      float bolha = mix(copa2.r, copa.r, smoothstep(200.0, 900.0, distT));
      vec3 chao = base * (0.3 + bolha * 0.8) * (0.75 + mancha * 0.5);
      // Chão próximo: o ladrilho cresce com a distância e duas rotações se alternam para esconder a repetição.
      float perto = 1.0 - smoothstep(90.0, 220.0, distT);
      vec2 pChao = vec2(vMundo.x, vMundo.z * 0.9 + vMundo.y * 0.45);
      vec2 gxC = dFdx(pChao);
      vec2 gyC = dFdy(pChao);
      vec4 chD = vec4(0.9, 1.0, 0.5, 0.0);
      vec2 dCh = vec2(0.0);
      if (perto > 0.0) {
        // A distância à câmera de referência mantém os níveis parados durante a paralaxe.
        float distRef = length(vMundo - vec3(0.0, 60.0, 0.0));
        float nivel = clamp(log2(max(distRef, 1.0) / 1.5) * 0.85, 0.0, 6.0);
        float n0 = floor(nivel);
        float misturaN = smoothstep(0.25, 0.75, nivel - n0);
        vec3 c0, c1;
        vec4 d0, d1;
        vec2 q0, q1;
        nivelChao(pChao, gxC, gyC, n0, c0, d0, q0);
        nivelChao(pChao, gxC, gyC, n0 + 1.0, c1, d1, q1);
        vec3 albedo = mix(c0, c1, misturaN);
        chD = mix(d0, d1, misturaN);
        dCh = mix(q0, q1, misturaN);
        float eM = 6.0;
        vec4 macroC = textureGrad(tRuido, pChao / eM + 0.2, gxC / eM, gyC / eM);
        float rochaChao = smoothstep(0.7, 0.82, macroC.r + (chD.b - 0.5) * 0.3);
        float eR = 1.6;
        vec4 rc = textureGrad(tRocha, GIRO * pChao / eR, GIRO * gxC / eR, GIRO * gyC / eR);
        vec3 detalheChao = albedo * (0.75 + macroC.a * 0.5);
        detalheChao = mix(detalheChao, vec3(0.16, 0.11, 0.11) * (0.3 + rc.r * 1.1), rochaChao * 0.6);
        detalheChao *= 0.6 + chD.g * 0.5;
        detalheChao = mix(detalheChao, detalheChao * vec3(0.85, 1.05, 0.8), smoothstep(0.45, 0.7, macroC.g));
        chao = mix(chao, detalheChao * mix(0.7, 0.4, smoothstep(60.0, 140.0, distT)), perto);
      }
      vec3 areia = vec3(0.16, 0.07, 0.04);
      diffuseColor.rgb = mix(areia, chao, smoothstep(0.0, 2.5, vMargem));`,
    rugosidade: "roughnessFactor = mix(roughnessFactor, chD.r, perto);",
    normal: /* glsl */ `
      vec3 nC = texture2D(tCopaN, mix(vMundo.xz / 37.0 + 0.3, vMundo.xz / 90.0, step(600.0, distT))).xyz * 2.0 - 1.0;
      vec3 nMundo = normalize(vec3(nC.x, 1.4, nC.y));
      vec3 nLonge = normalize(mix(normal, (viewMatrix * vec4(nMundo, 0.0)).xyz, 0.55 * smoothstep(2.0, 10.0, vMargem)));
      vec3 nBase = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
      vec3 nPerto = normalize(nBase + vec3(dCh.x, 0.0, dCh.y) * 1.3);
      normal = normalize(mix(nLonge, (viewMatrix * vec4(nPerto, 0.0)).xyz, perto));`,
    luz: /* glsl */ `
      reflectedLight.indirectDiffuse *= mix(1.0, 0.55 + chD.g * 0.45, perto);`,
  });
  const malha = new THREE.Mesh(geo, material);
  malha.name = "por-do-sol:terreno";
  malha.receiveShadow = true;
  cena.add(malha);
  return {
    malha,
    liberar() {
      malha.removeFromParent();
      geo.dispose();
      material.dispose();
    },
  };
}
