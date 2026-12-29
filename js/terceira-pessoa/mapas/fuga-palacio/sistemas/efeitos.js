import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { criarSorteio } from "../../../../manequim-lowpoly/geometria.js";
import { DIRECAO_SOL } from "../fundo/ceu.js";

/**
 * Vida do cenário: estandartes ao vento, chamas dos braseiros, poeira em volta da câmera e
 * feixes de luz entrando pelos arcos.
 */

function criarPanos(panos, tempo) {
  const geos = panos.map((p, i) => {
    const g = new THREE.PlaneGeometry(p.largura, p.altura, 10, 4);
    g.translate(p.largura / 2, -p.altura / 2, 0);
    const pos = g.attributes.position;
    const cor = new THREE.Color(p.cor);
    const cores = new Float32Array(pos.count * 3);
    const onda = new Float32Array(pos.count * 3);
    for (let v = 0; v < pos.count; v += 1) {
      const t = pos.getX(v) / p.largura;
      const faixa = pos.getY(v) > -p.altura * 0.2 || pos.getY(v) < -p.altura * 0.8 ? 1.25 : 1;
      cores.set([cor.r * faixa, cor.g * faixa, cor.b * faixa], v * 3);
      onda.set([t, i * 1.7, p.giro], v * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(cores, 3));
    g.setAttribute("onda", new THREE.BufferAttribute(onda, 3));
    g.rotateY(p.giro);
    g.translate(...p.posicao);
    return g;
  });
  const geo = mergeGeometries(geos);
  for (const g of geos) g.dispose();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTempo = tempo;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 onda;\nuniform float uTempo;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        float t = onda.x;
        float fase = uTempo * 5.0 + onda.y - t * 5.0;
        vec3 lado = vec3(sin(onda.z), 0.0, cos(onda.z));
        transformed += lado * (sin(fase) * 0.16 + sin(fase * 2.3) * 0.04) * t;
        transformed.y -= t * t * 0.18;`,
      );
  };
  const malha = new THREE.Mesh(geo, mat);
  malha.name = "fuga:panos";
  malha.frustumCulled = false;
  return malha;
}

function criarChamas(chamas, tempo) {
  const geos = chamas.map((p, i) => {
    const partes = [0, Math.PI / 2].map((a) => {
      const g = new THREE.PlaneGeometry(0.9, 1.3);
      g.translate(0, 0.55, 0);
      g.rotateY(a + i);
      g.translate(...p);
      g.setAttribute("fase", new THREE.BufferAttribute(new Float32Array(4).fill(i * 3.1 + a), 1));
      return g;
    });
    return mergeGeometries(partes);
  });
  const geo = mergeGeometries(geos);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uTempo: tempo },
    vertexShader: /* glsl */ `
      attribute float fase;
      varying vec2 vUv;
      varying float vFase;
      void main() {
        vUv = uv;
        vFase = fase;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTempo;
      varying vec2 vUv;
      varying float vFase;
      void main() {
        float t = uTempo * 3.0 + vFase;
        float y = vUv.y;
        float x = vUv.x - 0.5 + sin(y * 6.0 - t * 2.0) * 0.08 * y;
        float largura = 0.38 * (1.0 - y) * smoothstep(0.0, 0.15, y);
        float corpo = 1.0 - smoothstep(largura * 0.4, largura, abs(x));
        corpo *= 0.75 + 0.25 * sin(y * 14.0 - t * 4.0 + x * 10.0);
        vec3 cor = mix(vec3(1.0, 0.35, 0.08), vec3(1.0, 0.85, 0.45), corpo * (1.0 - y));
        gl_FragColor = vec4(cor * corpo * 3.0, 1.0);
      }`,
  });
  const malha = new THREE.Mesh(geo, mat);
  malha.name = "fuga:chamas";
  malha.frustumCulled = false;
  malha.renderOrder = 5;
  return malha;
}

function criarPoeira(tempo) {
  const n = 500;
  const caixa = 30;
  const sorteio = criarSorteio(404);
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < pos.length; i += 1) pos[i] = sorteio() * caixa;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTempo: tempo, uCentro: { value: new THREE.Vector3() }, uForca: { value: 1 } },
    vertexShader: /* glsl */ `
      uniform float uTempo;
      uniform vec3 uCentro;
      varying float vAlfa;
      void main() {
        vec3 p = position + vec3(uTempo * 0.8, sin(uTempo * 0.5 + position.x) * 0.4, uTempo * 0.3);
        p = mod(p - uCentro, ${caixa.toFixed(1)}) - ${(caixa / 2).toFixed(1)};
        vAlfa = 1.0 - smoothstep(6.0, 15.0, length(p));
        vec4 mv = viewMatrix * vec4(uCentro + p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(40.0 / -mv.z, 1.0, 5.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uForca;
      varying float vAlfa;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = (1.0 - smoothstep(0.1, 0.5, d)) * vAlfa * uForca;
        gl_FragColor = vec4(vec3(1.0, 0.85, 0.6) * a * 0.35, 1.0);
      }`,
  });
  const pontos = new THREE.Points(geo, mat);
  pontos.name = "fuga:poeira";
  pontos.frustumCulled = false;
  return pontos;
}

/** Feixes só nos arcos voltados para o sol. */
function criarFeixes(feixes, tempo) {
  const desce = DIRECAO_SOL.clone().negate();
  const geos = [];
  for (const f of feixes) {
    const fora = new THREE.Vector3(Math.sin(f.angulo), 0, Math.cos(f.angulo));
    const frente = fora.x * DIRECAO_SOL.x + fora.z * DIRECAO_SOL.z;
    if (frente < 0.15) continue;
    const origem = new THREE.Vector3(...f.posicao);
    const comp = 6.5 / DIRECAO_SOL.y;
    const lado = new THREE.Vector3(Math.cos(f.angulo), 0, -Math.sin(f.angulo));
    for (const [eixo, largura] of [[lado, 4.2], [new THREE.Vector3(0, 1, 0), 4]]) {
      const a = origem.clone().addScaledVector(eixo, -largura / 2);
      const b = origem.clone().addScaledVector(eixo, largura / 2);
      const c = b.clone().addScaledVector(desce, comp);
      const d = a.clone().addScaledVector(desce, comp);
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute([a, b, c, d].flatMap((v) => v.toArray()), 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      geos.push(g);
    }
  }
  if (!geos.length) return null;
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uTempo: tempo, uForca: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTempo;
      uniform float uForca;
      varying vec2 vUv;
      void main() {
        float borda = sin(vUv.x * 3.14159);
        float fim = smoothstep(0.0, 0.15, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
        float raios = 0.7 + 0.3 * sin(vUv.x * 18.0 + uTempo * 0.4);
        gl_FragColor = vec4(vec3(1.0, 0.82, 0.55) * borda * fim * raios * 0.16 * uForca, 1.0);
      }`,
  });
  const malha = new THREE.Mesh(mergeGeometries(geos), mat);
  malha.name = "fuga:feixes";
  malha.renderOrder = 6;
  return malha;
}

export function criarEfeitosFuga({ grupo, panos, chamas, feixes }) {
  const tempo = { value: 0 };
  const poeira = criarPoeira(tempo);
  const luz = criarFeixes(feixes, tempo);
  const objetos = [poeira, luz, panos.length ? criarPanos(panos, tempo) : null, chamas.length ? criarChamas(chamas, tempo) : null].filter(Boolean);
  grupo.add(...objetos);
  return {
    atualizar(dt, observador, sala) {
      tempo.value = (tempo.value + dt) % 3600;
      poeira.material.uniforms.uCentro.value.copy(observador);
      poeira.material.uniforms.uForca.value = 0.8 + sala * 0.4;
      if (luz) {
        luz.visible = sala > 0.01;
        luz.material.uniforms.uForca.value = sala;
      }
    },
    /** Esconde os efeitos transparentes durante a captura da sonda. */
    definirVisivel(v) {
      for (const o of objetos) o.visible = v;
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
