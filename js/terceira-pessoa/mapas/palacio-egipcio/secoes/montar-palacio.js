import { medirEscada } from "../../universidade/comum/kit/medidas.js";
import { montarMovel } from "../kit/aderecos.js";
import { ameias, colunaPapiriforme, cornija, galeriaArcada, janelaEgipcia, muralhaBatida, parede, pilono, portaMadeira, torreCanto } from "../kit/arquitetura.js";
import {
  ALTURA_HIPOSTILO,
  ALTURA_SALA,
  COLUNAS,
  ESCADA_FACHADA,
  ESCADA_TERRACO,
  FACHADA_Z,
  MOVEIS,
  PALACIO,
  PODIO,
  POCOS,
  PORTAS,
  SALAS,
  TERRACO_Y,
  retangulosMenosPocos,
} from "../layout/layout-palacio.js";
import { CORES } from "../materiais/materiais.js";

const salaPorId = Object.fromEntries(SALAS.map((s) => [s.id, s]));

function mesclarFaixas(faixas) {
  const ord = faixas.slice().sort((a, b) => a[0] - b[0]);
  const saida = [];
  for (const f of ord) {
    const ultimo = saida[saida.length - 1];
    if (!ultimo || f[0] > ultimo[1] + 0.04) saida.push([f[0], f[1]]);
    else ultimo[1] = Math.max(ultimo[1], f[1]);
  }
  return saida;
}

function montarSalas(kit) {
  for (const s of SALAS) {
    if (s.id === "terraco") continue;
    kit.zona(s.id);
    if (s.id !== "jardim") {
      kit.bloco("calcario", s.x[0] + 0.02, s.y + 0.03, s.z[0] + 0.02, s.x[1] - 0.02, s.y + 0.07, s.z[1] - 0.02, { cor: s.superficie === "madeira" ? CORES.madeira : CORES.arenito });
    }
    if (s.teto) {
      const y = s.y + s.altura;
      if (s.id === "hipostilo") {
        kit.bloco("arenito", s.x[0], y - 0.2, s.z[0], -3.2, y, s.z[1], { cor: CORES.arenito });
        kit.bloco("arenito", 3.2, y - 0.2, s.z[0], s.x[1], y, s.z[1], { cor: CORES.arenito });
        kit.bloco("arenito", -3.2, y + 1.3, s.z[0], 3.2, y + 1.5, s.z[1], { cor: CORES.ocre });
      } else {
        kit.bloco("adobe", s.x[0] - 0.1, y, s.z[0] - 0.1, s.x[1] + 0.1, y + 0.28, s.z[1] + 0.1, { cor: CORES.adobeEscuro });
      }
    }
  }

  const grupos = new Map();
  const registrar = (eixo, plano, faixa, sala) => {
    const chave = `${eixo}:${plano.toFixed(2)}`;
    if (!grupos.has(chave)) grupos.set(chave, { eixo, plano, faixas: [], salas: [] });
    const g = grupos.get(chave);
    g.faixas.push(faixa);
    g.salas.push(sala);
  };
  for (const s of SALAS) {
    if (s.id === "terraco") continue;
    registrar("z", s.z[0], [s.x[0], s.x[1]], s);
    registrar("z", s.z[1], [s.x[0], s.x[1]], s);
    registrar("x", s.x[0], [s.z[0], s.z[1]], s);
    registrar("x", s.x[1], [s.z[0], s.z[1]], s);
  }
  kit.zona("paredes");
  for (const g of grupos.values()) {
    for (const faixa of mesclarFaixas(g.faixas)) {
      const salas = g.salas.filter((s) => {
        const span = g.eixo === "z" ? s.x : s.z;
        return span[0] < faixa[1] - 0.04 && span[1] > faixa[0] + 0.04 && (Math.abs((g.eixo === "z" ? s.z[0] : s.x[0]) - g.plano) < 0.05 || Math.abs((g.eixo === "z" ? s.z[1] : s.x[1]) - g.plano) < 0.05);
      });
      const altura = Math.max(...salas.map((s) => s.altura));
      const y0 = salas[0]?.y ?? PODIO;
      const interior = salas.length > 1;
      const sala = salas[0];
      const ladoAlto = sala && Math.abs((g.eixo === "z" ? sala.z[1] : sala.x[1]) - g.plano) < 0.05;
      parede(kit, {
        eixo: g.eixo,
        plano: g.plano,
        faixa,
        y0,
        y1: y0 + altura,
        vaos: PORTAS.filter((p) => p.eixo === g.eixo && Math.abs(p.plano - g.plano) < 0.05 && p.faixa[0] < faixa[1] && p.faixa[1] > faixa[0]),
        dentro: interior || sala?.teto ? "reboco" : "arenito",
        fora: interior ? "reboco" : "adobe",
        corDentro: CORES.reboco,
        corFora: interior ? CORES.reboco : CORES.adobe,
        foraNegativo: !ladoAlto,
      });
    }
  }
}

function poco(kit, p) {
  const [x0, x1] = p.x;
  const [z0, z1] = p.z;
  kit.bloco("arenito", x0, p.fundo - 0.14, z0, x1, p.fundo, z1, { cor: 0x6e5a42 });
  kit.bloco("arenito", x0 - 0.32, p.fundo, z0 - 0.32, x0, PODIO + 0.18, z1 + 0.32, { cor: CORES.arenito });
  kit.bloco("arenito", x1, p.fundo, z0 - 0.32, x1 + 0.32, PODIO + 0.18, z1 + 0.32, { cor: CORES.arenito });
  kit.bloco("arenito", x0, p.fundo, z0 - 0.32, x1, PODIO + 0.18, z0, { cor: CORES.arenito });
  kit.bloco("arenito", x0, p.fundo, z1, x1, PODIO + 0.18, z1 + 0.32, { cor: CORES.arenito });
  kit.bloco("arenito", x0 - 0.42, PODIO + 0.02, z0 - 0.42, x1 + 0.42, PODIO + 0.22, z0 - 0.18, { cor: CORES.ocre });
  kit.bloco("arenito", x0 - 0.42, PODIO + 0.02, z1 + 0.18, x1 + 0.42, PODIO + 0.22, z1 + 0.42, { cor: CORES.ocre });
  kit.bloco("arenito", x0 - 0.42, PODIO + 0.02, z0 - 0.18, x0 - 0.18, PODIO + 0.22, z1 + 0.18, { cor: CORES.ocre });
  kit.bloco("arenito", x1 + 0.18, PODIO + 0.02, z0 - 0.18, x1 + 0.42, PODIO + 0.22, z1 + 0.18, { cor: CORES.ocre });
  kit.bloco("agua", x0 + 0.06, p.agua - 0.1, z0 + 0.06, x1 - 0.06, p.agua, z1 - 0.06, { cor: 0x4e9aa0 });
  kit.colisor(x0, p.fundo - 0.16, z0, x1, p.fundo, z1, "fundo");
  kit.colisor(x0 - 0.32, p.fundo, z0 - 0.32, x0, PODIO + 1.05, z1 + 0.32, "borda");
  kit.colisor(x1, p.fundo, z0 - 0.32, x1 + 0.32, PODIO + 1.05, z1 + 0.32, "borda");
  kit.colisor(x0, p.fundo, z0 - 0.32, x1, PODIO + 1.05, z0, "borda");
  kit.colisor(x0, p.fundo, z1, x1, PODIO + 1.05, z1 + 0.32, "borda");
  kit.colisor(x0, p.agua - 0.08, z0, x1, p.agua, z1, "agua");
}

function fileiraJanelas(kit, eixo, plano, a0, a1, y, n, largura = 0.85, altura = 1.55, dentro = -1) {
  for (let i = 0; i < n; i += 1) {
    const t = (i + 0.5) / n;
    const u = a0 + (a1 - a0) * t;
    if (eixo === "z") janelaEgipcia(kit, u, y, plano, "z", largura, altura, dentro);
    else janelaEgipcia(kit, plano, y, u, "x", largura, altura, dentro);
  }
}

function montarPodio(kit) {
  kit.zona("podio");
  const saia = (x0, x1, z0, z1) => {
    const fatias = 4;
    for (let i = 0; i < fatias; i += 1) {
      const t0 = i / fatias;
      const t1 = (i + 1) / fatias;
      const b0 = 0.85 * (1 - t0);
      const b1 = 0.85 * (1 - t1);
      kit.prisma(
        "arenito",
        [
          [x0 - b0, z0 - b0],
          [x1 + b0, z0 - b0],
          [x1 + b1, z1 + b1],
          [x0 - b1, z1 + b1],
        ],
        "y",
        PODIO * t0,
        PODIO * t1,
        { cor: i === fatias - 1 ? CORES.arenito : CORES.adobeEscuro },
      );
    }
  };
  saia(PALACIO.x0 - 0.2, PALACIO.x0 + 1.4, PALACIO.z0, PALACIO.z1);
  saia(PALACIO.x1 - 1.4, PALACIO.x1 + 0.2, PALACIO.z0, PALACIO.z1);
  saia(PALACIO.x0, PALACIO.x1, PALACIO.z0 - 0.2, PALACIO.z0 + 1.4);
  saia(PALACIO.x0, -6.2, PALACIO.z1 - 1.4, PALACIO.z1 + 0.2);
  saia(6.2, PALACIO.x1, PALACIO.z1 - 1.4, PALACIO.z1 + 0.2);
  for (const r of retangulosMenosPocos(PALACIO.x0, PALACIO.x1, PALACIO.z0, PALACIO.z1)) {
    kit.bloco("adobe", r.x[0], 0.2, r.z[0], r.x[1], PODIO, r.z[1], { cor: CORES.adobeEscuro });
    kit.colisor(r.x[0], 0, r.z[0], r.x[1], PODIO, r.z[1], "podio");
    kit.bloco("arenito", r.x[0], PODIO - 0.12, r.z[0], r.x[1], PODIO + 0.01, r.z[1], { cor: 0xc4a882 });
  }
  kit.bloco("arenito", PALACIO.x0 - 1.1, 0, PALACIO.z0 - 1.1, PALACIO.x1 + 1.1, 0.42, PALACIO.z0 - 0.15, { cor: CORES.arenito });
  kit.bloco("arenito", PALACIO.x0 - 1.1, 0, PALACIO.z1 + 0.15, PALACIO.x0 - 5.4, 0.42, PALACIO.z1 + 1.1, { cor: CORES.arenito });
  kit.bloco("arenito", 5.4, 0, PALACIO.z1 + 0.15, PALACIO.x1 + 1.1, 0.42, PALACIO.z1 + 1.1, { cor: CORES.arenito });
  kit.bloco("arenito", PALACIO.x0 - 1.1, 0, PALACIO.z0 - 0.15, PALACIO.x0 - 0.15, 0.42, PALACIO.z1 + 0.15, { cor: CORES.arenito });
  kit.bloco("arenito", PALACIO.x1 + 0.15, 0, PALACIO.z0 - 0.15, PALACIO.x1 + 1.1, 0.42, PALACIO.z1 + 0.15, { cor: CORES.arenito });
}

function montarEscadaFachada(kit) {
  const e = ESCADA_FACHADA;
  const medida = medirEscada(e.y0 - e.y1, e.z1 - e.z0);
  kit.zona("escada-fachada");
  for (let i = 0; i < medida.degraus; i += 1) {
    const zA = e.z1 - (i + 1) * medida.piso;
    const zB = e.z1 - i * medida.piso;
    const y = (i + 1) * medida.espelho;
    kit.bloco("arenito", e.x[0], 0, zA, e.x[1], y, zB, { cor: CORES.arenito, chanfro: 0.02 });
  }
  kit.rampa(e.x[0], e.x[1], e.z0, e.z1, e.y0, e.y1, -0.15, "escada");
  const fatias = 5;
  for (const lado of [-1, 1]) {
    const xInt = lado < 0 ? e.x[0] : e.x[1];
    const xExt = lado < 0 ? e.x[0] - 1.15 : e.x[1] + 1.15;
    for (let i = 0; i < fatias; i += 1) {
      const t0 = i / fatias;
      const t1 = (i + 1) / fatias;
      const y0 = PODIO * t0;
      const y1 = Math.min(PODIO + 0.85, PODIO * t1 + 0.55);
      const zA = e.z1 - (e.z1 - e.z0) * t1;
      const zB = e.z1 - (e.z1 - e.z0) * t0;
      const xa = Math.min(xInt, xExt);
      const xb = Math.max(xInt, xExt);
      kit.bloco("arenito", xa, 0, zA, xb, y1, zB, { cor: CORES.arenito });
    }
    kit.colisor(Math.min(xInt, xExt), 0, e.z0, Math.max(xInt, xExt), PODIO + 0.9, e.z1, "peitoril");
  }
  kit.bloco("arenito", e.x[0] - 1.15, PODIO - 0.16, e.z0 - 2.6, e.x[1] + 1.15, PODIO, e.z0 + 0.2, { cor: CORES.arenito });
  kit.colisor(e.x[0], PODIO - 0.2, e.z0 - 2.6, e.x[1], PODIO, e.z0 + 0.2, "piso");
}

function alaFachada(kit, x0, x1) {
  const z0 = 28.6;
  const z1 = FACHADA_Z;
  const frente = z1 - 2.15;
  kit.bloco("adobe", x0, PODIO, z0, x1, PODIO + 13.6, frente, { cor: CORES.adobe });
  kit.bloco("adobe", x0, PODIO + 5.55, frente, x1, PODIO + 13.6, z1, { cor: CORES.adobe });
  kit.bloco("adobe", x0, PODIO, frente, x0 + 1.15, PODIO + 5.55, z1, { cor: CORES.adobe });
  kit.bloco("adobe", x1 - 1.15, PODIO, frente, x1, PODIO + 5.55, z1, { cor: CORES.adobe });
  cornija(kit, x0, x1, z0, z1, PODIO + 13.6);
  ameias(kit, x0, x1, z0, z1, PODIO + 14.08, 1.28);
  galeriaArcada(kit, x0 + 1.3, x1 - 1.3, z1 - 0.04, PODIO + 0.12, 6, 2.05);
  fileiraJanelas(kit, "z", z1 + 0.06, x0 + 2.2, x1 - 2.2, PODIO + 6.35, 7, 0.82, 1.55, -1);
  fileiraJanelas(kit, "z", z1 + 0.06, x0 + 2.2, x1 - 2.2, PODIO + 9.25, 7, 0.78, 1.42, -1);
  fileiraJanelas(kit, "z", z1 + 0.06, x0 + 2.4, x1 - 2.4, PODIO + 11.65, 6, 0.7, 1.22, -1);
  const faceX = x0 < 0 ? x0 : x1;
  const dentroX = x0 < 0 ? 1 : -1;
  fileiraJanelas(kit, "x", faceX + (x0 < 0 ? -0.02 : 0.02), z0 + 1.6, z1 - 1.6, PODIO + 6.35, 4, 0.8, 1.5, dentroX);
  fileiraJanelas(kit, "x", faceX + (x0 < 0 ? -0.02 : 0.02), z0 + 1.6, z1 - 1.6, PODIO + 9.25, 4, 0.76, 1.38, dentroX);
  kit.colisor(x0, PODIO, z0, x1, PODIO + 13.6, z1, "ala");
}

function montarExterior(kit) {
  montarPodio(kit);
  montarEscadaFachada(kit);

  kit.zona("casca");
  muralhaBatida(kit, PALACIO.x0, -22.0, PALACIO.z0, -12.4, PODIO + 16.8, 1.35);
  muralhaBatida(kit, 28.2, PALACIO.x1, PALACIO.z0, -21.8, PODIO + 16.8, 1.25);
  muralhaBatida(kit, PALACIO.x0, -21.4, -12.2, 16.0, PODIO + 15.2, 1.05);
  muralhaBatida(kit, 51.3, PALACIO.x1, -21.6, 16.0, PODIO + 14.4, 0.85);
  muralhaBatida(kit, -22.0, 20.2, PALACIO.z0, PALACIO.z0 + 4.4, PODIO + 18.6, 0.95);

  kit.zona("alas");
  for (const [x0, x1] of [[-52.4, -17.2], [17.2, 52.4]]) {
    kit.bloco("adobe", x0, PODIO, 16.2, x1, PODIO + 11.8, 28.75, { cor: CORES.adobe });
    cornija(kit, x0, x1, 16.2, 28.75, PODIO + 11.8);
    fileiraJanelas(kit, "z", 28.58, x0 + 2.2, x1 - 2.2, PODIO + 6.2, 6, 0.8, 1.45, -1);
    kit.colisor(x0, PODIO, 16.2, x1, PODIO + 11.8, 28.55, "ala");
  }
  alaFachada(kit, -52.4, -17.2);
  alaFachada(kit, 17.2, 52.4);

  kit.zona("torre-menagem");
  kit.bloco("adobe", -16.8, PODIO + 8.0, -42.4, 16.8, PODIO + 24.6, -18.6, { cor: CORES.adobe, solido: "menagem" });
  kit.bloco("adobe", -15.4, PODIO + 24.6, -41.2, 15.4, PODIO + 26.4, -19.8, { cor: CORES.adobeEscuro });
  cornija(kit, -16.8, 16.8, -42.4, -18.6, PODIO + 26.4);
  ameias(kit, -16.8, 16.8, -42.4, -18.6, PODIO + 26.88, 1.25);
  fileiraJanelas(kit, "z", -18.52, -14.2, 14.2, PODIO + 11.2, 7, 1.02, 2.25, -1);
  fileiraJanelas(kit, "z", -18.52, -14.2, 14.2, PODIO + 15.6, 7, 0.94, 2.0, -1);
  fileiraJanelas(kit, "z", -18.52, -13.4, 13.4, PODIO + 19.6, 6, 0.86, 1.7, -1);
  fileiraJanelas(kit, "z", -18.52, -12.4, 12.4, PODIO + 23.0, 5, 0.78, 1.4, -1);
  fileiraJanelas(kit, "z", -42.48, -14.0, 14.0, PODIO + 12.6, 6, 0.95, 2.05, 1);
  fileiraJanelas(kit, "z", -42.48, -14.0, 14.0, PODIO + 17.2, 6, 0.88, 1.8, 1);
  fileiraJanelas(kit, "z", -42.48, -12.8, 12.8, PODIO + 21.6, 5, 0.8, 1.5, 1);
  fileiraJanelas(kit, "x", -16.88, -40.4, -20.4, PODIO + 12.8, 5, 0.9, 1.9, 1);
  fileiraJanelas(kit, "x", 16.88, -40.4, -20.4, PODIO + 12.8, 5, 0.9, 1.9, -1);
  fileiraJanelas(kit, "x", -16.88, -40.4, -20.4, PODIO + 18.4, 5, 0.82, 1.6, 1);
  fileiraJanelas(kit, "x", 16.88, -40.4, -20.4, PODIO + 18.4, 5, 0.82, 1.6, -1);

  pilono(kit, -16.8, -5.72, 34.55, FACHADA_Z + 0.2, PODIO + 18.8);
  pilono(kit, 5.72, 16.8, 34.55, FACHADA_Z + 0.2, PODIO + 18.8);
  fileiraJanelas(kit, "z", FACHADA_Z + 0.24, -14.6, -7.4, PODIO + 8.4, 2, 0.78, 1.45, -1);
  fileiraJanelas(kit, "z", FACHADA_Z + 0.24, -14.6, -7.4, PODIO + 12.2, 2, 0.74, 1.35, -1);
  fileiraJanelas(kit, "z", FACHADA_Z + 0.24, 7.4, 14.6, PODIO + 8.4, 2, 0.78, 1.45, -1);
  fileiraJanelas(kit, "z", FACHADA_Z + 0.24, 7.4, 14.6, PODIO + 12.2, 2, 0.74, 1.35, -1);
  kit.bloco("arenito", -5.55, PODIO + 6.05, 34.7, 5.55, PODIO + 7.15, FACHADA_Z + 0.05, { cor: CORES.arenito });
  kit.bloco("arenito", -5.7, PODIO + 7.15, 34.6, 5.7, PODIO + 8.55, FACHADA_Z + 0.12, { cor: CORES.ocre });
  kit.bloco("arenito", -4.55, PODIO + 8.55, 35.2, 4.55, PODIO + 8.95, FACHADA_Z - 0.4, { cor: CORES.arenito });
  cornija(kit, -5.5, 5.5, 34.55, FACHADA_Z + 0.2, PODIO + 8.95);
  for (const x of [-11.2, 11.2]) {
    kit.cilindro("madeira", x, PODIO + 19.6, FACHADA_Z - 0.4, 0.08, 4.4, { cor: CORES.madeira, lados: 8 });
    kit.bloco("linho", x, PODIO + 20.8, FACHADA_Z - 0.4, x + 1.35, PODIO + 21.7, FACHADA_Z - 0.28, { cor: 0xc45a38 });
  }

  torreCanto(kit, -48.2, 36.4, 10.4, PODIO + 18.8);
  torreCanto(kit, 48.2, 36.4, 10.4, PODIO + 18.8);
  torreCanto(kit, -48.2, -52.2, 10.4, PODIO + 19.8);
  torreCanto(kit, 48.2, -52.2, 10.4, PODIO + 19.8);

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
    const y = e.y0 + (i + 1) * medida.espelho;
    kit.bloco("arenito", e.x[0], e.y0, zA, e.x[1], y, zB, { cor: CORES.arenito });
  }
  kit.rampa(e.x[0], e.x[1], e.z1, e.z0, e.y1, e.y0, e.y0 - 0.15, "escada");
  kit.bloco("arenito", e.x[0], TERRACO_Y - 0.2, e.z1 - 1.4, -12.6, TERRACO_Y, e.z1, { cor: CORES.arenito });
  kit.colisor(e.x[0], TERRACO_Y - 0.28, e.z1 - 1.4, -12.6, TERRACO_Y, e.z1, "piso");

  kit.zona("jardim");
  for (const p of POCOS) poco(kit, p);
  kit.bloco("arenito", 28.0, PODIO + 0.02, 6.55, 49.2, PODIO + 0.055, 8.45, { cor: CORES.arenito });
  kit.bloco("arenito", 32.2, PODIO + 0.02, -18.6, 33.4, PODIO + 0.055, 13.6, { cor: CORES.arenito });
}

function montarColunas(kit) {
  kit.zona("colunas");
  kit.prototipo("coluna-patio", () => colunaPapiriforme(kit, 0, 0, 5.6, 0.44, false, 0));
  for (const c of COLUNAS) {
    const base = salaPorId[c.sala].y;
    if (c.sala === "patio") {
      kit.instancia("coluna-patio", c.x, base, c.z);
      kit.colisor(c.x - c.raio, base, c.z - c.raio, c.x + c.raio, base + c.altura, c.z + c.raio, "coluna");
    } else colunaPapiriforme(kit, c.x, c.z, c.altura, c.raio, true, base);
  }
}

export function montarPalacio(kit) {
  kit.zona("chao");
  kit.bloco("arenito", -22, -0.06, 59.4, 22, 0.01, 74, { cor: CORES.arenito });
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
    const porta = portaMadeira(kit, { ...p, y: PODIO });
    if (p.aberta) porta.abrir(true);
    portas.set(p.id, porta);
  }
  return portas;
}

export { ALTURA_HIPOSTILO, ALTURA_SALA };
