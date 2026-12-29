import * as THREE from "three";
import { COR, LAYOUT, cilindro, esfera, grupo, hash, material } from "./comum.js";

const CORES_ROUPA = [0xb8643a, 0x7a8a4a, 0xd8c89a, 0x6a4a7a, 0x4a6a8a, 0xa84a3a, 0xc09040];
const CORES_PELE = [0x6b4228, 0x8a5a3a, 0x5a3420, 0xa0704a];
const MAX_POR_ETAPA = 6;

const geoCorpo = new THREE.CapsuleGeometry(0.26, 0.55, 3, 8);
const geoBraco = new THREE.BoxGeometry(0.11, 0.56, 0.11);
geoBraco.translate(0, -0.26, 0);

/**
 * Boneco simples: corpo em cápsula, cabeça e um braço articulado no ombro.
 * O braço fica em `userData.braco` para as animações.
 */
export function criarBoneco(semente, { chapeu = false } = {}) {
  const roupa = CORES_ROUPA[Math.floor(hash(semente) * CORES_ROUPA.length)];
  const pele = CORES_PELE[Math.floor(hash(semente * 3.1) * CORES_PELE.length)];
  const corpo = new THREE.Mesh(geoCorpo, material(roupa));
  corpo.position.y = 0.53;
  corpo.castShadow = true;
  const cabeca = esfera(0.2, pele, 0, 1.3, 0, undefined, 1);
  const braco = new THREE.Group();
  braco.position.set(0.3, 1.02, 0);
  const malhaBraco = new THREE.Mesh(geoBraco, material(pele));
  malhaBraco.castShadow = true;
  braco.add(malhaBraco);
  const outroBraco = new THREE.Mesh(geoBraco, material(pele));
  outroBraco.position.set(-0.3, 1.02, 0);
  outroBraco.rotation.x = 0.15;
  const boneco = grupo(corpo, cabeca, braco, outroBraco);
  if (chapeu) {
    const aba = cilindro(0.42, 0.42, 0.04, COR.PALHA, 0, 1.42, 0, 12);
    const copa = cilindro(0.14, 0.2, 0.18, COR.PALHA, 0, 1.44, 0, 10);
    boneco.add(aba, copa);
  }
  boneco.userData.braco = braco;
  boneco.userData.fase = hash(semente * 9.7) * Math.PI * 2;
  return boneco;
}

export function animarBoneco(boneco, tipo, t, ativo) {
  const braco = boneco.userData.braco;
  const f = t + boneco.userData.fase;
  if (!ativo) {
    braco.rotation.x = 0.1 + Math.sin(f * 1.5) * 0.05;
    boneco.children[0].rotation.x = 0;
    return;
  }
  switch (tipo) {
    case "cavar":
      braco.rotation.x = -0.7 + Math.sin(f * 6) * 0.9;
      boneco.children[0].rotation.x = 0.15 + Math.sin(f * 6) * 0.12;
      break;
    case "bater":
      braco.rotation.x = -1.3 + Math.abs(Math.sin(f * 7)) * 0.8;
      break;
    case "assentar":
      braco.rotation.x = -1 + Math.sin(f * 4) * 0.5;
      boneco.children[0].rotation.x = 0.25;
      break;
    case "empurrar":
      braco.rotation.x = -1.2;
      boneco.children[0].rotation.x = 0.2;
      break;
    default:
      braco.rotation.x = -0.4 + Math.sin(f * 3) * 0.4;
  }
}

/** Posições (no espaço local da etapa) onde os funcionários trabalham. */
const VAGAS = {
  barreiro: {
    tipo: "cavar",
    olhar: "centro",
    vagas: [[1.3, 0.7], [-1.1, 1], [0.4, -1.4], [-1.6, -0.5], [1.9, -0.8], [0, 1.8]],
    dono: [2.6, 1.6],
  },
  moldagem: {
    tipo: "bater",
    olhar: "centro",
    vagas: [[0, 0.95], [0.8, 0.95], [-0.8, 0.95], [0, -0.95], [0.8, -0.95], [-0.8, -0.95]],
    dono: [1.9, 0.4],
  },
  secagem: {
    tipo: "cavar",
    olhar: "centro",
    vagas: [[-2.4, 0.2], [0, 0.2], [2.4, 0.2], [-1.2, 2.3], [1.2, 2.3], [0, -2]],
    dono: [3.8, 1.2],
  },
  forno: {
    tipo: "carregar",
    olhar: "centro",
    vagas: [[-1.7, 2], [1.7, 2], [0, 2.5], [-2.6, 0.3], [2.6, 0.3], [0, -2.6]],
    dono: [3, 2.6],
  },
  carroca: {
    tipo: "carregar",
    olhar: "centro",
    vagas: [],
    dono: [1.4, 1.2],
  },
  torre: {
    tipo: "assentar",
    olhar: "fora",
    vagas: [0, 1, 2, 3, 4, 5].map((i) => {
      const a = (i / 6) * Math.PI * 2 + 0.4;
      return [Math.cos(a) * 2.3, Math.sin(a) * 2.3];
    }),
    dono: [0, 0],
  },
};

function posicionar(boneco, idEtapa, [lx, lz], alturaTopo, olhar) {
  const { pos, rot } = LAYOUT[idEtapa];
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const x = lx * c + lz * s;
  const z = -lx * s + lz * c;
  boneco.position.set(pos.x + x, idEtapa === "torre" ? alturaTopo : 0, pos.z + z);
  const angulo = olhar === "fora" ? Math.atan2(x, z) : Math.atan2(-x, -z);
  boneco.rotation.y = angulo;
}

export function criarTrabalhadores() {
  const raiz = new THREE.Group();
  const pools = {};
  let semente = 1;
  for (const id of Object.keys(VAGAS)) {
    pools[id] = [];
    for (let i = 0; i < VAGAS[id].vagas.length && i < MAX_POR_ETAPA; i++) {
      const b = criarBoneco(semente++);
      b.visible = false;
      b.userData.etapa = id;
      raiz.add(b);
      pools[id].push(b);
    }
  }
  const dono = criarBoneco(77, { chapeu: true });
  raiz.add(dono);
  let pulso = 0;

  return {
    grupo: raiz,
    /** Dispara a animação do dono ao produzir à mão. */
    pulsar() {
      pulso = 0.6;
    },
    atualizar({ estado, ativos, selecionada, alturaTopo, t, dt }) {
      for (const [id, pool] of Object.entries(pools)) {
        const cfg = VAGAS[id];
        const n = Math.min(pool.length, estado.etapas[id].funcionarios);
        for (let i = 0; i < pool.length; i++) {
          const b = pool[i];
          b.visible = i < n;
          if (!b.visible) continue;
          posicionar(b, id, cfg.vagas[i], alturaTopo, cfg.olhar);
          animarBoneco(b, cfg.tipo, t, ativos[id]);
        }
      }
      const idDono = selecionada ?? "barreiro";
      const cfg = VAGAS[idDono];
      posicionar(dono, idDono, cfg.dono, alturaTopo, cfg.olhar);
      if (idDono === "torre") dono.rotation.y = t * 0.3;
      pulso = Math.max(0, pulso - dt);
      animarBoneco(dono, cfg.tipo === "carregar" ? "bater" : cfg.tipo, t, pulso > 0);
    },
  };
}