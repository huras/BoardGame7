import * as THREE from "three";
import { colisaoCaixa, tubulacao } from "../fabrica/kit-modular.js";
import { montarCelaGelo, montarCelasEspeciais } from "./celas-prisao.js";
import { ALTURA, ALVOS, ESPESSURA, PORTA, SALA, SALAS } from "./layout-prisao.js";

const MEIA = ESPESSURA / 2;
const PD = PORTA.largura / 2;
const VAO = [[-PD, PD, 0, PORTA.altura]];

function pisosETetos(o) {
  const { m, lote, teto, col } = o;
  lote.caixa(m.pisoPolido, 0, -0.25, -28, 26, 0.5, 73);
  colisaoCaixa(col, 0, -0.5, -48, 40, 1, 116);
  for (const s of SALAS) {
    if (s.id === "patio") continue;
    const cx = (s.x[0] + s.x[1]) / 2;
    const cz = (s.z[0] + s.z[1]) / 2;
    const sx = s.x[1] - s.x[0] + ESPESSURA;
    const sz = s.z[1] - s.z[0] + ESPESSURA;
    teto.caixa(m.tetoLab, cx, ALTURA + 0.15, cz, sx, 0.3, sz);
    colisaoCaixa(col, cx, ALTURA + 0.15, cz, sx, 0.3, sz);
  }
}

function corredor(o) {
  const { m, lote, brilho, parede, placa } = o;
  for (const lado of [-1, 1]) {
    const x = lado * 4;
    parede("x", x, -3, 0);
    parede("x", x, -16, -14);
    parede("x", x, -30, -27);
    lote.caixa(m.amarelo, lado * 1.4, 0.005, -15, 0.1, 0.01, 29);
    tubulacao(o.teto, m, [[lado * 3.2, ALTURA - 0.3, 0], [lado * 3.2, ALTURA - 0.3, -30]], 0.1, m.acoClaro);
  }
  for (let z = -2; z > -30; z -= 4) o.luminaria(0, z, 2.4);
  for (const z of [-1.5, -15, -28.5]) {
    o.camera(-3.4, ALTURA - 0.4, z, Math.PI / 2);
    o.alarme(3.4, 3.2, z);
    lote.caixa(m.aco, 3.6, 3.17, z, 0.4, 0.04, 0.2);
  }
  /* Posto de guarda embutido entre as celas. */
  lote.caixa(m.grafite, -3.6, 1.2, -15, 0.3, 1.4, 1.4);
  brilho.caixa(m.tela, -3.44, 1.4, -15, 0.02, 0.6, 1.0);
  placa("ALA DE CONTENÇÃO MÁXIMA", 0, 3.95, -29.7, 0, 4.4, 0.5, { cor: "#ffcc55", fonte: "800 90px Arial, sans-serif" });
}

function pertences(o) {
  const { m, lote, brilho, parede, bloco, placa } = o;
  const s = SALA.pertences;
  parede("z", s.z[1], s.x[0] - MEIA, s.x[1] + MEIA, { vaos: VAO });
  parede("x", s.x[0], s.z[0], s.z[1]);
  parede("x", s.x[1], s.z[0], s.z[1]);
  for (const z of [-33, -36, -39]) o.luminaria(0, z, 3);

  /* Armários de pertences. */
  for (let k = -4; k <= 4; k += 1) {
    if (k === 0) continue;
    const z = ALVOS.pertences.z + k * 1.15;
    bloco(m.marinho, s.x[0] + MEIA + 0.3, 1.1, z, 0.6, 2.2, 1.1);
    lote.caixa(m.acoClaro, s.x[0] + MEIA + 0.61, 1.1, z + 0.35, 0.03, 0.2, 0.05);
    lote.caixa(m.grafite, s.x[0] + MEIA + 0.61, 1.8, z, 0.02, 0.2, 0.6);
  }
  /* Armário de Glacia. */
  const a = ALVOS.pertences;
  const ax = s.x[0] + MEIA + 0.3;
  bloco(m.grafite, ax - 0.25, 1.1, a.z, 0.1, 2.2, 1.1);
  for (const d of [-0.52, 0.52]) lote.caixa(m.acoClaro, ax, 1.1, a.z + d, 0.6, 2.2, 0.06);
  lote.caixa(m.acoClaro, ax, 2.17, a.z, 0.6, 0.06, 1.1);
  lote.caixa(m.acoClaro, ax, 0.9, a.z, 0.6, 0.04, 1.0);
  colisaoCaixa(o.col, ax, 1.1, a.z, 0.6, 2.2, 1.1);
  const roupa = o.solta(new THREE.BoxGeometry(0.4, 0.18, 0.6), m.marinho, ax, 1.02, a.z);
  const brilhoRoupa = o.solta(new THREE.BoxGeometry(0.02, 0.04, 0.9), m.frio, ax + 0.3, 2.05, a.z);
  placa("GLACIA · 0713", s.x[0] + MEIA + 0.04, 2.6, a.z, Math.PI / 2, 1.4, 0.35, { cor: "#8fd8ff", fonte: "800 140px Arial, sans-serif" });
  placa("PERTENCES DOS DETENTOS", 0, 3.95, s.z[0] + MEIA + 0.06, 0, 4, 0.5, { cor: "#e8eef5", fonte: "800 90px Arial, sans-serif" });

  /* Balcão e posto de guarda. */
  bloco(m.grafite, 2.5, 0.5, -34, 3.5, 1, 0.8);
  lote.caixa(m.acoClaro, 2.5, 1.03, -34, 3.6, 0.06, 0.9);
  o.postoGuarda(s.x[1] - 1.2, -39.5, -Math.PI / 2);
  for (let k = 0; k < 4; k += 1) {
    bloco(m.madeira, s.x[1] - 0.9, 0.4 + (k % 2) * 0.8, -31.5 - Math.floor(k / 2) * 1.1, 0.8, 0.8, 0.9);
  }
  brilho.caixa(m.ambar, s.x[1] - MEIA - 0.02, 3, -33, 0.03, 0.08, 3);
  o.camera(s.x[1] - 0.6, ALTURA - 0.4, s.z[1] - 0.6, -Math.PI * 0.75);
  o.alarme(-3, 3.4, s.z[0] + MEIA + 0.15);
  return { roupa, brilhoRoupa };
}

function controle(o) {
  const { m, lote, brilho, parede, bloco, placa } = o;
  const s = SALA.controle;
  parede("z", s.z[1], s.x[0] - MEIA, s.x[1] + MEIA, { vaos: VAO });
  parede("z", s.z[0], s.x[0] - MEIA, s.x[1] + MEIA, { vaos: VAO });
  parede("x", s.x[0], s.z[0], s.z[1]);
  parede("x", s.x[1], s.z[0], s.z[1]);
  for (const x of [-4, 0, 4]) for (const z of [-46, -52]) o.luminaria(x, z, 2.4);

  /* Parede de monitores. */
  const mx = s.x[0] + MEIA;
  lote.caixa(m.grafite, mx + 0.08, 2.2, -49, 0.16, 2.6, 9);
  for (let i = 0; i < 6; i += 1) {
    for (let j = 0; j < 2; j += 1) {
      const z = -52.6 + i * 1.44;
      brilho.caixa((i + j) % 4 === 0 ? m.ambar : m.tela, mx + 0.17, 1.6 + j * 1.2, z, 0.02, 1.0, 1.3);
    }
  }
  o.postoGuarda(-4.5, -46, -Math.PI / 2);
  o.postoGuarda(-4.5, -52, -Math.PI / 2);

  /* Racks de servidores. */
  for (let k = 0; k < 4; k += 1) {
    const z = -43.5 - k * 1.0;
    bloco(m.grafite, s.x[1] - MEIA - 0.5, 1.1, z, 1, 2.2, 0.9);
    for (let j = 0; j < 6; j += 1) brilho.caixa(j % 2 ? m.verde : m.ciano, s.x[1] - MEIA - 1.01, 0.4 + j * 0.3, z, 0.02, 0.03, 0.5);
  }

  /* Console da eclusa. */
  const c = ALVOS.console;
  const cx = c.x + 1.0;
  bloco(m.grafite, cx, 0.5, c.z, 1.0, 1.0, 2.4);
  lote.adicionar(new THREE.BoxGeometry(0.8, 0.06, 2.4), m.aco, [cx - 0.1, 1.08, c.z], [0, 0, 0.35]);
  lote.caixa(m.grafite, cx + 0.35, 1.7, c.z, 0.12, 1.1, 2.2);
  const matTela = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xff3040, emissiveIntensity: 0.7 });
  o.disposaveis.push(matTela);
  const tela = o.solta(new THREE.BoxGeometry(0.02, 0.9, 2.0), matTela, cx + 0.28, 1.7, c.z);
  for (let k = 0; k < 8; k += 1) brilho.caixa(k % 3 ? m.saida : m.emergencia, cx - 0.3, 1.06, c.z - 0.9 + k * 0.26, 0.08, 0.04, 0.12);
  for (let k = 0; k < 4; k += 1) lote.caixa(m.grafite, cx + 0.265, 1.4 + k * 0.2, c.z - 0.2, 0.01, 0.05, 1.2 - k * 0.2);
  placa("CONTROLE DA ECLUSA", cx + 0.25, 2.6, c.z, -Math.PI / 2, 2.2, 0.4, { cor: "#ffcc55", fonte: "800 110px Arial, sans-serif" });
  placa("SALA DE CONTROLE", -4.5, 3.95, s.z[0] + MEIA + 0.06, 0, 3.4, 0.5, { fonte: "800 100px Arial, sans-serif" });

  o.camera(s.x[0] + 0.6, ALTURA - 0.4, s.z[0] + 0.6, Math.PI / 4);
  o.camera(s.x[1] - 0.6, ALTURA - 0.4, s.z[1] - 0.6, -Math.PI * 0.75);
  o.alarme(2.5, 3.4, s.z[0] + MEIA + 0.15);
  o.alarme(-2.5, 3.4, s.z[0] + MEIA + 0.15);
  return { tela, matTela };
}

function eclusa(o) {
  const { m, lote, brilho, parede, placa } = o;
  const s = SALA.eclusa;
  parede("x", s.x[0], s.z[0], s.z[1], { mat: m.paredeMetal });
  parede("x", s.x[1], s.z[0], s.z[1], { mat: m.paredeMetal });
  parede("z", s.z[0], s.x[0] - MEIA, s.x[1] + MEIA, { mat: m.paredeMetal, vaos: VAO });
  for (let z = s.z[1] - 1.5; z > s.z[0] + 1; z -= 1.5) {
    for (const lado of [-1, 1]) {
      lote.caixa(m.aco, lado * 2.65, ALTURA / 2, z, 0.2, ALTURA, 0.3);
      brilho.caixa(m.ambar, lado * 2.54, 2, z, 0.02, 1.6, 0.06);
    }
    lote.caixa(m.listras, 0, 0.005, z, 5.4, 0.01, 0.2);
  }
  o.luminaria(0, -60, 2, Math.PI / 2);
  placa("ECLUSA DE SEGURANÇA", -2.5, 3.6, -60, Math.PI / 2, 3, 0.45, { cor: "#ffcc55", fonte: "800 100px Arial, sans-serif" });
  o.camera(2.3, ALTURA - 0.4, -57, -Math.PI * 0.75);
}

function torre(o, x, z) {
  const { m, lote, brilho, bloco } = o;
  bloco(m.concreto, x, 4, z, 2.4, 8, 2.4);
  lote.caixa(m.aco, x, 8.1, z, 4, 0.2, 4);
  lote.caixa(m.grafite, x, 9.2, z, 3.2, 2, 3.2);
  brilho.caixa(m.ceu, x, 9.4, z, 3.25, 0.9, 3.25);
  lote.caixa(m.teto, x, 10.35, z, 4.2, 0.3, 4.2);
  const holofote = new THREE.Group();
  holofote.position.set(x, 10.8, z);
  o.grupo.add(holofote);
  o.solta(new THREE.CylinderGeometry(0.3, 0.25, 0.5, 14).rotateX(Math.PI / 2), m.grafite, 0, 0, 0, holofote);
  o.solta(new THREE.CircleGeometry(0.26, 14), m.lampada, 0, 0, 0.26, holofote);
  const feixe = o.solta(new THREE.CylinderGeometry(0.25, 3, 18, 20, 1, true).translate(0, -9, 0).rotateX(-Math.PI / 2), m.feixe, 0, 0, 0.3, holofote);
  feixe.renderOrder = 5;
  holofote.rotation.order = "YXZ";
  holofote.rotation.x = 0.6;
  const base = Math.atan2(-x, -84 - z);
  o.animados.push((t) => (holofote.rotation.y = base + Math.sin(t * 0.4 + x) * 0.7));
}

function patio(o) {
  const { m, lote, brilho, parede, bloco, placa } = o;
  const s = SALA.patio;
  const H = 7;
  lote.caixa(m.asfalto, 0, -0.25, -84, 60, 0.5, 40);
  lote.caixa(m.asfalto, 0, -0.25, -124, 60, 0.5, 40);
  const muro = { mat: m.paredeEscura, altura: H, esp: 1 };
  parede("x", s.x[0], s.z[0], s.z[1], muro);
  parede("x", s.x[1], s.z[0], s.z[1], muro);
  parede("z", s.z[1], s.x[0] - 0.5, -3.25, muro);
  parede("z", s.z[1], 3.25, s.x[1] + 0.5, muro);
  lote.caixa(m.paredeEscura, 0, (ALTURA + H) / 2, s.z[1], 6.5, H - ALTURA, 1);
  parede("z", s.z[0], s.x[0] - 0.5, s.x[1] + 0.5, { ...muro, vaos: [[-3, 3, 0, 5]] });

  /* Arame no alto dos muros. */
  for (const lado of [-1, 1]) {
    for (let z = s.z[0]; z <= s.z[1]; z += 4) lote.caixa(m.aco, lado * 18, H + 0.5, z, 0.08, 1, 0.08);
    for (const y of [0.3, 0.6, 0.9]) lote.caixa(m.acoClaro, lado * 18, H + y, -84, 0.03, 0.03, 40);
  }
  for (const y of [0.3, 0.6, 0.9]) lote.caixa(m.acoClaro, 0, H + y, s.z[0], 36, 0.03, 0.03);

  for (const x of [-18, 18]) for (const z of [-64, -104]) torre(o, x, z);

  /* Saída: portão aberto. */
  for (const lado of [-1, 1]) {
    bloco(m.aco, lado * 3.3, 2.8, s.z[0], 0.6, 5.6, 1.4);
    bloco(m.paredeMetal, lado * 3.4, 2.4, s.z[0] - 2, 0.2, 4.8, 3);
    brilho.caixa(m.verde, lado * 3.3, 5.7, s.z[0] + 0.6, 0.3, 0.2, 0.3);
  }
  placa("SAÍDA", 0, 6, s.z[0] + 0.56, 0, 3, 0.9, { cor: "#6aff9a", fonte: "900 200px Arial, sans-serif" });
  colisaoCaixa(o.col, 0, 2, s.z[0] - 4, 8, 4, 0.5);
  brilho.caixa(m.saida, 0, 0.01, ALVOS.saida.z, 5, 0.02, 0.15);

  /* Coberturas e barreiras. */
  for (const [x, z, g] of [[-8, -72, 0.3], [9, -74, -0.4], [-4.5, -86, 0], [10, -90, 0.5], [-11, -93, -0.2]]) {
    bloco(m.concreto, x, 0.6, z, 3, 1.2, 0.7, g);
    lote.caixa(m.listras, x, 1.0, z, 3.02, 0.2, 0.72, g);
  }
  for (const [x, z] of [[-14, -80], [14, -82]]) {
    bloco(m.conteinerAzul, x, 1.3, z, 2.4, 2.6, 6);
  }
  /* Guarita. */
  bloco(m.concreto, 12, 1.5, -68, 4, 3, 3);
  lote.caixa(m.teto, 12, 3.1, -68, 4.4, 0.2, 3.4);
  brilho.caixa(m.ceu, 12, 1.8, -69.52, 3, 0.8, 0.04);
  o.alarme(12, 3.25, -68);
  o.alarme(-6, 4, s.z[1] - 0.7);
  o.camera(-3.6, 4.2, s.z[1] - 0.8, Math.PI);
  for (let z = -68; z > -100; z -= 4) lote.caixa(m.amarelo, 0, 0.005, z, 0.15, 0.01, 2);
}

/** Monta toda a geometria da prisão e devolve as peças que a fuga mexe. */
export function montarPrisao(o) {
  pisosETetos(o);
  const gelo = montarCelaGelo(o);
  montarCelasEspeciais(o);
  corredor(o);
  const salaPertences = pertences(o);
  const salaControle = controle(o);
  eclusa(o);
  patio(o);
  return { gelo, pertences: salaPertences, controle: salaControle };
}
