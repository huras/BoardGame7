import * as THREE from "three";
import { PARAMETROS as P } from "../dados/parametros.js";
import { areaDaCasa } from "../nucleo/estado.js";
import { criarTexturaProvisoria } from "../../tabuleiro-aneis/render/textura-provisoria.js";
import {
  criarGeometriaChanfro,
  criarMalhaTopoChanfro,
  orientarChanfro,
} from "./chanfro.js";
import { cantosChanfro } from "../nucleo/chanfro-geo.js";
import {
  avancarRelogioNevoa,
  casaAceitaNevoa,
  criarMaterialNevoaInexplorada,
  reiniciarRelogioNevoa,
  sincronizarUniformesNevoa,
} from "./nevoa-inexplorada/index.js";

const COR_DESTAQUE = new THREE.Color(0x5eb8e8);
const COR_MOVIMENTO = new THREE.Color(0xe8c878);
const COR_PORTAL = new THREE.Color(0xc978e8);
const COR_BRANCA = new THREE.Color(0xffffff);
const COR_CINZA_TOPO = new THREE.Color(0x6a727a);
const COR_CINZA_BASE = new THREE.Color(0x3a424a);
const COR_NEVOA_BASE = new THREE.Color(0x1a1c20);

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

export function enquadramentoDoTabuleiro(extensao) {
  const meio = Math.max(2, extensao / 2);
  return {
    raio: meio * P.folgaEnquadramento,
    limiteSombra: meio * P.folgaSombra + 1,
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

/**
 * Orientação da peça no mundo.
 * XZ: deitada. YZ/XY: parede com topo apontando para a normal da fachada.
 */
function aplicarOrientacao(grupo, casa) {
  if (casa.plano === "yz") {
    const nx = casa.normal?.x ?? 1;
    grupo.rotation.set(0, 0, nx >= 0 ? -Math.PI / 2 : Math.PI / 2);
  } else if (casa.plano === "xy") {
    const nz = casa.normal?.z ?? 1;
    grupo.rotation.set(nz >= 0 ? Math.PI / 2 : -Math.PI / 2, 0, 0);
  } else {
    grupo.rotation.set(0, 0, 0);
  }
}

function rotacaoParede(casa) {
  if (casa.plano === "yz") {
    const nx = casa.normal?.x ?? 1;
    return { x: 0, y: 0, z: nx >= 0 ? -Math.PI / 2 : Math.PI / 2 };
  }
  if (casa.plano === "xy") {
    const nz = casa.normal?.z ?? 1;
    return { x: nz >= 0 ? Math.PI / 2 : -Math.PI / 2, y: 0, z: 0 };
  }
  return { x: 0, y: 0, z: 0 };
}

function criarPecaChanfro(casa, area, textura) {
  const grupo = new THREE.Group();
  const corBase = new THREE.Color(area.cor).multiplyScalar(0.55);
  const { normalFace } = cantosChanfro(casa);

  const materialBase = new THREE.MeshStandardMaterial({
    color: corBase.clone(),
    metalness: 0.4,
    roughness: 0.4,
    emissive: COR_PORTAL.clone(),
    emissiveIntensity: 0.12,
    side: THREE.DoubleSide,
  });
  const geometriaBase = criarGeometriaChanfro(casa);
  const base = new THREE.Mesh(geometriaBase, materialBase);
  base.castShadow = false;
  base.receiveShadow = false;
  base.userData.id = casa.id;

  const materialTopo = criarMaterialTopo(textura);
  materialTopo.emissive.copy(COR_PORTAL);
  materialTopo.emissiveIntensity = 0.1;
  const topo = criarMalhaTopoChanfro(casa, materialTopo);
  topo.receiveShadow = false;
  topo.userData.id = casa.id;

  grupo.add(base, topo);
  orientarChanfro(grupo);

  return finalizarPeca({
    id: casa.id,
    casa,
    area,
    ehPortal: false,
    ehChanfro: true,
    grupo,
    malhas: [base, topo],
    malhaTopo: topo,
    materialBase,
    materialTopo,
    materialBorda: null,
    borda: null,
    geometriaPropria: geometriaBase,
    geometriaTopoPropria: topo.geometry,
    normalFace,
    corBase,
    metalnessBase: materialBase.metalness,
    roughnessBase: materialBase.roughness,
    pos: { x: casa.mundo.x, y: casa.mundo.y, z: casa.mundo.z, giro: 0 },
    dinamica: estadoVisualZerado(),
    alvo: estadoVisualZerado(),
  }, true);
}

function criarPeca(casa, area, textura, geometrias) {
  if (casa.plano === "chanfro" || casa.chanfro) {
    return criarPecaChanfro(casa, area, textura);
  }

  const grupo = new THREE.Group();
  const corBase = new THREE.Color(area.cor).multiplyScalar(0.55);
  const ehPortal = Boolean(casa.portal);

  const materialBase = new THREE.MeshStandardMaterial({
    color: corBase.clone(),
    metalness: ehPortal ? 0.55 : 0.28,
    roughness: ehPortal ? 0.32 : 0.48,
    emissive: (ehPortal ? COR_PORTAL : COR_DESTAQUE).clone(),
    emissiveIntensity: ehPortal ? 0.22 : 0.04,
  });
  const base = new THREE.Mesh(geometrias.base, materialBase);
  base.position.y = P.alturaPeca / 2;
  base.castShadow = false;
  base.receiveShadow = false;

  const materialTopo = criarMaterialTopo(textura);
  if (ehPortal) {
    materialTopo.emissive.copy(COR_PORTAL);
    materialTopo.emissiveIntensity = 0.16;
  }
  const topo = new THREE.Mesh(geometrias.topo, materialTopo);
  topo.position.y = P.alturaPeca + 0.002;
  topo.receiveShadow = false;

  const materialBorda = new THREE.LineBasicMaterial({
    color: ehPortal ? COR_PORTAL : new THREE.Color(area.cor).multiplyScalar(1.4),
    transparent: true,
    opacity: ehPortal ? 0.75 : 0.28,
    depthWrite: false,
  });
  const borda = new THREE.LineSegments(geometrias.borda, materialBorda);
  borda.position.y = P.alturaPeca / 2;
  borda.renderOrder = 2;
  borda.raycast = () => {};

  base.userData.id = casa.id;
  topo.userData.id = casa.id;
  grupo.add(base, topo, borda);
  aplicarOrientacao(grupo, casa);

  return finalizarPeca({
    id: casa.id,
    casa,
    area,
    ehPortal,
    grupo,
    malhas: [base, topo],
    malhaTopo: topo,
    materialBase,
    materialTopo,
    materialBorda,
    borda,
    corBase,
    metalnessBase: materialBase.metalness,
    roughnessBase: materialBase.roughness,
    pos: { x: casa.mundo.x, y: casa.mundo.y, z: casa.mundo.z, giro: 0 },
    dinamica: estadoVisualZerado(),
    alvo: estadoVisualZerado(),
  }, false);
}

/**
 * Estado de exploração + névoa procedural (chanfro nunca usa névoa).
 * @param {object} peca
 * @param {boolean} forcarVisitada
 */
function finalizarPeca(peca, forcarVisitada) {
  peca.materialTopoVisitado = peca.materialTopo;
  peca.materialNevoa = null;
  peca.usandoNevoa = false;
  peca.revelacao = 1;
  peca.revelando = false;
  if (!forcarVisitada && casaAceitaNevoa(peca.casa)) {
    // visitada resolvida em anexarPeca via flag temporária
    peca._pendenteNevoa = true;
  }
  return peca;
}

/**
 * @param {object} peca
 * @param {boolean} visitada
 */
/**
 * Textura do topo já descoberto (para dissolve na revelação).
 * @param {object} peca
 * @returns {THREE.Texture | null}
 */
function mapaDescobertoDaPeca(peca) {
  const mat = peca.materialTopoVisitado;
  return mat?.map ?? null;
}

function aplicarExploracaoInicial(peca, visitada) {
  if (!peca._pendenteNevoa) {
    delete peca._pendenteNevoa;
    return;
  }
  delete peca._pendenteNevoa;
  if (visitada) return;

  peca.materialNevoa = criarMaterialNevoaInexplorada(peca.casa, {
    mapaDescoberto: mapaDescobertoDaPeca(peca),
  });
  peca.usandoNevoa = true;
  peca.revelacao = 0;
  peca.malhaTopo.material = peca.materialNevoa;
  peca.materialTopo = peca.materialNevoa;
}

function concluirRevelacao(peca) {
  if (!peca.usandoNevoa) return;
  peca.usandoNevoa = false;
  peca.revelando = false;
  peca.revelacao = 1;
  if (peca.malhaTopo && peca.materialTopoVisitado) {
    peca.malhaTopo.material = peca.materialTopoVisitado;
  }
  peca.materialTopo = peca.materialTopoVisitado;
  if (peca.materialNevoa) {
    peca.materialNevoa.dispose();
    peca.materialNevoa = null;
  }
}

function descartarMateriaisPeca(peca) {
  peca.materialBase.dispose();
  peca.materialBorda?.dispose();
  if (peca.materialTopoVisitado) peca.materialTopoVisitado.dispose();
  if (peca.materialNevoa) peca.materialNevoa.dispose();
  else if (
    peca.materialTopo &&
    peca.materialTopo !== peca.materialTopoVisitado
  ) {
    peca.materialTopo.dispose();
  }
}

function aplicarTransformacao(peca) {
  const { dinamica, casa } = peca;
  const cinza = dinamica.cinza;
  const escurecer = dinamica.escurecer;

  if (peca.ehChanfro) {
    orientarChanfro(peca.grupo);
    const nf = peca.normalFace ?? { x: 0, y: 1, z: 0 };
    const elev = dinamica.elevacao;
    peca.grupo.position.set(nf.x * elev, nf.y * elev, nf.z * elev);
  } else {
    let ex = peca.pos.x;
    let ey = peca.pos.y;
    let ez = peca.pos.z;
    if (casa.plano === "yz") {
      const nx = casa.normal?.x ?? 1;
      ex += dinamica.elevacao * nx;
    } else if (casa.plano === "xy") {
      const nz = casa.normal?.z ?? 1;
      ez += dinamica.elevacao * nz;
    } else {
      ey += dinamica.elevacao;
    }
    peca.grupo.position.set(ex, ey, ez);
    const rot = rotacaoParede(casa);
    peca.grupo.rotation.set(rot.x, rot.y, rot.z + peca.pos.giro);
  }

  if (peca.usandoNevoa && peca.materialNevoa) {
    sincronizarUniformesNevoa(peca.materialNevoa, {
      escurecer,
      destino: dinamica.tomMovimento,
      brilho: dinamica.brilho,
      revelacao: peca.revelacao,
    });

    _corBase.copy(COR_NEVOA_BASE).multiplyScalar(0.7 + escurecer * 0.3);
    _corBase.lerp(COR_CINZA_BASE, cinza * 0.5);
    peca.materialBase.color.copy(_corBase);
    peca.materialBase.roughness = 0.78;
    peca.materialBase.metalness = 0.08;

    const queima = peca.revelando ? peca.revelacao : 0;
    const pulsoMagia =
      queima > 0.02 && queima < 0.98
        ? Math.sin(queima * Math.PI) * 0.55
        : 0;
    if (pulsoMagia > 0.01) {
      _emissivoBase.copy(COR_MOVIMENTO).lerp(COR_DESTAQUE, 0.45);
      peca.materialBase.emissive.copy(_emissivoBase);
      peca.materialBase.emissiveIntensity =
        0.04 + pulsoMagia * 0.55 + dinamica.brilho * 0.08;
    } else {
      peca.materialBase.emissive.copy(COR_CINZA_BASE);
      peca.materialBase.emissiveIntensity =
        0.02 + dinamica.brilho * 0.08 + dinamica.tomMovimento * 0.12;
    }

    if (peca.materialBorda) {
      peca.materialBorda.opacity =
        0.08 +
        dinamica.brilho * 0.12 +
        dinamica.tomMovimento * 0.28 +
        pulsoMagia * 0.35;
      if (pulsoMagia > 0.05 || dinamica.tomMovimento > 0.05) {
        peca.materialBorda.color.copy(COR_MOVIMENTO);
      } else {
        peca.materialBorda.color.copy(COR_CINZA_TOPO);
      }
    }
    return;
  }

  _corTopo.setScalar(escurecer).lerp(COR_CINZA_TOPO, cinza * 0.92);
  peca.materialTopo.color.copy(_corTopo);
  peca.materialTopo.roughness = 0.55 + cinza * 0.28;

  _corBase.copy(peca.corBase).multiplyScalar(escurecer);
  _corBase.lerp(COR_CINZA_BASE, cinza * 0.88);
  peca.materialBase.color.copy(_corBase);
  peca.materialBase.roughness = peca.roughnessBase + cinza * 0.32;
  peca.materialBase.metalness = peca.metalnessBase * (1 - cinza * 0.75);

  const tomPortal = peca.ehPortal || peca.ehChanfro;
  const corEmissivaBase = tomPortal ? COR_PORTAL : COR_DESTAQUE;
  const corEmissivaTopo = tomPortal ? COR_PORTAL : COR_BRANCA;
  _emissivoTopo.copy(corEmissivaTopo).lerp(COR_MOVIMENTO, dinamica.tomMovimento);
  _emissivoBase.copy(corEmissivaBase).lerp(COR_MOVIMENTO, dinamica.tomMovimento);
  peca.materialTopo.emissive.copy(_emissivoTopo);
  peca.materialBase.emissive.copy(_emissivoBase);

  const atenuacao = 1 - cinza * 0.85;
  const basePortal = tomPortal ? 0.16 : 0.03;
  peca.materialTopo.emissiveIntensity =
    (basePortal + dinamica.brilho * 0.36) * atenuacao;
  peca.materialBase.emissiveIntensity =
    (basePortal + dinamica.brilho * 0.28) * atenuacao;

  if (peca.materialBorda) {
    peca.materialBorda.opacity =
      (peca.ehPortal ? 0.4 : 0.12 + dinamica.brilho * 0.25 + dinamica.tomMovimento * 0.35) *
      atenuacao;
    if (dinamica.tomMovimento > 0.05) {
      peca.materialBorda.color.copy(COR_MOVIMENTO);
    } else if (peca.ehPortal) {
      peca.materialBorda.color.copy(COR_PORTAL);
    }
  }
}

/**
 * Peças flutuando no vácuo — sem placa nem moldura.
 * @param {THREE.Scene} cena
 * @param {*} mapa
 * @param {*} areas
 * @param {Map} texturas
 * @param {(object|null)[]} imagensPorCasa
 * @param {{ visitadas?: Set<number> }} [opcoes]
 */
export function montarTabuleiro3d(
  cena,
  mapa,
  areas,
  texturas,
  imagensPorCasa,
  { visitadas = null } = {},
) {
  const raiz = new THREE.Group();
  const descartaveis = [];
  const provisorias = new Map();
  /** @type {Set<number>} */
  const idsVisitadas = new Set(
    visitadas ?? [mapa.idInicial ?? 0],
  );
  if (!idsVisitadas.has(mapa.idInicial ?? 0)) {
    idsVisitadas.add(mapa.idInicial ?? 0);
  }
  reiniciarRelogioNevoa();

  const geometriaBase = new THREE.BoxGeometry(1, P.alturaPeca, 1);
  const geometrias = {
    base: geometriaBase,
    topo: new THREE.PlaneGeometry(P.margemImagem, P.margemImagem).rotateX(
      -Math.PI / 2,
    ),
    borda: new THREE.EdgesGeometry(geometriaBase, 18),
  };
  descartaveis.push(geometrias.base, geometrias.topo, geometrias.borda);

  function texturaDe(area, imagem) {
    const resultado = imagem ? texturas.get(imagem.id) : null;
    if (resultado?.ok) return resultado.textura;
    if (!provisorias.has(area.id)) {
      provisorias.set(area.id, criarTexturaProvisoria(area));
    }
    return provisorias.get(area.id);
  }

  const pecas = new Map();
  /** @type {THREE.Object3D[]} */
  const malhas = [];
  const taxaRevelacao = 1000 / Math.max(1, P.nevoaRevelacaoMs);

  function anexarPeca(casa, imagem, { yLift = 0 } = {}) {
    const area = areaDaCasa(areas, casa);
    const peca = criarPeca(casa, area, texturaDe(area, imagem), geometrias);
    if (casa.plano === "xz" && yLift) peca.pos.y = yLift;
    aplicarExploracaoInicial(peca, idsVisitadas.has(casa.id));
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
      const ehBotao = Boolean(peca.casa.botaoEntrada || peca.casa.chanfro);
      const bloqueada = temDestinos && !destino && !ehBotao;
      if (peca.dinamica.cinza > 0.001) molaBloqueioAtiva = true;

      // Clique/hover/destino: sem deslocar a peça (só brilho/cinza)
      peca.alvo.elevacao = 0;

      if (ehBotao) {
        // Chanfro: botão — nunca vira “casa bloqueada”
        peca.alvo.escurecer = 1;
        peca.alvo.cinza = 0;
        peca.alvo.brilho = destacada ? 1 : 0.45;
        peca.alvo.tomMovimento = destacada ? 0.55 : 0.15;
      } else if (bloqueada) {
        peca.alvo.escurecer = P.escurecerBloqueada;
        peca.alvo.cinza = P.cinzaBloqueada;
        peca.alvo.brilho = 0;
        peca.alvo.tomMovimento = 0;
      } else {
        peca.alvo.escurecer = 1;
        peca.alvo.cinza = 0;
        peca.alvo.brilho = selecionada ? 1 : destino ? 0.45 : destacada ? 0.35 : 0;
        peca.alvo.tomMovimento = destino ? 0.55 : 0;
      }
    }
  }

  function atualizar(dt) {
    avancarRelogioNevoa(dt);
    const rigidez = molaBloqueioAtiva ? P.rigidezMolaBloqueio : P.rigidezMola;
    const fator = 1 - Math.exp(-dt * rigidez);
    let movendo = false;
    let ainda = false;
    let temNevoa = false;
    for (const peca of pecas.values()) {
      for (const chave of CANAIS_MOLA) {
        const d = peca.alvo[chave] - peca.dinamica[chave];
        if (Math.abs(d) > 0.0015) {
          peca.dinamica[chave] += d * fator;
          movendo = true;
        } else {
          peca.dinamica[chave] = peca.alvo[chave];
        }
      }
      if (peca.revelando && peca.usandoNevoa) {
        peca.revelacao = Math.min(1, peca.revelacao + dt * taxaRevelacao);
        movendo = true;
        if (peca.revelacao >= 1) concluirRevelacao(peca);
      }
      if (peca.usandoNevoa) temNevoa = true;
      if (peca.dinamica.cinza > 0.001 || peca.alvo.cinza > 0.001) ainda = true;
      aplicarTransformacao(peca);
    }
    molaBloqueioAtiva = ainda;
    return movendo || temNevoa;
  }

  /**
   * @param {number} id
   */
  function marcarVisitada(id) {
    idsVisitadas.add(id);
    const peca = pecas.get(id);
    if (!peca || !peca.usandoNevoa) return;
    if (!peca.revelando) peca.revelando = true;
  }

  /**
   * @param {Iterable<number>} ids
   */
  function definirVisitadas(ids) {
    idsVisitadas.clear();
    for (const id of ids) idsVisitadas.add(id);
    if (!idsVisitadas.has(mapa.idInicial ?? 0)) {
      idsVisitadas.add(mapa.idInicial ?? 0);
    }
    for (const peca of pecas.values()) {
      const visitada = idsVisitadas.has(peca.id);
      if (visitada && peca.usandoNevoa) {
        peca.revelando = true;
      } else if (!visitada && !peca.usandoNevoa && casaAceitaNevoa(peca.casa)) {
        peca.materialNevoa = criarMaterialNevoaInexplorada(peca.casa, {
          mapaDescoberto: mapaDescobertoDaPeca(peca),
        });
        peca.usandoNevoa = true;
        peca.revelacao = 0;
        peca.revelando = false;
        peca.malhaTopo.material = peca.materialNevoa;
        peca.materialTopo = peca.materialNevoa;
        aplicarTransformacao(peca);
      }
    }
  }

  function aplicarAlvosImediato() {
    for (const peca of pecas.values()) {
      Object.assign(peca.dinamica, peca.alvo);
      aplicarTransformacao(peca);
    }
  }

  function acrescentarPonta(casa, imagem) {
    return anexarPeca(casa, imagem, {
      yLift: casa.plano === "xz" ? P.entradaAlturaInicial : 0,
    });
  }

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
    descartarMateriaisPeca(peca);
    peca.geometriaPropria?.dispose();
    peca.geometriaTopoPropria?.dispose();
  }

  /**
   * Anexos ortogonais só aparecem no dungeon ativo (null = só sobresolo).
   * Chanfro permanece visível (marca a entrada).
   * @param {string|null} dungeonId
   */
  function definirAnexoVisivel(dungeonId) {
    for (const peca of pecas.values()) {
      const casa = peca.casa;
      if (casa.plano === "xz" || casa.plano === "chanfro" || casa.chanfro) {
        peca.grupo.visible = true;
        continue;
      }
      const ativo = dungeonId != null && casa.dungeonId === dungeonId;
      peca.grupo.visible = ativo;
    }
  }

  function sincronizarDungeons(mapaNovo, imagens) {
    const remover = [];
    for (const peca of pecas.values()) {
      if (peca.casa.plano !== "xz") remover.push(peca.id);
    }
    for (const id of remover) {
      const peca = removerPonta(id);
      if (peca) descartarPeca(peca);
    }
    for (const casa of mapaNovo.casas) {
      if (casa.plano === "xz") continue;
      if (pecas.has(casa.id)) continue;
      anexarPeca(casa, imagens[casa.id] ?? null);
    }
    for (const casa of mapaNovo.casas) {
      if (casa.plano !== "xz") continue;
      const peca = pecas.get(casa.id);
      if (!peca) continue;
      peca.casa = casa;
      peca.ehPortal = Boolean(casa.portal);
      const topoVisitado = peca.materialTopoVisitado ?? peca.materialTopo;
      if (peca.usandoNevoa) {
        // Base/borda só; o topo continua na névoa até visitar
        if (peca.ehPortal) {
          peca.materialBase.emissive.copy(COR_PORTAL);
          peca.materialBorda?.color.copy(COR_PORTAL);
        } else {
          peca.materialBase.emissive.copy(COR_CINZA_BASE);
          peca.materialBorda?.color.copy(COR_CINZA_TOPO);
        }
        if (topoVisitado?.emissive) {
          if (peca.ehPortal) topoVisitado.emissive.copy(COR_PORTAL);
          else topoVisitado.emissive.copy(COR_BRANCA);
        }
        continue;
      }
      if (peca.ehPortal) {
        peca.materialBase.emissive.copy(COR_PORTAL);
        peca.materialTopo.emissive.copy(COR_PORTAL);
        peca.materialBorda.color.copy(COR_PORTAL);
      } else {
        peca.materialBase.emissive.copy(COR_DESTAQUE);
        peca.materialTopo.emissive.copy(COR_BRANCA);
        peca.materialBorda.color.set(peca.area.cor);
      }
    }
  }

  function destruir() {
    cena.remove(raiz);
    for (const item of descartaveis) item.dispose();
    for (const peca of pecas.values()) {
      descartarMateriaisPeca(peca);
      peca.geometriaPropria?.dispose();
      peca.geometriaTopoPropria?.dispose();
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
    sincronizarDungeons,
    definirAnexoVisivel,
    marcarVisitada,
    definirVisitadas,
    obterVisitadas: () => new Set(idsVisitadas),
    ajustarPlaca() {},
    destruir,
  };
}
