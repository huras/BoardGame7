import * as THREE from "three";
import { criarRuido, suave } from "../../comum/ruido.js";

const ruido = criarRuido(3501);
const cinza = (v) => [v, v, v];

/** Superfície de revolução a partir de um perfil [raio, altura]. */
export function torno(c, perfil, lados, { k = () => [1, 1, 1], ruidoR = 0, semente = 0, e = null } = {}) {
  const inicio = c.total;
  for (let i = 0; i < perfil.length; i += 1) {
    const [r0, y] = perfil[i];
    const a = perfil[Math.max(0, i - 1)];
    const b = perfil[Math.min(perfil.length - 1, i + 1)];
    const dr = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dr, dy) || 1;
    const t = i / (perfil.length - 1);
    for (let j = 0; j <= lados; j += 1) {
      const ang = (j / lados) * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const r = r0 * (1 + (ruidoR ? ruido(ca * 1.5 + semente, sa * 1.5 + y) * ruidoR : 0));
      const p = [ca * r, y, sa * r];
      c.vertice(p, [(ca * dy) / l, -dr / l, (sa * dy) / l], [j / lados, t], k(t, p, ang), e ? e(t, p) : null);
    }
    if (i > 0) {
      const w = lados + 1;
      for (let j = 0; j < lados; j += 1) {
        const p0 = inicio + (i - 1) * w + j;
        c.quad(p0, p0 + w, p0 + w + 1, p0 + 1);
      }
    }
  }
}

/** Vara de madeira entre dois pontos. */
export function vara(c, a, b, r0, r1 = r0, lados = 5, tom = 1) {
  const meio = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  c.tubo([a, meio, b], [r0, (r0 + r1) / 2, r1], lados, { k: (t) => cinza(tom * (0.7 + t * 0.4)) });
}

/** Telhado cônico de palha em camadas sobrepostas. */
export function telhado(c, { raio, base, altura, camadas = 5, lados = 20, semente = 0 }) {
  // Perfil levemente abaulado.
  const rEm = (t) => raio * (1 - t) ** 0.85;
  for (let i = 0; i < camadas; i += 1) {
    const t0 = i / camadas;
    const t1 = Math.min(1, (i + 1.6) / camadas);
    const rA = rEm(t0) + 0.16;
    const rB = rEm(t1);
    const yA = base + altura * t0;
    const yB = base + altura * t1;
    const perfil = [
      [rA * 0.85, yA + 0.08],
      [rA, yA - 0.12],
      [rA * 0.7 + rB * 0.3, yA + (yB - yA) * 0.3],
      [rB, yB],
    ];
    torno(c, perfil, lados, {
      k: (t, p, ang) => cinza((0.35 + 0.7 * suave(0.25, 0.8, t) + t0 * 0.15) * (0.85 + 0.15 * Math.sin(ang * 9 + i))),
      ruidoR: 0.08,
      semente: semente + i,
    });
  }
  // Remate no topo.
  torno(c, [[raio * 0.18, base + altura * 0.86], [raio * 0.1, base + altura], [0.02, base + altura + 0.35]], 8, { k: () => cinza(0.8) });
}

/** Parede de barro com faixa pintada. */
export function parede(c, { raio, altura, lados = 20, semente = 0, pintura = [1.5, 0.8, 0.5] }) {
  const perfil = [
    [raio * 1.05, -0.8],
    [raio * 1.02, 0.3],
    [raio, altura * 0.45],
    [raio * 0.99, altura * 0.5],
    [raio * 0.98, altura * 0.68],
    [raio * 0.97, altura * 0.72],
    [raio * 0.95, altura],
  ];
  torno(c, perfil, lados, {
    ruidoR: 0.03,
    semente,
    k: (t, p, ang) => {
      const ao = 0.5 + 0.5 * suave(-0.2, 0.8, p[1]);
      const faixa = p[1] > altura * 0.48 && p[1] < altura * 0.7;
      if (faixa) {
        const dente = Math.floor((ang / (Math.PI * 2)) * lados) % 2 ? 1 : 0.6;
        return pintura.map((v) => v * dente);
      }
      return cinza(ao);
    },
  });
}

/** Abertura arqueada em +z. */
export function arco(c, { largura, altura, z, x = 0, y = 0, k = [1, 1, 1] }) {
  const n = [0, 0, 1];
  const centro = c.vertice([x, y + altura * 0.4, z], n, [0.5, 0.4], k);
  const borda = [];
  const r = largura / 2;
  const reta = altura - r;
  borda.push([-r, 0], [r, 0]);
  for (let i = 0; i <= 8; i += 1) {
    const a = (i / 8) * Math.PI;
    borda.push([Math.cos(a) * r, reta + Math.sin(a) * r]);
  }
  const ids = borda.map(([bx, by]) => c.vertice([x + bx, y + by, z], n, [bx / largura + 0.5, by / altura], k));
  for (let i = 0; i < ids.length; i += 1) c.tri(centro, ids[i], ids[(i + 1) % ids.length]);
}

export function matriz(x, y, z, giro = 0, escala = 1) {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), giro),
    new THREE.Vector3(escala, escala, escala),
  );
}
