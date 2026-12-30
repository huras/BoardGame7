import * as THREE from "three";
import { colisaoCaixa, escada, tubulacao } from "../fabrica/kit-modular.js";
import { montarCelaGelo, montarCelasEspeciais } from "./celas-prisao.js";
import { montarSalasTecnicas } from "./salas-tecnicas-prisao.js";
import {
  ALTURA, ALVOS, BLOCOS, ESCADAS, ESPESSURA, PISO, PORTA, PORTAS_CELA, SALA, SALAS, vaoEscada,
} from "./layout-prisao.js";

const MEIA = ESPESSURA / 2;
const PD = PORTA.largura / 2;
const VAO = [[-PD, PD, 0, PORTA.altura]];

function mesmoPiso(a, b) {
  return (a.y ?? 0) === (b.y ?? 0);
}

function sobrepoe(a0, a1, b0, b1) {
  const de = Math.max(a0, b0);
  const ate = Math.min(a1, b1);
  return ate - de > 0.4 ? [de, ate] : null;
}

function vizinhos(sala, face) {
  const lista = [];
  for (const o of SALAS) {
    if (o === sala || !mesmoPiso(sala, o)) continue;
    if (face === "x0" && Math.abs(o.x[1] - sala.x[0]) < 0.01) {
      const z = sobrepoe(sala.z[0], sala.z[1], o.z[0], o.z[1]);
      if (z) lista.push({ sala: o, vao: z });
    } else if (face === "x1" && Math.abs(o.x[0] - sala.x[1]) < 0.01) {
      const z = sobrepoe(sala.z[0], sala.z[1], o.z[0], o.z[1]);
      if (z) lista.push({ sala: o, vao: z });
    } else if (face === "z0" && Math.abs(o.z[1] - sala.z[0]) < 0.01) {
      const x = sobrepoe(sala.x[0], sala.x[1], o.x[0], o.x[1]);
      if (x) lista.push({ sala: o, vao: x });
    } else if (face === "z1" && Math.abs(o.z[0] - sala.z[1]) < 0.01) {
      const x = sobrepoe(sala.x[0], sala.x[1], o.x[0], o.x[1]);
      if (x) lista.push({ sala: o, vao: x });
    }
  }
  return lista;
}

function ehCela(id) {
  return id.startsWith("cela-");
}

function retangulosMenosFuros(sala, furos) {
  let pecas = [{ x: [...sala.x], z: [...sala.z] }];
  for (const f of furos) {
    const next = [];
    for (const p of pecas) {
      const ix0 = Math.max(p.x[0], f.x[0]);
      const ix1 = Math.min(p.x[1], f.x[1]);
      const iz0 = Math.max(p.z[0], f.z[0]);
      const iz1 = Math.min(p.z[1], f.z[1]);
      if (ix1 - ix0 < 0.05 || iz1 - iz0 < 0.05) {
        next.push(p);
        continue;
      }
      if (ix0 - p.x[0] > 0.08) next.push({ x: [p.x[0], ix0], z: [...p.z] });
      if (p.x[1] - ix1 > 0.08) next.push({ x: [ix1, p.x[1]], z: [...p.z] });
      if (iz0 - p.z[0] > 0.08) next.push({ x: [ix0, ix1], z: [p.z[0], iz0] });
      if (p.z[1] - iz1 > 0.08) next.push({ x: [ix0, ix1], z: [iz1, p.z[1]] });
    }
    pecas = next;
  }
  return pecas;
}

function laje(o, mat, sala, y, furos, tetoLote) {
  const { col } = o;
  const alvo = tetoLote ? o.teto : o.lote;
  for (const p of retangulosMenosFuros(sala, furos)) {
    const cx = (p.x[0] + p.x[1]) / 2;
    const cz = (p.z[0] + p.z[1]) / 2;
    const sx = p.x[1] - p.x[0] + (tetoLote ? 0 : ESPESSURA);
    const sz = p.z[1] - p.z[0] + (tetoLote ? 0 : ESPESSURA);
    alvo.caixa(mat, cx, y, cz, sx, 0.24, sz);
    colisaoCaixa(col, cx, y, cz, sx, tetoLote ? 0.24 : 0.5, sz);
  }
}

function furosPiso(s) {
  const furos = [];
  if (s.id.startsWith("acesso-")) {
    for (const e of ESCADAS) if (e.para === s.id && e.de.startsWith("manutencao-")) furos.push(vaoEscada(e));
  }
  if (s.id.startsWith("estudo-")) {
    for (const e of ESCADAS) if (e.para === s.id) furos.push(vaoEscada(e));
  }
  return furos;
}

function pisosETetos(o) {
  const { m } = o;
  for (const s of SALAS) {
    const y = s.y ?? 0;
    const pisoMat = s.id === "patio" ? m.asfalto : y < 0 ? m.grafite : m.pisoPolido;
    const furos = furosPiso(s);
    laje(o, pisoMat, s, y - 0.12, furos, false);
    if (s.id === "patio") continue;
    const tetoY = y + (s.altura ?? ALTURA) + 0.12;
    const furosTeto = [];
    if (s.id.startsWith("acesso-")) {
      for (const e of ESCADAS) if (e.de === s.id) furosTeto.push(vaoEscada(e));
    }
    if (s.id.startsWith("manutencao-")) {
      for (const e of ESCADAS) if (e.de === s.id) furosTeto.push(vaoEscada(e));
    }
    laje(o, m.tetoLab, { x: [s.x[0] - ESPESSURA / 2, s.x[1] + ESPESSURA / 2], z: [s.z[0] - ESPESSURA / 2, s.z[1] + ESPESSURA / 2] }, tetoY, furosTeto, true);
  }
  const patio = SALA.patio;
  o.lote.caixa(m.asfalto, 0, -0.25, (patio.z[0] + patio.z[1]) / 2 - 20, 64, 0.5, 44);
}

function cascaSala(o, s) {
  if (ehCela(s.id) || s.id === "patio") return;
  const { parede } = o;
  const y = s.y ?? 0;
  const altura = s.altura ?? ALTURA;
  const faces = [
    ["x", s.x[0], s.z[0] - MEIA, s.z[1] + MEIA, "x0"],
    ["x", s.x[1], s.z[0] - MEIA, s.z[1] + MEIA, "x1"],
    ["z", s.z[0], s.x[0], s.x[1], "z0"],
    ["z", s.z[1], s.x[0], s.x[1], "z1"],
  ];
  for (const [eixo, plano, de, ate, face] of faces) {
    const viz = vizinhos(s, face);
    if (viz.some((v) => ehCela(v.sala.id))) continue;
    const vaos = viz.map((v) => {
      const meio = (v.vao[0] + v.vao[1]) / 2;
      const meia = Math.min(PD + 0.3, (v.vao[1] - v.vao[0]) / 2 - 0.15);
      return [meio - meia, meio + meia, 0, Math.min(PORTA.altura, altura - 0.2)];
    });
    if (s.id === "corredor" && face === "z1") vaos.push([-PD, PD, 0, PORTA.altura]);
    if ((s.id === "pertences" || s.id === "controle" || s.id === "eclusa") && (face === "z0" || face === "z1")) {
      if (!vaos.some((v) => v[0] < 0 && v[1] > 0)) vaos.push([-PD, PD, 0, PORTA.altura]);
    }
    if (s.id.startsWith("estudo-")) {
      const bloco = BLOCOS.find((b) => s.id === `estudo-${b.id}`);
      const faceCela = bloco.lado < 0 ? "x1" : "x0";
      if (face === faceCela) {
        const zc = bloco.zc;
        vaos.push([zc - 2.4, zc + 2.4, 0.7, Math.min(2.8, altura - 0.3)]);
      }
    }
    parede(eixo, plano, de, ate, { vaos, altura, base: y, mat: y < 0 ? o.m.paredeEscura : o.m.parede });
    if (s.id.startsWith("estudo-")) {
      const bloco = BLOCOS.find((b) => s.id === `estudo-${b.id}`);
      const faceCela = bloco.lado < 0 ? "x1" : "x0";
      if (face === faceCela) o.vidro("x", plano, bloco.zc - 2.4, bloco.zc + 2.4, y + 0.7, y + Math.min(2.8, altura - 0.3), o.m.vidroCela);
    }
  }
  const cz = (s.z[0] + s.z[1]) / 2;
  const tetoSala = y + altura;
  if (!s.id.startsWith("corredor") && s.id !== "patio") o.luminaria((s.x[0] + s.x[1]) / 2, cz, 2.2, 0, o.m.luzLab, tetoSala);
}

function corredorDetalhe(o) {
  const { m, lote, brilho, placa } = o;
  const s = SALA.corredor;
  for (const lado of [-1, 1]) {
    lote.caixa(m.amarelo, lado * 1.6, 0.005, (s.z[0] + s.z[1]) / 2, 0.1, 0.01, s.z[1] - s.z[0] - 2);
    tubulacao(o.teto, m, [[lado * 4.1, ALTURA - 0.3, s.z[1]], [lado * 4.1, ALTURA - 0.3, s.z[0]]], 0.1, m.acoClaro);
  }
  for (let z = -2; z > s.z[0] + 2; z -= 6) o.luminaria(0, z, 2.4);
  for (const b of BLOCOS) {
    o.camera(-4.3, ALTURA - 0.4, b.zc, Math.PI / 2);
    o.alarme(4.3, 3.2, b.zc);
    lote.caixa(m.grafite, b.lado * 4.55, 1.2, b.zc, 0.28, 1.3, 1.2);
    brilho.caixa(m.tela, b.lado * 4.4, 1.4, b.zc, 0.02, 0.55, 0.9);
  }
  placa("ALA DE CONTENÇÃO MÁXIMA", 0, 3.95, s.z[0] + 0.3, 0, 4.4, 0.5, { cor: "#ffcc55", fonte: "800 90px Arial, sans-serif" });
}

function montarEscadas(o) {
  for (const e of ESCADAS) {
    escada(o.lote, o.m, o.col, e);
    const [fx, fz] = e.direcao === "-z" ? [0, -1] : [0, 1];
    const topoX = e.x + fx * e.comprimento;
    const topoZ = e.z + fz * e.comprimento;
    const topoY = e.base + e.altura;
    o.lote.caixa(o.m.grade, topoX, topoY - 0.04, topoZ + fz * 0.7, e.largura + 0.3, 0.08, 1.3);
    colisaoCaixa(o.col, topoX, topoY - 0.08, topoZ + fz * 0.7, e.largura + 0.3, 0.16, 1.3);
  }
}

function pertences(o) {
  const { m, lote, brilho, bloco, placa } = o;
  const s = SALA.pertences;
  for (const z of [s.z[0] + 3, (s.z[0] + s.z[1]) / 2, s.z[1] - 3]) o.luminaria(0, z, 3);

  for (let k = -4; k <= 4; k += 1) {
    if (k === 0) continue;
    const z = ALVOS.pertences.z + k * 1.15;
    bloco(m.marinho, s.x[0] + MEIA + 0.3, 1.1, z, 0.6, 2.2, 1.1);
    lote.caixa(m.acoClaro, s.x[0] + MEIA + 0.61, 1.1, z + 0.35, 0.03, 0.2, 0.05);
    lote.caixa(m.grafite, s.x[0] + MEIA + 0.61, 1.8, z, 0.02, 0.2, 0.6);
  }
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

  bloco(m.grafite, 2.5, 0.5, s.z[1] - 4, 3.5, 1, 0.8);
  lote.caixa(m.acoClaro, 2.5, 1.03, s.z[1] - 4, 3.6, 0.06, 0.9);
  o.postoGuarda(s.x[1] - 1.2, s.z[0] + 2.5, -Math.PI / 2);
  o.camera(s.x[1] - 0.6, ALTURA - 0.4, s.z[1] - 0.6, -Math.PI * 0.75);
  o.alarme(-3, 3.4, s.z[0] + MEIA + 0.15);
  return { roupa, brilhoRoupa };
}

function controle(o) {
  const { m, lote, brilho, bloco, placa } = o;
  const s = SALA.controle;
  const cz = (s.z[0] + s.z[1]) / 2;
  for (const x of [-4, 0, 4]) for (const z of [s.z[0] + 4, s.z[1] - 4]) o.luminaria(x, z, 2.4);

  const mx = s.x[0] + MEIA;
  lote.caixa(m.grafite, mx + 0.08, 2.2, cz, 0.16, 2.6, 9);
  for (let i = 0; i < 6; i += 1) {
    for (let j = 0; j < 2; j += 1) {
      const z = cz - 3.6 + i * 1.44;
      brilho.caixa((i + j) % 4 === 0 ? m.ambar : m.tela, mx + 0.17, 1.6 + j * 1.2, z, 0.02, 1.0, 1.3);
    }
  }
  o.postoGuarda(-4.5, cz + 3, -Math.PI / 2);
  o.postoGuarda(-4.5, cz - 3, -Math.PI / 2);

  for (let k = 0; k < 4; k += 1) {
    const z = s.z[1] - 1.5 - k * 1.0;
    bloco(m.grafite, s.x[1] - MEIA - 0.5, 1.1, z, 1, 2.2, 0.9);
    for (let j = 0; j < 6; j += 1) brilho.caixa(j % 2 ? m.verde : m.ciano, s.x[1] - MEIA - 1.01, 0.4 + j * 0.3, z, 0.02, 0.03, 0.5);
  }

  const c = ALVOS.console;
  const cx = c.x + 1.0;
  bloco(m.grafite, cx, 0.5, c.z, 1.0, 1.0, 2.4);
  lote.adicionar(new THREE.BoxGeometry(0.8, 0.06, 2.4), m.aco, [cx - 0.1, 1.08, c.z], [0, 0, 0.35]);
  lote.caixa(m.grafite, cx + 0.35, 1.7, c.z, 0.12, 1.1, 2.2);
  const matTela = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xff3040, emissiveIntensity: 0.7 });
  o.disposaveis.push(matTela);
  const tela = o.solta(new THREE.BoxGeometry(0.02, 0.9, 2.0), matTela, cx + 0.28, 1.7, c.z);
  for (let k = 0; k < 8; k += 1) brilho.caixa(k % 3 ? m.saida : m.emergencia, cx - 0.3, 1.06, c.z - 0.9 + k * 0.26, 0.08, 0.04, 0.12);
  placa("CONTROLE DA ECLUSA", cx + 0.25, 2.6, c.z, -Math.PI / 2, 2.2, 0.4, { cor: "#ffcc55", fonte: "800 110px Arial, sans-serif" });
  placa("SALA DE CONTROLE", -4.5, 3.95, s.z[0] + MEIA + 0.06, 0, 3.4, 0.5, { fonte: "800 100px Arial, sans-serif" });

  o.camera(s.x[0] + 0.6, ALTURA - 0.4, s.z[0] + 0.6, Math.PI / 4);
  o.camera(s.x[1] - 0.6, ALTURA - 0.4, s.z[1] - 0.6, -Math.PI * 0.75);
  o.alarme(2.5, 3.4, s.z[0] + MEIA + 0.15);
  o.alarme(-2.5, 3.4, s.z[0] + MEIA + 0.15);
  return { tela, matTela };
}

function eclusa(o) {
  const { m, lote, brilho, placa } = o;
  const s = SALA.eclusa;
  const cz = (s.z[0] + s.z[1]) / 2;
  for (let z = s.z[1] - 1.5; z > s.z[0] + 1; z -= 1.5) {
    for (const lado of [-1, 1]) {
      lote.caixa(m.aco, lado * 2.65, ALTURA / 2, z, 0.2, ALTURA, 0.3);
      brilho.caixa(m.ambar, lado * 2.54, 2, z, 0.02, 1.6, 0.06);
    }
    lote.caixa(m.listras, 0, 0.005, z, 5.4, 0.01, 0.2);
  }
  o.luminaria(0, cz, 2, Math.PI / 2);
  placa("ECLUSA DE SEGURANÇA", -2.5, 3.6, cz, Math.PI / 2, 3, 0.45, { cor: "#ffcc55", fonte: "800 100px Arial, sans-serif" });
  o.camera(2.3, ALTURA - 0.4, s.z[1] - 1, -Math.PI * 0.75);
}

function torre(o, x, z, alvoZ) {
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
  const base = Math.atan2(-x, alvoZ - z);
  o.animados.push((t) => (holofote.rotation.y = base + Math.sin(t * 0.4 + x) * 0.7));
}

function patio(o) {
  const { m, lote, brilho, parede, bloco, placa } = o;
  const s = SALA.patio;
  const H = 7;
  const cz = (s.z[0] + s.z[1]) / 2;
  const muro = { mat: m.paredeEscura, altura: H, esp: 1 };
  parede("x", s.x[0], s.z[0], s.z[1], muro);
  parede("x", s.x[1], s.z[0], s.z[1], muro);
  parede("z", s.z[1], s.x[0] - 0.5, -3.25, muro);
  parede("z", s.z[1], 3.25, s.x[1] + 0.5, muro);
  lote.caixa(m.paredeEscura, 0, (ALTURA + H) / 2, s.z[1], 6.5, H - ALTURA, 1);
  parede("z", s.z[0], s.x[0] - 0.5, s.x[1] + 0.5, { ...muro, vaos: [[-3, 3, 0, 5]] });

  for (const lado of [-1, 1]) {
    for (let z = s.z[0]; z <= s.z[1]; z += 4) lote.caixa(m.aco, lado * 22, H + 0.5, z, 0.08, 1, 0.08);
    for (const y of [0.3, 0.6, 0.9]) lote.caixa(m.acoClaro, lado * 22, H + y, cz, 0.03, 0.03, s.z[1] - s.z[0]);
  }
  for (const y of [0.3, 0.6, 0.9]) lote.caixa(m.acoClaro, 0, H + y, s.z[0], 44, 0.03, 0.03);

  for (const x of [-22, 22]) for (const z of [s.z[1], s.z[0]]) torre(o, x, z, ALVOS.saida.z);

  for (const lado of [-1, 1]) {
    bloco(m.aco, lado * 3.3, 2.8, s.z[0], 0.6, 5.6, 1.4);
    bloco(m.paredeMetal, lado * 3.4, 2.4, s.z[0] - 2, 0.2, 4.8, 3);
    brilho.caixa(m.verde, lado * 3.3, 5.7, s.z[0] + 0.6, 0.3, 0.2, 0.3);
  }
  placa("SAÍDA", 0, 6, s.z[0] + 0.56, 0, 3, 0.9, { cor: "#6aff9a", fonte: "900 200px Arial, sans-serif" });
  colisaoCaixa(o.col, 0, 2, s.z[0] - 4, 8, 4, 0.5);
  brilho.caixa(m.saida, 0, 0.01, ALVOS.saida.z, 5, 0.02, 0.15);

  for (const [x, z, g] of [[-8, cz + 8, 0.3], [9, cz + 6, -0.4], [-4.5, cz - 2, 0], [10, cz - 6, 0.5], [-11, cz - 9, -0.2]]) {
    bloco(m.concreto, x, 0.6, z, 3, 1.2, 0.7, g);
    lote.caixa(m.listras, x, 1.0, z, 3.02, 0.2, 0.72, g);
  }
  for (const [x, z] of [[-16, cz], [16, cz - 2]]) bloco(m.conteinerAzul, x, 1.3, z, 2.4, 2.6, 6);
  bloco(m.concreto, 12, 1.5, s.z[1] - 4, 4, 3, 3);
  lote.caixa(m.teto, 12, 3.1, s.z[1] - 4, 4.4, 0.2, 3.4);
  brilho.caixa(m.ceu, 12, 1.8, s.z[1] - 5.52, 3, 0.8, 0.04);
  o.alarme(12, 3.25, s.z[1] - 4);
  o.alarme(-6, 4, s.z[1] - 0.7);
  o.camera(-3.6, 4.2, s.z[1] - 0.8, Math.PI);
  for (let z = s.z[1] - 4; z > s.z[0] + 4; z -= 4) lote.caixa(m.amarelo, 0, 0.005, z, 0.15, 0.01, 2);
}

function vaosCelas(o) {
  /* Recorte visual: a porta da cela especial fica no vão da frente, já aberto pela cela. */
  for (const p of PORTAS_CELA) {
    o.lote.caixa(o.m.listras, p.plano, 0.02, p.z, 0.2, 0.02, PORTA.largura);
  }
}

/** Monta toda a geometria da prisão e devolve as peças que a fuga mexe. */
export function montarPrisao(o) {
  pisosETetos(o);
  const gelo = montarCelaGelo(o);
  montarCelasEspeciais(o);
  for (const s of SALAS) cascaSala(o, s);
  montarEscadas(o);
  corredorDetalhe(o);
  vaosCelas(o);
  montarSalasTecnicas(o);
  const salaPertences = pertences(o);
  const salaControle = controle(o);
  eclusa(o);
  patio(o);
  return { gelo, pertences: salaPertences, controle: salaControle };
}
