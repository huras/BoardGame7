/**
 * Depois da pose, empurra a roupa do quadril para fora da pele.
 * No agachar a malha com pesos lineares afunda no corpo; o morph devolve o tecido para fora.
 */
import * as THREE from "three";

const FAIXA_Y0 = 0.7;
const FAIXA_Y1 = 0.93;
const FAIXA_X = 0.14;
const FOLGA = 0.0022;
const DENTRO = -0.0006;
const ALCANCE = 0.02;
const CELULA = 0.022;
const EMPURRAO_MAX = 0.012;
const PECAS_DURAS = /(?:^|-)(osso|corda|metal|fivela|anel|sola|contas|runas|tira)$/;

const peleM = new THREE.Matrix4();
const ossoM = new THREE.Matrix4();
const invPele = new THREE.Matrix4();
const local = new THREE.Vector3();
const mundo = new THREE.Vector3();
const alvo = new THREE.Vector3();
const ligacao = new THREE.Vector3();
const nPele = new THREE.Vector3();
const tmp = new THREE.Vector3();
const acc = new Float32Array(16);

function naFaixa(p) {
  return p.y >= FAIXA_Y0 && p.y <= FAIXA_Y1 && Math.abs(p.x) <= FAIXA_X;
}

function naVirilha(p) {
  return p.y >= 0.71 && p.y <= 0.88 && Math.abs(p.x) <= 0.07;
}

function chaveCelula(x, y, z) {
  return `${x},${y},${z}`;
}

function matrizDaPele(malha, indice, destino) {
  const { skinIndex, skinWeight } = malha.geometry.attributes;
  acc.fill(0);
  const ossos = malha.skeleton.bones;
  const inversas = malha.skeleton.boneInverses;
  for (let k = 0; k < 4; k += 1) {
    const peso = skinWeight.getComponent(indice, k);
    if (peso === 0) continue;
    const o = skinIndex.getComponent(indice, k);
    ossoM.multiplyMatrices(ossos[o].matrixWorld, inversas[o]);
    const e = ossoM.elements;
    for (let i = 0; i < 16; i += 1) acc[i] += peso * e[i];
  }
  return destino.fromArray(acc);
}

function posicaoDeLigacao(malha, indice, pontoLocal, destino) {
  matrizDaPele(malha, indice, peleM);
  invPele.copy(peleM).invert();
  return destino
    .copy(pontoLocal)
    .applyMatrix4(malha.bindMatrix)
    .applyMatrix4(invPele)
    .applyMatrix4(malha.bindMatrixInverse);
}

function peleSemMorph(malha, indice, destino) {
  destino.fromBufferAttribute(malha.geometry.attributes.position, indice);
  return malha.applyBoneTransform(indice, destino);
}

function garantirMorph(malha) {
  const geo = malha.geometry;
  if (geo.morphAttributes.position?.[0]?.name === "assentar") return geo.morphAttributes.position[0];
  const n = geo.attributes.position.count;
  const attr = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
  attr.name = "assentar";
  geo.morphTargetsRelative = true;
  geo.morphAttributes.position = [attr];
  malha.updateMorphTargets();
  malha.morphTargetInfluences[0] = 1;
  return attr;
}

function montarCache(malhaCorpo) {
  if (malhaCorpo.userData.peleQuadril) return malhaCorpo.userData.peleQuadril;
  const pos = malhaCorpo.geometry.attributes.position;
  const faixa = [];
  let passo = 0;
  for (let i = 0; i < pos.count; i += 1) {
    tmp.fromBufferAttribute(pos, i);
    if (!naFaixa(tmp)) continue;
    const virilha = tmp.y >= 0.72 && tmp.y <= 0.88 && Math.abs(tmp.x) <= 0.08;
    if (virilha ? passo % 4 === 0 : passo % 8 === 0) faixa.push(i);
    passo += 1;
  }
  const cache = {
    faixa,
    mundo: new Float32Array(faixa.length * 3),
    normais: new Float32Array(faixa.length * 3),
    hash: new Map(),
    selo: "",
  };
  malhaCorpo.userData.peleQuadril = cache;
  return cache;
}

function seloDaPose(malhaCorpo) {
  const ossos = malhaCorpo.skeleton.bones;
  const pegar = (rx) => ossos.find((o) => rx.test(o.name));
  const h = pegar(/Hips$/) ?? ossos[0];
  const e = pegar(/LeftUpLeg$/) ?? h;
  const d = pegar(/RightUpLeg$/) ?? h;
  const q = (o) => `${o.quaternion.x.toFixed(4)}:${o.quaternion.y.toFixed(4)}:${o.rotation.x.toFixed(4)}:${(o.parent?.rotation.x ?? 0).toFixed(4)}`;
  return `t${q(h)}:${q(e)}:${q(d)}`;
}

function atualizarCache(malhaCorpo, cache) {
  const selo = seloDaPose(malhaCorpo);
  if (cache.selo === selo) return;
  malhaCorpo.skeleton.update();
  malhaCorpo.updateWorldMatrix(true, false);
  const { faixa, mundo, normais, hash } = cache;
  hash.clear();
  const nor = malhaCorpo.geometry.attributes.normal;
  const pos = malhaCorpo.geometry.attributes.position;
  const ossoQuadril = malhaCorpo.skeleton.bones.find((o) => /Hips$/.test(o.name));
  const centro = (ossoQuadril ?? malhaCorpo).getWorldPosition(alvo);
  const cx = centro.x;
  const cy = centro.y;
  const cz = centro.z;
  const temMorph = malhaCorpo.morphTargetInfluences?.some((v) => v !== 0);
  for (let i = 0; i < faixa.length; i += 1) {
    const v = faixa[i];
    if (temMorph) malhaCorpo.getVertexPosition(v, tmp);
    else {
      tmp.fromBufferAttribute(pos, v);
      malhaCorpo.applyBoneTransform(v, tmp);
    }
    malhaCorpo.localToWorld(tmp);
    const px = tmp.x;
    const py = tmp.y;
    const pz = tmp.z;
    mundo[i * 3] = px;
    mundo[i * 3 + 1] = py;
    mundo[i * 3 + 2] = pz;
    tmp.fromBufferAttribute(pos, v);
    tmp.x += nor.getX(v) * 0.01;
    tmp.y += nor.getY(v) * 0.01;
    tmp.z += nor.getZ(v) * 0.01;
    malhaCorpo.applyBoneTransform(v, tmp);
    malhaCorpo.localToWorld(tmp);
    let nx = tmp.x - px;
    let ny = tmp.y - py;
    let nz = tmp.z - pz;
    const inv = 1 / Math.max(1e-8, Math.hypot(nx, ny, nz));
    nx *= inv;
    ny *= inv;
    nz *= inv;
    normais[i * 3] = nx;
    normais[i * 3 + 1] = ny;
    normais[i * 3 + 2] = nz;
    /* Pele de fora e o lado interno das coxas: no agachar o tecido afunda nos dois. */
    const lado = nx * (px - cx) + ny * (py - cy) + nz * (pz - cz);
    if (lado < -0.08 || (lado < 0.015 && py > cy - 0.04)) continue;
    const chave = chaveCelula(Math.floor(px / CELULA), Math.floor(py / CELULA), Math.floor(pz / CELULA));
    let lista = hash.get(chave);
    if (!lista) hash.set(chave, (lista = []));
    lista.push(i);
  }
  cache.selo = selo;
}

function amostraMaisPerto(cache, px, py, pz) {
  const { hash, mundo, normais } = cache;
  const cx = Math.floor(px / CELULA);
  const cy = Math.floor(py / CELULA);
  const cz = Math.floor(pz / CELULA);
  let melhor = -1;
  let distMelhor = ALCANCE * ALCANCE;
  for (let dx = -1; dx <= 1; dx += 1) {
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dz = -1; dz <= 1; dz += 1) {
        const lista = hash.get(chaveCelula(cx + dx, cy + dy, cz + dz));
        if (!lista) continue;
        for (let k = 0; k < lista.length; k += 1) {
          const i = lista[k];
          const ox = px - mundo[i * 3];
          const oy = py - mundo[i * 3 + 1];
          const oz = pz - mundo[i * 3 + 2];
          const dist = ox * ox + oy * oy + oz * oz;
          if (dist >= distMelhor) continue;
          distMelhor = dist;
          melhor = i;
        }
      }
    }
  }
  if (melhor < 0) return null;
  const ox = px - mundo[melhor * 3];
  const oy = py - mundo[melhor * 3 + 1];
  const oz = pz - mundo[melhor * 3 + 2];
  const folga = ox * normais[melhor * 3] + oy * normais[melhor * 3 + 1] + oz * normais[melhor * 3 + 2];
  return { i: melhor, dist: Math.sqrt(distMelhor), folga };
}

function limitarMorph(deltas, i) {
  const x = deltas[i * 3];
  const y = deltas[i * 3 + 1];
  const z = deltas[i * 3 + 2];
  const mag = Math.hypot(x, y, z);
  if (mag <= EMPURRAO_MAX) return;
  const s = EMPURRAO_MAX / mag;
  deltas[i * 3] *= s;
  deltas[i * 3 + 1] *= s;
  deltas[i * 3 + 2] *= s;
}

/**
 * @param {THREE.SkinnedMesh} malha
 * @param {THREE.SkinnedMesh} malhaCorpo
 */
export function assentarRoupaNoCorpo(malha, malhaCorpo) {
  if (!malha.isSkinnedMesh || !malhaCorpo?.isSkinnedMesh) return malha;
  if (PECAS_DURAS.test(malha.name)) return malha;
  const pos = malha.geometry.attributes.position;
  const roupa = [];
  for (let i = 0; i < pos.count; i += 1) {
    tmp.fromBufferAttribute(pos, i);
    if (naVirilha(tmp)) roupa.push(i);
  }
  if (!roupa.length) return malha;

  const cache = montarCache(malhaCorpo);
  if (!cache.faixa.length) return malha;
  const morph = garantirMorph(malha);

  const coxaEsq = malhaCorpo.skeleton.bones.find((o) => /LeftUpLeg$/.test(o.name));
  const coxaDir = malhaCorpo.skeleton.bones.find((o) => /RightUpLeg$/.test(o.name));
  const flexao = () => Math.min(coxaEsq?.parent?.rotation.x ?? 0, coxaDir?.parent?.rotation.x ?? 0);

  const assentar = (renderer) => {
    if (!malha.visible) return;
    if (flexao() > -0.72) {
      if (malha.userData.roupaAssente) {
        morph.array.fill(0);
        morph.needsUpdate = true;
        malha.userData.roupaAssente = false;
      }
      return;
    }
    malha.skeleton.update();
    malha.updateWorldMatrix(true, false);
    atualizarCache(malhaCorpo, cache);

    const deltas = morph.array;
    const { normais } = cache;
    for (let vez = 0; vez < 1; vez += 1) {
      for (let r = 0; r < roupa.length; r += 1) {
        const i = roupa[r];
        if (vez === 0) peleSemMorph(malha, i, local);
        else {
          local.fromBufferAttribute(pos, i);
          local.x += deltas[i * 3];
          local.y += deltas[i * 3 + 1];
          local.z += deltas[i * 3 + 2];
          malha.applyBoneTransform(i, local);
        }
        mundo.copy(local);
        malha.localToWorld(mundo);
        const perto = amostraMaisPerto(cache, mundo.x, mundo.y, mundo.z);
        if (!perto || perto.folga >= DENTRO || perto.folga < -0.016) {
          if (vez === 0) {
            deltas[i * 3] = 0;
            deltas[i * 3 + 1] = 0;
            deltas[i * 3 + 2] = 0;
          }
          continue;
        }
        const nx = normais[perto.i * 3];
        const ny = normais[perto.i * 3 + 1];
        const nz = normais[perto.i * 3 + 2];
        const empurra = Math.min(0.007, FOLGA - perto.folga);
        alvo.set(mundo.x + nx * empurra, mundo.y + ny * empurra, mundo.z + nz * empurra);
        malha.worldToLocal(alvo);
        posicaoDeLigacao(malha, i, alvo, ligacao);
        deltas[i * 3] = ligacao.x - pos.getX(i);
        deltas[i * 3 + 1] = ligacao.y - pos.getY(i);
        deltas[i * 3 + 2] = ligacao.z - pos.getZ(i);
        limitarMorph(deltas, i);
      }
    }
    morph.needsUpdate = true;
    malha.userData.roupaAssente = true;
  };

  malha.userData.assentarNoCorpo = () => assentar(null);
  malha.onBeforeRender = (renderer) => assentar(renderer);
  return malha;
}
