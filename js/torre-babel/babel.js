import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { criarTexturaPedra } from "../torre-infinita/torre.js";
import {
  ALTURA_NIVEL,
  POSTES_ANDAIME,
  NIVEIS_ANDAIME,
  MEIA_LARGURA_PORTAO,
  RAIO_BASE_BABEL,
  ANGULO_PORTAO_BABEL,
  SEGMENTOS_LAJE,
  LAJES_EXTRAS,
  GUARDAS_FURO_MAX,
  PECAS_GUARITA_MAX,
  raioNivel,
  BAIAS_MAX,
  corParedeNivel,
  PECA,
  pecasDoNivel,
  nivelComFolga,
} from "./geometria-babel.js";
import { criarConstrutores } from "./construtores.js";
import { criarGuindastes } from "./guindastes.js";
import { criarTalhas } from "./talhas.js";
import { criarLod0, janelaLod0, JANELA_LOD0_VAZIA } from "./lod0/lod0.js";
import { criarMaterialAlvenaria } from "./materiais-babel.js";
import { criarCasas } from "./casas.js";
import { criarMaterialTijolo, geometriaFardoTijolos } from "./cidade/tijolos.js";
import { criarCidade, casasDaCidade } from "./cidade/cidade.js";

export { ALTURA_NIVEL, RAIO_BASE_BABEL, ANGULO_PORTAO_BABEL, raioNivel };

const LADOS = 48;
const SEG_LAJE = SEGMENTOS_LAJE;
const NIVEIS_ABAIXO = 35;
const TOTAL_SLOTS = 105;
const MATRIZ_OCULTA = new THREE.Matrix4().makeScale(0, 0, 0);
const ARCOS_MAX = BAIAS_MAX;
const CAMERA_DISTANTE = Object.freeze({ x: 0, y: 0, z: 1e5 });

function criarGeometriaArco() {
  const reto = new THREE.BoxGeometry(1, 1, 1);
  reto.translate(0, 0.5, 0);
  const topo = new THREE.CylinderGeometry(0.5, 0.5, 1, 12, 1, false, -Math.PI / 2, Math.PI);
  topo.rotateX(-Math.PI / 2);
  topo.translate(0, 1, 0);
  const geo = mergeGeometries([reto, topo]);
  reto.dispose();
  topo.dispose();
  return geo;
}

const COR_ARCO_ESCURO = new THREE.Color(0.018, 0.013, 0.01);
const COR_ARCO_ACESO = new THREE.Color(1.1, 0.42, 0.1);
/**
 * Torre de Babel infinita: níveis escalonados que afinam até um núcleo
 * colossal, com arcadas, poços de içamento, casas, andaimes e guindastes.
 * Usa um pool de níveis instanciados reciclado conforme a câmera sobe.
 */
export function criarBabel() {
  const grupo = new THREE.Group();
  const disposaveis = [];
  const conjuntos = [];
  const aux = new THREE.Object3D();
  aux.rotation.order = "YXZ";

  const texParede = criarTexturaPedra();
  texParede.repeat.set(60, 3);
  disposaveis.push(texParede);

  const matParede = new THREE.MeshStandardMaterial({
    map: texParede,
    bumpMap: texParede,
    bumpScale: 1.6,
    roughness: 0.95,
    flatShading: true,
  });
  const matArenito = new THREE.MeshStandardMaterial({ color: 0xcdb48a, roughness: 0.92, flatShading: true });
  const matCantaria = criarMaterialAlvenaria({ cor: 0xcdb48a, chave: "cantaria" });
  const matTerraco = criarMaterialAlvenaria({ cor: 0xc9ac80, lajotas: true, chave: "terraco" });
  const matArenitoEscuro = criarMaterialAlvenaria({ cor: 0x9a7a58, chave: "escura" });
  const matAberturas = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const uNoite = { value: 0 };
  const uTempo = { value: 0 };
  const matEscuro = new THREE.MeshBasicMaterial({ color: 0x0a0604 });
  const matMadeira = new THREE.MeshStandardMaterial({ color: 0x5a3e26, roughness: 0.9 });
  const matCorda = new THREE.MeshStandardMaterial({ color: 0x2a2018, roughness: 1 });
  const matTijolo = criarMaterialTijolo();
  const geoFardo = geometriaFardoTijolos();
  disposaveis.push(
    matParede, matArenito, matCantaria, matTerraco, matArenitoEscuro, matAberturas,
    matEscuro, matMadeira, matCorda, matTijolo, geoFardo,
  );

  const geoCaixa = new THREE.BoxGeometry(1, 1, 1);
  const geoCaixaBase = new THREE.BoxGeometry(1, 1, 1);
  geoCaixaBase.translate(0, 0.5, 0);
  const geoParede = new THREE.CylinderGeometry(1, 1, 1, LADOS, 1, true);
  geoParede.translate(0, 0.5, 0);
  const geoAnel = new THREE.CylinderGeometry(1, 1, 1, LADOS);
  const geoArco = criarGeometriaArco();
  disposaveis.push(geoCaixa, geoCaixaBase, geoParede, geoAnel, geoArco);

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

  const paredes = criarConjunto(geoParede, matParede, 1, { cores: true });
  const cintas = criarConjunto(geoAnel, matCantaria, 1);
  const pilares = criarConjunto(geoCaixa, matCantaria, ARCOS_MAX);
  const arcosBaixos = criarConjunto(geoArco, matAberturas, ARCOS_MAX, { sombra: false, cores: true });
  const arcosAltos = criarConjunto(geoCaixaBase, matAberturas, ARCOS_MAX * 2, { sombra: false, cores: true });
  const cachorros = criarConjunto(geoCaixa, matArenitoEscuro, ARCOS_MAX, { sombra: false });
  const lajes = criarConjunto(geoCaixa, matTerraco, SEG_LAJE * 2 + LAJES_EXTRAS);
  const parapeitos = criarConjunto(geoCaixa, matArenitoEscuro, SEG_LAJE, { sombra: false });
  const guardasFuro = criarConjunto(geoCaixaBase, matMadeira, GUARDAS_FURO_MAX, { sombra: false });
  const guaritas = criarConjunto(geoCaixaBase, matCantaria, PECAS_GUARITA_MAX);
  const postesAndaime = criarConjunto(geoCaixaBase, matMadeira, POSTES_ANDAIME, { sombra: false });
  const tabuasAndaime = criarConjunto(geoCaixa, matMadeira, (POSTES_ANDAIME - 1) * NIVEIS_ANDAIME, { sombra: false });

  function posicionar(conj, slot, n, angulo, raio, y, sx, sy, sz, rotX = 0) {
    aux.position.set(raio * Math.sin(angulo), y, raio * Math.cos(angulo));
    aux.rotation.set(rotX, angulo, 0);
    aux.scale.set(sx, sy, sz);
    aux.updateMatrix();
    conj.mesh.setMatrixAt(slot * conj.porSlot + n, aux.matrix);
  }

  function ocultarSlot(slot) {
    for (const conj of conjuntos) {
      for (let n = 0; n < conj.porSlot; n++) {
        conj.mesh.setMatrixAt(slot * conj.porSlot + n, MATRIZ_OCULTA);
      }
    }
  }

  const corTemp = new THREE.Color();

  const conjuntoDaPeca = [
    paredes, cintas, arcosBaixos, arcosAltos, pilares, cachorros,
    lajes, parapeitos, guardasFuro, guaritas, postesAndaime, tabuasAndaime,
  ];
  let slotAtual = 0;
  let nivelAtual = 0;

  function gravarPeca(tipo, n, angulo, raio, y, sx, sy, sz, rotX, aceso) {
    posicionar(conjuntoDaPeca[tipo], slotAtual, n, angulo, raio, y, sx, sy, sz, rotX);
    if (tipo === PECA.PAREDE) {
      paredes.mesh.setColorAt(slotAtual, corTemp.setRGB(...corParedeNivel(nivelAtual)));
    } else if (tipo === PECA.ARCO_BAIXO) {
      arcosBaixos.mesh.setColorAt(slotAtual * ARCOS_MAX + n, aceso ? COR_ARCO_ACESO : COR_ARCO_ESCURO);
    } else if (tipo === PECA.ARCO_ALTO) {
      arcosAltos.mesh.setColorAt(slotAtual * ARCOS_MAX * 2 + n, aceso ? COR_ARCO_ACESO : COR_ARCO_ESCURO);
    }
  }

  /** Monta o nível no slot; com "detalhado" a fachada fica a cargo do LOD0. */
  function configurarNivel(slot, idx, detalhado) {
    ocultarSlot(slot);
    slotAtual = slot;
    nivelAtual = idx;
    pecasDoNivel(idx, detalhado, gravarPeca);
  }

  const chavePorSlot = new Array(TOTAL_SLOTS).fill(-1);
  let nivelFocoAtual = 0;
  let janela = JANELA_LOD0_VAZIA;
  let cameraAtual = null;
  const lod0 = criarLod0({ grupo, texParede, disposaveis });

  /** Recicla os slots em volta do foco e escolhe o LOD0 pela distância real da câmera a cada nível. */
  function atualizar(alturaFoco, posicaoCamera = CAMERA_DISTANTE) {
    const nivelFoco = nivelComFolga(alturaFoco, nivelFocoAtual);
    nivelFocoAtual = nivelFoco;
    cameraAtual = posicaoCamera === CAMERA_DISTANTE ? null : posicaoCamera;
    janela = janelaLod0(posicaoCamera, janela);
    lod0.atualizar(janela);
    const inicio = Math.max(0, nivelFoco - NIVEIS_ABAIXO);
    let mudou = false;
    for (let idx = inicio; idx < inicio + TOTAL_SLOTS; idx++) {
      const slot = idx % TOTAL_SLOTS;
      const detalhado = idx >= janela.inicio && idx <= janela.fim;
      const chave = idx * 2 + (detalhado ? 1 : 0);
      if (chavePorSlot[slot] !== chave) {
        configurarNivel(slot, idx, detalhado);
        chavePorSlot[slot] = chave;
        mudou = true;
      }
    }
    if (!mudou) return;
    for (const conj of conjuntos) {
      conj.mesh.instanceMatrix.needsUpdate = true;
      if (conj.cores && conj.mesh.instanceColor) conj.mesh.instanceColor.needsUpdate = true;
    }
  }

  const portao = criarPortao(grupo, geoArco, geoCaixa, { matArenito: matCantaria, matMadeira }, disposaveis);
  const guindastes = criarGuindastes(grupo, { matMadeira, matCorda, matArenito, matEscuro, matTijolo, geoFardo }, disposaveis);
  const talhas = criarTalhas(grupo, { matMadeira, matCorda, matArenito, matTijolo, geoFardo }, disposaveis);
  const construtores = criarConstrutores(grupo, disposaveis);
  const casas = criarCasas(grupo, disposaveis, uNoite, uTempo, casasDaCidade());
  const cidade = criarCidade(grupo, { matTijolo, geoFardo }, disposaveis, uTempo);

  /** `ator` é quem abre as portas ao chegar perto (jogador ou câmera). */
  function animar(t, noite = 0, ator = CAMERA_DISTANTE) {
    uNoite.value = noite;
    uTempo.value = t;
    casas.animar(t, ator);
    cidade.animar(t, noite);
    lod0.animar(t);
    guindastes.animar(t, nivelFocoAtual);
    talhas.animar(t, nivelFocoAtual);
    construtores.animar(t, nivelFocoAtual, noite, janela, cameraAtual);
    const tremor = 1 + Math.sin(t * 9.1) * 0.06 + Math.sin(t * 4.3 + 1.1) * 0.05;
    matAberturas.color.setScalar(tremor);
    portao.matInterior.color.setRGB(0.55, 0.14, 0.05).multiplyScalar(0.9 + Math.sin(t * 2.1) * 0.1);
    portao.luzes.forEach((luz, i) => {
      luz.intensity = 5200 + Math.sin(t * 11.3 + i * 2.1) * 700 + Math.sin(t * 5.7 + i) * 400;
    });
  }

  atualizar(0);

  return { grupo, atualizar, animar, disposaveis, construtores, matTijolo };
}

function criarPortao(grupo, geoArco, geoCaixa, mats, disposaveis) {
  const r0 = RAIO_BASE_BABEL;
  const portao = new THREE.Group();
  portao.rotation.y = ANGULO_PORTAO_BABEL;
  grupo.add(portao);

  const matInterior = new THREE.MeshBasicMaterial({ color: 0x8c2408 });
  const matBronze = new THREE.MeshStandardMaterial({ color: 0x7a5a2a, roughness: 0.45, metalness: 0.8 });
  const matChama = new THREE.MeshBasicMaterial({ color: 0xffb050 });
  const geoBraseiro = new THREE.CylinderGeometry(1.6, 0.8, 1.4, 8);
  const geoChama = new THREE.ConeGeometry(1.1, 2.6, 6);
  disposaveis.push(matInterior, matBronze, matChama, geoBraseiro, geoChama);

  function malha(geo, mat, x, y, z, sx, sy, sz, rotY = 0, sombra = true) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.rotation.y = rotY;
    m.castShadow = sombra;
    m.receiveShadow = true;
    portao.add(m);
    return m;
  }

  malha(geoArco, matInterior, 0, 0, r0 + 1, 9, 9, 1.6, 0, false);
  for (const lado of [-1, 1]) {
    malha(geoCaixa, mats.matArenito, lado * 7.5, 9, r0 + 1.8, 5, 18, 5);
    malha(geoCaixa, mats.matArenito, lado * 7.5, 18.6, r0 + 1.8, 6, 1.2, 6);
    const folha = new THREE.Group();
    folha.position.set(lado * 4.5, 0, r0 + 1.85);
    folha.rotation.y = lado * 1.05;
    const m = new THREE.Mesh(geoCaixa, matBronze);
    m.scale.set(4.4, 11, 0.45);
    m.position.set(-lado * 2.2, 5.5, 0);
    m.castShadow = true;
    folha.add(m);
    portao.add(folha);
    malha(geoBraseiro, matBronze, lado * 13, 0.7, r0 + 7, 1, 1, 1);
    malha(geoChama, matChama, lado * 13, 2.6, r0 + 7, 1, 1, 1, 0, false);
  }
  malha(geoCaixa, mats.matArenito, 0, 14.2, r0 + 1.6, 13, 2, 3.2);

  const luzes = [];
  for (const lado of [-1, 1]) {
    const luz = new THREE.PointLight(0xff8a3a, 5200, 90, 2);
    luz.position.set(lado * 13, 5, r0 + 8);
    portao.add(luz);
    luzes.push(luz);
  }
  return { luzes, matInterior };
}
