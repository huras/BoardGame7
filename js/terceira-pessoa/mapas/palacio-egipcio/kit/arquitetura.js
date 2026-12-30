import { recortarVaos } from "../../universidade/comum/kit/medidas.js";
import { CORES } from "../materiais/materiais.js";
import { PAREDE } from "../layout/layout-palacio.js";

/** Peças de arquitetura egípcia: paredes com vãos, cornija, pilono, coluna papiriforme e porta de madeira. */

export function parede(kit, { eixo, plano, faixa, y0, y1, vaos = [], dentro = "reboco", fora = "adobe", corDentro = CORES.reboco, corFora = CORES.adobe, espessura = PAREDE, solido = true, foraNegativo = true }) {
  const u = faixa;
  const v = [y0, y1];
  const recortes = vaos.map((vao) => ({ u: vao.faixa, v: [y0, y0 + vao.altura] }));
  const meio = 0.012;
  const ext = espessura / 2;
  for (const t of recortarVaos(u, v, recortes)) {
    if (eixo === "z") {
      const zFora0 = foraNegativo ? plano - ext : plano + meio;
      const zFora1 = foraNegativo ? plano - meio : plano + ext;
      const zDentro0 = foraNegativo ? plano + meio : plano - ext;
      const zDentro1 = foraNegativo ? plano + ext : plano - meio;
      kit.bloco(fora, t.u[0], t.v[0], Math.min(zFora0, zFora1), t.u[1], t.v[1], Math.max(zFora0, zFora1), { cor: corFora });
      kit.bloco(dentro, t.u[0], t.v[0], Math.min(zDentro0, zDentro1), t.u[1], t.v[1], Math.max(zDentro0, zDentro1), { cor: corDentro });
      if (solido) kit.colisor(t.u[0], t.v[0], plano - ext, t.u[1], t.v[1], plano + ext, "parede");
    } else {
      const xFora0 = foraNegativo ? plano - ext : plano + meio;
      const xFora1 = foraNegativo ? plano - meio : plano + ext;
      const xDentro0 = foraNegativo ? plano + meio : plano - ext;
      const xDentro1 = foraNegativo ? plano + ext : plano - meio;
      kit.bloco(fora, Math.min(xFora0, xFora1), t.v[0], t.u[0], Math.max(xFora0, xFora1), t.v[1], t.u[1], { cor: corFora });
      kit.bloco(dentro, Math.min(xDentro0, xDentro1), t.v[0], t.u[0], Math.max(xDentro0, xDentro1), t.v[1], t.u[1], { cor: corDentro });
      if (solido) kit.colisor(plano - ext, t.v[0], t.u[0], plano + ext, t.v[1], t.u[1], "parede");
    }
  }
}

export function cornija(kit, x0, x1, z0, z1, y, cor = CORES.arenito) {
  kit.bloco("arenito", x0 - 0.18, y, z0 - 0.18, x1 + 0.18, y + 0.22, z1 + 0.18, { cor, chanfro: 0.04 });
  kit.bloco("arenito", x0 - 0.32, y + 0.22, z0 - 0.32, x1 + 0.32, y + 0.48, z1 + 0.32, { cor: CORES.ocre, chanfro: 0.05 });
}

export function colunaPapiriforme(kit, x, z, altura, raio = 0.45, solido = true, base = 0) {
  kit.cilindro("calcario", x, base + 0.12, z, raio * 1.25, 0.24, { cor: CORES.arenito, lados: 12 });
  kit.cilindro("arenito", x, base + altura / 2, z, raio, altura - 0.7, { cor: CORES.reboco, lados: 14, topo: raio * 0.92 });
  kit.cilindro("arenito", x, base + altura - 0.38, z, raio * 0.95, 0.28, { cor: CORES.ocre, lados: 12, topo: raio * 1.35 });
  kit.cilindro("calcario", x, base + altura - 0.08, z, raio * 1.4, 0.16, { cor: CORES.arenito, lados: 10 });
  if (solido) kit.colisor(x - raio, base, z - raio, x + raio, base + altura, z + raio, "coluna");
}

export function muralhaBatida(kit, x0, x1, z0, z1, altura, batter = 0.9, base = 0) {
  const fatias = 5;
  const vao = altura - base;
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
      base + vao * t0,
      base + vao * t1,
      { cor: i > 2 ? CORES.adobeEscuro : CORES.adobe },
    );
  }
  cornija(kit, x0, x1, z0, z1, altura);
  kit.colisor(x0 - batter, base, z0 - batter, x1 + batter, altura, z1 + batter, "casca");
}

export function fresta(kit, x, y, z, eixo = "z") {
  janelaEgipcia(kit, x, y, z, eixo, 0.72, 1.35);
}

export function janelaEgipcia(kit, x, y, z, eixo = "z", largura = 0.9, altura = 1.6, dentro = -1) {
  const hx = largura / 2;
  const recuo = 0.55 * dentro;
  if (eixo === "z") {
    const z0 = Math.min(z - 0.08, z + recuo);
    const z1 = Math.max(z + 0.22, z + recuo);
    kit.bloco("arenito", x - hx - 0.12, y - 0.1, z - 0.08, x + hx + 0.12, y, z + 0.22, { cor: CORES.arenito });
    kit.bloco("arenito", x - hx - 0.12, y + altura, z - 0.08, x + hx + 0.12, y + altura + 0.14, z + 0.22, { cor: CORES.ocre });
    kit.bloco("arenito", x - hx - 0.12, y, z - 0.08, x - hx, y + altura, z + 0.22, { cor: CORES.arenito });
    kit.bloco("arenito", x + hx, y, z - 0.08, x + hx + 0.12, y + altura, z + 0.22, { cor: CORES.arenito });
    kit.bloco("adobe", x - hx, y, z0, x + hx, y + altura, z1, { cor: 0x24160e });
  } else {
    const x0 = Math.min(x - 0.08, x + recuo);
    const x1 = Math.max(x + 0.22, x + recuo);
    kit.bloco("arenito", x - 0.08, y - 0.1, z - hx - 0.12, x + 0.22, y, z + hx + 0.12, { cor: CORES.arenito });
    kit.bloco("arenito", x - 0.08, y + altura, z - hx - 0.12, x + 0.22, y + altura + 0.14, z + hx + 0.12, { cor: CORES.ocre });
    kit.bloco("arenito", x - 0.08, y, z - hx - 0.12, x + 0.22, y + altura, z - hx, { cor: CORES.arenito });
    kit.bloco("arenito", x - 0.08, y, z + hx, x + 0.22, y + altura, z + hx + 0.12, { cor: CORES.arenito });
    kit.bloco("adobe", x0, y, z - hx, x1, y + altura, z + hx, { cor: 0x24160e });
  }
}

export function ameias(kit, x0, x1, z0, z1, y, passo = 1.35) {
  const merlon = (x, z) => kit.bloco("adobe", x - 0.28, y, z - 0.28, x + 0.28, y + 0.85, z + 0.28, { cor: CORES.adobeEscuro });
  for (let x = x0 + 0.4; x <= x1 - 0.4; x += passo) {
    merlon(x, z0);
    merlon(x, z1);
  }
  for (let z = z0 + passo; z <= z1 - passo; z += passo) {
    merlon(x0, z);
    merlon(x1, z);
  }
}

export function pilono(kit, x0, x1, z0, z1, altura) {
  const fatias = 7;
  for (let i = 0; i < fatias; i += 1) {
    const t0 = i / fatias;
    const t1 = (i + 1) / fatias;
    const recuo = 1.35 * t0;
    kit.prisma(
      "adobe",
      [
        [x0 + recuo * 0.62, z0 + recuo * 0.28],
        [x1 - recuo * 0.62, z0 + recuo * 0.28],
        [x1 - recuo * 0.62, z1 - recuo * 0.22],
        [x0 + recuo * 0.62, z1 - recuo * 0.22],
      ],
      "y",
      altura * t0,
      altura * t1,
      { cor: i > 4 ? CORES.adobeEscuro : CORES.adobe },
    );
  }
  const meio = (x0 + x1) / 2;
  kit.bloco("arenito", meio - 0.16, 1.4, z1 - 0.1, meio + 0.16, altura - 1.8, z1 + 0.1, { cor: CORES.arenito });
  kit.bloco("arenito", meio - 0.55, altura * 0.42, z1 - 0.06, meio + 0.55, altura * 0.42 + 2.4, z1 + 0.14, { cor: 0x24160e });
  kit.bloco("arenito", meio - 0.7, altura * 0.42 - 0.12, z1 - 0.08, meio + 0.7, altura * 0.42, z1 + 0.18, { cor: CORES.arenito });
  cornija(kit, x0 + 0.45, x1 - 0.45, z0 + 0.25, z1 - 0.12, altura);
  ameias(kit, x0 + 0.6, x1 - 0.6, z0 + 0.4, z1 - 0.3, altura + 0.48, 1.2);
  kit.colisor(x0, 0, z0, x1, altura, z1, "pilono");
}

export function torreCanto(kit, x, z, lado, altura) {
  const h = lado / 2;
  const fatias = 5;
  for (let i = 0; i < fatias; i += 1) {
    const t0 = i / fatias;
    const t1 = (i + 1) / fatias;
    const b0 = 0.55 * (1 - t0);
    const b1 = 0.55 * (1 - t1);
    kit.prisma(
      "adobe",
      [
        [x - h - b0, z - h - b0],
        [x + h + b0, z - h - b0],
        [x + h + b1, z + h + b1],
        [x - h - b1, z + h + b1],
      ],
      "y",
      altura * t0,
      altura * t1,
      { cor: i > 2 ? CORES.adobeEscuro : CORES.adobe },
    );
  }
  cornija(kit, x - h, x + h, z - h, z + h, altura);
  ameias(kit, x - h, x + h, z - h, z + h, altura + 0.48, 1.15);
  for (const y of [altura * 0.38, altura * 0.58, altura * 0.76]) {
    janelaEgipcia(kit, x, y, z + h + 0.04, "z", 0.72, 1.25, -1);
    janelaEgipcia(kit, x + h + 0.04, y, z, "x", 0.72, 1.25, -1);
    janelaEgipcia(kit, x, y, z - h - 0.04, "z", 0.72, 1.25, 1);
    janelaEgipcia(kit, x - h - 0.04, y, z, "x", 0.72, 1.25, 1);
  }
  kit.colisor(x - h - 0.55, 0, z - h - 0.55, x + h + 0.55, altura, z + h + 0.55, "torre");
}

/** Arcada de vãos escuros com arco de aduelas, usada nas alas da fachada. */
export function galeriaArcada(kit, x0, x1, zFace, y, n, profundidade = 1.55) {
  const passo = (x1 - x0) / n;
  const vao = passo * 0.58;
  const peitoril = 3.85;
  for (let i = 0; i < n; i += 1) {
    const cx = x0 + (i + 0.5) * passo;
    const hx = vao / 2;
    kit.bloco("adobe", cx - passo / 2, y, zFace - profundidade, cx - hx, y + peitoril + 0.7, zFace + 0.04, { cor: CORES.adobe });
    kit.bloco("adobe", cx + hx, y, zFace - profundidade, cx + passo / 2, y + peitoril + 0.7, zFace + 0.04, { cor: CORES.adobe });
    kit.bloco("arenito", cx - hx, y, zFace - profundidade, cx + hx, y + 0.14, zFace + 0.06, { cor: CORES.arenito });
    kit.bloco("adobe", cx - hx + 0.04, y + 0.14, zFace - profundidade + 0.06, cx + hx - 0.04, y + peitoril, zFace - 0.18, { cor: 0x1c120c });
    const raio = hx + 0.16;
    const aduelas = 11;
    kit.bloco("adobe", cx - hx, y + peitoril, zFace - 0.22, cx + hx, y + peitoril + raio, zFace - 0.08, { cor: 0x1c120c });
    for (let k = 0; k < aduelas; k += 1) {
      const a = Math.PI * ((k + 0.5) / aduelas);
      const mx = cx + Math.cos(a) * raio;
      const my = y + peitoril + Math.sin(a) * raio;
      kit.bloco("arenito", mx - 0.28, my - 0.22, zFace - 0.02, mx + 0.28, my + 0.26, zFace + 0.32, { cor: CORES.reboco });
    }
    kit.bloco("arenito", cx - hx - 0.28, y + peitoril + raio - 0.04, zFace - 0.06, cx + hx + 0.28, y + peitoril + raio + 0.28, zFace + 0.3, { cor: CORES.ocre });
  }
}

export function portaMadeira(kit, { id, eixo, plano, faixa, altura, folhas = 2, y = 0 }) {
  const meio = (faixa[0] + faixa[1]) / 2;
  const largura = faixa[1] - faixa[0];
  /* Nas paredes em X, o giro negativo faz a folha crescer para dentro do vão. */
  const giro = eixo === "x" ? -Math.PI / 2 : 0;
  const [px, pz] = eixo === "z" ? [meio, plano] : [plano, meio];
  kit.em(px, y, pz, giro, () => {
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
    const g = kit.em(ox, y + 0.02, oz, giro, () =>
      kit.movel(`${id}:folha${i}`, () => {
        kit.bloco("madeira", s > 0 ? 0.02 : -lf + 0.02, 0, -0.05, s > 0 ? lf - 0.02 : -0.02, altura - 0.06, 0.05, { cor: CORES.madeira, chanfro: 0.015 });
        kit.bloco("bronze", s > 0 ? lf - 0.18 : -lf + 0.08, altura * 0.48, 0.05, s > 0 ? lf - 0.08 : -0.18, altura * 0.52, 0.1, { cor: CORES.ouro });
      }),
    );
    pivos.push({ g, base: giro, s });
  }
  const marca =
    eixo === "z"
      ? kit.colisor(faixa[0], y, plano - 0.1, faixa[1], y + altura, plano + 0.1, "porta")
      : kit.colisor(plano - 0.1, y, faixa[0], plano + 0.1, y + altura, faixa[1], "porta");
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
