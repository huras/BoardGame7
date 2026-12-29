import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export const ALTURA_NIVEL_TEMPLO = 10;
const H = ALTURA_NIVEL_TEMPLO;
const NUCLEO = 30;
const MEIO = NUCLEO / 2;
const VOLTA = Math.PI * 2;
const NIVEIS_ABAIXO = 30;
const TOTAL_SLOTS = 100;
const DEGRAUS = 20;
const ESPELHO = H / DEGRAUS;
const PISADA = 0.7;
const CORRIDA = DEGRAUS * PISADA;
const LARGURA_ESCADA = 2.6;
const PATAMAR = 2.8;
const ESPESSURA_MURETA = 0.6;
const ALTURA_MURETA = 1.1;
const DEGRAUS_MINI = 8;
const VIGAS_POR_FACE = 14;
const JANELAS_POR_FACE = 3;
const AMEIAS_POR_FACE = 12;
const MATRIZ_OCULTA = new THREE.Matrix4().makeScale(0, 0, 0);

export const ANGULO_ENTRADA_TEMPLO = 0;

function hash(i, k) {
  const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function extra(i) {
  return 26 * Math.exp(-i / 2.5);
}

function lado(i) {
  return ((i % 4) + 4) % 4;
}

/**
 * Profundidade do anexo do lado s no nível i, medida a partir da face do núcleo.
 * As restrições garantem apoio para as escadas: o lado da escada do próximo
 * nível fica fundo, o lado da escada atual recua e o lado de chegada abre terraço.
 */
function profundidade(i, s) {
  if (i < 0) return Infinity;
  let d = 3 + hash(i + 1, 10 + s) * 7 + extra(i);
  if (s === lado(i + 1)) d = Math.max(d, 8.5 + extra(i) * 0.5);
  else if (s === lado(i)) d = Math.min(d, profundidade(i - 1, s) - 3.2);
  else if (s === lado(i - 1)) d = Math.min(d, profundidade(i - 1, s) - 2.5);
  return Math.max(1.5, d);
}

function largura(i, s) {
  return NUCLEO + 1.6 * extra(i) - 2 * hash(i + 1, 20 + s) * 4;
}

function direcaoEscada(i) {
  return hash(i + 1, 30) < 0.5 ? 1 : -1;
}

export const RAIO_BASE_TEMPLO = MEIO + profundidade(0, 0);

/**
 * Ruído de barro em coordenadas de mundo (manchas + escorridos verticais),
 * para não esticar textura nos blocos instanciados de tamanhos diferentes.
 */
function aplicarRuidoBarro(mat, chave) {
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vPosBarro;")
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>
        vec4 posBarro = vec4( transformed, 1.0 );
        #ifdef USE_INSTANCING
          posBarro = instanceMatrix * posBarro;
        #endif
        vPosBarro = ( modelMatrix * posBarro ).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vPosBarro;
        float hashBarro( vec3 p ) {
          p = fract( p * 0.3183099 + 0.1 );
          p *= 17.0;
          return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) );
        }
        float ruidoBarro( vec3 x ) {
          vec3 i = floor( x );
          vec3 f = fract( x );
          f = f * f * ( 3.0 - 2.0 * f );
          return mix(
            mix( mix( hashBarro( i ), hashBarro( i + vec3( 1, 0, 0 ) ), f.x ),
                 mix( hashBarro( i + vec3( 0, 1, 0 ) ), hashBarro( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
            mix( mix( hashBarro( i + vec3( 0, 0, 1 ) ), hashBarro( i + vec3( 1, 0, 1 ) ), f.x ),
                 mix( hashBarro( i + vec3( 0, 1, 1 ) ), hashBarro( i + vec3( 1, 1, 1 ) ), f.x ), f.y ),
            f.z );
        }`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float manchas = ruidoBarro( vPosBarro * 0.35 ) * 0.55 + ruidoBarro( vPosBarro * 1.3 ) * 0.3 + ruidoBarro( vPosBarro * 5.0 ) * 0.15;
        float escorrido = ruidoBarro( vec3( vPosBarro.x * 1.6, vPosBarro.y * 0.08, vPosBarro.z * 1.6 ) );
        diffuseColor.rgb *= 0.82 + manchas * 0.3 - smoothstep( 0.62, 0.95, escorrido ) * 0.14;`,
      );
  };
  mat.customProgramCacheKey = () => chave;
}

function criarGeometriaCunha() {
  const forma = new THREE.Shape();
  forma.moveTo(0, 0);
  forma.lineTo(1, 0);
  forma.lineTo(0, -1);
  forma.closePath();
  const geo = new THREE.ExtrudeGeometry(forma, { depth: 1, bevelEnabled: false });
  geo.rotateY(-Math.PI / 2);
  geo.translate(0.5, 0, 0);
  return geo;
}

function criarGeometriaArco() {
  const reto = new THREE.BoxGeometry(1, 1, 1);
  reto.translate(0, 0.5, 0);
  const topo = new THREE.CylinderGeometry(0.5, 0.5, 1, 10, 1, false, -Math.PI / 2, Math.PI);
  topo.rotateX(-Math.PI / 2);
  topo.translate(0, 1, 0);
  const geo = mergeGeometries([reto, topo]);
  reto.dispose();
  topo.dispose();
  return geo;
}

const COR_ABERTURA = new THREE.Color(0.03, 0.018, 0.01);
const COR_ACESA = new THREE.Color(1.1, 0.45, 0.12);
const CORES_BARRO = [0xc08a58, 0xb47a48, 0xcf9c68, 0xa86e40, 0xd4a878].map((c) => new THREE.Color(c));

/**
 * Templo de barro infinito: núcleo maciço cercado de anexos de adobe com
 * profundidades irregulares, escadarias apoiadas em terraços, escadinhas,
 * ameias, pináculos, vigas de madeira e arbustos.
 */
export function criarTemplo() {
  const grupo = new THREE.Group();
  const disposaveis = [];
  const conjuntos = [];
  const aux = new THREE.Object3D();
  aux.rotation.order = "YXZ";

  const matBarro = new THREE.MeshStandardMaterial({ roughness: 1 });
  const matBarroClaro = new THREE.MeshStandardMaterial({ color: 0xc8925e, roughness: 1 });
  const matBarroEscuro = new THREE.MeshStandardMaterial({ color: 0xa87448, roughness: 1 });
  const matDegrau = new THREE.MeshStandardMaterial({ color: 0xd8a674, roughness: 1 });
  aplicarRuidoBarro(matBarro, "barro-tingido");
  aplicarRuidoBarro(matBarroClaro, "barro-claro");
  aplicarRuidoBarro(matBarroEscuro, "barro-escuro");
  aplicarRuidoBarro(matDegrau, "barro-degrau");
  const matAberturas = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const matMadeira = new THREE.MeshStandardMaterial({ color: 0x5a4028, roughness: 0.95 });
  const matArbusto = new THREE.MeshStandardMaterial({ color: 0x5a6a2a, roughness: 1, flatShading: true });
  disposaveis.push(matBarro, matBarroClaro, matBarroEscuro, matDegrau, matAberturas, matMadeira, matArbusto);

  const geoMassa = new RoundedBoxGeometry(1, 1, 1, 2, 0.08);
  geoMassa.translate(0, 0.5, 0);
  const geoMassaPequena = new RoundedBoxGeometry(1, 1, 1, 1, 0.22);
  geoMassaPequena.translate(0, 0.5, 0);
  const geoCaixaBase = new THREE.BoxGeometry(1, 1, 1);
  geoCaixaBase.translate(0, 0.5, 0);
  const geoCaixa = new THREE.BoxGeometry(1, 1, 1);
  const geoCunha = criarGeometriaCunha();
  const geoArco = criarGeometriaArco();
  const geoViga = new THREE.CylinderGeometry(0.09, 0.11, 1, 5);
  geoViga.rotateX(Math.PI / 2);
  const geoArbusto = new THREE.IcosahedronGeometry(1, 0);
  const geoMassaCentro = new RoundedBoxGeometry(1, 1, 1, 1, 0.2);
  disposaveis.push(geoMassa, geoMassaPequena, geoMassaCentro, geoCaixaBase, geoCaixa, geoCunha, geoArco, geoViga, geoArbusto);

  function criarConjunto(geo, mat, porSlot, { sombra = true, cores = false } = {}) {
    const mesh = new THREE.InstancedMesh(geo, mat, porSlot * TOTAL_SLOTS);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.castShadow = sombra;
    mesh.receiveShadow = true;
    const branco = new THREE.Color(1, 1, 1);
    for (let i = 0; i < mesh.count; i++) {
      mesh.setMatrixAt(i, MATRIZ_OCULTA);
      if (cores) mesh.setColorAt(i, branco);
    }
    grupo.add(mesh);
    const conj = { mesh, porSlot, cores };
    conjuntos.push(conj);
    return conj;
  }

  const nucleos = criarConjunto(geoMassa, matBarro, 1, { cores: true });
  const anexos = criarConjunto(geoMassa, matBarro, 4, { cores: true });
  const cunhas = criarConjunto(geoCunha, matBarroEscuro, 4);
  const degraus = criarConjunto(geoCaixaBase, matDegrau, DEGRAUS + DEGRAUS_MINI * 2);
  const muretas = criarConjunto(geoMassaCentro, matBarroEscuro, 3);
  const guardaCorpos = criarConjunto(geoMassaPequena, matBarroEscuro, 6);
  const pinaculosEscada = criarConjunto(geoMassaPequena, matBarroClaro, 6);
  const plataformas = criarConjunto(geoMassaPequena, matBarro, 3, { cores: true });
  const parapeitos = criarConjunto(geoMassaPequena, matBarroEscuro, 4);
  const ameias = criarConjunto(geoMassaPequena, matBarroClaro, AMEIAS_POR_FACE * 4);
  const pinaculos = criarConjunto(geoMassaPequena, matBarroClaro, 8);
  const vigas = criarConjunto(geoViga, matMadeira, VIGAS_POR_FACE * 2 * 4, { sombra: false });
  const aberturas = criarConjunto(geoArco, matAberturas, JANELAS_POR_FACE * 4 + 4 + 2, { sombra: false, cores: true });
  const torreoes = criarConjunto(geoMassa, matBarro, 2, { cores: true });
  const arbustos = criarConjunto(geoArbusto, matArbusto, 4, { sombra: false });

  function posicionar(conj, slot, n, angulo, raio, tangente, y, sx, sy, sz, rotZ = 0) {
    const sen = Math.sin(angulo);
    const cos = Math.cos(angulo);
    aux.position.set(raio * sen + tangente * cos, y, raio * cos - tangente * sen);
    aux.rotation.set(0, angulo, rotZ);
    aux.scale.set(sx, sy, sz);
    aux.updateMatrix();
    conj.mesh.setMatrixAt(slot * conj.porSlot + n, aux.matrix);
  }

  function pintar(conj, slot, n, cor) {
    conj.mesh.setColorAt(slot * conj.porSlot + n, cor);
  }

  function ocultarSlot(slot) {
    for (const conj of conjuntos) {
      for (let n = 0; n < conj.porSlot; n++) {
        conj.mesh.setMatrixAt(slot * conj.porSlot + n, MATRIZ_OCULTA);
      }
    }
  }

  const corTemp = new THREE.Color();

  function corBarro(semente) {
    return corTemp.copy(CORES_BARRO[Math.floor(hash(semente, 1) * CORES_BARRO.length)]).multiplyScalar(0.92 + hash(semente, 2) * 0.16);
  }

  /**
   * Lance de escada encostado numa parede: degraus maciços, guarda-corpo
   * inclinado na borda externa, patamar plano no topo com mureta e pináculos.
   */
  function montarLance(slot, n, { ang, face, base, centro, dir, degrausLance, larguraLance, primeiroDegrau, cor }) {
    const corrida = degrausLance * PISADA;
    const subida = degrausLance * ESPELHO;
    const inicio = centro - dir * (corrida / 2);
    const fim = centro + dir * (corrida / 2);
    const raioMeio = face + larguraLance / 2;
    const raioBorda = face + larguraLance - ESPESSURA_MURETA / 2;

    for (let k = 0; k < degrausLance; k++) {
      const t = inicio + dir * (k + 0.5) * PISADA;
      posicionar(degraus, slot, primeiroDegrau + k, ang, raioMeio, t, base, PISADA + 0.02, (k + 1) * ESPELHO, larguraLance);
    }

    const embutido = 0.6;
    posicionar(
      muretas, slot, n, ang, raioBorda, centro,
      base + subida / 2 + (ALTURA_MURETA - embutido) / 2,
      Math.hypot(corrida, subida) + 0.3, ALTURA_MURETA + embutido, ESPESSURA_MURETA,
      dir * Math.atan2(subida, corrida),
    );

    const tPatamar = fim + dir * (PATAMAR / 2);
    posicionar(plataformas, slot, n, ang, raioMeio, tPatamar, base, PATAMAR, subida, larguraLance);
    pintar(plataformas, slot, n, cor);

    const topo = base + subida;
    const tPonta = fim + dir * (PATAMAR - ESPESSURA_MURETA / 2);
    posicionar(guardaCorpos, slot, n * 2, ang, raioBorda, tPatamar, topo, PATAMAR, ALTURA_MURETA, ESPESSURA_MURETA);
    posicionar(guardaCorpos, slot, n * 2 + 1, ang, raioMeio, tPonta, topo, ESPESSURA_MURETA, ALTURA_MURETA, larguraLance);
    posicionar(pinaculosEscada, slot, n * 2, ang, raioBorda, tPonta, topo, 0.95, ALTURA_MURETA + 1.1, 0.95);
    posicionar(pinaculosEscada, slot, n * 2 + 1, ang, raioBorda, inicio + dir * 0.4, base, 0.95, ALTURA_MURETA + 1.2, 0.95);

    return { tPatamar };
  }

  function configurarNivel(slot, idx) {
    ocultarSlot(slot);
    const y0 = idx * H;
    const s0 = idx + 1;
    const ladoEscada = lado(idx);
    const dir = direcaoEscada(idx);

    aux.position.set(0, y0, 0);
    aux.rotation.set(0, 0, 0);
    aux.scale.set(NUCLEO, H + 0.02, NUCLEO);
    aux.updateMatrix();
    nucleos.mesh.setMatrixAt(slot, aux.matrix);
    nucleos.mesh.setColorAt(slot, corBarro(s0 * 7));

    let contJanela = 0;
    let contArbusto = 0;
    for (let s = 0; s < 4; s++) {
      const ang = (s * Math.PI) / 2;
      const d = profundidade(idx, s);
      const dAbaixo = profundidade(idx - 1, s);
      const dAcima = profundidade(idx + 1, s);
      const w = largura(idx, s);
      const face = MEIO + d;
      const semente = s0 * 13 + s;

      posicionar(anexos, slot, s, ang, MEIO + d / 2 - 0.5, 0, y0, w, H + 0.02, d + 1);
      pintar(anexos, slot, s, corBarro(semente));

      if (idx > 0 && d > dAbaixo + 0.5) {
        const balanco = d - dAbaixo;
        posicionar(cunhas, slot, s, ang, MEIO + dAbaixo, 0, y0 + 0.01, w * 0.94, Math.min(H * 0.9, balanco * 1.4), balanco);
      }

      const naZonaDaEscada = (t) => s === ladoEscada && Math.abs(t) < CORRIDA / 2 + PATAMAR + 1.2;
      for (let linha = 0; linha < 2; linha++) {
        const total = Math.min(VIGAS_POR_FACE, Math.floor(w / 2.6));
        for (let v = 0; v < total; v++) {
          const t = -w / 2 + 1.4 + v * ((w - 2.8) / Math.max(1, total - 1));
          if (naZonaDaEscada(t)) continue;
          posicionar(vigas, slot, (s * 2 + linha) * VIGAS_POR_FACE + v, ang, face + 0.35, t, y0 + 2.6 + linha * 4.2, 1, 1, 1.3);
        }
      }

      for (let j = 0; j < JANELAS_POR_FACE; j++) {
        if (hash(semente, 40 + j) > 0.75) continue;
        const t = (j - 1) * (w / 3.2) + (hash(semente, 50 + j) - 0.5) * 2;
        if (naZonaDaEscada(t)) continue;
        posicionar(aberturas, slot, contJanela, ang, face, t, y0 + 4.6, 0.9, 1.0, 0.6);
        pintar(aberturas, slot, contJanela, hash(semente, 60 + j) < 0.22 ? COR_ACESA : COR_ABERTURA);
        contJanela++;
      }

      if (idx > 0 && dAbaixo - d > 2) {
        const t = (hash(semente, 70) - 0.5) * (w * 0.5);
        if (!naZonaDaEscada(t)) {
          posicionar(aberturas, slot, JANELAS_POR_FACE * 4 + s, ang, face, t, y0, 1.5, 1.5, 0.6);
          pintar(aberturas, slot, JANELAS_POR_FACE * 4 + s, hash(semente, 71) < 0.35 ? COR_ACESA : COR_ABERTURA);
        }
      }

      const terraco = d - dAcima;
      if (terraco > 0.8 && s !== ladoEscada) {
        posicionar(parapeitos, slot, s, ang, face - 0.3, 0, y0 + H, w - 0.6, 1.1, 0.6);
        const passoAmeia = 3;
        const totalAmeias = Math.min(AMEIAS_POR_FACE, Math.floor(w / passoAmeia));
        for (let a = 0; a < totalAmeias; a++) {
          const t = -w / 2 + passoAmeia / 2 + a * passoAmeia;
          posicionar(ameias, slot, s * AMEIAS_POR_FACE + a, ang, face - 0.3, t, y0 + H + 1.0, 0.7, 1.5, 0.7);
        }
      }

      for (let c = 0; c < 2; c++) {
        const t = (c === 0 ? -1 : 1) * (w / 2 - 0.6);
        posicionar(pinaculos, slot, s * 2 + c, ang, face - 0.6, t, y0 + H - 1.5, 1.5, 4.2, 1.5);
      }

      if (terraco > 3 && contArbusto < 4 && hash(semente, 80) < 0.55) {
        const t = (hash(semente, 81) - 0.5) * w * 0.7;
        const r = MEIO + dAcima + terraco * (0.55 + hash(semente, 82) * 0.3);
        const tam = 0.8 + hash(semente, 83) * 1.2;
        posicionar(arbustos, slot, contArbusto++, ang, r, t, y0 + H + tam * 0.5, tam, tam * 0.8, tam, hash(semente, 84) * 3);
      }
    }

    const angEscada = (ladoEscada * Math.PI) / 2;
    const faceEscada = MEIO + profundidade(idx, ladoEscada);
    montarLance(slot, 0, {
      ang: angEscada,
      face: faceEscada,
      base: y0,
      centro: 0,
      dir,
      degrausLance: DEGRAUS,
      larguraLance: LARGURA_ESCADA,
      primeiroDegrau: 0,
      cor: corBarro(s0 * 29),
    });

    let contMini = 0;
    for (const s of [lado(idx + 2), lado(idx + 3)]) {
      const d = profundidade(idx, s);
      const dAcima = profundidade(idx + 1, s);
      if (d - dAcima < 3.2 || hash(s0, 90 + s) > 0.7 || contMini >= 2) continue;
      const ang = (s * Math.PI) / 2;
      const faceAcima = MEIO + dAcima;
      const dirMini = hash(s0, 95 + s) < 0.5 ? 1 : -1;
      const larguraAcima = largura(idx + 1, s);
      const centro = (hash(s0, 97 + s) - 0.5) * (larguraAcima * 0.4);
      const { tPatamar } = montarLance(slot, 1 + contMini, {
        ang,
        face: faceAcima,
        base: y0 + H,
        centro,
        dir: dirMini,
        degrausLance: DEGRAUS_MINI,
        larguraLance: 2.5,
        primeiroDegrau: DEGRAUS + contMini * DEGRAUS_MINI,
        cor: corBarro(s0 * 31 + s),
      });
      const nPorta = JANELAS_POR_FACE * 4 + 4 + contMini;
      posicionar(aberturas, slot, nPorta, ang, faceAcima, tPatamar, y0 + H + DEGRAUS_MINI * ESPELHO, 1.3, 1.4, 0.6);
      pintar(aberturas, slot, nPorta, hash(s0, 99 + s) < 0.5 ? COR_ACESA : COR_ABERTURA);
      contMini++;
    }

    let contTorreao = 0;
    for (const s of [lado(idx + 2), lado(idx + 3)]) {
      const d = profundidade(idx, s);
      const dAcima = profundidade(idx + 1, s);
      if (d - dAcima < 5.5 || hash(s0, 120 + s) > 0.5 || contTorreao >= 2) continue;
      const ang = (s * Math.PI) / 2;
      const w = largura(idx, s);
      const t = (hash(s0, 121 + s) < 0.5 ? -1 : 1) * (w / 2 - 3);
      const alt = 4 + hash(s0, 122 + s) * 4;
      posicionar(torreoes, slot, contTorreao, ang, MEIO + d - 2.6, t, y0 + H, 3.6, alt, 3.6);
      pintar(torreoes, slot, contTorreao, corBarro(s0 * 41 + s));
      contTorreao++;
    }
  }

  const nivelPorSlot = new Array(TOTAL_SLOTS).fill(-1);

  function atualizar(alturaFoco) {
    const nivelFoco = Math.floor(alturaFoco / H);
    const inicio = Math.max(0, nivelFoco - NIVEIS_ABAIXO);
    let mudou = false;
    for (let idx = inicio; idx < inicio + TOTAL_SLOTS; idx++) {
      const slot = idx % TOTAL_SLOTS;
      if (nivelPorSlot[slot] !== idx) {
        configurarNivel(slot, idx);
        nivelPorSlot[slot] = idx;
        mudou = true;
      }
    }
    if (!mudou) return;
    for (const conj of conjuntos) {
      conj.mesh.instanceMatrix.needsUpdate = true;
      if (conj.cores && conj.mesh.instanceColor) conj.mesh.instanceColor.needsUpdate = true;
    }
  }

  const entrada = criarEntrada(grupo, geoArco, geoMassaPequena, matBarroClaro, disposaveis);

  function animar(t) {
    matAberturas.color.setScalar(1 + Math.sin(t * 8.3) * 0.05 + Math.sin(t * 3.7 + 0.8) * 0.05);
    entrada.forEach((luz, i) => {
      luz.intensity = 260 + Math.sin(t * 11.3 + i * 2.1) * 45 + Math.sin(t * 5.7 + i) * 30;
    });
  }

  atualizar(0);

  return { grupo, atualizar, animar, disposaveis };
}

function criarEntrada(grupo, geoArco, geoMassaPequena, matBarro, disposaveis) {
  const entrada = new THREE.Group();
  entrada.rotation.y = ANGULO_ENTRADA_TEMPLO;
  grupo.add(entrada);

  const face = RAIO_BASE_TEMPLO;
  const t = -direcaoEscada(0) * (CORRIDA / 2 + 6);
  const matInterior = new THREE.MeshBasicMaterial({ color: 0x6a2008 });
  const matChama = new THREE.MeshBasicMaterial({ color: 0xffb050 });
  const geoChama = new THREE.ConeGeometry(0.35, 0.9, 6);
  disposaveis.push(matInterior, matChama, geoChama);

  const porta = new THREE.Mesh(geoArco, matInterior);
  porta.position.set(t, 0, face);
  porta.scale.set(3.4, 3.4, 0.8);
  entrada.add(porta);

  const luzes = [];
  for (const lado of [-1, 1]) {
    const pilar = new THREE.Mesh(geoMassaPequena, matBarro);
    pilar.position.set(t + lado * 2.9, 0, face + 0.5);
    pilar.scale.set(1.6, 7.2, 1.6);
    pilar.castShadow = true;
    pilar.receiveShadow = true;
    entrada.add(pilar);

    const chama = new THREE.Mesh(geoChama, matChama);
    chama.position.set(t + lado * 2.9, 7.7, face + 0.5);
    entrada.add(chama);

    const luz = new THREE.PointLight(0xff8a3a, 260, 30, 2);
    luz.position.set(t + lado * 2.9, 7.4, face + 2);
    entrada.add(luz);
    luzes.push(luz);
  }
  return luzes;
}
