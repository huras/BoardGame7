import * as THREE from "three";

/**
 * Cartões de névoa sempre virados para a câmera, todos numa só chamada de desenho.
 * Itens: { x, y, z, largura, altura, forca, velocidade }.
 */
export function criarNuvensDeNevoa(atmosfera, itens, { cor = null, sombra = 0.85, nome = "nevoa", perto = [3, 12] } = {}) {
  const base = new THREE.PlaneGeometry(1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = base.index;
  geo.setAttribute("position", base.attributes.position);
  geo.setAttribute("uv", base.attributes.uv);
  base.dispose();
  const centros = new Float32Array(itens.length * 4);
  const formas = new Float32Array(itens.length * 4);
  itens.forEach((it, i) => {
    centros.set([it.x, it.y, it.z, (i * 0.61803) % 1], i * 4);
    formas.set([it.largura, it.altura, it.forca ?? 0.3, it.velocidade ?? 1], i * 4);
  });
  geo.setAttribute("aCentro", new THREE.InstancedBufferAttribute(centros, 4));
  geo.setAttribute("aForma", new THREE.InstancedBufferAttribute(formas, 4));
  geo.instanceCount = itens.length;
  const u = atmosfera.uniformes;
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTempo: u.uTempo,
      tRuido: u.tRuido,
      uCor: cor ? { value: new THREE.Color(cor) } : u.uCorNevoa,
      uSombra: { value: sombra },
      uPerto: { value: new THREE.Vector2(...perto) },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aCentro;
      attribute vec4 aForma;
      uniform float uTempo;
      varying vec2 vUv;
      varying vec4 vDados;
      void main() {
        vUv = uv;
        float t = uTempo * 0.05 * aForma.w + aCentro.w * 20.0;
        vec3 c = aCentro.xyz + vec3(sin(t) * aForma.x * 0.12, sin(t * 1.3) * aForma.y * 0.05, cos(t * 0.8) * aForma.x * 0.06);
        vec4 mv = viewMatrix * vec4(c, 1.0);
        /* Gira só no eixo vertical, para a névoa continuar deitada no chão. */
        vec3 dir = normalize(vec3(cameraPosition.x - c.x, 0.0, cameraPosition.z - c.z) + vec3(1e-4));
        vec3 lado = vec3(dir.z, 0.0, -dir.x);
        vec3 p = c + lado * position.x * aForma.x + vec3(0.0, position.y * aForma.y, 0.0);
        vDados = vec4(aForma.z, aCentro.w, -mv.z, aForma.w);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTempo;
      uniform sampler2D tRuido;
      uniform vec3 uCor;
      uniform float uSombra;
      uniform vec2 uPerto;
      varying vec2 vUv;
      varying vec4 vDados;
      void main() {
        vec2 q = vUv * 2.0 - 1.0;
        float forma = 1.0 - smoothstep(0.25, 1.0, length(q));
        vec2 o = vec2(vDados.y * 13.0) + vec2(uTempo * 0.012, -uTempo * 0.02 * max(vDados.w - 1.0, 0.0)) ;
        float a = texture2D(tRuido, vUv * 0.45 + o).r;
        float b = texture2D(tRuido, vUv * 1.1 - o * 1.7).g;
        float n = 0.45 + 0.75 * smoothstep(0.25, 0.8, a * 0.6 + b * 0.4);
        float alfa = forma * n * vDados.x * smoothstep(uPerto.x, uPerto.y, vDados.z);
        gl_FragColor = vec4(uCor * mix(uSombra, 1.15, vUv.y * 0.6 + a * 0.4), alfa);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const malha = new THREE.Mesh(geo, mat);
  malha.name = nome;
  malha.frustumCulled = false;
  malha.renderOrder = 4;
  return malha;
}
