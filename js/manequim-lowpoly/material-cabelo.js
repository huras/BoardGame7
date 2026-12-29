import * as THREE from "three";

/**
 * Ajustes do cabelo pintado:
 * - raiz: quanto a raiz escurece (0..1) e até onde vai o degradê (fração da mecha);
 * - tinta: linhas escuras entre as listras de fios;
 * - brilho: anel de luz anisotrópico (Kajiya-Kay) ao longo do fio, serrilhado por listra.
 */
const CONFIG = {
  raiz: 0.45,
  alcanceRaiz: 0.45,
  tinta: 0.55,
  brilho: 0.3,
  corBrilho: new THREE.Color(1, 0.94, 0.86),
  expoente: 320,
  deslocamento: 0.08,
  serrilha: 0.35,
  nitidez: 0.8,
  secundario: 0.15,
};

const VERTICE_DECLARACOES = /* glsl */ `
attribute vec3 fio;
attribute vec3 tangenteFio;
varying vec3 vFio;
varying vec3 vTangenteFio;
`;

const VERTICE_CORPO = /* glsl */ `
vFio = fio;
vec3 tangenteObjeto = tangenteFio;
#ifdef USE_SKINNING
  tangenteObjeto = ( skinMatrix * vec4( tangenteFio, 0.0 ) ).xyz;
#endif
vTangenteFio = normalize( ( modelViewMatrix * vec4( tangenteObjeto, 0.0 ) ).xyz );
`;

const FRAGMENTO_DECLARACOES = /* glsl */ `
varying vec3 vFio;
varying vec3 vTangenteFio;
uniform float uRaiz;
uniform float uAlcanceRaiz;
uniform float uTinta;
uniform float uBrilho;
uniform vec3 uCorBrilho;
uniform float uExpoente;
uniform float uDeslocamento;
uniform float uSerrilha;
uniform float uNitidez;
uniform float uSecundario;

float sortearFio( float n ) {
  return fract( sin( n * 91.345 + 47.0 ) * 43758.5453 );
}

/** A semente chega interpolada com ruído de ponto flutuante: arredonda antes do sorteio. */
float sementeFio() {
  return floor( vFio.z * 97.0 + 0.5 );
}

float loboFio( vec3 t, vec3 h, float expoente ) {
  float c = dot( t, h );
  return pow( sqrt( max( 0.0, 1.0 - c * c ) ), expoente );
}
`;

/** Cor base: raiz escura, fios finos e linhas de tinta entre as listras. */
const FRAGMENTO_COR = /* glsl */ `
float acasoListra = sortearFio( floor( vFio.x ) + sementeFio() * 0.61 );
diffuseColor.rgb *= mix( 1.0 - uRaiz, 1.0, smoothstep( 0.0, uAlcanceRaiz, vFio.y ) );
float fiosFinos = sin( vFio.x * 18.85 + acasoListra * 6.2832 ) * 0.5 + 0.5;
diffuseColor.rgb *= 0.86 + 0.14 * fiosFinos;
float distanciaLinha = 0.5 - abs( fract( vFio.x ) - 0.5 );
float larguraLinha = ( 0.05 + 0.05 * acasoListra ) * ( 1.0 - 0.6 * vFio.y );
float suavidadeLinha = max( fwidth( vFio.x ) * 1.2, 1e-3 );
float tintaFio = ( 1.0 - smoothstep( larguraLinha, larguraLinha + suavidadeLinha, distanciaLinha ) )
  * smoothstep( 0.03, 0.2, vFio.y );
diffuseColor.rgb *= 1.0 - uTinta * tintaFio;
`;

/**
 * Brilho de fio por luz direcional. A sombra vem da razão entre o difuso direto calculado
 * (já com sombra) e o difuso esperado sem sombra, para o anel não acender dentro da sombra.
 */
const FRAGMENTO_BRILHO = /* glsl */ `
#if NUM_DIR_LIGHTS > 0
{
  vec3 olho = normalize( vViewPosition );
  vec3 tangente = normalize( vTangenteFio );
  float serrilhaListra = ( sortearFio( floor( vFio.x * 2.0 ) + sementeFio() * 1.37 ) - 0.5 ) * uSerrilha;
  vec3 tangente1 = normalize( tangente + normal * ( uDeslocamento + serrilhaListra ) );
  vec3 tangente2 = normalize( tangente + normal * ( uDeslocamento + serrilhaListra - 0.3 ) );
  vec3 brilhoFio = vec3( 0.0 );
  vec3 luzSemSombra = vec3( 0.0 );
  for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
    vec3 direcaoLuz = directionalLights[ i ].direction;
    vec3 meio = normalize( direcaoLuz + olho );
    float nl = saturate( dot( normal, direcaoLuz ) );
    luzSemSombra += directionalLights[ i ].color * nl;
    float lobo1 = loboFio( tangente1, meio, uExpoente );
    lobo1 = mix( lobo1, smoothstep( 0.3, 0.5, lobo1 ), uNitidez );
    float lobo2 = loboFio( tangente2, meio, uExpoente * 0.25 ) * uSecundario;
    brilhoFio += directionalLights[ i ].color * smoothstep( 0.0, 0.3, nl )
      * ( lobo1 * uCorBrilho + lobo2 * diffuseColor.rgb * 2.0 );
  }
  vec3 difusoSemSombra = luzSemSombra * material.diffuseColor * RECIPROCAL_PI;
  float fatorSombra = smoothstep( 0.35, 0.85, dot( reflectedLight.directDiffuse, vec3( 1.0 ) )
    / max( dot( difusoSemSombra, vec3( 1.0 ) ), 1e-4 ) );
  outgoingLight += brilhoFio * uBrilho * fatorSombra * ( 1.0 - 0.85 * tintaFio );
}
#endif
`;

/**
 * Material de cabelo estilo pintado à mão sobre o MeshStandardMaterial. Pede os atributos
 * `fio` e `tangenteFio` gerados por malhaDeAneis com a opção `fios`.
 */
export function criarMaterialCabelo() {
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.62,
    metalness: 0,
    side: THREE.DoubleSide,
    shadowSide: THREE.BackSide,
  });
  const uniformes = {
    uRaiz: { value: CONFIG.raiz },
    uAlcanceRaiz: { value: CONFIG.alcanceRaiz },
    uTinta: { value: CONFIG.tinta },
    uBrilho: { value: CONFIG.brilho },
    uCorBrilho: { value: CONFIG.corBrilho.clone() },
    uExpoente: { value: CONFIG.expoente },
    uDeslocamento: { value: CONFIG.deslocamento },
    uSerrilha: { value: CONFIG.serrilha },
    uNitidez: { value: CONFIG.nitidez },
    uSecundario: { value: CONFIG.secundario },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniformes);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${VERTICE_DECLARACOES}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${VERTICE_CORPO}`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${FRAGMENTO_DECLARACOES}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${FRAGMENTO_COR}`)
      .replace("#include <opaque_fragment>", `${FRAGMENTO_BRILHO}\n#include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => "cabelo-pintado";
  material.userData.uniformes = uniformes;
  return material;
}
