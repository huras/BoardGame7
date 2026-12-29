import * as THREE from "three";
import { tubulacao } from "../fabrica/kit-modular.js";
import { APOIOS, LIGACOES, SALAS, salaPorId } from "./layout-caverna.js";

/**
 * Parte metálica da caverna: os tubos de serviço entre as câmaras, os anteparos das escotilhas e
 * as caixas de máquina. Tudo é visual sobre a colisão do blockout (nervuras e canos ficam a menos
 * de 0,15 m da parede para não pedir colisão própria).
 */

const PASSO_NERVURA = 2.2;
const CHANFRO = 0.62;

/**
 * Escotilhas na parede comprida do tubo (o tubo dobra a esquina por ela): faixa ao longo do tubo e
 * em qual parede (b0 ou b1) ficam.
 */
function escotilhasLaterais(s, longoX, b0, b1) {
  const eixoLateral = longoX ? "z" : "x";
  return LIGACOES.filter((lig) => (lig.a === s.id || lig.b === s.id) && lig.eixo === eixoLateral).map((lig) => ({
    faixa: lig.faixa,
    parede: Math.abs(lig.plano - b1) < 1e-6 ? 1 : Math.abs(lig.plano - b0) < 1e-6 ? -1 : 0,
  }));
}

/**
 * Tubo: grade sobre canaletas, nervuras em U, chanfros de teto com fita de luz fria, canos numa
 * parede e listras de aviso na frente de cada escotilha (nas pontas ou numa parede lateral).
 */
function montarTubo(s, l, ls, m) {
  const longoX = s.x[1] - s.x[0] >= s.z[1] - s.z[0];
  const [a0, a1] = longoX ? s.x : s.z;
  const [b0, b1] = longoX ? s.z : s.x;
  const laterais = escotilhasLaterais(s, longoX, b0, b1);
  const naLateral = (a, folga) => laterais.some((e) => a > e.faixa[0] - folga && a < e.faixa[1] + folga);
  // Os canos correm na parede sem escotilha.
  const paredeCanos = laterais.some((e) => e.parede === 1) ? -1 : 1;
  const am = (a0 + a1) / 2;
  const bm = (b0 + b1) / 2;
  const comprimento = a1 - a0;
  const largura = b1 - b0;
  const altura = s.teto - s.piso;
  const y0 = s.piso;
  const ponto = (a, y, b) => (longoX ? [a, y, b] : [b, y, a]);
  /** Caixa em coordenadas do tubo (a ao longo, b na largura), girada em torno do eixo longo. */
  const caixa = (lote, mat, a, y, b, sa, sy, sb, giroLongo = 0) => {
    if (longoX) return lote.adicionar(new THREE.BoxGeometry(sa, sy, sb), mat, [a, y, b], giroLongo ? [giroLongo, 0, 0] : null);
    return lote.adicionar(new THREE.BoxGeometry(sb, sy, sa), mat, [b, y, a], giroLongo ? [0, 0, -giroLongo] : null);
  };

  // Piso: canaletas laterais, grade no meio e fita de luz rente às canaletas.
  caixa(l, m.grade, am, y0 + 0.03, bm, comprimento, 0.04, largura - 1.1);
  for (const lado of [-1, 1]) {
    const bCanaleta = lado < 0 ? b0 + 0.27 : b1 - 0.27;
    caixa(l, m.aco, am, y0 + 0.05, bCanaleta, comprimento, 0.1, 0.54);
    caixa(ls, m.lampadaFria, am, y0 + 0.105, bCanaleta - lado * 0.29, comprimento - 0.4, 0.015, 0.035);
  }
  for (const a of [a0 + 0.55, a1 - 0.55]) caixa(l, m.listras, a, y0 + 0.06, bm, 0.6, 0.02, largura - 1.1);
  for (const e of laterais) {
    const bListra = e.parede > 0 ? b1 - 0.55 : b0 + 0.55;
    caixa(l, m.listras, (e.faixa[0] + e.faixa[1]) / 2, y0 + 0.065, bListra, e.faixa[1] - e.faixa[0] - 0.4, 0.02, 0.6);
  }

  // Chanfros no alto (silhueta octogonal) com fita de luz.
  const chanfroB = CHANFRO / 2;
  for (const lado of [-1, 1]) {
    const giro = lado < 0 ? -Math.PI / 4 : Math.PI / 4;
    const bBorda = lado < 0 ? b0 : b1;
    caixa(l, m.acoClaro, am, s.teto - chanfroB, bBorda - lado * chanfroB, comprimento, 0.08, CHANFRO * Math.SQRT2, giro);
    caixa(ls, m.lampadaFria, am, s.teto - chanfroB - 0.05, bBorda - lado * (chanfroB + 0.05), comprimento - 0.8, 0.02, 0.1, giro);
  }

  // Nervuras em U a cada PASSO_NERVURA, longe das escotilhas.
  const n = Math.max(1, Math.round((comprimento - 2.8) / PASSO_NERVURA));
  for (let i = 0; i <= n; i += 1) {
    const a = a0 + 1.4 + ((comprimento - 2.8) * i) / n;
    if (naLateral(a, 0.5)) continue;
    for (const lado of [-1, 1]) {
      const bPoste = lado < 0 ? b0 + 0.07 : b1 - 0.07;
      caixa(l, m.grafite, a, y0 + altura / 2, bPoste, 0.3, altura, 0.14);
      caixa(l, m.amarelo, a, y0 + 0.35, bPoste - lado * 0.01, 0.32, 0.5, 0.14);
    }
    caixa(l, m.grafite, a, s.teto - 0.07, bm, 0.3, 0.14, largura);
  }

  // Canos rentes a uma parede (a sem escotilha), entrando nela perto das pontas.
  const bParede = paredeCanos > 0 ? b1 : b0;
  for (const [y, raio, material] of [[y0 + 0.55, 0.075, m.aco], [y0 + 0.82, 0.05, m.laranja]]) {
    const b = bParede - paredeCanos * 0.2;
    const dentro = bParede + paredeCanos * 0.2;
    tubulacao(l, m, [ponto(a0 + 0.9, y, dentro), ponto(a0 + 0.9, y, b), ponto(a1 - 0.9, y, b), ponto(a1 - 0.9, y, dentro)], raio, material);
  }

  caixa(l, m.grafite, am, y0 - 0.5, bm, comprimento, 1, largura);
}

/** Caixa de carga / máquina: corpo, quinas, faixa listrada; o forno ganha boca acesa. */
function montarMetal(a, l, ls, m) {
  const s = salaPorId(a.sala);
  const [x0, x1] = a.x;
  const [z0, z1] = a.z;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const sx = x1 - x0;
  const sz = z1 - z0;
  const sy = a.topo - s.piso;
  const forno = a.id === "fForno";
  l.caixa(forno ? m.grafite : m.aco, cx, s.piso + sy / 2, cz, sx - 0.06, sy - 0.04, sz - 0.06);
  l.caixa(m.grafite, cx, a.topo - 0.03, cz, sx, 0.06, sz);
  for (const ex of [-1, 1]) for (const ez of [-1, 1]) l.caixa(m.aco, cx + ex * (sx / 2 - 0.05), s.piso + sy / 2, cz + ez * (sz / 2 - 0.05), 0.1, sy, 0.1);
  if (sy > 0.6) l.caixa(m.listras, cx, s.piso + 0.18, cz, sx + 0.01, 0.16, sz + 0.01);
  if (forno) {
    for (const [dx, dz, gx, gz] of [[sx / 2, 0, 0.04, sz * 0.5], [-sx / 2, 0, 0.04, sz * 0.5], [0, sz / 2, sx * 0.5, 0.04], [0, -sz / 2, sx * 0.5, 0.04]]) {
      ls.caixa(m.laranjaQuente, cx + dx, s.piso + sy * 0.35, cz + dz, gx, sy * 0.3, gz);
    }
    // Chaminé até o teto da forja.
    l.cilindro(m.grafite, cx, (a.topo + s.teto) / 2, cz, 0.55, s.teto - a.topo, { lados: 10 });
  }
}

/**
 * @param {{
 *   pecas: { sala: string, tipo: string, centro: number[], medidas: number[] }[],
 *   m: Record<string, THREE.Material>,
 *   loteDe: (sala: string) => { estrutura: ReturnType<typeof import("../fabrica/kit-modular.js").criarLote>,
 *     semSombra: ReturnType<typeof import("../fabrica/kit-modular.js").criarLote> },
 * }} p
 * @returns {{ liberar: () => void }}
 */
export function montarPartesMetalicas({ pecas, m: mFabrica, loteDe }) {
  // Fitas de luz mais fracas que as da fábrica: em 4 m de tubo com bloom, as de lá estouram.
  const fitaFria = new THREE.MeshStandardMaterial({ color: 0x0a0c10, emissive: 0xbcd6ff, emissiveIntensity: 1.6, roughness: 0.5 });
  const m = { ...mFabrica, lampadaFria: fitaFria };

  // Cascas dos tubos (o piso é a grade de `montarTubo`) e todos os anteparos.
  for (const p of pecas) {
    if (salaPorId(p.sala).tipo !== "tubo" || p.tipo === "piso") continue;
    const { estrutura } = loteDe(p.sala);
    const material = p.tipo === "anteparo" ? m.grafite : p.tipo === "teto" ? m.teto : m.paredeMetal;
    if (p.tipo === "anteparo") {
      // A base visual desce abaixo do piso: no mesmo plano do tampo da boca, as duas faces piscavam.
      const fundo = 0.08;
      estrutura.caixa(material, p.centro[0], p.centro[1] - fundo / 2, p.centro[2], p.medidas[0], p.medidas[1] + fundo, p.medidas[2]);
    } else {
      estrutura.caixa(material, ...p.centro, ...p.medidas);
    }
  }

  for (const s of SALAS) {
    if (s.tipo !== "tubo") continue;
    const { estrutura, semSombra } = loteDe(s.id);
    montarTubo(s, estrutura, semSombra, m);
  }

  for (const a of APOIOS) {
    if (a.forma !== "metal") continue;
    const { estrutura, semSombra } = loteDe(a.sala);
    montarMetal(a, estrutura, semSombra, m);
  }

  return {
    liberar() {
      fitaFria.dispose();
    },
  };
}
