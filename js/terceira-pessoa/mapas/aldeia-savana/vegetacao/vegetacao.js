import * as THREE from "three";
import { geometriaAcacia, geometriaArbusto, geometriaTufo } from "../../../menus/comum/geometria-savana.js";
import { espalharVegetacaoAldeia } from "./espalhamento.js";

function instancias(geo, mat, itens, pai, nome) {
  const malha = new THREE.InstancedMesh(geo, mat, Math.max(1, itens.length));
  malha.name = nome;
  malha.castShadow = true;
  malha.receiveShadow = true;
  malha.count = itens.length;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  itens.forEach((it, i) => {
    e.set(0, it.giro, 0);
    q.setFromEuler(e);
    m.compose(new THREE.Vector3(it.x, it.y, it.z), q, new THREE.Vector3(it.escala, it.escala, it.escala));
    malha.setMatrixAt(i, m);
  });
  malha.instanceMatrix.needsUpdate = true;
  pai.add(malha);
  return malha;
}

/** Acácias, arbustos e capim da savana. */
export function criarVegetacaoAldeia({ grupo, fisica, recursos }) {
  const raiz = new THREE.Group();
  raiz.name = "aldeia-savana:vegetacao";
  grupo.add(raiz);
  const d = espalharVegetacaoAldeia();
  const acacia = geometriaAcacia({ semente: 12, altura: 9, largura: 6.5, cartoes: 220, detalhe: 1, copaPresa: true });
  const arbusto = geometriaArbusto({ semente: 4, cartoes: 36 });
  const tufo = geometriaTufo({ semente: 3, laminas: 7 });
  const geos = [acacia.tronco ?? acacia, arbusto, tufo].filter(Boolean);

  const copas = new THREE.Group();
  copas.name = "copas";
  raiz.add(copas);

  const troncos = [];
  if (acacia.tronco && acacia.folhas) {
    instancias(acacia.tronco, recursos.materiais.madeira, d.arvores, raiz, "troncos");
    instancias(acacia.folhas, recursos.materiais.folha, d.arvores, copas, "copas-acacia");
    geos.push(acacia.tronco, acacia.folhas);
  } else {
    instancias(acacia, recursos.materiais.folha, d.arvores, copas, "acacias");
  }
  instancias(arbusto, recursos.materiais.folha, d.arbustos, raiz, "arbustos");
  const capim = instancias(tufo, recursos.materiais.capim, d.capim, raiz, "capim");

  const colisores = [];
  const marcas = [];
  for (const a of d.arvores) {
    const centro = { x: a.x, y: a.y + 1.4, z: a.z };
    const meias = { x: 0.28, y: 1.4, z: 0.28 };
    colisores.push(fisica.adicionarCaixa(centro, meias));
    marcas.push({ c: centro, h: meias, giro: 0 });
    troncos.push(a);
  }

  return {
    copas: [copas],
    marcas,
    atualizar(olho) {
      capim.visible = true;
      const perto = [];
      /* O capim some quando a câmera está longe, para aliviar o desenho. */
      if (olho) capim.visible = true;
    },
    semCapim() {
      const antes = capim.visible;
      capim.visible = false;
      return () => {
        capim.visible = antes;
      };
    },
    liberar() {
      for (const c of colisores) fisica.removerColisor(c);
      for (const g of geos) g.dispose?.();
      raiz.removeFromParent();
    },
  };
}
