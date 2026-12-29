import * as THREE from "three";
import { PALETA } from "../materiais/paleta.js";

/** Função do céu reaproveitada pelo reflexo da água. */
export const GLSL_CEU = /* glsl */ `
  uniform vec3 uCeuTopo, uCeuMeio, uCeuHorizonte, uNuvemSombra, uNuvemLuz;

  vec3 gradienteCeu(vec3 d) {
    float y = max(d.y, 0.0);
    vec3 c = mix(uCeuHorizonte * 1.25, uCeuMeio * 0.8, smoothstep(0.0, 0.05, y));
    c = mix(c, uCeuTopo * 0.62, smoothstep(0.03, 0.2, y));
    float s = max(dot(d, uDirSol), 0.0);
    c += uCorSol * (pow(s, 8.0) * 0.18 + pow(s, 60.0) * 0.7 + pow(s, 600.0) * 3.0);
    return c;
  }
`;

export function uniformesCeu() {
  const cor = (c) => ({ value: new THREE.Color(c) });
  return {
    uCeuTopo: cor(PALETA.ceuTopo),
    uCeuMeio: cor(PALETA.ceuMeio),
    uCeuHorizonte: cor(PALETA.ceuHorizonte),
    uNuvemSombra: cor(PALETA.nuvemSombra),
    uNuvemLuz: cor(PALETA.nuvemLuz),
  };
}

const RUIDO = /* glsl */ `
  uniform sampler2D tRuido;
  float fbm(vec2 p) {
    vec4 a = texture2D(tRuido, p * 0.25);
    vec4 b = texture2D(tRuido, p * 0.71 + 0.37);
    return a.r * 0.6 + b.g * 0.25 + b.b * 0.15;
  }
`;

export function criarCeu({ cena, renderer, atmosfera, ruido }) {
  const uniformes = { ...atmosfera.uniformes, ...uniformesCeu(), tRuido: { value: ruido } };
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
      ${RUIDO}
      varying vec3 vDir;

      float densidadeNuvem(vec2 uv) {
        vec4 a = texture2D(tRuido, uv);
        vec4 b = texture2D(tRuido, uv * 2.7 + 0.31);
        float n = a.r * 0.55 + a.a * 0.2 + b.g * 0.17 + b.b * 0.08;
        return (n - 0.5) * 2.2 + 0.38;
      }

      void main() {
        vec3 d = normalize(vDir);
        vec3 c = gradienteCeu(d);
        float s = max(dot(d, uDirSol), 0.0);
        c += uCorSol * smoothstep(0.99955, 0.99975, s) * 30.0;

        if (d.y > 0.0) {
          vec2 base = vec2(atan(d.x, -d.z) * 4.0, d.y * 14.0);
          // Camada baixa de estratos alongados.
          vec2 uf = base * vec2(0.1, 0.2) + vec2(uTempo * 0.0015, 0.2);
          float n = densidadeNuvem(uf);
          float cobertura = smoothstep(0.5, 0.7, n) * smoothstep(0.006, 0.03, d.y);
          vec2 paraSol = vec2(sign(atan(uDirSol.x, -uDirSol.z) * 4.0 - base.x) * 0.01, -0.018);
          float sombra = densidadeNuvem(uf + paraSol);
          float luz = clamp(0.5 + (n - sombra) * 4.0, 0.0, 1.0);
          vec3 cn = mix(uNuvemSombra * 0.55, uNuvemLuz * 1.1, luz);
          float borda = (1.0 - smoothstep(0.55, 0.8, n)) * cobertura;
          cn += uCorSol * borda * (0.25 + pow(s, 8.0) * 2.0);
          cn += uCorSol * pow(s, 24.0) * 0.5;
          c = mix(c, cn, cobertura * 0.8);

          // Cirros altos e finos.
          vec2 p2 = base * vec2(0.12, 0.5) + vec2(uTempo * 0.003, 4.0);
          float n2 = fbm(p2 * 2.0);
          float cirro = smoothstep(0.55, 0.8, n2) * smoothstep(0.05, 0.2, d.y);
          c = mix(c, uNuvemLuz * 1.0, cirro * 0.3);
        } else {
          c = mix(uCeuHorizonte * 1.25, uNevoaLonge, smoothstep(0.0, -0.05, d.y));
        }
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const geo = new THREE.SphereGeometry(10, 48, 24);
  const ceu = new THREE.Mesh(geo, material);
  ceu.name = "por-do-sol:ceu";
  ceu.frustumCulled = false;
  ceu.renderOrder = -1000;
  cena.add(ceu);

  // Ambiente: só o gradiente, sem o disco do sol, para não estourar o reflexo.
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
        vec3 c = d.y > 0.0 ? min(gradienteCeu(d), vec3(3.0)) : uNevoaPerto * 0.5;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const cenaAmb = new THREE.Scene();
  cenaAmb.add(new THREE.Mesh(geo, matAmbiente));
  const pmrem = new THREE.PMREMGenerator(renderer);
  const ambiente = pmrem.fromScene(cenaAmb, 0.03, 0.1, 100);
  pmrem.dispose();
  matAmbiente.dispose();

  return {
    uniformes,
    reflexo: ambiente.texture,
    liberar() {
      ceu.removeFromParent();
      geo.dispose();
      material.dispose();
      ambiente.dispose();
    },
  };
}
