import * as THREE from "three";
import { CELULA_FURO } from "./materiais-destrutiveis.js";
import { criarGeometriaDecalque } from "./geometrias-destrutiveis.js";

/** Capacidade de cada variante (anel: o mais antigo dá lugar ao novo). */
const CAPACIDADE = { metal: 360, metalTinta: 240, madeira: 300, queimado: 24 };
/** Afastamento da superfície (m), além do polygonOffset do material. */
const AFASTAR = 0.003;
const FRENTE = new THREE.Vector3(0, 0, 1);
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

/**
 * @typedef {{ variante: string, slot: number, geracao: number }} RefFuro
 * @typedef {{ pose: THREE.Matrix4, furos: RefFuro[] }} DonoFuro
 *   pose: matriz do prop sem escala (o furo guarda a matriz local relativa a ela)
 */

/**
 * Decalques de furo (bala no metal, lasca na madeira) e marcas de queimado no chão. Uma
 * `InstancedMesh` por variante do atlas. O furo num prop guarda a matriz local em relação à pose
 * do prop: quando o prop se move, `seguir(prop)` recompõe só os furos dele.
 * @param {THREE.Object3D} pai
 * @param {ReturnType<typeof import("./materiais-destrutiveis.js").criarMateriaisDestrutiveis>} materiais
 */
export function criarFuros(pai, materiais) {
  const material = { metal: materiais.furos.metal, metalTinta: materiais.furos.metal, madeira: materiais.furos.madeira, queimado: materiais.furos.queimado };
  const variantes = {};
  for (const [nome, capacidade] of Object.entries(CAPACIDADE)) {
    const geo = criarGeometriaDecalque(CELULA_FURO[nome]);
    const malha = new THREE.InstancedMesh(geo, material[nome], capacidade);
    malha.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    malha.frustumCulled = false;
    malha.receiveShadow = true;
    malha.renderOrder = 1;
    malha.count = 0;
    for (let i = 0; i < capacidade; i += 1) malha.setMatrixAt(i, ZERO);
    pai.add(malha);
    variantes[nome] = {
      malha,
      geo,
      capacidade,
      proximo: 0,
      locais: Array.from({ length: capacidade }, () => new THREE.Matrix4()),
      /** @type {(DonoFuro | null)[]} */
      donos: new Array(capacidade).fill(null),
      geracoes: new Uint32Array(capacidade),
      mudou: false,
    };
  }

  const pos = new THREE.Vector3();
  const rot = new THREE.Quaternion();
  const giro = new THREE.Quaternion();
  const escala = new THREE.Vector3();
  const mundo = new THREE.Matrix4();
  const inversa = new THREE.Matrix4();
  const tmp = new THREE.Matrix4();
  const n = new THREE.Vector3();

  /**
   * @param {DonoFuro | null} dono prop que leva o furo (null = cenário fixo, ex.: chão queimado)
   * @param {THREE.Vector3} ponto
   * @param {THREE.Vector3} normal
   * @param {"metal" | "metalTinta" | "madeira" | "queimado"} nome
   * @param {number} tamanho lado do decalque (m)
   */
  function adicionar(dono, ponto, normal, nome, tamanho) {
    const v = variantes[nome];
    const slot = v.proximo;
    v.proximo = (v.proximo + 1) % v.capacidade;
    v.malha.count = Math.max(v.malha.count, slot + 1);
    v.geracoes[slot] += 1;
    v.donos[slot] = dono;

    n.copy(normal).normalize();
    rot.setFromUnitVectors(FRENTE, n);
    giro.setFromAxisAngle(FRENTE, Math.random() * Math.PI * 2);
    rot.multiply(giro);
    pos.copy(ponto).addScaledVector(n, AFASTAR);
    const s = tamanho * (0.85 + Math.random() * 0.3);
    escala.set(s, s, 1);
    mundo.compose(pos, rot, escala);
    if (dono) {
      inversa.copy(dono.pose).invert();
      v.locais[slot].multiplyMatrices(inversa, mundo);
      dono.furos.push({ variante: nome, slot, geracao: v.geracoes[slot] });
      if (dono.furos.length > 48) podar(dono);
    } else {
      v.locais[slot].copy(mundo);
    }
    v.malha.setMatrixAt(slot, mundo);
    v.mudou = true;
  }

  /** Tira do prop as referências a furos que o anel já reaproveitou. */
  function podar(dono) {
    let k = 0;
    for (const ref of dono.furos) {
      if (variantes[ref.variante].geracoes[ref.slot] === ref.geracao) dono.furos[k++] = ref;
    }
    dono.furos.length = k;
  }

  /** Recompõe os furos do prop na pose atual dele. */
  function seguir(dono) {
    for (const ref of dono.furos) {
      const v = variantes[ref.variante];
      if (v.geracoes[ref.slot] !== ref.geracao) continue;
      tmp.multiplyMatrices(dono.pose, v.locais[ref.slot]);
      v.malha.setMatrixAt(ref.slot, tmp);
      v.mudou = true;
    }
  }

  /** Some com os furos do prop (quebrou, explodiu ou voltou ao começo). */
  function removerDe(dono) {
    for (const ref of dono.furos) {
      const v = variantes[ref.variante];
      if (v.geracoes[ref.slot] !== ref.geracao) continue;
      v.geracoes[ref.slot] += 1;
      v.donos[ref.slot] = null;
      v.malha.setMatrixAt(ref.slot, ZERO);
      v.mudou = true;
    }
    dono.furos.length = 0;
  }

  /** Envia as matrizes alteradas no quadro para a GPU. */
  function finalizar() {
    for (const nome in variantes) {
      const v = variantes[nome];
      if (!v.mudou) continue;
      v.malha.instanceMatrix.needsUpdate = true;
      v.mudou = false;
    }
  }

  function limpar() {
    for (const nome in variantes) {
      const v = variantes[nome];
      for (let i = 0; i < v.capacidade; i += 1) {
        v.geracoes[i] += 1;
        v.donos[i] = null;
        v.malha.setMatrixAt(i, ZERO);
      }
      v.malha.count = 0;
      v.proximo = 0;
      v.malha.instanceMatrix.needsUpdate = true;
    }
  }

  return {
    adicionar,
    seguir,
    removerDe,
    finalizar,
    limpar,
    liberar() {
      for (const nome in variantes) {
        variantes[nome].malha.removeFromParent();
        variantes[nome].malha.dispose();
        variantes[nome].geo.dispose();
      }
    },
  };
}
