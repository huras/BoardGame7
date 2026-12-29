import * as THREE from "three";
import { OSSO, POSE, REGIAO, PONTA_TOCHA_REPOUSO } from "./rig-pessoa.js";
import { CABECALHO_PESSOA } from "./shader-pessoa.js";

const f = (v) => Number(v).toFixed(4);
/** Tamanho do quadro da chama (largura, altura) em unidades do corpo; inclui a folga do halo. */
const QUADRO = { largura: 0.46, altura: 0.72, recuo: 0.1 };

/** Quadro da chama: x de -0,5 a 0,5 e y de 0 a 1 (a base fica na ponta da haste). */
export function criarGeometriaChamaTocha() {
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.translate(0, 0.5, 0);
  geo.deleteAttribute("normal");
  geo.deleteAttribute("uv");
  return geo;
}

/**
 * Chama da tocha com os mesmos atributos de instância do corpo: o vertex
 * shader refaz a pose e acha a ponta da haste pelo osso da mão esquerda, então
 * a chama acompanha corrida, salto, combate e coreografias. O quadro fica de pé
 * no mundo, virado para a câmera, e deita para trás quando a pessoa corre.
 * A cor sai pré-multiplicada pelo alfa; o halo vai com alfa 0 e só soma luz.
 */
export function criarMaterialChamaTocha(uTempo) {
  return new THREE.ShaderMaterial({
    uniforms: { uTempo, uNoite: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */ `
      ${CABECALHO_PESSOA}
      varying vec2 vQuadro;
      varying float vSemente;
      varying float vApagada;

      void main() {
        Pose pose = poseDaInstancia();
        int ip = int(aEstilo.x + 0.5);
        vec3 ponta = morfar(vec3(${f(PONTA_TOCHA_REPOUSO.x)}, ${f(PONTA_TOCHA_REPOUSO.y)}, ${f(PONTA_TOCHA_REPOUSO.z)}), ${REGIAO.RIGIDA}, ${OSSO.MAO_E});
        Junta mao = juntaDoOsso(pose, ${f(OSSO.MAO_E)}, aForma.z);
        mat4 mundo = modelMatrix * instanceMatrix;
        vec3 base = (mundo * vec4(mao.R * ponta + mao.t, 1.0)).xyz;
        float escala = length(mundo[0].xyz);

        float t = uTempo * 6.0 + aEstilo.z * 40.0;
        vec3 direita = vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]);
        direita = length(direita) > 1e-4 ? normalize(direita) : vec3(1.0, 0.0, 0.0);
        vec3 frente = mundo[2].xyz;
        frente.y = 0.0;
        frente = length(frente) > 1e-4 ? normalize(frente) : vec3(0.0, 0.0, 1.0);
        bool andando = ip == ${POSE.ANDAR} || ip == ${POSE.SALTO};
        float vento = andando ? 0.12 * min(aMarcha.y, 1.0) + 0.38 * clamp(aMarcha.y - 1.0, 0.0, 1.0) : 0.0;
        vec3 cima = normalize(vec3(0.0, 1.0, 0.0) - frente * vento + direita * 0.08 * sin(t * 0.7));

        vec3 p = base
          + direita * position.x * ${f(QUADRO.largura)} * escala
          + cima * (position.y * ${f(QUADRO.altura)} - ${f(QUADRO.recuo)}) * escala;
        vQuadro = position.xy;
        vSemente = aEstilo.z;
        vApagada = aTransicao.z;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        if (ip == ${POSE.VOAR}) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTempo;
      uniform float uNoite;
      varying vec2 vQuadro;
      varying float vSemente;
      varying float vApagada;

      float sorteio(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float ruido(vec2 p) {
        vec2 i = floor(p);
        vec2 u = fract(p);
        u = u * u * (3.0 - 2.0 * u);
        return mix(mix(sorteio(i), sorteio(i + vec2(1.0, 0.0)), u.x), mix(sorteio(i + vec2(0.0, 1.0)), sorteio(i + vec2(1.0, 1.0)), u.x), u.y);
      }

      void main() {
        float t = uTempo;
        float x = vQuadro.x * 2.0;
        float y = (vQuadro.y - 0.08) / 0.86;
        float sobe = clamp(y, 0.0, 1.0);
        float n = ruido(vec2(x * 2.2 + vSemente * 17.0, y * 3.0 - t * 3.0));
        float n2 = ruido(vec2(x * 5.0 - vSemente * 5.0, y * 7.0 - t * 5.5));

        float xs = x + (n - 0.5) * 0.7 * sobe * sobe;
        float largura = 0.4 * pow(sin(3.1416 * pow(sobe, 0.55)), 0.6) * (0.75 + 0.45 * n2 * sobe + 0.25 * (1.0 - sobe));
        float d = abs(xs) / max(largura, 1e-3);
        float topo = 1.0 - smoothstep(0.55, 1.0, y + (n - 0.5) * 0.45);
        float corpo = (1.0 - smoothstep(0.35, 1.0, d)) * smoothstep(0.0, 0.06, y) * topo;

        float calor = clamp((1.0 - d) * (1.0 - 0.85 * sobe) * 1.25, 0.0, 1.0);
        vec3 cor = mix(vec3(0.5, 0.05, 0.01), vec3(1.0, 0.3, 0.03), smoothstep(0.0, 0.35, calor));
        cor = mix(cor, vec3(1.0, 0.6, 0.16), smoothstep(0.35, 0.75, calor));
        cor = mix(cor, vec3(1.0, 0.82, 0.48), smoothstep(0.8, 1.0, calor) * 0.7);

        vec2 h = vec2(x * 0.9, (vQuadro.y - 0.3) * 1.5);
        float halo = exp(-dot(h, h) * 4.0) * (0.03 + 0.22 * uNoite);
        float tremor = 0.88 + 0.08 * sin(t * 13.0 + vSemente * 40.0) + 0.05 * sin(t * 29.0 + vSemente * 17.0);
        float vivo = 1.0 - vApagada;
        vec3 luz = (cor * corpo * (0.85 + 0.35 * uNoite) + vec3(1.0, 0.36, 0.08) * halo) * tremor * vivo;
        gl_FragColor = vec4(luz, corpo * 0.75 * vivo);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}
