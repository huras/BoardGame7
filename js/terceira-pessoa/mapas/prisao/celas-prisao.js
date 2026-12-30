import * as THREE from "three";
import { colisaoCaixa } from "../fabrica/kit-modular.js";
import { referencial } from "./kit-prisao.js";
import { ALTURA, ALVOS, CELAS_ESPECIAIS, ESPESSURA, PORTA, SALA } from "./layout-prisao.js";

const MEIA = ESPESSURA / 2;

/** Cela de Glacia: quente e seca, para o gelo dela derreter antes de servir. */
export function montarCelaGelo(o) {
  const { m, lote, brilho, teto, bloco, parede, vidro, placa, col } = o;
  const s = SALA["cela-gelo"];
  const [x0, x1] = s.x;
  const [z0, z1] = s.z;
  const pd = PORTA.largura / 2;
  const janelas = [[-3.6, -1.8], [1.8, 3.6]];

  parede("z", z0, x0 - MEIA, x1 + MEIA, { vaos: [[-pd, pd, 0, PORTA.altura], ...janelas.map(([a, b]) => [a, b, 0.9, 2.9])] });
  parede("z", z1, x0 - MEIA, x1 + MEIA);
  parede("x", x0, z0, z1);
  parede("x", x1, z0, z1);

  /* Vidro duplo aquecido. */
  for (const [a, b] of janelas) {
    vidro("z", z0 - 0.12, a, b, 0.9, 2.9);
    vidro("z", z0 + 0.12, a, b, 0.9, 2.9);
    for (let y = 1.1; y < 2.9; y += 0.3) brilho.caixa(m.calorFraco, (a + b) / 2, y, z0, b - a, 0.012, 0.012);
    lote.caixa(m.aco, (a + b) / 2, 0.88, z0, b - a + 0.1, 0.06, 0.6);
    lote.caixa(m.aco, (a + b) / 2, 2.92, z0, b - a + 0.1, 0.06, 0.6);
  }
  /* Vedação aquecida da porta. */
  for (const lado of [-1, 1]) brilho.caixa(m.calorFraco, lado * (pd + 0.02), PORTA.altura / 2, z0 + 0.32, 0.04, PORTA.altura, 0.03);
  brilho.caixa(m.calorFraco, 0, 0.05, z0 + 0.36, PORTA.largura, 0.03, 0.04);

  /* Piso aquecido em placas. */
  for (let i = 0; i < 6; i += 1) {
    for (let j = 0; j < 5; j += 1) {
      const x = (i - 2.5) * 1.5;
      const z = z0 + 1.2 + j * 1.4;
      lote.caixa(m.grafite, x, 0.005, z, 1.4, 0.01, 1.3);
      brilho.caixa(m.calorFraco, x, 0.012, z, 1.2, 0.004, 0.03);
      brilho.caixa(m.calorFraco, x, 0.012, z, 0.03, 0.004, 1.1);
    }
  }

  /* Painéis aquecidos nas paredes. */
  const painel = (x, z, giro) => {
    const r = referencial(x, z, giro);
    r.caixa(lote, m.aco, 0, 1.6, 0.04, 1.3, 2.2, 0.08);
    for (let k = 0; k < 7; k += 1) r.caixa(brilho, m.calorFraco, 0, 0.7 + k * 0.3, -0.01, 1.1, 0.05, 0.02);
  };
  for (const x of [-1.8, 0, 1.8]) painel(x, z1 - MEIA - 0.08, Math.PI);
  for (const z of [1.6, 6.4]) painel(x0 + MEIA + 0.08, z, Math.PI / 2);
  for (const z of [1.8, 6.2]) painel(x1 - MEIA - 0.08, z, -Math.PI / 2);

  /* Aquecedores radiantes no teto. */
  for (const x of [-2.6, 0, 2.6]) {
    for (const z of [2.4, 5.6]) {
      teto.caixa(m.aco, x, ALTURA - 0.15, z, 1.6, 0.3, 0.9);
      for (let k = -2; k <= 2; k += 1) brilho.cilindro(m.calor, x, ALTURA - 0.33, z + k * 0.15, 0.035, 1.4, { eixo: "x", lados: 8 });
    }
  }

  /* Desumidificadores. */
  for (const [x, z, giro] of [[x0 + 0.7, 4.4, Math.PI / 2], [3.6, z1 - 0.7, Math.PI]]) {
    const r = referencial(x, z, giro);
    r.caixa(lote, m.branco, 0, 0.8, 0, 1.1, 1.6, 0.6);
    for (let k = 0; k < 8; k += 1) r.caixa(lote, m.grafite, 0, 0.5 + k * 0.12, -0.31, 0.9, 0.04, 0.02);
    r.caixa(brilho, m.verde, 0.35, 1.5, -0.31, 0.15, 0.05, 0.02);
    colisaoCaixa(col, x, 0.8, z, 1.1, 1.6, 0.6, giro);
  }
  placa("DESUMIDIFICADOR\nUMIDADE 4%", 3.6, 2.1, z1 - MEIA - 0.04, Math.PI, 1.4, 0.5, { cor: "#8fe8ff", fonte: "800 110px Arial, sans-serif" });

  /* Bebedouro lacrado e aquecido. */
  const bx = x0 + MEIA;
  lote.caixa(m.acoClaro, bx + 0.15, 1.2, 3.2, 0.3, 0.7, 0.6);
  lote.caixa(m.grafite, bx + 0.31, 1.15, 3.2, 0.02, 0.3, 0.35);
  brilho.caixa(m.calorFraco, bx + 0.32, 1.45, 3.2, 0.02, 0.04, 0.4);
  placa("ÁGUA LACRADA\n60 °C", bx + 0.04, 1.9, 3.2, Math.PI / 2, 0.8, 0.35, { cor: "#ffb070", fonte: "800 130px Arial, sans-serif" });

  /* Cama de metal. */
  bloco(m.aco, -3.9, 0.25, 6.4, 1.1, 0.5, 2.2);
  lote.caixa(m.colchao, -3.9, 0.55, 6.4, 1.0, 0.1, 2.1);

  /* Sensores de temperatura. */
  for (const [x, z] of [[x0 + MEIA + 0.05, 1], [x1 - MEIA - 0.05, 3], [2.4, z1 - MEIA - 0.05], [-2.4, z1 - MEIA - 0.05]]) {
    lote.caixa(m.branco, x, 3.4, z, 0.14, 0.2, 0.14);
    brilho.caixa(m.vermelho, x, 3.4, z, 0.16, 0.04, 0.16);
  }

  /* Grade de manutenção gasta. */
  const g = ALVOS.grade;
  const gx = x1 - MEIA;
  lote.caixa(m.grafite, gx - 0.02, g.y, g.z, 0.04, 0.9, 1.1);
  const grade = new THREE.Group();
  grade.position.set(gx - 0.06, g.y + 0.45, g.z);
  o.grupo.add(grade);
  for (let k = 0; k < 7; k += 1) {
    const barra = o.solta(new THREE.BoxGeometry(0.03, 0.06, 1.05), m.ferrugem, 0, -0.08 - k * 0.12, 0, grade);
    barra.rotation.x = k === 3 ? 0.12 : 0;
  }
  o.solta(new THREE.BoxGeometry(0.04, 0.9, 0.05), m.ferrugem, 0, -0.45, -0.53, grade);
  o.solta(new THREE.BoxGeometry(0.04, 0.9, 0.05), m.ferrugem, 0, -0.45, 0.53, grade);
  for (let k = 0; k < 3; k += 1) brilho.caixa(m.calor, gx - 0.045, g.y - 0.2 + k * 0.2, g.z, 0.01, 0.04, 0.9);
  placa("MANUTENÇÃO\nCIRCUITO TÉRMICO", gx - 0.04, 1.5, g.z, -Math.PI / 2, 1.1, 0.4, { cor: "#ffcc55", fonte: "800 110px Arial, sans-serif" });

  /* Trava da porta. */
  const trava = o.solta(new THREE.BoxGeometry(0.3, 0.4, 0.12), m.acoClaro, 0, ALVOS.trava.y, z0 + 0.16);
  const luzTrava = o.solta(new THREE.BoxGeometry(0.18, 0.05, 0.02), m.vermelho, 0, 0.1, 0.07, trava);

  /* Do lado de fora: leitura de temperatura e circuitos de reserva. */
  const fora = z0 - MEIA;
  lote.caixa(m.grafite, -2.65, 3.6, fora - 0.05, 1.8, 0.8, 0.1);
  const leitura = criarLeitura(o, -2.65, 3.6, fora - 0.11, Math.PI);
  placa("CONTENÇÃO · GELO", 2.65, 3.75, fora - 0.06, Math.PI, 1.8, 0.36, { cor: "#8fd8ff", fonte: "800 110px Arial, sans-serif" });
  placa("RESERVA A · B · C", 2.65, 3.3, fora - 0.06, Math.PI, 1.8, 0.28, { cor: "#ffb070", fonte: "800 100px Arial, sans-serif" });
  for (let k = 0; k < 3; k += 1) {
    const x = 2.0 + k * 0.7;
    lote.caixa(m.aco, x, 0.45, fora - 0.08, 0.5, 0.6, 0.16);
    brilho.caixa(m.calorFraco, x, 0.6, fora - 0.17, 0.3, 0.06, 0.02);
    lote.tubo(m.cobre, [x, 0.75, fora - 0.05], [x, 0.85, fora - 0.05], 0.03);
  }
  o.camera(x1 - 0.6, ALTURA - 0.4, z1 - 0.6, -Math.PI * 0.75);
  return { grade, trava, luzTrava, leitura };
}

function criarLeitura(o, x, y, z, giro) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 220;
  const ctx = canvas.getContext("2d");
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  o.disposaveis.push(tex, mat);
  const malha = o.solta(new THREE.PlaneGeometry(1.65, 0.71), mat, x, y, z);
  malha.rotation.y = giro;
  let ultimo = null;
  return (graus) => {
    const g = Math.round(graus);
    if (g === ultimo) return;
    ultimo = g;
    ctx.fillStyle = "#0a0d12";
    ctx.fillRect(0, 0, 512, 220);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#9aa6b4";
    ctx.font = "700 34px Arial, sans-serif";
    ctx.fillText("TEMPERATURA DA CELA", 256, 40, 480);
    ctx.fillStyle = g > 20 ? "#ff7a3a" : g > 0 ? "#ffd060" : "#7ad8ff";
    ctx.font = "900 110px Consolas, monospace";
    ctx.fillText(`${g} °C`, 256, 135, 480);
    tex.needsUpdate = true;
  };
}

/* ---------- outras celas ---------- */

const CELAS = {
  "cela-fogo"(o, r, L, P) {
    const { m, lote, brilho } = o;
    r.caixa(lote, m.ceramicaFria, 0, 0.02, P / 2, L, 0.04, P);
    r.caixa(lote, m.ceramicaFria, 0, ALTURA / 2, P - 0.03, L, ALTURA, 0.06);
    for (const s of [-1, 1]) {
      r.caixa(lote, m.ceramicaFria, s * (L / 2 - 0.03), ALTURA / 2, P / 2, 0.06, ALTURA, P);
      /* Serpentinas de resfriamento. */
      for (let k = 0; k < 6; k += 1) r.caixa(brilho, m.frio, s * (L / 2 - 0.08), 0.8 + k * 0.45, P / 2, 0.04, 0.05, P - 1);
    }
    /* Bicos de supressão a gás. */
    for (const u of [-3, 0, 3]) {
      for (const v of [2, 5]) {
        r.cilindro(lote, m.acoClaro, u, ALTURA - 0.2, v, 0.05, 0.4);
        r.cilindro(lote, m.cromo, u, ALTURA - 0.45, v, 0.12, 0.12, { raioTopo: 0.05 });
      }
    }
    r.caixa(lote, m.aco, 0, ALTURA - 0.05, 3.5, L, 0.1, 0.2);
    r.caixa(lote, m.ceramica, 0, 0.25, P - 1, 2.2, 0.5, 1);
  },
  "cela-eletricidade"(o, r, L, P) {
    const { m, lote, brilho } = o;
    r.caixa(lote, m.borracha, 0, 0.03, P / 2, L, 0.06, P);
    r.caixa(lote, m.borracha, 0, ALTURA / 2, P - 0.04, L, ALTURA, 0.08);
    for (const s of [-1, 1]) r.caixa(lote, m.borracha, s * (L / 2 - 0.04), ALTURA / 2, P / 2, 0.08, ALTURA, P);
    /* Gaiola de Faraday. */
    const cu = L / 2 - 0.8;
    const v0 = 0.8;
    const v1 = P - 0.8;
    const h = 3.6;
    for (let u = -cu; u <= cu + 0.01; u += 0.5) {
      r.caixa(lote, m.cobre, u, h / 2, v0, 0.025, h, 0.025);
      r.caixa(lote, m.cobre, u, h / 2, v1, 0.025, h, 0.025);
      r.caixa(lote, m.cobre, u, h, (v0 + v1) / 2, 0.025, 0.025, v1 - v0);
    }
    for (let v = v0; v <= v1 + 0.01; v += 0.5) {
      for (const s of [-1, 1]) r.caixa(lote, m.cobre, s * cu, h / 2, v, 0.025, h, 0.025);
      r.caixa(lote, m.cobre, 0, h, v, cu * 2, 0.025, 0.025);
    }
    for (let y = 0.5; y < h; y += 0.5) {
      r.caixa(lote, m.cobre, 0, y, v0, cu * 2, 0.025, 0.025);
      r.caixa(lote, m.cobre, 0, y, v1, cu * 2, 0.025, 0.025);
      for (const s of [-1, 1]) r.caixa(lote, m.cobre, s * cu, y, (v0 + v1) / 2, 0.025, 0.025, v1 - v0);
    }
    /* Isoladores de cerâmica. */
    for (const u of [-cu, cu]) {
      for (const v of [v0, v1]) {
        for (let k = 0; k < 5; k += 1) r.cilindro(lote, m.ceramica, u, 0.1 + k * 0.12, v, 0.14 - (k % 2) * 0.04, 0.1);
        r.cilindro(lote, m.isolante, u, h / 2 + 0.3, v, 0.07, h - 0.6);
      }
    }
    r.caixa(lote, m.ceramica, 0, 0.25, P / 2, 2, 0.5, 1);
    r.caixa(brilho, m.ambar, 0, ALTURA - 0.1, P / 2, 3, 0.05, 0.3);
  },
  "cela-forca"(o, r, L, P) {
    const { m, lote, brilho } = o;
    /* Concreto armado grosso. */
    r.caixa(lote, m.paredeEscura, 0, ALTURA / 2, P - 0.5, L, ALTURA, 1);
    for (const s of [-1, 1]) r.caixa(lote, m.paredeEscura, s * (L / 2 - 0.5), ALTURA / 2, P / 2, 1, ALTURA, P);
    r.caixa(lote, m.paredeEscura, 0, ALTURA - 0.4, P / 2, L, 0.8, P);
    /* Escoras hidráulicas. */
    for (const s of [-1, 1]) {
      for (const v of [1.5, 3.5, 5.5]) {
        const a = r.em(s * (L / 2 - 1), 0.3, v);
        const b = r.em(s * (L / 2 - 2.2), 3.4, v);
        const meio = a.map((c, i) => (c + b[i]) / 2);
        lote.tubo(m.amarelo, a, meio, 0.16);
        lote.tubo(m.cromo, meio, b, 0.09);
        r.caixa(lote, m.grafite, s * (L / 2 - 1.1), 0.2, v, 0.5, 0.4, 0.5);
      }
    }
    for (const v of [1.5, 3.5, 5.5]) r.caixa(lote, m.aco, 0, 3.6, v, L - 2, 0.4, 0.4);
    r.caixa(lote, m.aco, 0, 0.3, P - 1.6, 2.4, 0.6, 1);
    r.caixa(brilho, m.vermelho, 0, 3.3, P - 1.02, 2, 0.06, 0.04);
  },
  "cela-teleporte"(o, r, L, P) {
    const { m, lote, brilho } = o;
    const cv = P / 2;
    /* Câmara lacrada. */
    r.cilindro(lote, m.grafite, 0, 0.15, cv, 2.0, 0.3, { lados: 32 });
    r.cilindro(lote, m.grafite, 0, 3.3, cv, 2.0, 0.3, { lados: 32 });
    r.cilindro(brilho, m.vidroCela, 0, 1.7, cv, 1.8, 3.0, { lados: 32, abertoNasPontas: true });
    r.cilindro(lote, m.aco, 0, 0.55, cv, 0.5, 0.5);
    /* Campo supressor e pilares emissores. */
    const [cx, cz] = r.ponto(0, cv);
    const campo = o.solta(new THREE.SphereGeometry(2.7, 32, 20), m.campo, cx, 1.7, cz);
    o.animados.push((t) => campo.scale.setScalar(1 + Math.sin(t * 2) * 0.03));
    for (let k = 0; k < 6; k += 1) {
      const a = (k / 6) * Math.PI * 2;
      const u = Math.cos(a) * 3.2;
      const v = cv + Math.sin(a) * 2.9;
      r.cilindro(lote, m.aco, u, 1.5, v, 0.18, 3);
      r.cilindro(brilho, m.roxo, u, 3.1, v, 0.22, 0.25);
      r.cilindro(brilho, m.roxo, u, 1.5, v, 0.2, 0.08);
      r.cilindro(lote, m.grafite, u, 0.1, v, 0.35, 0.2);
    }
    for (const y of [0.32, 3.13]) r.cilindro(brilho, m.roxo, 0, y, cv, 2.02, 0.04, { lados: 32, abertoNasPontas: true });
  },
};

/** Celas especiais dos dois lados do corredor, fechadas e visíveis por janelas. */
export function montarCelasEspeciais(o) {
  const { m, lote, parede, vidro, placa } = o;
  for (const cela of CELAS_ESPECIAIS) {
    const s = SALA[cela.id];
    const frente = cela.lado < 0 ? s.x[1] : s.x[0];
    const fundo = cela.lado < 0 ? s.x[0] : s.x[1];
    const [z0, z1] = s.z;
    const zc = (z0 + z1) / 2;
    const L = z1 - z0 - ESPESSURA;
    const P = s.x[1] - s.x[0] - ESPESSURA;
    /* A frente da cela olha para o corredor. */
    const giro = cela.lado < 0 ? Math.PI / 2 : -Math.PI / 2;
    const r = referencial(frente + cela.lado * MEIA, zc, giro);

    parede("x", fundo, z0 - MEIA, z1 + MEIA, { mat: m.paredeEscura, vaos: [[zc - 2.2, zc + 2.2, 2.6, 4.2]] });
    vidro("x", fundo, zc - 2.2, zc + 2.2, 2.6, 4.2, m.vidroCela);
    parede("z", z0, s.x[0], s.x[1], { mat: m.paredeEscura });
    parede("z", z1, s.x[0], s.x[1], { mat: m.paredeEscura });
    o.brilho.caixa(m.vidroCela, cela.lado < 0 ? s.x[0] + 1.3 : s.x[1] - 1.3, ALTURA - 0.02, zc, 2.2, 0.04, 3.6);

    const fora = frente - cela.lado * MEIA;
    const pd = PORTA.largura / 2;
    if (cela.id === "cela-forca") {
      /* Porta blindada com um visor estreito e vão de extração. */
      parede("x", frente, z0, z1, { mat: m.paredeEscura, esp: 0.9, vaos: [[zc - pd, zc + pd, 0, PORTA.altura], [zc - 2.5, zc - pd - 0.15, 1.2, 2.4], [zc + pd + 0.15, zc + 2.5, 1.2, 2.4]] });
      vidro("x", frente, zc - 2.5, zc - pd - 0.15, 1.2, 2.4, m.vidroCela, 0.1);
      vidro("x", frente, zc + pd + 0.15, zc + 2.5, 1.2, 2.4, m.vidroCela, 0.1);
      const xf = frente - cela.lado * 0.45;
      for (const lado of [-1, 1]) {
        lote.caixa(m.aco, xf - cela.lado * 0.05, 0.6, zc + lado * 2.1, 0.1, 1.2, 1.4);
        lote.caixa(m.listras, xf - cela.lado * 0.11, 0.25, zc + lado * 2.1, 0.02, 0.3, 1.4);
      }
      for (const k of [-2, 2]) lote.cilindro(m.cromo, xf - cela.lado * 0.12, 0.8, zc + k * 1.1, 0.08, 0.06, { eixo: "x" });
      for (const lado of [-1, 1]) {
        lote.caixa(m.grafite, xf - cela.lado * 0.1, 1.5, zc + lado * 2.8, 0.2, 3, 0.4);
        lote.tubo(m.amarelo, [xf - cela.lado * 0.25, 0.2, zc + lado * 3.6], [xf - cela.lado * 0.25, 2.6, zc + lado * 2.9], 0.1);
      }
      lote.caixa(m.aco, xf - cela.lado * 0.05, 2.6, zc, 0.1, 0.4, 5.4);
      placa(`${cela.titulo}\n${cela.detalhe}`, xf - cela.lado * 0.06, 3.5, zc, giro, 4.2, 0.8, { cor: cela.cor, fonte: "800 80px Arial, sans-serif" });
    } else {
      parede("x", frente, z0, z1, { vaos: [[z0 + 1, zc - pd - 0.1, 0.6, 3.2], [zc - pd, zc + pd, 0, PORTA.altura], [zc + pd + 0.1, z1 - 1, 0.6, 3.2]] });
      vidro("x", frente, z0 + 1, zc - pd - 0.1, 0.6, 3.2, m.vidroCela);
      vidro("x", frente, zc + pd + 0.1, z1 - 1, 0.6, 3.2, m.vidroCela);
      for (const z of [z0 + 1.4, z1 - 1.4]) lote.caixa(m.grafite, frente, 1.9, z, 0.56, 2.6, 0.14);
      lote.caixa(m.listras, fora - cela.lado * 0.01, 0.3, zc, 0.02, 0.2, z1 - z0 - 2);
      placa(`${cela.titulo}\n${cela.detalhe}`, fora - cela.lado * 0.06, 3.85, zc, giro, 4.2, 0.8, { cor: cela.cor, fonte: "800 80px Arial, sans-serif" });
    }
    CELAS[cela.id](o, r, L, P);
  }
}
