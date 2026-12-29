import { andaime, blocoObra, braseiro, caixote, mastro, ponte, tapete } from "../kit/aderecos.js";
import { ameias, beira, cupula, torre } from "../kit/arquitetura.js";
import * as F from "../kit/formas.js";
import { APOIOS, CHECKPOINTS, FACHADA, PLATAFORMAS } from "../layout/layout-fuga.js";
import { CORES } from "../materiais/materiais-fuga.js";
import { passagens } from "./contexto.js";

function saliencia(c, a, fundo = 1) {
  const { lote, m, col } = c;
  const x1 = a.x[1];
  const [z0, z1] = a.z;
  const y = a.topo;
  lote.bloco(m.arenito, CORES.pedra, FACHADA.x, y - fundo, z0, x1, y - 0.1, z1);
  lote.bloco(m.arenito, CORES.pedraClara, FACHADA.x, y - 0.1, z0, x1, y, z1, { oclusao: 0.3 });
  lote.bloco(m.ouro, CORES.ouro, x1, y - 0.5, z0, x1 + 0.06, y - 0.35, z1);
  for (let z = z0 + 0.8; z < z1 - 0.4; z += 1.6) {
    lote.barra(m.arenito, CORES.pedraEscura, [FACHADA.x, y - fundo - 2.2, z], [x1 - 0.4, y - fundo, z], 0.4);
  }
  // Guarda-corpo do lado de fora.
  lote.bloco(m.arenito, CORES.pedra, x1 - 0.3, y, z0 + 0.4, x1, y + 0.7, z1 - 0.4);
  col.bloco(FACHADA.x, y - fundo, z0, x1, y, z1);
  col.bloco(x1 - 0.3, y, z0 + 0.4, x1, y + 0.7, z1 - 0.4);
}

function fachada(c) {
  const { lote, m, col, sorteio } = c;
  const { x, z, topo } = FACHADA;
  // Recua para não invadir o arco de entrada da antessala.
  const z0 = z[0] + 1.5;
  const z1 = z[1];
  lote.bloco(m.arenito, CORES.pedra, x - 24, 0, z0, x, topo, z1);
  col.bloco(x - 24, 0, z0, x, topo, z1);
  lote.bloco(m.arenito, CORES.pedraClara, x - 24.3, topo - 0.6, z0 - 0.3, x + 0.4, topo, z1 + 0.3);
  ameias(c, x - 24, x, z0, z1, topo);
  for (const y of [12, 19, 34]) lote.bloco(m.arenito, CORES.pedraEscura, x, y, z0, x + 0.25, y + 0.5, z1);

  lote.em(x, 0, (z0 + z1) / 2, Math.PI / 2, () => {
    const comp = z1 - z0;
    for (let px = -comp / 2 + 3; px < comp / 2 - 2; px += 6) {
      lote.caixa(m.arenito, CORES.pedraClara, px - 3, topo / 2, 0.2, 0.8, topo, 0.4);
      for (const y of [14, 23, 29.5]) {
        lote.geo(m.liso, CORES.janela, F.janelaArco(), px, y, 0.03, { escala: [1.6, 1.8, 1], oclusao: 0 });
        lote.geo(m.arenito, CORES.pedraClara, F.molduraArco(0.8, 0.2, 0.2), px, y + 1.8, 0.08);
        lote.caixa(m.arenito, CORES.pedraClara, px, y - 0.1, 0.15, 2.2, 0.2, 0.3);
      }
      if (sorteio() < 0.5) lote.caixa(m.tecido, CORES.vermelho, px + 1.6, 31, 0.08, 0.8, 4, 0.05);
    }
  });

  // Face sul, a que se vê dos telhados.
  for (let px = x - 21; px < x - 2; px += 5) {
    lote.caixa(m.arenito, CORES.pedraClara, px - 2.5, topo / 2, z1 + 0.2, 0.8, topo, 0.4);
    for (const y of [14, 23, 30]) {
      lote.geo(m.liso, CORES.janela, F.janelaArco(), px, y, z1 + 0.03, { escala: [1.6, 1.8, 1], oclusao: 0 });
      lote.geo(m.arenito, CORES.pedraClara, F.molduraArco(0.8, 0.2, 0.2), px, y + 1.8, z1 + 0.08);
      lote.caixa(m.arenito, CORES.pedraClara, px, y - 0.1, z1 + 0.15, 2.2, 0.2, 0.3);
    }
    lote.caixa(m.tecido, CORES.vermelho, px + 1.7, 28, z1 + 0.08, 0.9, 5, 0.05);
  }

  // Trecho em obras: reboco faltando e andaimes decorativos.
  for (const [zz, yy] of [[z1 - 12, 26], [z1 - 40, 31], [z0 + 20, 34.5]]) {
    lote.caixa(m.reboco, CORES.adobe[2], x + 0.03, yy, zz, 0.06, 3, 5);
  }
  cupula(c, x - 12, topo, z1 - 20, 7, { cor: CORES.turquesa, tambor: CORES.pedraClara });
  cupula(c, x - 12, topo, z0 + 22, 5, { cor: CORES.ouro, tambor: CORES.pedraClara });
  torre(c, x - 4, topo, z1 - 4, 6, 8, CORES.pedra);
}

/** Andaimes e saliências ao longo da fachada do palácio. */
export function montarAndaimes(c) {
  const { lote, m } = c;
  const fino = c.fino;
  fachada(c);

  for (const a of APOIOS) {
    if (a.secao !== "andaimes") continue;
    const p = passagens(a.id);
    if (a.tipo === "andaime") {
      andaime(c, a, 0);
      // Amarração na fachada.
      for (const zz of [a.z[0] + 0.3, a.z[1] - 0.3]) lote.barra(m.madeira, CORES.madeiraEscura, [FACHADA.x, a.topo - 0.4, zz], [a.x[0], a.topo - 0.4, zz], 0.14);
      if (a.id === "a2" || a.id === "a5") caixote(c, a.x[1] - 0.7, a.topo, (a.z[0] + a.z[1]) / 2, 0.7);
    } else if (a.tipo === "viga") {
      ponte(c, a, { viga: true });
    } else if (a.tipo === "saliencia") {
      // A borda agarrável precisa de face inteira até o piso de baixo.
      saliencia(c, a, p.sul?.mecanica === "borda" ? 2.6 : 1);
      if (a.id === "s1" || a.id === "s5") c.chamas.push(braseiro(c, FACHADA.x + 0.5, a.topo, (a.z[0] + a.z[1]) / 2));
    }
    if (p.norte?.mecanica === "pulo") beira(fino, a.x, a.z, a.topo, "n");
    if (p.sul?.mecanica === "pulo") beira(fino, a.x, a.z, a.topo, "s");
    if (a.tipo !== "viga" && p.norte) {
      const bx = a.x[1] - 0.2;
      const bz = a.z[0] + 0.3;
      mastro(c, bx, a.topo, bz, 2.8);
      c.panos.push({ posicao: [bx, a.topo + 2.7, bz], largura: 1.1, altura: 0.6, cor: CORES.ocre, giro: 0.5 });
    }
  }

  // Pátio interno abaixo dos andaimes.
  const [z0, z1] = FACHADA.z;
  lote.bloco(m.arenito, CORES.pedraEscura, FACHADA.x, -0.1, z0, 40, 0.05, z1);
  lote.bloco(m.arenito, CORES.pedra, 36, 0, z0, 40, 18, z1);
  ameias(c, 36, 40, z0, z1, 18);
  for (let z = z1 - 8; z > z0 + 4; z -= 11) {
    blocoObra(c, 12 + ((z * 7) % 5), 0, z, 2.4, 1.4, 1.8, z, false);
    andaime(c, { x: [20, 24], z: [z - 3, z + 1], topo: 6 + (Math.abs(z) % 5) }, 0, { solido: false });
  }

  // Estrutura fixa do guincho.
  const g = PLATAFORMAS.find((q) => q.id === "guincho");
  const [gx, , gz] = g.de;
  const topoG = g.ate[1] + 4.5;
  for (const s of [-1, 1]) {
    const px = gx + s * 2.1;
    lote.caixa(m.madeira, CORES.madeiraEscura, px, topoG / 2, gz, 0.3, topoG, 0.3);
    for (let y = 4; y < topoG; y += 4) lote.barra(m.madeira, CORES.madeira, [px, y, gz], [px, y + 3, gz + 1.6], 0.12);
  }
  lote.caixa(m.madeira, CORES.madeiraEscura, gx, topoG, gz, 5, 0.35, 0.4);
  lote.cilindro(m.madeira, CORES.madeiraClara, gx, topoG - 0.4, gz, 0.35, 0.2, { giro: [Math.PI / 2, 0, 0] });

  for (const cp of CHECKPOINTS) {
    const a = APOIOS.find((q) => q.id === cp.apoio);
    if (a?.secao !== "andaimes") continue;
    const [x, y, z] = cp.posicao;
    tapete(fino, x - 0.9, x + 0.9, z - 0.9, z + 0.9, y, CORES.azul, CORES.ouro);
  }
}
