import * as THREE from "three";
import { PARAMETROS as P } from "../dados/parametros.js";
import { areaDoAnel } from "../dados/areas.js";
import { criarTexturaProvisoria } from "../../tabuleiro-aneis/render/textura-provisoria.js";

const COR_DESTAQUE = new THREE.Color(0x5eb8e8);
const COR_MOVIMENTO = new THREE.Color(0xe8c878);
const COR_BRANCA = new THREE.Color(0xffffff);
const COR_CINZA_TOPO = new THREE.Color(0x6a727a);
const COR_CINZA_BASE = new THREE.Color(0x3a424a);

const _corTopo = new THREE.Color();
const _corBase = new THREE.Color();
const _emissivoTopo = new THREE.Color();
const _emissivoBase = new THREE.Color();

const CANAIS_MOLA = Object.freeze([
  "elevacao",
  "escurecer",
  "brilho",
  "cinza",
  "tomMovimento",
]);

/**
 * @param {number} extensao
 */
export function enquadramentoDoTabuleiro(extensao) {
  const meio = Math.max(1.5, extensao / 2);
  return {
    raio: meio * P.folgaEnquadramento,
    limiteSombra: meio * P.folgaSombra + 0.6,
  };
}

function estadoVisualZerado() {
  return {
    elevacao: 0,
    escurecer: 1,
    brilho: 0,
    cinza: 0,
    tomMovimento: 0,
  };
}

function criarMaterialTopo(textura) {
  return new THREE.MeshStandardMaterial({
    map: textura,
    color: COR_BRANCA.clone(),
    roughness: 0.55,
    metalness: 0.02,
    emissive: COR_BRANCA.clone(),
    emissiveMap: textura,
    emissiveIntensity: 0,
  });
}

function criarPeca(id, area, textura, geometrias) {
  const grupo = new THREE.Group();
  const corBase = new THREE.Color(area.cor).multiplyScalar(0.55);

  const materialBase = new THREE.MeshStandardMaterial({
    color: corBase.clone(),
    metalness: 0.35,
    roughness: 0.45,
    emissive: COR_DESTAQUE.clone(),
    emissiveIntensity: 0,
  });
  const base = new THREE.Mesh(geometrias.base, materialBase);
  base.position.y = P.alturaPeca / 2;
  base.castShadow = true;
  base.receiveShadow = true;

  const materialTopo = criarMaterialTopo(textura);
  const topo = new THREE.Mesh(geometrias.topo, materialTopo);
  topo.position.y = P.alturaPeca + 0.002;
  topo.receiveShadow = true;

  base.userData.id = id;
  topo.userData.id = id;
  grupo.add(base, topo);

  return {
    id,
    area,
    grupo,
    malhas: [base, topo],
    materialBase,
    materialTopo,
    corBase,
    metalnessBase: 0.35,
    roughnessBase: 0.45,
    pos: { x: 0, y: 0, z: 0, giro: 0 },
    dinamica: estadoVisualZerado(),
    alvo: estadoVisualZerado(),
  };
}

function aplicarTransformacao(peca) {
  const { pos, dinamica } = peca;
  const cinza = dinamica.cinza;
  const escurecer = dinamica.escurecer;

  peca.grupo.position.set(pos.x, pos.y + dinamica.elevacao, pos.z);
  peca.grupo.rotation.z = pos.giro;

  _corTopo.setScalar(escurecer).lerp(COR_CINZA_TOPO, cinza * 0.92);
  peca.materialTopo.color.copy(_corTopo);
  peca.materialTopo.roughness = 0.55 + cinza * 0.28;
  peca.materialTopo.metalness = 0.02 * (1 - cinza);

  _corBase.copy(peca.corBase).multiplyScalar(escurecer);
  _corBase.lerp(COR_CINZA_BASE, cinza * 0.88);
  peca.materialBase.color.copy(_corBase);
  peca.materialBase.roughness = peca.roughnessBase + cinza * 0.32;
  peca.materialBase.metalness = peca.metalnessBase * (1 - cinza * 0.75);

  _emissivoTopo.copy(COR_BRANCA).lerp(COR_MOVIMENTO, dinamica.tomMovimento);
  _emissivoBase.copy(COR_DESTAQUE).lerp(COR_MOVIMENTO, dinamica.tomMovimento);
  peca.materialTopo.emissive.copy(_emissivoTopo);
  peca.materialBase.emissive.copy(_emissivoBase);

  const atenuacaoBrilho = 1 - cinza * 0.85;
  peca.materialTopo.emissiveIntensity = dinamica.brilho * 0.32 * atenuacaoBrilho;
  peca.materialBase.emissiveIntensity = dinamica.brilho * 0.24 * atenuacaoBrilho;
}

/**
 * @param {THREE.Scene} cena
 * @param {*} mapa
 * @param {readonly object[]} areas
 * @param {Map} texturas
 * @param {(object|null)[]} imagensPorCasa
 */
export function montarTabuleiro3d(cena, mapa, areas, texturas, imagensPorCasa) {
  const raiz = new THREE.Group();
  const descartaveis = [];
  const provisorias = new Map();

  let extensaoAtual = Math.max(3, mapa.extensao);
  const metal = new THREE.MeshStandardMaterial({
    color: 0x2c4a60,
    metalness: 0.65,
    roughness: 0.38,
  });
  const materialPlaca = new THREE.MeshStandardMaterial({
    color: 0x0a141c,
    metalness: 0.5,
    roughness: 0.5,
  });
  let geometriaPlaca = new THREE.BoxGeometry(
    extensaoAtual + P.larguraMoldura * 2,
    P.espessuraPlaca,
    extensaoAtual + P.larguraMoldura * 2,
  );
  const placa = new THREE.Mesh(geometriaPlaca, materialPlaca);
  placa.position.y = -P.espessuraPlaca / 2;
  placa.receiveShadow = true;
  placa.castShadow = true;
  raiz.add(placa);

  const molduras = [];
  function remontaMoldura(extensao) {
    for (const barra of molduras) {
      raiz.remove(barra);
      barra.geometry.dispose();
    }
    molduras.length = 0;
    const lado = extensao + P.larguraMoldura * 2;
    const lados = [
      [lado, P.larguraMoldura, 0, lado / 2 - P.larguraMoldura / 2],
      [lado, P.larguraMoldura, 0, -lado / 2 + P.larguraMoldura / 2],
      [P.larguraMoldura, extensao, lado / 2 - P.larguraMoldura / 2, 0],
      [P.larguraMoldura, extensao, -lado / 2 + P.larguraMoldura / 2, 0],
    ];
    for (const [largura, profundidade, x, z] of lados) {
      const geometria = new THREE.BoxGeometry(largura, P.alturaMoldura, profundidade);
      const barra = new THREE.Mesh(geometria, metal);
      barra.position.set(x, P.alturaMoldura / 2, z);
      barra.castShadow = true;
      barra.receiveShadow = true;
      raiz.add(barra);
      molduras.push(barra);
    }
  }
  remontaMoldura(extensaoAtual);

  const geometriaChao = new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2);
  const materialChao = new THREE.ShadowMaterial({ opacity: 0.55 });
  const chao = new THREE.Mesh(geometriaChao, materialChao);
  chao.position.y = -P.espessuraPlaca - 0.01;
  chao.receiveShadow = true;
  raiz.add(chao);

  descartaveis.push(metal, materialPlaca, materialChao, geometriaChao);

  const geometrias = {
    base: new THREE.BoxGeometry(1, P.alturaPeca, 1),
    topo: new THREE.PlaneGeometry(P.margemImagem, P.margemImagem).rotateX(-Math.PI / 2),
  };
  descartaveis.push(geometrias.base, geometrias.topo);

  function texturaDe(area, imagem) {
    const resultado = imagem ? texturas.get(imagem.id) : null;
    if (resultado?.ok) return resultado.textura;
    if (!provisorias.has(area.id)) provisorias.set(area.id, criarTexturaProvisoria(area));
    return provisorias.get(area.id);
  }

  const pecas = new Map();
  /** @type {THREE.Object3D[]} */
  const malhas = [];

  function anexarPeca(casa, imagem, { yInicial = 0 } = {}) {
    const area = areaDoAnel(areas, casa.anel);
    const peca = criarPeca(casa.id, area, texturaDe(area, imagem), geometrias);
    peca.pos.x = casa.mundo.x;
    peca.pos.z = casa.mundo.z;
    peca.pos.y = yInicial;
    aplicarTransformacao(peca);
    raiz.add(peca.grupo);
    pecas.set(casa.id, peca);
    malhas.push(...peca.malhas);
    return peca;
  }

  for (const casa of mapa.casas) {
    anexarPeca(casa, imagensPorCasa[casa.id] ?? null);
  }
  cena.add(raiz);

  let molaBloqueioAtiva = false;

  function ajustarPlaca(extensao) {
    if (extensao <= extensaoAtual) return;
    extensaoAtual = extensao;
    placa.geometry.dispose();
    geometriaPlaca = new THREE.BoxGeometry(
      extensaoAtual + P.larguraMoldura * 2,
      P.espessuraPlaca,
      extensaoAtual + P.larguraMoldura * 2,
    );
    placa.geometry = geometriaPlaca;
    remontaMoldura(extensaoAtual);
  }

  function definirAlvos({
    destaqueId = null,
    focoId = null,
    selecionadoId = null,
    idsDestino = null,
  } = {}) {
    const temDestinos = idsDestino instanceof Set && idsDestino.size > 0;
    molaBloqueioAtiva = temDestinos;

    for (const peca of pecas.values()) {
      const selecionada = peca.id === selecionadoId;
      const destacada = peca.id === destaqueId || peca.id === focoId;
      const destino = temDestinos && idsDestino.has(peca.id);
      const bloqueada = temDestinos && !destino;
      if (peca.dinamica.cinza > 0.001) molaBloqueioAtiva = true;

      peca.alvo.elevacao = selecionada
        ? P.elevacaoSelecionada
        : destino
          ? P.elevacaoDestaque * 1.2
          : destacada && !bloqueada
            ? P.elevacaoDestaque
            : 0;

      if (bloqueada) {
        peca.alvo.escurecer = P.escurecerBloqueada;
        peca.alvo.cinza = P.cinzaBloqueada;
        peca.alvo.brilho = 0;
        peca.alvo.tomMovimento = 0;
      } else if (selecionadoId && !selecionada && !destino) {
        peca.alvo.escurecer = P.escurecerDemais;
        peca.alvo.cinza = 0.35;
        peca.alvo.brilho = 0;
        peca.alvo.tomMovimento = 0;
      } else {
        peca.alvo.escurecer = 1;
        peca.alvo.cinza = 0;
        peca.alvo.brilho = selecionada ? 1 : destino ? 0.9 : destacada ? 0.35 : 0;
        peca.alvo.tomMovimento = destino ? 1 : 0;
      }
    }
  }

  function atualizar(dt) {
    const rigidez = molaBloqueioAtiva ? P.rigidezMolaBloqueio : P.rigidezMola;
    const fator = 1 - Math.exp(-dt * rigidez);
    let movendo = false;
    let aindaBloqueando = false;

    for (const peca of pecas.values()) {
      for (const chave of CANAIS_MOLA) {
        const diferenca = peca.alvo[chave] - peca.dinamica[chave];
        if (Math.abs(diferenca) > 0.0015) {
          peca.dinamica[chave] += diferenca * fator;
          movendo = true;
        } else {
          peca.dinamica[chave] = peca.alvo[chave];
        }
      }
      if (peca.dinamica.cinza > 0.001 || peca.alvo.cinza > 0.001) aindaBloqueando = true;
      aplicarTransformacao(peca);
    }
    molaBloqueioAtiva = aindaBloqueando;
    return movendo;
  }

  function aplicarAlvosImediato() {
    for (const peca of pecas.values()) {
      Object.assign(peca.dinamica, peca.alvo);
      aplicarTransformacao(peca);
    }
  }

  /**
   * Acrescenta a ponta (já presente em `mapa.casas` como último id).
   * @param {*} casa
   * @param {object|null} imagem
   */
  function acrescentarPonta(casa, imagem) {
    ajustarPlaca(Math.max(extensaoAtual, casa.anel * 2 + 1));
    const peca = anexarPeca(casa, imagem, { yInicial: P.entradaAlturaInicial });
    return peca;
  }

  /**
   * Remove a ponta atual e devolve a peça (ainda na cena até dispose).
   * @param {number} id
   */
  function obterPeca(id) {
    return pecas.get(id) ?? null;
  }

  function removerPonta(id) {
    const peca = pecas.get(id);
    if (!peca) return null;
    pecas.delete(id);
    for (const malha of peca.malhas) {
      const i = malhas.indexOf(malha);
      if (i >= 0) malhas.splice(i, 1);
    }
    return peca;
  }

  function descartarPeca(peca) {
    raiz.remove(peca.grupo);
    peca.materialBase.dispose();
    peca.materialTopo.dispose();
  }

  function destruir() {
    cena.remove(raiz);
    placa.geometry.dispose();
    for (const barra of molduras) barra.geometry.dispose();
    for (const item of descartaveis) item.dispose();
    for (const peca of pecas.values()) {
      peca.materialBase.dispose();
      peca.materialTopo.dispose();
    }
    for (const textura of provisorias.values()) textura.dispose();
  }

  return {
    pecas,
    malhas,
    definirAlvos,
    atualizar,
    aplicarAlvosImediato,
    acrescentarPonta,
    obterPeca,
    removerPonta,
    descartarPeca,
    ajustarPlaca,
    destruir,
  };
}
