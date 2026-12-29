import { andaime, blocoObra, braseiro, caixote, mastro, tapete } from "../kit/aderecos.js";
import { ameias, arcada, beira, coluna, escada, mureta, torre } from "../kit/arquitetura.js";
import { CHECKPOINTS, ESCADAS, apoioPorId } from "../layout/layout-fuga.js";
import { CORES } from "../materiais/materiais-fuga.js";

function terraco(c, a) {
  const { lote, m, col } = c;
  const [x0, x1] = a.x;
  const [z0, z1] = a.z;
  lote.bloco(m.arenito, CORES.pedra, x0, 0, z0, x1, a.topo - 0.1, z1);
  lote.bloco(m.arenito, CORES.pedraClara, x0, a.topo - 0.1, z0, x1, a.topo, z1, { oclusao: 0.3 });
  lote.bloco(m.arenito, CORES.pedraEscura, x0 - 0.1, a.topo - 0.6, z0 - 0.1, x1 + 0.1, a.topo - 0.3, z1 + 0.1);
  col.bloco(x0, 0, z0, x1, a.topo, z1);
  for (const x of [x0 + 0.2, x1 - 0.2]) mureta(c, [x, z0], [x, z1], a.topo, { altura: 0.8, espessura: 0.4, cor: CORES.pedra });
}

/** Escadaria do palácio em obras. */
export function montarEscadaria(c) {
  const { lote, m, col } = c;
  const fino = c.fino;
  const e0 = apoioPorId("e0");
  const e1 = apoioPorId("e1");
  const e2 = apoioPorId("e2");
  for (const a of [e0, e1, e2]) terraco(c, a);
  beira(fino, e0.x, e0.z, e0.topo, "s");
  beira(fino, [-1, 3], e2.z, e2.topo, "n");
  mureta(c, [e2.x[0] + 0.4, e2.z[0] + 0.2], [e2.x[1] - 0.4, e2.z[0] + 0.2], e2.topo, { altura: 0.8, espessura: 0.4, cor: CORES.pedra, aberturas: [[-1.3, 3.3]] });

  for (const [i, e] of ESCADAS.entries()) {
    escada(c, e);
    // Muretas laterais inclinadas.
    for (const s of [-1, 1]) {
      const x = s < 0 ? e.x[0] - 0.3 : e.x[1] + 0.3;
      lote.bloco(m.arenito, CORES.pedraEscura, x - 0.3, 0, e.z[0], x + 0.3, e.y0, e.z[1]);
      const n = 8;
      for (let j = 0; j < n; j += 1) {
        const zs = e.z[1] - ((e.z[1] - e.z[0]) / n) * j;
        const zn = zs - (e.z[1] - e.z[0]) / n;
        const topo = e.y0 + ((e.y1 - e.y0) / n) * (j + 1) + 0.8;
        lote.bloco(m.arenito, CORES.pedra, x - 0.3, e.y0, zn, x + 0.3, topo, zs);
        col.bloco(x - 0.3, e.y0, zn, x + 0.3, topo, zs);
      }
      col.bloco(x - 0.3, 0, e.z[0], x + 0.3, e.y0, e.z[1]);
    }
    // Blocos de obra fechando parte do lance.
    const lado = i ? 1 : -1;
    const zb = (e.z[0] + e.z[1]) / 2;
    const yb = (e.y0 + e.y1) / 2;
    blocoObra(c, lado * 2.6, yb - 0.5, zb, 2.4, 1.6, 1.6);
    blocoObra(c, lado * 2.8, yb + 1.1, zb, 1.2, 0.7, 1, 0.2, false);
    caixote(c, -lado * 3.2, yb + 0.75, zb - 2.2, 0.9);
  }

  // Andaimes de obra dos dois lados da escadaria.
  for (const s of [-1, 1]) {
    for (const e of ESCADAS) {
      const x = s < 0 ? [-8.5, -5.2] : [5.2, 8.5];
      andaime(c, { x, z: [e.z[0] + 0.5, e.z[1] - 0.5], topo: e.y1 + 1.5 }, 0, { solido: false });
      andaime(c, { x, z: [e.z[0] + 0.5, e.z[1] - 0.5], topo: e.y0 - 1 }, e.y0 - 1.3, { solido: false, guarda: false });
    }
  }

  // Portal de entrada da obra.
  for (const s of [-1, 1]) {
    coluna(c, s * 5, e0.topo, e0.z[0] + 0.8, 5, 0.4, { mat: m.arenito, cor: CORES.pedraClara });
    mastro(c, s * 5, e0.topo + 5.2, e0.z[0] + 0.8, 2.5);
    c.panos.push({ posicao: [s * 5, e0.topo + 7.6, e0.z[0] + 0.8], largura: 1.6, altura: 0.9, cor: CORES.vermelho, giro: 0.4 });
  }
  blocoObra(c, -3.8, e0.topo, e0.z[1] - 1.5, 1.6, 0.9, 1.2, 0.3);
  blocoObra(c, 3.5, e1.topo, (e1.z[0] + e1.z[1]) / 2, 1.4, 1, 1.2);
  caixote(c, -3.6, e1.topo, (e1.z[0] + e1.z[1]) / 2, 0.9, 0.4);

  // Muralha do palácio ao fundo da escadaria, com um portão fechado.
  const zm = e2.z[0];
  lote.bloco(m.arenito, CORES.pedra, 6, 0, zm - 3, 40, 24, zm);
  ameias(c, 6, 40, zm - 3, zm, 24);
  arcada(c, 14, 0, zm + 0.5, 0, { largura: 8, altura: 12, vao: 4.5, mola: 6, solido: false });
  lote.caixa(m.madeira, CORES.madeiraEscura, 14, 4, zm + 0.1, 4.5, 8.4, 0.2);
  lote.bloco(m.arenito, CORES.pedra, -40, 0, zm - 3, -6, 24, zm);
  ameias(c, -40, -6, zm - 3, zm, 24);
  for (const x of [21, 40, -40]) torre(c, x, 0, zm - 1.5, 5, 28, CORES.pedra);
  for (let x = 27; x < 38; x += 6) lote.caixa(m.tecido, CORES.azul, x, 16, zm + 0.05, 1.4, 6, 0.08);
  for (let x = -36; x < -28; x += 6) lote.caixa(m.tecido, CORES.azul, x, 16, zm + 0.05, 1.4, 6, 0.08);

  // Braseiros marcando a saída para os andaimes.
  for (const x of [-1.9, 3.9]) c.chamas.push(braseiro(c, x, e2.topo, e2.z[0] + 0.9));

  // Andaime decorativo sobre o terraço de cima.
  blocoObra(c, -4, e2.topo, e2.z[1] - 1.6, 1.8, 1, 1.2, -0.2);
  for (const cp of CHECKPOINTS) {
    if (cp.apoio !== "e0" && cp.apoio !== "e2") continue;
    const [x, y, z] = cp.posicao;
    tapete(fino, x - 1, x + 1, z - 1, z + 1, y, CORES.azul, CORES.ouro);
  }
}
