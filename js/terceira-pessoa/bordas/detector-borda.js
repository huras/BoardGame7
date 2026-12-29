/**
 * Acha uma borda agarrável a partir de consultas ao cenário (raios e volume livre). Sem Three.js:
 * o teste injeta um mundo falso.
 *
 * @typedef {{
 *   ponto: { x: number, y: number, z: number },
 *   normal: { x: number, y: number, z: number },
 *   colisor?: unknown,
 * }} AcertoRaio
 *
 * @typedef {{
 *   labio: { x: number, y: number, z: number },
 *   normal: { x: number, z: number },
 *   topo: number,
 *   colisor: unknown,
 * }} BordaAchada
 *   labio: ponto na quina, do lado de fora · normal: da face para quem pendura · topo: y do piso de cima
 */

export const CONFIG_BORDA = Object.freeze({
  /** Alcance dos raios à frente (m). */
  alcance: 0.72,
  /** Face quase vertical: |normal.y| abaixo disto. */
  faceMaxY: 0.35,
  /** Topo andável. */
  topoMinY: 0.7,
  /** No ar, a borda ainda pode estar só isto acima dos pés: o pulo alto chega com os pés perto do lábio. */
  acimaPes: 0.4,
  /** E no máximo a altura das mãos mais esta folga (m). */
  folgaMaos: 0.28,
  /** Pés pendurados precisam desta folga até o chão abaixo (m). */
  folgaPes: 0.12,
  /** Quanto o ponto de ficar em pé entra no topo, a partir do lábio (m). */
  avancoPe: 0.42,
  /** Distância do corpo pendurado até a face (m). */
  recuoPendurada: 0.38,
});

const ANGULOS = [0, -0.38, 0.38];

/**
 * @param {{
 *   pes: { x: number, y: number, z: number },
 *   frente: { x: number, z: number },
 *   velocidade: { x: number, y: number, z: number },
 *   alturaMaos: number,
 *   pesAbaixo: number,
 * }} corpo
 *   alturaMaos: alcance das mãos acima dos pés · pesAbaixo: quanto os pés ficam abaixo das mãos pendurada
 * @param {{
 *   raio: (origem: {x,y,z}, direcao: {x,y,z}, alcance: number) => AcertoRaio | null,
 *   livre: (centro: {x,y,z}, meiaAltura: number, raio: number) => boolean,
 * }} mundo
 * @returns {BordaAchada | null}
 */
export function detectarBorda(corpo, mundo) {
  const frenteLen = Math.hypot(corpo.frente.x, corpo.frente.z);
  if (frenteLen < 1e-4) return null;
  const fx = corpo.frente.x / frenteLen;
  const fz = corpo.frente.z / frenteLen;
  const entra = corpo.velocidade.x * fx + corpo.velocidade.z * fz;
  if (entra < 0.15 && Math.hypot(corpo.velocidade.x, corpo.velocidade.z) > 0.4) return null;

  // Raios baixos: no pulo alto o peito já passa por cima do lábio e só a face abaixo ainda bate.
  const alturas = [0.42, 0.78, 1.15, 1.55].map((h) => corpo.pes.y + h);
  let melhor = null;
  let menor = Infinity;

  for (const altura of alturas) {
    for (const ang of ANGULOS) {
      const c = Math.cos(ang);
      const s = Math.sin(ang);
      const dx = fx * c - fz * s;
      const dz = fx * s + fz * c;
      const origem = { x: corpo.pes.x, y: altura, z: corpo.pes.z };
      const parede = mundo.raio(origem, { x: dx, y: 0, z: dz }, CONFIG_BORDA.alcance);
      if (!parede || Math.abs(parede.normal.y) > CONFIG_BORDA.faceMaxY) continue;

      const nx = parede.normal.x;
      const nz = parede.normal.z;
      const nLen = Math.hypot(nx, nz);
      if (nLen < 0.5) continue;
      const ox = nx / nLen;
      const oz = nz / nLen;
      // Quem vem de frente olha contra a normal da face.
      if (dx * ox + dz * oz > -0.35) continue;

      const dentro = {
        x: parede.ponto.x - ox * 0.12,
        y: parede.ponto.y + 1.35,
        z: parede.ponto.z - oz * 0.12,
      };
      const topo = mundo.raio(dentro, { x: 0, y: -1, z: 0 }, 2.1);
      if (!topo || topo.normal.y < CONFIG_BORDA.topoMinY) continue;

      const labioY = topo.ponto.y;
      if (labioY < corpo.pes.y + CONFIG_BORDA.acimaPes) continue;
      if (labioY > corpo.pes.y + corpo.alturaMaos + CONFIG_BORDA.folgaMaos) continue;

      const chao = mundo.raio({ x: corpo.pes.x, y: corpo.pes.y + 0.05, z: corpo.pes.z }, { x: 0, y: -1, z: 0 }, 4);
      const piso = chao ? chao.ponto.y : corpo.pes.y - 3;
      if (labioY - corpo.pesAbaixo < piso + CONFIG_BORDA.folgaPes) continue;

      const labio = {
        x: parede.ponto.x + ox * 0.02,
        y: labioY,
        z: parede.ponto.z + oz * 0.02,
      };
      const pe = {
        x: labio.x - ox * CONFIG_BORDA.avancoPe,
        y: labioY + 0.85,
        z: labio.z - oz * CONFIG_BORDA.avancoPe,
      };
      if (!mundo.livre(pe, 0.7, 0.26)) continue;
      // Guarda-corpo fino na quina: o cilindro de ficar em pé pode passar por dentro dele.
      const guarda = mundo.raio(
        { x: labio.x + ox * 0.1, y: labioY + 0.55, z: labio.z + oz * 0.1 },
        { x: -ox, y: 0, z: -oz },
        0.7,
      );
      if (guarda && (guarda.distancia ?? 1) > 1e-3 && Math.abs(guarda.normal.y) < 0.45 && Math.hypot(guarda.normal.x, guarda.normal.z) > 0.4) continue;

      const pendurada = {
        x: labio.x + ox * CONFIG_BORDA.recuoPendurada,
        y: labioY - corpo.pesAbaixo * 0.45,
        z: labio.z + oz * CONFIG_BORDA.recuoPendurada,
      };
      if (!mundo.livre(pendurada, 0.55, 0.24)) continue;

      const dist = Math.hypot(labio.x - corpo.pes.x, labio.z - corpo.pes.z);
      if (dist >= menor) continue;
      menor = dist;
      melhor = { labio, normal: { x: ox, z: oz }, topo: labioY, colisor: topo.colisor ?? parede.colisor ?? null };
    }
  }
  return melhor;
}

function normalPlana(parede) {
  if (!parede || Math.abs(parede.normal.y) > CONFIG_BORDA.faceMaxY) return null;
  const nLen = Math.hypot(parede.normal.x, parede.normal.z);
  if (nLen < 0.5) return null;
  return { x: parede.normal.x / nLen, z: parede.normal.z / nLen, ponto: parede.ponto, colisor: parede.colisor ?? null };
}

function acharTopo(x, z, topoRef, mundo) {
  // Várias alturas: um raio que nasce dentro de um trilho ou de um degrau devolve o próprio ponto.
  for (const alto of [0.32, 0.16, 0.07]) {
    const topo = mundo.raio({ x, y: topoRef + alto, z }, { x: 0, y: -1, z: 0 }, alto + 0.28);
    if (!topo || topo.normal.y < CONFIG_BORDA.topoMinY) continue;
    if ((topo.distancia ?? 1) <= 1e-3) continue;
    if (Math.abs(topo.ponto.y - topoRef) <= 0.2) return topo;
  }
  return null;
}

function labioDaFace(face, mundo, topoRef, pesAbaixo) {
  // Recuo curto: a partir de 5 cm o raio já nasce dentro de viga ou escada em algumas passarelas.
  const topo = acharTopo(face.ponto.x - face.x * 0.035, face.ponto.z - face.z * 0.035, topoRef, mundo);
  if (!topo) return null;
  if (Math.abs(topo.ponto.y - topoRef) > 0.2) return null;
  const labio = {
    x: face.ponto.x + face.x * 0.02,
    y: topo.ponto.y,
    z: face.ponto.z + face.z * 0.02,
  };
  const pendurada = {
    x: labio.x + face.x * CONFIG_BORDA.recuoPendurada,
    y: topo.ponto.y - pesAbaixo * 0.45,
    z: labio.z + face.z * CONFIG_BORDA.recuoPendurada,
  };
  if (!mundo.livre(pendurada, 0.55, 0.24)) return null;
  const guarda = mundo.raio(
    { x: labio.x + face.x * 0.1, y: topo.ponto.y + 0.55, z: labio.z + face.z * 0.1 },
    { x: -face.x, y: 0, z: -face.z },
    0.7,
  );
  if (guarda && (guarda.distancia ?? 1) > 1e-3 && Math.abs(guarda.normal.y) < 0.45 && Math.hypot(guarda.normal.x, guarda.normal.z) > 0.4) {
    return null;
  }
  const chao = mundo.raio({ x: pendurada.x, y: pendurada.y + 0.05, z: pendurada.z }, { x: 0, y: -1, z: 0 }, 4);
  const piso = chao ? chao.ponto.y : pendurada.y - 3;
  if (topo.ponto.y - pesAbaixo < piso + CONFIG_BORDA.folgaPes) return null;
  return { labio, normal: { x: face.x, z: face.z }, topo: topo.ponto.y, colisor: topo.colisor ?? face.colisor };
}

function faceNoRaio(origem, direcao, mundo) {
  const parede = mundo.raio(origem, { x: direcao.x, y: 0, z: direcao.z }, 0.9);
  return normalPlana(parede);
}

/** Passarela fina: a face só existe numa faixa curta abaixo do topo. */
function faceDoLabio(x, z, topo, direcao, mundo) {
  for (const abaixo of [0.08, 0.16, 0.28]) {
    const face = faceNoRaio({ x, y: topo - abaixo, z }, direcao, mundo);
    if (face) return face;
  }
  return null;
}

/**
 * Continua o lábio já agarrado. `delta` é o passo no plano, no sentido do deslocamento.
 * Segue a mesma face; se ela acaba, tenta o canto externo e o interno. Sem continuação válida,
 * devolve null e o deslocamento para.
 *
 * @param {{ labio: {x,y,z}, normal: {x,z}, topo: number, colisor?: unknown }} atual
 * @param {{ x: number, z: number }} delta
 * @param {{ raio: Function, livre: Function }} mundo
 * @param {number} pesAbaixo
 */
export function seguirLabio(atual, delta, mundo, pesAbaixo) {
  const passo = Math.hypot(delta.x, delta.z);
  if (passo < 1e-5) return atual;
  const dir = { x: delta.x / passo, z: delta.z / passo };
  const n = atual.normal;
  const candidato = { x: atual.labio.x + delta.x, z: atual.labio.z + delta.z };

  const reta = faceDoLabio(candidato.x + n.x * 0.42, candidato.z + n.z * 0.42, atual.topo, { x: -n.x, z: -n.z }, mundo);
  if (reta && reta.x * n.x + reta.z * n.z > 0.82) {
    const labio = labioDaFace(reta, mundo, atual.topo, pesAbaixo);
    if (labio) return labio;
  }

  // Canto externo: a face acaba e a seguinte olha no sentido do passo. A origem fica ao lado
  // dessa face, um pouco para dentro do topo, senão o raio passa longe da quina.
  const fora = faceDoLabio(
    atual.labio.x + dir.x * (passo + 0.28) - n.x * 0.2,
    atual.labio.z + dir.z * (passo + 0.28) - n.z * 0.2,
    atual.topo,
    { x: -dir.x, z: -dir.z },
    mundo,
  );
  if (fora && fora.x * dir.x + fora.z * dir.z > 0.7 && Math.abs(fora.x * n.x + fora.z * n.z) < 0.45) {
    const labio = labioDaFace(fora, mundo, atual.topo, pesAbaixo);
    if (labio) return labio;
  }

  // Canto interno: a face seguinte olha contra o passo. O raio sai do vão, ainda na face atual.
  const dentro = faceDoLabio(
    atual.labio.x + dir.x * 0.08 + n.x * 0.36,
    atual.labio.z + dir.z * 0.08 + n.z * 0.36,
    atual.topo,
    { x: dir.x, z: dir.z },
    mundo,
  );
  if (dentro && dentro.x * dir.x + dentro.z * dir.z < -0.7 && Math.abs(dentro.x * n.x + dentro.z * n.z) < 0.45) {
    const labio = labioDaFace(dentro, mundo, atual.topo, pesAbaixo);
    if (labio) return labio;
  }
  return null;
}
