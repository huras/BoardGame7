import * as THREE from "three";
import { criarConstrutor } from "../../comum/construtor.js";
import { criarSorteio } from "../../comum/ruido.js";

/** Lâmina curva. As medidas horizontais estão em metros e a altura é unitária. */
function lamina(c, { x, z, ang, h, curva, w, seg, tom, fase }) {
  const dx = Math.cos(ang), dz = Math.sin(ang);
  const giro = ang + 1.2;
  const lx = Math.cos(giro), lz = Math.sin(giro);
  const n = new THREE.Vector3(dx * 0.5, 0.8, dz * 0.5 + 0.3).normalize().toArray();
  const base = c.total;
  for (let k = 0; k <= seg; k += 1) {
    const t = k / seg;
    const px = x + dx * curva * t * t, pz = z + dz * curva * t * t, py = h * t * (1 - curva * 0.6 * t);
    const ww = w * (1 - t * 0.92);
    const e = [t * h, fase];
    c.vertice([px - lx * ww, py, pz - lz * ww], n, [0, t], tom, e);
    if (k < seg) c.vertice([px + lx * ww, py, pz + lz * ww], n, [1, t], tom, e);
    if (k > 0) {
      const a = base + (k - 1) * 2;
      if (k < seg) c.quad(a, a + 1, a + 3, a + 2);
      else c.tri(a, a + 1, a + 2);
    }
  }
}

export function geometriaTouceira(semente, laminas) {
  const s = criarSorteio(semente);
  const c = criarConstrutor({ uv: false, extra: 2 });
  for (let i = 0; i < laminas; i += 1) {
    const ang = s() * Math.PI * 2, r = Math.sqrt(s()) * 0.09;
    const t = 0.75 + s() * 0.45;
    lamina(c, {
      x: Math.cos(ang) * r, z: Math.sin(ang) * r, ang: ang + (s() - 0.5), h: 0.5 + s() * 0.6,
      curva: 0.03 + s() * 0.14, w: 0.0035 + s() * 0.003, seg: 4, tom: [t, t * (0.95 + s() * 0.08), t * 0.92], fase: s(),
    });
  }
  return c.geometria("aCapim");
}

/** Haste fina com espiguetas na ponta. */
export function geometriaHaste(semente) {
  const s = criarSorteio(semente);
  const c = criarConstrutor({ uv: false, extra: 2 });
  for (let i = 0; i < 3; i += 1) {
    const ang = s() * Math.PI * 2;
    const h = 0.75 + s() * 0.3, curva = 0.05 + s() * 0.12, fase = s();
    const x = (s() - 0.5) * 0.06, z = (s() - 0.5) * 0.06;
    lamina(c, { x, z, ang, h, curva, w: 0.0028, seg: 6, tom: [1.05, 1, 0.95], fase });
    const dx = Math.cos(ang), dz = Math.sin(ang);
    for (let k = 0; k < 14; k += 1) {
      const t = 0.82 + (k / 14) * 0.18;
      const p = [x + dx * curva * t * t, h * t * (1 - curva * 0.6 * t), z + dz * curva * t * t];
      const a = k * 2.4 + ang;
      const ox = Math.cos(a) * 0.01, oz = Math.sin(a) * 0.01;
      const e = [t * h, fase];
      const n = [ox * 20, 0.8, oz * 20];
      const tom = [1.05, 1.0, 0.92];
      const b0 = c.vertice(p, n, [0, 0], tom, e);
      const b1 = c.vertice([p[0] + ox * 0.5 - oz * 0.3, p[1] + 0.02, p[2] + oz * 0.5 + ox * 0.3], n, [0, 0], tom, e);
      const b2 = c.vertice([p[0] + ox, p[1] + 0.04, p[2] + oz], n, [0, 0], tom, e);
      const b3 = c.vertice([p[0] + ox * 0.5 + oz * 0.3, p[1] + 0.02, p[2] + oz * 0.5 - ox * 0.3], n, [0, 0], tom, e);
      c.quad(b0, b1, b2, b3);
    }
  }
  return c.geometria("aCapim");
}

/** Dois cartões cruzados para a faixa do meio. */
export function geometriaCartaoCapim() {
  const c = criarConstrutor({ extra: 2 });
  for (let i = 0; i < 2; i += 1) {
    const a = i * 1.3 - 0.65;
    const dx = Math.cos(a) * 0.6, dz = Math.sin(a) * 0.6;
    const base = c.total;
    for (let k = 0; k <= 2; k += 1) {
      const t = k / 2;
      c.vertice([-dx, t, -dz], [0, 1, 0.3], [0, t], [1.3, 1.3, 1.3], [t, i * 0.5]);
      c.vertice([dx, t, dz], [0, 1, 0.3], [1, t], [1.3, 1.3, 1.3], [t, i * 0.5]);
      if (k) c.quad(base + k * 2 - 2, base + k * 2 - 1, base + k * 2 + 1, base + k * 2);
    }
  }
  return c.geometria("aCapim");
}

/** Instancia uma lista de itens { x, y, z, giro, tom }. */
export function instanciar(nome, geo, material, itens, escala) {
  const malha = new THREE.InstancedMesh(geo, material, itens.length);
  malha.name = `bando-leoes:${nome}`;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), e = new THREE.Vector3();
  const cima = new THREE.Vector3(0, 1, 0), cor = new THREE.Color();
  itens.forEach((it, i) => {
    q.setFromAxisAngle(cima, it.giro);
    malha.setMatrixAt(i, m.compose(p.set(it.x, it.y - 0.02, it.z), q, e.set(...escala(it))));
    malha.setColorAt(i, cor.setScalar(it.tom));
  });
  malha.computeBoundingSphere();
  return malha;
}
