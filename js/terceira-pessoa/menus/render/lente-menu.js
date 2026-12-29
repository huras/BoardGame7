import * as THREE from "three";

/**
 * Passes opcionais de cinema: oclusão ambiente em espaço de tela e profundidade de campo de
 * lente fina, com bokeh separado para o que está à frente e atrás do foco.
 *
 * @typedef {{ foco: number, abertura: number, maximo?: number, zona?: number }} OpcoesLente
 *   foco: distância em metros (pode mudar a cada quadro)
 *   abertura: raio do desfoque no infinito, em fração da altura da tela
 *   maximo: limite do raio, na mesma unidade
 *   zona: meia espessura em metros da faixa totalmente nítida
 * @typedef {{ raio: number, forca: number }} OpcoesOclusao
 */

const COMUM = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D tProf;
  uniform vec2 uPlanos;
  uniform vec4 uProj; // escala x, escala y, deslocamento x, deslocamento y
  float distancia(vec2 uv) {
    float d = texture2D(tProf, uv).x;
    float n = uPlanos.x, f = uPlanos.y;
    return (n * f) / (f - d * (f - n));
  }
  vec3 posVista(vec2 uv) {
    float d = distancia(uv);
    return vec3((uv * 2.0 - 1.0 + uProj.zw) / uProj.xy * d, -d);
  }
  vec3 sanear(vec3 c) {
    if (!(c.r == c.r) || !(c.g == c.g) || !(c.b == c.b)) return vec3(0.0);
    return clamp(c, 0.0, 64.0);
  }
  float ruido(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
  vec2 disco(int i, float n, float giro) {
    float a = float(i) * 2.39996 + giro;
    return vec2(cos(a), sin(a)) * sqrt((float(i) + 0.5) / n);
  }
  uniform vec4 uLente; // foco, abertura, máximo, zona
  // Círculo de confusão com sinal: negativo à frente do foco.
  float coc(float d) {
    float e = d - uLente.x;
    float dd = uLente.x + sign(e) * max(abs(e) - uLente.w, 0.0);
    return clamp(uLente.y * (dd - uLente.x) / dd, -uLente.z, uLente.z);
  }
`;

function alvo(tipo = THREE.HalfFloatType) {
  return new THREE.WebGLRenderTarget(1, 1, { type: tipo, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
}

export function usaLente(opcoes, qualidade) {
  return !!opcoes.lente && (qualidade.profundidadeCampo || qualidade.nivel === "media");
}

export function criarLenteMenu({ principal, camera, opcoes, qualidade, passe, vertice }) {
  const alta = qualidade.profundidadeCampo;
  const lente = opcoes.lente;
  const ocl = alta ? opcoes.oclusao : null;
  const nAmostras = alta ? 40 : 20;
  const nOcl = 12;

  const comuns = {
    tProf: { value: principal.depthTexture },
    uPlanos: { value: new THREE.Vector2(camera.near, camera.far) },
    uProj: { value: new THREE.Vector4() },
    uLente: { value: new THREE.Vector4(1, 0, 0, 0) },
    uAspecto: { value: 1 },
    uTexel: { value: new THREE.Vector2() },
  };
  const mats = [];
  const mat = (frag, extra) => {
    const m = new THREE.ShaderMaterial({
      uniforms: { ...comuns, ...extra },
      vertexShader: vertice,
      fragmentShader: `${COMUM}\nuniform float uAspecto;\nuniform vec2 uTexel;\n${frag}`,
      depthTest: false, depthWrite: false, toneMapped: false,
    });
    mats.push(m);
    return m;
  };

  const alvoOcl = alvo(THREE.UnsignedByteType);
  const alvoPre = alvo();
  const alvoLonge = alvo();
  const alvoPerto = alvo();
  const alvoSaida = alvo();
  const tCena = { value: principal.texture };

  const matOcl = mat(/* glsl */ `
    uniform vec2 uOcl;
    void main() {
      vec3 p = posVista(vUv);
      vec3 n = normalize(cross(dFdx(p), dFdy(p)));
      float raioTela = uOcl.x * uProj.y * 0.5 / -p.z;
      float giro = ruido(gl_FragCoord.xy) * 6.2831;
      float soma = 0.0;
      for (int i = 0; i < ${nOcl}; i++) {
        vec2 o = disco(i, ${nOcl}.0, giro) * raioTela;
        vec3 v = posVista(vUv + o * vec2(1.0 / uAspecto, 1.0)) - p;
        float d2 = dot(v, v);
        float queda = clamp(1.0 - d2 / (uOcl.x * uOcl.x * 4.0), 0.0, 1.0);
        soma += max(dot(v, n) - 0.01, 0.0) / (d2 + 0.002) * queda;
      }
      float ao = clamp(1.0 - soma / ${nOcl}.0 * uOcl.x * uOcl.y, 0.0, 1.0);
      gl_FragColor = vec4(vec3(ao), 1.0);
    }`, { uOcl: { value: new THREE.Vector2(ocl?.raio ?? 0.3, ocl?.forca ?? 0) } });

  const GLSL_OCL = /* glsl */ `
    uniform sampler2D tOcl;
    uniform float uTemOcl;
    float oclusao(vec2 uv) {
      if (uTemOcl < 0.5) return 1.0;
      vec2 t = uTexel * 2.0;
      return 0.25 * (texture2D(tOcl, uv + t).r + texture2D(tOcl, uv - t).r + texture2D(tOcl, uv + vec2(t.x, -t.y)).r + texture2D(tOcl, uv + vec2(-t.x, t.y)).r);
    }`;
  const uOclTex = { tOcl: { value: alvoOcl.texture }, uTemOcl: { value: ocl ? 1 : 0 } };

  // Meia resolução: cor no rgb e CoC no alfa.
  const matPre = mat(/* glsl */ `
    ${GLSL_OCL}
    uniform sampler2D tCena;
    void main() {
      vec2 t = uTexel * 0.5;
      float c0 = coc(distancia(vUv + t)), c1 = coc(distancia(vUv - t));
      float c2 = coc(distancia(vUv + vec2(t.x, -t.y))), c3 = coc(distancia(vUv + vec2(-t.x, t.y)));
      float menor = min(min(c0, c1), min(c2, c3)), maior = max(max(c0, c1), max(c2, c3));
      float c = -menor > maior ? menor : maior;
      gl_FragColor = vec4(sanear(texture2D(tCena, vUv).rgb) * oclusao(vUv), c);
    }`, { ...uOclTex, tCena });

  const tPre = { value: alvoPre.texture };
  const matLonge = mat(/* glsl */ `
    uniform sampler2D tPre;
    void main() {
      vec4 c = texture2D(tPre, vUv);
      float r = max(c.a, 0.0);
      vec3 soma = c.rgb; float peso = 1.0;
      float giro = ruido(gl_FragCoord.xy) * 6.2831;
      if (r > 0.0005) {
        for (int i = 0; i < ${nAmostras}; i++) {
          vec2 o = disco(i, ${nAmostras}.0, giro) * r;
          vec4 s = texture2D(tPre, vUv + o * vec2(1.0 / uAspecto, 1.0));
          // Só entra o que também está desfocado atrás do foco.
          float w = clamp((s.a - length(o)) / (r * 0.3 + 1e-4) + 1.0, 0.0, 1.0) * step(0.0002, s.a);
          soma += s.rgb * w; peso += w;
        }
      }
      gl_FragColor = vec4(soma / peso, r);
    }`, { tPre });

  const matPerto = mat(/* glsl */ `
    uniform sampler2D tPre;
    void main() {
      float R = uLente.z;
      vec3 soma = vec3(0.0); float peso = 0.0, cob = 0.0;
      float giro = ruido(gl_FragCoord.xy) * 6.2831;
      for (int i = 0; i < ${nAmostras}; i++) {
        vec2 o = disco(i, ${nAmostras}.0, giro) * R;
        vec4 s = texture2D(tPre, vUv + o * vec2(1.0 / uAspecto, 1.0));
        float r = -s.a;
        float w = clamp((r - length(o)) / (R * 0.15) + 0.5, 0.0, 1.0) * step(0.0005, r);
        soma += s.rgb * w; peso += w;
        cob += w * min((R * R) / max(r * r, 1e-6), 6.0);
      }
      gl_FragColor = vec4(soma / max(peso, 1e-4), clamp(cob / ${nAmostras}.0, 0.0, 1.0));
    }`, { tPre });

  const matJunta = mat(/* glsl */ `
    ${GLSL_OCL}
    uniform sampler2D tCena, tLonge, tPerto;
    vec4 suave(sampler2D t, vec2 uv) {
      vec2 o = uTexel * 1.5;
      return 0.25 * (texture2D(t, uv + o) + texture2D(t, uv - o) + texture2D(t, uv + vec2(o.x, -o.y)) + texture2D(t, uv + vec2(-o.x, o.y)));
    }
    void main() {
      vec3 c = sanear(texture2D(tCena, vUv).rgb) * oclusao(vUv);
      float k = coc(distancia(vUv));
      float px = uTexel.y;
      c = mix(c, suave(tLonge, vUv).rgb, smoothstep(px, px * 4.0, k));
      vec4 perto = suave(tPerto, vUv);
      float a = max(perto.a, smoothstep(px, px * 4.0, -k) * step(0.001, perto.a));
      c = mix(c, perto.rgb, a);
      gl_FragColor = vec4(c, 1.0);
    }`, { ...uOclTex, tCena, tLonge: { value: alvoLonge.texture }, tPerto: { value: alvoPerto.texture } });

  return {
    textura: alvoSaida.texture,
    redimensionar(w, h) {
      comuns.uAspecto.value = w / h;
      comuns.uTexel.value.set(1 / w, 1 / h);
      for (const a of [alvoOcl, alvoPre, alvoLonge, alvoPerto]) a.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1));
      alvoSaida.setSize(w, h);
    },
    renderizar() {
      const e = camera.projectionMatrix.elements;
      comuns.uPlanos.value.set(camera.near, camera.far);
      comuns.uProj.value.set(e[0], e[5], e[8], e[9]);
      comuns.uLente.value.set(lente.foco, lente.abertura, lente.maximo ?? 0.02, lente.zona ?? 0);
      if (ocl) passe(matOcl, alvoOcl);
      passe(matPre, alvoPre);
      passe(matLonge, alvoLonge);
      passe(matPerto, alvoPerto);
      passe(matJunta, alvoSaida);
    },
    liberar() {
      for (const m of mats) m.dispose();
      for (const a of [alvoOcl, alvoPre, alvoLonge, alvoPerto, alvoSaida]) a.dispose();
    },
  };
}
