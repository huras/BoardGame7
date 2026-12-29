import * as THREE from "three";
import { criarSorteio } from "../../../../menus/comum/ruido.js";

/**
 * Feixes de luz volumétricos falsos e poeira em suspensão. Cada abertura gera um prisma extrudado
 * na direção da luz, preenchido por lâminas cruzadas com bordas suaves.
 *
 * @param {{ aberturas: { centro:number[], u:number[], v:number[], alcance:number, forca?:number }[],
 *   direcao: number[], ruido: THREE.Texture, cor?: THREE.ColorRepresentation, intensidade?: number, poeira?: number }} o
 *   direcao: sentido em que a luz viaja · u, v: meios-lados da abertura
 */
export function criarFeixes({ aberturas, direcao, ruido, cor = 0xffe2b8, intensidade = 0.05, poeira = 900 }) {
  const grupo = new THREE.Group();
  grupo.name = "feixes";
  const D = new THREE.Vector3(...direcao).normalize();
  const pos = [], uv = [], nor = [], info = [], idx = [];
  const sorteio = criarSorteio(977);

  for (const ab of aberturas) {
    const C = new THREE.Vector3(...ab.centro), U = new THREE.Vector3(...ab.u), V = new THREE.Vector3(...ab.v);
    const fim = D.clone().multiplyScalar(ab.alcance);
    const lamina = (eixo, outro, desloc) => {
      const o = C.clone().addScaledVector(outro, desloc);
      const n = new THREE.Vector3().crossVectors(eixo, D).normalize();
      const b = pos.length / 3;
      const s = sorteio();
      for (const [a, t] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) {
        const p = o.clone().addScaledVector(eixo, a).addScaledVector(fim, t);
        pos.push(p.x, p.y, p.z);
        nor.push(n.x, n.y, n.z);
        uv.push(a * 0.5 + 0.5, t);
        info.push(s, ab.forca ?? 1);
      }
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    };
    for (const d of [-0.7, -0.23, 0.23, 0.7]) {
      lamina(U, V, d);
      lamina(V, U, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute("info", new THREE.Float32BufferAttribute(info, 2));
  geo.setIndex(idx);

  const tempo = { value: 0 };
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTempo: tempo, uRuido: { value: ruido }, uCor: { value: new THREE.Color(cor).multiplyScalar(intensidade) } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true,
    vertexShader: /* glsl */ `
      attribute vec2 info;
      varying vec2 vUv; varying vec2 vInfo; varying vec3 vN; varying vec3 vP;
      void main() {
        vUv = uv; vInfo = info;
        vN = normalize(mat3(modelMatrix) * normal);
        vec4 w = modelMatrix * vec4(position, 1.0);
        vP = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTempo; uniform sampler2D uRuido; uniform vec3 uCor;
      varying vec2 vUv; varying vec2 vInfo; varying vec3 vN; varying vec3 vP;
      void main() {
        vec3 v = cameraPosition - vP;
        float dist = length(v);
        float frente = abs(dot(v / dist, normalize(vN)));
        float borda = smoothstep(0.0, 0.35, vUv.x) * smoothstep(1.0, 0.65, vUv.x);
        float longo = smoothstep(0.0, 0.08, vUv.y) * (1.0 - smoothstep(0.45, 1.0, vUv.y));
        float raios = texture2D(uRuido, vec2(vUv.x * 0.6 + vInfo.x, vInfo.x * 3.0 + uTempo * 0.004)).g;
        float nevoa = texture2D(uRuido, vP.xz * 0.05 + vec2(uTempo * 0.01, vP.y * 0.04)).r;
        float a = borda * longo * smoothstep(0.05, 0.6, frente) * smoothstep(1.0, 6.0, dist) * (0.4 + raios * 1.2) * (0.6 + nevoa * 0.8);
        gl_FragColor = vec4(uCor * a * vInfo.y, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const malha = new THREE.Mesh(geo, mat);
  malha.renderOrder = 5;
  grupo.add(malha);

  const pp = new Float32Array(poeira * 3), fase = new Float32Array(poeira);
  for (let i = 0; i < poeira && aberturas.length; i += 1) {
    const ab = aberturas[i % aberturas.length];
    const a = sorteio() * 2 - 1, b = sorteio() * 2 - 1, t = (0.1 + sorteio() * 0.85) * ab.alcance;
    for (let k = 0; k < 3; k += 1) pp[i * 3 + k] = ab.centro[k] + ab.u[k] * a + ab.v[k] * b + D.getComponent(k) * t;
    fase[i] = sorteio() * 100;
  }
  const geoP = new THREE.BufferGeometry();
  geoP.setAttribute("position", new THREE.BufferAttribute(aberturas.length ? pp : new Float32Array(0), 3));
  geoP.setAttribute("fase", new THREE.BufferAttribute(aberturas.length ? fase : new Float32Array(0), 1));
  const matP = new THREE.ShaderMaterial({
    uniforms: { uTempo: tempo, uCor: { value: new THREE.Color(cor).multiplyScalar(0.9) } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float fase; uniform float uTempo; varying float vA;
      void main() {
        float t = uTempo * 0.15 + fase;
        vec3 p = position + vec3(sin(t * 1.3), sin(t * 0.7 + 1.0) * 0.6, cos(t)) * 0.5;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(28.0 / -mv.z, 1.0, 5.0);
        vA = (0.5 + 0.5 * sin(uTempo * 1.5 + fase * 7.0)) * smoothstep(30.0, 4.0, -mv.z) * smoothstep(0.3, 1.5, -mv.z);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uCor; varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        gl_FragColor = vec4(uCor * vA * smoothstep(0.5, 0.0, d), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const pontos = new THREE.Points(geoP, matP);
  pontos.frustumCulled = false;
  pontos.renderOrder = 6;
  grupo.add(pontos);

  return {
    grupo,
    atualizar(dt) {
      tempo.value += dt;
    },
    liberar() {
      grupo.removeFromParent();
      for (const d of [geo, mat, geoP, matP]) d.dispose();
    },
  };
}
