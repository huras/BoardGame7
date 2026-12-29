import * as THREE from "three";
import { criarSorteio } from "../../../manequim-lowpoly/geometria.js";

/**
 * Partículas animadas inteiramente na GPU: cada sistema é um único `Points` e a posição de cada
 * ponto sai do tempo e da própria semente (nada é escrito por quadro além de dois uniforms).
 * Brasas sobem da lava em espiral, cinzas descem devagar, jatos sobem rápido e só aparecem com
 * `intensidade` > 0 (gêiser em erupção).
 */

const VERTEX = /* glsl */ `
  attribute vec4 semente;
  uniform float uTempo;
  uniform vec3 uMinimo;
  uniform vec3 uTamanhoVolume;
  uniform float uVelocidade;
  uniform float uBalanco;
  uniform float uTamanho;
  uniform float uEscalaTela;
  varying float vAlfa;
  void main() {
    // semente: x, z no volume (0..1), fase e variação de velocidade.
    float altura = uTamanhoVolume.y;
    float percurso = fract(semente.z + uTempo * uVelocidade * (0.6 + semente.w * 0.8) / altura);
    float t = uVelocidade >= 0.0 ? percurso : 1.0 - percurso;
    vec3 p = uMinimo + vec3(semente.x, t, semente.y) * uTamanhoVolume;
    float giro = uTempo * (0.7 + semente.w) + semente.z * 40.0;
    p.x += sin(giro) * uBalanco * (0.4 + t);
    p.z += cos(giro * 0.83) * uBalanco * (0.4 + t);
    vAlfa = smoothstep(0.0, 0.12, t) * (1.0 - smoothstep(0.7, 1.0, t)) * (0.55 + 0.45 * sin(giro * 3.1));
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = uTamanho * (0.6 + semente.w * 0.8) * uEscalaTela / max(0.5, -mv.z);
    // Longe, a brasa some na neblina da caverna.
    vAlfa *= 1.0 - smoothstep(18.0, 42.0, -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`;

const FRAGMENT = /* glsl */ `
  uniform vec3 uCor;
  uniform float uIntensidade;
  varying float vAlfa;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = dot(c, c) * 4.0;
    float a = (1.0 - d) * (1.0 - d);
    if (d > 1.0) discard;
    gl_FragColor = vec4(uCor * a * vAlfa * uIntensidade, a * vAlfa * uIntensidade);
  }
`;

/**
 * @param {{
 *   minimo: [number, number, number], maximo: [number, number, number], quantidade: number,
 *   cor: THREE.ColorRepresentation, brilho?: number, tamanho?: number, velocidade?: number, balanco?: number,
 *   aditivo?: boolean, semente?: number, tempo: { value: number },
 * }} p
 *   velocidade: m/s (negativa desce); brilho multiplica a cor (HDR para o bloom)
 */
export function criarParticulas({ minimo, maximo, quantidade, cor, brilho = 1, tamanho = 0.08, velocidade = 1, balanco = 0.3, aditivo = true, semente = 1, tempo }) {
  const sorteio = criarSorteio(semente);
  const sementes = new Float32Array(quantidade * 4);
  for (let i = 0; i < sementes.length; i += 1) sementes[i] = sorteio();
  const geo = new THREE.BufferGeometry();
  // A posição real sai do shader; `position` só dá a contagem e uma esfera de recorte honesta.
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(quantidade * 3), 3));
  geo.setAttribute("semente", new THREE.BufferAttribute(sementes, 4));
  const centro = new THREE.Vector3((minimo[0] + maximo[0]) / 2, (minimo[1] + maximo[1]) / 2, (minimo[2] + maximo[2]) / 2);
  const tamanhoVolume = new THREE.Vector3(maximo[0] - minimo[0], maximo[1] - minimo[1], maximo[2] - minimo[2]);
  geo.boundingSphere = new THREE.Sphere(centro, tamanhoVolume.length() / 2 + 2);

  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: aditivo ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: {
      uTempo: tempo,
      uMinimo: { value: new THREE.Vector3(...minimo) },
      uTamanhoVolume: { value: tamanhoVolume },
      uVelocidade: { value: velocidade },
      uBalanco: { value: balanco },
      uTamanho: { value: tamanho },
      uEscalaTela: { value: 900 },
      uCor: { value: new THREE.Color(cor).multiplyScalar(brilho) },
      uIntensidade: { value: 1 },
    },
  });
  const pontos = new THREE.Points(geo, material);
  pontos.renderOrder = 6;
  return {
    pontos,
    /** 0 some, 1 cheio (jato do gêiser). */
    definirIntensidade(v) {
      material.uniforms.uIntensidade.value = v;
      pontos.visible = v > 0.01;
    },
    /** Altura do canvas em pixels: o tamanho do ponto acompanha a resolução. */
    definirEscalaTela(alturaPixels) {
      material.uniforms.uEscalaTela.value = alturaPixels * 0.9;
    },
    liberar() {
      geo.dispose();
      material.dispose();
    },
  };
}
