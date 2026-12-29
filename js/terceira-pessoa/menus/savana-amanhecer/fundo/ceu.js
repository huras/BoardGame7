import * as THREE from "three";
import { PALETA } from "../materiais/paleta.js";

/** Gradiente do céu, reaproveitado pelo reflexo do rio. */
export const GLSL_CEU = /* glsl */ `
  uniform vec3 uCeuTopo, uCeuMeio, uCeuHorizonte, uNuvemSombra, uNuvemLuz;
  vec3 gradienteCeu(vec3 d) {
    float y = max(d.y, 0.0);
    vec3 c = mix(uCeuHorizonte * 1.05, uCeuMeio * 0.85, smoothstep(0.0, 0.09, y));
    c = mix(c, uCeuTopo * 0.75, smoothstep(0.07, 0.26, y));
    float s = max(dot(d, uDirSol), 0.0);
    c += uCorSol * (pow(s, 8.0) * 0.15 + pow(s, 50.0) * 0.5 + pow(s, 400.0) * 1.2);
    return c;
  }
`;

/** Céu rosado do amanhecer com nuvens alongadas. */
export function criarCeu({ cena, renderer, atmosfera, texturas, semCostura = false }) {
  const cor = (c) => ({ value: new THREE.Color(c) });
  const uniformes = {
    ...atmosfera.uniformes,
    uCeuTopo: cor(PALETA.ceuTopo),
    uCeuMeio: cor(PALETA.ceuMeio),
    uCeuHorizonte: cor(PALETA.ceuHorizonte),
    uNuvemSombra: cor(PALETA.nuvemSombra),
    uNuvemLuz: cor(PALETA.nuvemLuz),
    tRuido: { value: texturas.ruido },
  };
  const material = new THREE.ShaderMaterial({
    defines: semCostura ? { SEM_COSTURA: "" } : {},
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
      uniform sampler2D tRuido;
      varying vec3 vDir;

      #ifdef SEM_COSTURA
        vec2 gradX, gradY;
        vec4 ruidoCeu(vec2 uv, vec2 k) { return textureGrad(tRuido, uv, gradX * k, gradY * k); }
      #endif

      float densidadeNuvem(vec2 uv) {
        #ifdef SEM_COSTURA
          vec2 w = ruidoCeu(uv * 0.5 + 0.2, vec2(0.5)).rg - 0.5;
          vec2 q = uv + w * 0.03;
          vec4 a = ruidoCeu(q, vec2(1.0));
          vec4 b = ruidoCeu(q * vec2(3.0, 2.7) + 0.31, vec2(3.0, 2.7));
        #else
          vec2 w = texture2D(tRuido, uv * 0.5 + 0.2).rg - 0.5;
          vec2 q = uv + w * 0.03;
          vec4 a = texture2D(tRuido, q);
          vec4 b = texture2D(tRuido, q * 2.7 + 0.31);
        #endif
        float n = a.r * 0.55 + a.a * 0.2 + b.g * 0.17 + b.b * 0.08;
        return (n - 0.5) * 2.2 + 0.4;
      }

      void main() {
        vec3 d = normalize(vDir);
        vec3 c = gradienteCeu(d);
        float s = max(dot(d, uDirSol), 0.0);
        c += uCorSol * smoothstep(0.9996, 0.9998, s) * 4.0;
        #ifdef SEM_COSTURA
          // Derivadas contínuas na virada do ângulo, para o mipmap não marcar a emenda.
          vec2 g = vec2(atan(d.x, -d.z), atan(d.z, d.x)) / 3.1415927;
          vec2 gx = dFdx(g);
          vec2 gy = dFdy(g);
          float alt = asin(clamp(d.y, -1.0, 1.0)) * 2.4;
          gradX = vec2(abs(gx.x) < abs(gx.y) ? gx.x : gx.y, dFdx(alt));
          gradY = vec2(abs(gy.x) < abs(gy.y) ? gy.x : gy.y, dFdy(alt));
        #endif
        if (d.y > 0.0) {
          vec2 ceu = vec2(atan(d.x, -d.z), asin(clamp(d.y, -1.0, 1.0)));
          #ifdef SEM_COSTURA
            // Volta completa em repetições inteiras, sem emenda atrás.
            vec2 escala = vec2(2.0 / 6.2831853, 2.4);
          #else
            vec2 escala = vec2(0.45, 2.4);
          #endif
          vec2 uf = ceu * escala + vec2(uTempo * 0.0015, 0.62);
          float n = densidadeNuvem(uf);
          float cobertura = smoothstep(0.46, 0.68, n) * smoothstep(0.008, 0.04, d.y);
          vec2 solCeu = vec2(atan(uDirSol.x, -uDirSol.z), asin(uDirSol.y));
          vec2 deltaSol = solCeu - ceu;
          vec2 paraSol = normalize(deltaSol + 1e-4) * escala * 0.015;
          #ifdef SEM_COSTURA
            // Direção periódica: do lado oposto ao sol as nuvens só escurecem de cima para baixo.
            deltaSol.x = mod(deltaSol.x + 3.1415927, 6.2831853) - 3.1415927;
            float lado = sin(deltaSol.x) * (1.0 + cos(deltaSol.x));
            paraSol = normalize(vec2(lado, min(deltaSol.y, -0.25))) * vec2(0.45, 2.4) * 0.015;
          #endif
          float sombra = densidadeNuvem(uf + paraSol);
          float luz = clamp(0.45 + (n - sombra) * 4.0, 0.0, 1.0);
          vec3 cn = mix(uNuvemSombra * 0.75, uNuvemLuz * 1.05, luz);
          float borda = (1.0 - smoothstep(0.55, 0.8, n)) * cobertura;
          cn += uCorSol * borda * (0.15 + pow(s, 8.0) * 1.2);
          c = mix(c, cn, cobertura * 0.75);

          #ifdef SEM_COSTURA
            vec4 ci = ruidoCeu(ceu * vec2(escala.x, 4.0) + vec2(uTempo * 0.002, 0.1), vec2(1.0, 4.0 / 2.4));
          #else
            vec4 ci = texture2D(tRuido, ceu * vec2(0.3, 4.0) + vec2(uTempo * 0.002, 0.1));
          #endif
          float cirro = smoothstep(0.55, 0.85, ci.g) * smoothstep(0.1, 0.25, d.y);
          c = mix(c, uNuvemLuz * 0.9, cirro * 0.25);
        } else {
          c = mix(uCeuHorizonte * 1.05, uNevoaLonge, smoothstep(0.0, 0.05, -d.y));
        }
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const geo = new THREE.SphereGeometry(10, 48, 24);
  const ceu = new THREE.Mesh(geo, material);
  ceu.name = "savana-amanhecer:ceu";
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
        gl_FragColor = vec4(d.y > 0.0 ? min(gradienteCeu(d), vec3(3.0)) : uNevoaPerto * 0.4, 1.0);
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
