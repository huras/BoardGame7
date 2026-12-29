import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  ALTURA_NIVEL,
  VOLTA,
  PECA_SOLIDA,
  PECA_COM_BASE,
  pecasDoNivel,
  raioLajeExterno,
  casasDoNivel,
  guindastesDoTerraco,
  pocosNoTerraco,
} from "../geometria-babel.js";
import { pecasFixasTalha, matrizBaseTalha } from "../talhas.js";
import { layoutInterior, DIMENSOES_ADERECO, ADERECO_SOLIDO } from "../lod0/layout-interior.js";
import { criarModulos, criarModuloChegada } from "../lod0/modulos.js";
import { percorrerModulos } from "../lod0/percorrer-lod0.js";
import { curvarPosicao, posicionarNaCurva } from "../lod0/curvatura.js";
import { plantaCasa } from "../planta-casa.js";
import { construirCasa, NIVEIS_COM_CASAS } from "../casas.js";
import {
  pecasFixasGuindaste,
  matrizBaseGuindaste,
  RODA,
  RAIO_RODA,
  LARGURA_RODA,
} from "../guindastes.js";
import { blocosSoltos, ALTURA_BLOCO, LARGURA_BLOCO } from "../colisao-babel.js";
import { criarCuboide, criarCilindro, criarTrimesh, removerColisor, sincronizarFisica } from "./mundo-fisico.js";
import { criarProvedorTerreno } from "./colisores-terreno.js";
import { layoutCidade, localParaMundoOlaria, HACK } from "../cidade/layout-cidade.js";

/**
 * Fatias angulares de cada nível; cada uma vira um lote de colisores
 * carregado sob demanda (uma fatia do LOD0 custa uns 5 ms para montar).
 */
const SETORES_POR_NIVEL = 48;
const PASSO_SETOR = VOLTA / SETORES_POR_NIVEL;
/** Quanto acima do terraço do nível ainda há peças dele (casas e o pé dos guindastes). */
const ALCANCE_ACIMA = ALTURA_NIVEL + 6;
/** Folga radial além da laje externa (pilhas do guindaste, abaixo da lança). */
const ALCANCE_FORA = 30;
const NIVEIS_EM_CACHE = 6;

/**
 * Em volta de cada corpo (horizontal, vertical): construído no mesmo quadro,
 * carregado aos poucos e mantido; além disso é descarregado.
 */
const SINCRONO = [8, 4];
const AO_ASSUMIR = [14, 6];
const CARREGAR = [40, 18];
const MANTER = [70, 30];
/** Tempo de montagem de lotes por quadro (pelo menos um lote por quadro se houver fila). */
const ORCAMENTO_MS = 3;

/** Móveis mais baixos que isso ganham um volume de bloqueio desta altura (o autostep não sobe neles). */
const ALTURA_BLOQUEIO = 1.0;
const RAIO_MASTRO = 0.42;

const euler = new THREE.Euler(0, 0, 0, "YXZ");
const quat = new THREE.Quaternion();
const centro = new THREE.Vector3();
const deslocamento = new THREE.Vector3();
const escala = new THREE.Vector3();
const aux = new THREE.Object3D();
const mBase = new THREE.Matrix4();
const mMundo = new THREE.Matrix4();
const EIXO_Y = new THREE.Vector3(0, 1, 0);
function setorDe(angulo) {
  const a = ((angulo % VOLTA) + VOLTA) % VOLTA;
  return Math.min(SETORES_POR_NIVEL - 1, Math.floor(a / PASSO_SETOR));
}

function cuboideDeMatriz(m, lista) {
  m.decompose(centro, quat, escala);
  lista.push(criarCuboide(centro.x, centro.y, centro.z, quat, Math.abs(escala.x) / 2, Math.abs(escala.y) / 2, Math.abs(escala.z) / 2));
}

let malhasModulos = null;
const malhasUnicas = new Map();
const UNICOS_EM_CACHE = 24;

function soldar(geo) {
  const so = new THREE.BufferGeometry();
  so.setAttribute("position", geo.attributes.position);
  if (geo.index) so.setIndex(geo.index);
  const soldada = mergeVertices(so, 1e-4);
  const indices = soldada.index
    ? Uint32Array.from(soldada.index.array)
    : Uint32Array.from({ length: soldada.attributes.position.count }, (_, i) => i);
  const malha = { posicoes: Float32Array.from(soldada.attributes.position.array), indices };
  soldada.dispose();
  so.dispose();
  geo.dispose();
  return malha;
}

/**
 * Posições soldadas e índices de cada módulo do LOD0, no espaço reto do módulo.
 * `unico` = módulo montado para um nível só (chegada de lance), guardado à parte.
 */
function malhaDoModulo(nome, unico) {
  if (unico) {
    let malha = malhasUnicas.get(nome);
    if (!malha) {
      malha = soldar(criarModuloChegada(unico));
      malhasUnicas.set(nome, malha);
      if (malhasUnicas.size > UNICOS_EM_CACHE) malhasUnicas.delete(malhasUnicas.keys().next().value);
    }
    return malha;
  }
  if (!malhasModulos) {
    malhasModulos = {};
    for (const [chave, geo] of Object.entries(criarModulos())) malhasModulos[chave] = soldar(geo);
  }
  return malhasModulos[nome];
}

const semLuz = () => -1;
const cacheNiveis = new Map();

function porSetor() {
  return Array.from({ length: SETORES_POR_NIVEL }, () => []);
}

/**
 * Peças sólidas, módulos do LOD0, adereços, casas e guindaste de um nível,
 * já separados por setor (percorrer o nível inteiro uma vez só).
 */
function dadosDoNivel(j) {
  let dados = cacheNiveis.get(j);
  if (dados) {
    cacheNiveis.delete(j);
    cacheNiveis.set(j, dados);
    return dados;
  }
  const layout = layoutInterior(j);
  dados = { layout, pecas: porSetor(), modulos: porSetor(), aderecos: porSetor(), casas: porSetor(), guindastes: [] };
  pecasDoNivel(j, true, (tipo, _n, angulo, raio, y, sx, sy, sz, rotX) => {
    if (PECA_SOLIDA[tipo]) dados.pecas[setorDe(angulo)].push({ tipo, angulo, raio, y, sx, sy, sz, rotX });
  });
  percorrerModulos(layout, semLuz, (nome, theta, _a, _b, _c, unico) => {
    dados.modulos[setorDe(theta)].push({ nome, theta, unico });
  });
  for (const a of layout.aderecos) {
    if (ADERECO_SOLIDO[a.tipo]) dados.aderecos[setorDe(a.theta)].push(a);
  }
  if (j < NIVEIS_COM_CASAS) {
    for (const casa of casasDoNivel(j)) dados.casas[setorDe(casa.angulo)].push(casa);
  }
  dados.guindastes = guindastesDoTerraco(j);
  dados.talhas = [];
  for (const p of pocosNoTerraco(j, true)) {
    if (p.T === j) dados.talhas.push({ info: p, fundo: false });
    else if (p.T - p.k === j) dados.talhas.push({ info: p, fundo: true });
  }
  cacheNiveis.set(j, dados);
  if (cacheNiveis.size > NIVEIS_EM_CACHE) cacheNiveis.delete(cacheNiveis.keys().next().value);
  return dados;
}

/**
 * Colisão da torre por (nível, setor): lajes, parapeitos, guarda-corpos dos
 * poços, guaritas e andaimes (das mesmas peças do LOD1), fachada, galerias,
 * salas e escadas (os módulos do LOD0 curvados como no shader), móveis,
 * casas, guindastes e talhas.
 */
function criarProvedorTorre() {
  function chavesPerto(x, y, z, raio, raioVertical, saida) {
    const raioCorpo = Math.hypot(x, z);
    const meiaAbertura = raioCorpo > raio ? Math.asin(raio / raioCorpo) : Math.PI;
    const theta = Math.atan2(x, z);
    const j0 = Math.max(0, Math.ceil((y - raioVertical - ALCANCE_ACIMA) / ALTURA_NIVEL));
    const j1 = Math.max(0, Math.floor((y + raioVertical) / ALTURA_NIVEL));
    for (let j = j0; j <= j1; j++) {
      if (raioCorpo - raio > raioLajeExterno(j) + ALCANCE_FORA) continue;
      if (meiaAbertura >= Math.PI) {
        for (let s = 0; s < SETORES_POR_NIVEL; s++) saida.add(1 + j * SETORES_POR_NIVEL + s);
        continue;
      }
      const s0 = Math.floor((theta - meiaAbertura) / PASSO_SETOR);
      const s1 = Math.floor((theta + meiaAbertura) / PASSO_SETOR);
      for (let s = s0; s <= s1; s++) {
        saida.add(1 + j * SETORES_POR_NIVEL + (((s % SETORES_POR_NIVEL) + SETORES_POR_NIVEL) % SETORES_POR_NIVEL));
      }
    }
  }

  function construir(chave) {
    const j = Math.floor((chave - 1) / SETORES_POR_NIVEL);
    const s = (chave - 1) % SETORES_POR_NIVEL;
    const dados = dadosDoNivel(j);
    const lista = [];
    pecasNoSetor(dados.pecas[s], lista);
    modulosNoSetor(dados.layout, dados.modulos[s], lista);
    aderecosNoSetor(dados.layout, dados.aderecos[s], lista);
    casasNoSetor(j, dados.casas[s], lista);
    for (const g of dados.guindastes) {
      if (setorDe(g.angulo) === s) guindaste(g, lista);
    }
    for (const { info, fundo } of dados.talhas) {
      if (setorDe(info.angulo) === s) talha(info, fundo, lista);
    }
    return lista;
  }

  return { chavesPerto, construir };
}

function pecasNoSetor(pecas, lista) {
  for (const { tipo, angulo, raio, y, sx, sy, sz, rotX } of pecas) {
    euler.set(rotX, angulo, 0);
    quat.setFromEuler(euler);
    centro.set(raio * Math.sin(angulo), y, raio * Math.cos(angulo));
    if (PECA_COM_BASE[tipo]) centro.add(deslocamento.set(0, sy / 2, 0).applyQuaternion(quat));
    lista.push(criarCuboide(centro.x, centro.y, centro.z, quat, sx / 2, sy / 2, sz / 2));
  }
}

function modulosNoSetor(layout, modulos, lista) {
  if (modulos.length === 0) return;
  let totalVertices = 0;
  let totalIndices = 0;
  for (const { nome, unico } of modulos) {
    const malha = malhaDoModulo(nome, unico);
    totalVertices += malha.posicoes.length;
    totalIndices += malha.indices.length;
  }
  const posicoes = new Float32Array(totalVertices);
  const triangulos = new Uint32Array(totalIndices);
  let v = 0;
  let t = 0;
  for (const { nome, theta, unico } of modulos) {
    const malha = malhaDoModulo(nome, unico);
    const base = v / 3;
    const p = malha.posicoes;
    for (let i = 0; i < p.length; i += 3) {
      curvarPosicao(theta, layout.radPorMetro, layout.r, layout.y0, p[i], p[i + 1], p[i + 2], posicoes, v);
      v += 3;
    }
    for (const indice of malha.indices) triangulos[t++] = base + indice;
  }
  lista.push(criarTrimesh(posicoes, triangulos));
}

function aderecosNoSetor(layout, aderecos, lista) {
  for (const a of aderecos) {
    const [largura, profundidade, altura] = DIMENSOES_ADERECO[a.tipo];
    const e = a.escala;
    const alto = Math.max(altura * e, ALTURA_BLOQUEIO);
    posicionarNaCurva(aux, a.theta, layout.r - a.o, layout.y0 + a.y, a.giro, 1, 1, 1);
    centro.copy(aux.position).add(deslocamento.set(0, alto / 2, 0));
    lista.push(criarCuboide(centro.x, centro.y, centro.z, aux.quaternion, (largura * e) / 2, alto / 2, (profundidade * e) / 2));
  }
}

const caixaGeometria = new THREE.Box3();
const caixasDeGeometria = new WeakMap();

/** Recebe as caixas da casa (`construirCasa`) e cria cuboides no mundo. */
function criarAcumuladorColisao(lista) {
  let c = 1;
  let sn = 0;
  let cx = 0;
  let cz = 0;
  let yPiso = 0;
  let angulo = 0;

  function caixaLocal(x0, x1, y0, y1, z0, z1) {
    const lx = (x0 + x1) / 2;
    const lz = (z0 + z1) / 2;
    quat.setFromAxisAngle(EIXO_Y, angulo);
    lista.push(criarCuboide(
      cx + lx * c + lz * sn, yPiso + (y0 + y1) / 2, cz - lx * sn + lz * c,
      quat, Math.abs(x1 - x0) / 2, Math.abs(y1 - y0) / 2, Math.abs(z1 - z0) / 2,
    ));
  }

  return {
    comecar(casa, y) {
      angulo = casa.angulo;
      c = Math.cos(angulo);
      sn = Math.sin(angulo);
      cx = casa.raio * sn;
      cz = casa.raio * c;
      yPiso = y;
    },
    caixa: caixaLocal,
    geometria(geo, x, y, z, _parte, fator = 1) {
      let caixa = caixasDeGeometria.get(geo);
      if (!caixa) {
        geo.computeBoundingBox();
        caixa = geo.boundingBox.clone();
        caixasDeGeometria.set(geo, caixa);
      }
      caixaGeometria.copy(caixa);
      caixaLocal(
        x + caixaGeometria.min.x * fator, x + caixaGeometria.max.x * fator,
        y + caixaGeometria.min.y * fator, y + caixaGeometria.max.y * fator,
        z + caixaGeometria.min.z * fator, z + caixaGeometria.max.z * fator,
      );
    },
  };
}

function casasNoSetor(j, casas, lista) {
  if (casas.length === 0) return;
  const yTerraco = (j + 1) * ALTURA_NIVEL;
  const acumulador = criarAcumuladorColisao(lista);
  for (const casa of casas) {
    const planta = plantaCasa(j, casa);
    acumulador.comecar(casa, yTerraco);
    construirCasa(acumulador, planta);
    for (const m of planta.moveis) {
      if (!m.solido || m.y + m.sy >= ALTURA_BLOQUEIO) continue;
      acumulador.caixa(m.x - m.sx / 2, m.x + m.sx / 2, m.y, ALTURA_BLOQUEIO, m.z - m.sz / 2, m.z + m.sz / 2);
    }
  }
}

function guindaste(info, lista) {
  matrizBaseGuindaste(info, mBase);
  pecasFixasGuindaste(info, (_deMadeira, local) => {
    cuboideDeMatriz(mMundo.multiplyMatrices(mBase, local), lista);
  });
  centro.set(0, info.altura / 2, 0).applyMatrix4(mBase);
  lista.push(criarCilindro(centro.x, centro.y, centro.z, info.altura / 2, RAIO_MASTRO));
  const rx = -info.lado * RODA.x;
  const diametro = RAIO_RODA * 2 + 0.2;
  mMundo.compose(
    deslocamento.set(rx, RODA.y, RODA.z),
    quat.identity(),
    escala.set(LARGURA_RODA + 0.3, diametro, diametro),
  );
  cuboideDeMatriz(mMundo.premultiply(mBase), lista);
}

/** Peças fixas da talha: as do terraço do topo ou (`fundo`) as pilhas do piso de carga. */
function talha(info, fundo, lista) {
  matrizBaseTalha(info, mBase);
  pecasFixasTalha(info, (_deMadeira, local) => {
    if (local.elements[13] < -1 !== fundo) return;
    cuboideDeMatriz(mMundo.multiplyMatrices(mBase, local), lista);
  });
}

/** Chaves da cidade começam aqui (uma por olaria), longe das chaves da torre. */
const CHAVE_CIDADE = 2e9;
/** Meia diagonal do terreno de uma olaria (do chão batido até as casas). */
const RAIO_OLARIA_COLISAO = 75;

/**
 * Colisão da cidade, um lote por olaria: fornos, esteios do galpão, borda
 * do barreiro, montes de barro, lenha, hacks, pilhas de queimados e casas.
 */
function criarProvedorCidade() {
  const { olarias } = layoutCidade();

  function chavesPerto(x, y, z, raio, saida) {
    if (y - raio > 40) return;
    for (const o of olarias) {
      if (Math.hypot(x - o.cx, z - o.cz) < raio + RAIO_OLARIA_COLISAO) saida.add(CHAVE_CIDADE + o.indice);
    }
  }

  function construir(chave) {
    const o = olarias[chave - CHAVE_CIDADE];
    const lista = [];
    const a = criarAcumuladorColisao(lista);
    a.comecar(o, 0);
    for (const f of o.fornos) {
      localParaMundoOlaria(o, f.x, f.z, centro);
      lista.push(criarCilindro(centro.x, f.altura / 2, centro.z, f.altura / 2, f.raio * 0.98));
      const zFrente = f.z - f.raio;
      for (const lado of [-1, 1]) a.caixa(f.x + lado * 3.6 - 0.8, f.x + lado * 3.6 + 0.8, 0, 1.3, zFrente - 2.4, zFrente - 0.8);
    }
    for (const l of o.lenha) a.caixa(l.x - 1.2, l.x + 1.2, 0, 0.8, l.z - 0.7, l.z + 0.7);
    const g = o.galpao;
    for (const px of [-g.largura / 2 + 0.3, 0, g.largura / 2 - 0.3]) {
      for (const pz of [-g.profundidade / 2 + 0.3, g.profundidade / 2 - 0.3]) {
        a.caixa(g.x + px - 0.13, g.x + px + 0.13, 0, g.altura, g.z + pz - 0.13, g.z + pz + 0.13);
      }
    }
    a.caixa(g.x - g.largura / 2 - 0.6, g.x + g.largura / 2 + 0.6, g.altura, g.altura + 0.3, g.z - g.profundidade / 2 - 0.6, g.z + g.profundidade / 2 + 0.6);
    const b = o.barreiro;
    const bx = b.largura / 2;
    const bz = b.profundidade / 2;
    a.caixa(b.x - bx, b.x + bx, 0, 0.35, b.z - bz, b.z - bz + 0.6);
    a.caixa(b.x - bx, b.x + bx, 0, 0.35, b.z + bz - 0.6, b.z + bz);
    a.caixa(b.x - bx, b.x - bx + 0.6, 0, 0.35, b.z - bz + 0.6, b.z + bz - 0.6);
    a.caixa(b.x + bx - 0.6, b.x + bx, 0, 0.35, b.z - bz + 0.6, b.z + bz - 0.6);
    for (const m of o.montesBarro) a.caixa(m.x - m.raio * 0.8, m.x + m.raio * 0.8, 0, m.altura * 0.85, m.z - m.raio * 0.8, m.z + m.raio * 0.8);
    for (const h of o.hacks) {
      a.caixa(h.x - HACK.largura / 2, h.x + HACK.largura / 2, 0, HACK.altura + 0.12, h.z - HACK.comprimento / 2, h.z + HACK.comprimento / 2);
    }
    for (const casa of o.casas) {
      const planta = plantaCasa(500 + o.indice, casa);
      a.comecar(casa, 0);
      construirCasa(a, planta);
      for (const m of planta.moveis) {
        if (!m.solido || m.y + m.sy >= ALTURA_BLOQUEIO) continue;
        a.caixa(m.x - m.sx / 2, m.x + m.sx / 2, m.y, ALTURA_BLOQUEIO, m.z - m.sz / 2, m.z + m.sz / 2);
      }
    }
    return lista;
  }

  return { chavesPerto, construir };
}

/**
 * Gerencia os colisores do cenário em volta dos corpos ativos (jogador e
 * quem volta ao lugar): lotes da torre por (nível, setor) e blocos do
 * terreno. O que está colado no corpo é construído no mesmo quadro; o resto
 * entra numa fila com orçamento por quadro; o que fica longe é descarregado.
 */
export function criarColisores({ terreno }) {
  const torre = criarProvedorTorre();
  const cidade = criarProvedorCidade();
  const chao = criarProvedorTerreno(terreno);
  const carregados = new Map();
  const fila = [];
  const naFila = new Set();
  const urgentes = new Set();
  const desejados = new Set();
  const mantidos = new Set();
  const colisoresBlocos = new Map();

  function provedorDa(chave) {
    if (chave >= CHAVE_CIDADE) return cidade;
    return chave > 0 ? torre : chao;
  }

  function chavesEm(corpos, [raio, raioVertical], saida) {
    saida.clear();
    for (const c of corpos) {
      torre.chavesPerto(c.x, c.y, c.z, raio, raioVertical, saida);
      cidade.chavesPerto(c.x, c.y, c.z, raio, saida);
      chao.chavesPerto(c.x, c.y, c.z, raio, saida);
    }
  }

  function carregar(chave) {
    if (carregados.has(chave)) return;
    carregados.set(chave, provedorDa(chave).construir(chave));
  }

  function descarregar(chave) {
    for (const colisor of carregados.get(chave)) removerColisor(colisor);
    carregados.delete(chave);
  }

  function sincronizarBlocos() {
    for (const [bloco, colisor] of colisoresBlocos) {
      if (!blocosSoltos.includes(bloco)) {
        removerColisor(colisor);
        colisoresBlocos.delete(bloco);
      }
    }
    for (const b of blocosSoltos) {
      if (colisoresBlocos.has(b)) continue;
      quat.setFromAxisAngle(EIXO_Y, b.guinada);
      colisoresBlocos.set(b, criarCuboide(b.x, b.y + ALTURA_BLOCO / 2, b.z, quat, LARGURA_BLOCO / 2, ALTURA_BLOCO / 2, LARGURA_BLOCO / 2));
    }
  }

  /** Um quadro de streaming para os corpos `corpos` (objetos com x, y, z). */
  function atualizar(corpos) {
    chavesEm(corpos, SINCRONO, urgentes);
    for (const chave of urgentes) carregar(chave);

    chavesEm(corpos, CARREGAR, desejados);
    for (const chave of desejados) {
      if (!carregados.has(chave) && !naFila.has(chave)) {
        fila.push(chave);
        naFila.add(chave);
      }
    }
    const inicio = performance.now();
    let feitos = 0;
    while (fila.length > 0 && (feitos === 0 || performance.now() - inicio < ORCAMENTO_MS)) {
      const chave = fila.shift();
      naFila.delete(chave);
      if (!desejados.has(chave) || carregados.has(chave)) continue;
      carregar(chave);
      feitos++;
    }

    chavesEm(corpos, MANTER, mantidos);
    for (const chave of carregados.keys()) {
      if (!mantidos.has(chave)) descarregar(chave);
    }
    sincronizarBlocos();
    sincronizarFisica();
  }

  /** Constrói já o que está em volta de (x, y, z): para quem acabou de ser assumido. */
  function garantirArredor(x, y, z) {
    chavesEm([{ x, y, z }], AO_ASSUMIR, urgentes);
    for (const chave of urgentes) carregar(chave);
    sincronizarBlocos();
    sincronizarFisica();
  }

  return {
    atualizar,
    garantirArredor,
    get lotes() {
      return carregados.size;
    },
  };
}
