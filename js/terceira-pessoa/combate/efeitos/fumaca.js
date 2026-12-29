import * as THREE from "three";

const VERTICE = /* glsl */ `
  attribute float tamanho;
  attribute float alfa;
  attribute vec3 cor;
  uniform float escalaTela;
  varying float vAlfa;
  varying vec3 vCor;
  varying float vGiro;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = tamanho * escalaTela / max(0.1, -mv.z);
    vAlfa = alfa;
    vCor = cor;
    vGiro = fract(sin(dot(position.xz, vec2(12.9898, 78.233))) * 43758.5453) * 6.2831;
  }
`;

const FRAGMENTO = /* glsl */ `
  varying float vAlfa;
  varying vec3 vCor;
  varying float vGiro;
  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float d = length(p) * 2.0;
    if (d > 1.0) discard;
    // Borda irregular: lóbulos suaves girados por partícula, para não parecer um disco.
    float ang = atan(p.y, p.x) + vGiro;
    float borda = 0.82 + 0.18 * sin(ang * 3.0) * sin(ang * 2.0 + 1.3);
    float a = smoothstep(borda, 0.0, d);
    float sombra = mix(0.72, 1.0, smoothstep(0.9, -0.3, p.y + p.x * 0.3));
    gl_FragColor = vec4(vCor * sombra, vAlfa * a * a);
  }
`;

/**
 * Fumaça em pontos com shader próprio: tamanho em metros (perspectiva), cor e alfa por
 * partícula, sobe e se espalha com arrasto. Pool fixo com troca pelo último, sem alocação.
 * @param {THREE.Scene} cena
 * @param {number} [capacidade]
 */
export function criarFumaca(cena, capacidade = 600) {
  const pos = new Float32Array(capacidade * 3);
  const cor = new Float32Array(capacidade * 3);
  const alfa = new Float32Array(capacidade);
  const tamanho = new Float32Array(capacidade);
  const vel = new Float32Array(capacidade * 3);
  const vida = new Float32Array(capacidade);
  const vidaMax = new Float32Array(capacidade);
  const tam0 = new Float32Array(capacidade);
  const tam1 = new Float32Array(capacidade);
  const alfa0 = new Float32Array(capacidade);
  const empuxo = new Float32Array(capacidade);
  let n = 0;

  const geo = new THREE.BufferGeometry();
  const atributo = (dados, itens) => new THREE.BufferAttribute(dados, itens).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute("position", atributo(pos, 3));
  geo.setAttribute("cor", atributo(cor, 3));
  geo.setAttribute("alfa", atributo(alfa, 1));
  geo.setAttribute("tamanho", atributo(tamanho, 1));
  geo.setDrawRange(0, 0);
  const atributos = ["position", "cor", "alfa", "tamanho"].map((nome) => geo.attributes[nome]);

  const material = new THREE.ShaderMaterial({
    uniforms: { escalaTela: { value: 600 } },
    vertexShader: VERTICE,
    fragmentShader: FRAGMENTO,
    transparent: true,
    depthWrite: false,
  });
  const pontos = new THREE.Points(geo, material);
  pontos.name = "fumaca";
  pontos.frustumCulled = false;
  pontos.renderOrder = 1;
  const tamanhoBuffer = new THREE.Vector2();
  // Altura do buffer × foco da projeção: converte metros em pixels na distância 1.
  pontos.onBeforeRender = (renderer, _cena, camera) => {
    renderer.getDrawingBufferSize(tamanhoBuffer);
    material.uniforms.escalaTela.value = tamanhoBuffer.y * camera.projectionMatrix.elements[5] * 0.5;
  };
  cena.add(pontos);
  const corTmp = new THREE.Color();

  /**
   * @param {THREE.Vector3} posicao
   * @param {{
   *   velocidade?: THREE.Vector3,
   *   tamanho?: [number, number],
   *   vida?: number,
   *   cor?: THREE.ColorRepresentation,
   *   alfa?: number,
   *   subida?: number,
   * }} [opcoes] tamanho: [inicial, final] em metros · subida: aceleração para cima (m/s²)
   */
  function emitir(posicao, { velocidade = null, tamanho: t = [0.12, 0.5], vida: v = 1.2, cor: c = 0xd8d4cc, alfa: a = 0.55, subida = 0.6 } = {}) {
    if (n >= capacidade) return;
    const i = n;
    n += 1;
    const k = i * 3;
    posicao.toArray(pos, k);
    if (velocidade) velocidade.toArray(vel, k);
    else vel.fill(0, k, k + 3);
    corTmp.set(c).toArray(cor, k);
    vida[i] = v;
    vidaMax[i] = v;
    tam0[i] = t[0];
    tam1[i] = t[1];
    alfa0[i] = a;
    empuxo[i] = subida;
    tamanho[i] = t[0];
    alfa[i] = 0;
  }

  function remover(i) {
    const u = n - 1;
    if (i !== u) {
      pos.copyWithin(i * 3, u * 3, u * 3 + 3);
      cor.copyWithin(i * 3, u * 3, u * 3 + 3);
      vel.copyWithin(i * 3, u * 3, u * 3 + 3);
      vida[i] = vida[u];
      vidaMax[i] = vidaMax[u];
      tam0[i] = tam0[u];
      tam1[i] = tam1[u];
      alfa0[i] = alfa0[u];
      empuxo[i] = empuxo[u];
      tamanho[i] = tamanho[u];
      alfa[i] = alfa[u];
    }
    n = u;
  }

  function atualizar(dt) {
    const arrasto = Math.exp(-2.2 * dt);
    for (let i = n - 1; i >= 0; i -= 1) {
      vida[i] -= dt;
      if (vida[i] <= 0) {
        remover(i);
        continue;
      }
      const k = i * 3;
      vel[k] *= arrasto;
      vel[k + 1] = vel[k + 1] * arrasto + empuxo[i] * dt;
      vel[k + 2] *= arrasto;
      pos[k] += vel[k] * dt;
      pos[k + 1] += vel[k + 1] * dt;
      pos[k + 2] += vel[k + 2] * dt;
      const t = 1 - vida[i] / vidaMax[i];
      // Cresce rápido no começo e desacelera; aparece em 8% da vida e some aos poucos.
      tamanho[i] = tam0[i] + (tam1[i] - tam0[i]) * (1 - (1 - t) * (1 - t));
      alfa[i] = alfa0[i] * Math.min(1, t / 0.08) * (1 - t);
    }
    geo.setDrawRange(0, n);
    for (const atributoDinamico of atributos) atributoDinamico.needsUpdate = true;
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
      cena.remove(pontos);
      geo.dispose();
      material.dispose();
    },
  };
}
