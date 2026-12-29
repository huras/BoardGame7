import * as THREE from "three";

/**
 * Mesma receita do anel das estações da caverna: mistura aditiva, cor HDR acima do limiar
 * do bloom e opacidade alta. O halo e os riscos horizontais nascem do bloom, como no totem.
 */
export const HOLOGRAMA = {
  brilho: 2.2,
  opacidade: 0.95,
};

const VERTICE = /* glsl */ `
  #include <common>
  #include <fog_pars_vertex>
  attribute vec3 corFeixe;
  attribute float fadeFeixe;
  varying vec3 vCor;
  varying float vFade;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vCor = corFeixe;
    vFade = fadeFeixe;
    vec4 mvPosition = vec4(position, 1.0);
    #ifdef USE_INSTANCING
      mvPosition = instanceMatrix * mvPosition;
    #endif
    mvPosition = modelViewMatrix * mvPosition;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const FRAGMENTO = /* glsl */ `
  #include <common>
  #include <fog_pars_fragment>
  uniform float uBrilho;
  uniform float uOpacidade;
  varying vec3 vCor;
  varying float vFade;
  varying vec2 vUv;
  void main() {
    // Corte transversal igual ao da partícula da caverna: miolo cheio e borda que some.
    float d = abs(vUv.y - 0.5) * 2.0;
    if (d >= 1.0) discard;
    float queda = 1.0 - d;
    queda *= queda;
    float ponta = smoothstep(0.0, 0.06, vUv.x) * (1.0 - smoothstep(0.9, 1.0, vUv.x));
    float a = queda * ponta * vFade;
    if (a < 0.01) discard;
    gl_FragColor = vec4(vCor * uBrilho, a * uOpacidade);
    #include <fog_fragment>
  }
`;

const EIXO_Y = new THREE.Vector3(0, 1, 0);
const EIXO_X = new THREE.Vector3(1, 0, 0);

/**
 * Material único das fitas: a cor e o fade vêm por instância.
 * toneMapped fica ligado como no totem; no alvo HDR do bloom o tone mapping não entra,
 * e no pátio (sem compositor) a curva do renderer segura o estouro.
 */
export function criarMaterialHolografico() {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uBrilho: { value: HOLOGRAMA.brilho },
        uOpacidade: { value: HOLOGRAMA.opacidade },
      },
    ]),
    vertexShader: VERTICE,
    fragmentShader: FRAGMENTO,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: true,
    fog: true,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
}

/**
 * Fita no plano da câmera: X local corre da origem ao destino, Y é a largura.
 * A geometria vai de x=0 a x=1 e de y=-0,5 a y=0,5.
 * @param {THREE.Vector3} origem
 * @param {THREE.Vector3} destino
 * @param {THREE.Vector3} cameraPos
 * @param {number} largura
 * @param {number} inicio metros a partir da origem
 * @param {number} comprimento
 * @param {THREE.Matrix4} matriz
 * @param {{
 *   dir: THREE.Vector3, pos: THREE.Vector3, vista: THREE.Vector3,
 *   lado: THREE.Vector3, normal: THREE.Vector3, eixo: THREE.Vector3,
 * }} tmp
 */
export function orientarFita(origem, destino, cameraPos, largura, inicio, comprimento, matriz, tmp) {
  tmp.dir.subVectors(destino, origem);
  const total = tmp.dir.length();
  if (total < 1e-4 || comprimento < 1e-4) return false;
  tmp.dir.multiplyScalar(1 / total);
  tmp.pos.copy(origem).addScaledVector(tmp.dir, inicio);
  tmp.vista.subVectors(cameraPos, tmp.pos);
  tmp.lado.crossVectors(tmp.vista, tmp.dir);
  if (tmp.lado.lengthSq() < 1e-8) {
    tmp.lado.crossVectors(Math.abs(tmp.dir.y) < 0.9 ? EIXO_Y : EIXO_X, tmp.dir);
  }
  tmp.lado.normalize();
  tmp.normal.crossVectors(tmp.dir, tmp.lado).normalize();
  if (tmp.normal.dot(tmp.vista) < 0) {
    tmp.lado.negate();
    tmp.normal.negate();
  }
  tmp.eixo.copy(tmp.dir).multiplyScalar(comprimento);
  tmp.lado.multiplyScalar(largura);
  matriz.makeBasis(tmp.eixo, tmp.lado, tmp.normal);
  matriz.setPosition(tmp.pos);
  return true;
}

export function criarTmpFita() {
  return {
    dir: new THREE.Vector3(),
    pos: new THREE.Vector3(),
    vista: new THREE.Vector3(),
    lado: new THREE.Vector3(),
    normal: new THREE.Vector3(),
    eixo: new THREE.Vector3(),
  };
}

/**
 * Pool de fitas holográficas. Cada tiro desenha duas fitas cruzadas no eixo do feixe:
 * uma fita só some quando a câmera fica de lado; o cruzamento mantém o brilho em qualquer ângulo.
 * A orientação acontece no desenho, com a câmera daquele passe.
 * @param {THREE.Scene} cena
 * @param {{
 *   nome: string,
 *   capacidade: number,
 *   vida: number,
 *   largura: number,
 *   renderOrder?: number,
 *   recolher?: number,
 *   estouro?: { duracao: number, escala: number },
 * }} config
 */
export function criarFitasHolograficas(cena, config) {
  const capacidade = config.capacidade;
  const instancias = capacidade * 2;
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.translate(0.5, 0, 0);
  const coresTiro = new Float32Array(capacidade * 3);
  const cores = new Float32Array(instancias * 3);
  const fades = new Float32Array(instancias);
  geo.setAttribute("corFeixe", new THREE.InstancedBufferAttribute(cores, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute("fadeFeixe", new THREE.InstancedBufferAttribute(fades, 1).setUsage(THREE.DynamicDrawUsage));

  const material = criarMaterialHolografico();
  const malha = new THREE.InstancedMesh(geo, material, instancias);
  malha.name = config.nome;
  malha.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  malha.count = 0;
  malha.frustumCulled = false;
  malha.renderOrder = config.renderOrder ?? 3;
  cena.add(malha);

  const de = new Float32Array(capacidade * 3);
  const ate = new Float32Array(capacidade * 3);
  const vida = new Float32Array(capacidade);
  let n = 0;

  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const cameraPos = new THREE.Vector3();
  const matriz = new THREE.Matrix4();
  const matrizCruz = new THREE.Matrix4();
  const tmp = criarTmpFita();
  const eixoCruz = new THREE.Vector3();
  const ladoCruz = new THREE.Vector3();
  const normalCruz = new THREE.Vector3();
  const cor = new THREE.Color();
  const cameraGuardada = new THREE.Vector3();
  let temCamera = false;

  function escreverTiro(i, cameraPosAtual) {
    const t = Math.max(0, vida[i] / config.vida);
    const idade = config.vida - vida[i];
    a.fromArray(de, i * 3);
    b.fromArray(ate, i * 3);
    const total = a.distanceTo(b);
    const recolher = config.recolher ?? 0;
    const inicio = total * recolher * (1 - t);
    const comprimento = total * (1 - recolher * (1 - t));
    let largura = config.largura * (0.45 + 0.55 * t);
    if (config.estouro) {
      const k = Math.max(0, 1 - idade / config.estouro.duracao);
      largura *= 1 + (config.estouro.escala - 1) * k;
    }
    const dist = cameraPosAtual.distanceTo(a);
    largura = Math.max(largura, dist * 0.0016);
    const base = i * 2;
    cores[base * 3] = cores[(base + 1) * 3] = coresTiro[i * 3];
    cores[base * 3 + 1] = cores[(base + 1) * 3 + 1] = coresTiro[i * 3 + 1];
    cores[base * 3 + 2] = cores[(base + 1) * 3 + 2] = coresTiro[i * 3 + 2];
    fades[base] = t;
    fades[base + 1] = t;
    if (!orientarFita(a, b, cameraPosAtual, largura, inicio, comprimento, matriz, tmp)) {
      matriz.makeScale(0, 0, 0);
      matrizCruz.makeScale(0, 0, 0);
    } else {
      // Puxa a fita para a câmera: no impacto ela não some dentro do chão nem da parede.
      tmp.pos.addScaledVector(tmp.normal, 0.045);
      matriz.setPosition(tmp.pos);
      eixoCruz.copy(tmp.eixo);
      ladoCruz.copy(tmp.normal).multiplyScalar(largura);
      normalCruz.copy(tmp.lado).normalize().negate();
      matrizCruz.makeBasis(eixoCruz, ladoCruz, normalCruz);
      matrizCruz.setPosition(tmp.pos);
    }
    malha.setMatrixAt(base, matriz);
    malha.setMatrixAt(base + 1, matrizCruz);
  }

  function desenhar(cameraPosAtual) {
    for (let i = 0; i < n; i += 1) escreverTiro(i, cameraPosAtual);
    malha.count = n * 2;
    malha.instanceMatrix.needsUpdate = true;
    geo.attributes.corFeixe.needsUpdate = true;
    geo.attributes.fadeFeixe.needsUpdate = true;
  }

  function disparar(origem, destino, corFeixe) {
    let i = n;
    if (n < capacidade) n += 1;
    else {
      i = 0;
      for (let k = 1; k < n; k += 1) if (vida[k] < vida[i]) i = k;
    }
    origem.toArray(de, i * 3);
    destino.toArray(ate, i * 3);
    cor.set(corFeixe).toArray(coresTiro, i * 3);
    vida[i] = config.vida;
    if (temCamera) desenhar(cameraGuardada);
    else malha.count = n * 2;
  }

  function atualizar(dt) {
    for (let i = n - 1; i >= 0; i -= 1) {
      vida[i] -= dt;
      if (vida[i] > 0) continue;
      const u = n - 1;
      if (i !== u) {
        de.copyWithin(i * 3, u * 3, u * 3 + 3);
        ate.copyWithin(i * 3, u * 3, u * 3 + 3);
        coresTiro.copyWithin(i * 3, u * 3, u * 3 + 3);
        vida[i] = vida[u];
      }
      n = u;
    }
    if (temCamera) desenhar(cameraGuardada);
    else malha.count = n * 2;
  }

  malha.onBeforeRender = (_renderer, _cena, camera) => {
    // Sombra e outros passes não podem girar a fita para outra câmera e apagar o tiro.
    if (!camera.isPerspectiveCamera) return;
    camera.getWorldPosition(cameraPos);
    cameraGuardada.copy(cameraPos);
    temCamera = true;
    desenhar(cameraPos);
  };

  return {
    disparar,
    atualizar,
    limpar() {
      n = 0;
      malha.count = 0;
    },
    liberar() {
      cena.remove(malha);
      malha.dispose();
      geo.dispose();
      material.dispose();
    },
  };
}
