import * as THREE from "three";
import { criarSorteio } from "../../../manequim-lowpoly/geometria.js";

/**
 * Ambiente da fábrica à noite: luar entrando pelas claraboias (direcional com sombra que segue
 * o personagem), hemisfério frio, céu com estrelas no pátio, neblina de fumaça, feixes de luz
 * volumétricos falsos e a configuração de pós-processamento do mapa.
 */

const COR_NEBLINA = 0x0f141b;

const LUZ = {
  /** Direção de onde vem o luar (já normalizada no uso) e distância da câmera de sombra. */
  direcao: new THREE.Vector3(-0.35, 1, 0.22),
  distancia: 26,
  intensidade: 2.1,
  cor: 0xb9cdf0,
  meiaSombra: 16,
  hemisferio: { ceu: 0x6c84a8, chao: 0x2a2218, intensidade: 1.05 },
};

/**
 * Ambiente no laboratório subterrâneo: sem luar, hemisfério baixo e frio, neblina escura mais densa
 * e exposição um pouco maior (quem ilumina são as luzes do próprio laboratório).
 */
const LAB = {
  lua: 0.03,
  hemisferio: { ceu: 0x8fa3bd, chao: 0x0b0e12, intensidade: 0.3 },
  neblina: { cor: 0x04070b, densidade: 0.02 },
  exposicao: 0.95,
  reflexo: 0.3,
};

/** Feixes das claraboias do salão: base no telhado, comprimento até perto do chão. */
const FEIXES = {
  claraboias: [-14, -6, 2, 10].flatMap((x) => [[x, -5], [x, 5]]),
  topo: 13.9,
  comprimento: 13.4,
  raio: [1.2, 2.4],
  /** Inclinação seguindo o luar (o feixe "cai" na direção da luz). */
  inclinacao: new THREE.Vector3(0.35, 0, -0.22),
};

const SHADER_FEIXE = {
  vertexShader: /* glsl */ `
    varying vec3 vNormalVista;
    varying vec3 vPosVista;
    varying float vAltura;
    void main() {
      vAltura = uv.y;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vPosVista = mv.xyz;
      vNormalVista = normalize(normalMatrix * normal);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uCor;
    uniform float uIntensidade;
    uniform float uTempo;
    varying vec3 vNormalVista;
    varying vec3 vPosVista;
    varying float vAltura;

    float ruido(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      float a = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5453);
      float b = fract(sin(dot(i + vec2(1.0, 0.0), vec2(127.1, 311.7))) * 43758.5453);
      float c = fract(sin(dot(i + vec2(0.0, 1.0), vec2(127.1, 311.7))) * 43758.5453);
      float d = fract(sin(dot(i + vec2(1.0, 1.0), vec2(127.1, 311.7))) * 43758.5453);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
    }

    void main() {
      // Borda some (silhueta do cilindro), base some (o feixe se dissolve na neblina perto do chão).
      float frente = abs(dot(normalize(vNormalVista), normalize(-vPosVista)));
      float borda = pow(frente, 2.2);
      float altura = smoothstep(0.0, 0.55, vAltura) * (0.55 + 0.45 * vAltura);
      float poeira = 0.65 + 0.35 * ruido(vec2(gl_FragCoord.x * 0.01 + uTempo * 0.05, vAltura * 6.0 - uTempo * 0.12));
      // Perto da câmera some, para não virar uma parede de luz na cara.
      float perto = smoothstep(1.0, 5.0, -vPosVista.z);
      gl_FragColor = vec4(uCor * uIntensidade * borda * altura * poeira * perto, 1.0);
    }
  `,
};

function criarCeu(disposaveis) {
  const geo = new THREE.SphereGeometry(160, 32, 16);
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { uTopo: { value: new THREE.Color(0x05070d) }, uHorizonte: { value: new THREE.Color(0x1b2433) } },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTopo;
      uniform vec3 uHorizonte;
      varying vec3 vDir;
      void main() {
        float t = pow(clamp(vDir.y, 0.0, 1.0), 0.45);
        gl_FragColor = vec4(mix(uHorizonte, uTopo, t), 1.0);
      }
    `,
  });
  const ceu = new THREE.Mesh(geo, material);
  ceu.renderOrder = -10;
  ceu.frustumCulled = false;

  const sorteio = criarSorteio(9);
  const quantidade = 1400;
  const pos = new Float32Array(quantidade * 3);
  for (let i = 0; i < quantidade; i += 1) {
    const u = sorteio() * Math.PI * 2;
    const v = Math.acos(1 - sorteio() * 0.95);
    pos[i * 3] = Math.sin(v) * Math.cos(u) * 150;
    pos[i * 3 + 1] = Math.cos(v) * 150;
    pos[i * 3 + 2] = Math.sin(v) * Math.sin(u) * 150;
  }
  const geoEstrelas = new THREE.BufferGeometry();
  geoEstrelas.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const materialEstrelas = new THREE.PointsMaterial({ color: 0xcfdcff, size: 1.6, sizeAttenuation: false, fog: false, depthWrite: false });
  const estrelas = new THREE.Points(geoEstrelas, materialEstrelas);
  estrelas.renderOrder = -9;
  estrelas.frustumCulled = false;
  disposaveis.push(geo, material, geoEstrelas, materialEstrelas);
  return [ceu, estrelas];
}

function criarFeixes(disposaveis) {
  const grupo = new THREE.Group();
  grupo.name = "feixes-claraboias";
  const [rTopo, rBase] = FEIXES.raio;
  const geo = new THREE.CylinderGeometry(rTopo, rBase, FEIXES.comprimento, 24, 1, true);
  // uv.y: 1 no topo (claraboia), 0 na base.
  geo.translate(0, -FEIXES.comprimento / 2, 0);
  const material = new THREE.ShaderMaterial({
    ...SHADER_FEIXE,
    uniforms: { uCor: { value: new THREE.Color(0x9fb8e0) }, uIntensidade: { value: 0.09 }, uTempo: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
  });
  disposaveis.push(geo, material);
  const inclinar = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, -1, 0),
    new THREE.Vector3(0, -1, 0).add(FEIXES.inclinacao).normalize(),
  );
  for (const [x, z] of FEIXES.claraboias) {
    const feixe = new THREE.Mesh(geo, material);
    feixe.position.set(x, FEIXES.topo, z);
    feixe.quaternion.copy(inclinar);
    feixe.renderOrder = 5;
    grupo.add(feixe);
  }
  return { grupo, material };
}

/**
 * @param {{ grupo: THREE.Group, materiais: Record<string, THREE.Material>, reflexo: THREE.Texture }} opcoes
 */
export function criarAmbienteFabrica({ grupo, reflexo }) {
  const disposaveis = [];

  const lua = new THREE.DirectionalLight(LUZ.cor, LUZ.intensidade);
  lua.castShadow = true;
  lua.shadow.mapSize.set(2048, 2048);
  lua.shadow.camera.near = 1;
  lua.shadow.camera.far = LUZ.distancia * 2.2;
  for (const lado of ["left", "bottom"]) lua.shadow.camera[lado] = -LUZ.meiaSombra;
  for (const lado of ["right", "top"]) lua.shadow.camera[lado] = LUZ.meiaSombra;
  lua.shadow.bias = -0.0005;
  lua.shadow.normalBias = 0.03;
  const desvio = LUZ.direcao.clone().normalize().multiplyScalar(LUZ.distancia);
  const { ceu: corCeu, chao: corChao, intensidade } = LUZ.hemisferio;
  const hemisferio = new THREE.HemisphereLight(corCeu, corChao, intensidade);
  grupo.add(lua, lua.target, hemisferio);
  disposaveis.push(lua);

  grupo.add(...criarCeu(disposaveis));
  const feixes = criarFeixes(disposaveis);
  grupo.add(feixes.grupo);

  const texelSombra = (LUZ.meiaSombra * 2) / 2048;
  /** Sombra presa à grade de texels: não tremula quando o personagem anda. */
  function seguirSombra(alvo) {
    const x = Math.round(alvo.x / texelSombra) * texelSombra;
    const z = Math.round(alvo.z / texelSombra) * texelSombra;
    lua.target.position.set(x, 0, z);
    lua.position.set(x, 0, z).add(desvio);
  }

  let tempo = 0;
  function atualizar(dt) {
    tempo += dt;
    feixes.material.uniforms.uTempo.value = tempo;
  }

  const configuracao = {
    fundo: new THREE.Color(COR_NEBLINA),
    neblina: { tipo: "exponencial", cor: COR_NEBLINA, densidade: 0.0125 },
    exposicao: 1.05,
    reflexo,
    intensidadeReflexo: 0.55,
  };
  const cores = {
    neblina: [new THREE.Color(COR_NEBLINA), new THREE.Color(LAB.neblina.cor)],
    ceu: [new THREE.Color(corCeu), new THREE.Color(LAB.hemisferio.ceu)],
    chao: [new THREE.Color(corChao), new THREE.Color(LAB.hemisferio.chao)],
  };
  const intensidadeFeixes = feixes.material.uniforms.uIntensidade.value;
  let zona = 0;

  /**
   * Mistura fábrica (0) e laboratório (1): luar, hemisfério, neblina, fundo, exposição e reflexo.
   * Mexe na neblina e no fundo que já estão na cena (sem recriar nada nem recompilar shader).
   * @param {number} fator
   * @param {THREE.WebGLRenderer} renderer
   */
  function definirZona(fator, renderer) {
    if (fator === zona || (Math.abs(fator - zona) < 0.002 && fator > 0 && fator < 1)) return;
    zona = fator;
    const lerp = THREE.MathUtils.lerp;
    lua.intensity = lerp(LUZ.intensidade, LAB.lua, fator);
    hemisferio.intensity = lerp(intensidade, LAB.hemisferio.intensidade, fator);
    hemisferio.color.lerpColors(cores.ceu[0], cores.ceu[1], fator);
    hemisferio.groundColor.lerpColors(cores.chao[0], cores.chao[1], fator);
    feixes.material.uniforms.uIntensidade.value = intensidadeFeixes * (1 - fator);
    feixes.grupo.visible = fator < 0.99;
    configuracao.fundo.lerpColors(cores.neblina[0], cores.neblina[1], fator);
    const cena = grupo.parent;
    if (cena?.fog?.isFogExp2) {
      cena.fog.color.copy(configuracao.fundo);
      cena.fog.density = lerp(configuracao.neblina.densidade, LAB.neblina.densidade, fator);
    }
    if (cena) cena.environmentIntensity = lerp(configuracao.intensidadeReflexo, LAB.reflexo, fator);
    renderer.toneMappingExposure = lerp(configuracao.exposicao, LAB.exposicao, fator);
  }

  return {
    configuracao: {
      ...configuracao,
      posProcesso: {
        bloom: { forca: 0.85, raio: 0.55, limiar: 1.4 },
        grading: { vinheta: 0.42, saturacao: 1.08, contraste: 1.06, sombras: 0x6f8296, luzes: 0x9a8670, grao: 0.025 },
      },
    },
    seguirSombra,
    atualizar,
    definirZona,
    liberar() {
      for (const d of disposaveis) d.dispose();
    },
  };
}
