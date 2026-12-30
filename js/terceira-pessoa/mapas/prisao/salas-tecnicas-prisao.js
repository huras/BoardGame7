import { ALTURA_ESTUDO, ALTURA_SERVICO, BLOCOS, PISO, SALA } from "./layout-prisao.js";
import { LEITURAS } from "./aparelhos-prisao.js";

const CORES = {
  fogo: { luz: "calorFraco", placa: "#ff8a4a" },
  eletricidade: { luz: "ambar", placa: "#ffe04a" },
  forca: { luz: "vermelho", placa: "#ff5a5a" },
  teleporte: { luz: "roxo", placa: "#c08aff" },
};

function centro(s) {
  return { x: (s.x[0] + s.x[1]) / 2, z: (s.z[0] + s.z[1]) / 2 };
}

function estudo(o, bloco) {
  const { m, lote, brilho, bloco: solido, placa } = o;
  const s = SALA[`estudo-${bloco.id}`];
  const c = centro(s);
  const y = PISO.estudo;
  const cor = CORES[bloco.id];
  o.luminaria(c.x, c.z, 2.2, 0, o.m.luzLab, y + ALTURA_ESTUDO);
  /* Piso de observação: o vão de vidro olha a cela ao lado. */
  const paraCela = bloco.lado < 0 ? s.x[1] - 0.7 : s.x[0] + 0.7;
  brilho.caixa(m.vidroCela, paraCela, y + 0.03, c.z, 1.1, 0.04, 4.2);
  solido(m.grafite, c.x, y + 0.55, c.z + 2.4, 3.2, 1.1, 0.8);
  lote.caixa(m.acoClaro, c.x, y + 1.12, c.z + 2.4, 3.3, 0.05, 0.9);
  brilho.caixa(m[cor.luz], c.x, y + 1.55, c.z + 2.05, 1.6, 0.7, 0.04);
  for (let k = -2; k <= 2; k += 1) {
    lote.caixa(m.grafite, c.x + k * 0.7, y + 1.28, c.z + 2.35, 0.5, 0.28, 0.04);
  }
  placa(`ESTUDO · ${bloco.id.toUpperCase()}\n${LEITURAS[bloco.id].integro}`, c.x, y + 2.5, s.z[0] + 0.2, 0, 3.6, 0.7, { cor: cor.placa, fonte: "800 72px Arial, sans-serif" });
}

function manutencao(o, bloco) {
  const { m, lote, brilho, bloco: solido, placa } = o;
  const s = SALA[`manutencao-${bloco.id}`];
  const c = centro(s);
  const y = PISO.servico;
  const cor = CORES[bloco.id];
  o.luminaria(c.x, c.z, 2.2, 0, o.m.luzLab, y + ALTURA_SERVICO);
  lote.caixa(m.grafite, c.x, y + 3.3, c.z, 0.2, 0.12, 8);
  if (bloco.id === "fogo") {
    for (const dx of [-2.2, 0, 2.2]) {
      solido(m.acoClaro, c.x + dx, y + 1.2, c.z - 2.2, 1.4, 2.4, 1.4);
      lote.cilindro(m.cromo, c.x + dx, y + 2.6, c.z - 2.2, 0.28, 0.5);
      brilho.caixa(m.frio, c.x + dx, y + 1.4, c.z - 1.48, 0.8, 0.12, 0.04);
    }
  } else if (bloco.id === "eletricidade") {
    for (const dx of [-2.4, 0, 2.4]) {
      solido(m.cobre, c.x + dx, y + 1.3, c.z - 2.1, 1.1, 2.6, 1.1);
      for (let k = 0; k < 4; k += 1) lote.cilindro(m.ceramica, c.x + dx, y + 0.4 + k * 0.45, c.z - 1.5, 0.16, 0.18);
    }
  } else if (bloco.id === "forca") {
    solido(m.amarelo, c.x - 1.8, y + 1.1, c.z - 2, 2.2, 2.2, 1.6);
    solido(m.amarelo, c.x + 1.8, y + 1.1, c.z - 2, 2.2, 2.2, 1.6);
    lote.tubo(m.cromo, [c.x - 1.8, y + 2.3, c.z - 2], [c.x + 1.8, y + 2.3, c.z - 2], 0.1);
    brilho.caixa(m.vermelho, c.x, y + 2.5, c.z - 2, 1.2, 0.08, 0.08);
  } else {
    for (let k = 0; k < 6; k += 1) {
      const a = (k / 6) * Math.PI * 2;
      lote.cilindro(m.aco, c.x + Math.cos(a) * 2.4, y + 1.4, c.z + Math.sin(a) * 2.4, 0.22, 2.8);
      brilho.caixa(m.roxo, c.x + Math.cos(a) * 2.4, y + 2.9, c.z + Math.sin(a) * 2.4, 0.3, 0.12, 0.3);
    }
  }
  solido(m.grafite, c.x, y + 0.7, c.z + 2.6, 1.6, 1.4, 0.7);
  brilho.caixa(m[cor.luz], c.x, y + 1.15, c.z + 2.22, 0.9, 0.45, 0.04);
  placa(`MANUTENÇÃO · ${bloco.id.toUpperCase()}\nPAINEL DE SABOTAGEM`, c.x, y + 2.6, s.z[1] - 0.2, Math.PI, 3.8, 0.7, { cor: cor.placa, fonte: "800 72px Arial, sans-serif" });
}

/** Salas de estudo e manutenção de cada aparelho de contenção. */
export function montarSalasTecnicas(o) {
  for (const b of BLOCOS) {
    estudo(o, b);
    manutencao(o, b);
  }
}
