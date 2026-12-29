/** Vertex — ondas leves (sine / Gerstner suave) + normal analítica. */
export const VERT_AGUA = /* glsl */ `
uniform float uTime;
uniform float uAmp;
uniform float uScale;
uniform vec2 uFlow;

attribute float aShore; // 0 = interior, 1 = beira

varying vec3 vWorld;
varying vec3 vNormalW;
varying float vShore;
varying float vWave;
varying vec2 vXZ;

float onda(vec2 p, float t, vec2 dir, float freq, float speed, float amp) {
  float ph = dot(p, dir) * freq + t * speed;
  return sin(ph) * amp;
}

vec3 ondaGerstner(vec2 p, float t, vec2 dir, float freq, float speed, float amp, float steep) {
  float dlen = length(dir);
  vec2 d = dlen > 0.001 ? dir / dlen : vec2(1.0, 0.0);
  float ph = dot(p, d) * freq + t * speed;
  float s = sin(ph);
  float c = cos(ph);
  float qx = steep * amp * d.x * c;
  float qz = steep * amp * d.y * c;
  float qy = amp * s;
  return vec3(qx, qy, qz);
}

void main() {
  vShore = aShore;
  vec3 pos = position;
  vec2 xz = pos.xz;

  // Fluxo lento no padrão
  vec2 p = xz * uScale + uFlow * uTime * 0.15;

  vec3 g0 = ondaGerstner(p, uTime, vec2(1.0, 0.35), 2.4, 1.1, uAmp, 0.35);
  vec3 g1 = ondaGerstner(p, uTime, vec2(-0.55, 1.0), 3.1, 0.85, uAmp * 0.55, 0.4);
  vec3 g2 = ondaGerstner(p, uTime, vec2(0.4, -0.9), 1.7, 0.6, uAmp * 0.35, 0.25);
  float s3 = onda(p, uTime, vec2(0.9, 0.7), 5.5, 1.6, uAmp * 0.18);

  // Na beira congela o deslocamento XZ (evita fresta com o penhasco).
  float dampXZ = 1.0 - smoothstep(0.15, 0.85, aShore);
  float dampY = mix(1.0, 0.2, smoothstep(0.0, 0.9, aShore));
  pos.x += (g0.x + g1.x + g2.x) * dampXZ;
  pos.z += (g0.z + g1.z + g2.z) * dampXZ;
  pos.y += (g0.y + g1.y + g2.y + s3) * dampY;

  vWave = (g0.y + g1.y + g2.y + s3) / max(uAmp, 0.0001);

  // Normal aproximada por derivadas finitas no XZ
  float e = 0.08;
  float hL = onda(p + vec2(-e, 0.0), uTime, vec2(1.0, 0.35), 2.4, 1.1, uAmp)
    + onda(p + vec2(-e, 0.0), uTime, vec2(-0.55, 1.0), 3.1, 0.85, uAmp * 0.55);
  float hR = onda(p + vec2(e, 0.0), uTime, vec2(1.0, 0.35), 2.4, 1.1, uAmp)
    + onda(p + vec2(e, 0.0), uTime, vec2(-0.55, 1.0), 3.1, 0.85, uAmp * 0.55);
  float hD = onda(p + vec2(0.0, -e), uTime, vec2(1.0, 0.35), 2.4, 1.1, uAmp)
    + onda(p + vec2(0.0, -e), uTime, vec2(-0.55, 1.0), 3.1, 0.85, uAmp * 0.55);
  float hU = onda(p + vec2(0.0, e), uTime, vec2(1.0, 0.35), 2.4, 1.1, uAmp)
    + onda(p + vec2(0.0, e), uTime, vec2(-0.55, 1.0), 3.1, 0.85, uAmp * 0.55);
  vec3 n = normalize(vec3(hL - hR, 2.0 * e, hD - hU));

  vec4 world = modelMatrix * vec4(pos, 1.0);
  vWorld = world.xyz;
  vNormalW = normalize(mat3(modelMatrix) * n);
  vXZ = xz;

  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

/** Fragment — Voronoi cel, profundidade, foam, fresnel, sparkles. */
export const FRAG_AGUA = /* glsl */ `
uniform float uTime;
uniform vec3 uShallow;
uniform vec3 uDeep;
uniform vec3 uFoam;
uniform vec3 uSky;
uniform float uScale;
uniform vec2 uFlow;
uniform vec3 uSunDir;

varying vec3 vWorld;
varying vec3 vNormalW;
varying float vShore;
varying float vWave;
varying vec2 vXZ;

float hash21(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

vec2 hash22(vec2 p) {
  p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
  return fract(sin(p) * 43758.5453);
}

// Voronoi F1 e SmoothF1
vec2 voronoi(vec2 x) {
  vec2 n = floor(x);
  vec2 f = fract(x);
  float f1 = 8.0;
  float f2 = 8.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 o = hash22(n + g);
      o = 0.5 + 0.5 * sin(uTime * 0.7 + 6.2831 * o);
      vec2 r = g + o - f;
      float d = length(r);
      if (d < f1) {
        f2 = f1;
        f1 = d;
      } else if (d < f2) {
        f2 = d;
      }
    }
  }
  return vec2(f1, f2);
}

void main() {
  vec2 flowUv = vXZ * uScale * 1.8 + uFlow * uTime * 0.12;
  vec2 vo = voronoi(flowUv);
  float cells = clamp(vo.y - vo.x, 0.0, 1.0);
  // Arestas cel (anime)
  float celEdge = smoothstep(0.02, 0.12, cells) * (1.0 - smoothstep(0.14, 0.28, cells));

  // Profundidade fake: shore alto = raso
  float depth = clamp(1.0 - vShore, 0.0, 1.0);
  depth = mix(depth, depth * 0.65 + 0.2, 0.35);
  vec3 base = mix(uShallow, uDeep, depth);

  // Padrão Voronoi no albedo (leve)
  base = mix(base, base * 1.12, cells * 0.35);
  base = mix(base, base * 0.82 + uSky * 0.15, celEdge * 0.55);

  // Foam: só beira com terra (vShore) + cristas suaves — sem linha em costura água↔água
  float foamShore = smoothstep(0.45, 0.92, vShore);
  float foamCrest = smoothstep(0.55, 0.98, vWave) * (1.0 - depth * 0.55) * 0.35;
  float foamPulse = 0.88 + 0.12 * sin(uTime * 2.4 + vXZ.x * 3.2 + vXZ.y * 1.7);
  float foam = clamp(foamShore * 0.95 + foamCrest, 0.0, 1.0) * foamPulse;
  base = mix(base, uFoam, foam);

  // Fresnel → céu
  vec3 N = normalize(vNormalW);
  vec3 V = normalize(cameraPosition - vWorld);
  float fres = pow(1.0 - max(dot(N, V), 0.0), 2.8);
  base = mix(base, uSky, fres * 0.45 * (1.0 - foam * 0.5));

  // Specular duro (anime)
  vec3 L = normalize(uSunDir);
  vec3 H = normalize(L + V);
  float spec = pow(max(dot(N, H), 0.0), 96.0);
  base += vec3(1.0, 0.98, 0.92) * spec * 0.55;

  // Sparkles
  float sp = hash21(floor(vXZ * 28.0 + uTime * 1.5));
  if (sp > 0.97 && foam < 0.4) {
    base += vec3(0.85, 0.95, 1.0) * (sp - 0.97) * 18.0;
  }

  float alpha = mix(0.78, 0.92, depth);
  alpha = mix(alpha, 0.96, foam * 0.5);

  gl_FragColor = vec4(base, alpha);
}
`;
