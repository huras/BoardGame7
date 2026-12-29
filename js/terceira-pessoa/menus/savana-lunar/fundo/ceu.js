import * as THREE from "three";
import { PALETA } from "../materiais/paleta.js";

const GLSL_CEU = /* glsl */ `
  uniform vec3 uCeuTopo, uCeuMeio, uCeuHorizonte, uNuvemSombra, uNuvemLuz;
  vec3 gradienteCeu(vec3 d) {
    float y = max(d.y, 0.0);
    vec3 c = mix(uCeuHorizonte, uCeuMeio, smoothstep(0.0, 0.1, y));
    c = mix(c, uCeuTopo, smoothstep(0.08, 0.35, y));
    float s = max(dot(d, uDirLua), 0.0);
    c += uCorLua * vec3(0.6, 0.65, 1.0) * (pow(s, 20.0) * 0.04 + pow(s, 200.0) * 0.15 + pow(s, 900.0) * 0.35);
    return c;
  }
`;

/** Céu estrelado com lua cheia e nuvens iluminadas por ela. */
export function criarCeu({ cena, renderer, atmosfera, texturas }) {
  const cor = (c) => ({ value: new THREE.Color(c) });
  const uniformes = {
    ...atmosfera.uniformes,
    uCeuTopo: cor(PALETA.ceuTopo),
    uCeuMeio: cor(PALETA.ceuMeio),
    uCeuHorizonte: cor(PALETA.ceuHorizonte),
    uNuvemSombra: cor(PALETA.nuvemSombra),
    uNuvemLuz: cor(PALETA.nuvemLuz),
    tRuido: { value: texturas.ruido },
    tLua: { value: texturas.lua },
  };
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    uniforms: uniformes,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */ `
      ${atmosfera.GLSL}
      ${GLSL_CEU}
      uniform sampler2D tRuido, tLua;
      varying vec3 vDir;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

      float estrelas(vec2 p, float escala) {
        vec2 g = p * escala;
        vec2 id = floor(g);
        vec2 f = fract(g) - 0.5;
        float h = hash(id);
        if (h < 0.93) return 0.0;
        vec2 o = vec2(hash(id + 1.3), hash(id + 7.1)) - 0.5;
        float d = length(f - o * 0.6);
        float brilho = (h - 0.93) / 0.07;
        float pisca = 0.7 + 0.3 * sin(uTempo * (1.0 + h * 3.0) + h * 90.0);
        return (1.0 - smoothstep(0.0, 0.12, d)) * brilho * pisca;
      }

      float sino(float x) { return exp(-x * x); }

      float densidadeNuvem(vec2 uv) {
        vec2 w = texture2D(tRuido, uv * 0.5 + 0.4).rg - 0.5;
        vec2 q = uv + w * 0.04;
        vec4 a = texture2D(tRuido, q);
        vec4 b = texture2D(tRuido, q * 2.3 + 0.17);
        vec4 e = texture2D(tRuido, q * 5.7 + 0.61);
        // Bolhas arredondadas para as nuvens ganharem volume.
        float bolha = 1.0 - abs(b.g * 2.0 - 1.0);
        float fina = 1.0 - abs(e.b * 2.0 - 1.0);
        return (a.r * 0.6 + a.a * 0.15 + bolha * 0.17 + fina * 0.08 - 0.55) * 2.2 + 0.45;
      }

      void main() {
        vec3 d = normalize(vDir);
        vec3 c = gradienteCeu(d);
        vec2 ceu = vec2(atan(d.x, -d.z), asin(clamp(d.y, -1.0, 1.0)));
        if (d.y > 0.0) {
          float s = max(dot(d, uDirLua), 0.0);
          float e = estrelas(ceu, 90.0) * 2.5 + estrelas(ceu + 3.1, 170.0) * 1.2;
          c += vec3(0.8, 0.85, 1.0) * e * smoothstep(0.02, 0.12, d.y) * (1.0 - smoothstep(0.97, 0.995, s));

          // Lua projetada num plano tangente.
          vec3 dirX = normalize(cross(vec3(0.0, 1.0, 0.0), uDirLua));
          vec3 dirY = cross(uDirLua, dirX);
          vec2 pl = vec2(dot(d, dirX), dot(d, dirY)) / max(dot(d, uDirLua), 1e-3);
          float raioLua = 0.052;
          vec2 uvL = pl / (raioLua * 2.0) + 0.5;
          if (s > 0.9 && all(greaterThan(uvL, vec2(0.0))) && all(lessThan(uvL, vec2(1.0)))) {
            vec4 lua = texture2D(tLua, uvL);
            c = mix(c, lua.rgb * vec3(0.85, 0.88, 1.1) * 1.35, lua.a);
          }

          // Bancos de nuvens que emolduram a lua sem cobri-la.
          vec2 luaCeu = vec2(atan(uDirLua.x, -uDirLua.z), asin(uDirLua.y));
          vec2 rel = ceu - luaCeu;
          vec2 escalaN = vec2(0.6, 1.8);
          vec2 uf = ceu * escalaN + vec2(uTempo * 0.0015, 0.31);
          float n = densidadeNuvem(uf);
          float faixa = sino((rel.y + 0.07 - rel.x * 0.15) / 0.05);
          float baixa = sino((ceu.y - 0.05) / 0.02);
          float alta = smoothstep(0.2, 0.4, rel.x) * sino((rel.y - 0.06) / 0.06);
          float mascara = max(max(faixa, baixa * 0.6), alta);
          float abertura = smoothstep(0.08, 0.18, length(rel * vec2(1.0, 1.3)));
          float dn = n + (mascara - 0.8) * 0.45;
          float cobertura = smoothstep(0.45, 0.7, dn) * abertura * smoothstep(0.01, 0.04, d.y);
          vec2 paraLua = -normalize(rel + 1e-4) * escalaN * 0.02;
          float sombra = densidadeNuvem(uf + paraLua) * 0.6 + densidadeNuvem(uf + paraLua * 2.5) * 0.4;
          float luz = clamp(0.2 + (n - sombra) * 3.0, 0.0, 1.0);
          vec3 cn = mix(uNuvemSombra * 0.6, uNuvemLuz * 0.35, luz);
          float borda = (1.0 - smoothstep(0.48, 0.75, dn)) * cobertura;
          cn += uCorLua * vec3(0.7, 0.65, 1.0) * borda * (0.015 + pow(s, 12.0) * 0.45);
          cn += uCorLua * pow(s, 40.0) * 0.06;
          c = mix(c, cn, cobertura * 0.85);
        } else {
          c = mix(uCeuHorizonte, uNevoaLonge, smoothstep(0.0, 0.05, -d.y));
        }
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const geo = new THREE.SphereGeometry(10, 48, 24);
  const ceu = new THREE.Mesh(geo, material);
  ceu.name = "savana-lunar:ceu";
  ceu.frustumCulled = false;
  ceu.renderOrder = -1000;
  cena.add(ceu);

  const matAmbiente = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: uniformes,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      ${atmosfera.GLSL}
      ${GLSL_CEU}
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        gl_FragColor = vec4(d.y > 0.0 ? gradienteCeu(d) : uNevoaPerto * 0.5, 1.0);
      }`,
  });
  const cenaAmb = new THREE.Scene();
  cenaAmb.add(new THREE.Mesh(geo, matAmbiente));
  const pmrem = new THREE.PMREMGenerator(renderer);
  const ambiente = pmrem.fromScene(cenaAmb, 0.03, 0.1, 100);
  pmrem.dispose();
  matAmbiente.dispose();

  return {
    reflexo: ambiente.texture,
    liberar() {
      ceu.removeFromParent();
      geo.dispose();
      material.dispose();
      ambiente.dispose();
    },
  };
}
