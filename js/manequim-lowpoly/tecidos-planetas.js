/**
 * Tecidos das personagens dos planetas. Os desenhos são calculados no shader a partir da posição
 * de repouso da peça, então valem para qualquer malha sem UV.
 */
import * as THREE from "three";

const DECLARACOES = /* glsl */ `
varying vec3 vTecido;
uniform vec3 uDesenho;
uniform vec3 uBrilhoTecido;

float acasoTecido( vec3 p ) {
  p = fract( p * 0.3183099 + 0.1 );
  p *= 17.0;
  return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) );
}
float ruidoTecido( vec3 x ) {
  vec3 i = floor( x );
  vec3 f = fract( x );
  f = f * f * ( 3.0 - 2.0 * f );
  return mix(
    mix( mix( acasoTecido( i ), acasoTecido( i + vec3( 1, 0, 0 ) ), f.x ), mix( acasoTecido( i + vec3( 0, 1, 0 ) ), acasoTecido( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
    mix( mix( acasoTecido( i + vec3( 0, 0, 1 ) ), acasoTecido( i + vec3( 1, 0, 1 ) ), f.x ), mix( acasoTecido( i + vec3( 0, 1, 1 ) ), acasoTecido( i + vec3( 1, 1, 1 ) ), f.x ), f.y ),
    f.z );
}
float linhaTecido( float d, float largura ) {
  float aa = max( fwidth( d ), 1e-4 );
  return 1.0 - smoothstep( largura - aa, largura + aa, abs( d ) );
}
`;

/** Cada desenho escreve `desenho` (0 a 1) a partir de `p`, espelhado em X. */
const DESENHOS = {
  /* Ondas e anéis do biquíni da Terra. */
  ondas: /* glsl */ `
    vec3 q = p * 110.0;
    float n = ruidoTecido( q * 0.25 );
    float onda = sin( q.y * 1.4 + sin( q.x * 0.8 + n * 4.0 ) * 1.8 );
    float losango = abs( fract( q.x * 0.5 ) - 0.5 ) + abs( fract( q.y * 0.5 ) - 0.5 );
    desenho = smoothstep( 0.6, 0.95, onda ) * 0.45 + ( 1.0 - smoothstep( 0.12, 0.18, losango ) ) * 0.4;
  `,
  /* Arabescos dourados de Marte. */
  arabesco: /* glsl */ `
    vec3 q = p * 45.0;
    float n = ruidoTecido( q * 0.4 );
    float a = sin( q.x * 1.6 + n * 5.0 + sin( q.y * 1.1 ) * 2.0 );
    float b = sin( q.y * 1.8 + q.z * 1.4 + n * 4.0 );
    float fio = 1.0 - smoothstep( 0.04, 0.12, abs( a * b ) );
    desenho = fio * 0.75 * smoothstep( 0.25, 0.6, ruidoTecido( q * 0.3 + 4.0 ) );
    desenho = max( desenho, smoothstep( 0.82, 0.88, ruidoTecido( q * 2.5 ) ) * 0.6 );
  `,
  /* Faixas de Júpiter: listras onduladas. */
  faixas: /* glsl */ `
    float n = ruidoTecido( p * 14.0 );
    float f = sin( ( p.y + p.x * 0.6 ) * 60.0 + n * 5.0 );
    desenho = smoothstep( 0.3, 1.0, f ) * 0.3 + 0.15 * ruidoTecido( p * 60.0 );
  `,
  /* Brilho salpicado de estrelas. */
  estrelas: /* glsl */ `
    vec3 g = p * 180.0;
    vec3 c = floor( g );
    float s = acasoTecido( c );
    float ponto = 1.0 - smoothstep( 0.1, 0.3, length( fract( g ) - 0.5 ) );
    desenho = step( 0.93, s ) * ponto * 0.8 + 0.12 * ruidoTecido( p * 30.0 );
    brilhoTecido = step( 0.97, s ) * ponto * 0.5;
  `,
  /* Geada de Plutão: veios claros ramificados. */
  geada: /* glsl */ `
    vec3 q = vec3( p.x * 22.0, p.y * 11.0, p.z * 22.0 );
    q += ( ruidoTecido( q * 0.7 ) - 0.5 ) * 2.5;
    float n1 = ruidoTecido( q );
    float n2 = ruidoTecido( q * 2.1 + 7.0 );
    float n3 = ruidoTecido( q * 4.3 + 3.0 );
    float veio = 1.0 - smoothstep( 0.0, 0.025, abs( n1 - 0.5 ) );
    veio = max( veio, ( 1.0 - smoothstep( 0.0, 0.022, abs( n2 - 0.5 ) ) ) * 0.8 * smoothstep( 0.3, 0.55, n1 ) );
    veio = max( veio, ( 1.0 - smoothstep( 0.0, 0.02, abs( n3 - 0.5 ) ) ) * 0.45 * smoothstep( 0.4, 0.6, n2 ) );
    float ombro = smoothstep( 1.26, 1.35, p.y ) * ( 1.0 - smoothstep( 0.14, 0.24, abs( p.x ) ) );
    float centro = ( 1.0 - smoothstep( 0.0, 0.02 + 0.02 * n2, abs( p.x ) ) ) * smoothstep( 0.95, 1.15, p.y );
    desenho = clamp( veio * ( 0.55 + 0.7 * ruidoTecido( p * 5.0 ) ) + ombro * smoothstep( 0.4, 0.65, n2 ) * 0.8 + centro * 0.5, 0.0, 1.0 );
  `,
  /* Costuras laranja do traje de Mercúrio. */
  costuras: /* glsl */ `
    float x = abs( p.x );
    float y = p.y;
    float frente = step( 0.0, p.z );
    float l = 0.0;
    /* Linha do meio, na frente e nas costas. */
    l = max( l, linhaTecido( x, 0.0022 ) * step( 1.22, y ) );
    /* Ombros. */
    l = max( l, linhaTecido( y - ( 1.29 + 0.35 * ( x - 0.12 ) ), 0.0022 ) * step( 0.09, x ) * step( x, 0.19 ) );
    /* Linha contínua da cintura até a canela. */
    float corpo = mix( 0.085, 0.07, smoothstep( 0.9, 1.1, y ) ) + 0.025 * smoothstep( 0.6, 0.85, y ) * ( 1.0 - smoothstep( 0.88, 1.0, y ) );
    l = max( l, linhaTecido( x - corpo, 0.002 ) * step( y, 1.12 ) * step( 0.12, y ) * mix( 0.75, 1.0, frente ) );
    /* Braços, acompanhando a pose de repouso. */
    float braco = 0.15 + ( 1.3 - y ) * 0.42;
    l = max( l, linhaTecido( x - braco, 0.002 ) * step( 0.98, y ) * step( y, 1.28 ) * step( 0.15, x ) );
    desenho = l;
    brilhoTecido = l * 0.35;
    diffuseColor.rgb *= 0.9 + 0.2 * ruidoTecido( p * 20.0 );
  `,
  /* Cetim com leve variação. */
  cetim: /* glsl */ `
    desenho = 0.25 * ruidoTecido( vec3( p.x * 40.0, p.y * 8.0, p.z * 40.0 ) );
  `,
};

/**
 * Material de tecido com desenho procedural.
 * @param {number} cor
 * @param {{ desenho?: keyof typeof DESENHOS, corDesenho?: number, rugosidade?: number, metal?: number, opacidade?: number, brilho?: number }} [opcoes]
 */
export function criarTecido(cor, { desenho = "cetim", corDesenho = cor, rugosidade = 0.45, metal = 0.05, opacidade = 1, brilho = corDesenho } = {}) {
  const translucido = opacidade < 1;
  const material = new THREE.MeshStandardMaterial({
    color: cor,
    vertexColors: true,
    roughness: rugosidade,
    metalness: metal,
    side: THREE.DoubleSide,
    transparent: translucido,
    opacity: opacidade,
    depthWrite: !translucido,
  });
  const uniformes = {
    uDesenho: { value: new THREE.Color(corDesenho) },
    uBrilhoTecido: { value: new THREE.Color(brilho) },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniformes);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vTecido;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvTecido = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${DECLARACOES}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
float desenho = 0.0;
float brilhoTecido = 0.0;
{
  vec3 p = vTecido;
  ${DESENHOS[desenho]}
}
diffuseColor.rgb = mix( diffuseColor.rgb, uDesenho * vColor.rgb, clamp( desenho, 0.0, 1.0 ) );
${translucido ? "diffuseColor.a = clamp( diffuseColor.a + desenho * 0.35, 0.0, 1.0 );" : ""}`)
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += uBrilhoTecido * brilhoTecido;");
  };
  material.customProgramCacheKey = () => `tecido-planeta:${desenho}:${translucido}`;
  return material;
}

/** Metal de joias e frisos. */
export function criarMetal(cor, rugosidade = 0.3) {
  return new THREE.MeshStandardMaterial({ color: cor, vertexColors: true, roughness: rugosidade, metalness: 0.55, side: THREE.DoubleSide });
}

/** Gema colorida. */
export function criarGema(cor) {
  return new THREE.MeshStandardMaterial({ color: cor, vertexColors: true, roughness: 0.15, metalness: 0.2, emissive: cor, emissiveIntensity: 0.25, side: THREE.DoubleSide });
}
