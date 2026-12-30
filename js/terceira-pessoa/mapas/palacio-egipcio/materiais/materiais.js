import * as THREE from "three";
import { criarTexturaRuido } from "../../../menus/comum/texturas.js";

import * as T from "./texturas.js";

const RECEITAS = {
  adobe: { criar: T.criarTexturaAdobe, metros: 2.6, normal: 0.42, variacao: 0.12 },
  arenito: { criar: T.criarTexturaArenito, metros: 3.4, normal: 0.65, variacao: 0.12 },
  reboco: { criar: T.criarTexturaReboco, metros: 2.6, normal: 0.45, variacao: 0.1 },
  calcario: { criar: T.criarTexturaCalcario, metros: 2.8, normal: 0.35, variacao: 0.08 },
  madeira: { criar: T.criarTexturaMadeira, metros: 1.8, normal: 0.55, variacao: 0.12 },
  linho: { criar: T.criarTexturaLinho, metros: 1.2, normal: 0.5, variacao: 0.08 },
  ouro: { criar: T.criarTexturaOuro, metros: 1, normal: 0.25, variacao: 0.04, metal: 0.85 },
  bronze: { criar: T.criarTexturaBronze, metros: 1, normal: 0.3, variacao: 0.05, metal: 0.7 },
};

export function criarRecursosPalacio({ qualidade = 1 } = {}) {
  const conjuntos = new Map();
  let ruido = null;
  return {
    conjunto(nome) {
      let c = conjuntos.get(nome);
      if (!c) {
        const r = RECEITAS[nome];
        c = qualidade < 1 ? r.criar(128) : r.criar();
        conjuntos.set(nome, c);
      }
      return c;
    },
    get ruido() {
      return (ruido ??= criarTexturaRuido(qualidade < 1 ? 64 : 256));
    },
    liberar() {
      for (const c of conjuntos.values()) for (const t of Object.values(c)) t.dispose();
      conjuntos.clear();
      ruido?.dispose();
      ruido = null;
    },
  };
}

function criarMaterialPbr(recursos, nome) {
  const r = RECEITAS[nome];
  const c = recursos.conjunto(nome);
  const m = new THREE.MeshStandardMaterial({
    map: c.cor,
    normalMap: c.normal,
    normalScale: new THREE.Vector2(r.normal, r.normal),
    roughnessMap: c.dados,
    aoMap: c.dados,
    roughness: 1,
    metalness: r.metal ?? 0,
    vertexColors: true,
  });
  m.name = nome;
  m.userData.metrosUv = r.metros;
  m.userData.variacao = r.variacao;
  return m;
}

export function criarMateriaisPalacio(recursos, luz) {
  const m = {};
  for (const nome of Object.keys(RECEITAS)) {
    const mat = criarMaterialPbr(recursos, nome);
    m[nome] = luz.aplicar(mat, { variacao: mat.userData.variacao });
  }
  const brilho = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(2.4, 1.7, 0.7) });
  brilho.name = "brilho";
  brilho.userData.semSombra = true;
  brilho.userData.semReceber = true;
  m.brilho = brilho;
  const agua = new THREE.MeshStandardMaterial({
    color: 0x1f7a82,
    roughness: 0.12,
    metalness: 0.15,
    transparent: true,
    opacity: 0.82,
    vertexColors: true,
  });
  agua.name = "agua";
  agua.userData.metrosUv = 2;
  m.agua = luz.aplicar(agua, { variacao: 0.04 });
  const folha = new THREE.MeshStandardMaterial({ color: 0x3f6a32, roughness: 0.8, vertexColors: true, side: THREE.DoubleSide });
  folha.name = "folha";
  m.folha = luz.aplicar(folha, { variacao: 0.1 });
  return {
    m,
    liberar() {
      for (const mat of Object.values(m)) mat.dispose();
    },
  };
}

export const CORES = Object.freeze({
  adobe: 0xd4a06a,
  adobeEscuro: 0xb88858,
  arenito: 0xd4b48a,
  reboco: 0xe6d2a8,
  ocre: 0xd9a23a,
  vermelho: 0xa33a2c,
  azul: 0x2f5f8a,
  ouro: 0xe0b04a,
  madeira: 0x8a5a32,
  linho: 0xe8d8b0,
  folha: 0x4a7a38,
});
