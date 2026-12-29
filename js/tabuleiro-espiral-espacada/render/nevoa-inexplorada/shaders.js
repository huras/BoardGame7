/**
 * GLSL da névoa de casas inexploradas.
 *
 * Idle: FBM com domain-warp + fluxo laminar.
 * Revelação: dissolve por ruído multi-escala (queima irregular),
 * misturando névoa procedural ↔ textura descoberta, com frente
 * ember/arcana na borda da máscara.
 */

export const NEVOA_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vMundo;
varying vec3 vNormalVisao;

void main() {
  vUv = uv;
  vec4 mundo = modelMatrix * vec4(position, 1.0);
  vMundo = mundo.xyz;
  vNormalVisao = normalize(mat3(modelViewMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * mundo;
}
`;

export const NEVOA_FRAG = /* glsl */ `
precision highp float;

uniform float uTempo;
uniform vec2 uOffset;
uniform float uSemente;
uniform float uRevelacao;
uniform float uEscurecer;
uniform float uDestino;
uniform float uBrilho;
uniform sampler2D uMapDescoberto;
uniform float uTemMapa;
uniform float uLarguraBorda;
uniform float uIntensidadeBorda;
uniform float uClaraoPosQueima;
uniform float uGanhoMapa;

varying vec2 vUv;
varying vec3 vMundo;
varying vec3 vNormalVisao;

/* ——— hash / value noise ——— */
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21) + uSemente);
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float valorRuido(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 5; i++) {
    v += a * valorRuido(p);
    p = m * p;
    a *= 0.5;
  }
  return v;
}

float suave(float e0, float e1, float x) {
  float t = clamp((x - e0) / max(1e-5, e1 - e0), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}

void main() {
  vec2 uv = vUv;
  vec2 base = uv * 3.2 + uOffset;

  float t = uTempo;
  vec2 fluxoA = vec2(t * 0.045, t * 0.028);
  vec2 fluxoB = vec2(-t * 0.033, t * 0.051);

  float warp = fbm(base * 0.85 + fluxoA);
  vec2 dominio = base + vec2(warp * 0.55, fbm(base.yx + fluxoB) * 0.55);

  float n1 = fbm(dominio);
  float n2 = fbm(dominio * 2.15 - fluxoA * 1.4);
  float n3 = fbm(dominio * 5.4 + fluxoB * 0.7 + n1);

  float veios = suave(0.42, 0.78, n1 * 0.65 + n2 * 0.35);
  float grao = n3 * 0.22;
  float onda = sin((n1 + n2) * 6.2831853 + t * 0.7) * 0.5 + 0.5;

  /* ——— névoa idle (carvão / veios frios) ——— */
  vec3 carvao = vec3(0.055, 0.058, 0.065);
  vec3 cinza = vec3(0.14, 0.15, 0.17);
  vec3 cinzaClaro = vec3(0.22, 0.235, 0.255);
  vec3 veiaFria = vec3(0.12, 0.16, 0.22);
  vec3 brasa = vec3(0.18, 0.14, 0.12);

  vec3 nevoa = mix(carvao, cinza, n1);
  nevoa = mix(nevoa, cinzaClaro, veios * 0.55);
  nevoa += veiaFria * pow(n2, 2.2) * 0.4;
  nevoa += brasa * pow(1.0 - n1, 3.0) * 0.12 * onda;
  nevoa += grao * 0.08;

  float bordaUv = length(uv - 0.5);
  float vinheta = 1.0 - suave(0.28, 0.72, bordaUv);
  nevoa *= mix(0.42, 1.0, vinheta);

  float fresnel = pow(
    1.0 - max(dot(normalize(vNormalVisao), vec3(0.0, 0.0, 1.0)), 0.0),
    2.0
  );
  nevoa += vec3(0.04, 0.05, 0.07) * fresnel * 0.65;

  vec3 ouro = vec3(0.55, 0.42, 0.22);
  nevoa = mix(nevoa, nevoa + ouro * 0.25, uDestino * 0.85);
  nevoa += vec3(0.08, 0.1, 0.14) * uBrilho * 0.35;
  nevoa *= mix(0.55, 1.0, clamp(uEscurecer, 0.0, 1.0));

  /* ——— máscara de queima multi-escala (irregular, tipo fogo/magia) ——— */
  float qA = fbm(dominio * 1.25 + uOffset * 0.7);
  float qB = fbm(dominio * 3.4 - fluxoA * 0.6 + 2.7);
  float qC = valorRuido(dominio * 9.5 + vec2(uSemente * 3.1, t * 0.08));
  float qD = valorRuido(dominio * 17.0 - fluxoB * 0.4);
  float mascara = qA * 0.48 + qB * 0.28 + qC * 0.16 + qD * 0.08;

  /* progressão com ease — começa em bolsões, termina limpando ilhas */
  float revelRaw = clamp(uRevelacao, 0.0, 1.0);
  float revel = revelRaw * revelRaw * (3.0 - 2.0 * revelRaw);
  float limiar = mix(-0.08, 1.12, revel);

  float meiaBorda = max(0.04, uLarguraBorda) * 0.5;
  /* 1 = ainda névoa, 0 = já descoberto */
  float fatorNevoa = suave(limiar - meiaBorda, limiar + meiaBorda, mascara);

  /* frente mágica: anel fino onde a máscara cruza o limiar */
  float distFrente = abs(mascara - limiar);
  float frente = 1.0 - suave(0.0, uLarguraBorda * 1.35, distFrente);
  frente *= suave(0.02, 0.12, revelRaw) * (1.0 - suave(0.88, 0.995, revelRaw));

  /* brasas quentes + filete arcano frio na mesma frente */
  vec3 ember = vec3(1.0, 0.42, 0.12);
  vec3 emberClaro = vec3(1.0, 0.78, 0.35);
  vec3 arcano = vec3(0.35, 0.72, 1.0);
  vec3 arcanoProfundo = vec3(0.55, 0.35, 0.95);
  float misturaMagia = suave(0.25, 0.75, n2) * 0.55 + onda * 0.25;
  vec3 corFrente = mix(
    mix(ember, emberClaro, onda),
    mix(arcano, arcanoProfundo, n3),
    misturaMagia
  );
  /* scintilação na frente */
  float faisca = pow(valorRuido(dominio * 22.0 + t * 1.8), 8.0);
  corFrente += vec3(1.0, 0.95, 0.85) * faisca * 0.85;

  /* textura descoberta sob a queima (sample já linear via SRGBColorSpace) */
  vec3 descoberta = cinzaClaro;
  if (uTemMapa > 0.5) {
    vec2 uvQueima = uv + (mascara - 0.5) * frente * 0.03;
    descoberta = texture2D(uMapDescoberto, uvQueima).rgb * uGanhoMapa;
  }

  /* clarão curto logo atrás da frente (cinzas ainda quentes) */
  float atrasFrente = suave(limiar - uLarguraBorda * 2.2, limiar - meiaBorda, mascara);
  atrasFrente *= (1.0 - fatorNevoa);
  descoberta += corFrente * atrasFrente * uClaraoPosQueima;

  vec3 cor = mix(descoberta, nevoa, fatorNevoa);
  cor += corFrente * frente * uIntensidadeBorda;

  /* no fim, garante blend limpo para a textura real */
  cor = mix(cor, descoberta, suave(0.92, 1.0, revelRaw) * (1.0 - fatorNevoa));

  gl_FragColor = vec4(cor, 1.0);
}
`;
