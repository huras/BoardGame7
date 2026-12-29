import { braseiro, caixote, mastro, palmeira, ponte, tapete, toldoApoio, toldoParede, vaso } from "../kit/aderecos.js";
import { beira, casaAdobe, mureta, torre } from "../kit/arquitetura.js";
import { APOIOS, CHECKPOINTS } from "../layout/layout-fuga.js";
import { CORES } from "../materiais/materiais-fuga.js";
import { passagens } from "./contexto.js";

const TECIDOS = [CORES.vermelho, CORES.azul, CORES.turquesa, CORES.ocre];

/** Telhados da cidade baixa e as casas vizinhas que emolduram a rota. */
export function montarTelhados(c) {
  const { lote, m, col, sorteio } = c;
  const fino = c.fino;
  const casas = APOIOS.filter((a) => a.secao === "telhados");

  casas.forEach((a, i) => {
    const p = passagens(a.id);
    if (a.tipo === "ponte") return ponte(c, a);
    if (a.tipo === "toldo") {
      toldoApoio(c, a);
      beira(fino, a.x, a.z, a.topo, "n");
      beira(fino, a.x, a.z, a.topo, "s");
      return;
    }
    casaAdobe(c, a);
    const [x0, x1] = a.x;
    const [z0, z1] = a.z;
    const y = a.topo;
    const cor = CORES.adobe[a.tom % 4];
    const e = 0.125;
    mureta(c, [x0 + e, z0], [x0 + e, z1], y, { cor });
    mureta(c, [x1 - e, z0], [x1 - e, z1], y, { cor });
    if (p.sul?.mecanica !== "borda") mureta(c, [x0 + 0.25, z1 - e], [x1 - 0.25, z1 - e], y, { cor, aberturas: p.sul ? [p.sul.faixa] : [] });
    if (p.norte?.mecanica !== "borda") mureta(c, [x0 + 0.25, z0 + e], [x1 - 0.25, z0 + e], y, { cor, aberturas: p.norte ? [p.norte.faixa] : [] });
    if (p.norte?.mecanica === "pulo") beira(fino, p.norte.faixa.map((v, j) => v + (j ? -0.3 : 0.3)), a.z, y, "n");
    if (p.sul?.mecanica === "pulo") beira(fino, p.sul.faixa.map((v, j) => v + (j ? -0.3 : 0.3)), a.z, y, "s");

    // Adereços encostados nas laterais, fora do caminho.
    const lado = i % 2 ? x0 + 0.9 : x1 - 0.9;
    const zm = (z0 + z1) / 2;
    caixote(c, lado, y, zm + 1.5, 0.8, sorteio() * 0.4);
    vaso(fino, lado, y, zm - 1.2, 1.1);
    vaso(fino, lado + (i % 2 ? 0.1 : -0.1), y, zm - 2, 0.8, 0x9a5a3a);
    const outro = i % 2 ? x1 - 1.2 : x0 + 1.2;
    tapete(fino, outro - 0.7, outro + 0.7, zm - 1.2, zm + 1.2, y, TECIDOS[i % 4]);
    if (i % 3 === 1 && p.sul?.mecanica !== "borda") {
      // Casinha de acesso ao telhado, encostada na lateral.
      const cx = i % 2 ? x1 - 1.1 : x0 + 1.1;
      const cz = zm + 2.4;
      lote.caixa(m.reboco, cor, cx, y + 0.6, cz, 1.4, 1.2, 1.4);
      lote.caixa(m.reboco, CORES.pedraClara, cx, y + 1.25, cz, 1.6, 0.12, 1.6);
      col.caixa(cx, y + 0.65, cz, 1.4, 1.3, 1.4);
    }

    // Estandarte marcando a saída.
    if (p.norte && (p.norte.mecanica === "pulo" || p.norte.mecanica === "borda")) {
      const bx = x0 + 0.5;
      mastro(c, bx, y, z0 + 0.6);
      c.panos.push({ posicao: [bx, y + 3.1, z0 + 0.6], largura: 1.3, altura: 0.7, cor: TECIDOS[i % 4], giro: 0.3 });
    }
    toldoParede(fino, x1, 3.2, zm, Math.PI / 2, 2.6, TECIDOS[(i + 1) % 4]);
    toldoParede(fino, x0, 3.2, zm - 1, -Math.PI / 2, 2.4, TECIDOS[(i + 2) % 4]);
  });

  // Vizinhas: mais baixas que a rota e sem colisão, para não virarem atalho.
  const fim = casas.at(-1).z[0];
  for (let z = 14; z > fim; ) {
    const comp = 7 + sorteio() * 4;
    const ref = casas.reduce((melhor, a) => (Math.abs((a.z[0] + a.z[1]) / 2 - z) < Math.abs((melhor.z[0] + melhor.z[1]) / 2 - z) ? a : melhor));
    for (const lado of [-1, 1]) {
      const largura = 7 + sorteio() * 4;
      const xi = lado * (11 + sorteio() * 2);
      const x = lado > 0 ? [xi, xi + largura] : [xi - largura, xi];
      const topo = Math.max(4, ref.topo - 2.5 - sorteio() * 2.5);
      casaAdobe(c, { x, z: [z - comp, z], topo, tom: Math.floor(sorteio() * 4), solido: false, detalhe: false });
      for (const [a, b] of [[[x[0] + 0.12, z - comp], [x[0] + 0.12, z]], [[x[1] - 0.12, z - comp], [x[1] - 0.12, z]], [[x[0], z - 0.12], [x[1], z - 0.12]], [[x[0], z - comp + 0.12], [x[1], z - comp + 0.12]]]) {
        mureta(fino, a, b, topo, { solido: false, cor: CORES.adobe[1] });
      }
      const cx = (x[0] + x[1]) / 2;
      lote.caixa(m.reboco, CORES.adobe[2], cx, topo + 0.5, z - comp / 2, 1.4, 1, 1.4);
      if (sorteio() < 0.4) tapete(fino, cx - 2.5, cx - 1, z - comp / 2 - 1, z - comp / 2 + 1, topo, TECIDOS[Math.floor(sorteio() * 4)]);
      if (sorteio() < 0.3) palmeira(c, lado * 9.3, 0, z - comp / 2, 5 + sorteio() * 1.5);
    }
    z -= comp + 1.5 + sorteio() * 1.5;
  }

  // Torre com bandeira atrás da largada.
  torre(c, -6, 0, 22, 6, 18);
  mastro(c, -6, 18.2, 22, 4);
  c.panos.push({ posicao: [-6, 22, 22], largura: 2.4, altura: 1.2, cor: CORES.vermelho, giro: 0.2 });
  for (const x of [-16, 4, 16]) casaAdobe(c, { x: [x - 4.5, x + 4.5], z: [11, 18], topo: 6, tom: 3, solido: false, detalhe: false });

  for (const cp of CHECKPOINTS) {
    const a = casas.find((q) => q.id === cp.apoio);
    if (!a) continue;
    const [x, y, z] = cp.posicao;
    tapete(fino, x - 1, x + 1, z - 1, z + 1, y, CORES.azul, CORES.ouro);
    if (a.id !== "t1") c.chamas.push(braseiro(c, a.x[1] - 0.8, y, a.z[0] + 1));
  }
}
