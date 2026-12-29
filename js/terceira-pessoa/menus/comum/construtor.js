import * as THREE from "three";

/** Acumula vértices de várias peças numa única geometria indexada. */
export function criarConstrutor({ cor = true, uv = true, extra = 0 } = {}) {
  const pos = [];
  const nor = [];
  const cores = [];
  const uvs = [];
  const extras = [];
  const idx = [];

  const c = {
    get total() {
      return pos.length / 3;
    },
    vertice(p, n, t = [0, 0], k = [1, 1, 1], e = null) {
      pos.push(p[0], p[1], p[2]);
      nor.push(n[0], n[1], n[2]);
      if (uv) uvs.push(t[0], t[1]);
      if (cor) cores.push(k[0], k[1], k[2]);
      if (extra) for (let i = 0; i < extra; i += 1) extras.push(e ? e[i] : 0);
      return pos.length / 3 - 1;
    },
    tri(a, b, d) {
      idx.push(a, b, d);
    },
    quad(a, b, d, e) {
      idx.push(a, b, d, a, d, e);
    },
    /** Tubo ao longo de pontos com raios; `deformar` pode alterar o raio por ângulo. */
    tubo(pontos, raios, lados, { k = [1, 1, 1], deformar = null, e = null, escalaUv = 1 } = {}) {
      const inicio = c.total;
      let acumulado = 0;
      let ref = new THREE.Vector3(0, 0, 1);
      const T = new THREE.Vector3();
      const N = new THREE.Vector3();
      const B = new THREE.Vector3();
      for (let i = 0; i < pontos.length; i += 1) {
        const a = pontos[Math.max(0, i - 1)];
        const b = pontos[Math.min(pontos.length - 1, i + 1)];
        T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
        if (Math.abs(T.dot(ref)) > 0.95) ref = new THREE.Vector3(1, 0, 0);
        B.crossVectors(T, ref).normalize();
        N.crossVectors(B, T).normalize();
        ref = N.clone();
        if (i > 0) acumulado += Math.hypot(pontos[i][0] - pontos[i - 1][0], pontos[i][1] - pontos[i - 1][1], pontos[i][2] - pontos[i - 1][2]);
        const t = i / (pontos.length - 1);
        for (let j = 0; j <= lados; j += 1) {
          const ang = (j / lados) * Math.PI * 2;
          const ca = Math.cos(ang);
          const sa = Math.sin(ang);
          const n = [N.x * ca + B.x * sa, N.y * ca + B.y * sa, N.z * ca + B.z * sa];
          const r = raios[i] * (deformar ? deformar(ang, t, acumulado) : 1);
          const p = [pontos[i][0] + n[0] * r, pontos[i][1] + n[1] * r, pontos[i][2] + n[2] * r];
          c.vertice(p, n, [j / lados, acumulado * escalaUv], typeof k === "function" ? k(t, p) : k, typeof e === "function" ? e(t, p) : e);
        }
        if (i > 0) {
          const w = lados + 1;
          for (let j = 0; j < lados; j += 1) {
            const p0 = inicio + (i - 1) * w + j;
            c.quad(p0, p0 + 1, p0 + w + 1, p0 + w);
          }
        }
      }
    },
    /** Anexa uma geometria do three transformada. */
    anexar(geo, matriz, { k = [1, 1, 1], e = null, normalDe = null } = {}) {
      const inicio = c.total;
      const P = geo.attributes.position;
      const Nn = geo.attributes.normal;
      const U = geo.attributes.uv;
      const nm = new THREE.Matrix3().getNormalMatrix(matriz);
      const p = new THREE.Vector3();
      const n = new THREE.Vector3();
      for (let i = 0; i < P.count; i += 1) {
        p.fromBufferAttribute(P, i).applyMatrix4(matriz);
        n.fromBufferAttribute(Nn, i).applyMatrix3(nm).normalize();
        const pa = [p.x, p.y, p.z];
        const na = normalDe ? normalDe(pa, [n.x, n.y, n.z]) : [n.x, n.y, n.z];
        c.vertice(pa, na, U ? [U.getX(i), U.getY(i)] : [0, 0], typeof k === "function" ? k(pa) : k, typeof e === "function" ? e(pa) : e);
      }
      if (geo.index) for (let i = 0; i < geo.index.count; i += 1) idx.push(inicio + geo.index.getX(i));
      else for (let i = 0; i < P.count; i += 1) idx.push(inicio + i);
    },
    geometria(nomeExtra = "aExtra") {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
      if (uv) geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
      if (cor) geo.setAttribute("color", new THREE.Float32BufferAttribute(cores, 3));
      if (extra) geo.setAttribute(nomeExtra, new THREE.Float32BufferAttribute(extras, extra));
      geo.setIndex(idx);
      geo.computeBoundingSphere();
      return geo;
    },
  };
  return c;
}
