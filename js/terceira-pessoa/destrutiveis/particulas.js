import * as THREE from "three";

const VERTICE = /* glsl */ `
  attribute vec4 cor;
  attribute float tamanho;
  uniform float escala;
  varying vec4 vCor;
  varying float vSemente;
  #include <fog_pars_vertex>
  void main() {
    vCor = cor;
    vSemente = fract(sin(dot(position.xz, vec2(12.9898, 78.233))) * 43758.5453) * 6.2832;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = tamanho * escala / max(0.05, -mvPosition.z);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const FRAGMENTO = /* glsl */ `
  uniform float suave;
  uniform float chama;
  varying vec4 vCor;
  varying float vSemente;
  #include <fog_pars_fragment>
  void main() {
    vec2 c = (gl_PointCoord - 0.5) * 2.0;
    float d = length(c);
    // Chama: gota que afina para cima (y do ponto cresce para baixo), com leve ondulação lateral
    // (a semente muda com a posição, então tremula).
    float u = c.y;
    float largura = 0.4 + 0.6 * clamp((u + 1.0) * 0.5, 0.0, 1.0);
    float x = c.x + 0.12 * sin(u * 5.0 + vSemente);
    float dChama = length(vec2(x / largura, u));
    d = mix(d, dChama, chama);
    if (d > 1.0) discard;
    float a = 1.0 - smoothstep(mix(suave, 0.15, chama), 1.0, d);
    vec3 cor = vCor.rgb + chama * vec3(0.5, 0.38, 0.2) * pow(max(0.0, 1.0 - d * 1.5), 2.0);
    gl_FragColor = vec4(cor, vCor.a * mix(a, a * a, chama));
    #include <fog_fragment>
  }
`;

/**
 * @typedef {{
 *   cor: THREE.Color, corFim?: THREE.Color | null, alfa: number, alfaFim: number,
 *   tamanho: number, tamanhoFim: number, vida: number, gravidade: number, arrasto: number,
 *   chao: number, carga: number, etiqueta: number,
 * }} OpcoesParticula
 *   chao: altura em que a partícula pousa; carga/etiqueta: repassados a `aoPousar` (volume de
 *   líquido e a quem pertence)
 */

/** Opções de emissão reaproveitáveis (quem emite muda os campos e passa o mesmo objeto). */
export function criarOpcoesParticula() {
  return {
    cor: new THREE.Color(1, 1, 1),
    corFim: null,
    alfa: 1,
    alfaFim: 0,
    tamanho: 0.05,
    tamanhoFim: 0.05,
    vida: 1,
    gravidade: 1,
    arrasto: 0,
    chao: -Infinity,
    carga: 0,
    etiqueta: 0,
  };
}

const v2 = new THREE.Vector2();

/**
 * Pool de partículas na CPU desenhado num único `Points` (cor, alfa e tamanho por partícula,
 * interpolados pela vida). Sem alocação por quadro: arrays fixos e remoção por troca com a última.
 * @param {THREE.Object3D} pai
 * @param {{ capacidade: number, aditivo?: boolean, suave?: number, chama?: boolean, aoPousar?: ((x: number, y: number, z: number, carga: number, etiqueta: number) => void) | null }} opcoes
 *   chama: recorta a borda em línguas e esquenta o miolo (fogo); aoPousar: com ela a partícula some
 *   ao chegar no chão (gota que vira poça); sem ela, fica parada no chão até acabar a vida (lasca)
 */
export function criarParticulas(pai, { capacidade, aditivo = false, suave = 0.35, chama = false, aoPousar = null }) {
  const N = capacidade;
  const posicoes = new Float32Array(N * 3);
  const cores = new Float32Array(N * 4);
  const tamanhos = new Float32Array(N);
  const vel = new Float32Array(N * 3);
  const vida = new Float32Array(N);
  const vidaMax = new Float32Array(N);
  const corIni = new Float32Array(N * 4);
  const corFim = new Float32Array(N * 4);
  const tamIni = new Float32Array(N);
  const tamFim = new Float32Array(N);
  const gravidade = new Float32Array(N);
  const arrasto = new Float32Array(N);
  const chao = new Float32Array(N);
  const carga = new Float32Array(N);
  const etiqueta = new Int32Array(N);
  let n = 0;

  const geo = new THREE.BufferGeometry();
  const atrPos = new THREE.BufferAttribute(posicoes, 3).setUsage(THREE.DynamicDrawUsage);
  const atrCor = new THREE.BufferAttribute(cores, 4).setUsage(THREE.DynamicDrawUsage);
  const atrTam = new THREE.BufferAttribute(tamanhos, 1).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute("position", atrPos);
  geo.setAttribute("cor", atrCor);
  geo.setAttribute("tamanho", atrTam);
  geo.setDrawRange(0, 0);

  const material = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { escala: { value: 600 }, suave: { value: suave }, chama: { value: chama ? 1 : 0 } }]),
    vertexShader: VERTICE,
    fragmentShader: FRAGMENTO,
    transparent: true,
    depthWrite: false,
    blending: aditivo ? THREE.AdditiveBlending : THREE.NormalBlending,
    fog: true,
  });
  const pontos = new THREE.Points(geo, material);
  pontos.frustumCulled = false;
  pontos.renderOrder = 2;
  pontos.onBeforeRender = (renderer, _cena, camera) => {
    renderer.getDrawingBufferSize(v2);
    const fov = camera.isPerspectiveCamera ? camera.fov : 60;
    material.uniforms.escala.value = v2.y / (2 * Math.tan((fov * Math.PI) / 360));
  };
  pai.add(pontos);

  function copiar(de, para) {
    posicoes[para * 3] = posicoes[de * 3];
    posicoes[para * 3 + 1] = posicoes[de * 3 + 1];
    posicoes[para * 3 + 2] = posicoes[de * 3 + 2];
    vel[para * 3] = vel[de * 3];
    vel[para * 3 + 1] = vel[de * 3 + 1];
    vel[para * 3 + 2] = vel[de * 3 + 2];
    for (let k = 0; k < 4; k += 1) {
      corIni[para * 4 + k] = corIni[de * 4 + k];
      corFim[para * 4 + k] = corFim[de * 4 + k];
    }
    vida[para] = vida[de];
    vidaMax[para] = vidaMax[de];
    tamIni[para] = tamIni[de];
    tamFim[para] = tamFim[de];
    gravidade[para] = gravidade[de];
    arrasto[para] = arrasto[de];
    chao[para] = chao[de];
    carga[para] = carga[de];
    etiqueta[para] = etiqueta[de];
  }

  /**
   * @param {{ x: number, y: number, z: number }} p
   * @param {{ x: number, y: number, z: number }} v
   * @param {OpcoesParticula} o
   */
  function emitir(p, v, o) {
    let i = n;
    if (n < N) n += 1;
    else i = Math.floor(Math.random() * N);
    posicoes[i * 3] = p.x;
    posicoes[i * 3 + 1] = p.y;
    posicoes[i * 3 + 2] = p.z;
    vel[i * 3] = v.x;
    vel[i * 3 + 1] = v.y;
    vel[i * 3 + 2] = v.z;
    const fim = o.corFim ?? o.cor;
    corIni[i * 4] = o.cor.r;
    corIni[i * 4 + 1] = o.cor.g;
    corIni[i * 4 + 2] = o.cor.b;
    corIni[i * 4 + 3] = o.alfa;
    corFim[i * 4] = fim.r;
    corFim[i * 4 + 1] = fim.g;
    corFim[i * 4 + 2] = fim.b;
    corFim[i * 4 + 3] = o.alfaFim;
    vida[i] = o.vida;
    vidaMax[i] = o.vida;
    tamIni[i] = o.tamanho;
    tamFim[i] = o.tamanhoFim;
    gravidade[i] = o.gravidade;
    arrasto[i] = o.arrasto;
    chao[i] = o.chao;
    carga[i] = o.carga;
    etiqueta[i] = o.etiqueta;
  }

  function atualizar(dt) {
    let i = 0;
    while (i < n) {
      vida[i] -= dt;
      if (vida[i] <= 0) {
        n -= 1;
        if (i !== n) copiar(n, i);
        continue;
      }
      const i3 = i * 3;
      const queda = Math.exp(-arrasto[i] * dt);
      vel[i3] *= queda;
      vel[i3 + 1] = vel[i3 + 1] * queda - 9.81 * gravidade[i] * dt;
      vel[i3 + 2] *= queda;
      posicoes[i3] += vel[i3] * dt;
      posicoes[i3 + 1] += vel[i3 + 1] * dt;
      posicoes[i3 + 2] += vel[i3 + 2] * dt;
      if (posicoes[i3 + 1] < chao[i]) {
        if (aoPousar) {
          aoPousar(posicoes[i3], chao[i], posicoes[i3 + 2], carga[i], etiqueta[i]);
          n -= 1;
          if (i !== n) copiar(n, i);
          continue;
        }
        posicoes[i3 + 1] = chao[i];
        vel[i3] = 0;
        vel[i3 + 1] = 0;
        vel[i3 + 2] = 0;
        gravidade[i] = 0;
      }
      const t = 1 - vida[i] / vidaMax[i];
      for (let k = 0; k < 4; k += 1) cores[i * 4 + k] = corIni[i * 4 + k] + (corFim[i * 4 + k] - corIni[i * 4 + k]) * t;
      tamanhos[i] = tamIni[i] + (tamFim[i] - tamIni[i]) * t;
      i += 1;
    }
    geo.setDrawRange(0, n);
    if (n > 0) {
      atrPos.needsUpdate = true;
      atrCor.needsUpdate = true;
      atrTam.needsUpdate = true;
    }
  }

  return {
    emitir,
    atualizar,
    get total() {
      return n;
    },
    limpar() {
      n = 0;
      geo.setDrawRange(0, 0);
    },
    liberar() {
      pontos.removeFromParent();
      geo.dispose();
      material.dispose();
    },
  };
}
