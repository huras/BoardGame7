import * as THREE from "three";
import { criarSorteio } from "../../../../manequim-lowpoly/geometria.js";
import { GALERIA, X_FIM, X_INICIO } from "./medidas-galeria.js";

/**
 * Ar da galeria: poeira suspensa e cinza vinda do cânion. Cada camada é um `Points` numa caixa que
 * acompanha a câmera, mas cada grão é fixo no mundo (posição = semente + vento·t, dobrada na caixa
 * ao redor do foco): andar não arrasta a poeira junto. A poeira só aparece onde o céu a ilumina
 * (perto da abertura) e a cinza escurece sob o teto.
 */

const VERTEX = /* glsl */ `
  attribute vec4 semente;
  uniform float uTempo;
  uniform vec3 uFoco;
  uniform vec3 uCaixa;
  uniform vec3 uVento;
  uniform float uBalanco;
  uniform float uTamanho;
  uniform float uEscalaTela;
  varying float vAlfa;
  float visCeu(vec3 p) {
    if (p.x < ${X_INICIO.toFixed(1)} || p.x > ${X_FIM.toFixed(1)} || p.z > ${GALERIA.frente.toFixed(1)} || p.y > ${GALERIA.topo.toFixed(1)}) return 1.0;
    float d = max(${GALERIA.frente.toFixed(1)} - p.z, 0.5);
    float a = atan((${GALERIA.pe.toFixed(1)} - p.y) / d) + atan(max(p.y, 0.0) / d);
    return clamp(a / 3.14159265 * 2.0, 0.04, 1.0);
  }
  void main() {
    vec3 origem = uFoco - uCaixa * 0.5;
    float giro = uTempo * (0.3 + semente.w * 0.5) + semente.w * 60.0;
    vec3 p = semente.xyz * uCaixa + uVento * uTempo * (0.7 + semente.w * 0.6);
    p += vec3(sin(giro), sin(giro * 0.71) * 0.6, cos(giro * 0.89)) * uBalanco;
    p = origem + mod(p - origem, uCaixa);
    // Borda da caixa: some antes de dobrar, sem estalo.
    vec3 r = abs(p - uFoco) / (uCaixa * 0.5);
    float borda = 1.0 - smoothstep(0.7, 1.0, max(max(r.x, r.y), r.z));
    float chao = smoothstep(${GALERIA.piso.toFixed(1)}, ${(GALERIA.piso + 0.6).toFixed(1)}, p.y);
    vAlfa = borda * chao * mix(0.15, 1.0, visCeu(p)) * (0.6 + 0.4 * sin(giro * 2.3));
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = uTamanho * (0.6 + semente.w * 0.8) * uEscalaTela / max(0.5, -mv.z);
    vAlfa *= smoothstep(0.4, 1.4, -mv.z);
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
    if (d > 1.0) discard;
    float a = (1.0 - d) * (1.0 - d) * vAlfa * uIntensidade;
    gl_FragColor = vec4(uCor, a);
  }
`;

const CAMADAS = [
  // Poeira fina parada no ar, quase sem vento (está "quieto demais").
  { nome: "poeira", quantidade: 2600, caixa: [56, 26, 56], vento: [0.12, -0.02, -0.05], balanco: 0.6, tamanho: 0.05, cor: 0xd8d2c8, alfa: 0.55 },
  // Cinza do vulcão: flocos maiores, vento do cânion empurrando para dentro e para o leste.
  { nome: "cinza", quantidade: 1400, caixa: [140, 70, 140], vento: [1.6, -0.55, -0.45], balanco: 1.4, tamanho: 0.16, cor: 0x9a948f, alfa: 0.7 },
];

/** @param {{ grupo: THREE.Object3D }} p */
export function criarAtmosferaGaleria({ grupo }) {
  const tempo = { value: 0 };
  const foco = { value: new THREE.Vector3() };
  const escala = { value: 900 };
  const camadas = CAMADAS.map((c, indice) => {
    const sorteio = criarSorteio(4400 + indice);
    const sementes = new Float32Array(c.quantidade * 4);
    for (let i = 0; i < sementes.length; i += 1) sementes[i] = sorteio();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(c.quantidade * 3), 3));
    geo.setAttribute("semente", new THREE.BufferAttribute(sementes, 4));
    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTempo: tempo,
        uFoco: foco,
        uCaixa: { value: new THREE.Vector3(...c.caixa) },
        uVento: { value: new THREE.Vector3(...c.vento) },
        uBalanco: { value: c.balanco },
        uTamanho: { value: c.tamanho },
        uEscalaTela: escala,
        uCor: { value: new THREE.Color(c.cor) },
        uIntensidade: { value: 0 },
      },
    });
    const pontos = new THREE.Points(geo, material);
    pontos.name = `galeria:${c.nome}`;
    // A caixa anda com a câmera: recorte por esfera não faz sentido.
    pontos.frustumCulled = false;
    pontos.renderOrder = 6;
    grupo.add(pontos);
    return { pontos, geo, material, alfa: c.alfa };
  });

  return {
    /**
     * @param {number} dt
     * @param {THREE.Vector3} posicaoCamera
     * @param {number} presenca 0..1 (peso da zona externa)
     */
    atualizar(dt, posicaoCamera, presenca) {
      tempo.value += dt;
      foco.value.copy(posicaoCamera);
      for (const c of camadas) {
        c.material.uniforms.uIntensidade.value = presenca * c.alfa;
        c.pontos.visible = presenca > 0.01;
      }
    },
    /** @param {number} alturaPixels */
    definirEscalaTela(alturaPixels) {
      escala.value = alturaPixels * 0.9;
    },
    liberar() {
      for (const c of camadas) {
        c.pontos.removeFromParent();
        c.geo.dispose();
        c.material.dispose();
      }
    },
  };
}
