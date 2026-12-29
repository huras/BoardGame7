import * as THREE from "three";
import { ALCANCE, NIVEL_AGUA } from "../../menus/savana-amanhecer/layout/layout-amanhecer.js";
import { AREA, TRONCOS, alturaTerreno, bordaLeste, margemRio } from "./layout-cacada.js";

/** Coordenadas de uma grade fina dentro de [a, b] que se abre até longe. */
function eixo(a, b, passo, fora) {
  const lista = [];
  const n = Math.ceil((b - a) / passo);
  const d = (b - a) / n;
  const externo = (inicio, sinal) => {
    const r = [];
    let p = 0;
    let s = d;
    while (p < fora) {
      s *= 1.12;
      p = Math.min(fora, p + s);
      r.push(inicio + sinal * p);
    }
    return r;
  };
  lista.push(...externo(a, -1).reverse());
  for (let i = 0; i <= n; i += 1) lista.push(a + i * d);
  lista.push(...externo(b, 1));
  return lista;
}

function montarGrade(xs, zs, altura, comMargem) {
  const w = xs.length;
  const n = w * zs.length;
  const pos = new Float32Array(n * 3);
  const margem = comMargem ? new Float32Array(n) : null;
  for (let j = 0; j < zs.length; j += 1) {
    for (let i = 0; i < w; i += 1) {
      const k = j * w + i;
      pos[k * 3] = xs[i];
      pos[k * 3 + 1] = altura(xs[i], zs[j]);
      pos[k * 3 + 2] = zs[j];
      if (margem) margem[k] = margemRio(xs[i], zs[j]);
    }
  }
  const idx = new Uint32Array((w - 1) * (zs.length - 1) * 6);
  let m = 0;
  for (let j = 0; j < zs.length - 1; j += 1) {
    for (let i = 0; i < w - 1; i += 1) {
      const a = j * w + i;
      idx[m++] = a;
      idx[m++] = a + w;
      idx[m++] = a + 1;
      idx[m++] = a + 1;
      idx[m++] = a + w;
      idx[m++] = a + w + 1;
    }
  }
  return { pos, idx, margem };
}

/** Savana inteira em volta, fina na área de caça. */
const MIOLO = { x0: -216, x1: 168, z0: -324, z1: -3 };

export function geometriaSavana() {
  const { x0, x1, z0, z1 } = MIOLO;
  const { pos, idx, margem } = montarGrade(eixo(x0, x1, 3, ALCANCE), eixo(z0, z1, 3, ALCANCE), alturaTerreno, true);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aMargem", new THREE.BufferAttribute(margem, 1));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeVertexNormals();
  return geo;
}

function passos(a, b, passo) {
  const n = Math.ceil((b - a) / passo);
  return Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
}

/** Chão, paredes invisíveis e troncos da área de caça. */
export function colidirSavana(fisica) {
  const colisores = [];
  const { x0, x1, z0, z1 } = AREA;
  /* Mesma grade da malha, para os pés não afundarem. */
  const chao = montarGrade(passos(-183, 93, 3), passos(-288, -27, 3), (x, z) => Math.max(alturaTerreno(x, z), NIVEL_AGUA - 0.6), false);
  colisores.push(fisica.adicionarTrimesh(chao.pos, chao.idx));

  const borda = bordaLeste().filter((_, i, l) => i % 4 === 0 || i === l.length - 1);
  const cantos = [[x0, z1], ...borda, [x0, z0], [x0, z1]];
  const contorno = [cantos[0]];
  for (let i = 1; i < cantos.length; i += 1) {
    const [ax, az] = cantos[i - 1];
    const [bx, bz] = cantos[i];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 20));
    for (let k = 1; k <= n; k += 1) contorno.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
  }
  const q = new THREE.Quaternion();
  for (let i = 1; i < contorno.length; i += 1) {
    const [ax, az] = contorno[i - 1];
    const [bx, bz] = contorno[i];
    const dx = bx - ax;
    const dz = bz - az;
    const d = Math.hypot(dx, dz);
    if (d < 1e-3) continue;
    /* A parede fica do lado de fora do contorno. */
    const nx = -dz / d;
    const nz = dx / d;
    const mx = (ax + bx) / 2;
    const mz = (az + bz) / 2;
    q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, Math.atan2(-dz, dx));
    colisores.push(fisica.adicionarCaixa(
      { x: mx + nx * 1.5, y: alturaTerreno(mx, mz) + 2, z: mz + nz * 1.5 },
      { x: d / 2 + 1.5, y: 6, z: 1.5 },
      { x: q.x, y: q.y, z: q.z, w: q.w },
    ));
  }

  for (const t of TRONCOS) {
    colisores.push(fisica.adicionarCaixa({ x: t.x, y: alturaTerreno(t.x, t.z) + 1.5, z: t.z }, { x: t.raio, y: 2.5, z: t.raio }));
  }
  return colisores;
}
