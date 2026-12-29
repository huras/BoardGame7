import * as THREE from "three";
import { aplicarPose, criarComportamento } from "./animacao/comportamento.js";
import { criarEsqueleto } from "./animacao/esqueleto.js";
import { criarGeometriasRosto, criarMaterialDetalhe, montarRosto } from "./boca.js";
import { VARIANTES } from "./escultura/anatomia.js";
import { carregarLeao } from "./escultura/carregar-leoes.js";
import { criarGeometriasOlho, criarMaterialOlho, criarMaterialPalpebra, montarOlhos } from "./olhos.js";
import { criarMaterialJuba } from "./pelagem/material-juba.js";
import { criarMaterialBase, criarMaterialCascas, uniformesPelagem } from "./pelagem/pelo-curto.js";
import { criarAtlasMechas, criarTexturaFios } from "./pelagem/texturas-pelo.js";

function geometria(m, mapa, instanciada = 0) {
  const g = instanciada ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(m.posicao, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(m.normal, 3));
  g.setAttribute("skinIndex", new THREE.BufferAttribute(m.ossos, 4));
  g.setAttribute("skinWeight", new THREE.BufferAttribute(m.pesos, 4));
  for (const [nome, [chave, n]] of Object.entries(mapa)) g.setAttribute(nome, new THREE.BufferAttribute(m[chave], n));
  g.setIndex(new THREE.BufferAttribute(m.indice, 1));
  if (instanciada) g.instanceCount = instanciada;
  g.computeBoundingSphere();
  return g;
}

/** As cascas só existem no lado voltado para a câmera, que quase não se move. */
function cascaVisivel(m, camadas, rumo) {
  const vx = -Math.sin(rumo), vz = Math.cos(rumo);
  const idx = [];
  for (let i = 0; i < m.indice.length; i += 3) {
    let d = -1;
    for (let k = 0; k < 3; k += 1) {
      const j = m.indice[i + k] * 3;
      d = Math.max(d, m.normal[j] * vx + m.normal[j + 2] * vz);
    }
    // Folga para a cabeça girar e para a silhueta.
    if (d > (m.pelo[m.indice[i] * 4 + 2] > 0.2 ? -0.85 : -0.45)) idx.push(m.indice[i], m.indice[i + 1], m.indice[i + 2]);
  }
  return geometria({ ...m, indice: Uint32Array.from(idx) }, MAPA_PELO, camadas);
}

const MAPA_PELO = { aPelo: ["pelo", 4], aFluxo: ["fluxo", 3], aZona: ["zona", 2] };
const MAPA_JUBA = { uv: ["uv", 2], aTangente: ["tangente", 3], aCor: ["cor", 3], aMecha: ["mecha", 3] };

export function carregarVariantes(perfil) {
  const opcoes = { fino: perfil.fino, grosso: perfil.grosso, mechas: perfil.mechas, cascas: perfil.camadas > 0 };
  return Promise.all(["macho", "femea"].map((n) => carregarLeao(n, opcoes)));
}

/** Recursos compartilhados pelo bando e fábrica de indivíduos. */
export function criarFabricaLeoes({ dados, atmosfera, perfil, ruido, luz }) {
  const descartaveis = [];
  const guardar = (x) => (descartaveis.push(x), x);
  const recursos = { luz, ruido, fios: guardar(criarTexturaFios()), mechas: guardar(criarAtlasMechas()) };
  const matOlho = guardar(criarMaterialOlho(atmosfera, luz));
  const matPalpebra = guardar(criarMaterialPalpebra(atmosfera, luz));
  const matDetalhe = guardar(criarMaterialDetalhe(atmosfera, luz));
  const juba = criarMaterialJuba(atmosfera, recursos, perfil.cobertura);
  guardar(juba.material);
  guardar(juba.profundidade);
  const geosOlho = criarGeometriasOlho();
  [geosOlho.globo, geosOlho.palpebra, ...geosOlho.molduras].forEach(guardar);

  const variantes = {};
  for (const d of dados) {
    const rosto = criarGeometriasRosto(d.nome);
    Object.values(rosto).forEach(guardar);
    variantes[d.nome] = {
      d, rosto,
      corpo: guardar(geometria(d.corpo, MAPA_PELO)),
      penteado: guardar(geometria(d.penteado, MAPA_JUBA)),
    };
  }

  return {
    criar(cfg) {
      const v = variantes[cfg.variante];
      const V = VARIANTES[cfg.variante];
      const grupo = new THREE.Group();
      grupo.name = `bando-leoes:${cfg.id}`;
      const rig = criarEsqueleto(v.d.juntas);
      guardar(rig.esqueleto);
      const u = uniformesPelagem(cfg.variante, cfg, recursos);

      const vestir = (geo, mat, nome) => {
        const malha = new THREE.SkinnedMesh(geo, mat);
        malha.name = `bando-leoes:${cfg.id}-${nome}`;
        malha.frustumCulled = false;
        malha.receiveShadow = true;
        grupo.add(malha);
        return malha;
      };
      const corpo = vestir(v.corpo, guardar(criarMaterialBase(atmosfera, u, !!v.d.casca)), "corpo");
      corpo.castShadow = true;
      corpo.add(rig.raiz);
      grupo.updateMatrixWorld(true);
      corpo.bind(rig.esqueleto);
      const ligar = (malha) => malha.bind(rig.esqueleto, corpo.bindMatrix);
      if (v.d.casca) {
        const cascas = vestir(guardar(cascaVisivel(v.d.casca, perfil.camadas, cfg.rumo)), guardar(criarMaterialCascas(atmosfera, u, perfil.camadas, perfil.cobertura)), "pelo");
        cascas.renderOrder = 1;
        ligar(cascas);
      }
      const mechas = vestir(v.penteado, juba.material, "mechas");
      mechas.castShadow = V.macho;
      mechas.customDepthMaterial = juba.profundidade;
      mechas.renderOrder = 2;
      ligar(mechas);

      montarOlhos({ ossos: rig.porNome, escala: V.escalaCabeca, geos: geosOlho, matOlho, matPalpebra });
      montarRosto({ nome: cfg.variante, ossos: rig.porNome, geos: v.rosto, material: matDetalhe });

      grupo.position.set(cfg.x, cfg.y, cfg.z);
      grupo.rotation.y = cfg.rumo;
      grupo.scale.setScalar(cfg.escala);

      const comportamento = criarComportamento({ semente: cfg.semente, macho: V.macho, olhar: cfg.olhar });
      aplicarPose(comportamento.atualizar(0, { x: 0, y: 0 }), rig.porNome);
      return {
        cfg, grupo, comportamento, ossos: rig.porNome,
        atualizar(dt, alvo, intensidade) {
          aplicarPose(comportamento.atualizar(dt, alvo, intensidade), rig.porNome);
        },
      };
    },
    liberar() {
      for (const d of descartaveis) d.dispose();
    },
  };
}
