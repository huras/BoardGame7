import { FACES } from "./formas.js";
import { medirEscada, recortarVaos } from "./medidas.js";

/**
 * Peças de arquitetura. Nas peças de parede, X corre ao longo da parede, Y sobe, a face interna
 * fica em z = 0 e +Z aponta para dentro do ambiente.
 */

/**
 * Parede com vãos reais.
 * @param {{ u: [number,number], v: [number,number], espessura?: number, vaos?: {u:number[],v:number[]}[],
 *   dentro?: string, fora?: string, corDentro?: number, corFora?: number, solido?: boolean }} p
 */
export function parede(kit, { u, v, espessura = 0.3, vaos = [], dentro = "concreto", fora = dentro, corDentro, corFora, solido = true }) {
  for (const t of recortarVaos(u, v, vaos)) {
    const meio = -espessura / 2;
    if (fora === dentro && corFora === corDentro) {
      kit.bloco(dentro, t.u[0], t.v[0], -espessura, t.u[1], t.v[1], 0, { cor: corDentro });
    } else {
      kit.bloco(dentro, t.u[0], t.v[0], meio, t.u[1], t.v[1], 0, { cor: corDentro, ocultas: FACES.nz });
      kit.bloco(fora, t.u[0], t.v[0], -espessura, t.u[1], t.v[1], meio, { cor: corFora, ocultas: FACES.pz });
    }
    if (solido) kit.colisor(t.u[0], t.v[0], -espessura, t.u[1], t.v[1], 0, "parede");
  }
}

/**
 * Janela encaixada num vão: caixilho, montantes, travessas, vidro e peitoril.
 */
export function janela(kit, { u, v, espessura = 0.3, colunas = 3, linhas = 2, caixilho = "aco", cor = 0x5a6470, vidro = "vidro", perfil = 0.07, peitoril = true, solido = true }) {
  const [u0, u1] = u;
  const [v0, v1] = v;
  const zc = -espessura * 0.5;
  const d = 0.06;
  const o = { cor };
  const f = perfil * 1.3;
  kit.bloco(caixilho, u0, v0, zc - d, u0 + f, v1, zc + d, o);
  kit.bloco(caixilho, u1 - f, v0, zc - d, u1, v1, zc + d, o);
  kit.bloco(caixilho, u0 + f, v0, zc - d, u1 - f, v0 + f, zc + d, o);
  kit.bloco(caixilho, u0 + f, v1 - f, zc - d, u1 - f, v1, zc + d, o);
  for (let i = 1; i < colunas; i += 1) {
    const x = u0 + ((u1 - u0) * i) / colunas;
    kit.bloco(caixilho, x - perfil / 2, v0 + f, zc - d * 0.8, x + perfil / 2, v1 - f, zc + d * 0.8, o);
  }
  for (let j = 1; j < linhas; j += 1) {
    const y = v0 + ((v1 - v0) * j) / linhas;
    kit.bloco(caixilho, u0 + f, y - perfil * 0.4, zc - d * 0.7, u1 - f, y + perfil * 0.4, zc + d * 0.7, o);
  }
  kit.bloco(vidro, u0 + f, v0 + f, zc - 0.008, u1 - f, v1 - f, zc + 0.008);
  if (peitoril) {
    kit.bloco("concreto", u0 - 0.08, v0 - 0.1, -espessura - 0.1, u1 + 0.08, v0 + 0.01, 0.1, { chanfro: 0.02, cor: 0xd8d8d4 });
  }
  if (solido) kit.colisor(u0, v0, -espessura, u1, v1, 0, "parede");
}

/**
 * Lance de escada maciço subindo para +Z a partir da origem, centrado em X.
 * O colisor é uma rampa que passa pelo meio dos degraus.
 */
export function escada(kit, { largura, desnivel, avanco, espelho, material = "concreto", cor, bocel = "aco", corBocel = 0x3a3f46, base = 0 }) {
  const m = medirEscada(desnivel, avanco, espelho);
  const w = largura / 2;
  for (let i = 0; i < m.degraus; i += 1) {
    const y = (i + 1) * m.espelho;
    const z = i * m.piso;
    kit.bloco(material, -w, base, z, w, y, z + m.piso, { cor, ocultas: FACES.ny | (i < m.degraus - 1 ? FACES.pz : 0) });
    if (bocel) kit.bloco(bocel, -w + 0.02, y - 0.025, z - 0.012, w - 0.02, y + 0.006, z + 0.05, { cor: corBocel });
  }
  /* A rampa começa meio piso antes e chega ao topo meio piso antes do fim. */
  kit.rampa(-w, w, -m.piso / 2, avanco - m.piso / 2, 0, desnivel, Math.min(base, 0) - 0.1);
  kit.colisor(-w, Math.min(base, 0) - 0.1, avanco - m.piso / 2, w, desnivel, avanco, "piso");
  return m;
}

/**
 * Guarda-corpo entre dois pontos do piso. Balaústres instanciados, corrimão contínuo e colisor
 * que impede a passagem e a escalada.
 */
export function guardaCorpo(kit, a, b, { altura = 1.1, material = "aco", cor = 0x2f3742, passo = 0.14, postes = 1.8, solido = true, travessa = true } = {}) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const comp = Math.hypot(dx, dz);
  if (comp < 0.05) return;
  const em = (t, h) => [a[0] + dx * t, a[1] + dy * t + h, a[2] + dz * t];
  const o = { cor };
  kit.haste(material, em(0, altura), em(1, altura), 0.028, { ...o, lados: 8 });
  kit.barra(material, em(0, 0.1), em(1, 0.1), 0.03, 0.04, o);
  if (travessa) kit.barra(material, em(0, altura - 0.12), em(1, altura - 0.12), 0.025, 0.03, o);

  const id = `balaustre:${material}:${cor}`;
  kit.prototipo(id, () => kit.bloco(material, -0.011, 0, -0.011, 0.011, 1, 0.011, { cor, ocultas: FACES.py | FACES.ny }));
  const giro = Math.atan2(dx, dz);
  const n = Math.max(1, Math.round(comp / passo));
  const topoB = travessa ? altura - 0.12 : altura;
  for (let i = 0; i < n; i += 1) {
    const p = em((i + 0.5) / n, 0.1);
    kit.instancia(id, p[0], p[1], p[2], giro, [1, topoB - 0.1, 1]);
  }
  const idPoste = `poste:${material}:${cor}`;
  kit.prototipo(idPoste, () => kit.bloco(material, -0.03, 0, -0.03, 0.03, 1, 0.03, { cor, ocultas: FACES.ny }));
  const np = Math.max(1, Math.ceil(comp / postes));
  for (let i = 0; i <= np; i += 1) {
    const p = em(i / np, 0);
    kit.instancia(idPoste, p[0], p[1], p[2], giro, [1, altura, 1]);
  }
  kit.marcarGrade(a, b, altura);
  if (!solido) return;
  const e = 0.05;
  if (Math.abs(dy) < 1e-3) {
    kit.em(a[0], a[1], a[2], giro, () => kit.colisor(-e, 0, 0, e, altura + 0.1, comp, "grade"));
  } else {
    const nx = (dz / comp) * e, nz = (-dx / comp) * e;
    const pts = [];
    for (const p of [a, b]) for (const s of [-1, 1]) for (const h of [-0.1, altura + 0.1]) pts.push([p[0] + nx * s, p[1] + h, p[2] + nz * s]);
    kit.convexo(pts, "grade");
  }
}

/**
 * Porta de uma ou duas folhas, centrada em x = 0 com a soleira em y = 0. As folhas abrem para
 * fora (-Z). Começa fechada; `abrir()` libera a passagem.
 * @returns {import("../contrato-predio.js").PortaPredio}
 */
export function porta(kit, { id, largura = 2, altura = 2.4, folhas = largura > 1.3 ? 2 : 1, espessura = 0.3, material = "aco", cor = 0x4a5563, corBatente = 0x39414b, visor = true, recuo = espessura / 2 }) {
  const w = largura / 2;
  const b = 0.07;
  const zc = -recuo;
  const ob = { cor: corBatente };
  kit.bloco("aco", -w, 0, -espessura - 0.03, -w + b, altura, 0.03, ob);
  kit.bloco("aco", w - b, 0, -espessura - 0.03, w, altura, 0.03, ob);
  kit.bloco("aco", -w + b, altura - b, -espessura - 0.03, w - b, altura, 0.03, ob);
  kit.bloco("aco", -w, 0, -espessura, w, 0.012, 0.02, { cor: 0x9aa0a6 });

  const vao = largura - 2 * b;
  const lf = vao / folhas;
  const hf = altura - b - 0.02;
  const pivos = [];
  for (let i = 0; i < folhas; i += 1) {
    const s = i === 0 ? 1 : -1;
    const g = kit.em(-s * (vao / 2), 0.015, zc, 0, () =>
      kit.movel(`${id}:folha${i}`, () => {
        const x0 = 0.005, x1 = lf - 0.005;
        const X = (p, q, y0, y1, e = 0.025, mat = material, c = cor) => kit.bloco(mat, s * p, y0, -e, s * q, y1, e, { cor: c });
        if (visor) {
          const vx0 = lf * 0.3, vx1 = lf * 0.75, vy0 = 1.25, vy1 = Math.min(hf - 0.2, 1.95);
          X(x0, x1, 0, vy0);
          X(x0, x1, vy1, hf);
          X(x0, vx0, vy0, vy1);
          X(vx1, x1, vy0, vy1);
          X(vx0, vx1, vy0, vy1, 0.008, "vidro", 0xffffff);
        } else X(x0, x1, 0, hf);
        /* Chapa de proteção e barra antipânico. */
        X(x0 + 0.02, x1 - 0.02, 0.02, 0.28, 0.03, "metal", 0xb8bcc0);
        kit.bloco("metal", s * 0.12, 0.98, 0.06, s * (lf - 0.1), 1.03, 0.1, { cor: 0xc8ccd0, chanfro: 0.01 });
        for (const px of [0.14, lf - 0.14]) kit.bloco("aco", s * (px - 0.04), 0.96, 0.02, s * (px + 0.04), 1.05, 0.09, { cor: 0x2a2e33 });
        kit.bloco("metal", s * (lf - 0.14), 0.9, -0.08, s * (lf - 0.11), 1.2, -0.05, { cor: 0xc8ccd0 });
        for (const py of [0.92, 1.16]) kit.bloco("metal", s * (lf - 0.135), py, -0.06, s * (lf - 0.115), py + 0.02, -0.02, { cor: 0xc8ccd0 });
      }),
    );
    pivos.push({ g, base: kit.giro, s });
  }
  const marca = kit.colisor(-w, 0, zc - 0.08, w, altura, zc + 0.08, "porta");
  let alvo = 0;
  let abertura = 0;
  const aplicar = () => {
    const t = abertura * abertura * (3 - 2 * abertura);
    for (const p of pivos) p.g.rotation.set(0, p.base + p.s * t * 1.65, 0);
    if (marca?.colisor) kit.fisica.ativarColisor(marca.colisor, abertura < 0.6);
  };
  const definir = (v, imediato) => {
    alvo = v;
    if (imediato) {
      abertura = v;
      aplicar();
    }
  };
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
      const passo = dt * 1.4;
      abertura = alvo > abertura ? Math.min(alvo, abertura + passo) : Math.max(alvo, abertura - passo);
      aplicar();
    },
  };
}
