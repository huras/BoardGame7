/**
 * Faíscas em linha (streaks) no ponto de impacto carta→peão.
 */

import * as THREE from "three";

const _dir = new THREE.Vector3();
const _tangente = new THREE.Vector3();
const _bitangente = new THREE.Vector3();
const _cima = new THREE.Vector3(0, 1, 0);

/**
 * Cor da faísca ao longo da vida (u: 0 → 1). Componentes antes do fade.
 * `golpe`: branco-quente → âmbar. `vitoria`: branco → ouro, cauda mais longa.
 */
const PALETAS = Object.freeze({
  golpe: Object.freeze({ r: [1, 1], g: [1, 0.72], b: [0.8, 0.25] }),
  vitoria: Object.freeze({ r: [1, 1], g: [1, 0.8], b: [0.9, 0.18] }),
});

/**
 * Direção aleatória num cone em torno de `eixo` (normalizado).
 * @param {THREE.Vector3} eixo
 * @param {number} aberturaRad
 * @param {THREE.Vector3} out
 */
function direcaoNoCone(eixo, aberturaRad, out) {
  _dir.copy(eixo).normalize();
  if (Math.abs(_dir.y) < 0.92) _tangente.crossVectors(_dir, _cima);
  else _tangente.set(1, 0, 0).cross(_dir);
  _tangente.normalize();
  _bitangente.crossVectors(_dir, _tangente).normalize();

  const ang = Math.random() * aberturaRad;
  const az = Math.random() * Math.PI * 2;
  const s = Math.sin(ang);
  out
    .copy(_dir)
    .multiplyScalar(Math.cos(ang))
    .addScaledVector(_tangente, Math.cos(az) * s)
    .addScaledVector(_bitangente, Math.sin(az) * s)
    .normalize();
  return out;
}

/**
 * @param {{
 *   cena: THREE.Scene,
 *   origem: THREE.Vector3,
 *   normal: THREE.Vector3,
 *   pedirQuadro: () => void,
 *   reduzirMovimento?: boolean,
 *   quantidade?: number,
 *   duracaoMs?: number,
 *   paleta?: keyof typeof PALETAS,
 *   escala?: number,
 * }} opcoes
 * @returns {Promise<void>}
 */
export function dispararFaiscasImpacto(opcoes) {
  const {
    cena,
    origem,
    normal,
    pedirQuadro,
    reduzirMovimento = false,
    quantidade = 40,
    duracaoMs = 520,
    paleta = "golpe",
    escala = 1,
  } = opcoes;
  const cores = PALETAS[paleta] ?? PALETAS.golpe;

  if (reduzirMovimento) {
    pedirQuadro();
    return Promise.resolve();
  }

  const n = Math.max(8, quantidade | 0);
  const posAttr = new Float32Array(n * 6);
  const corAttr = new Float32Array(n * 6);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(posAttr, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(corAttr, 3));

  const mat = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 1,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });

  const linhas = new THREE.LineSegments(geo, mat);
  linhas.name = "faiscas-impacto";
  linhas.frustumCulled = false;
  linhas.renderOrder = 10;
  cena.add(linhas);

  const eixo = normal.clone().normalize();
  /** @type {{ x: number, y: number, z: number, vx: number, vy: number, vz: number, vida: number, idade: number, comprimento: number }[]} */
  const faiscas = [];
  const tmp = new THREE.Vector3();

  for (let i = 0; i < n; i += 1) {
    direcaoNoCone(eixo, 0.95, tmp);
    // Um pouco pra cima — faísca de corte
    tmp.y += 0.25 + Math.random() * 0.55;
    tmp.normalize();
    const rapidez = (2.8 + Math.random() * 5.2) * escala;
    faiscas.push({
      x: origem.x + (Math.random() - 0.5) * 0.04 * escala,
      y: origem.y + (Math.random() - 0.5) * 0.05 * escala,
      z: origem.z + (Math.random() - 0.5) * 0.04 * escala,
      vx: tmp.x * rapidez,
      vy: tmp.y * rapidez,
      vz: tmp.z * rapidez,
      vida: 0.28 + Math.random() * 0.42,
      idade: 0,
      comprimento: (0.05 + Math.random() * 0.12) * escala,
    });
  }

  return new Promise((resolve) => {
    let ultimo = performance.now();
    const tFim = ultimo + duracaoMs;

    const passo = (agora) => {
      const dt = Math.min(0.05, (agora - ultimo) / 1000);
      ultimo = agora;
      let vivas = 0;

      for (let i = 0; i < n; i += 1) {
        const f = faiscas[i];
        f.idade += dt;
        const u = Math.min(1, f.idade / f.vida);
        const ativa = u < 1;
        if (ativa) vivas += 1;

        f.vy -= 9.5 * escala * dt;
        f.vx *= 1 - 1.8 * dt;
        f.vz *= 1 - 1.8 * dt;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.z += f.vz * dt;

        const spd = Math.hypot(f.vx, f.vy, f.vz) || 1;
        const len = f.comprimento * (1.15 - u * 0.85) * Math.min(1.4, spd * 0.18);
        const ox = (f.vx / spd) * len;
        const oy = (f.vy / spd) * len;
        const oz = (f.vz / spd) * len;

        const i6 = i * 6;
        posAttr[i6] = f.x;
        posAttr[i6 + 1] = f.y;
        posAttr[i6 + 2] = f.z;
        posAttr[i6 + 3] = f.x - ox;
        posAttr[i6 + 4] = f.y - oy;
        posAttr[i6 + 5] = f.z - oz;

        const vivo = ativa ? 1 - u * u : 0;
        const r = cores.r[0] + (cores.r[1] - cores.r[0]) * u;
        const g = cores.g[0] + (cores.g[1] - cores.g[0]) * u;
        const b = cores.b[0] + (cores.b[1] - cores.b[0]) * u;
        corAttr[i6] = r * vivo;
        corAttr[i6 + 1] = g * vivo;
        corAttr[i6 + 2] = b * vivo;
        corAttr[i6 + 3] = r * vivo * 0.15;
        corAttr[i6 + 4] = g * vivo * 0.1;
        corAttr[i6 + 5] = b * vivo * 0.05;
      }

      geo.attributes.position.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;
      mat.opacity = Math.min(1, vivas / Math.max(1, n * 0.35));
      pedirQuadro();

      if (vivas > 0 && agora < tFim + 80) {
        requestAnimationFrame(passo);
        return;
      }

      cena.remove(linhas);
      geo.dispose();
      mat.dispose();
      pedirQuadro();
      resolve();
    };

    requestAnimationFrame(passo);
  });
}
