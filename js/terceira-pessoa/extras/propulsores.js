import * as THREE from "three";
import { criarSintetizador } from "../combate/audio/sintetizador.js";
import { criarFumaca } from "../combate/efeitos/fumaca.js";

const CONFIG = {
  /** Chama: raio no bocal (m) e comprimento = base + extra·empuxo² (flutuar curta, foguete longa). */
  chama: { raio: 0.048, comprimentoBase: 0.08, comprimentoExtra: 0.5, tremulacao: 0.12, cobertura: 0.55 },
  nucleo: { raio: 0.5, comprimento: 0.55 },
  brilho: { tamanho: 0.34 },
  luz: { intensidade: 7, alcance: 4.5, recuo: 0.18 },
  /** Quanto o jato puxa para o chão do mundo em vez de seguir o bocal (a pose do pulo aponta o pé para baixo). */
  prumo: 0.6,
  /** Taxas (1/s) com que o empuxo visível segue o pedido: acende rápido, apaga mais devagar. */
  resposta: { subir: 30, descer: 9 },
  /** heranca: fração da velocidade do corpo que a fumaça leva junto. */
  fumaca: { porSegundo: 24, velocidade: 2.2, espalhar: 0.5, heranca: 0.3 },
  poeira: { nuvens: 12, velocidade: 2.4 },
  faiscas: { capacidade: 160, porSegundo: 70, velocidade: 3.6, gravidade: 9, vida: [0.2, 0.5], tamanho: 0.03 },
  engasgo: { nuvens: 6, faiscas: 24 },
  som: { volume: 0.3 },
};

const PARA_BAIXO = new THREE.Vector3(0, -1, 0);

const CORES_PADRAO = { nucleo: 0xfff3c4, chama: 0xffa02e, borda: 0xff3d0a, luz: 0xff9a40 };

const VERTICE_CHAMA = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalVista;
  varying vec3 vParaCamera;
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vNormalVista = normalize(normalMatrix * normal);
    vParaCamera = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;

const FRAGMENTO_CHAMA = /* glsl */ `
  uniform float uTempo;
  uniform float uIntensidade;
  uniform vec3 uCorNucleo;
  uniform vec3 uCorChama;
  uniform vec3 uCorBorda;
  uniform float uCobertura;
  varying vec2 vUv;
  varying vec3 vNormalVista;
  varying vec3 vParaCamera;

  float sorteio(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }
  float ruido(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(sorteio(i), sorteio(i + vec2(1.0, 0.0)), u.x), mix(sorteio(i + vec2(0.0, 1.0)), sorteio(i + 1.0), u.x), u.y);
  }
  float camadas(vec2 p) {
    return ruido(p) * 0.55 + ruido(p * 2.1 + 3.7) * 0.3 + ruido(p * 4.3 + 7.1) * 0.15;
  }

  void main() {
    // t: 0 no bocal, 1 na ponta. A borda vista de lado some (sem silhueta de cone).
    float t = vUv.y;
    float n = camadas(vec2(vUv.x * 6.0, t * 3.5 - uTempo * 9.0));
    float frente = abs(dot(normalize(vNormalVista), normalize(vParaCamera)));
    float corpo = pow(1.0 - t, 1.35) * smoothstep(0.0, 0.05, t + 0.01);
    float a = clamp(corpo * (0.45 + 0.75 * n) * pow(frente, 1.3) * uIntensidade, 0.0, 1.0);
    float calor = t + (1.0 - frente) * 0.35 - n * 0.2;
    vec3 cor = mix(uCorNucleo, uCorChama, smoothstep(0.02, 0.45, calor));
    cor = mix(cor, uCorBorda, smoothstep(0.45, 0.95, calor));
    gl_FragColor = vec4(cor * a, a * uCobertura);
  }
`;

/**
 * Alfa pré-multiplicado: a cor soma como luz e `cobertura` (0 = aditivo puro, 1 = opaco) apaga
 * parte do fundo, para a chama aparecer também sobre chão claro.
 */
export function criarMaterialChama(cores, brilho, cobertura) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTempo: { value: 0 },
      uIntensidade: { value: 0 },
      uCorNucleo: { value: new THREE.Color(cores.nucleo).multiplyScalar(brilho) },
      uCorChama: { value: new THREE.Color(cores.chama).multiplyScalar(brilho) },
      uCorBorda: { value: new THREE.Color(cores.borda) },
      uCobertura: { value: cobertura },
    },
    vertexShader: VERTICE_CHAMA,
    fragmentShader: FRAGMENTO_CHAMA,
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    side: THREE.DoubleSide,
  });
}

/** Cone aberto com a base no bocal (y = 0) e a ponta em y = -1; uv.y vai de 0 (bocal) a 1 (ponta). */
export function criarGeometriaChama() {
  return new THREE.ConeGeometry(1, 1, 18, 6, true).rotateX(Math.PI).translate(0, -0.5, 0);
}

function criarTexturaBrilho() {
  const lado = 64;
  const tela = document.createElement("canvas");
  tela.width = lado;
  tela.height = lado;
  const ctx = tela.getContext("2d");
  const gradiente = ctx.createRadialGradient(lado / 2, lado / 2, 0, lado / 2, lado / 2, lado / 2);
  gradiente.addColorStop(0, "rgba(255,255,255,1)");
  gradiente.addColorStop(0.25, "rgba(255,255,255,0.55)");
  gradiente.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = gradiente;
  ctx.fillRect(0, 0, lado, lado);
  const textura = new THREE.CanvasTexture(tela);
  textura.colorSpace = THREE.SRGBColorSpace;
  return textura;
}

/** Faíscas: pontos aditivos com gravidade, pool fixo com troca pelo último. */
function criarFaiscas(cena, capacidade) {
  const pos = new Float32Array(capacidade * 3);
  const cor = new Float32Array(capacidade * 3);
  const vel = new Float32Array(capacidade * 3);
  const vida = new Float32Array(capacidade);
  const vidaMax = new Float32Array(capacidade);
  let n = 0;
  const geo = new THREE.BufferGeometry();
  const atributoPos = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
  const atributoCor = new THREE.BufferAttribute(cor, 3).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute("position", atributoPos);
  geo.setAttribute("color", atributoCor);
  geo.setDrawRange(0, 0);
  const material = new THREE.PointsMaterial({
    size: CONFIG.faiscas.tamanho,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const pontos = new THREE.Points(geo, material);
  pontos.frustumCulled = false;
  cena.add(pontos);

  function emitir(p, v, duracao) {
    if (n >= capacidade) return;
    const k = n * 3;
    p.toArray(pos, k);
    v.toArray(vel, k);
    vida[n] = duracao;
    vidaMax[n] = duracao;
    n += 1;
  }

  function atualizar(dt) {
    const { gravidade } = CONFIG.faiscas;
    for (let i = n - 1; i >= 0; i -= 1) {
      vida[i] -= dt;
      const k = i * 3;
      if (vida[i] <= 0) {
        const u = (n - 1) * 3;
        pos.copyWithin(k, u, u + 3);
        vel.copyWithin(k, u, u + 3);
        vida[i] = vida[n - 1];
        vidaMax[i] = vidaMax[n - 1];
        n -= 1;
        continue;
      }
      vel[k + 1] -= gravidade * dt;
      pos[k] += vel[k] * dt;
      pos[k + 1] += vel[k + 1] * dt;
      pos[k + 2] += vel[k + 2] * dt;
      // Esfria do branco-amarelo ao laranja escuro.
      const q = vida[i] / vidaMax[i];
      cor[k] = 1.6 * q + 0.2;
      cor[k + 1] = 1.1 * q * q + 0.05;
      cor[k + 2] = 0.5 * q * q * q;
    }
    geo.setDrawRange(0, n);
    atributoPos.needsUpdate = true;
    atributoCor.needsUpdate = true;
  }

  return {
    emitir,
    atualizar,
    liberar() {
      cena.remove(pontos);
      geo.dispose();
      material.dispose();
    },
  };
}

/**
 * Som do empuxo: ruído em banda que abre com a força e um ronco grave, mais o sopro da
 * decolagem e o estouro do engasgo. O laço só nasce depois do primeiro som (gesto do usuário).
 */
function criarSomPropulsores() {
  const sint = criarSintetizador(CONFIG.som.volume);
  let laco = null;

  function criarLaco() {
    const c = sint.pronto();
    if (!c || !sint.mestre) return null;
    const fonte = c.createBufferSource();
    fonte.buffer = sint.ruido;
    fonte.loop = true;
    const banda = c.createBiquadFilter();
    banda.type = "bandpass";
    banda.Q.value = 0.9;
    banda.frequency.value = 600;
    const ganho = c.createGain();
    ganho.gain.value = 0;
    fonte.connect(banda).connect(ganho).connect(sint.mestre);
    const grave = c.createOscillator();
    grave.type = "sawtooth";
    grave.frequency.value = 46;
    const filtroGrave = c.createBiquadFilter();
    filtroGrave.type = "lowpass";
    filtroGrave.frequency.value = 170;
    const ganhoGrave = c.createGain();
    ganhoGrave.gain.value = 0;
    grave.connect(filtroGrave).connect(ganhoGrave).connect(sint.mestre);
    fonte.start();
    grave.start();
    return { c, fonte, banda, ganho, grave, ganhoGrave };
  }

  return {
    decolar() {
      sint.chiado({ duracao: 0.4, volume: 0.55, ataque: 0.01, filtro: { tipo: "bandpass", de: 380, para: 2600, q: 0.7 } });
      sint.tom({ tipo: "sine", de: 95, para: 42, duracao: 0.32, volume: 0.35 });
    },
    engasgar() {
      sint.tom({ tipo: "square", de: 210, para: 70, duracao: 0.12, volume: 0.12, filtro: { de: 900 } });
      sint.chiado({ duracao: 0.18, volume: 0.3, atraso: 0.04, filtro: { tipo: "lowpass", de: 1800, para: 300 } });
    },
    atualizar(empuxo) {
      if (!laco && empuxo > 0.01 && sint.ativo) laco = criarLaco();
      if (!laco) return;
      const agora = laco.c.currentTime;
      const tremido = 1 + (Math.random() - 0.5) * 0.12;
      laco.ganho.gain.setTargetAtTime(empuxo * 0.32 * tremido, agora, 0.03);
      laco.banda.frequency.setTargetAtTime(450 + empuxo * 1500 * tremido, agora, 0.05);
      laco.ganhoGrave.gain.setTargetAtTime(empuxo * 0.22, agora, 0.04);
      laco.grave.frequency.setTargetAtTime(40 + empuxo * 22, agora, 0.08);
    },
    liberar() {
      if (laco) {
        laco.fonte.stop();
        laco.grave.stop();
      }
      sint.liberar();
    },
  };
}

/**
 * Comando de um quadro para um grupo de propulsores.
 * @typedef {{ empuxo: number, ignicao?: boolean, poeira?: boolean, engasgo?: boolean }} ComandoPropulsores
 *   empuxo: força pedida (0..1) · ignicao: sopro e faíscas de partida · poeira: nuvem no chão · engasgo: combustível acabou
 */

/**
 * Propulsores: chama com núcleo quente (shader com ruído rolando, borda suave), brilho no
 * bocal, uma luz para o grupo, fumaça, poeira, faíscas e som. Cada âncora solta a chama ao
 * longo do seu -Y local; `ajustes` troca prumo, chama, fumaça e luz do grupo (bocal das costas
 * no dash, por exemplo).
 * @param {THREE.Scene} cena
 * @param {{
 *   ancoras: THREE.Object3D[],
 *   cores?: Partial<typeof CORES_PADRAO>,
 *   ajustes?: { prumo?: number, chama?: Partial<typeof CONFIG.chama>, fumaca?: Partial<typeof CONFIG.fumaca>, luz?: Partial<typeof CONFIG.luz>, som?: boolean },
 * }} descricao
 *   ajustes.som false: sem ronco (jatinhos de manobra, como os do drone)
 */
export function criarPropulsores(cena, { ancoras, cores = {}, ajustes = {} }) {
  const paleta = { ...CORES_PADRAO, ...cores };
  const cfg = {
    prumo: ajustes.prumo ?? CONFIG.prumo,
    chama: { ...CONFIG.chama, ...ajustes.chama },
    fumaca: { ...CONFIG.fumaca, ...ajustes.fumaca },
    luz: { ...CONFIG.luz, ...ajustes.luz },
  };
  const geoChama = criarGeometriaChama();
  const matChama = criarMaterialChama(paleta, 1.4, cfg.chama.cobertura);
  const matNucleo = criarMaterialChama({ ...paleta, chama: paleta.nucleo }, 2.2, 0);
  const texturaBrilho = criarTexturaBrilho();
  const matBrilho = new THREE.SpriteMaterial({
    map: texturaBrilho,
    color: paleta.chama,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const luz = new THREE.PointLight(paleta.luz, 0, cfg.luz.alcance, 2);
  cena.add(luz);
  const fumaca = criarFumaca(cena, 320);
  const faiscas = criarFaiscas(cena, CONFIG.faiscas.capacidade);
  const som = ajustes.som === false ? { decolar() {}, engasgar() {}, atualizar() {}, liberar() {} } : criarSomPropulsores();

  const bocais = ancoras.map((ancora) => {
    const chama = new THREE.Mesh(geoChama, matChama);
    const nucleo = new THREE.Mesh(geoChama, matNucleo);
    const brilho = new THREE.Sprite(matBrilho);
    for (const parte of [chama, nucleo, brilho]) {
      parte.visible = false;
      parte.frustumCulled = false;
      ancora.add(parte);
    }
    chama.renderOrder = 2;
    nucleo.renderOrder = 3;
    brilho.renderOrder = 3;
    brilho.position.set(0, -0.02, 0);
    return { ancora, chama, nucleo, brilho, acumFumaca: 0, acumFaiscas: 0, pos: new THREE.Vector3(), dir: new THREE.Vector3() };
  });

  let empuxo = 0;
  let tempo = 0;
  const tmpPos = new THREE.Vector3();
  const tmpVel = new THREE.Vector3();
  const centro = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();
  const giroJato = new THREE.Quaternion();

  /** Posição do bocal e direção do jato no mundo: o -Y local puxado para baixo por `prumo`. */
  function medir(b) {
    const e = b.ancora.matrixWorld.elements;
    b.pos.set(e[12], e[13], e[14]);
    b.dir.set(-e[4], -e[5], -e[6]).normalize().lerp(PARA_BAIXO, cfg.prumo).normalize();
  }

  /** Gira chama e núcleo (filhos da âncora) para o jato seguir `b.dir` no mundo. */
  function apontar(b) {
    b.ancora.getWorldQuaternion(tmpQuat).invert();
    giroJato.setFromUnitVectors(PARA_BAIXO, b.dir);
    tmpQuat.multiply(giroJato);
    b.chama.quaternion.copy(tmpQuat);
    b.nucleo.quaternion.copy(tmpQuat);
  }

  function aleatorio(saida, escala) {
    return saida.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(escala * 2);
  }

  function soltarPoeira() {
    const { nuvens, velocidade } = CONFIG.poeira;
    for (const b of bocais) {
      for (let i = 0; i < nuvens; i += 1) {
        const ang = (i / nuvens) * Math.PI * 2 + Math.random() * 0.4;
        tmpVel.set(Math.cos(ang) * velocidade, 0.25 + Math.random() * 0.4, Math.sin(ang) * velocidade);
        tmpPos.copy(b.pos).addScaledVector(b.dir, 0.05);
        fumaca.emitir(tmpPos, { velocidade: tmpVel, tamanho: [0.1, 0.55], vida: 0.9 + Math.random() * 0.3, cor: 0xd6cdbf, alfa: 0.42, subida: 0.25 });
      }
    }
  }

  function soltarFaisca(b, escala) {
    const { velocidade, vida } = CONFIG.faiscas;
    tmpPos.copy(b.pos).addScaledVector(b.dir, 0.04 + Math.random() * 0.1);
    aleatorio(tmpVel, velocidade * 0.35).addScaledVector(b.dir, velocidade * escala * (0.6 + Math.random() * 0.6));
    faiscas.emitir(tmpPos, tmpVel, vida[0] + Math.random() * (vida[1] - vida[0]));
  }

  function engasgar() {
    som.engasgar();
    for (const b of bocais) {
      for (let i = 0; i < CONFIG.engasgo.nuvens; i += 1) {
        tmpPos.copy(b.pos).addScaledVector(b.dir, 0.06);
        aleatorio(tmpVel, 0.5).addScaledVector(b.dir, 1.2);
        fumaca.emitir(tmpPos, { velocidade: tmpVel, tamanho: [0.06, 0.32], vida: 0.8, cor: 0x4a4541, alfa: 0.5, subida: 0.5 });
      }
      for (let i = 0; i < CONFIG.engasgo.faiscas / bocais.length; i += 1) soltarFaisca(b, 0.6);
    }
  }

  /**
   * @param {number} dt
   * @param {ComandoPropulsores} comando
   * @param {THREE.Vector3} velocidadeCorpo a fumaça herda um pouco do embalo
   */
  function atualizar(dt, comando, velocidadeCorpo) {
    tempo += dt;
    const alvo = comando.empuxo;
    const taxa = alvo > empuxo ? CONFIG.resposta.subir : CONFIG.resposta.descer;
    empuxo += (alvo - empuxo) * (1 - Math.exp(-taxa * dt));
    if (empuxo < 0.004) empuxo = 0;

    for (const b of bocais) medir(b);
    if (comando.ignicao) {
      som.decolar();
      for (const b of bocais) for (let i = 0; i < 10; i += 1) soltarFaisca(b, 1);
    }
    if (comando.poeira) soltarPoeira();
    if (comando.engasgo) engasgar();

    const aceso = empuxo > 0;
    const { raio, comprimentoBase, comprimentoExtra, tremulacao } = cfg.chama;
    matChama.uniforms.uTempo.value = tempo;
    matNucleo.uniforms.uTempo.value = tempo * 1.3;
    matChama.uniforms.uIntensidade.value = Math.min(1.6, 0.6 + empuxo);
    matNucleo.uniforms.uIntensidade.value = Math.min(1.8, 0.8 + empuxo);
    centro.set(0, 0, 0);
    for (const b of bocais) {
      b.chama.visible = aceso;
      b.nucleo.visible = aceso;
      b.brilho.visible = aceso;
      centro.add(b.pos).addScaledVector(b.dir, cfg.luz.recuo);
      if (!aceso) continue;
      apontar(b);
      const tremido = 1 + (Math.random() - 0.5) * 2 * tremulacao;
      const comprimento = (comprimentoBase + comprimentoExtra * empuxo * empuxo) * tremido;
      const r = raio * (0.75 + 0.25 * empuxo);
      b.chama.scale.set(r, comprimento, r);
      b.nucleo.scale.set(r * CONFIG.nucleo.raio, comprimento * CONFIG.nucleo.comprimento, r * CONFIG.nucleo.raio);
      const tamanhoBrilho = CONFIG.brilho.tamanho * (0.5 + 0.5 * empuxo) * tremido;
      b.brilho.scale.set(tamanhoBrilho, tamanhoBrilho, 1);

      b.acumFumaca += cfg.fumaca.porSegundo * empuxo * dt;
      while (b.acumFumaca >= 1) {
        b.acumFumaca -= 1;
        tmpPos.copy(b.pos).addScaledVector(b.dir, comprimento * (0.6 + Math.random() * 0.5));
        aleatorio(tmpVel, cfg.fumaca.espalhar).addScaledVector(b.dir, cfg.fumaca.velocidade).addScaledVector(velocidadeCorpo, cfg.fumaca.heranca);
        fumaca.emitir(tmpPos, { velocidade: tmpVel, tamanho: [0.05, 0.38], vida: 0.55 + Math.random() * 0.3, cor: 0xe2dbd0, alfa: 0.28 * empuxo, subida: 0.7 });
      }
      b.acumFaiscas += CONFIG.faiscas.porSegundo * Math.max(0, empuxo - 0.6) * dt;
      while (b.acumFaiscas >= 1) {
        b.acumFaiscas -= 1;
        soltarFaisca(b, 1);
      }
    }
    centro.divideScalar(Math.max(1, bocais.length));
    luz.position.copy(centro);
    luz.intensity = aceso ? cfg.luz.intensidade * empuxo * (0.85 + Math.random() * 0.3) : 0;

    fumaca.atualizar(dt);
    faiscas.atualizar(dt);
    som.atualizar(empuxo);
  }

  function liberar() {
    for (const b of bocais) {
      b.ancora.remove(b.chama, b.nucleo, b.brilho);
    }
    cena.remove(luz);
    luz.dispose();
    geoChama.dispose();
    matChama.dispose();
    matNucleo.dispose();
    matBrilho.dispose();
    texturaBrilho.dispose();
    fumaca.liberar();
    faiscas.liberar();
    som.liberar();
  }

  return {
    atualizar,
    liberar,
    get empuxo() {
      return empuxo;
    },
  };
}
