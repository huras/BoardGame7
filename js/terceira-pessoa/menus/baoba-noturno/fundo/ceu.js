import * as THREE from "three";
import { direcaoTela } from "../layout/enquadramento.js";
import { PALETA } from "../materiais/paleta.js";

const GLSL_CEU = /* glsl */ `
  uniform vec3 uCeuTopo, uCeuMeio, uCeuHorizonte, uNuvemSombra, uNuvemLuz, uVia, uEixoVia;
  vec3 gradienteCeu(vec3 d) {
    float y = max(d.y, 0.0);
    vec3 c = mix(uCeuHorizonte, uCeuMeio, smoothstep(0.0, 0.12, y));
    c = mix(c, uCeuTopo, smoothstep(0.1, 0.45, y));
    float s = max(dot(d, uDirLua), 0.0);
    c += uCorLua * vec3(0.7, 0.8, 1.0) * (pow(s, 16.0) * 0.04 + pow(s, 160.0) * 0.14 + pow(s, 800.0) * 0.3);
    return c;
  }
`;

/** Céu estrelado com lua cheia, Via Láctea e nuvens baixas. */
export function criarCeu({ cena, renderer, atmosfera, texturas }) {
  const cor = (c) => ({ value: new THREE.Color(c) });
  // A faixa da Via Láctea cruza o céu na diagonal, à direita.
  const a = new THREE.Vector3(...direcaoTela(0.62, 0.42));
  const b = new THREE.Vector3(...direcaoTela(0.95, -0.05));
  const eixo = new THREE.Vector3().crossVectors(a, b).normalize();
  const uniformes = {
    ...atmosfera.uniformes,
    uCeuTopo: cor(PALETA.ceuTopo),
    uCeuMeio: cor(PALETA.ceuMeio),
    uCeuHorizonte: cor(PALETA.ceuHorizonte),
    uNuvemSombra: cor(PALETA.nuvemSombra),
    uNuvemLuz: cor(PALETA.nuvemLuz),
    uVia: cor(PALETA.viaLactea),
    uEixoVia: { value: eixo },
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

      float estrelas(vec2 p, float escala, float limiar) {
        vec2 g = p * escala;
        vec2 id = floor(g);
        vec2 f = fract(g) - 0.5;
        float h = hash(id);
        if (h < limiar) return 0.0;
        vec2 o = vec2(hash(id + 1.3), hash(id + 7.1)) - 0.5;
        vec2 q = f - o * 0.6;
        float brilho = (h - limiar) / (1.0 - limiar);
        float pisca = 0.75 + 0.25 * sin(uTempo * (1.0 + h * 3.0) + h * 90.0);
        float nucleo = 1.0 - smoothstep(0.0, 0.1, length(q));
        float cruz = brilho > 0.85 ? (1.0 - smoothstep(0.0, 0.03, min(abs(q.x), abs(q.y)))) * (1.0 - smoothstep(0.05, 0.3, length(q))) * 0.6 : 0.0;
        return (nucleo + cruz) * brilho * pisca;
      }

      float densidadeNuvem(vec2 uv) {
        vec4 a = texture2D(tRuido, uv);
        vec4 b = texture2D(tRuido, uv * 2.7 + 0.17);
        return (a.r * 0.55 + a.a * 0.2 + b.g * 0.17 + b.b * 0.08 - 0.5) * 2.4 + 0.42;
      }

      void main() {
        vec3 d = normalize(vDir);
        vec3 c = gradienteCeu(d);
        vec2 ceu = vec2(atan(d.x, -d.z), asin(clamp(d.y, -1.0, 1.0)));
        if (d.y > 0.0) {
          float s = max(dot(d, uDirLua), 0.0);
          float alto = smoothstep(0.03, 0.15, d.y);

          // Via Láctea com faixas de poeira.
          float dv = dot(d, uEixoVia);
          mat2 giro = mat2(0.8, 0.6, -0.6, 0.8);
          vec4 n1 = texture2D(tRuido, ceu * 1.3 + 0.3);
          vec2 cv = giro * ceu + (n1.rg - 0.5) * 0.08;
          vec4 n2 = texture2D(tRuido, cv * 3.1 + 0.7);
          vec4 n3 = texture2D(tRuido, giro * cv * 7.3 + 0.1);
          float dvw = dv + (n1.g - 0.5) * 0.05;
          float faixa = exp(-dvw * dvw / 0.004);
          float poeira = smoothstep(0.5, 0.7, n2.g * 0.6 + n3.r * 0.45) * exp(-dvw * dvw / 0.0008);
          float nuvem = smoothstep(0.35, 0.7, n1.r * 0.45 + n2.r * 0.35 + n3.g * 0.25);
          float via = faixa * (0.3 + nuvem) * (1.0 - poeira * 0.7) * alto;
          c += mix(uVia, vec3(0.5, 0.55, 1.0), nuvem * 0.45) * via * 0.22;

          float longeLua = 1.0 - smoothstep(0.96, 0.995, s);
          float e = estrelas(ceu, 80.0, 0.9) * 2.6 + estrelas(ceu + 3.1, 160.0, 0.92) * 1.3;
          e += estrelas(ceu + 7.7, 300.0, 0.7) * faixa * (1.0 - poeira) * 1.6;
          c += vec3(0.85, 0.9, 1.0) * e * alto * longeLua;

          vec3 dirX = normalize(cross(vec3(0.0, 1.0, 0.0), uDirLua));
          vec3 dirY = cross(uDirLua, dirX);
          vec2 pl = vec2(dot(d, dirX), dot(d, dirY)) / max(dot(d, uDirLua), 1e-3);
          float raioLua = 0.062;
          vec2 uvL = pl / (raioLua * 2.0) + 0.5;
          if (s > 0.9 && all(greaterThan(uvL, vec2(0.0))) && all(lessThan(uvL, vec2(1.0)))) {
            vec4 lua = texture2D(tLua, uvL);
            c = mix(c, lua.rgb * vec3(1.08, 1.0, 0.82) * 1.25, lua.a);
          }

          // Nuvens baixas sobre o horizonte.
          vec2 escala = vec2(0.7, 2.6);
          vec2 uf = ceu * escala + vec2(uTempo * 0.0012, 0.15);
          float n = densidadeNuvem(uf);
          float banda = 1.0 - smoothstep(0.06, 0.16, d.y);
          float cobertura = smoothstep(0.52, 0.72, n) * banda * smoothstep(0.01, 0.04, d.y);
          vec2 luaCeu = vec2(atan(uDirLua.x, -uDirLua.z), asin(uDirLua.y));
          vec2 paraLua = normalize(luaCeu - ceu + 1e-4) * escala * 0.015;
          float luz = clamp(0.3 + (n - densidadeNuvem(uf + paraLua)) * 4.0, 0.0, 1.0);
          vec3 cn = mix(uNuvemSombra, uNuvemLuz * 0.6, luz);
          cn += uCorLua * (1.0 - smoothstep(0.55, 0.8, n)) * cobertura * 0.05;
          c = mix(c, cn, cobertura * 0.8);
        } else {
          c = mix(uCeuHorizonte, uNevoaLonge, smoothstep(0.0, 0.05, -d.y));
        }
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const geo = new THREE.SphereGeometry(10, 48, 24);
  const ceu = new THREE.Mesh(geo, material);
  ceu.name = "baoba-noturno:ceu";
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
