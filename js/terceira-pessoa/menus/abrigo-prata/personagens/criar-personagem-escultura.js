import * as THREE from "three";
import { geometriaAnelPescoco, geometriaAro, geometriaQuepe } from "./acessorios.js";
import { aplicarPoseEscultura, criarComportamento } from "./animacao/comportamento.js";
import { criarEsqueleto, prender } from "./animacao/esqueleto.js";
import { CENTRO_CABECA, ESCALA_CABECA } from "./escultura/cabeca.js";
import { carregarPersonagem } from "./escultura/carregar.js";
import { VARIANTES } from "./escultura/variantes.js";
import { criarMaterialCabelo, criarMaterialLuva, criarMaterialMetal, criarMaterialPele, criarMaterialTouca, criarMaterialTraje } from "./materiais-personagem.js";
import { PALPEBRA_ABERTA, PALPEBRA_FECHADA, criarGeometriasOlho, criarMaterialOlho, montarOlhos } from "./olhos.js";

export const carregarElencoEscultura = (perfil) => Promise.all(Object.keys(VARIANTES).map((n) => carregarPersonagem(n, perfil)));

function geometria(m) {
  const g = new THREE.BufferGeometry();
  const at = (nome, a, n) => a && g.setAttribute(nome, new THREE.BufferAttribute(a, n));
  at("position", m.posicao, 3);
  at("normal", m.normal, 3);
  at("skinIndex", m.ossos, 4);
  at("skinWeight", m.pesos, 4);
  at("aRegiao", m.regiao, 4);
  at("aExtra", m.extra, 2);
  at("aOclusao", m.oclusao, 1);
  g.setIndex(new THREE.BufferAttribute(m.indice, 1));
  g.computeBoundingSphere();
  return g;
}

const CIMA = new THREE.Vector3(0, 1, 0), BAIXO = new THREE.Vector3(0, -1, 0);

export function criarFabricaPersonagensEscultura({ dados, atmosfera, ruido, sonda }) {
  const descartaveis = [];
  const g = (x) => (descartaveis.push(x), x);
  const rec = { ruido, sonda };
  const matLuva = g(criarMaterialLuva(atmosfera, rec));
  const matMetal = g(criarMaterialMetal(atmosfera, rec));
  const matTouca = g(criarMaterialTouca(atmosfera, rec));
  const matCabelo = g(criarMaterialCabelo(atmosfera, rec));
  const matOlho = g(criarMaterialOlho(atmosfera, rec));
  const geoAnel = g(geometriaAnelPescoco()), geoAro = g(geometriaAro());
  const geosOlho = criarGeometriasOlho();
  Object.values(geosOlho).forEach(g);

  const malha = (geo, mat, nome) => {
    const m = new THREE.Mesh(geo, mat);
    m.name = nome;
    m.castShadow = m.receiveShadow = true;
    return m;
  };
  const aro = (marco, rx, rz, nome) => {
    const m = malha(geoAro, matMetal, nome);
    m.position.set(...marco.centro);
    m.quaternion.setFromUnitVectors(CIMA, new THREE.Vector3(...marco.eixo));
    m.scale.set(rx, rx, rz);
    return m;
  };

  return {
    criar(cfg) {
      const d = dados.find((x) => x.nome === cfg.variante);
      const V = VARIANTES[cfg.variante];
      const nome = (p) => `abrigo-prata:${cfg.id}-${p}`;
      const grupo = new THREE.Group();
      grupo.name = `abrigo-prata:${cfg.id}`;
      const rig = criarEsqueleto(d.juntas);
      g(rig.esqueleto);
      const o = rig.porNome;

      const corpo = new THREE.SkinnedMesh(g(geometria(d.corpo)), g(criarMaterialTraje(atmosfera, d, V, rec)));
      corpo.name = nome("corpo");
      corpo.frustumCulled = false;
      corpo.castShadow = corpo.receiveShadow = true;
      grupo.add(corpo);
      corpo.add(rig.raiz);
      grupo.updateMatrixWorld(true);
      corpo.bind(rig.esqueleto);

      const anel = malha(geoAnel, matMetal, nome("anel"));
      anel.position.copy(o.pescoco.userData.repouso).add(new THREE.Vector3(0, 0.012, 0.0));
      anel.rotation.x = 0.12;
      anel.scale.set(0.95, 0.9, 0.95);
      prender(o.peito, anel);

      for (const S of ["E", "D"]) {
        prender(o[`antebraco${S}`], aro(d.marcos.punhos[S], 0.046, 0.049, nome(`punho${S}`)));
        prender(o[`canela${S}`], aro(d.marcos.botas[S], 0.052, 0.054, nome(`bota${S}`)));
        const mao = malha(g(geometria(d[`mao${S}`])), matLuva, nome(`mao${S}`));
        mao.position.set(...d.punhos[S]);
        const dir = mao.position.clone().sub(o[`antebraco${S}`].userData.repouso).normalize();
        mao.quaternion.setFromUnitVectors(BAIXO, dir.lerp(BAIXO, 0.4).normalize());
        prender(o[`antebraco${S}`], mao);
      }

      const cabeca = new THREE.Group();
      cabeca.position.set(...CENTRO_CABECA);
      cabeca.scale.setScalar(ESCALA_CABECA);
      cabeca.rotation.set(V.cabeca.arfagem, V.cabeca.giro, 0, "YXZ");
      o.cabeca.add(cabeca);
      cabeca.add(
        malha(g(geometria(d.cabeca)), g(criarMaterialPele(atmosfera, V, rec)), nome("cabeca")),
        malha(g(geometria(d.cabelo)), matCabelo, nome("cabelo")),
        malha(g(geometriaQuepe(V.rosto.largura)), matTouca, nome("quepe")),
      );
      const matPalpebra = g(new THREE.MeshStandardMaterial({ color: new THREE.Color(V.pele).multiplyScalar(0.8), roughness: 0.6, envMap: sonda }));
      const olhos = montarOlhos({ cabeca, geos: geosOlho, matOlho, matPalpebra });

      grupo.position.set(cfg.x, 0, cfg.z);
      grupo.rotation.y = cfg.rumo;
      grupo.scale.setScalar(cfg.escala);

      const comportamento = criarComportamento({ semente: cfg.semente });
      const atualizar = (dt, alvo, intensidade) => {
        const p = comportamento.atualizar(dt, alvo, intensidade);
        aplicarPoseEscultura(p, o);
        for (const { globo, palpebra } of olhos) {
          globo.rotation.set(p.olhoY, p.olhoX, 0, "YXZ");
          palpebra.rotation.x = PALPEBRA_ABERTA + (PALPEBRA_FECHADA - PALPEBRA_ABERTA) * p.piscar;
        }
      };
      atualizar(0, { x: 0, y: 0 }, 1);
      return { cfg, grupo, comportamento, atualizar };
    },
    liberar() {
      for (const x of descartaveis) x.dispose();
    },
  };
}
