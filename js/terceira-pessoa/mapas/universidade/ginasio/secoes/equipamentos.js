import * as THREE from "three";
import { porta } from "../../comum/kit/arquitetura.js";
import { deGeometria } from "../../comum/kit/formas.js";
import { CORREDORES, ENTRADAS, LADOS, PE_DIREITO_CORREDOR, PISO, PLACAR, PROTECOES } from "../layout/layout-ginasio.js";
import { CESTAS, FIBA } from "../layout/quadra.js";
import { banzoInferior } from "./cobertura.js";
import { COR, noLado } from "./comum.js";
import { texturaEstandarte, texturaFaixa, texturaPlacar, texturaRede, texturaSaida } from "./placas.js";

/** Materiais próprios dos equipamentos. */
export function registrarMateriaisEquipamentos(mats) {
  const comTextura = (nome, tex, mat, luz) => {
    if (tex) mat.userData.texturaPropria = tex;
    return mats.adicionar(nome, mat, luz);
  };
  const emissivo = (nome, tex, forca, reserva) => {
    const mat = new THREE.MeshBasicMaterial({ map: tex, color: tex ? new THREE.Color(forca, forca, forca) : new THREE.Color(reserva), vertexColors: true });
    mat.userData.semSombra = true;
    mat.userData.semReceber = true;
    comTextura(nome, tex, mat, false);
  };
  const impresso = (nome, tex, reserva) => comTextura(nome, tex, new THREE.MeshStandardMaterial({ map: tex, color: tex ? 0xffffff : reserva, roughness: 0.7, vertexColors: true }), { variacao: 0 });
  emissivo("placar", texturaPlacar(), 1.8, 0x101418);
  emissivo("saida", texturaSaida(), 1.6, 0x10a050);
  impresso("faixa", texturaFaixa(), COR.time);
  impresso("estandarte", texturaEstandarte(), 0x8e2a26);
  const rede = texturaRede();
  comTextura("rede", rede, new THREE.MeshStandardMaterial({ map: rede, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.8, vertexColors: true, transparent: !rede, opacity: rede ? 1 : 0.3 }), { variacao: 0 });
  const acrilico = new THREE.MeshStandardMaterial({ color: 0xdfeaf2, roughness: 0.08, transparent: true, opacity: 0.22, depthWrite: false, vertexColors: true });
  acrilico.userData.semSombra = true;
  comTextura("acrilico", null, acrilico, { variacao: 0 });
}

function formas() {
  const aro = new THREE.TorusGeometry(FIBA.raioAro + 0.01, 0.012, 8, 32).rotateX(Math.PI / 2);
  const rede = new THREE.CylinderGeometry(FIBA.raioAro, 0.14, 0.42, 16, 1, true);
  const f = { aro: deGeometria(aro), rede: deGeometria(rede) };
  aro.dispose();
  rede.dispose();
  return f;
}

/** Tabela, aro e rede. Origem no chão sob a face da tabela, +Z para a quadra. */
function cesta(kit, f, vidro) {
  const w = FIBA.tabelaLargura / 2, y0 = FIBA.alturaAro - 0.15, y1 = y0 + FIBA.tabelaAltura;
  const avanco = FIBA.aro - FIBA.tabela;
  const branco = { cor: 0xf4f4f0 };
  const traco = vidro ? branco : { cor: 0x20242a };
  if (vidro) {
    kit.bloco("acrilico", -w, y0, -0.02, w, y1, 0);
    for (const [a, b, c, d] of [[-w, y0, w, y0 + 0.05], [-w, y1 - 0.05, w, y1], [-w, y0, -w + 0.05, y1], [w - 0.05, y0, w, y1]]) kit.bloco("fosco", a, b, -0.03, c, d, 0.005, branco);
    kit.bloco("estofado", -w - 0.02, y0 - 0.04, -0.06, w + 0.02, y0 + 0.02, 0.02, { cor: COR.time, chanfro: 0.015 });
  } else {
    kit.bloco("fosco", -w, y0, -0.04, w, y1, 0, { ...branco, chanfro: 0.01 });
    for (const [a, b, c, d] of [[-w + 0.03, y0 + 0.03, w - 0.03, y0 + 0.08], [-w + 0.03, y1 - 0.08, w - 0.03, y1 - 0.03], [-w + 0.03, y0 + 0.03, -w + 0.08, y1 - 0.03], [w - 0.08, y0 + 0.03, w - 0.03, y1 - 0.03]]) kit.bloco("fosco", a, b, 0, c, d, 0.004, traco);
  }
  const q = 0.295, qy = FIBA.alturaAro;
  for (const [a, b, c, d] of [[-q, qy, q, qy + 0.05], [-q, qy + 0.4, q, qy + 0.45], [-q, qy, -q + 0.05, qy + 0.45], [q - 0.05, qy, q, qy + 0.45]]) kit.bloco("fosco", a, b, -0.005, c, d, 0.006, traco);
  const laranja = { cor: 0xe2541c };
  kit.bloco("aco", -0.1, qy - 0.14, 0, 0.1, qy + 0.02, 0.03, laranja);
  kit.bloco("aco", -0.06, qy - 0.05, 0.03, 0.06, qy, avanco - FIBA.raioAro, laranja);
  kit.forma("aco", f.aro, 0, qy, avanco, laranja);
  kit.forma("rede", f.rede, 0, qy - 0.22, avanco, { uvProprio: true, cor: 0xf0f0f0 });
  /* Quadro traseiro. */
  const o = { cor: COR.aco };
  for (const x of [-0.45, 0.45]) kit.bloco("aco", x - 0.03, y0 + 0.1, -0.1, x + 0.03, y1 - 0.1, -0.03, o);
  for (const y of [y0 + 0.2, y1 - 0.2]) kit.bloco("aco", -0.6, y - 0.03, -0.1, 0.6, y + 0.03, -0.03, o);
}

/** Estrutura suspensa nas treliças, com travamento diagonal e guincho. */
function suporteTeto(kit) {
  const o = { cor: 0x4a5566 };
  const topo = banzoInferior(0) - 0.25;
  const z = -0.5, x = 0.5;
  for (const px of [-x, x]) {
    kit.haste("aco", [px, 3.0, z], [px, topo, z], 0.045, o);
    for (const y of [3.1, 3.75]) kit.barra("aco", [px, y, -0.1], [px, y, z], 0.06, 0.06, o);
    /* Mão-francesa traseira e cabo de içamento. */
    kit.haste("aco", [px, 5.5, z], [px, topo, z - 4.5], 0.035, o);
    kit.haste("aco", [px, 4.0, z], [px * 0.2, topo, z + 2.5], 0.008, { ...o, lados: 4 });
    kit.perfilI("aco", [px, topo + 0.1, z - 6], [px, topo + 0.1, z + 7.2], 0.18, 0.24, o);
  }
  for (let y = 3.1; y < topo; y += y < 3.5 ? 0.65 : 2.4) kit.haste("aco", [-x, y, z], [x, y, z], 0.03, o);
  kit.haste("aco", [-x, 4.4, z], [x, 6.8, z], 0.015, o);
  kit.haste("aco", [x, 4.4, z], [-x, 6.8, z], 0.015, o);
  kit.bloco("aco", -0.25, topo - 0.45, z + 2.3, 0.25, topo - 0.1, z + 2.7, { cor: 0xb08a30, chanfro: 0.03 });
  kit.perfilI("aco", [-x, topo + 0.05, z + 2.5], [x, topo + 0.05, z + 2.5], 0.15, 0.2, o);
}

/** Braço articulado preso à frente da galeria. */
function suporteParede(kit, recuo) {
  const o = { cor: 0x3c4654 };
  for (const x of [-0.45, 0.45]) {
    kit.bloco("aco", x - 0.08, 2.4, -recuo, x + 0.08, 3.55, -recuo + 0.1, o);
    kit.barra("aco", [x, 3.45, -recuo], [x, 3.75, -0.1], 0.07, 0.07, o);
    kit.barra("aco", [x, 2.5, -recuo], [x, 3.1, -0.1], 0.07, 0.07, o);
    kit.barra("aco", [x, 3.1, -0.12], [x, 3.75, -0.12], 0.07, 0.07, o);
    kit.haste("aco", [x, 2.55, -recuo + 0.05], [x, 3.72, -0.15], 0.02, o);
  }
  kit.barra("aco", [-0.45, 3.6, -recuo / 2], [0.45, 3.6, -recuo / 2], 0.06, 0.06, o);
}

export function montarEquipamentos(kit) {
  const f = formas();
  for (const c of CESTAS) {
    const teto = c.tipo === "teto";
    kit.zona(teto ? "cestas-teto" : "cestas-parede");
    kit.em(c.tabela[0], 0, c.tabela[2], c.rumo, () => {
      cesta(kit, f, teto);
      if (teto) suporteTeto(kit);
      else suporteParede(kit, c.tabela[0] + PISO.x - 0.04);
    });
  }

  kit.zona("equipamentos");
  for (const p of PROTECOES) {
    const largura = Math.max(p.x[1] - p.x[0], p.z[1] - p.z[0]);
    const n = Math.round(largura / 1.2);
    kit.em(p.centro[0], 0, p.centro[1], p.giro, () => {
      for (let i = 0; i < n; i += 1) {
        const a = -largura / 2 + (i * largura) / n;
        kit.bloco("estofado", a + 0.01, p.y[0], 0.04, a + largura / n - 0.01, p.y[1], 0.13, { cor: COR.time, chanfro: 0.03 });
        kit.bloco("estofado", a + 0.06, 1.75, 0.125, a + largura / n - 0.06, 1.9, 0.135, { cor: COR.timeB });
      }
    });
  }

  /* Placar. */
  const [px, py, pz] = PLACAR.posicao;
  const w = PLACAR.largura / 2, h = PLACAR.altura / 2;
  kit.em(px, py, pz, 0, () => {
    kit.bloco("aco", -w - 0.1, -h - 0.1, 0.3, w + 0.1, h + 0.1, 0.6, { cor: 0x22272e, chanfro: 0.03 });
    for (const x of [-1.8, 1.8]) kit.bloco("aco", x - 0.06, -h, 0, x + 0.06, h, 0.3, { cor: COR.aco });
    kit.painel("placar", 0, 0, 0.61, PLACAR.largura, PLACAR.altura);
  });

  /* Portas das entradas. */
  const portas = new Map();
  for (const e of ENTRADAS) {
    kit.em(...e.interna, e.giro, () => {
      portas.set(e.id, porta(kit, { id: e.id, largura: e.largura, altura: e.altura, espessura: 0.4, cor: 0x4f5d6e }));
      placaSaida(kit, 0, e.altura + 0.25, 0);
    });
  }
  for (const c of CORREDORES) {
    noLado(kit, LADOS[c.lado], () => kit.em(c.s, 0, 0, Math.PI, () => placaSaida(kit, 0, PE_DIREITO_CORREDOR + 0.32, 0.08)));
  }
  return portas;
}

function placaSaida(kit, x, y, z) {
  kit.bloco("aco", x - 0.3, y - 0.14, z, x + 0.3, y + 0.14, z + 0.06, { cor: 0xd8d8d8 });
  kit.painel("saida", x, y, z + 0.065, 0.56, 0.24);
}
