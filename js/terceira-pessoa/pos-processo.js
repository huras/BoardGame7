import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";

/**
 * @typedef {{
 *   bloom: { forca: number, raio: number, limiar: number },
 *   grading?: { vinheta?: number, saturacao?: number, contraste?: number, sombras?: THREE.ColorRepresentation,
 *     luzes?: THREE.ColorRepresentation, grao?: number },
 * }} OpcoesPosProcesso
 *   bloom.limiar: luminância (HDR, antes do tone mapping) a partir da qual brilha
 *   grading: depois do tone mapping; sombras/luzes tingem as faixas escuras e claras
 */

const GRADING_PADRAO = { vinheta: 0.3, saturacao: 1, contraste: 1, sombras: 0x808080, luzes: 0x808080, grao: 0 };

/** Grading em espaço de exibição: tinge sombras e luzes, contraste, saturação, vinheta e grão. */
const SHADER_GRADING = {
  uniforms: {
    tDiffuse: { value: null },
    uVinheta: { value: 0 },
    uSaturacao: { value: 1 },
    uContraste: { value: 1 },
    uSombras: { value: new THREE.Color() },
    uLuzes: { value: new THREE.Color() },
    uGrao: { value: 0 },
    uTempo: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uVinheta;
    uniform float uSaturacao;
    uniform float uContraste;
    uniform vec3 uSombras;
    uniform vec3 uLuzes;
    uniform float uGrao;
    uniform float uTempo;
    varying vec2 vUv;

    float ruido(vec2 p) {
      return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      vec3 cor = texel.rgb;
      float luma = dot(cor, vec3(0.2126, 0.7152, 0.0722));
      // Tom dividido: 0.5 em cada canal é neutro.
      vec3 tom = mix(uSombras, uLuzes, smoothstep(0.0, 1.0, luma));
      cor = clamp(cor + (tom - 0.5) * 0.35 * (1.0 - abs(luma * 2.0 - 1.0) * 0.5), 0.0, 1.0);
      cor = (cor - 0.5) * uContraste + 0.5;
      cor = mix(vec3(dot(cor, vec3(0.2126, 0.7152, 0.0722))), cor, uSaturacao);
      vec2 centro = vUv - 0.5;
      cor *= 1.0 - uVinheta * smoothstep(0.25, 0.85, length(centro * vec2(1.15, 1.0)));
      cor += (ruido(vUv * 913.0 + uTempo) - 0.5) * uGrao;
      gl_FragColor = vec4(clamp(cor, 0.0, 1.0), texel.a);
    }
  `,
};

/**
 * Saneamento do HDR antes do bloom: um único pixel NaN/infinito (luz colada numa superfície,
 * estouro do half float) vira, pelo desfoque do bloom, a tela inteira sem imagem.
 */
const SHADER_SANEAR = {
  uniforms: {
    tDiffuse: { value: null },
    uTeto: { value: 2000 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTeto;
    varying vec2 vUv;

    bool invalido(float v) {
      return !(v == v) || abs(v) > 1.0e30;
    }

    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      if (invalido(c.r) || invalido(c.g) || invalido(c.b) || invalido(c.a)) c = vec4(0.0, 0.0, 0.0, 1.0);
      gl_FragColor = vec4(min(c.rgb, vec3(uTeto)), c.a);
    }
  `,
};

/**
 * Pós-processamento por mapa: sem opções, desenha direto (como antes); com opções, passa pelo
 * compositor com MSAA, bloom HDR, tone mapping/sRGB (OutputPass) e grading.
 * @param {THREE.WebGLRenderer} renderer
 * @param {THREE.Scene} cena
 * @param {THREE.Camera} camera
 */
export function criarPosProcesso(renderer, cena, camera) {
  /** @type {EffectComposer | null} */
  let compositor = null;
  /** @type {UnrealBloomPass | null} */
  let bloom = null;
  /** @type {ShaderPass | null} */
  let grading = null;
  const tamanho = new THREE.Vector2(1, 1);
  let tempo = 0;

  function montar() {
    const alvo = new THREE.WebGLRenderTarget(tamanho.x, tamanho.y, { type: THREE.HalfFloatType, samples: 4 });
    compositor = new EffectComposer(renderer, alvo);
    compositor.setPixelRatio(renderer.getPixelRatio());
    compositor.setSize(tamanho.x, tamanho.y);
    compositor.addPass(new RenderPass(cena, camera));
    compositor.addPass(new ShaderPass(SHADER_SANEAR));
    bloom = new UnrealBloomPass(new THREE.Vector2(tamanho.x, tamanho.y), 1, 0.5, 1);
    compositor.addPass(bloom);
    compositor.addPass(new OutputPass());
    grading = new ShaderPass(SHADER_GRADING);
    compositor.addPass(grading);
  }

  function desmontar() {
    if (!compositor) return;
    for (const passe of compositor.passes) passe.dispose?.();
    compositor.dispose();
    compositor = null;
    bloom = null;
    grading = null;
  }

  /** @type {OpcoesPosProcesso | null} */
  let opcoesAtuais = null;

  /** @param {OpcoesPosProcesso | null | undefined} opcoes */
  function configurar(opcoes) {
    opcoesAtuais = opcoes ?? null;
    if (!opcoes) {
      desmontar();
      return;
    }
    if (!compositor) montar();
    bloom.strength = opcoes.bloom.forca;
    bloom.radius = opcoes.bloom.raio;
    bloom.threshold = opcoes.bloom.limiar;
    aplicarGrading(opcoes.grading);
  }

  /** O mapa pode mudar o grading com o jogo rodando (zonas): relido a cada quadro. */
  function aplicarGrading(opcoesGrading) {
    const g = { ...GRADING_PADRAO, ...opcoesGrading };
    const u = grading.uniforms;
    u.uVinheta.value = g.vinheta;
    u.uSaturacao.value = g.saturacao;
    u.uContraste.value = g.contraste;
    u.uSombras.value.set(g.sombras);
    u.uLuzes.value.set(g.luzes);
    u.uGrao.value = g.grao;
  }

  function redimensionar(largura, altura) {
    tamanho.set(largura, altura);
    if (!compositor) return;
    compositor.setPixelRatio(renderer.getPixelRatio());
    compositor.setSize(largura, altura);
  }

  function renderizar(dt = 0) {
    if (!compositor) {
      renderer.render(cena, camera);
      return;
    }
    tempo = (tempo + dt) % 1000;
    if (opcoesAtuais?.grading) aplicarGrading(opcoesAtuais.grading);
    grading.uniforms.uTempo.value = tempo;
    compositor.render(dt);
  }

  return {
    configurar,
    redimensionar,
    renderizar,
    get ativo() {
      return compositor !== null;
    },
    liberar: desmontar,
  };
}
