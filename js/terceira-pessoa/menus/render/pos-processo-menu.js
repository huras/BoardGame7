import * as THREE from "three";
import { criarLenteMenu, usaLente } from "./lente-menu.js";

/**
 * @typedef {{
 *   sol?: THREE.Vector3,
 *   raios?: { forca: number, cor: THREE.ColorRepresentation, limiar: number, alcance: number },
 *   bloom?: { forca: number, limiar: number },
 *   foco?: { inicio: number, fim: number, forca: number },
 *   lente?: import("./lente-menu.js").OpcoesLente,
 *   oclusao?: import("./lente-menu.js").OpcoesOclusao,
 *   grading?: { vinheta?: number, saturacao?: number, contraste?: number, sombras?: THREE.ColorRepresentation,
 *     luzes?: THREE.ColorRepresentation, grao?: number },
 * }} OpcoesPosMenu
 *   sol: direção de onde vem a luz, para os raios em espaço de tela
 *   foco: distâncias em que o fundo começa e termina de desfocar
 *   lente / oclusao: profundidade de campo de lente e oclusão em tela (oclusao exige lente)
 */

const VERTICE = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }`;

const COMUM = /* glsl */ `
  varying vec2 vUv;
  float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
  vec3 sanear(vec3 c) {
    if (!(c.r == c.r) || !(c.g == c.g) || !(c.b == c.b)) return vec3(0.0);
    return clamp(c, 0.0, 64.0);
  }`;

const PROFUNDIDADE = /* glsl */ `
  uniform sampler2D tProf;
  uniform vec2 uPlanos;
  float distancia(vec2 uv) {
    float d = texture2D(tProf, uv).x;
    float n = uPlanos.x, f = uPlanos.y;
    return (n * f) / (f - d * (f - n));
  }`;

function material(fragmento, uniforms) {
  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERTICE,
    fragmentShader: COMUM + fragmento,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
}

function alvo(w, h) {
  return new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), {
    type: THREE.HalfFloatType,
    depthBuffer: false,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
  });
}

/**
 * Cadeia de pós-processo do menu: HDR com MSAA, raios de sol, bloom em pirâmide, desfoque do
 * fundo, tone mapping e grading. Tudo é desenhado com um triângulo de tela cheia.
 */
export function criarPosProcessoMenu(renderer, cena, camera, opcoes, qualidade) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  const tela = new THREE.Mesh(geo);
  tela.frustumCulled = false;
  const camTela = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const principal = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    samples: qualidade.amostras,
    depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType),
  });

  const planos = { value: new THREE.Vector2(camera.near, camera.far) };
  const tProf = { value: principal.depthTexture };
  const tCena = { value: principal.texture };
  const solTela = { value: new THREE.Vector2(0.5, 0.5) };
  const aspecto = { value: 1 };

  const r = opcoes.raios ?? { forca: 0, cor: 0xffffff, limiar: 1, alcance: 0.5 };
  const usaRaios = qualidade.raios > 0 && r.forca > 0 && !!opcoes.sol;
  const b = opcoes.bloom ?? { forca: 0, limiar: 1 };
  const usaBloom = qualidade.bloom && b.forca > 0;
  const f = opcoes.foco ?? { inicio: 1, fim: 2, forca: 0 };
  const usaFoco = qualidade.profundidadeCampo && f.forca > 0;
  const g = { vinheta: 0.3, saturacao: 1, contraste: 1, sombras: 0x808080, luzes: 0x808080, grao: 0.01, ...opcoes.grading };

  // Raios: máscara do céu brilhante perto do sol, arrastada radialmente.
  const matMascara = material(
    /* glsl */ `
    ${PROFUNDIDADE}
    uniform sampler2D tCena;
    uniform vec2 uSol;
    uniform float uAspecto, uLimiar, uAlcance;
    void main() {
      vec3 c = sanear(texture2D(tCena, vUv).rgb);
      float ceu = step(uPlanos.y * 0.9, distancia(vUv));
      float d = length((vUv - uSol) * vec2(uAspecto, 1.0));
      float perto = 1.0 - smoothstep(0.0, uAlcance, d);
      float m = ceu * perto * smoothstep(uLimiar * 0.5, uLimiar * 1.5, luma(c));
      gl_FragColor = vec4(vec3(m), 1.0);
    }`,
    { tProf, uPlanos: planos, tCena, uSol: solTela, uAspecto: aspecto, uLimiar: { value: r.limiar }, uAlcance: { value: r.alcance } },
  );
  const alvoMascara = alvo(1, 1);
  const alvoRaios = alvo(1, 1);
  const nRaios = Math.max(1, qualidade.raios);
  const matRaios = material(
    /* glsl */ `
    uniform sampler2D tMascara;
    uniform vec2 uSol;
    float ruido(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
    void main() {
      vec2 passo = (uSol - vUv) / float(${nRaios}) * 0.9;
      vec2 p = vUv + passo * ruido(gl_FragCoord.xy);
      float soma = 0.0, peso = 1.0, total = 0.0;
      for (int i = 0; i < ${nRaios}; i++) {
        soma += texture2D(tMascara, p).r * peso;
        total += peso;
        peso *= 0.985;
        p += passo;
      }
      gl_FragColor = vec4(vec3(soma / total), 1.0);
    }`,
    { tMascara: { value: alvoMascara.texture }, uSol: solTela },
  );

  // Bloom: redução com limiar suave e soma na volta.
  const niveis = Array.from({ length: usaBloom ? 6 : 0 }, () => ({ baixo: alvo(1, 1), cima: alvo(1, 1) }));
  const matBaixo = material(
    /* glsl */ `
    uniform sampler2D tOrigem;
    uniform vec2 uTexel;
    uniform float uLimiar;
    vec3 s(vec2 o) { return sanear(texture2D(tOrigem, vUv + o * uTexel).rgb); }
    void main() {
      vec3 c = s(vec2(0.0)) * 0.5 + (s(vec2(-1.0, -1.0)) + s(vec2(1.0, -1.0)) + s(vec2(-1.0, 1.0)) + s(vec2(1.0, 1.0))) * 0.125;
      if (uLimiar > 0.0) {
        float l = luma(c);
        float joelho = uLimiar * 0.5;
        float suave = clamp(l - uLimiar + joelho, 0.0, 2.0 * joelho);
        suave = suave * suave / (4.0 * joelho + 1e-4);
        c *= max(suave, l - uLimiar) / max(l, 1e-4);
      }
      gl_FragColor = vec4(c, 1.0);
    }`,
    { tOrigem: { value: null }, uTexel: { value: new THREE.Vector2() }, uLimiar: { value: 0 } },
  );
  const matCima = material(
    /* glsl */ `
    uniform sampler2D tOrigem, tBase;
    uniform vec2 uTexel;
    vec3 s(vec2 o) { return texture2D(tOrigem, vUv + o * uTexel).rgb; }
    void main() {
      vec3 c = (s(vec2(-1.0, 0.0)) + s(vec2(1.0, 0.0)) + s(vec2(0.0, -1.0)) + s(vec2(0.0, 1.0))) * 0.125;
      c += (s(vec2(-0.5, -0.5)) + s(vec2(0.5, -0.5)) + s(vec2(-0.5, 0.5)) + s(vec2(0.5, 0.5))) * 0.125;
      gl_FragColor = vec4(c + texture2D(tBase, vUv).rgb, 1.0);
    }`,
    { tOrigem: { value: null }, tBase: { value: null }, uTexel: { value: new THREE.Vector2() } },
  );

  // Desfoque do fundo: só amostras distantes entram, para o primeiro plano não vazar.
  const alvoFoco = alvo(1, 1);
  const matFoco = material(
    /* glsl */ `
    ${PROFUNDIDADE}
    uniform sampler2D tCena;
    uniform vec2 uTexel;
    uniform vec3 uFoco;
    void main() {
      vec3 soma = vec3(0.0);
      float peso = 0.0;
      for (int i = 0; i < 12; i++) {
        float a = float(i) * 2.39996;
        float rr = sqrt((float(i) + 0.5) / 12.0) * 3.0;
        vec2 uv = vUv + vec2(cos(a), sin(a)) * rr * uTexel;
        float w = smoothstep(uFoco.x * 0.6, uFoco.x, distancia(uv)) + 1e-3;
        soma += sanear(texture2D(tCena, uv).rgb) * w;
        peso += w;
      }
      gl_FragColor = vec4(soma / peso, 1.0);
    }`,
    { tProf, uPlanos: planos, tCena, uTexel: { value: new THREE.Vector2() }, uFoco: { value: new THREE.Vector3(f.inicio, f.fim, f.forca) } },
  );

  const preto = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  preto.needsUpdate = true;
  const matFinal = material(
    /* glsl */ `
    ${PROFUNDIDADE}
    uniform sampler2D tCena, tBloom, tRaios, tFoco;
    uniform float uBloom, uRaios, uExposicao, uVinheta, uSaturacao, uContraste, uGrao, uTempo, uAspecto;
    uniform vec3 uCorRaios, uFoco, uSombras, uLuzes;

    // Curva fílmica que preserva a saturação dos vermelhos.
    vec3 aces(vec3 x) {
      vec3 a = x * (2.51 * x + 0.03);
      vec3 b = x * (2.43 * x + 0.59) + 0.14;
      return clamp(a / b, 0.0, 1.0);
    }
    vec3 filmico(vec3 x) {
      x = max(x, 0.0);
      float m = max(max(x.r, x.g), max(x.b, 1e-4));
      vec3 matiz = x * (aces(vec3(m)).r / m);
      return mix(aces(x), matiz, 0.55);
    }
    vec3 srgb(vec3 c) {
      return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
    }
    float ruido(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

    void main() {
      vec3 c = sanear(texture2D(tCena, vUv).rgb);
      if (uFoco.z > 0.0) {
        float k = smoothstep(uFoco.x, uFoco.y, distancia(vUv)) * uFoco.z;
        c = mix(c, texture2D(tFoco, vUv).rgb, k);
      }
      c += texture2D(tBloom, vUv).rgb * uBloom;
      c += uCorRaios * texture2D(tRaios, vUv).r * uRaios;
      c = srgb(filmico(c * uExposicao));
      float l = luma(c);
      vec3 tom = mix(uSombras, uLuzes, smoothstep(0.0, 1.0, l));
      c = clamp(c + (tom - 0.5) * 0.3, 0.0, 1.0);
      c = clamp((c - 0.5) * uContraste + 0.5, 0.0, 1.0);
      c = mix(vec3(luma(c)), c, uSaturacao);
      vec2 centro = (vUv - 0.5) * vec2(1.0, 1.0 / max(uAspecto * 0.75, 0.8));
      c *= 1.0 - uVinheta * smoothstep(0.3, 0.85, length(centro));
      c += (ruido(gl_FragCoord.xy + uTempo) - 0.5) * uGrao;
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }`,
    {
      tProf,
      uPlanos: planos,
      tCena,
      tBloom: { value: usaBloom ? niveis[0].cima.texture : preto },
      tRaios: { value: usaRaios ? alvoRaios.texture : preto },
      tFoco: { value: usaFoco ? alvoFoco.texture : preto },
      uBloom: { value: usaBloom ? b.forca / 3 : 0 },
      uRaios: { value: usaRaios ? r.forca : 0 },
      uCorRaios: { value: new THREE.Color(r.cor) },
      uFoco: { value: new THREE.Vector3(f.inicio, f.fim, usaFoco ? f.forca : 0) },
      uExposicao: { value: 1 },
      uVinheta: { value: g.vinheta },
      uSaturacao: { value: g.saturacao },
      uContraste: { value: g.contraste },
      uSombras: { value: new THREE.Color().setHex(g.sombras, THREE.LinearSRGBColorSpace) },
      uLuzes: { value: new THREE.Color().setHex(g.luzes, THREE.LinearSRGBColorSpace) },
      uGrao: { value: g.grao },
      uTempo: { value: 0 },
      uAspecto: aspecto,
    },
  );

  function passe(mat, destino) {
    tela.material = mat;
    renderer.setRenderTarget(destino);
    renderer.render(tela, camTela);
  }

  const lente = usaLente(opcoes, qualidade) ? criarLenteMenu({ principal, camera, opcoes, qualidade, passe, vertice: VERTICE }) : null;
  if (lente) tCena.value = lente.textura;

  function redimensionar(w, h) {
    principal.setSize(w, h);
    lente?.redimensionar(w, h);
    aspecto.value = w / h;
    const hw = Math.max(1, w >> 1);
    const hh = Math.max(1, h >> 1);
    alvoMascara.setSize(hw, hh);
    alvoRaios.setSize(hw, hh);
    alvoFoco.setSize(hw, hh);
    matFoco.uniforms.uTexel.value.set(1 / hw, 1 / hh);
    niveis.forEach((n, i) => {
      const nw = Math.max(1, hw >> i);
      const nh = Math.max(1, hh >> i);
      n.baixo.setSize(nw, nh);
      n.cima.setSize(nw, nh);
    });
  }

  const p = new THREE.Vector3();
  let tempo = 0;

  function renderizar(dt, exposicao) {
    tempo = (tempo + dt) % 100;
    planos.value.set(camera.near, camera.far);
    renderer.setRenderTarget(principal);
    renderer.clear();
    renderer.render(cena, camera);
    lente?.renderizar();

    if (usaRaios) {
      p.copy(camera.position).addScaledVector(opcoes.sol, 1000).project(camera);
      solTela.value.set(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5);
      passe(matMascara, alvoMascara);
      passe(matRaios, alvoRaios);
    }
    if (usaBloom) {
      let origem = principal;
      for (let i = 0; i < niveis.length; i += 1) {
        const u = matBaixo.uniforms;
        u.tOrigem.value = origem.texture;
        u.uTexel.value.set(1 / origem.width, 1 / origem.height);
        u.uLimiar.value = i === 0 ? b.limiar : 0;
        passe(matBaixo, niveis[i].baixo);
        origem = niveis[i].baixo;
      }
      for (let i = niveis.length - 2; i >= 0; i -= 1) {
        const u = matCima.uniforms;
        u.tOrigem.value = origem.texture;
        u.tBase.value = niveis[i].baixo.texture;
        u.uTexel.value.set(1 / origem.width, 1 / origem.height);
        passe(matCima, niveis[i].cima);
        origem = niveis[i].cima;
      }
    }
    if (usaFoco) passe(matFoco, alvoFoco);
    matFinal.uniforms.uExposicao.value = exposicao;
    matFinal.uniforms.uTempo.value = tempo;
    passe(matFinal, null);
  }

  return {
    alvo: principal,
    redimensionar,
    renderizar,
    liberar() {
      lente?.liberar();
      for (const m of [matMascara, matRaios, matBaixo, matCima, matFoco, matFinal]) m.dispose();
      for (const a of [principal, alvoMascara, alvoRaios, alvoFoco, ...niveis.flatMap((n) => [n.baixo, n.cima])]) a.dispose();
      preto.dispose();
      geo.dispose();
    },
  };
}
