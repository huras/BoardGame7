/** Planetas que flutuam sobre as personagens no cenário do espaço. */
import * as THREE from "three";

const RUIDO = /* glsl */ `
float acasoPlaneta( vec3 p ) {
  p = fract( p * 0.3183099 + 0.1 );
  p *= 17.0;
  return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) );
}
float ruidoPlaneta( vec3 x ) {
  vec3 i = floor( x );
  vec3 f = fract( x );
  f = f * f * ( 3.0 - 2.0 * f );
  return mix(
    mix( mix( acasoPlaneta( i ), acasoPlaneta( i + vec3( 1, 0, 0 ) ), f.x ), mix( acasoPlaneta( i + vec3( 0, 1, 0 ) ), acasoPlaneta( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
    mix( mix( acasoPlaneta( i + vec3( 0, 0, 1 ) ), acasoPlaneta( i + vec3( 1, 0, 1 ) ), f.x ), mix( acasoPlaneta( i + vec3( 0, 1, 1 ) ), acasoPlaneta( i + vec3( 1, 1, 1 ) ), f.x ), f.y ),
    f.z );
}
float fbmPlaneta( vec3 p ) {
  float s = 0.0;
  float a = 0.5;
  for ( int i = 0; i < 5; i ++ ) {
    s += a * ruidoPlaneta( p );
    p = p * 2.03 + 1.7;
    a *= 0.5;
  }
  return s;
}
`;

/** Superfície de cada tipo de planeta: escreve `cor` a partir de `p` (direção na esfera). */
const SUPERFICIES = {
  rochoso: /* glsl */ `
    float n = fbmPlaneta( p * 3.0 + uSemente );
    float c = ruidoPlaneta( p * 9.0 + uSemente );
    cor = mix( uA, uB, smoothstep( 0.3, 0.7, n ) );
    cor *= 0.8 + 0.35 * smoothstep( 0.35, 0.65, c );
    cor = mix( cor, uC, smoothstep( 0.62, 0.75, fbmPlaneta( p * 5.0 + uSemente + 3.0 ) ) * 0.6 );
  `,
  faixas: /* glsl */ `
    float n = fbmPlaneta( vec3( p.x * 2.0, p.y * 6.0, p.z * 2.0 ) + uSemente );
    float f = sin( p.y * uFaixas + n * 3.0 ) * 0.5 + 0.5;
    float g = sin( p.y * uFaixas * 2.3 + n * 4.0 ) * 0.5 + 0.5;
    cor = mix( uA, uB, smoothstep( 0.2, 0.8, f ) );
    cor = mix( cor, uC, smoothstep( 0.6, 1.0, g ) * 0.45 );
    float mancha = 1.0 - smoothstep( 0.0, 0.22, length( vec2( ( p.x - 0.3 ) * 0.7, ( p.y + 0.3 ) * 1.6 ) ) ) ;
    cor = mix( cor, uC * 0.8, mancha * step( 0.0, p.z ) * uMancha );
  `,
  terra: /* glsl */ `
    float n = fbmPlaneta( p * 2.2 + uSemente );
    float chao = smoothstep( 0.5, 0.54, n );
    cor = mix( uA, mix( uB, uC, smoothstep( 0.55, 0.7, n ) ), chao );
    float nuvem = smoothstep( 0.52, 0.7, fbmPlaneta( p * 3.5 + uSemente + 8.0 ) );
    cor = mix( cor, vec3( 0.95 ), nuvem * 0.8 );
    cor = mix( cor, vec3( 0.95 ), smoothstep( 0.82, 0.9, abs( p.y ) ) );
  `,
};

/** Aparência de cada planeta. */
export const PLANETAS_ESPACO = {
  mercurio: { raio: 0.26, tipo: "rochoso", a: 0x5e5a58, b: 0xa8a29c, c: 0x3a3634, brilho: 0xb0a8a0 },
  venus: { raio: 0.34, tipo: "faixas", a: 0xc8a46a, b: 0xf0dcae, c: 0xa87c48, faixas: 5, brilho: 0xf0d8a0 },
  terra: { raio: 0.36, tipo: "terra", a: 0x1c4aa0, b: 0x3e7a3a, c: 0x9a8a5a, brilho: 0x6aa8ff },
  marte: { raio: 0.3, tipo: "rochoso", a: 0x8a3018, b: 0xd06a3a, c: 0x4a1a10, brilho: 0xff8a5a },
  jupiter: { raio: 0.52, tipo: "faixas", a: 0xb07a50, b: 0xeed8b8, c: 0x8a4a2a, faixas: 14, mancha: 0.9, brilho: 0xe0b080 },
  saturno: { raio: 0.38, tipo: "faixas", a: 0xc8a468, b: 0xf0dcaa, c: 0xa88a58, faixas: 12, anel: 0xd8c090, brilho: 0xf0d8a0 },
  urano: { raio: 0.38, tipo: "faixas", a: 0x7cc8d8, b: 0xb0e8f0, c: 0x6ab0c8, faixas: 6, brilho: 0x90e0f0 },
  netuno: { raio: 0.38, tipo: "faixas", a: 0x1e3aa8, b: 0x4a6ae0, c: 0x8aa8ff, faixas: 8, mancha: 0.5, brilho: 0x5a80ff },
  plutao: { raio: 0.22, tipo: "rochoso", a: 0x8a6e58, b: 0xd8c0a8, c: 0x5a4034, brilho: 0xd8c8b8 },
};

function materialPlaneta(def, semente) {
  const material = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0 });
  const uniformes = {
    uA: { value: new THREE.Color(def.a) },
    uB: { value: new THREE.Color(def.b) },
    uC: { value: new THREE.Color(def.c) },
    uSemente: { value: semente },
    uFaixas: { value: def.faixas ?? 8 },
    uMancha: { value: def.mancha ?? 0 },
    uAtmosfera: { value: new THREE.Color(def.brilho) },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniformes);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vPlaneta;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvPlaneta = normalize( position );");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
varying vec3 vPlaneta;
uniform vec3 uA; uniform vec3 uB; uniform vec3 uC; uniform vec3 uAtmosfera;
uniform float uSemente; uniform float uFaixas; uniform float uMancha;
${RUIDO}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
vec3 p = normalize( vPlaneta );
vec3 cor = uA;
${SUPERFICIES[def.tipo]}
diffuseColor.rgb = cor;`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
float borda = 1.0 - max( dot( normalize( vViewPosition ), normal ), 0.0 );
totalEmissiveRadiance += cor * 0.18 + uAtmosfera * pow( borda, 3.0 ) * 0.6;`);
  };
  material.customProgramCacheKey = () => `planeta-espaco:${def.tipo}`;
  return material;
}

function anelDeSaturno(def, disposaveis) {
  const geo = new THREE.RingGeometry(def.raio * 1.35, def.raio * 2.1, 64, 1);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uCor: { value: new THREE.Color(def.anel) }, uRaios: { value: new THREE.Vector2(def.raio * 1.35, def.raio * 2.1) } },
    vertexShader: /* glsl */ `
      varying vec2 vP;
      void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uCor; uniform vec2 uRaios; varying vec2 vP;
      void main() {
        float t = ( length( vP ) - uRaios.x ) / ( uRaios.y - uRaios.x );
        float faixas = 0.6 + 0.4 * sin( t * 40.0 ) * sin( t * 13.0 );
        float falha = smoothstep( 0.02, 0.05, abs( t - 0.62 ) );
        float a = smoothstep( 0.0, 0.1, t ) * ( 1.0 - smoothstep( 0.85, 1.0, t ) ) * falha;
        gl_FragColor = vec4( uCor * faixas, a * 0.85 );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  disposaveis.push(geo, mat);
  const anel = new THREE.Mesh(geo, mat);
  anel.rotation.x = -Math.PI / 2 + 0.35;
  return anel;
}

/**
 * Planeta flutuante.
 * @param {keyof typeof PLANETAS_ESPACO} id
 * @param {number} semente
 * @param {{ dispose: () => void }[]} disposaveis
 */
export function criarPlanetaEspaco(id, semente, disposaveis) {
  const def = PLANETAS_ESPACO[id];
  const grupo = new THREE.Group();
  grupo.name = `astro-${id}`;
  const geo = new THREE.SphereGeometry(def.raio, 48, 32);
  const mat = materialPlaneta(def, semente);
  disposaveis.push(geo, mat);
  const esfera = new THREE.Mesh(geo, mat);
  grupo.add(esfera);
  if (def.anel) grupo.add(anelDeSaturno(def, disposaveis));
  grupo.rotation.z = id === "urano" ? 1.4 : 0.25;
  return { grupo, esfera, def };
}
