import { cartao } from "../../ponte-selva/vegetacao/geometrias.js";

function pote(l, x, y, z, h, r) {
  const tom = [0.85 + l.s() * 0.25, 0.85 + l.s() * 0.2, 0.85 + l.s() * 0.15];
  l.torno("barro", [x, y, z], [
    [0, 0], [r * 0.45, 0], [r * 0.75, h * 0.12], [r, h * 0.4], [r * 0.92, h * 0.62], [r * 0.6, h * 0.8],
    [r * 0.45, h * 0.9], [r * 0.55, h], [r * 0.42, h], [r * 0.38, h * 0.85], [0, h * 0.75],
  ], { tom, lados: 14 });
}

function tigela(l, x, y, z, r = 0.11) {
  l.torno("barro", [x, y, z], [[0, 0], [r * 0.5, 0], [r * 0.9, r * 0.35], [r, r * 0.6], [r * 0.9, r * 0.6], [0, r * 0.15]], { lados: 10 });
}

function cesto(l, x, y, z, h, r) {
  l.torno("trama", [x, y, z], [
    [0, 0], [r * 0.75, 0], [r * 0.9, h * 0.3], [r, h], [r * 1.04, h + 0.02], [r * 0.93, h + 0.02], [r * 0.9, h * 0.5], [0, h * 0.4],
  ], { tom: [1, 0.95, 0.88], escalaUv: 2 });
  for (let i = 0; i < 3; i += 1) {
    const a = i * 2.1;
    l.torno("barro", [x + Math.cos(a) * r * 0.35, y + h * 0.7, z + Math.sin(a) * r * 0.35], [[0, 0], [0.07, 0.03], [0.08, 0.09], [0.05, 0.14], [0, 0.15]], {
      tom: [1.3, 1.5, 0.6], lados: 8,
    });
  }
}

function pernas(l, x, y, z, mx, mz, h, mat = "madeiraSeca") {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    l.poste(x + sx * (mx - 0.06), z + sz * (mz - 0.06), y, y + h, 0.035, { mat, torto: 0.01, lados: 6 });
  }
}

const MOVEIS = {
  cama(l, m, y) {
    const { x, z, mx, mz } = m;
    pernas(l, x, y, z, mx, mz, 0.28);
    l.tabua([x, y + 0.28, z], [mx * 2, 0.06, mz * 2], {});
    for (const sx of [-1, 1]) l.tora([x + sx * mx, y + 0.3, z - mz], [x + sx * mx, y + 0.3, z + mz], 0.05, { lados: 6 });
    l.tabua([x, y + 0.37, z], [mx * 1.85, 0.12, mz * 1.9], { mat: "tecido", tom: [0.85, 0.75, 0.62], chanfro: 0.05, escalaUv: 2 });
    l.torno("tecido", [x, y + 0.47, z - mz * 0.62], [[0, -0.28], [0.1, -0.27], [0.12, 0], [0.1, 0.27], [0, 0.28]], { giro: [0, 0, Math.PI / 2], tom: [0.9, 0.7, 0.55], escalaUv: 4 });
    l.torno("tecido", [x + 0.05, y + 0.46, z + mz * 0.45], [[0, -0.4], [0.08, -0.4], [0.1, 0], [0.08, 0.4], [0, 0.4]], { giro: [0, 0.2, Math.PI / 2], tom: [0.7, 0.55, 0.4], escalaUv: 4 });
  },
  esteira(l, m, y) {
    l.tabua([m.x, y + 0.012, m.z], [m.mx * 2, 0.02, m.mz * 2], { mat: "trama", tom: [1, 0.95, 0.85], escalaUv: 1.6, chanfro: 0.008 });
    l.torno("tecido", [m.x, y + 0.1, m.z - m.mz + 0.15], [[0, -0.3], [0.09, -0.3], [0.1, 0], [0.09, 0.3], [0, 0.3]], { giro: [0, 0, Math.PI / 2], tom: [0.8, 0.62, 0.5], escalaUv: 4 });
  },
  mesa(l, m, y, p) {
    const { x, z, mx, mz } = m;
    const h = m.altura;
    pernas(l, x, y, z, mx, mz, h - 0.04);
    const n = 4;
    for (let i = 0; i < n; i += 1) {
      const w = (mz * 2) / n;
      l.tabua([x + (l.s() - 0.5) * 0.03, y + h - 0.025, z - mz + w * (i + 0.5)], [mx * 2, 0.05, w - 0.01], { empeno: 0.003 });
    }
    l.tora([x - mx + 0.06, y + 0.15, z], [x + mx - 0.06, y + 0.15, z], 0.025, { lados: 5 });
    tigela(l, x - mx * 0.5, y + h, z + 0.05);
    tigela(l, x + mx * 0.5, y + h, z - 0.08, 0.08);
    /* Lampião de óleo. */
    const L = p.lampiao;
    l.torno("barro", [L.x, y + h, L.z], [[0, 0], [0.07, 0], [0.08, 0.04], [0.05, 0.08], [0.03, 0.1], [0, 0.1]], { tom: [0.7, 0.6, 0.55], lados: 10 });
    for (let i = 0; i < 4; i += 1) {
      const a = i * Math.PI / 2;
      l.tora([L.x + Math.cos(a) * 0.06, y + h + 0.08, L.z + Math.sin(a) * 0.06], [L.x + Math.cos(a) * 0.05, L.y + 0.12, L.z + Math.sin(a) * 0.05], 0.008, { lados: 4 });
    }
    l.torno("barro", [L.x, L.y + 0.11, L.z], [[0.08, 0], [0.03, 0.06], [0, 0.07]], { tom: [0.5, 0.45, 0.4], lados: 8 });
    l.torno("chama", [L.x, y + h + 0.1, L.z], [[0, 0], [0.025, 0.02], [0.02, 0.06], [0, 0.11]], { lados: 8 });
  },
  banco(l, m, y) {
    l.torno("madeiraSeca", [m.x, y + m.altura - 0.06, m.z], [[0, 0], [m.mx, 0], [m.mx, 0.06], [0, 0.06]], { tom: l.tomMadeira(), lados: 10 });
    for (let i = 0; i < 3; i += 1) {
      const a = i * 2.09 + 0.3;
      l.tora([m.x + Math.cos(a) * m.mx * 0.85, y, m.z + Math.sin(a) * m.mx * 0.85], [m.x + Math.cos(a) * m.mx * 0.5, y + m.altura - 0.04, m.z + Math.sin(a) * m.mx * 0.5], 0.025, { lados: 5 });
    }
  },
  prateleira(l, m, y) {
    const { x, z, mx, mz } = m;
    for (const sz of [-1, 1]) for (const sx of [-1, 1]) l.poste(x + sx * (mx - 0.03), z + sz * (mz - 0.03), y, y + m.altura + 0.1, 0.03, { lados: 5, torto: 0 });
    [0.15, 0.62, 1.1].forEach((h, k) => {
      l.tabua([x, y + h, z], [mx * 2, 0.04, mz * 2], {});
      const n = 2 + (k % 2);
      for (let i = 0; i < n; i += 1) {
        const zz = z - mz * 0.65 + (i / (n - 1)) * mz * 1.3;
        if ((i + k) % 3 === 0) cesto(l, x, y + h + 0.02, zz, 0.16, 0.12);
        else if ((i + k) % 3 === 1) pote(l, x, y + h + 0.02, zz, 0.22 + l.s() * 0.1, 0.09);
        else tigela(l, x, y + h + 0.02, zz, 0.1);
      }
    });
  },
  pote(l, m, y) {
    pote(l, m.x, y, m.z, m.altura, m.mx);
  },
  cesto(l, m, y) {
    cesto(l, m.x, y, m.z, m.altura, m.mx);
  },
  rolo(l, m, y) {
    const r = m.altura / 2;
    for (const [dy, dz, k] of [[r, -r * 0.6, 1], [r * 2.6, r * 0.1, 0.85]]) {
      l.torno("trama", [m.x, y + dy, m.z + dz], [[0, -m.mx], [r, -m.mx], [r * 1.05, 0], [r, m.mx], [0, m.mx]], {
        giro: [0, 0, Math.PI / 2], tom: [0.95 * k, 0.88 * k, 0.75 * k], escalaUv: 2,
      });
      for (const sx of [-0.5, 0.5]) l.amarra([m.x + sx * m.mx, y + dy, m.z + dz], [1, 0, 0], r * 1.05, 2);
    }
  },
  ervas(l, m, y, p) {
    const topo = y + 2.15;
    l.tora([m.x - 0.7, topo, m.z + 0.1], [m.x + 0.7, topo, m.z + 0.1], 0.025, { mat: "bambu", lados: 5 });
    for (const sx of [-0.6, 0.6]) l.tora([m.x + sx, topo, m.z + 0.1], [m.x + sx, p.topoParede, m.z + 0.1], 0.008, { mat: "corda", lados: 4, tom: [1, 1, 1] });
    const c = l.obter("folhas");
    for (let i = 0; i < 5; i += 1) {
      const x = m.x - 0.55 + i * 0.27;
      l.tora([x, topo, m.z + 0.1], [x, topo - 0.15, m.z + 0.1], 0.01, { mat: "corda", lados: 4, tom: [1, 1, 1] });
      for (let k = 0; k < 3; k += 1) cartao(c, [x + (k - 1) * 0.05, topo - 0.28 - k * 0.06, m.z + 0.12], 0.26, l.s, [x, topo - 0.1, m.z - 0.2], 0.4, 40);
    }
  },
};

/** Mobília da cabana. */
export function montarInterior(lote, p) {
  for (const m of p.moveis) MOVEIS[m.tipo](lote, m, p.pisoY, p);
}
