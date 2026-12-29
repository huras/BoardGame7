import * as THREE from "three";
import { COR, LAYOUT, cilindro, geometriaTijoloUnitario, hash, material } from "./comum.js";

export const RAIO_TORRE = 3.2;
const POR_FIADA = 28;
const FIADAS_POR_ANDAR = 4;
const ALTURA_FIADA = 0.34;
export const ALTURA_ANDAR = FIADAS_POR_ANDAR * ALTURA_FIADA;
const ALTURA_BASE = 0.5;
const MAX_ANDARES = 160;
const TIJOLO = { comprimento: 0.68, altura: 0.3, profundidade: 0.42 };
const DURACAO_POP = 0.35;

/** Vagas de tijolo de um andar; as fiadas do meio deixam vãos de janela. */
const VAGAS_ANDAR = [];
for (let f = 0; f < FIADAS_POR_ANDAR; f++) {
  for (let i = 0; i < POR_FIADA; i++) {
    if ((f === 1 || f === 2) && i % 7 === 3) continue;
    VAGAS_ANDAR.push({ f, i });
  }
}
const POR_ANDAR = VAGAS_ANDAR.length;

export function criarTorre() {
  const grupo = new THREE.Group();
  grupo.position.copy(LAYOUT.torre.pos);

  const fundacao = cilindro(RAIO_TORRE + 0.7, RAIO_TORRE + 0.9, ALTURA_BASE, COR.PEDRA, 0, 0, 0, 20);
  fundacao.userData.etapa = "torre";
  grupo.add(fundacao);

  const capacidade = MAX_ANDARES * POR_ANDAR;
  const geo = geometriaTijoloUnitario();
  const tijolos = new THREE.InstancedMesh(geo, material(0xffffff), capacidade);
  tijolos.castShadow = true;
  tijolos.receiveShadow = true;
  tijolos.userData.etapa = "torre";
  tijolos.frustumCulled = false;

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const eixoY = new THREE.Vector3(0, 1, 0);
  const escala = new THREE.Vector3(TIJOLO.comprimento, TIJOLO.altura, TIJOLO.profundidade);
  const p = new THREE.Vector3();
  const cor = new THREE.Color();
  const base = new THREE.Color(COR.TIJOLO);

  function compor(indice, alturaExtra = 0, fator = 1) {
    const andar = Math.floor(indice / POR_ANDAR);
    const { f, i } = VAGAS_ANDAR[indice % POR_ANDAR];
    const fiadaGlobal = andar * FIADAS_POR_ANDAR + f;
    const a = ((i + (fiadaGlobal % 2) * 0.5) / POR_FIADA) * Math.PI * 2 + (hash(indice) - 0.5) * 0.02;
    const r = RAIO_TORRE + (hash(indice * 1.7) - 0.5) * 0.04;
    p.set(Math.cos(a) * r, ALTURA_BASE + fiadaGlobal * ALTURA_FIADA + alturaExtra, Math.sin(a) * r);
    q.setFromAxisAngle(eixoY, -(a + Math.PI / 2));
    m.compose(p, q, fator === 1 ? escala : escala.clone().multiplyScalar(fator));
    tijolos.setMatrixAt(indice, m);
  }

  for (let k = 0; k < capacidade; k++) {
    compor(k);
    const v = (hash(k * 3.3) - 0.5) * 0.14;
    cor.copy(base).offsetHSL(v * 0.15, v * 0.3, v);
    tijolos.setColorAt(k, cor);
  }
  tijolos.count = 0;
  grupo.add(tijolos);

  const geoCinta = new THREE.CylinderGeometry(RAIO_TORRE + 0.3, RAIO_TORRE + 0.3, 0.14, POR_FIADA, 1, true);
  const cintas = new THREE.InstancedMesh(geoCinta, material(0xb8a890, { side: THREE.DoubleSide }), MAX_ANDARES);
  cintas.userData.etapa = "torre";
  cintas.castShadow = true;
  for (let a = 0; a < MAX_ANDARES; a++) {
    m.makeTranslation(0, ALTURA_BASE + (a + 1) * ALTURA_ANDAR + 0.02, 0);
    cintas.setMatrixAt(a, m);
  }
  cintas.count = 0;
  grupo.add(cintas);

  const plataforma = cilindro(RAIO_TORRE - 0.3, RAIO_TORRE - 0.3, 0.12, COR.MADEIRA, 0, 0, 0, 20);
  plataforma.userData.etapa = "torre";
  plataforma.position.y = ALTURA_BASE - 0.12;
  grupo.add(plataforma);

  let visiveis = 0;
  let andarVisual = 0;
  const recentes = [];

  function alturaPiso() {
    return ALTURA_BASE + Math.min(andarVisual, MAX_ANDARES) * ALTURA_ANDAR;
  }

  return {
    grupo,
    get alturaPiso() {
      return alturaPiso();
    },
    get alturaTopo() {
      return ALTURA_BASE + (visiveis / POR_ANDAR) * ALTURA_ANDAR;
    },
    /**
     * Mostra os tijolos até `andar` completo mais a fração do andar atual.
     * Com `instantaneo`, não anima (carregamento e ganho offline).
     */
    definirProgresso(andar, fracao, tempo, instantaneo = false) {
      const andarLimitado = Math.min(andar, MAX_ANDARES);
      const alvo = Math.min(
        capacidade,
        andarLimitado * POR_ANDAR + (andar >= MAX_ANDARES ? 0 : Math.floor(fracao * POR_ANDAR))
      );
      if (alvo > visiveis && !instantaneo) {
        for (let k = Math.max(visiveis, alvo - 30); k < alvo; k++) {
          recentes.push({ k, t0: tempo + (k - visiveis) * 0.02 });
          compor(k, 0, 0.001);
        }
        if (recentes.length > 60) {
          for (const r of recentes.splice(0, recentes.length - 60)) compor(r.k);
        }
      } else if (instantaneo) {
        for (const r of recentes) compor(r.k);
        recentes.length = 0;
      }
      if (alvo !== visiveis) {
        visiveis = alvo;
        tijolos.count = visiveis;
        tijolos.instanceMatrix.needsUpdate = true;
      }
      if (andarLimitado !== andarVisual) {
        andarVisual = andarLimitado;
        cintas.count = andarVisual;
        plataforma.position.y = alturaPiso() - 0.12;
      }
    },
    animar(tempo) {
      if (!recentes.length) return;
      for (let j = recentes.length - 1; j >= 0; j--) {
        const r = recentes[j];
        const u = (tempo - r.t0) / DURACAO_POP;
        if (u >= 1) {
          compor(r.k);
          recentes.splice(j, 1);
        } else if (u > 0) {
          const e = 1 - (1 - u) ** 3;
          compor(r.k, (1 - e) * 0.8, Math.max(0.001, e));
        }
      }
      tijolos.instanceMatrix.needsUpdate = true;
    },
    disposaveis: [geo, geoCinta, fundacao.geometry, plataforma.geometry],
  };
}
