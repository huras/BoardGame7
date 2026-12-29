import * as THREE from "three";
import { ALTURA_NIVEL, BAIAS_MAX, raioNivel, corParedeNivel, rotacaoTexturaNivel } from "../geometria-babel.js";
import { layoutInterior, LUZ } from "./layout-interior.js";
import { percorrerModulos } from "./percorrer-lod0.js";
import { posicionarNaCurva } from "./curvatura.js";
import { criarModulos, criarModuloChegada } from "./modulos.js";
import {
  criarMaterialCurvo,
  criarMaterialSombraCurvo,
  criarMaterialAderecos,
  criarBufferLampadas,
  CAPACIDADE_LAMPADAS,
} from "./material-curvo.js";
import { criarGeometriasAderecos, criarMaterialChama, criarMaterialHalo } from "./aderecos.js";
import { ALTURA_PAREDE, FIM_GALERIA, PISO_SUPERIOR, FUNDO_VIGAS, FUNDO_TETO } from "./medidas.js";

export const NIVEIS_LOD0_MAX = 6;
const NIVEIS_JANELA = NIVEIS_LOD0_MAX;
const DISTANCIA_ENTRADA_LOD0 = 140;
const DISTANCIA_SAIDA_LOD0 = 165;
const CAPACIDADE_BAIAS = NIVEIS_JANELA * BAIAS_MAX;
const CAPACIDADE_ESCADAS = NIVEIS_JANELA * 16;
const CAPACIDADE_ADERECOS = NIVEIS_JANELA * 480;

const AMBIENTE_GALERIA = [0.5, 1.0];
const AMBIENTE_SALA = [0.15, 0.0];
const SEM_LUZ = -1;

export const JANELA_LOD0_VAZIA = Object.freeze({ inicio: 0, fim: -1 });

/** Distância de um ponto à faixa de fachada do nível (cilindro de raio r entre y0 e y0 + 16). */
function distanciaAoNivel(idx, x, y, z) {
  const radial = Math.abs(Math.hypot(x, z) - raioNivel(idx));
  const y0 = idx * ALTURA_NIVEL;
  const vertical = Math.max(0, y0 - y, y - (y0 + ALTURA_NIVEL));
  return Math.hypot(radial, vertical);
}

/**
 * Faixa contígua de níveis perto o bastante da câmera para o LOD0. Quem já
 * está detalhado só sai numa distância maior (histerese), e a faixa é
 * aparada pela ponta mais distante até caber na capacidade.
 */
export function janelaLod0(posicaoCamera, anterior = JANELA_LOD0_VAZIA) {
  const { x, y, z } = posicaoCamera;
  const nivelCamera = Math.max(0, Math.floor(y / ALTURA_NIVEL));
  let inicio = Infinity;
  let fim = -1;
  for (let idx = Math.max(0, nivelCamera - NIVEIS_JANELA); idx <= nivelCamera + NIVEIS_JANELA; idx++) {
    const limite = idx >= anterior.inicio && idx <= anterior.fim ? DISTANCIA_SAIDA_LOD0 : DISTANCIA_ENTRADA_LOD0;
    if (distanciaAoNivel(idx, x, y, z) < limite) {
      inicio = Math.min(inicio, idx);
      fim = idx;
    }
  }
  if (fim < 0) return JANELA_LOD0_VAZIA;
  while (fim - inicio + 1 > NIVEIS_JANELA) {
    if (distanciaAoNivel(inicio, x, y, z) > distanciaAoNivel(fim, x, y, z)) inicio++;
    else fim--;
  }
  if (inicio === anterior.inicio && fim === anterior.fim) return anterior;
  return { inicio, fim };
}

const MODULOS_COM_SOMBRA = new Set([
  "fachadaArcada",
  "fachadaCega",
  "fachadaSuperior",
  "galeria",
  "internaInferiorPorta",
  "internaInferiorLisa",
  "internaSuperiorPorta",
  "internaSuperiorLisa",
]);

const CAPACIDADE_MODULO = {
  escada: CAPACIDADE_ESCADAS,
  escadaSuperiorA: CAPACIDADE_ESCADAS,
  escadaSuperiorB: CAPACIDADE_ESCADAS,
  escadaSuperiorG: CAPACIDADE_ESCADAS,
};

/**
 * LOD0 da torre: níveis próximos do foco ganham fachada vazada, galerias
 * abobadadas, salas, escadas, móveis e luminárias, gerados pelo layout
 * procedural de cada nível. Tudo instanciado: um draw por tipo de módulo.
 */
export function criarLod0({ grupo, texParede, disposaveis }) {
  const raiz = new THREE.Group();
  raiz.name = "babel-lod0";
  grupo.add(raiz);

  const lampadas = criarBufferLampadas();
  const uniformes = {
    uLampadas: { value: lampadas.textura },
    uTempo: { value: 0 },
  };
  const material = criarMaterialCurvo(texParede, uniformes, ALTURA_PAREDE);
  const materialSombra = criarMaterialSombraCurvo();
  const materialAderecos = criarMaterialAderecos(uniformes);
  const materialChama = criarMaterialChama(uniformes.uTempo);
  const materialHalo = criarMaterialHalo(uniformes.uTempo);
  disposaveis.push(lampadas.textura, material, materialSombra, materialAderecos, materialChama, materialHalo);

  const modulos = criarModulos();
  const conjuntos = {};
  for (const [nome, geoBase] of Object.entries(modulos)) {
    conjuntos[nome] = criarConjuntoModulo(nome, geoBase, CAPACIDADE_MODULO[nome] ?? CAPACIDADE_BAIAS);
    disposaveis.push(geoBase);
  }

  /** Módulos montados para um nível só (chegadas de lance), criados e descartados com a janela. */
  const unicos = new Map();

  function conjuntoUnico(nome, unico) {
    let conj = unicos.get(nome);
    if (!conj) {
      const geoBase = criarModuloChegada(unico);
      conj = criarConjuntoModulo(nome, geoBase, 1);
      conj.geoBase = geoBase;
      unicos.set(nome, conj);
    }
    conj.usado = true;
    return conj;
  }

  function descartarUnicosSemUso() {
    for (const [nome, conj] of unicos) {
      if (conj.usado) continue;
      raiz.remove(conj.mesh);
      conj.geo.dispose();
      conj.geoBase.dispose();
      const i = disposaveis.indexOf(conj.geo);
      if (i >= 0) disposaveis.splice(i, 1);
      unicos.delete(nome);
    }
  }

  function criarConjuntoModulo(nome, geoBase, capacidade) {
    const geo = new THREE.InstancedBufferGeometry();
    for (const atributo of ["position", "normal", "uv", "aMaterial", "aZona"]) {
      geo.setAttribute(atributo, geoBase.attributes[atributo]);
    }
    const atributos = {
      aBaia: new THREE.InstancedBufferAttribute(new Float32Array(capacidade * 4), 4),
      aNivel: new THREE.InstancedBufferAttribute(new Float32Array(capacidade * 4), 4),
      aLuzesA: new THREE.InstancedBufferAttribute(new Float32Array(capacidade * 4), 4),
      aLuzesB: new THREE.InstancedBufferAttribute(new Float32Array(capacidade * 4), 4),
      aLuzesC: new THREE.InstancedBufferAttribute(new Float32Array(capacidade * 2), 2),
    };
    for (const [chave, atributo] of Object.entries(atributos)) {
      atributo.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute(chave, atributo);
    }
    geo.instanceCount = 0;
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    const mesh = new THREE.Mesh(geo, material);
    mesh.name = `lod0-${nome}`;
    mesh.frustumCulled = false;
    mesh.castShadow = MODULOS_COM_SOMBRA.has(nome);
    mesh.receiveShadow = true;
    mesh.customDepthMaterial = materialSombra;
    raiz.add(mesh);
    disposaveis.push(geo);
    return { geo, mesh, atributos, capacidade, total: 0 };
  }

  function adicionarModulo(conj, theta, layout, nivel, luzesA, luzesB, luzesC) {
    if (conj.total >= conj.capacidade) return;
    const i = conj.total++;
    const { aBaia, aNivel, aLuzesA, aLuzesB, aLuzesC } = conj.atributos;
    aBaia.setXYZW(i, theta, layout.radPorMetro, layout.r, layout.y0);
    aNivel.setXYZW(i, nivel[0], nivel[1], nivel[2], nivel[3]);
    aLuzesA.setXYZW(i, luzesA[0], luzesA[1], luzesA[2], luzesA[3]);
    aLuzesB.setXYZW(i, luzesB[0], luzesB[1], luzesB[2], luzesB[3]);
    aLuzesC.setXY(i, luzesC[0], luzesC[1]);
  }

  const geometrias = criarGeometriasAderecos();
  const pecas = geometrias.porTipo.map((geo, tipo) => criarConjuntoAdereco(`adereco-${tipo}`, geo, CAPACIDADE_ADERECOS));
  const arandelas = criarConjuntoAdereco("arandelas", geometrias.arandela, CAPACIDADE_LAMPADAS);
  const lamparinas = criarConjuntoAdereco("lamparinas", geometrias.lamparina, CAPACIDADE_LAMPADAS);
  const correntes = criarConjuntoAdereco("correntes", geometrias.corrente, CAPACIDADE_LAMPADAS);
  const braseiros = criarConjuntoAdereco("braseiros", geometrias.braseiro, CAPACIDADE_LAMPADAS);
  const todosAderecos = [...pecas, arandelas, lamparinas, correntes, braseiros];

  function criarConjuntoAdereco(nome, geo, capacidade) {
    const luzes = new THREE.InstancedBufferAttribute(new Float32Array(capacidade * 3), 3);
    const ambiente = new THREE.InstancedBufferAttribute(new Float32Array(capacidade * 2), 2);
    luzes.setUsage(THREE.DynamicDrawUsage);
    ambiente.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute("aLuzes", luzes);
    geo.setAttribute("aAmbiente", ambiente);
    const mesh = new THREE.InstancedMesh(geo, materialAderecos, capacidade);
    mesh.name = `lod0-${nome}`;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    raiz.add(mesh);
    disposaveis.push(geo);
    return { mesh, luzes, ambiente, capacidade, total: 0 };
  }

  const geoChama = new THREE.ConeGeometry(0.085, 0.42, 7, 3);
  geoChama.translate(0, 0.2, 0);
  const geoHalo = new THREE.PlaneGeometry(2, 2);
  disposaveis.push(geoChama, geoHalo);
  const chamas = criarConjuntoBrilho(geoChama, materialChama, 20);
  const halos = criarConjuntoBrilho(geoHalo, materialHalo, 21);

  function criarConjuntoBrilho(geo, mat, ordem) {
    const sementes = new THREE.InstancedBufferAttribute(new Float32Array(CAPACIDADE_LAMPADAS), 1);
    sementes.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute("aSemente", sementes);
    const mesh = new THREE.InstancedMesh(geo, mat, CAPACIDADE_LAMPADAS);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.renderOrder = ordem;
    raiz.add(mesh);
    return { mesh, sementes, total: 0 };
  }

  const aux = new THREE.Object3D();
  const corInstancia = new THREE.Color();

  function posicionar(theta, raio, y, giro, sx, sy, sz) {
    return posicionarNaCurva(aux, theta, raio, y, giro, sx, sy, sz);
  }

  function adicionarAdereco(conj, matriz, luz0, luz1, luz2, ambiente, variacao) {
    if (conj.total >= conj.capacidade) return;
    const i = conj.total++;
    conj.mesh.setMatrixAt(i, matriz);
    conj.luzes.setXYZ(i, luz0, luz1, luz2);
    conj.ambiente.setXY(i, ambiente[0], ambiente[1]);
    conj.mesh.setColorAt(i, corInstancia.setScalar(0.86 + variacao * 0.28));
  }

  function adicionarBrilho(conj, matriz, semente) {
    if (conj.total >= CAPACIDADE_LAMPADAS) return;
    const i = conj.total++;
    conj.mesh.setMatrixAt(i, matriz);
    conj.sementes.setX(i, semente);
  }

  let chaveJanela = "";

  function reconstruir(inicio, fim) {
    for (const conj of Object.values(conjuntos)) conj.total = 0;
    for (const conj of unicos.values()) {
      conj.total = 0;
      conj.usado = false;
    }
    for (const conj of todosAderecos) conj.total = 0;
    chamas.total = 0;
    halos.total = 0;
    let totalLampadas = 0;

    for (let idx = inicio; idx <= fim; idx++) {
      const layout = layoutInterior(idx);
      const base = totalLampadas;
      const global = (i) => (i < 0 || base + i >= CAPACIDADE_LAMPADAS ? SEM_LUZ : base + i);
      const nivel = [...corParedeNivel(idx), rotacaoTexturaNivel(idx)];

      for (let i = 0; i < layout.lampadas.length; i++) {
        const lampada = layout.lampadas[i];
        if (base + i >= CAPACIDADE_LAMPADAS) break;
        const raio = layout.r - lampada.o;
        const y = layout.y0 + lampada.y;
        lampadas.gravar(base + i, raio * Math.sin(lampada.theta), y, raio * Math.cos(lampada.theta), lampada.intensidade, lampada.cor, lampada.semente);
        totalLampadas = base + i + 1;
        const ambiente = lampada.o < FIM_GALERIA ? AMBIENTE_GALERIA : AMBIENTE_SALA;
        if (lampada.tipo === LUZ.ARANDELA) {
          adicionarAdereco(arandelas, posicionar(lampada.theta, raio, y, 0, 1, 1, 1), base + i, SEM_LUZ, SEM_LUZ, ambiente, 0.5);
        } else if (lampada.tipo === LUZ.SUSPENSA) {
          adicionarAdereco(lamparinas, posicionar(lampada.theta, raio, y, 0, 1, 1, 1), base + i, SEM_LUZ, SEM_LUZ, ambiente, 0.5);
          const teto = lampada.y < PISO_SUPERIOR ? FUNDO_VIGAS : FUNDO_TETO;
          adicionarAdereco(correntes, posicionar(lampada.theta, raio, y + 0.4, 0, 1, teto - lampada.y - 0.4, 1), base + i, SEM_LUZ, SEM_LUZ, ambiente, 0.5);
        } else {
          adicionarAdereco(braseiros, posicionar(lampada.theta, raio, y, 0, 1, 1, 1), base + i, SEM_LUZ, SEM_LUZ, ambiente, 0.5);
        }
        const grande = lampada.tipo === LUZ.BRASEIRO;
        adicionarBrilho(chamas, posicionar(lampada.theta, raio, y - 0.02, 0, grande ? 2.6 : 1, grande ? 1.8 : 1, grande ? 2.6 : 1), lampada.semente);
        adicionarBrilho(halos, posicionar(lampada.theta, raio, y + 0.18, 0, grande ? 1.6 : 0.95, grande ? 1.6 : 0.95, 1), lampada.semente);
      }

      const { baias, salasInf, salasSup, n } = layout;
      percorrerModulos(layout, global, (nome, theta, luzesA, luzesB, luzesC, unico) => {
        const conj = unico ? conjuntoUnico(nome, unico) : conjuntos[nome];
        adicionarModulo(conj, theta, layout, nivel, luzesA, luzesB, luzesC);
      });

      for (const adereco of layout.aderecos) {
        const baia = baias[adereco.k];
        const naGaleria = adereco.o < FIM_GALERIA;
        const superior = adereco.y >= PISO_SUPERIOR - 0.01;
        let luz0;
        let luz1;
        let luz2;
        if (naGaleria) {
          const anterior = baias[(adereco.k - 1 + n) % n];
          const proxima = baias[(adereco.k + 1) % n];
          const campo = superior ? "luzGalSup" : "luzGalInf";
          luz0 = global(anterior[campo]);
          luz1 = global(baia[campo]);
          luz2 = global(proxima[campo]);
        } else {
          const sala = superior ? salasSup[baia.salaSup] : salasInf[baia.salaInf];
          luz0 = global(sala.luzes[0] ?? -1);
          luz1 = global(sala.luzes[1] ?? -1);
          luz2 = SEM_LUZ;
        }
        const raio = layout.r - adereco.o;
        const e = adereco.escala;
        adicionarAdereco(
          pecas[adereco.tipo],
          posicionar(adereco.theta, raio, layout.y0 + adereco.y, adereco.giro, e, e, e),
          luz0,
          luz1,
          luz2,
          naGaleria ? AMBIENTE_GALERIA : AMBIENTE_SALA,
          (adereco.theta * 97.13) % 1,
        );
      }
    }

    descartarUnicosSemUso();
    for (const conj of [...Object.values(conjuntos), ...unicos.values()]) {
      conj.geo.instanceCount = conj.total;
      for (const atributo of Object.values(conj.atributos)) {
        atributo.clearUpdateRanges();
        atributo.addUpdateRange(0, conj.total * atributo.itemSize);
        atributo.needsUpdate = true;
      }
    }
    for (const conj of todosAderecos) {
      conj.mesh.count = conj.total;
      conj.mesh.instanceMatrix.needsUpdate = true;
      if (conj.mesh.instanceColor) conj.mesh.instanceColor.needsUpdate = true;
      conj.luzes.needsUpdate = true;
      conj.ambiente.needsUpdate = true;
    }
    for (const conj of [chamas, halos]) {
      conj.mesh.count = conj.total;
      conj.mesh.instanceMatrix.needsUpdate = true;
      conj.sementes.needsUpdate = true;
    }
    lampadas.publicar();
  }

  return {
    /** Recria as instâncias quando a janela de níveis detalhados muda. */
    atualizar({ inicio, fim }) {
      const chave = `${inicio}:${fim}`;
      if (chave === chaveJanela) return false;
      chaveJanela = chave;
      reconstruir(inicio, fim);
      raiz.visible = fim >= inicio;
      return true;
    },
    animar(t) {
      uniformes.uTempo.value = t;
    },
  };
}