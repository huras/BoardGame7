import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { criarSorteio } from "../../../../manequim-lowpoly/geometria.js";
import { aplicarLuzCeu } from "./iluminacao-galeria.js";
import { CANION, GALERIA, X_FIM, X_INICIO } from "./medidas-galeria.js";

/**
 * Cânion vulcânico na frente da galeria, fim de tarde.
 * - Céu: domo que acompanha a câmera (gradiente, brilho do sol atrás da borda norte, nuvens
 *   ralas de cinza); o mesmo domo vira o mapa de reflexo (PMREM) dos materiais da galeria.
 * - Rocha: folhas deslocadas por ruído (parede norte com o rasgo da galeria, parede sul, serra
 *   ao longe e o fundo com o rio de lava). Sombreamento triplanar com a textura da caverna, em
 *   duas escalas, estratos de basalto, sol analítico acima da linha de sombra da borda norte e o
 *   brilho vermelho da lava subindo pelas paredes.
 */

const CENTRO_X = (X_INICIO + X_FIM) / 2;
const METADE = CANION.comprimento / 2;
const RAIO_CEU = 1500;
const COR_SOL = new THREE.Color(0xffc08a).multiplyScalar(3.2);
const SOL = new THREE.Vector3(...CANION.sol).normalize();
/** Inclinação da linha de sombra: quanto ela desce por metro afastando da borda norte. */
const INCLINACAO_SOMBRA = SOL.y / -SOL.z;

/* ======================= ruído ======================= */

function criarRuido(semente) {
  const sorteio = criarSorteio(semente);
  const tabela = new Float32Array(1024);
  for (let i = 0; i < tabela.length; i += 1) tabela[i] = sorteio() * 2 - 1;
  const h = (i, j) => tabela[((i * 73856093) ^ (j * 19349663)) & 1023];
  const suave = (t) => t * t * (3 - 2 * t);
  function ruido(x, y) {
    const i = Math.floor(x);
    const j = Math.floor(y);
    const fx = suave(x - i);
    const fy = suave(y - j);
    const a = h(i, j) + (h(i + 1, j) - h(i, j)) * fx;
    const b = h(i, j + 1) + (h(i + 1, j + 1) - h(i, j + 1)) * fx;
    return a + (b - a) * fy;
  }
  /** Soma de oitavas (−1..1 aproximadamente). */
  return function fbm(x, y, oitavas = 4) {
    let soma = 0;
    let amp = 0.5;
    let f = 1;
    for (let o = 0; o < oitavas; o += 1) {
      soma += ruido(x * f, y * f) * amp;
      f *= 2.03;
      amp *= 0.5;
    }
    return soma;
  };
}

/**
 * Folha de rocha sobre uma grade (x, y) com z = f(x, y), virada para +z (ou −z se `inverter`).
 * @param {{ x: [number, number], y: [number, number], passoX: number, passoY: number,
 *   z: (x: number, y: number) => number, inverter?: boolean }} p
 */
function folha({ x, y, passoX, passoY, z, inverter = false }) {
  const nx = Math.max(1, Math.round((x[1] - x[0]) / passoX));
  const ny = Math.max(1, Math.round((y[1] - y[0]) / passoY));
  const posicoes = new Float32Array((nx + 1) * (ny + 1) * 3);
  let k = 0;
  for (let j = 0; j <= ny; j += 1) {
    const py = y[0] + ((y[1] - y[0]) * j) / ny;
    for (let i = 0; i <= nx; i += 1) {
      const px = x[0] + ((x[1] - x[0]) * i) / nx;
      posicoes[k++] = px;
      posicoes[k++] = py;
      posicoes[k++] = z(px, py);
    }
  }
  const indices = [];
  for (let j = 0; j < ny; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      const a = j * (nx + 1) + i;
      const b = a + 1;
      const c = a + nx + 1;
      const d = c + 1;
      if (inverter) indices.push(a, c, b, b, c, d);
      else indices.push(a, b, c, b, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(posicoes, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Chão: grade (x, z) com y = f(x, z), virada para cima. */
function chao({ x, z, passoX, passoZ, y }) {
  const geo = folha({ x, y: z, passoX, passoY: passoZ, z: (px, pz) => y(px, pz), inverter: true });
  // A folha foi montada em (x, y = z, z = altura): troca os eixos.
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const zMundo = pos.getY(i);
    pos.setY(i, pos.getZ(i));
    pos.setZ(i, zMundo);
  }
  geo.computeVertexNormals();
  return geo;
}

/* ======================= céu ======================= */

const VERTEX_CEU = /* glsl */ `
  varying vec3 vDirecao;
  void main() {
    vDirecao = position;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_Position.z = gl_Position.w;
  }
`;

const FRAGMENT_CEU = /* glsl */ `
  uniform vec3 uSol;
  uniform vec3 uZenite;
  uniform vec3 uHorizonte;
  uniform vec3 uBrilho;
  uniform vec3 uChao;
  uniform float uTempo;
  varying vec3 vDirecao;
  float hashCeu(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5453); }
  float ruidoCeu(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hashCeu(i), hashCeu(i + vec2(1.0, 0.0)), u.x), mix(hashCeu(i + vec2(0.0, 1.0)), hashCeu(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbmCeu(vec2 p) {
    float s = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) { s += ruidoCeu(p) * a; p = p * 2.1 + 3.7; a *= 0.5; }
    return s;
  }
  void main() {
    vec3 d = normalize(vDirecao);
    float alto = clamp(d.y, 0.0, 1.0);
    vec3 cor = mix(uHorizonte, uZenite, pow(alto, 0.55));
    float s = max(dot(d, uSol), 0.0);
    cor += uBrilho * (pow(s, 6.0) * 0.55 + pow(s, 48.0) * 1.4);
    // Nuvens ralas de cinza, esticadas pelo vento ao longo do cânion.
    if (d.y > 0.01) {
      vec2 p = d.xz / (d.y + 0.12) * vec2(0.55, 1.4) + vec2(uTempo * 0.004, 0.0);
      float n = fbmCeu(p * 1.3);
      float nuvem = smoothstep(0.48, 0.78, n) * smoothstep(0.01, 0.2, d.y);
      vec3 corNuvem = mix(uHorizonte * 0.82, uBrilho * 0.5 + uHorizonte * 0.6, pow(s, 3.0));
      cor = mix(cor, corNuvem, nuvem * 0.7);
    }
    // Abaixo do horizonte: a neblina engole tudo, escurecendo para o fundo do cânion.
    cor = mix(cor, mix(uHorizonte, uChao, smoothstep(0.0, -0.35, d.y)), step(d.y, 0.0));
    gl_FragColor = vec4(cor, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function materialCeu(tempo, corNeblina) {
  return new THREE.ShaderMaterial({
    vertexShader: VERTEX_CEU,
    fragmentShader: FRAGMENT_CEU,
    uniforms: {
      uSol: { value: SOL.clone() },
      uZenite: { value: new THREE.Color(0x40536f) },
      uHorizonte: { value: corNeblina.clone() },
      uBrilho: { value: new THREE.Color(0xe0a066) },
      uChao: { value: new THREE.Color(0x1d1a19) },
      uTempo: tempo,
    },
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    fog: false,
  });
}

/* ======================= rocha ======================= */

/**
 * Rocha do cânion: triplanar em duas escalas sobre a textura de basalto da caverna, estratos,
 * sol analítico e brilho da lava. Usa a luz do céu da galeria (fora da galeria o céu é inteiro).
 */
function materialRocha({ mapa, luzCeu, cor, chave }) {
  // Dupla face: as folhas têm bordas soltas e nenhuma fresta pode mostrar o céu por trás.
  const material = new THREE.MeshStandardMaterial({ color: cor, roughness: 0.93, metalness: 0.02, side: THREE.DoubleSide });
  const uniforms = {
    uMapaCanion: { value: mapa },
    uSolCanion: { value: SOL.clone() },
    uCorSolCanion: { value: COR_SOL.clone() },
    uLavaY: { value: CANION.rio.y },
  };
  aplicarLuzCeu(material, {
    ...luzCeu,
    chave,
    ajuste(shader) {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vNormalCanion;")
        .replace("#include <project_vertex>", "#include <project_vertex>\nvNormalCanion = normalize(mat3(modelMatrix) * objectNormal);");
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          /* glsl */ `#include <common>
          uniform sampler2D uMapaCanion;
          uniform vec3 uSolCanion;
          uniform vec3 uCorSolCanion;
          uniform float uLavaY;
          varying vec3 vNormalCanion;
          vec3 triCanion(vec3 p, vec3 w) {
            return texture2D(uMapaCanion, p.zy).rgb * w.x + texture2D(uMapaCanion, p.xz).rgb * w.y + texture2D(uMapaCanion, p.xy).rgb * w.z;
          }`,
        )
        .replace(
          "#include <map_fragment>",
          /* glsl */ `
          vec3 nCanion = normalize(vNormalCanion);
          vec3 wCanion = pow(abs(nCanion), vec3(4.0));
          wCanion /= dot(wCanion, vec3(1.0));
          vec3 grande = triCanion(vMundoCeu * 0.018, wCanion);
          vec3 miudo = triCanion(vMundoCeu * 0.11 + 0.31, wCanion);
          // A textura da caverna é escura e tem as rachaduras de lava: entra só a luminância, como
          // variação em volta da cor base da rocha.
          float lumGrande = dot(grande, vec3(0.299, 0.587, 0.114));
          float lumMiudo = dot(miudo, vec3(0.299, 0.587, 0.114));
          diffuseColor.rgb *= (0.6 + lumGrande * 1.4) * (0.75 + lumMiudo * 0.8);
          // Estratos de basalto: faixas horizontais onduladas, mais escuras e mais claras.
          float estrato = sin(vMundoCeu.y * 0.21 + sin(vMundoCeu.x * 0.006) * 3.0 + sin(vMundoCeu.x * 0.023) * 0.8);
          diffuseColor.rgb *= 0.86 + 0.14 * estrato + 0.1 * smoothstep(0.92, 1.0, estrato);
          // Topos planos pegam poeira clara.
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.39, 0.36), smoothstep(0.75, 0.95, nCanion.y) * 0.5);`,
        )
        .replace(
          "#include <emissivemap_fragment>",
          /* glsl */ `#include <emissivemap_fragment>
          // Brasa só na beira da lava; mais acima a parede só pega um reflexo fraco.
          float alturaLava = max(vMundoCeu.y - uLavaY, 0.0);
          float lavaCanion = exp(-alturaLava / 5.0) * 1.4 + exp(-alturaLava / 40.0) * 0.25;
          totalEmissiveRadiance += vec3(1.0, 0.3, 0.06) * diffuseColor.rgb * lavaCanion;`,
        )
        .replace(
          "#include <lights_fragment_end>",
          /* glsl */ `
          {
            float linha = ${CANION.bordaNorte.y.toFixed(1)} - (vMundoCeu.z - ${CANION.bordaNorte.z.toFixed(1)}) * ${INCLINACAO_SOMBRA.toFixed(4)};
            linha += sin(vMundoCeu.x * 0.0131) * 16.0 + sin(vMundoCeu.x * 0.0417 + 1.7) * 6.0;
            float luz = smoothstep(linha - 10.0, linha + 10.0, vMundoCeu.y);
            float nl = max(dot(normalize(vNormalCanion), uSolCanion), 0.0);
            reflectedLight.directDiffuse += BRDF_Lambert(material.diffuseColor) * uCorSolCanion * nl * luz;
          }
          #include <lights_fragment_end>`,
        );
    },
  });
  return material;
}

/**
 * @param {{
 *   grupo: THREE.Object3D,
 *   renderer: THREE.WebGLRenderer,
 *   texturas: { rocha: THREE.Texture, basalto: THREE.Texture, calor: THREE.Texture },
 *   fatorCeu: { value: number },
 *   corNeblina: THREE.ColorRepresentation,
 * }} p
 */
export function criarCanion({ grupo, renderer, texturas, fatorCeu, corNeblina }) {
  const disposaveis = [];
  const tempo = { value: 0 };

  /* ---------- céu e reflexo ---------- */
  const geoCeu = new THREE.SphereGeometry(RAIO_CEU, 48, 24);
  const matCeu = materialCeu(tempo, new THREE.Color(corNeblina));
  disposaveis.push(geoCeu, matCeu);
  const ceu = new THREE.Mesh(geoCeu, matCeu);
  ceu.name = "galeria:ceu";
  ceu.frustumCulled = false;
  ceu.renderOrder = -1000;
  ceu.onBeforeRender = (_r, _c, camera) => {
    ceu.position.copy(camera.position);
    ceu.updateMatrixWorld();
  };
  grupo.add(ceu);

  let alvoReflexo = null;
  if (renderer) {
    const cenaCeu = new THREE.Scene();
    cenaCeu.add(new THREE.Mesh(geoCeu, matCeu));
    const pmrem = new THREE.PMREMGenerator(renderer);
    alvoReflexo = pmrem.fromScene(cenaCeu, 0, 0.1, RAIO_CEU * 1.5);
    pmrem.dispose();
    disposaveis.push(alvoReflexo);
  }
  const reflexo = alvoReflexo?.texture ?? null;
  const luzCeu = { fatorCeu, reflexo };

  /* ---------- rocha ---------- */
  const rocha = materialRocha({ mapa: texturas.basalto, luzCeu, cor: 0x8f8580, chave: "canion" });
  const serra = materialRocha({ mapa: texturas.rocha, luzCeu, cor: 0x7d736e, chave: "canion-serra" });
  disposaveis.push(rocha, serra);
  const fbm = criarRuido(2718);
  const x0 = CENTRO_X - METADE;
  const x1 = CENTRO_X + METADE;

  /** Parede norte: face em z = base(y) + ruído (só para fora, nunca invade a galeria). */
  const baseNorte = (y) => {
    if (y <= 0) return GALERIA.frente - 0.5 - y * 0.08;
    if (y <= 64) return GALERIA.frente + 2 - 2.5 * Math.max(0, 1 - y / 3);
    return GALERIA.frente + 2 - (y - 64) * 0.726;
  };
  /** Perto do rasgo da galeria a rocha fica rente (sem beiral que esconda o céu ou deixe fresta). */
  const longeDoRasgo = (x, y) => {
    const dx = Math.max(X_INICIO - x, 0, x - X_FIM);
    const dy = Math.max(-y, 0, y - 64);
    return THREE.MathUtils.smoothstep(Math.hypot(dx, dy), 0, 50);
  };
  const zNorte = (x, y) => {
    const grande = Math.abs(fbm(x * 0.006, y * 0.004)) * 26;
    const sulcos = Math.abs(fbm(x * 0.03 + 9, y * 0.008)) * 7;
    const miudo = fbm(x * 0.09, y * 0.09, 2) * 1.8 + 1.8;
    return baseNorte(y) + (grande + sulcos + miudo) * longeDoRasgo(x, y);
  };
  const yFundo = CANION.fundo;
  const yBorda = CANION.bordaNorte.y + 30;
  const pecas = [
    // Embaixo da galeria (o piso fica em balanço sobre ela).
    folha({ x: [X_INICIO, X_FIM], y: [yFundo, -1], passoX: 16, passoY: 9, z: zNorte }),
    // Acima do rasgo: a rocha cobre a verga e sobe recuando até a borda.
    folha({ x: [X_INICIO, X_FIM], y: [64, yBorda], passoX: 16, passoY: 9, z: zNorte }),
    // As pontas além da galeria, de cima a baixo.
    folha({ x: [x0, X_INICIO], y: [yFundo, yBorda], passoX: 20, passoY: 10, z: zNorte }),
    folha({ x: [X_FIM, x1], y: [yFundo, yBorda], passoX: 20, passoY: 10, z: zNorte }),
  ];

  /**
   * Parede sul: inclinada para trás, contrafortes, ravinas fundas, colunas de basalto (órgãos) em
   * trechos e patamares dos derrames. É ela que pega o sol, então precisa de forma na escala de
   * dezenas de metros, que é o que se lê de dentro da galeria.
   */
  const zSul = (x, y) => {
    const base = 410 + (y - yFundo) * 0.24;
    const contrafortes = fbm(x * 0.0045, 0.5) * 70;
    const ravinas = -Math.pow(Math.abs(fbm(x * 0.011 + 3, y * 0.003)), 0.7) * 48;
    const trechoColunas = THREE.MathUtils.smoothstep(fbm(x * 0.003 + 5, y * 0.004 + 2), -0.05, 0.2);
    const colunas = -Math.pow(Math.abs(Math.sin(x * 0.26 + fbm(x * 0.004, y * 0.002) * 5)), 0.5) * 7 * trechoColunas;
    const derrame = (y + fbm(x * 0.004, 1.3) * 18) / 27;
    const patamar = THREE.MathUtils.smoothstep(derrame - Math.floor(derrame), 0.72, 0.95) * 5;
    const miudo = fbm(x * 0.08, y * 0.08, 2) * 2.5;
    return base + contrafortes + ravinas + colunas + patamar + miudo;
  };
  pecas.push(folha({ x: [x0, x1], y: [yFundo, 340], passoX: 4, passoY: 6, z: zSul, inverter: true }));

  /**
   * Fundo do cânion: lava de parede a parede. A rocha fica logo abaixo da superfície e só aflora
   * no talude ao pé de cada parede.
   */
  const [rioZ0, rioZ1] = CANION.rio.z;
  const yLava = CANION.rio.y;
  const yChao = (x, z) => {
    // Presos em 1: atrás da face da parede (embaixo do balanço da galeria) o talude não pode crescer.
    const peNorte = THREE.MathUtils.clamp(1 - (z - zNorte(x, yLava)) / 12, 0, 1);
    const peSul = THREE.MathUtils.clamp(1 - (zSul(x, yLava) - z) / 18, 0, 1);
    const talude = peNorte * peNorte * 24 + peSul * peSul * 30;
    return yLava - 3 + talude + fbm(x * 0.05, z * 0.05, 2) * 1.5;
  };
  pecas.push(chao({ x: [x0, x1], z: [GALERIA.frente, rioZ1], passoX: 10, passoZ: 6, y: yChao }));

  const geoRocha = mergeGeometries(pecas, false);
  for (const g of pecas) g.dispose();
  const malhaRocha = new THREE.Mesh(geoRocha, rocha);
  malhaRocha.name = "galeria:canion";
  malhaRocha.receiveShadow = false;
  malhaRocha.matrixAutoUpdate = false;
  grupo.add(malhaRocha);
  disposaveis.push(malhaRocha.geometry);

  // Serra ao longe: silhueta alta, pouco detalhe (a neblina come quase tudo).
  const zSerra = (x, y) => 760 + fbm(x * 0.002, 2.3) * 180 + (y - yFundo) * 0.4 + fbm(x * 0.01, y * 0.01, 2) * 20;
  const geoSerra = folha({ x: [x0 - 1500, x1 + 1500], y: [yFundo, 560], passoX: 60, passoY: 40, z: zSerra, inverter: true });
  // Topo recortado: puxa os vértices da última faixa para baixo em picos.
  const posSerra = geoSerra.attributes.position;
  for (let i = 0; i < posSerra.count; i += 1) {
    if (posSerra.getY(i) < 559) continue;
    const x = posSerra.getX(i);
    posSerra.setY(i, 380 + (fbm(x * 0.003, 7.7) + 0.5) * 220 + Math.abs(fbm(x * 0.02, 1.1)) * 60);
  }
  geoSerra.computeVertexNormals();
  const malhaSerra = new THREE.Mesh(geoSerra, serra);
  malhaSerra.name = "galeria:serra";
  malhaSerra.matrixAutoUpdate = false;
  grupo.add(malhaSerra);
  disposaveis.push(geoSerra);

  /* ---------- rio de lava ---------- */
  const mapaRio = texturas.calor.clone();
  mapaRio.wrapS = THREE.RepeatWrapping;
  mapaRio.wrapT = THREE.RepeatWrapping;
  mapaRio.repeat.set(CANION.comprimento / 70, (rioZ1 - rioZ0) / 70);
  mapaRio.needsUpdate = true;
  const matRio = new THREE.MeshBasicMaterial({ map: mapaRio, color: new THREE.Color(4.2, 1.1, 0.18) });
  const geoRio = new THREE.PlaneGeometry(CANION.comprimento, rioZ1 - rioZ0, 1, 1).rotateX(-Math.PI / 2);
  geoRio.translate(CENTRO_X, CANION.rio.y, (rioZ0 + rioZ1) / 2);
  const rio = new THREE.Mesh(geoRio, matRio);
  rio.name = "galeria:rio";
  rio.matrixAutoUpdate = false;
  grupo.add(rio);
  disposaveis.push(mapaRio, matRio, geoRio);

  return {
    ceu,
    reflexo,
    /** @param {number} dt */
    atualizar(dt) {
      tempo.value = (tempo.value + dt) % 10000;
      mapaRio.offset.x = (mapaRio.offset.x + dt * 0.0016) % 1;
      mapaRio.offset.y = Math.sin(tempo.value * 0.05) * 0.02;
    },
    liberar() {
      for (const o of [ceu, malhaRocha, malhaSerra, rio]) o.removeFromParent();
      for (const d of disposaveis) d.dispose();
    },
  };
}
