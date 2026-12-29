/** Fogueira e tochas da aldeia: lenha, brasa, chama em cartão, fagulha, fumaça e luz tremida. */
import * as THREE from "three";
import { criarSorteio } from "../../menus/comum/ruido.js";
import { criarTexturaRuido } from "../../menus/comum/texturas.js";

const VERTICE_CARTAO = /* glsl */ `
  attribute float aFase;
  attribute float aTipo;
  attribute float aDetalhe;
  varying vec2 vUv;
  varying float vFase;
  varying float vTipo;
  varying float vDetalhe;
  void main() {
    vUv = uv;
    vFase = aFase;
    vTipo = aTipo;
    vDetalhe = aDetalhe;
    vec3 centro = instanceMatrix[3].xyz;
    float w = length(instanceMatrix[0].xyz);
    float h = length(instanceMatrix[1].xyz);
    vec3 dir = normalize(vec3(cameraPosition.x - centro.x, 0.0, cameraPosition.z - centro.z));
    vec3 lado = vec3(dir.z, 0.0, -dir.x);
    vec3 mundo = centro + lado * position.x * w + vec3(0.0, (position.y + 0.5) * h, 0.0);
    gl_Position = projectionMatrix * viewMatrix * vec4(mundo, 1.0);
  }`;

const FRAGMENTO_CHAMA = /* glsl */ `
  uniform float uTempo;
  uniform float uPulso;
  uniform sampler2D tRuido;
  varying vec2 vUv;
  varying float vFase;
  varying float vTipo;
  varying float vDetalhe;
  void main() {
    float t = uTempo * (vTipo > 1.5 ? 1.35 : 1.0);
    float y = vUv.y;
    float n1 = texture2D(tRuido, vec2(vUv.x * 0.55 + vFase, y * 0.72 - t * 0.62)).r;
    float n2 = vDetalhe > 0.35 ? texture2D(tRuido, vec2(vUv.x * 1.35 - vFase * 1.7, y * 1.35 - t * 1.05)).g : n1;
    float n3 = vDetalhe > 0.7 ? texture2D(tRuido, vec2(vUv.x * 2.6 + vFase * 2.4, y * 2.15 - t * 1.7)).b : n2;
    float x = vUv.x - 0.5;
    x += (n1 - 0.5) * 0.30 * y;
    x += (n2 - 0.5) * 0.14 * y * vDetalhe;
    x += sin(y * 11.0 - t * 7.0 + vFase * 6.2832) * 0.028 * y * vDetalhe;
    float topo = 0.50 + n1 * 0.28 + n3 * 0.16;
    float largura = mix(vTipo > 0.5 && vTipo < 1.5 ? 0.36 : 0.50, 0.03, pow(clamp(y, 0.0, 1.0), 0.62));
    largura *= 0.72 + 0.4 * n2;
    float lingua = (n3 - 0.42) * 0.16 * y * vDetalhe;
    if (vTipo > 1.5) largura *= 0.9;
    float corpo = 1.0 - smoothstep(largura * 0.1, largura, abs(x));
    float corpoB = 1.0 - smoothstep(largura * 0.08, largura * 0.62, abs(x - lingua - (n1 - 0.5) * 0.08));
    corpo = max(corpo, corpoB * mix(0.55, 0.9, vDetalhe));
    corpo *= smoothstep(0.0, 0.06, y);
    corpo *= 1.0 - smoothstep(topo * 0.48, topo, y + (n2 - 0.5) * 0.24);
    corpo *= 0.62 + 0.38 * n3;
    float nucleo = corpo * (1.0 - smoothstep(0.0, 0.17, abs(x))) * (1.0 - y * 0.9);
    float quente = corpo * (1.0 - y);
    vec3 cor = mix(vec3(0.62, 0.06, 0.01), vec3(1.0, 0.34, 0.04), corpo);
    cor = mix(cor, vec3(1.0, 0.74, 0.20), quente);
    cor = mix(cor, vec3(1.0, 0.96, 0.78), nucleo * nucleo);
    float intensidade = corpo * (0.72 + quente * 0.85 + nucleo * 1.15) * uPulso;
    intensidade *= 1.0 - smoothstep(0.94, 1.0, y);
    if (intensidade < 0.02) discard;
    gl_FragColor = vec4(cor * intensidade, 1.0);
  }`;

const FRAGMENTO_HALO = /* glsl */ `
  uniform float uPulso;
  varying vec2 vUv;
  void main() {
    float d = length((vUv - vec2(0.5, 0.28)) * vec2(1.55, 1.15));
    float a = pow(max(1.0 - d, 0.0), 2.3);
    gl_FragColor = vec4(vec3(1.0, 0.42, 0.10) * a * 0.16 * uPulso, 1.0);
  }`;

const FRAGMENTO_FUMACA = /* glsl */ `
  uniform float uTempo;
  uniform sampler2D tRuido;
  varying vec2 vUv;
  varying float vFase;
  void main() {
    float y = vUv.y;
    float n = texture2D(tRuido, vec2(vUv.x * 0.85 + vFase, y * 0.7 - uTempo * 0.07)).r;
    float n2 = texture2D(tRuido, vec2(vUv.x * 2.0 - vFase, y * 1.5 - uTempo * 0.11)).g;
    float x = vUv.x - 0.5 - y * y * 0.16 - sin(y * 4.5 - uTempo * 0.45 + vFase * 6.0) * 0.05 * y + (n - 0.5) * 0.18 * y;
    float largura = 0.08 + y * 0.28;
    float forma = 1.0 - smoothstep(0.0, largura, abs(x));
    float a = forma * smoothstep(0.22, 0.68, n * 0.6 + n2 * 0.45);
    a *= smoothstep(0.0, 0.14, y) * (1.0 - smoothstep(0.38, 0.96, y)) * 0.32;
    if (a < 0.01) discard;
    vec3 cor = mix(vec3(0.42, 0.28, 0.18), vec3(0.38, 0.34, 0.30), smoothstep(0.0, 0.55, y));
    gl_FragColor = vec4(cor, a);
  }`;

const FAIXAS_FOGO = [16, 28, 42];
const HISTERESE_FOGO = 1.4;

function tremeluzir(tempo, fase) {
  return 0.86
    + Math.sin(tempo * 11.3 + fase) * 0.07
    + Math.sin(tempo * 23.1 + fase * 1.7) * 0.04
    + Math.sin(tempo * 3.7 + fase * 0.6) * 0.05;
}

function escolherNivel(dist, atual) {
  let nivel = atual;
  while (nivel < 3 && dist > FAIXAS_FOGO[nivel] + HISTERESE_FOGO) nivel += 1;
  while (nivel > 0 && dist < FAIXAS_FOGO[nivel - 1] - HISTERESE_FOGO) nivel -= 1;
  return nivel;
}

function detalheDoNivel(nivel) {
  return nivel <= 0 ? 1 : nivel === 1 ? 0.55 : 0.2;
}

function cartoes(lista, material) {
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.setAttribute("aFase", new THREE.InstancedBufferAttribute(new Float32Array(lista.map((c) => c.fase)), 1));
  geo.setAttribute("aTipo", new THREE.InstancedBufferAttribute(new Float32Array(lista.map((c) => c.tipo ?? 0)), 1));
  geo.setAttribute("aDetalhe", new THREE.InstancedBufferAttribute(new Float32Array(lista.length).fill(1), 1));
  const malha = new THREE.InstancedMesh(geo, material, lista.length);
  const m = new THREE.Matrix4();
  lista.forEach((c, i) => malha.setMatrixAt(i, m.makeScale(c.w, c.h, 1).setPosition(c.p[0], c.p[1], c.p[2])));
  malha.instanceMatrix.needsUpdate = true;
  malha.frustumCulled = false;
  malha.castShadow = false;
  malha.receiveShadow = false;
  return malha;
}

function pousarCartao(malha, lista, i, visivel) {
  const c = lista[i];
  const m = new THREE.Matrix4();
  if (visivel) m.makeScale(c.w, c.h, 1).setPosition(c.p[0], c.p[1], c.p[2]);
  else m.makeScale(0, 0, 0).setPosition(c.p[0], c.p[1], c.p[2]);
  malha.setMatrixAt(i, m);
}

function materialCartao(fragmento, ruido, extras = {}) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: extras.aditivo === false ? THREE.NormalBlending : THREE.AdditiveBlending,
    uniforms: {
      uTempo: extras.tempo,
      uPulso: extras.pulso,
      tRuido: { value: ruido },
    },
    vertexShader: VERTICE_CARTAO,
    fragmentShader: fragmento,
  });
}

function criarFaiscas(capacidade) {
  const pos = new Float32Array(capacidade * 3);
  const cor = new Float32Array(capacidade * 3);
  const tam = new Float32Array(capacidade);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aCor", new THREE.BufferAttribute(cor, 3));
  geo.setAttribute("aTam", new THREE.BufferAttribute(tam, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uEscala: { value: 280 } },
    vertexShader: /* glsl */ `
      attribute vec3 aCor;
      attribute float aTam;
      uniform float uEscala;
      varying vec3 vCor;
      void main() {
        vCor = aCor;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(uEscala * aTam / max(0.08, -mv.z), 1.5, 18.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vCor;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = 1.0 - smoothstep(0.15, 0.5, d);
        if (a < 0.02) discard;
        gl_FragColor = vec4(vCor * a * a, 1.0);
      }`,
  });
  const pontos = new THREE.Points(geo, mat);
  pontos.frustumCulled = false;
  pontos.renderOrder = 6;
  const vida = new Float32Array(capacidade);
  const vel = new Float32Array(capacidade * 3);
  const idade = new Float32Array(capacidade);
  return { pontos, geo, mat, pos, cor, tam, vida, vel, idade, capacidade };
}

/**
 * @param {{
 *   fogueira: [number, number],
 *   tochas: [number, number][],
 * }} layout
 */
export function criarFogoAldeia(layout) {
  const grupo = new THREE.Group();
  grupo.name = "fogo-aldeia";
  const disposaveis = [];
  const guardar = (d) => (disposaveis.push(d), d);
  const sorteio = criarSorteio(4402);
  const ruido = guardar(criarTexturaRuido(128));
  const uTempo = { value: 0 };
  const uPulso = { value: 1 };

  const pedra = guardar(new THREE.MeshStandardMaterial({ color: 0x6d6256, roughness: 0.94 }));
  const madeira = guardar(new THREE.MeshStandardMaterial({ color: 0x5a3b24, roughness: 0.88 }));
  const carvao = guardar(new THREE.MeshStandardMaterial({ color: 0x241810, roughness: 0.92 }));
  const brasa = guardar(new THREE.MeshStandardMaterial({
    color: 0x2a140c,
    emissive: 0xc43a10,
    emissiveIntensity: 0.55,
    roughness: 0.82,
  }));
  const pano = guardar(new THREE.MeshStandardMaterial({ color: 0x3a2618, roughness: 0.96 }));
  const cinza = guardar(new THREE.MeshStandardMaterial({ color: 0x2c241c, roughness: 1 }));

  const [fx, fz] = layout.fogueira;
  const fogueira = new THREE.Group();
  fogueira.name = "fogueira";
  fogueira.position.set(fx, 0, fz);

  const leito = new THREE.Mesh(guardar(new THREE.CircleGeometry(0.42, 18).rotateX(-Math.PI / 2)), cinza);
  leito.position.y = 0.02;
  leito.receiveShadow = true;
  fogueira.add(leito);

  for (let i = 0; i < 13; i += 1) {
    const a = (i / 13) * Math.PI * 2 + sorteio() * 0.12;
    const r = 0.4 + sorteio() * 0.05;
    const s = 0.075 + sorteio() * 0.035;
    const rocha = new THREE.Mesh(guardar(new THREE.DodecahedronGeometry(s, 0)), pedra);
    rocha.position.set(Math.cos(a) * r, s * 0.38, Math.sin(a) * r);
    rocha.rotation.set(sorteio() * 0.8, a + sorteio(), sorteio() * 0.5);
    rocha.scale.set(1.25 + sorteio() * 0.3, 0.55 + sorteio() * 0.2, 0.95 + sorteio() * 0.25);
    rocha.castShadow = true;
    rocha.receiveShadow = true;
    fogueira.add(rocha);
  }

  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI + 0.25;
    const tronco = new THREE.Mesh(guardar(new THREE.CylinderGeometry(0.038, 0.05, 0.5, 7)), i % 2 ? carvao : madeira);
    tronco.position.set(0, 0.055 + (i % 2) * 0.03, 0);
    tronco.rotation.z = Math.PI / 2;
    tronco.rotation.y = a;
    tronco.castShadow = true;
    fogueira.add(tronco);
  }
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    const graveto = new THREE.Mesh(guardar(new THREE.CylinderGeometry(0.014, 0.02, 0.34, 5)), carvao);
    graveto.position.set(Math.cos(a) * 0.06, 0.16, Math.sin(a) * 0.06);
    graveto.rotation.z = Math.cos(a) * 0.7;
    graveto.rotation.x = Math.sin(a) * 0.7;
    graveto.castShadow = true;
    fogueira.add(graveto);
  }

  const detalhesFogueira = new THREE.Group();
  detalhesFogueira.name = "fogueira-perto";
  fogueira.add(detalhesFogueira);

  for (let i = 0; i < 10; i += 1) {
    const a = sorteio() * Math.PI * 2;
    const r = sorteio() * 0.15;
    const pedaco = new THREE.Mesh(guardar(new THREE.DodecahedronGeometry(0.028 + sorteio() * 0.018, 0)), brasa);
    pedaco.position.set(Math.cos(a) * r, 0.04, Math.sin(a) * r);
    pedaco.scale.y = 0.55;
    detalhesFogueira.add(pedaco);
  }

  const poco = new THREE.Mesh(
    guardar(new THREE.CircleGeometry(1.15, 24).rotateX(-Math.PI / 2)),
    guardar(new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uPulso },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uPulso;
        varying vec2 vUv;
        void main() {
          float d = length(vUv - 0.5) * 2.0;
          float a = pow(max(1.0 - d, 0.0), 1.8) * 0.12 * uPulso;
          gl_FragColor = vec4(vec3(1.0, 0.38, 0.08) * a, 1.0);
        }`,
    })),
  );
  poco.position.y = 0.03;
  poco.renderOrder = 1;
  detalhesFogueira.add(poco);
  grupo.add(fogueira);

  const luzFogueira = new THREE.PointLight(0xff8a38, 6.2, 11, 2);
  luzFogueira.position.set(fx, 0.85, fz);
  grupo.add(luzFogueira);

  const tochas = [];
  const luzesTocha = [];
  const detalhesTocha = [];
  for (const [x, z] of layout.tochas) {
    const tocha = new THREE.Group();
    tocha.name = "tocha";
    tocha.position.set(x, 0, z);
    const perto = new THREE.Group();
    perto.name = "tocha-perto";
    const haste = new THREE.Mesh(guardar(new THREE.CylinderGeometry(0.038, 0.052, 1.72, 7)), madeira);
    haste.position.y = 0.86;
    haste.castShadow = true;
    const cabeca = new THREE.Mesh(
      guardar(new THREE.LatheGeometry([
        new THREE.Vector2(0.048, 1.5),
        new THREE.Vector2(0.07, 1.58),
        new THREE.Vector2(0.082, 1.68),
        new THREE.Vector2(0.07, 1.78),
        new THREE.Vector2(0.038, 1.86),
      ], 8)),
      pano,
    );
    cabeca.castShadow = true;
    tocha.add(haste, cabeca, perto);
    for (const [y, r] of [[1.58, 0.074], [1.72, 0.078]]) {
      const atilho = new THREE.Mesh(guardar(new THREE.TorusGeometry(r, 0.008, 5, 12)), madeira);
      atilho.rotation.x = Math.PI / 2;
      atilho.position.y = y;
      perto.add(atilho);
    }
    const nucleo = new THREE.Mesh(guardar(new THREE.SphereGeometry(0.024, 8, 6)), brasa);
    nucleo.position.y = 1.84;
    perto.add(nucleo);
    grupo.add(tocha);
    tochas.push(tocha);
    detalhesTocha.push(perto);
    const luz = new THREE.PointLight(0xff9440, 2.2, 6.5, 2);
    luz.position.set(x, 1.85, z);
    grupo.add(luz);
    luzesTocha.push(luz);
  }

  const fontes = [
    { x: fx, y: 0.7, z: fz, luz: null },
    ...layout.tochas.map(([x, z]) => ({ x, y: 1.85, z, luz: null })),
  ];
  const niveis = fontes.map(() => 0);
  const chamas = [
    { p: [fx, 0.14, fz], w: 0.78, h: 0.95, fase: sorteio(), tipo: 0, fonte: 0, ate: 3 },
    { p: [fx - 0.1, 0.16, fz], w: 0.4, h: 0.78, fase: sorteio(), tipo: 0, fonte: 0, ate: 0 },
    { p: [fx + 0.11, 0.15, fz], w: 0.36, h: 0.86, fase: sorteio(), tipo: 0, fonte: 0, ate: 0 },
    { p: [fx + 0.02, 0.16, fz], w: 0.4, h: 0.7, fase: sorteio(), tipo: 1, fonte: 0, ate: 1 },
    { p: [fx - 0.02, 0.12, fz], w: 0.22, h: 0.42, fase: sorteio(), tipo: 1, fonte: 0, ate: 0 },
  ];
  const halos = [{ p: [fx, 0.06, fz], w: 1.8, h: 1.2, fase: 0, tipo: 0, fonte: 0, ate: 3 }];
  const fumacas = [
    { p: [fx - 0.06, 0.85, fz], w: 0.9, h: 1.6, fase: sorteio(), tipo: 0, fonte: 0, ate: 1 },
    { p: [fx + 0.1, 1.15, fz - 0.04], w: 1.15, h: 1.9, fase: sorteio(), tipo: 0, fonte: 0, ate: 0 },
  ];
  layout.tochas.forEach(([x, z], i) => {
    const fonte = i + 1;
    chamas.push(
      { p: [x, 1.8, z], w: 0.4, h: 0.58, fase: sorteio(), tipo: 2, fonte, ate: 3 },
      { p: [x - 0.025, 1.82, z], w: 0.22, h: 0.46, fase: sorteio(), tipo: 2, fonte, ate: 0 },
      { p: [x, 1.84, z], w: 0.18, h: 0.34, fase: sorteio(), tipo: 1, fonte, ate: 1 },
    );
    halos.push({ p: [x, 1.62, z], w: 0.7, h: 0.62, fase: 0, tipo: 0, fonte, ate: 3 });
    fumacas.push({ p: [x, 2.05, z], w: 0.32, h: 0.7, fase: sorteio(), tipo: 0, fonte, ate: 0 });
  });

  const malhaChama = cartoes(chamas, guardar(materialCartao(FRAGMENTO_CHAMA, ruido, { tempo: uTempo, pulso: uPulso })));
  const malhaHalo = cartoes(halos, guardar(materialCartao(FRAGMENTO_HALO, ruido, { tempo: uTempo, pulso: uPulso })));
  const malhaFumaca = cartoes(fumacas, guardar(materialCartao(FRAGMENTO_FUMACA, ruido, { tempo: uTempo, pulso: uPulso, aditivo: false })));
  malhaFumaca.renderOrder = 3;
  malhaHalo.renderOrder = 4;
  malhaChama.renderOrder = 5;
  grupo.add(malhaFumaca, malhaHalo, malhaChama);
  guardar(malhaChama);
  guardar(malhaHalo);
  guardar(malhaFumaca);

  const faiscas = criarFaiscas(56);
  const labaredas = criarFaiscas(42);
  labaredas.mat.fragmentShader = /* glsl */ `
      varying vec3 vCor;
      void main() {
        vec2 c = (gl_PointCoord - 0.5) * 2.0;
        float d = length(vec2(c.x * 1.35, c.y * 0.85 + 0.15));
        float a = 1.0 - smoothstep(0.15, 1.0, d);
        if (a < 0.02) discard;
        gl_FragColor = vec4(vCor * a * a * 1.4, 1.0);
      }`;
  labaredas.mat.needsUpdate = true;
  guardar(faiscas.geo);
  guardar(faiscas.mat);
  guardar(labaredas.geo);
  guardar(labaredas.mat);
  grupo.add(faiscas.pontos, labaredas.pontos);

  const focos = [
    { x: fx, y: 0.28, z: fz, espalha: 0.16, sobe: 1.15, chance: 1 },
    ...layout.tochas.map(([x, z]) => ({ x, y: 1.82, z, espalha: 0.04, sobe: 0.7, chance: 0.35 })),
  ];

  const focosPerto = [];
  function sortearFoco() {
    if (!focosPerto.length) return null;
    return focosPerto[Math.floor(sorteio() * focosPerto.length)];
  }

  function nascer(i) {
    const foco = sortearFoco();
    if (!foco || (sorteio() > foco.chance && foco.chance < 1)) {
      faiscas.vida[i] = 0;
      faiscas.tam[i] = 0;
      return;
    }
    const a = sorteio() * Math.PI * 2;
    const r = sorteio() * foco.espalha;
    faiscas.pos[i * 3] = foco.x + Math.cos(a) * r;
    faiscas.pos[i * 3 + 1] = foco.y;
    faiscas.pos[i * 3 + 2] = foco.z + Math.sin(a) * r;
    faiscas.vel[i * 3] = (sorteio() - 0.5) * 0.35;
    faiscas.vel[i * 3 + 1] = foco.sobe * (0.7 + sorteio() * 0.7);
    faiscas.vel[i * 3 + 2] = (sorteio() - 0.5) * 0.35;
    faiscas.vida[i] = 0.35 + sorteio() * 0.7;
    faiscas.idade[i] = 0;
    faiscas.tam[i] = 0.018 + sorteio() * 0.03;
  }
  function nascerLabareda(i) {
    const foco = focosPerto.length ? focosPerto[i % focosPerto.length] : null;
    if (!foco) {
      labaredas.vida[i] = 0;
      labaredas.tam[i] = 0;
      return;
    }
    const a = sorteio() * Math.PI * 2;
    const r = sorteio() * foco.espalha * 0.8;
    labaredas.pos[i * 3] = foco.x + Math.cos(a) * r;
    labaredas.pos[i * 3 + 1] = foco.y - 0.04;
    labaredas.pos[i * 3 + 2] = foco.z + Math.sin(a) * r;
    labaredas.vel[i * 3] = (sorteio() - 0.5) * 0.18;
    labaredas.vel[i * 3 + 1] = foco.sobe * (0.45 + sorteio() * 0.35);
    labaredas.vel[i * 3 + 2] = (sorteio() - 0.5) * 0.18;
    labaredas.vida[i] = 0.28 + sorteio() * 0.32;
    labaredas.idade[i] = sorteio() * labaredas.vida[i];
    labaredas.tam[i] = foco.chance < 1 ? 0.05 : 0.09;
  }
  function andar(sistema, dt, nascerDeNovo, chama) {
    for (let i = 0; i < sistema.capacidade; i += 1) {
      if (sistema.vida[i] <= 0) {
        nascerDeNovo(i);
        continue;
      }
      sistema.idade[i] += dt;
      const t = sistema.idade[i] / sistema.vida[i];
      if (t >= 1) {
        nascerDeNovo(i);
        continue;
      }
      sistema.vel[i * 3 + 1] += dt * (chama ? 0.05 : 0.15);
      sistema.pos[i * 3] += sistema.vel[i * 3] * dt;
      sistema.pos[i * 3 + 1] += sistema.vel[i * 3 + 1] * dt;
      sistema.pos[i * 3 + 2] += sistema.vel[i * 3 + 2] * dt;
      const vivo = 1 - t;
      sistema.cor[i * 3] = 1;
      sistema.cor[i * 3 + 1] = chama ? 0.55 + vivo * 0.35 : 0.45 + vivo * 0.4;
      sistema.cor[i * 3 + 2] = chama ? 0.12 + vivo * 0.2 : 0.08 + vivo * 0.12;
      sistema.tam[i] = chama ? 0.045 + vivo * 0.07 : 0.012 + vivo * 0.028;
    }
    sistema.geo.attributes.position.needsUpdate = true;
    sistema.geo.attributes.aCor.needsUpdate = true;
    sistema.geo.attributes.aTam.needsUpdate = true;
  }

  fontes[0].luz = luzFogueira;
  luzesTocha.forEach((luz, i) => {
    fontes[i + 1].luz = luz;
  });

  const matrizLod = { chama: false, halo: false, fumaca: false };
  function aplicarCartoes(malha, lista, chave) {
    const detalhe = malha.geometry.getAttribute("aDetalhe");
    lista.forEach((c, i) => {
      const nivel = niveis[c.fonte];
      pousarCartao(malha, lista, i, nivel <= c.ate);
      detalhe.setX(i, detalheDoNivel(nivel));
    });
    malha.instanceMatrix.needsUpdate = true;
    detalhe.needsUpdate = true;
    matrizLod[chave] = true;
  }

  let observador = null;
  function aplicarLod(camera) {
    if (!camera) return;
    observador = camera;
    let mudou = false;
    fontes.forEach((fonte, i) => {
      const dist = Math.hypot(camera.x - fonte.x, camera.y - fonte.y, camera.z - fonte.z);
      const nivel = escolherNivel(dist, niveis[i]);
      if (nivel !== niveis[i]) {
        niveis[i] = nivel;
        mudou = true;
      }
    });
    if (!mudou && matrizLod.chama) return;
    aplicarCartoes(malhaChama, chamas, "chama");
    aplicarCartoes(malhaHalo, halos, "halo");
    aplicarCartoes(malhaFumaca, fumacas, "fumaca");
    detalhesFogueira.visible = niveis[0] === 0;
    detalhesTocha.forEach((g, i) => {
      g.visible = niveis[i + 1] === 0;
    });
    focosPerto.length = 0;
    focos.forEach((foco, i) => {
      if (niveis[i] === 0) focosPerto.push(foco);
    });
    const particulas = focosPerto.length > 0;
    faiscas.pontos.visible = particulas;
    labaredas.pontos.visible = particulas;
  }
  aplicarLod({ x: fx, y: 1.6, z: fz + 6 });
  for (let i = 0; i < faiscas.capacidade; i += 1) nascer(i);
  for (let i = 0; i < labaredas.capacidade; i += 1) nascerLabareda(i);

  let tempo = 0;
  return {
    grupo,
    atualizar(dt, quadro) {
      if (quadro?.camera?.position) aplicarLod(quadro.camera.position);
      tempo += dt;
      uTempo.value = tempo;
      const pulso = tremeluzir(tempo, 0.4);
      uPulso.value = pulso;
      brasa.emissiveIntensity = 0.4 + pulso * 0.28;
      luzFogueira.color.setRGB(1, 0.48 + pulso * 0.08, 0.18);
      fontes.forEach((fonte, i) => {
        const base = i === 0 ? 5.2 + pulso * 1.8 : 1.6 + tremeluzir(tempo, 1.3 + i * 1.7) * 1.1;
        const fade = niveis[i] >= 3 ? 0 : niveis[i] === 2 ? 0.4 : niveis[i] === 1 ? 0.8 : 1;
        fonte.luz.intensity = base * fade;
      });
      if (focosPerto.length) {
        andar(faiscas, dt, nascer, false);
        andar(labaredas, dt, nascerLabareda, true);
      }
    },
    sincronizarVista(quadro) {
      aplicarLod(quadro?.camera?.position ?? quadro?.foco ?? observador);
    },
    liberar() {
      grupo.removeFromParent();
      for (const d of disposaveis) d.dispose();
    },
  };
}
