import * as THREE from "three";

const PASSADAS = 4;
const ARREDONDAR = 0.35;
const LARGURA = 0.12;

/**
 * Refaz as normais da cabeça a partir da malha. As do arquivo apontam em blocos para a frente e
 * para os lados, o que desenha uma emenda entre o rosto e o resto da cabeça.
 * @param {THREE.BufferGeometry} geo geometria em metros, sem índice
 * @param {number} alturaPescoco altura do osso do pescoço
 * @param {number} alturaCabeca altura do osso da cabeça
 */
export function suavizarNormaisCabeca(geo, alturaPescoco, alturaCabeca) {
  const { position, normal } = geo.attributes;
  const naCabeca = (i) => position.getY(i) > alturaPescoco && Math.abs(position.getX(i)) < LARGURA;

  const porPosicao = new Map();
  const ids = new Int32Array(position.count).fill(-1);
  const pontos = [];
  for (let i = 0; i < position.count; i += 1) {
    if (!naCabeca(i)) continue;
    const p = new THREE.Vector3().fromBufferAttribute(position, i);
    const chave = `${Math.round(p.x * 1e4)},${Math.round(p.y * 1e4)},${Math.round(p.z * 1e4)}`;
    let id = porPosicao.get(chave);
    if (id === undefined) {
      id = pontos.length;
      porPosicao.set(chave, id);
      pontos.push(p);
    }
    ids[i] = id;
  }

  let normais = pontos.map(() => new THREE.Vector3());
  const vizinhos = pontos.map(() => new Set());
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const total = geo.index ? geo.index.count : position.count;
  const vertice = (k) => (geo.index ? geo.index.getX(k) : k);
  for (let t = 0; t < total; t += 3) {
    const tri = [vertice(t), vertice(t + 1), vertice(t + 2)];
    if (tri.every((i) => ids[i] < 0)) continue;
    a.fromBufferAttribute(position, tri[0]);
    b.fromBufferAttribute(position, tri[1]).sub(a);
    c.fromBufferAttribute(position, tri[2]).sub(a);
    b.cross(c);
    const cantos = tri.map((i) => ids[i]).filter((id) => id >= 0);
    for (const id of cantos) {
      normais[id].add(b);
      for (const outro of cantos) if (outro !== id) vizinhos[id].add(outro);
    }
  }
  for (const n of normais) n.normalize();

  for (let passo = 0; passo < PASSADAS; passo += 1) {
    normais = normais.map((n, id) => {
      const soma = n.clone();
      for (const outro of vizinhos[id]) if (n.dot(normais[outro]) > 0.3) soma.add(normais[outro]);
      return soma.normalize();
    });
  }

  const centro = new THREE.Vector3(0, alturaCabeca + 0.094, -0.04);
  const radial = new THREE.Vector3();
  const nova = new THREE.Vector3();
  const atual = new THREE.Vector3();
  for (let i = 0; i < position.count; i += 1) {
    const id = ids[i];
    if (id < 0) continue;
    const p = pontos[id];
    nova.copy(normais[id]);
    radial.subVectors(p, centro).normalize();
    if (nova.dot(radial) > 0.2) nova.lerp(radial, ARREDONDAR).normalize();
    const peso = THREE.MathUtils.smoothstep(p.y, alturaPescoco, alturaCabeca);
    atual.fromBufferAttribute(normal, i).lerp(nova, peso).normalize();
    normal.setXYZ(i, atual.x, atual.y, atual.z);
  }
  normal.needsUpdate = true;
}
