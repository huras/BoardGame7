import * as THREE from "three";
import { criarSorteio } from "../../../../manequim-lowpoly/geometria.js";
import { fitaInterna, trechosFita } from "./geometria-galeria.js";
import { GALERIA, X_FIM, X_INICIO, baiaEm, xCostelas, xPorticos } from "./medidas-galeria.js";

/**
 * Luz da galeria. O sol do fim de tarde está atrás da borda norte, então a galeria inteira fica na
 * sombra do cânion e quem a ilumina é o céu, entrando pela frente aberta. Em vez de mapa de sombra,
 * cada material da galeria calcula no shader quanto céu enxerga pela abertura (`visibilidadeCeu`,
 * mesma conta do JS) e escala a luz indireta (hemisfério e reflexo) por isso: claro na borda,
 * escuro no fundo, sem custo por quadro e sem serrilhado nas costelas.
 *
 * O hemisfério da cena é escalado pelo céu no ponto da jogadora (`fatorCeu`), para o corpo dela e
 * a nave escurecerem no fundo; os materiais da galeria dividem por esse fator e ficam certos em
 * qualquer lugar.
 *
 * Luminárias: fitas sob as costelas e lâmpadas altas, com cone de luz na neblina e mancha no chão.
 * Umas acesas, umas fracas, umas piscando, muitas mortas.
 */

const num = (v) => Number(v).toFixed(3);

const GLSL_CEU = /* glsl */ `
  uniform float uFatorCeu;
  varying vec3 vMundoCeu;
  float visCeu(vec3 p) {
    if (p.x < ${num(X_INICIO)} || p.x > ${num(X_FIM)} || p.z > ${num(GALERIA.frente)} || p.z < ${num(GALERIA.fundo - 1)}
      || p.y > ${num(GALERIA.topo + 3)} || p.y < ${num(GALERIA.piso - 1)}) return 1.0;
    float d = max(${num(GALERIA.frente)} - p.z, 0.5);
    float a = atan((${num(GALERIA.pe)} - p.y) / d) + atan((p.y - ${num(GALERIA.piso)}) / d);
    return clamp(a / PI * 2.0, 0.04, 1.0);
  }
`;

const GLSL_POCA = /* glsl */ `
  float hashGaleria(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }
  float ruidoGaleria(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hashGaleria(i), hashGaleria(i + vec2(1.0, 0.0)), u.x), mix(hashGaleria(i + vec2(0.0, 1.0)), hashGaleria(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  /** Poças: mais perto da frente (a chuva entra pela abertura) e junto das canaletas do fundo. */
  float pocaGaleria(vec2 p) {
    float n = ruidoGaleria(p * 0.031) * 0.58 + ruidoGaleria(p * 0.12 + 7.3) * 0.3 + ruidoGaleria(p * 0.47 + 3.1) * 0.12;
    n += smoothstep(${num(GALERIA.frente - 70)}, ${num(GALERIA.frente)}, p.y) * 0.09;
    n += (1.0 - smoothstep(${num(GALERIA.fundo + 8)}, ${num(GALERIA.fundo + 16)}, p.y)) * 0.07;
    return smoothstep(0.6, 0.66, n);
  }
`;

const VERTEX_CEU = /* glsl */ `
  vec4 posCeu = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    posCeu = instanceMatrix * posCeu;
  #endif
  vMundoCeu = (modelMatrix * posCeu).xyz;
`;

const LUZ_CEU = /* glsl */ `
  float fCeu = visCeu(vMundoCeu) / max(uFatorCeu, 0.04);
  irradiance *= fCeu;
  #if defined( RE_IndirectSpecular )
    radiance *= fCeu;
    iblIrradiance *= fCeu;
  #endif
  #include <lights_fragment_end>
`;

const PISO_MOLHADO = /* glsl */ `
  #include <roughnessmap_fragment>
  float poca = pocaGaleria(vMundoCeu.xz);
  roughnessFactor = mix(roughnessFactor, 0.04, poca);
  diffuseColor.rgb *= mix(1.0, 0.5, poca);
`;

/**
 * Liga a luz do céu num material padrão (e as poças, no piso).
 * @param {THREE.MeshStandardMaterial} material
 * @param {{ fatorCeu: { value: number }, reflexo?: THREE.Texture | null, molhado?: boolean,
 *   ajuste?: (shader: any) => void, chave?: string }} p
 *   ajuste: remendo extra no shader (roda depois do céu); chave: nome do programa quando há ajuste
 */
export function aplicarLuzCeu(material, { fatorCeu, reflexo = null, molhado = false, ajuste = null, chave = "" }) {
  if (reflexo) material.envMap = reflexo;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uFatorCeu = fatorCeu;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vMundoCeu;")
      .replace("#include <project_vertex>", `#include <project_vertex>\n${VERTEX_CEU}`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${GLSL_CEU}${molhado ? GLSL_POCA : ""}`)
      .replace("#include <lights_fragment_end>", LUZ_CEU);
    if (molhado) shader.fragmentShader = shader.fragmentShader.replace("#include <roughnessmap_fragment>", PISO_MOLHADO);
    ajuste?.(shader);
  };
  const nome = `luz-ceu${molhado ? "-molhado" : ""}${chave ? `-${chave}` : ""}`;
  material.customProgramCacheKey = () => nome;
  material.needsUpdate = true;
  return material;
}

/**
 * Cópias dos materiais do kit com a luz do céu (as originais seguem na caverna, sem ela).
 * @param {Record<string, THREE.Material>} m
 * @param {{ fatorCeu: { value: number }, reflexo: THREE.Texture | null }} p
 */
export function clonarComCeu(m, { fatorCeu, reflexo }) {
  const materiais = {};
  for (const [nome, original] of Object.entries(m)) {
    if (!original.isMeshStandardMaterial) {
      materiais[nome] = original;
      continue;
    }
    const copia = original.clone();
    copia.name = `${nome}:ceu`;
    // O reflexo da galeria é o céu: o vidro e o cromo da caverna refletiam uma sala escura.
    aplicarLuzCeu(copia, { fatorCeu, reflexo: original.envMap && !reflexo ? original.envMap : reflexo });
    materiais[nome] = copia;
  }
  return {
    materiais,
    liberar() {
      for (const [nome, mat] of Object.entries(materiais)) if (mat !== m[nome]) mat.dispose();
    },
  };
}

/* ======================= luminárias ======================= */

const COR_SODIO = new THREE.Color(0xffc489);
const COR_FRIA = new THREE.Color(0xcfe0ff);
const ESTADOS = { acesa: 1, fraca: 0.35, pisca: 1, morta: 0 };

/** Estado de cada lâmpada pelo sorteio; a baía da Estrela é mantida (quase tudo aceso). */
function sortearEstado(sorteio, baia) {
  const r = sorteio();
  if (baia === GALERIA.baiaEstrela) return r < 0.88 ? "acesa" : "pisca";
  const distancia = Math.abs(baia - GALERIA.baiaEstrela);
  const morta = 0.18 + distancia * 0.05;
  if (r < morta) return "morta";
  if (r < morta + 0.1) return "pisca";
  if (r < morta + 0.32) return "fraca";
  return "acesa";
}

const VERTEX_ADITIVO = /* glsl */ `
  varying vec3 vCor;
  varying vec2 vUv;
  varying float vFrente;
  varying float vDistancia;
  void main() {
    vec4 p = vec4(position, 1.0);
    vec3 n = normal;
    #ifdef USE_INSTANCING
      p = instanceMatrix * p;
      n = mat3(instanceMatrix) * n;
    #endif
    vec4 mv = modelViewMatrix * p;
    vec3 nv = normalize(normalMatrix * n);
    vFrente = abs(dot(nv, normalize(-mv.xyz)));
    vDistancia = -mv.z;
    vUv = uv;
    #ifdef USE_INSTANCING_COLOR
      vCor = instanceColor;
    #else
      vCor = vec3(1.0);
    #endif
    gl_Position = projectionMatrix * mv;
  }
`;

const FRAGMENT_CONE = /* glsl */ `
  uniform vec3 uCor;
  uniform float uNeblina;
  varying vec3 vCor;
  varying vec2 vUv;
  varying float vFrente;
  varying float vDistancia;
  void main() {
    // Mais denso perto da lâmpada (topo do cone), borda macia pela frente da superfície.
    // Com MSAA os varyings são extrapolados na borda do triângulo: pow de negativo dá NaN (pixel preto).
    float ao = mix(0.12, 1.0, pow(clamp(vUv.y, 0.0, 1.0), 1.6)) * pow(clamp(vFrente, 0.0, 1.0), 2.2);
    float perto = smoothstep(6.0, 26.0, vDistancia);
    float dNeblina = uNeblina * vDistancia;
    float neblina = exp(-dNeblina * dNeblina);
    gl_FragColor = vec4(uCor * vCor * ao * perto * neblina, 1.0);
  }
`;

const FRAGMENT_MANCHA = /* glsl */ `
  uniform vec3 uCor;
  uniform float uNeblina;
  varying vec3 vCor;
  varying vec2 vUv;
  varying float vFrente;
  varying float vDistancia;
  void main() {
    float r = length(vUv - 0.5) * 2.0;
    float queda = pow(max(0.0, 1.0 - r), 2.2);
    float dNeblina = uNeblina * vDistancia;
    float neblina = exp(-dNeblina * dNeblina);
    gl_FragColor = vec4(uCor * vCor * queda * neblina, 1.0);
  }
`;

function materialAditivo(fragmento, cor, neblina) {
  return new THREE.ShaderMaterial({
    vertexShader: VERTEX_ADITIVO,
    fragmentShader: fragmento,
    uniforms: { uCor: { value: cor }, uNeblina: neblina },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/**
 * Fitas das costelas e pórticos, lâmpadas altas, cones e manchas de luz.
 * @param {{ grupo: THREE.Object3D, m: Record<string, THREE.Material>, sala: string }} p
 */
export function criarLuminarias({ grupo, m, sala }) {
  const sorteio = criarSorteio(9011);
  const disposaveis = [];
  const neblina = { value: 0.0016 };
  const matriz = new THREE.Matrix4();
  const cor = new THREE.Color();

  // Fitas: uma geometria do perfil, uma instância por costela e pórtico.
  const xs = [...xCostelas(), ...xPorticos()];
  const geoFita = fitaInterna(trechosFita(), 0.7, 0.08);
  const matFita = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const fitas = new THREE.InstancedMesh(geoFita, matFita, xs.length);
  fitas.name = "galeria:fitas";
  disposaveis.push(geoFita, matFita);

  // Lâmpadas altas penduradas: duas fileiras por costela.
  const filas = [GALERIA.fundo + 42, GALERIA.frente - 52];
  const yLampada = GALERIA.topo - 7;
  const lampadas = [];
  for (const x of xCostelas()) for (const z of filas) lampadas.push({ x, z, baia: baiaEm(x) });

  const geoCorpo = new THREE.CylinderGeometry(0.9, 1.6, 1.3, 16, 1, false).translate(0, 0.65, 0);
  // Haste grossa (eletroduto): mais fina que um pixel a 60 m, vira pontilhado mesmo com MSAA.
  const geoHaste = new THREE.CylinderGeometry(0.2, 0.2, GALERIA.topo - yLampada - 1.2, 6).translate(0, (GALERIA.topo - yLampada) / 2 + 0.6, 0);
  const geoDisco = new THREE.CircleGeometry(1.45, 18).rotateX(Math.PI / 2);
  const alturaCone = yLampada - 0.3;
  const geoCone = new THREE.ConeGeometry(15, alturaCone, 28, 1, true).translate(0, -alturaCone / 2, 0);
  const geoMancha = new THREE.PlaneGeometry(36, 36).rotateX(-Math.PI / 2);
  disposaveis.push(geoCorpo, geoHaste, geoDisco, geoCone, geoMancha);
  const matDisco = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const matCone = materialAditivo(FRAGMENT_CONE, COR_SODIO.clone().multiplyScalar(0.05), neblina);
  const matMancha = materialAditivo(FRAGMENT_MANCHA, COR_SODIO.clone().multiplyScalar(0.32), neblina);
  matMancha.polygonOffset = true;
  matMancha.polygonOffsetFactor = -4;
  matMancha.polygonOffsetUnits = -4;
  disposaveis.push(matDisco, matCone, matMancha);

  const n = lampadas.length;
  const corpos = new THREE.InstancedMesh(geoCorpo, m.grafite, n);
  const hastes = new THREE.InstancedMesh(geoHaste, m.aco, n);
  const discos = new THREE.InstancedMesh(geoDisco, matDisco, n);
  const cones = new THREE.InstancedMesh(geoCone, matCone, n);
  const manchas = new THREE.InstancedMesh(geoMancha, matMancha, n);
  cones.renderOrder = 7;
  manchas.renderOrder = 3;
  for (const [nome, im] of Object.entries({ corpos, hastes, discos, cones, manchas })) im.name = `galeria:lampadas:${nome}`;

  // Estados: cada fita segue a lâmpada mais próxima da mesma costela.
  const estados = lampadas.map((l) => ({ ...l, estado: sortearEstado(sorteio, l.baia), fase: sorteio() * 100, brilho: 0 }));
  const estadoFita = xs.map((x) => {
    const baia = baiaEm(x);
    return { x, baia, estado: sortearEstado(sorteio, baia), fase: sorteio() * 100 };
  });

  for (let i = 0; i < xs.length; i += 1) fitas.setMatrixAt(i, matriz.makeTranslation(xs[i], 0, 0));
  for (let i = 0; i < n; i += 1) {
    const l = estados[i];
    matriz.makeTranslation(l.x, yLampada, l.z);
    corpos.setMatrixAt(i, matriz);
    hastes.setMatrixAt(i, matriz);
    discos.setMatrixAt(i, matriz);
    cones.setMatrixAt(i, matriz);
    manchas.setMatrixAt(i, matriz.makeTranslation(l.x, 0.03, l.z));
  }
  grupo.add(fitas, corpos, hastes, discos, cones, manchas);

  /** Brilho atual (0..1) de um estado no instante t. */
  function brilho(estado, fase, t) {
    if (estado !== "pisca") return ESTADOS[estado];
    // Lâmpada cansada: quase sempre acesa, com quedas curtas em rajada e às vezes apagando.
    const lento = Math.sin(t * 0.37 + fase) * 0.5 + 0.5;
    const rajada = Math.sin(t * 23 + fase * 3) * Math.sin(t * 9.7 + fase);
    if (lento > 0.82) return rajada > 0 ? 0.08 : 0.9;
    return rajada > 0.92 ? 0.15 : 1;
  }

  function pintar(t) {
    for (let i = 0; i < xs.length; i += 1) {
      const e = estadoFita[i];
      const b = brilho(e.estado, e.fase, t);
      fitas.setColorAt(i, cor.copy(COR_SODIO).multiplyScalar(0.04 + b * 2.4));
    }
    for (let i = 0; i < n; i += 1) {
      const e = estados[i];
      e.brilho = brilho(e.estado, e.fase, t);
      discos.setColorAt(i, cor.copy(COR_SODIO).multiplyScalar(0.05 + e.brilho * 9));
      cones.setColorAt(i, cor.setScalar(e.brilho));
      manchas.setColorAt(i, cor.setScalar(e.brilho));
    }
    for (const im of [fitas, discos, cones, manchas]) im.instanceColor.needsUpdate = true;
  }
  pintar(0);

  // Só as piscantes mudam por quadro.
  const piscaLampadas = estados.map((e, i) => (e.estado === "pisca" ? i : -1)).filter((i) => i >= 0);
  const piscaFitas = estadoFita.map((e, i) => (e.estado === "pisca" ? i : -1)).filter((i) => i >= 0);

  // Âncoras do pool: lâmpadas vivas, a meia altura (a luz chega no chão e nas costelas baixas).
  const ancoras = estados
    .filter((e) => e.estado !== "morta")
    .map((e) => {
      const a = {
        sala,
        posicao: new THREE.Vector3(e.x, 16, e.z),
        cor: COR_SODIO,
        intensidade: e.estado === "fraca" ? 0.6 : 1.5,
        alcance: 34,
        base: e.estado === "fraca" ? 0.6 : 1.5,
        lampada: e,
      };
      return a;
    });
  // Luz fria da frente: o céu entrando, uma por baía (dá forma ao corpo perto da borda).
  for (let k = 1; k <= GALERIA.baias; k += 1) {
    const x = X_INICIO + (k - 0.5) * GALERIA.largura;
    ancoras.push({ sala, posicao: new THREE.Vector3(x, 22, GALERIA.frente - 12), cor: COR_FRIA, intensidade: 0.9, alcance: 60 });
  }

  let tempo = 0;
  return {
    ancoras,
    /** Lâmpadas piscando (posições para o zumbido no áudio). */
    piscando: piscaLampadas.map((i) => estados[i]),
    /** @param {number} dt @param {number} densidadeNeblina */
    atualizar(dt, densidadeNeblina) {
      tempo += dt;
      neblina.value = densidadeNeblina;
      if (!piscaLampadas.length && !piscaFitas.length) return;
      for (const i of piscaFitas) {
        const e = estadoFita[i];
        fitas.setColorAt(i, cor.copy(COR_SODIO).multiplyScalar(0.04 + brilho(e.estado, e.fase, tempo) * 2.4));
      }
      for (const i of piscaLampadas) {
        const e = estados[i];
        e.brilho = brilho(e.estado, e.fase, tempo);
        discos.setColorAt(i, cor.copy(COR_SODIO).multiplyScalar(0.05 + e.brilho * 9));
        cones.setColorAt(i, cor.setScalar(e.brilho));
        manchas.setColorAt(i, cor.setScalar(e.brilho));
      }
      for (const im of [fitas, discos, cones, manchas]) im.instanceColor.needsUpdate = true;
      for (const a of ancoras) if (a.lampada) a.intensidade = a.base * a.lampada.brilho;
    },
    liberar() {
      for (const im of [fitas, corpos, hastes, discos, cones, manchas]) {
        im.removeFromParent();
        im.dispose();
      }
      for (const d of disposaveis) d.dispose();
    },
  };
}
