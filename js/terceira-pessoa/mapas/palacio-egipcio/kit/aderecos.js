import { SALAS, TERRACO_Y } from "../layout/layout-palacio.js";
import { CORES } from "../materiais/materiais.js";

const salaPorId = Object.fromEntries(SALAS.map((s) => [s.id, s]));

/** Mobiliário e objetos de um palácio do Reino Novo. Cada peça olha para +Z. */

function pernas(kit, x, z, y, dx, dz) {
  for (const sx of [-dx, dx]) for (const sz of [-dz, dz]) {
    kit.cilindro("madeira", x + sx, y / 2, z + sz, 0.035, y, { cor: CORES.madeira, lados: 6 });
  }
}

export function montarMovel(kit, m) {
  const y = m.sala === "terraco" ? TERRACO_Y : (salaPorId[m.sala]?.y ?? 0);
  kit.em(m.x, y, m.z, m.giro, () => {
    switch (m.tipo) {
      case "banco":
        kit.bloco("madeira", -0.7, 0.38, -0.22, 0.7, 0.46, 0.22, { cor: CORES.madeira, chanfro: 0.02 });
        pernas(kit, 0, 0, 0.38, 0.55, 0.16);
        break;
      case "cadeira":
        kit.bloco("madeira", -0.24, 0.4, -0.22, 0.24, 0.48, 0.22, { cor: CORES.madeira, chanfro: 0.02 });
        kit.bloco("madeira", -0.24, 0.48, -0.24, 0.24, 0.88, -0.16, { cor: CORES.madeira });
        pernas(kit, 0, 0, 0.4, 0.18, 0.16);
        break;
      case "mesa":
        kit.bloco("madeira", -0.7, 0.72, -0.35, 0.7, 0.82, 0.35, { cor: CORES.madeira, chanfro: 0.02 });
        pernas(kit, 0, 0, 0.72, 0.55, 0.24);
        kit.cilindro("calcario", 0, 0.9, 0, 0.16, 0.12, { cor: CORES.arenito, lados: 10 });
        break;
      case "bau":
        kit.bloco("madeira", -0.5, 0, -0.26, 0.5, 0.52, 0.26, { cor: CORES.madeira, chanfro: 0.03 });
        kit.bloco("bronze", -0.08, 0.28, 0.26, 0.08, 0.38, 0.32, { cor: CORES.ouro });
        break;
      case "cama":
        kit.bloco("madeira", -1.0, 0.22, -0.55, 1.0, 0.38, 0.55, { cor: CORES.madeira, chanfro: 0.02 });
        kit.bloco("linho", -0.95, 0.38, -0.5, 0.95, 0.5, 0.5, { cor: CORES.linho });
        kit.bloco("madeira", -1.0, 0.38, -0.62, 1.0, 0.72, -0.5, { cor: CORES.madeira });
        kit.cilindro("calcario", -0.7, 0.56, -0.42, 0.12, 0.1, { cor: CORES.arenito, lados: 8 });
        break;
      case "jarro":
        kit.cilindro("adobe", 0, 0.35, 0, 0.16, 0.7, { cor: 0xb5653a, lados: 10, topo: 0.7 });
        kit.cilindro("adobe", 0, 0.74, 0, 0.1, 0.12, { cor: 0xb5653a, lados: 8 });
        break;
      case "jarros":
        for (const [dx, dz] of [[-0.35, 0], [0.3, 0.1], [0, -0.28]]) {
          kit.cilindro("adobe", dx, 0.4, dz, 0.18, 0.8, { cor: 0xb5653a, lados: 10, topo: 0.65 });
        }
        break;
      case "braseiro":
        kit.cilindro("bronze", 0, 0.45, 0, 0.22, 0.9, { cor: CORES.ouro, lados: 8, topo: 1.3 });
        kit.cilindro("brilho", 0, 0.95, 0, 0.16, 0.12, { cor: 0xffaa55, lados: 8 });
        break;
      case "bacia":
        kit.cilindro("calcario", 0, 0.28, 0, 0.62, 0.56, { cor: CORES.arenito, lados: 14, topo: 1.05 });
        kit.cilindro("agua", 0, 0.5, 0, 0.5, 0.08, { cor: 0x88c0c4, lados: 14 });
        break;
      case "esteira":
        kit.bloco("linho", -2.3, 0.01, -4.1, 2.3, 0.04, 4.1, { cor: CORES.linho });
        break;
      case "lampada":
        kit.cilindro("bronze", 0, 0.5, 0, 0.05, 1.0, { cor: CORES.ouro, lados: 6 });
        kit.cilindro("brilho", 0, 1.08, 0, 0.1, 0.12, { cor: 0xffcc77, lados: 8 });
        break;
      case "estrado":
        kit.bloco("calcario", -2.1, 0, -1.3, 2.1, 0.42, 1.3, { cor: CORES.arenito, chanfro: 0.03 });
        break;
      case "trono":
        kit.bloco("madeira", -0.55, 0.42, -0.4, 0.55, 0.55, 0.4, { cor: CORES.ouro, chanfro: 0.02 });
        kit.bloco("ouro", -0.55, 0.55, -0.42, 0.55, 1.55, -0.28, { cor: CORES.ouro });
        kit.bloco("ouro", -0.62, 0.55, -0.4, -0.5, 0.95, 0.4, { cor: CORES.ouro });
        kit.bloco("ouro", 0.5, 0.55, -0.4, 0.62, 0.95, 0.4, { cor: CORES.ouro });
        break;
      case "lanceiro":
        kit.bloco("madeira", -0.18, 0, -0.12, 0.18, 0.2, 0.12, { cor: CORES.madeira });
        for (const dx of [-0.08, 0.08]) kit.haste("madeira", [dx, 0.2, 0], [dx, 2.15, 0], 0.02, { cor: CORES.madeira });
        break;
      case "laje":
        kit.bloco("calcario", -0.9, 0, -0.6, 0.9, 0.18, 0.6, { cor: CORES.arenito, chanfro: 0.02 });
        kit.bloco("calcario", -0.12, 0.02, -0.12, 0.12, 0.08, 0.12, { cor: 0x888070 });
        break;
      case "estela":
        kit.bloco("calcario", -0.35, 0, -0.1, 0.35, 1.8, 0.1, { cor: CORES.arenito, chanfro: 0.02 });
        kit.bloco("ouro", -0.22, 1.15, 0.1, 0.22, 1.45, 0.12, { cor: CORES.ouro });
        break;
      case "forno":
        kit.bloco("adobe", -0.6, 0, -0.55, 0.6, 1.15, 0.55, { cor: CORES.adobe, chanfro: 0.04 });
        kit.bloco("brilho", -0.22, 0.2, 0.5, 0.22, 0.55, 0.58, { cor: 0xff7733 });
        break;
      case "moinho":
        kit.cilindro("calcario", 0, 0.18, 0, 0.4, 0.36, { cor: CORES.arenito, lados: 12 });
        kit.cilindro("calcario", 0, 0.42, 0, 0.28, 0.16, { cor: 0xcfc4b0, lados: 10 });
        break;
      case "selo":
        kit.cilindro("ouro", 0, 0.78, 0, 0.08, 0.06, { cor: CORES.ouro, lados: 10 });
        break;
      case "cesto":
        kit.cilindro("linho", 0, 0.32, 0, 0.4, 0.64, { cor: CORES.linho, lados: 10, topo: 1.1 });
        break;
      case "naos":
        kit.bloco("calcario", -0.8, 0, -0.55, 0.8, 2.1, 0.55, { cor: CORES.arenito, chanfro: 0.03 });
        kit.bloco("ouro", -0.35, 0.4, 0.5, 0.35, 1.5, 0.58, { cor: CORES.ouro });
        break;
      case "palmeira":
        kit.cilindro("madeira", 0, 2.4, 0, 0.18, 4.8, { cor: 0x6a4a28, lados: 8, topo: 0.7 });
        for (let i = 0; i < 7; i += 1) {
          const a = (i / 7) * Math.PI * 2;
          kit.bloco("folha", Math.cos(a) * 0.2, 4.7, Math.sin(a) * 0.2, Math.cos(a) * 1.8, 4.85, Math.sin(a) * 1.8, { cor: CORES.folha });
        }
        break;
      default:
        break;
    }
  });
}
