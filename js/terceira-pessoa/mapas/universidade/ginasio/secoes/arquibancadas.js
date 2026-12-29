import { guardaCorpo } from "../../comum/kit/arquitetura.js";
import { FACES } from "../../comum/kit/formas.js";
import { subtrairFaixas } from "../../comum/kit/medidas.js";
import { ARQUIBANCADAS, BANCOS, BARREIRAS, CORREDORES, ESCADAS, GALERIA, GRADES, LADOS, LAJES, PE_DIREITO_CORREDOR, PISO, RAMPAS } from "../layout/layout-ginasio.js";
import { COR, noLado } from "./comum.js";

const TESTEIRA = 0.55;

/** Colisores gerados direto das primitivas da planta. */
export function montarColisoes(kit) {
  for (const l of LAJES) kit.colisor(l.x[0], l.base, l.z[0], l.x[1], l.y, l.z[1], "piso");
  for (const b of BARREIRAS) kit.colisor(b.x[0], b.y0, b.z[0], b.x[1], b.y1, b.z[1], b.tipo);
  for (const r of RAMPAS) {
    const pts = [];
    for (const t of [0, 1]) for (const k of [0, 1]) {
      const h = t ? r.h1 : r.h0;
      const [x, z] = r.eixo === "x" ? [r.x[t], r.z[k]] : [r.x[k], r.z[t]];
      pts.push([x, r.base - 0.1, z], [x, h, z]);
    }
    kit.convexo(pts, "rampa");
  }
}

function modeloBanco(kit) {
  kit.prototipo("banco", () => {
    const m = 0.74;
    kit.bloco("estofado", -m, 0.3, -0.18, m, 0.4, 0.18, { cor: COR.banco, chanfro: 0.025 });
    kit.bloco("aco", -m + 0.02, 0.26, -0.13, m - 0.02, 0.3, 0.13, { cor: 0x3a3f47 });
    for (const x of [-0.5, 0.5]) {
      kit.bloco("aco", x - 0.025, 0, -0.06, x + 0.025, 0.26, 0.06, { cor: 0x4a5058, ocultas: FACES.ny | FACES.py });
      kit.bloco("aco", x - 0.07, 0, -0.14, x + 0.07, 0.02, 0.14, { cor: 0x30353c, ocultas: FACES.ny });
    }
  });
}

/** Revestimento da frente de uma galeria: lambri, rodapé e testeira clara. */
function frente(kit, s0, s1, y, aberturas) {
  const alta = y > 2;
  const topoMadeira = alta ? y - TESTEIRA : y - 0.12;
  for (const [a, b] of subtrairFaixas([s0, s1], aberturas)) {
    kit.bloco("lambri", a, 0.12, -0.04, b, topoMadeira, 0.01, { ocultas: FACES.pz });
    kit.bloco("aco", a, 0, -0.055, b, 0.12, 0.01, { cor: 0x2e2a28, ocultas: FACES.pz });
  }
  if (alta) {
    for (const [a, b] of aberturas) if (a >= s0 && b <= s1) kit.bloco("lambri", a, PE_DIREITO_CORREDOR, -0.04, b, topoMadeira, 0.01, { ocultas: FACES.pz });
  }
  kit.bloco("concreto", s0, topoMadeira, -0.08, s1, y + 0.08, 0.2, { cor: COR.testeira, chanfro: 0.02 });
}

export function montarArquibancadas(kit) {
  modeloBanco(kit);

  /* Massa de concreto de cada laje, agrupada por zona. */
  for (const l of LAJES) {
    if (l.oculta) continue;
    kit.zona(`arq-${l.area}`);
    kit.bloco("concreto", l.x[0], l.base, l.z[0], l.x[1], l.y, l.z[1], { cor: l.degrau ? COR.degrau : COR.concreto, ocultas: l.base > 0 ? 0 : FACES.ny });
  }

  for (const a of ARQUIBANCADAS) {
    kit.zona(`arq-${a.id}`);
    noLado(kit, a.ref, () => {
      const aberturas = CORREDORES.filter((c) => c.lado === a.lado).map((c) => c.faixa);
      if (a.id === "leste") {
        const acessos = ESCADAS.filter((e) => e.lado === a.ref && !e.corredor).map((e) => e.s);
        for (const [p, q] of subtrairFaixas(a.s, acessos)) frente(kit, p, q, a.y, []);
      } else frente(kit, a.s[0], a.s[1], a.y, aberturas);
      /* Focinho claro em cada fileira. */
      for (const [p, q] of a.setores) for (let i = 0; i < a.fileiras; i += 1) {
        const y = a.y + (i + 1) * a.espelho, d = a.d0 + i * a.piso;
        kit.bloco("concreto", p, y - 0.04, d - 0.015, q, y + 0.005, d + 0.06, { cor: 0xc8ccd0 });
      }
    });
  }

  /* Frentes dos núcleos de escada a oeste. */
  kit.zona("arq-oeste");
  noLado(kit, LADOS.oeste, () => {
    for (const s of [-1, 1]) {
      const f = (p, q) => (s > 0 ? [p, q] : [-q, -p]);
      frente(kit, ...f(13.4, 15.8), GALERIA, []);
      frente(kit, ...f(17.8, PISO.z + 0.08), GALERIA, []);
      const [v0, v1] = f(15.8, 17.8);
      kit.bloco("concreto", v0, -0.2, 0, v1, 0, 0.6, { cor: COR.concreto, ocultas: FACES.ny });
      for (const [p, q] of [[v0, v0 + 0.015], [v1 - 0.015, v1]]) kit.bloco("concreto", p, 0, 0, q, GALERIA - 0.01, 5.8, { cor: 0xd6d2c8 });
      /* Corrimãos de parede ao longo do lance. */
      for (const k of [15.86, 17.74]) kit.haste("metal", [s * k, 0.95, 0.4], [s * k, GALERIA + 0.95, 5.8], 0.022, { cor: 0xc0c4c8 });
    }
  });

  for (const e of ESCADAS) {
    kit.zona("escadas");
    kit.em(e.pe[0], e.pe[1], e.pe[2], e.lado.giro, () => {
      const w = e.largura / 2;
      for (let i = 0; i < e.degraus; i += 1) {
        const y = (i + 1) * e.espelho, z = i * e.piso;
        /* Nos corredores, o último degrau já é a laje do patamar. */
        const fim = e.corredor && i === e.degraus - 1 ? z + e.piso / 2 : z + e.piso;
        kit.bloco("concreto", -w, -e.y, z, w, y, fim, { cor: COR.degrau, ocultas: FACES.ny | (i < e.degraus - 1 || e.corredor ? FACES.pz : 0) });
        kit.bloco("fosco", -w + 0.03, y - 0.02, z - 0.01, w - 0.03, y + 0.005, z + 0.05, { cor: e.corredor ? 0x8f8a80 : 0x3a3f46 });
      }
    });
  }

  for (const b of BANCOS) {
    kit.zona(`arq-${b.arq}`);
    kit.instancia("banco", ...b.posicao, b.giro);
  }

  kit.zona("grades");
  for (const g of GRADES) {
    const curto = Math.hypot(g.b[0] - g.a[0], g.b[2] - g.a[2]) < 0.4;
    if (curto) {
      kit.haste("aco", [g.a[0], g.a[1] + g.altura, g.a[2]], [g.b[0], g.b[1] + g.altura, g.b[2]], 0.028, { cor: COR.grade });
      kit.marcarGrade(g.a, g.b, g.altura);
      continue;
    }
    guardaCorpo(kit, g.a, g.b, { altura: g.altura, cor: COR.grade });
  }

  /* Corredores sob as arquibancadas. */
  kit.zona("corredores");
  for (const c of CORREDORES) {
    noLado(kit, LADOS[c.lado], () => {
      const [a, b] = c.faixa;
      const h = PE_DIREITO_CORREDOR;
      kit.bloco("concreto", a, -0.2, 0, b, 0, c.fundo, { cor: 0x8c8f94, ocultas: FACES.ny });
      kit.bloco("concreto", a, h - 0.02, 0, b, h, c.fundo, { cor: 0xe0e0dc });
      for (const [p, q] of [[a, a + 0.02], [b - 0.02, b]]) {
        kit.bloco("concreto", p, 0, 0, q, h, c.fundo, { cor: 0xd6d2c8 });
        kit.bloco("aco", p - 0.01, 0, 0, q + 0.01, 0.12, c.fundo, { cor: 0x2e2a28 });
      }
      /* Portal de madeira escura. */
      kit.bloco("lambri", a - 0.15, 0, -0.1, a + 0.02, h, 0.05, { cor: COR.madeiraEscura, chanfro: 0.015 });
      kit.bloco("lambri", b - 0.02, 0, -0.1, b + 0.15, h, 0.05, { cor: COR.madeiraEscura, chanfro: 0.015 });
      kit.bloco("lambri", a - 0.15, h - 0.12, -0.1, b + 0.15, h + 0.05, 0.05, { cor: COR.madeiraEscura, chanfro: 0.015 });
      for (let d = 1.5; d < c.fundo - 0.5; d += 2.5) kit.bloco("brilho", c.s - 0.5, h - 0.05, d - 0.12, c.s + 0.5, h - 0.02, d + 0.12, { cor: 0x9a9080 });
    });
  }
}
