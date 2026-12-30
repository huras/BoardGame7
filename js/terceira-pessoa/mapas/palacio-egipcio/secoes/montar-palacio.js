import { medirEscada } from "../../universidade/comum/kit/medidas.js";
import { montarMovel } from "../kit/aderecos.js";
import { colunaPapiriforme, cornija, fresta, muralhaBatida, parede, pilono, portaMadeira, torreCanto } from "../kit/arquitetura.js";
import {
  ALTURA_HIPOSTILO,
  ALTURA_SALA,
  COLUNAS,
  ESCADA_TERRACO,
  MOVEIS,
  PALACIO,
  PAREDE,
  PISCINA,
  PORTAS,
  SALAS,
  TERRACO_Y,
} from "../layout/layout-palacio.js";
import { CORES } from "../materiais/materiais.js";

const salaPorId = Object.fromEntries(SALAS.map((s) => [s.id, s]));

function vaosDaParede(sala, eixo, lado) {
  const plano = eixo === "z" ? sala.z[lado] : sala.x[lado];
  return PORTAS.filter((p) => p.eixo === eixo && Math.abs(p.plano - plano) < 0.05 && p.faixa[0] < (eixo === "z" ? sala.x[1] : sala.z[1]) && p.faixa[1] > (eixo === "z" ? sala.x[0] : sala.z[0]));
}

function montarSalas(kit) {
  const feitas = new Set();
  for (const s of SALAS) {
    if (s.id === "terraco") continue;
    kit.zona(s.id);
    kit.bloco("calcario", s.x[0], -0.08, s.z[0], s.x[1], 0.02, s.z[1], { cor: s.superficie === "madeira" ? CORES.madeira : CORES.arenito });
    if (s.teto) {
      const y = s.altura;
      if (s.id === "hipostilo") {
        kit.bloco("arenito", s.x[0], y - 0.2, s.z[0], -3.2, y, s.z[1], { cor: CORES.arenito });
        kit.bloco("arenito", 3.2, y - 0.2, s.z[0], s.x[1], y, s.z[1], { cor: CORES.arenito });
        kit.bloco("arenito", -3.2, y + 1.3, s.z[0], 3.2, y + 1.5, s.z[1], { cor: CORES.ocre });
      } else {
        kit.bloco("adobe", s.x[0] - 0.1, y, s.z[0] - 0.1, s.x[1] + 0.1, y + 0.28, s.z[1] + 0.1, { cor: CORES.adobeEscuro });
      }
    }
    for (const lado of [0, 1]) {
      const chaveZ = `z:${s.z[lado].toFixed(2)}:${s.x[0]}:${s.x[1]}`;
      if (!feitas.has(chaveZ)) {
        feitas.add(chaveZ);
        parede(kit, {
          eixo: "z",
          plano: s.z[lado],
          faixa: [s.x[0], s.x[1]],
          y0: 0,
          y1: s.altura,
          vaos: vaosDaParede(s, "z", lado),
          dentro: s.teto ? "reboco" : "arenito",
          fora: "adobe",
        });
      }
      const chaveX = `x:${s.x[lado].toFixed(2)}:${s.z[0]}:${s.z[1]}`;
      if (!feitas.has(chaveX)) {
        feitas.add(chaveX);
        parede(kit, {
          eixo: "x",
          plano: s.x[lado],
          faixa: [s.z[0], s.z[1]],
          y0: 0,
          y1: s.altura,
          vaos: vaosDaParede(s, "x", lado),
        });
      }
    }
  }
}

function montarExterior(kit) {
  kit.zona("casca");
  muralhaBatida(kit, PALACIO.x0, -20.5, PALACIO.z0, -12.4, 11.5, 1.15);
  muralhaBatida(kit, 20.5, PALACIO.x1, PALACIO.z0, 0.6, 11.5, 1.15);
  muralhaBatida(kit, PALACIO.x0, -5.2, 12.4, PALACIO.z1, 10.5, 0.85);
  muralhaBatida(kit, 5.2, 15.2, 12.4, PALACIO.z1, 10.5, 0.85);
  muralhaBatida(kit, 32.4, PALACIO.x1, 1.0, PALACIO.z1, 9.5, 0.8);
  muralhaBatida(kit, -20.5, 20.5, -44.4, -40.6, 12.2, 0.7);

  kit.zona("torre-menagem");
  kit.bloco("adobe", -9.2, 6.7, -34.6, 9.2, 13.8, -22.3, { cor: CORES.adobe, solido: "menagem" });
  kit.bloco("adobe", -8.5, 13.8, -33.9, 8.5, 14.6, -23.0, { cor: CORES.adobeEscuro });
  cornija(kit, -9.2, 9.2, -34.6, -22.3, 14.6);
  for (const x of [-6.2, -2.1, 2.1, 6.2]) {
    fresta(kit, x, 9.2, -22.28);
    fresta(kit, x, 11.5, -22.28);
  }
  for (const x of [-7.4, 7.4]) colunaPapiriforme(kit, x, 17.55, 6.4, 0.38, false);
  for (const x of [-10.6, -7.8, 7.8, 10.6]) colunaPapiriforme(kit, x, 18.55, 5.6, 0.34, false);

  pilono(kit, -14.5, -4.4, 16.2, 20.4, 16.2);
  pilono(kit, 4.4, 14.5, 16.2, 20.4, 16.2);
  kit.bloco("arenito", -4.4, 8.6, 16.4, 4.4, 10.2, 20.2, { cor: CORES.arenito });
  cornija(kit, -4.6, 4.6, 16.2, 20.4, 10.2);
  kit.bloco("arenito", -3.6, 10.2, 17.2, 3.6, 10.55, 19.6, { cor: CORES.ocre });

  torreCanto(kit, -34, 14, 7.5, 13.5);
  torreCanto(kit, 34, 14, 7.5, 13.5);
  torreCanto(kit, -34, -40, 7.5, 14);
  torreCanto(kit, 34, -40, 7.5, 14);

  kit.zona("poeira-base");
  kit.bloco("adobe", PALACIO.x0 - 1.4, -0.02, PALACIO.z1 - 0.2, PALACIO.x1 + 1.4, 0.22, PALACIO.z1 + 1.8, { cor: 0xb88850 });
  kit.bloco("adobe", PALACIO.x0 - 1.8, -0.02, 12.2, PALACIO.x0 + 0.4, 0.28, PALACIO.z1 + 1.2, { cor: 0xa87848 });
  kit.bloco("adobe", PALACIO.x1 - 0.4, -0.02, 1.0, PALACIO.x1 + 1.8, 0.28, PALACIO.z1 + 1.2, { cor: 0xa87848 });

  kit.zona("escada-fachada");
  const lances = 12;
  for (let i = 0; i < lances; i += 1) {
    const y = (i + 1) * 0.14;
    kit.bloco("arenito", -3.6, 0, 20.5 + i * 0.42, 3.6, y, 20.5 + (i + 1) * 0.42, { cor: CORES.arenito, chanfro: 0.02 });
  }

  kit.zona("terraco");
  kit.bloco("arenito", -12.6, TERRACO_Y - 0.22, -22.0, 12.6, TERRACO_Y, 1.0, { cor: CORES.arenito });
  kit.colisor(-12.6, TERRACO_Y - 0.28, -22.0, 12.6, TERRACO_Y, 1.0, "piso");
  for (const [a, b] of [
    [[-12.6, TERRACO_Y, -22.0], [12.6, TERRACO_Y, -22.0]],
    [[-12.6, TERRACO_Y, 1.0], [12.6, TERRACO_Y, 1.0]],
    [[-12.6, TERRACO_Y, -22.0], [-12.6, TERRACO_Y, -11.7]],
    [[-12.6, TERRACO_Y, -10.7], [-12.6, TERRACO_Y, 1.0]],
    [[12.6, TERRACO_Y, -22.0], [12.6, TERRACO_Y, 1.0]],
  ]) {
    kit.barra("arenito", [a[0], a[1] + 0.55, a[2]], [b[0], b[1] + 0.55, b[2]], 0.18, 1.1, { cor: CORES.arenito });
    kit.marcarGrade(a, b, 1.12);
  }

  const e = ESCADA_TERRACO;
  const medida = medirEscada(e.y1 - e.y0, e.z0 - e.z1);
  kit.zona("escada-terraco");
  for (let i = 0; i < medida.degraus; i += 1) {
    const zA = e.z0 - (i + 1) * medida.piso;
    const zB = e.z0 - i * medida.piso;
    const y = (i + 1) * medida.espelho;
    kit.bloco("arenito", e.x[0], 0, zA, e.x[1], y, zB, { cor: CORES.arenito });
  }
  kit.rampa(e.x[0], e.x[1], e.z1, e.z0, e.y1, e.y0, -0.15, "escada");
  kit.bloco("arenito", e.x[0], TERRACO_Y - 0.2, e.z1 - 1.4, -12.6, TERRACO_Y, e.z1, { cor: CORES.arenito });
  kit.colisor(e.x[0], TERRACO_Y - 0.28, e.z1 - 1.4, -12.6, TERRACO_Y, e.z1, "piso");

  kit.zona("jardim");
  kit.bloco("agua", PISCINA.x[0], PISCINA.y, PISCINA.z[0], PISCINA.x[1], 0.02, PISCINA.z[1], { cor: 0x6ab0b4 });
  kit.bloco("arenito", PISCINA.x[0] - 0.25, -0.05, PISCINA.z[0] - 0.25, PISCINA.x[1] + 0.25, 0.12, PISCINA.z[0], { cor: CORES.arenito });
  kit.bloco("arenito", PISCINA.x[0] - 0.25, -0.05, PISCINA.z[1], PISCINA.x[1] + 0.25, 0.12, PISCINA.z[1] + 0.25, { cor: CORES.arenito });
  kit.colisor(PISCINA.x[0], -0.4, PISCINA.z[0], PISCINA.x[1], 0.2, PISCINA.z[1], "agua");
}

function montarColunas(kit) {
  kit.zona("colunas");
  kit.prototipo("coluna-patio", () => colunaPapiriforme(kit, 0, 0, 5.2, 0.42, false));
  for (const c of COLUNAS) {
    if (c.sala === "patio") {
      kit.instancia("coluna-patio", c.x, 0, c.z);
      kit.colisor(c.x - c.raio, 0, c.z - c.raio, c.x + c.raio, c.altura, c.z + c.raio, "coluna");
    } else colunaPapiriforme(kit, c.x, c.z, c.altura, c.raio);
  }
}

export function montarPalacio(kit) {
  kit.zona("chao");
  kit.bloco("arenito", -16, -0.06, 25.6, 16, 0.01, 34, { cor: CORES.arenito });
  montarSalas(kit);
  montarExterior(kit);
  montarColunas(kit);
  kit.zona("aderecos");
  for (const m of MOVEIS) montarMovel(kit, m);
  for (const m of MOVEIS.filter((x) => x.solido)) {
    const s = salaPorId[m.sala];
    const [sx, sy, sz] = m.medidas;
    const c = Math.abs(Math.cos(m.giro)) > 0.5;
    const hx = (c ? sx : sz) / 2;
    const hz = (c ? sz : sx) / 2;
    kit.colisor(m.x - hx, s.y, m.z - hz, m.x + hx, s.y + sy, m.z + hz, "movel");
  }

  const portas = new Map();
  kit.zona("portas");
  for (const p of PORTAS) {
    if (!p.folhas) continue;
    const porta = portaMadeira(kit, p);
    if (p.aberta) porta.abrir(true);
    portas.set(p.id, porta);
  }
  return portas;
}

export { ALTURA_HIPOSTILO, ALTURA_SALA };
