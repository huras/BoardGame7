import * as THREE from "three";
import { limitar } from "../../../menus/comum/ruido.js";
import { BACIA, RIACHO, alturaTerreno, distanciaBacia, nivelAgua } from "../layout/layout-vila.js";

/** Ponto mais próximo do riacho: distância, direção do fluxo e percurso. */
function projetar(x, z, saida) {
  const P = RIACHO.pontos;
  let melhor = Infinity;
  let acum = 0;
  for (let i = 0; i < P.length - 1; i += 1) {
    const a = P[i];
    const b = P[i + 1];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const l2 = dx * dx + dz * dz;
    const l = Math.sqrt(l2);
    const t = limitar(((x - a[0]) * dx + (z - a[1]) * dz) / l2, 0, 1);
    const d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
    if (d < melhor) {
      melhor = d;
      saida.d = d;
      saida.fx = dx / l;
      saida.fz = dz / l;
      saida.s = acum + t * l;
      saida.lado = ((x - a[0]) * -dz + (z - a[1]) * dx) / l;
    }
    acum += l;
  }
  return saida;
}

const naFaixa = (x, z) => RIACHO.pontos.some((p, i) => {
  if (i === 0) return false;
  const a = RIACHO.pontos[i - 1];
  const f = RIACHO.largura + 2;
  return x > Math.min(a[0], p[0]) - f && x < Math.max(a[0], p[0]) + f && z > Math.min(a[1], p[1]) - f && z < Math.max(a[1], p[1]) + f;
});

/** Superfície do riacho numa grade recortada, com profundidade e fluxo por vértice. */
function geometriaRiacho() {
  const xs = [...RIACHO.pontos.map((p) => p[0]), BACIA.x - BACIA.rx, BACIA.x + BACIA.rx];
  const zs = [...RIACHO.pontos.map((p) => p[1]), BACIA.z - BACIA.rz];
  const passo = 0.8;
  const x0 = Math.min(...xs) - 4;
  const z0 = Math.min(...zs) - 4;
  const nx = Math.ceil((Math.max(...xs) + 4 - x0) / passo) + 1;
  const nz = Math.ceil((Math.max(...zs) + 4 - z0) / passo) + 1;
  const mapa = new Int32Array(nx * nz).fill(-1);
  const pos = [];
  const fluxo = [];
  const agua = [];
  const r = {};
  for (let j = 0; j < nz; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      const x = x0 + i * passo;
      const z = z0 + j * passo;
      const db = distanciaBacia(x, z);
      if (db > 4 && !naFaixa(x, z)) continue;
      projetar(x, z, r);
      if (r.d > RIACHO.largura + 1.6 && db > 4) continue;
      const nivel = db < 5 ? nivelAgua(BACIA.z) : nivelAgua(z);
      mapa[j * nx + i] = pos.length / 3;
      pos.push(x, nivel, z);
      fluxo.push(r.fx, r.fz);
      agua.push(Math.max(0, nivel - alturaTerreno(x, z)), 1 - limitar((db + 4) / 6, 0, 1), r.s, r.lado);
    }
  }
  const idx = [];
  for (let j = 0; j < nz - 1; j += 1) {
    for (let i = 0; i < nx - 1; i += 1) {
      const a = mapa[j * nx + i];
      const b = mapa[j * nx + i + 1];
      const c = mapa[(j + 1) * nx + i];
      const d = mapa[(j + 1) * nx + i + 1];
      if (a < 0 || b < 0 || c < 0 || d < 0) continue;
      if (agua[a * 4] + agua[b * 4] + agua[c * 4] + agua[d * 4] <= 0) continue;
      idx.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("aFluxo", new THREE.Float32BufferAttribute(fluxo, 2));
  geo.setAttribute("aAgua", new THREE.Float32BufferAttribute(agua, 4));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/** Riacho raso com ondulações que correm com a água. */
export function criarRiacho({ grupo, recursos }) {
  const { atmosfera } = recursos;
  const geo = geometriaRiacho();
  const mat = atmosfera.aplicar(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2, metalness: 0, envMapIntensity: 0.6, transparent: true, depthWrite: false }), {
    chave: "riacho",
    verticeCabeca: "attribute vec2 aFluxo;\nattribute vec4 aAgua;\nvarying vec2 vFluxo;\nvarying vec4 vAgua;",
    vertice: "vFluxo = aFluxo;\nvAgua = aAgua;",
    fragmentoCabeca: /* glsl */ `
      varying vec2 vFluxo;
      varying vec4 vAgua;
      float ondasR(vec2 p, vec2 f) {
        /* Duas fases do fluxo cruzadas, para a direção variar sem esticar o ruído. */
        float t0 = fract(uTempo * 0.25);
        float t1 = fract(uTempo * 0.25 + 0.5);
        float w = abs(t0 - 0.5) * 2.0;
        vec2 a = p - f * t0 * 4.0;
        vec2 b = p - f * t1 * 4.0 + 3.7;
        float n0 = texture2D(tRuido, a * 0.18).r + texture2D(tRuido, a * 0.55).g * 0.5;
        float n1 = texture2D(tRuido, b * 0.18).r + texture2D(tRuido, b * 0.55).g * 0.5;
        return mix(n0, n1, w);
      }`,
    cor: /* glsl */ `
      vec2 fR = normalize(vFluxo + 1e-4);
      float oR = ondasR(vMundo.xz, fR);
      float profR = smoothstep(0.0, 0.3, vAgua.x);
      float espumaR = smoothstep(1.08, 1.3, oR) * 0.06 * profR + vAgua.y * smoothstep(0.6, 0.9, oR) * 0.6;
      vec3 corR = mix(vec3(0.1, 0.11, 0.07), vec3(0.03, 0.08, 0.07), profR);
      vec3 vR = normalize(cameraPosition - vMundo);
      float rasanteR = pow(1.0 - clamp(vR.y, 0.0, 1.0), 4.0);
      diffuseColor.rgb = mix(corR, vec3(0.7, 0.75, 0.75), clamp(espumaR, 0.0, 1.0));
      diffuseColor.a = clamp((0.3 + profR * 0.35 + rasanteR * 0.25 + espumaR * 0.3) * smoothstep(0.0, 0.06, vAgua.x), 0.0, 0.9);`,
    normal: /* glsl */ `
      float eR = 0.12;
      float oxR = ondasR(vMundo.xz + vec2(eR, 0.0), fR);
      float ozR = ondasR(vMundo.xz + vec2(0.0, eR), fR);
      vec3 nR = normalize(vec3((oR - oxR) * 0.5, 1.0, (oR - ozR) * 0.5));
      normal = normalize((viewMatrix * vec4(nR, 0.0)).xyz);`,
    luz: "reflectedLight.directSpecular *= 0.3; reflectedLight.directDiffuse *= 0.7; reflectedLight.indirectSpecular = reflectedLight.indirectSpecular * 0.6 + uCorNevoa * rasanteR * 0.2;",
  });
  const malha = new THREE.Mesh(geo, mat);
  malha.name = "vila-selva:riacho";
  malha.receiveShadow = true;
  malha.renderOrder = 1;
  grupo.add(malha);
  return {
    malha,
    liberar() {
      malha.removeFromParent();
      geo.dispose();
      mat.dispose();
    },
  };
}
