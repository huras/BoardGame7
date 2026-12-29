import * as THREE from "three";
import { COR, PILHAS, caixa, esfera, geometriaTijoloUnitario, grupo, material } from "./comum.js";

const POR_CAMADA_X = 4;
const POR_CAMADA_Z = 4;
const CAMADAS = 6;
const CAPACIDADE = POR_CAMADA_X * POR_CAMADA_Z * CAMADAS;
const TIJOLO = { x: 0.34, y: 0.15, z: 0.2 };

const COR_PILHA = {
  cru: COR.TIJOLO_CRU,
  seco: COR.TIJOLO_SECO,
  queimado: COR.TIJOLO,
  entregue: COR.TIJOLO,
};

/** Monte de barro que cresce com o estoque. */
function criarMonte() {
  const monte = esfera(1, COR.BARRO, 0, 0, 0, undefined, 1);
  monte.userData.etapa = "moldagem";
  return monte;
}

function criarPilha(chave) {
  const geo = geometriaTijoloUnitario();
  const inst = new THREE.InstancedMesh(geo, material(COR_PILHA[chave]), CAPACIDADE);
  inst.castShadow = true;
  inst.receiveShadow = true;
  const m = new THREE.Matrix4();
  const s = new THREE.Vector3(TIJOLO.x, TIJOLO.y, TIJOLO.z);
  const q = new THREE.Quaternion();
  const p = new THREE.Vector3();
  let k = 0;
  for (let y = 0; y < CAMADAS; y++) {
    const girar = y % 2 === 1;
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), girar ? Math.PI / 2 : 0);
    for (let x = 0; x < POR_CAMADA_X; x++) {
      for (let z = 0; z < POR_CAMADA_Z; z++) {
        const a = (x - (POR_CAMADA_X - 1) / 2) * (girar ? 0.24 : 0.36);
        const b = (z - (POR_CAMADA_Z - 1) / 2) * (girar ? 0.36 : 0.24);
        p.set(girar ? b : a, 0.12 + y * (TIJOLO.y + 0.01), girar ? a : b);
        m.compose(p, q, s);
        inst.setMatrixAt(k++, m);
      }
    }
  }
  inst.count = 0;
  const estrado = caixa(1.5, 0.12, 1.1, COR.MADEIRA, 0, 0, 0);
  const g = grupo(estrado, inst);
  const etapaDona = { cru: "secagem", seco: "forno", queimado: "carroca", entregue: "torre" }[chave];
  g.userData.etapa = etapaDona;
  return { grupo: g, inst, geo };
}

export function criarPilhas() {
  const raiz = new THREE.Group();
  const monte = criarMonte();
  monte.position.copy(PILHAS.barro);
  raiz.add(monte);
  const pilhas = {};
  for (const chave of ["cru", "seco", "queimado", "entregue"]) {
    const p = criarPilha(chave);
    p.grupo.position.copy(PILHAS[chave]);
    raiz.add(p.grupo);
    pilhas[chave] = p;
  }

  return {
    grupo: raiz,
    atualizar(estoques) {
      const barro = estoques.barro;
      monte.visible = barro >= 1;
      if (monte.visible) {
        const f = Math.min(1.6, 0.3 + Math.sqrt(barro / 60));
        monte.scale.set(f, f * 0.45, f);
      }
      for (const [chave, p] of Object.entries(pilhas)) {
        const n = Math.min(CAPACIDADE, Math.floor(estoques[chave]));
        if (p.inst.count !== n) {
          p.inst.count = n;
          p.inst.instanceMatrix.needsUpdate = true;
        }
      }
    },
    disposaveis: Object.values(pilhas).map((p) => p.geo),
  };
}
