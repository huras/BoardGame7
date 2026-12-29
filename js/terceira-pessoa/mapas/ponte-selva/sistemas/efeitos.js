import * as THREE from "three";
import { criarSorteio } from "../../../menus/comum/ruido.js";
import { MARGENS, alturaTerreno, bordaEm, eixoCanion } from "../layout/layout-ponte.js";
import { DIRECAO_SOL } from "../materiais/atmosfera.js";

/** Feixes de luz atravessando a copa e o vão do cânion. */
function criarFeixes(atmosfera) {
  const s = criarSorteio(909);
  const desce = DIRECAO_SOL.clone().negate();
  const pos = [];
  const uv = [];
  const fase = [];
  const idx = [];
  const origens = [];
  for (const m of Object.values(MARGENS)) {
    for (let i = 0; i < 14; i += 1) {
      const x = (s() * 2 - 1) * (m.x[1] + 6);
      const z = bordaEm(x, m.lado) + m.lado * (2 + s() * m.fundo);
      origens.push({ alvo: new THREE.Vector3(x, alturaTerreno(x, z), z), comp: 18, larg: 1.2 + s() * 2.2 });
    }
  }
  for (let i = 0; i < 10; i += 1) {
    const x = (i % 2 ? 1 : -1) * (10 + s() * 90);
    origens.push({ alvo: new THREE.Vector3(x, -30, eixoCanion(x) + (s() - 0.5) * 14), comp: 60, larg: 4 + s() * 5 });
  }
  for (const { alvo, comp, larg } of origens) {
    const topo = alvo.clone().addScaledVector(DIRECAO_SOL, comp);
    const f = s() * 10;
    const e1 = new THREE.Vector3().crossVectors(desce, new THREE.Vector3(0, 0, 1)).normalize();
    const e2 = new THREE.Vector3().crossVectors(desce, e1).normalize();
    for (const e of [e1, e2]) {
      const b = pos.length / 3;
      const cantos = [
        topo.clone().addScaledVector(e, -larg * 0.35),
        topo.clone().addScaledVector(e, larg * 0.35),
        alvo.clone().addScaledVector(e, larg * 0.6),
        alvo.clone().addScaledVector(e, -larg * 0.6),
      ];
      for (const c of cantos) {
        pos.push(c.x, c.y, c.z);
        fase.push(f);
      }
      uv.push(0, 0, 1, 0, 1, 1, 0, 1);
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute("aFase", new THREE.Float32BufferAttribute(fase, 1));
  geo.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
    uniforms: { uTempo: atmosfera.uniformes.uTempo, tRuido: atmosfera.uniformes.tRuido },
    vertexShader: /* glsl */ `
      attribute float aFase;
      varying vec2 vUv;
      varying float vFase;
      varying float vDist;
      void main() {
        vUv = uv;
        vFase = aFase;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vDist = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTempo;
      uniform sampler2D tRuido;
      varying vec2 vUv;
      varying float vFase;
      varying float vDist;
      void main() {
        float borda = pow(sin(vUv.x * 3.14159), 2.0);
        float fim = smoothstep(0.0, 0.3, vUv.y) * (1.0 - smoothstep(0.6, 1.0, vUv.y));
        float raios = texture2D(tRuido, vec2(vUv.x * 0.3 + vFase + uTempo * 0.01, vUv.y * 0.1 - uTempo * 0.02)).r;
        float pulso = 0.6 + 0.4 * sin(uTempo * 0.3 + vFase * 3.0);
        float perto = smoothstep(2.0, 10.0, vDist) * (1.0 - smoothstep(80.0, 160.0, vDist));
        gl_FragColor = vec4(vec3(1.0, 0.93, 0.78) * borda * fim * (0.4 + raios) * pulso * perto * 0.045, 1.0);
      }`,
  });
  const malha = new THREE.Mesh(geo, mat);
  malha.name = "ponte-selva:feixes";
  malha.frustumCulled = false;
  malha.renderOrder = 5;
  return malha;
}

/** Folhas soltas caindo e girando em volta da câmera. */
function criarFolhasSoltas(atmosfera, centro) {
  const s = criarSorteio(919);
  const n = 90;
  const caixa = 28;
  const base = new THREE.PlaneGeometry(0.07, 0.11, 1, 2);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = base.index;
  geo.setAttribute("position", base.attributes.position);
  geo.setAttribute("uv", base.attributes.uv);
  const sementes = new Float32Array(n * 4);
  for (let i = 0; i < n; i += 1) sementes.set([s() * caixa, s() * caixa, s() * caixa, s()], i * 4);
  geo.setAttribute("aSemente", new THREE.InstancedBufferAttribute(sementes, 4));
  geo.instanceCount = n;
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    fog: false,
    uniforms: { uTempo: atmosfera.uniformes.uTempo, uCentro: centro },
    vertexShader: /* glsl */ `
      attribute vec4 aSemente;
      uniform float uTempo;
      uniform vec3 uCentro;
      varying vec2 vUv;
      varying float vTom;
      mat3 giro(vec3 a) {
        vec3 c = cos(a), s = sin(a);
        return mat3(c.y * c.z, c.y * s.z, -s.y, s.x * s.y * c.z - c.x * s.z, s.x * s.y * s.z + c.x * c.z, s.x * c.y, c.x * s.y * c.z + s.x * s.z, c.x * s.y * s.z - s.x * c.z, c.x * c.y);
      }
      void main() {
        float t = uTempo + aSemente.w * 50.0;
        vec3 p = aSemente.xyz + vec3(t * 0.9 + sin(t * 0.8) * 0.8, -t * (0.5 + aSemente.w * 0.4), t * 0.35 + cos(t * 0.7) * 0.6);
        p = mod(p - uCentro, ${caixa.toFixed(1)}) - ${(caixa / 2).toFixed(1)};
        float some = 1.0 - smoothstep(9.0, 14.0, length(p));
        vec3 v = giro(vec3(t * 1.7, t * 1.1, t * 0.9)) * (position * some * (0.7 + aSemente.w * 0.6));
        vUv = uv;
        vTom = aSemente.w;
        gl_Position = projectionMatrix * viewMatrix * vec4(uCentro + p + v, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying float vTom;
      void main() {
        vec2 q = vUv * 2.0 - 1.0;
        if (abs(q.x) > (1.0 - q.y * q.y)) discard;
        vec3 cor = mix(vec3(0.16, 0.26, 0.06), vec3(0.42, 0.3, 0.08), smoothstep(0.5, 0.9, vTom));
        gl_FragColor = vec4(cor * (0.8 + 0.3 * vUv.y), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const malha = new THREE.Mesh(geo, mat);
  malha.name = "ponte-selva:folhas-soltas";
  malha.frustumCulled = false;
  return malha;
}

/** Insetos e esporos pairando no ar. */
function criarInsetos(atmosfera, centro) {
  const s = criarSorteio(929);
  const n = 260;
  const caixa = 22;
  const pos = new Float32Array(n * 3);
  const tipo = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    pos.set([s() * caixa, s() * caixa, s() * caixa], i * 3);
    tipo[i] = s();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aTipo", new THREE.BufferAttribute(tipo, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    uniforms: { uTempo: atmosfera.uniformes.uTempo, uCentro: centro },
    vertexShader: /* glsl */ `
      attribute float aTipo;
      uniform float uTempo;
      uniform vec3 uCentro;
      varying float vAlfa;
      varying float vTipo;
      void main() {
        float k = aTipo;
        float t = uTempo * (0.6 + k) + k * 40.0;
        vec3 p = position.xyz + vec3(sin(t * 1.3) * 0.7 + uTempo * 0.3, sin(t * 2.1) * 0.35, cos(t * 1.1) * 0.7);
        p = mod(p - uCentro, ${caixa.toFixed(1)}) - ${(caixa / 2).toFixed(1)};
        vec4 mv = viewMatrix * vec4(uCentro + p, 1.0);
        vAlfa = (1.0 - smoothstep(5.0, 11.0, length(p))) * smoothstep(0.5, 1.5, -mv.z);
        vTipo = step(0.6, k);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp((18.0 + vTipo * 10.0) / -mv.z, 1.0, 4.0);
      }`,
    fragmentShader: /* glsl */ `
      varying float vAlfa;
      varying float vTipo;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = (1.0 - smoothstep(0.15, 0.5, d)) * vAlfa;
        vec3 cor = mix(vec3(0.95, 0.92, 0.75), vec3(0.08, 0.07, 0.05), vTipo);
        gl_FragColor = vec4(cor, a * mix(0.35, 0.8, vTipo));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const pontos = new THREE.Points(geo, mat);
  pontos.name = "ponte-selva:insetos";
  pontos.frustumCulled = false;
  pontos.renderOrder = 6;
  return pontos;
}

/** Feixes de luz, folhas soltas e insetos. */
export function criarEfeitosSelva({ grupo, atmosfera }) {
  const centro = { value: new THREE.Vector3() };
  const objetos = [criarFeixes(atmosfera), criarFolhasSoltas(atmosfera, centro), criarInsetos(atmosfera, centro)];
  grupo.add(...objetos);
  return {
    atualizar(observador) {
      centro.value.copy(observador);
    },
    liberar() {
      for (const o of objetos) {
        o.removeFromParent();
        o.geometry.dispose();
        o.material.dispose();
      }
    },
  };
}
