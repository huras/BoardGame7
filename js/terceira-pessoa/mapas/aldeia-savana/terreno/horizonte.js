import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { criarRuido, limitar, misturar, suave } from "../../../menus/comum/ruido.js";
import { alturaTerreno } from "../layout/layout-aldeia.js";
import { BORDA_CHAO, RAIO_HORIZONTE, elevacaoHorizonte, espalharArvoresDistantes } from "./relevo-horizonte.js";

const ruido = criarRuido(2203);

/** Névoa que acompanha a da cena de perto e, longe, vira bruma azulada sem apagar as serras. */
const NEBLINA_DISTANTE = /* glsl */ `
#ifdef USE_FOG
  #ifdef FOG_EXP2
    float nevoaCena = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
  #else
    float nevoaCena = smoothstep(fogNear, fogFar, vFogDepth);
  #endif
  float longeNevoa = smoothstep(200.0, 500.0, vFogDepth);
  float bruma = 0.1 + 0.42 * smoothstep(300.0, 1300.0, vFogDepth);
  vec3 corBruma = mix(fogColor, vec3(0.30, 0.36, 0.48), 0.6 * smoothstep(400.0, 1100.0, vFogDepth));
  gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(fogColor, corBruma, longeNevoa), mix(nevoaCena, bruma, longeNevoa));
#endif
`;

export function aplicarNeblinaDistante(mat, comRelevo = false) {
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <fog_fragment>", NEBLINA_DISTANTE);
    if (!comRelevo) return;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec4 relevo;\nvarying vec4 vRelevo;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvRelevo = relevo;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec4 vRelevo;")
      .replace("#include <color_fragment>", `float graoRelevo = clamp(diffuseColor.g / 0.13, 0.7, 1.3);
        #include <color_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, vRelevo.rgb * graoRelevo, vRelevo.a);`);
  };
  mat.customProgramCacheKey = () => `horizonte-aldeia-${comRelevo}`;
  return mat;
}

/** Pontos da borda do chão quadrado, nos mesmos vértices dele. */
function bordaDoChao(passo) {
  const n = Math.round((BORDA_CHAO * 2) / passo);
  const L = BORDA_CHAO;
  const pts = [];
  for (let i = 0; i < n; i += 1) pts.push([-L + i * passo, -L]);
  for (let i = 0; i < n; i += 1) pts.push([L, -L + i * passo]);
  for (let i = 0; i < n; i += 1) pts.push([L - i * passo, L]);
  for (let i = 0; i < n; i += 1) pts.push([-L, L - i * passo]);
  return pts;
}

/** Anel fechado que parte da borda do chão e segue até depois das serras, sem emendas. */
export function geometriaHorizonte(passo = 4, aneis = 84, rebaixo = 0.05) {
  const borda = bordaDoChao(passo);
  const n = borda.length;
  const total = n * (aneis + 1);
  const pos = new Float32Array(total * 3);
  const elev = new Float32Array(total);
  for (let j = 0; j <= aneis; j += 1) {
    const t = j / aneis;
    const u = t ** 1.25;
    for (let i = 0; i < n; i += 1) {
      const [bx, bz] = borda[i];
      const r0 = Math.hypot(bx, bz);
      const k = misturar(r0, RAIO_HORIZONTE, u) / r0;
      const x = j === 0 ? bx : bx * k;
      const z = j === 0 ? bz : bz * k;
      const e = j === 0 ? 0 : elevacaoHorizonte(x, z);
      const v = j * n + i;
      elev[v] = e;
      pos.set([x, alturaTerreno(x, z) - rebaixo + e, z], v * 3);
    }
  }
  const idx = new Uint32Array(n * aneis * 6);
  let q = 0;
  for (let j = 0; j < aneis; j += 1) {
    for (let i = 0; i < n; i += 1) {
      const a = j * n + i;
      const b = j * n + ((i + 1) % n);
      const c = a + n;
      const d = b + n;
      idx.set([a, b, c, b, d, c], q);
      q += 6;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeVertexNormals();
  return { geo, elev };
}

function pintarHorizonte(geo, elev, corChao, uvEscala) {
  const { position, normal } = geo.attributes;
  const cores = new Float32Array(position.count * 3);
  const uv = new Float32Array(position.count * 2);
  const relevo = new Float32Array(position.count * 4);
  const campo = new THREE.Color(0x7a5a22);
  const mata = new THREE.Color(0x3e3a1c);
  const rocha = new THREE.Color(0x5a4a40);
  const c = new THREE.Color();
  const chao = [0, 0, 0];
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const fora = Math.max(Math.abs(x), Math.abs(z)) - BORDA_CHAO;
    const w = suave(10, 120, fora);
    const mancha = ruido.fbm(x * 0.012, z * 0.012, 3);
    const inclina = 1 - normal.getY(i);
    c.copy(campo).lerp(mata, limitar(suave(-0.15, 0.3, mancha) * 0.6 + suave(12, 40, elev[i]) * 0.7, 0, 1));
    c.lerp(rocha, limitar(suave(0.1, 0.3, inclina) * 0.7 + suave(55, 110, elev[i]) * 0.5, 0, 1));
    /* Realça encostas e ravinas, que a luz ambiente apaga de longe. */
    const encosta = limitar(1 + (normal.getX(i) * 1.6 - normal.getZ(i) * 0.6) * suave(15, 40, elev[i]), 0.55, 1.5);
    c.multiplyScalar(encosta * (1 + ruido(x * 0.05, z * 0.05) * 0.25));
    cores.set(corChao(x, z, chao), i * 3);
    relevo.set([c.r, c.g, c.b, w], i * 4);
    uv[i * 2] = x * uvEscala;
    uv[i * 2 + 1] = z * uvEscala;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(cores, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geo.setAttribute("relevo", new THREE.BufferAttribute(relevo, 4));
}

function geometriaArvoreDistante() {
  const pintar = (g, cor) => {
    const geo = g.index ? g.toNonIndexed() : g;
    geo.deleteAttribute("uv");
    const c = new THREE.Color(cor);
    const arr = new Float32Array(geo.attributes.position.count * 3);
    for (let i = 0; i < arr.length; i += 3) arr.set([c.r, c.g, c.b], i);
    geo.setAttribute("color", new THREE.BufferAttribute(arr, 3));
    return geo;
  };
  const tronco = new THREE.CylinderGeometry(0.25, 0.4, 7, 4, 1, true).translate(0, 3, 0);
  const copa = (r, x, y, z) => pintar(new THREE.IcosahedronGeometry(1, 0).scale(r, r * 0.32, r * 0.9).translate(x, y, z), 0x3c4418);
  return mergeGeometries([pintar(tronco, 0x3a2418), copa(4.2, 0, 6.8, 0), copa(3, 3.2, 6.2, 1), copa(2.8, -2.8, 7.3, -1.2)]);
}

/** Campo, colinas e serras que cercam a aldeia até o horizonte. */
export function criarHorizonte({ pai, materiais, corChao, passo, uvEscala }) {
  const { geo, elev } = geometriaHorizonte(passo);
  pintarHorizonte(geo, elev, corChao, uvEscala);
  const malha = new THREE.Mesh(geo, materiais.montanha);
  malha.name = "horizonte";
  malha.receiveShadow = true;
  pai.add(malha);

  const itens = espalharArvoresDistantes();
  const arvores = new THREE.InstancedMesh(geometriaArvoreDistante(), materiais.arvoreDistante, itens.length);
  arvores.name = "arvores-distantes";
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const eixo = new THREE.Vector3(0, 1, 0);
  const tom = new THREE.Color();
  itens.forEach((it, i) => {
    q.setFromAxisAngle(eixo, it.giro);
    m.compose(new THREE.Vector3(it.x, it.y - 0.3, it.z), q, new THREE.Vector3(it.escala, it.escala, it.escala));
    arvores.setMatrixAt(i, m);
    arvores.setColorAt(i, tom.setScalar(0.8 + it.tom * 0.4));
  });
  arvores.computeBoundingSphere();
  pai.add(arvores);
  return [malha, arvores];
}
