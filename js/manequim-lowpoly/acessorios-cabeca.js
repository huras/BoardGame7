import * as THREE from "three";

/** Elipsoide do crânio usado pelo penteado (o mesmo de cabelo.js). */
const CRANIO = { centro: new THREE.Vector3(0, 1.522, -0.026), raio: new THREE.Vector3(0.108, 0.142, 0.122) };

/** Fones: altura, distância do centro da cabeça, recuo, raio e espessura da concha. */
export const FONE_PADRAO = Object.freeze({ y: 1.49, x: 0.122, z: -0.012, raio: 0.034, espessura: 0.026 });

/**
 * Ponto no elipsoide do penteado na direção `d` (a partir do centro), com a calota de `volume`
 * e afastado `folga` por cima do cabelo.
 */
export function pontoNoPenteado(d, folga, volume = 1.06) {
  const { centro, raio } = CRANIO;
  return new THREE.Vector3(
    centro.x + d.x * (raio.x * volume + folga),
    centro.y + d.y * (raio.y * volume + folga),
    centro.z + d.z * (raio.z * volume + folga),
  );
}

/** Arco da tiara: de uma orelha à outra por cima do cabelo, inclinado para a frente. */
export function arcoTiara({ inclinacao = 0.35, folga = 0.012, volume = 1.06, passos = 24 } = {}) {
  const pontos = [];
  for (let i = 0; i <= passos; i += 1) {
    const a = THREE.MathUtils.lerp(-1.42, 1.42, i / passos);
    const d = new THREE.Vector3(Math.sin(a), Math.cos(a) * Math.cos(inclinacao), Math.cos(a) * Math.sin(inclinacao));
    pontos.push(pontoNoPenteado(d, folga, volume));
  }
  return pontos;
}

/**
 * Fones de concha com miolo colorido e anel aceso, tiara por cima do cabelo e haste de microfone
 * até perto da boca. Tudo preso ao nó da cabeça (coordenadas do modelo).
 * @param {ReturnType<typeof import("./armadura-comum.js").criarMontador>} montador
 * @param {THREE.Object3D} cabeca
 * @param {{ concha: THREE.Material, miolo: THREE.Material, luz: THREE.Material, centro: THREE.Material,
 *   tiara: THREE.Material, haste: THREE.Material, ponta: THREE.Material }} materiais
 * @param {{ fone?: Partial<typeof FONE_PADRAO>, ladoMicrofone?: 1 | -1, tiara?: { inclinacao?: number, raio?: number, volume?: number } }} [opcoes]
 *   ladoMicrofone: 1 = lado esquerdo do corpo (+X)
 */
export function criarFonesComMicrofone({ adicionarPrimitiva }, cabeca, materiais, opcoes = {}) {
  const fone = { ...FONE_PADRAO, ...opcoes.fone };
  const ladoMicrofone = opcoes.ladoMicrofone ?? 1;
  const { inclinacao = 0.35, raio: raioTiara = 0.0065, volume = 1.06 } = opcoes.tiara ?? {};
  const giro = [0, 0, Math.PI / 2];
  const raioMiolo = fone.raio * 0.7;

  for (const lado of [1, -1]) {
    const x = fone.x * lado;
    adicionarPrimitiva(cabeca, new THREE.CylinderGeometry(fone.raio, fone.raio * 1.06, fone.espessura, 24), materiais.concha, [x, fone.y, fone.z], giro);
    const xFora = x + (fone.espessura / 2) * lado;
    adicionarPrimitiva(cabeca, new THREE.CylinderGeometry(raioMiolo, raioMiolo, 0.004, 24), materiais.miolo, [xFora, fone.y, fone.z], giro);
    adicionarPrimitiva(cabeca, new THREE.TorusGeometry(raioMiolo * 0.83, 0.0032, 8, 24), materiais.luz, [xFora + 0.001 * lado, fone.y, fone.z], [0, Math.PI / 2, 0]);
    adicionarPrimitiva(cabeca, new THREE.CylinderGeometry(raioMiolo * 0.38, raioMiolo * 0.38, 0.006, 16), materiais.centro, [xFora, fone.y, fone.z], giro);
  }

  adicionarPrimitiva(
    cabeca,
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arcoTiara({ inclinacao, volume })), 40, raioTiara, 8),
    materiais.tiara,
    [0, 0, 0],
  );

  const l = ladoMicrofone;
  const haste = new THREE.CatmullRomCurve3([
    new THREE.Vector3((fone.x + 0.008) * l, fone.y - 0.012, fone.z + 0.02),
    new THREE.Vector3(0.112 * l, fone.y - 0.032, 0.062),
    new THREE.Vector3(0.072 * l, fone.y - 0.052, 0.094),
    new THREE.Vector3(0.05 * l, fone.y - 0.056, 0.1),
  ]);
  adicionarPrimitiva(cabeca, new THREE.TubeGeometry(haste, 16, 0.0028, 6), materiais.haste, [0, 0, 0]);
  adicionarPrimitiva(cabeca, new THREE.SphereGeometry(0.0075, 12, 8), materiais.ponta, haste.getPoint(1).toArray());
}
