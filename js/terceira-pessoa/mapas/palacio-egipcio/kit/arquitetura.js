import { recortarVaos } from "../../universidade/comum/kit/medidas.js";
import { CORES } from "../materiais/materiais.js";
import { PAREDE } from "../layout/layout-palacio.js";

/** Peças de arquitetura egípcia: paredes com vãos, cornija, pilono, coluna papiriforme e porta de madeira. */

export function parede(kit, { eixo, plano, faixa, y0, y1, vaos = [], dentro = "reboco", fora = "adobe", corDentro = CORES.reboco, corFora = CORES.adobe, espessura = PAREDE, solido = true }) {
  const u = faixa;
  const v = [y0, y1];
  const recortes = vaos.map((vao) => ({ u: vao.faixa, v: [y0, y0 + vao.altura] }));
  for (const t of recortarVaos(u, v, recortes)) {
    if (eixo === "z") {
      kit.bloco(fora, t.u[0], t.v[0], plano - espessura / 2, t.u[1], t.v[1], plano, { cor: corFora });
      kit.bloco(dentro, t.u[0], t.v[0], plano, t.u[1], t.v[1], plano + espessura / 2, { cor: corDentro });
      if (solido) kit.colisor(t.u[0], t.v[0], plano - espessura / 2, t.u[1], t.v[1], plano + espessura / 2, "parede");
    } else {
      kit.bloco(fora, plano - espessura / 2, t.v[0], t.u[0], plano, t.v[1], t.u[1], { cor: corFora });
      kit.bloco(dentro, plano, t.v[0], t.u[0], plano + espessura / 2, t.v[1], t.u[1], { cor: corDentro });
      if (solido) kit.colisor(plano - espessura / 2, t.v[0], t.u[0], plano + espessura / 2, t.v[1], t.u[1], "parede");
    }
  }
}

export function cornija(kit, x0, x1, z0, z1, y, cor = CORES.arenito) {
  kit.bloco("arenito", x0 - 0.18, y, z0 - 0.18, x1 + 0.18, y + 0.22, z1 + 0.18, { cor, chanfro: 0.04 });
  kit.bloco("arenito", x0 - 0.32, y + 0.22, z0 - 0.32, x1 + 0.32, y + 0.48, z1 + 0.32, { cor: CORES.ocre, chanfro: 0.05 });
}

export function colunaPapiriforme(kit, x, z, altura, raio = 0.45, solido = true) {
  kit.cilindro("calcario", x, 0.12, z, raio * 1.25, 0.24, { cor: CORES.arenito, lados: 12 });
  kit.cilindro("arenito", x, altura / 2, z, raio, altura - 0.7, { cor: CORES.reboco, lados: 14, topo: raio * 0.92 });
  kit.cilindro("arenito", x, altura - 0.38, z, raio * 0.95, 0.28, { cor: CORES.ocre, lados: 12, topo: raio * 1.35 });
  kit.cilindro("calcario", x, altura - 0.08, z, raio * 1.4, 0.16, { cor: CORES.arenito, lados: 10 });
  if (solido) kit.colisor(x - raio, 0, z - raio, x + raio, altura, z + raio, "coluna");
}

export function muralhaBatida(kit, x0, x1, z0, z1, altura, batter = 0.9) {
  const fatias = 5;
  for (let i = 0; i < fatias; i += 1) {
    const t0 = i / fatias;
    const t1 = (i + 1) / fatias;
    const b0 = batter * (1 - t0);
    const b1 = batter * (1 - t1);
    kit.prisma(
      "adobe",
      [
        [x0 - b0, z0 - b0],
        [x1 + b0, z0 - b0],
        [x1 + b1, z1 + b1],
        [x0 - b1, z1 + b1],
      ],
      "y",
      altura * t0,
      altura * t1,
      { cor: i > 2 ? CORES.adobeEscuro : CORES.adobe },
    );
  }
  cornija(kit, x0, x1, z0, z1, altura);
  kit.colisor(x0 - batter, 0, z0 - batter, x1 + batter, altura, z1 + batter, "casca");
}

export function fresta(kit, x, y, z, eixo = "z") {
  if (eixo === "z") kit.bloco("adobe", x - 0.16, y, z - 0.08, x + 0.16, y + 1.15, z + 0.18, { cor: 0x2a1a10 });
  else kit.bloco("adobe", x - 0.08, y, z - 0.16, x + 0.18, y + 1.15, z + 0.16, { cor: 0x2a1a10 });
}

export function pilono(kit, x0, x1, z0, z1, altura) {
  const fatias = 6;
  for (let i = 0; i < fatias; i += 1) {
    const t0 = i / fatias;
    const t1 = (i + 1) / fatias;
    const recuo = 1.15 * t0;
    kit.prisma(
      "adobe",
      [
        [x0 + recuo * 0.55, z0 + recuo * 0.25],
        [x1 - recuo * 0.55, z0 + recuo * 0.25],
        [x1 - recuo * 0.55, z1 - recuo * 0.2],
        [x0 + recuo * 0.55, z1 - recuo * 0.2],
      ],
      "y",
      altura * t0,
      altura * t1,
      { cor: CORES.adobe },
    );
  }
  kit.bloco("arenito", (x0 + x1) / 2 - 0.18, 1.2, z1 - 0.12, (x0 + x1) / 2 + 0.18, altura - 1.4, z1 + 0.08, { cor: CORES.arenito });
  cornija(kit, x0 + 0.5, x1 - 0.5, z0 + 0.3, z1 - 0.15, altura);
  kit.colisor(x0, 0, z0, x1, altura, z1, "pilono");
}

export function torreCanto(kit, x, z, lado, altura) {
  const h = lado / 2;
  kit.bloco("adobe", x - h, 0, z - h, x + h, altura, z + h, { cor: CORES.adobe, chanfro: 0.08, solido: "torre" });
  cornija(kit, x - h, x + h, z - h, z + h, altura);
}

export function portaMadeira(kit, { id, eixo, plano, faixa, altura, folhas = 2 }) {
  const meio = (faixa[0] + faixa[1]) / 2;
  const largura = faixa[1] - faixa[0];
  /* Nas paredes em X, o giro negativo faz a folha crescer para dentro do vão. */
  const giro = eixo === "x" ? -Math.PI / 2 : 0;
  const [px, pz] = eixo === "z" ? [meio, plano] : [plano, meio];
  kit.em(px, 0, pz, giro, () => {
    kit.bloco("arenito", -largura / 2 - 0.12, 0, -0.18, -largura / 2, altura + 0.12, 0.18, { cor: CORES.arenito });
    kit.bloco("arenito", largura / 2, 0, -0.18, largura / 2 + 0.12, altura + 0.12, 0.18, { cor: CORES.arenito });
    kit.bloco("arenito", -largura / 2 - 0.12, altura, -0.18, largura / 2 + 0.12, altura + 0.16, 0.18, { cor: CORES.ocre });
  });
  const nFolhas = folhas === true ? 2 : folhas;
  const lf = largura / nFolhas;
  const pivos = [];
  for (let i = 0; i < nFolhas; i += 1) {
    const s = i === 0 ? 1 : -1;
    const ox = eixo === "z" ? px - s * (largura / 2) : px;
    const oz = eixo === "x" ? pz - s * (largura / 2) : pz;
    const g = kit.em(ox, 0.02, oz, giro, () =>
      kit.movel(`${id}:folha${i}`, () => {
        kit.bloco("madeira", s > 0 ? 0.02 : -lf + 0.02, 0, -0.05, s > 0 ? lf - 0.02 : -0.02, altura - 0.06, 0.05, { cor: CORES.madeira, chanfro: 0.015 });
        kit.bloco("bronze", s > 0 ? lf - 0.18 : -lf + 0.08, altura * 0.48, 0.05, s > 0 ? lf - 0.08 : -0.18, altura * 0.52, 0.1, { cor: CORES.ouro });
      }),
    );
    pivos.push({ g, base: giro, s });
  }
  const marca =
    eixo === "z"
      ? kit.colisor(faixa[0], 0, plano - 0.1, faixa[1], altura, plano + 0.1, "porta")
      : kit.colisor(plano - 0.1, 0, faixa[0], plano + 0.1, altura, faixa[1], "porta");
  let alvo = 0;
  let abertura = 0;
  const aplicar = () => {
    const t = abertura * abertura * (3 - 2 * abertura);
    for (const p of pivos) p.g.rotation.set(0, p.base + p.s * t * 1.55, 0);
    if (marca?.colisor && kit.fisica) kit.fisica.ativarColisor(marca.colisor, abertura < 0.55);
  };
  const definir = (v, imediato) => {
    alvo = v;
    if (imediato) {
      abertura = v;
      aplicar();
    }
  };
  aplicar();
  return {
    id,
    get aberta() {
      return alvo === 1;
    },
    get abertura() {
      return abertura;
    },
    abrir: (imediato = false) => definir(1, imediato),
    fechar: (imediato = false) => definir(0, imediato),
    atualizar(dt) {
      if (abertura === alvo) return;
      const passo = dt * 1.35;
      abertura = alvo > abertura ? Math.min(alvo, abertura + passo) : Math.max(alvo, abertura - passo);
      aplicar();
    },
  };
}
