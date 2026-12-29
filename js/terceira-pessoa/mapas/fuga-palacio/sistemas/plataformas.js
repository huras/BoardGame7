import * as THREE from "three";
import { CONFIG_DESABA, criarMaquinaDesaba, posicaoTrilho } from "../../caverna/plataformas-caverna.js";
import { criarLote } from "../kit/lote.js";
import { PLATAFORMAS } from "../layout/layout-fuga.js";
import { CORES } from "../materiais/materiais-fuga.js";

const FOLGA_PES = 0.3;
const ROTACAO = { x: 0, y: 0, z: 0, w: 1 };
/** Tábuas de obra aguentam um pouco mais que o basalto da caverna. */
export const DESABA_TABUAS = Object.freeze({ ...CONFIG_DESABA, tremer: 1.0, descida: 8, sumida: 2 });

export function sobrePlataforma(pes, x, y, z, medidas) {
  return Math.abs(pes.y - y) < 0.15 && Math.abs(pes.x - x) < medidas[0] / 2 + FOLGA_PES && Math.abs(pes.z - z) < medidas[2] / 2 + FOLGA_PES;
}

function estrado(lote, m, [sx, sy, sz], cor) {
  const n = Math.round(sx / 0.4);
  const l = sx / n;
  for (let i = 0; i < n; i += 1) {
    lote.caixa(m.madeira, i % 2 ? cor : CORES.madeira, -sx / 2 + l * (i + 0.5), -0.05, 0, l - 0.02, 0.1, sz, 0, { oclusao: 0 });
  }
  for (const s of [-1, 1]) lote.caixa(m.madeira, CORES.madeiraEscura, 0, -sy + 0.1, s * (sz / 2 - 0.2), sx, 0.2, 0.2, 0, { oclusao: 0 });
  for (const s of [-1, 1]) lote.caixa(m.liso, CORES.borda, 0, 0.008, s * (sz / 2 - 0.1), sx, 0.015, 0.2, 0, { oclusao: 0 });
}

/** Guincho da obra e estrados que desabam. */
export function criarPlataformasFuga({ fisica, m, grupo, sintetizador = null }) {
  const disposaveis = [];
  const moveis = [];
  const desabas = [];

  for (const p of PLATAFORMAS) {
    const [sx, sy, sz] = p.medidas;
    const g = new THREE.Group();
    g.name = `fuga:${p.id}`;
    grupo.add(g);
    const lote = criarLote(`fuga:${p.id}`);
    if (p.tipo === "desaba") {
      estrado(lote, m, p.medidas, 0xc08a58);
      // Rachaduras e cordas gastas avisam que o estrado é frágil.
      for (const s of [-1, 1]) {
        lote.caixa(m.liso, CORES.vermelho, s * (sx / 2 - 0.08), 0.01, 0, 0.12, 0.02, sz - 0.5, 0, { oclusao: 0 });
        lote.haste(m.liso, 0x8a7458, [s * (sx / 2 - 0.1), 0, 0], [s * (sx / 2 - 0.1), 3, 0], 0.03, 4, { oclusao: 0 });
      }
      lote.caixa(m.liso, 0x2a1a10, 0.2, 0.01, 0.1, 1.2, 0.02, 0.05, 0.5, { oclusao: 0 });
      disposaveis.push(...lote.finalizar(g));
      g.position.set(p.x, p.topo, p.z);
      const colisor = fisica.adicionarCaixa({ x: p.x, y: p.topo - sy / 2, z: p.z }, { x: sx / 2, y: sy / 2, z: sz / 2 });
      desabas.push({ p, g, colisor, maquina: criarMaquinaDesaba(DESABA_TABUAS), solido: true });
      continue;
    }
    estrado(lote, m, p.medidas, CORES.madeiraClara);
    for (const s of [-1, 1]) {
      const x = s * (sx / 2 - 0.1);
      lote.caixa(m.madeira, CORES.madeiraEscura, x, 0.5, 0, 0.12, 1, 0.12, 0, { oclusao: 0 });
      lote.caixa(m.madeira, CORES.madeira, x, 1, 0, 0.1, 0.1, sz, 0, { oclusao: 0 });
      lote.haste(m.liso, 0x8a7458, [x, 0, -sz / 2 + 0.1], [0, 3.2, 0], 0.03, 4, { oclusao: 0 });
      lote.haste(m.liso, 0x8a7458, [x, 0, sz / 2 - 0.1], [0, 3.2, 0], 0.03, 4, { oclusao: 0 });
    }
    disposaveis.push(...lote.finalizar(g));
    const cordaGeo = new THREE.CylinderGeometry(0.04, 0.04, 1, 4).translate(0, 0.5, 0);
    const cordaMat = new THREE.MeshStandardMaterial({ color: 0x8a7458, roughness: 1 });
    const corda = new THREE.Mesh(cordaGeo, cordaMat);
    corda.position.y = 3.2;
    g.add(corda);
    disposaveis.push(cordaGeo, cordaMat);
    g.position.fromArray(p.de);
    const centro = { x: p.de[0], y: p.de[1] - sy / 2, z: p.de[2] };
    const colisor = fisica.adicionarCaixa(centro, { x: sx / 2, y: sy / 2, z: sz / 2 });
    moveis.push({ p, g, corda, colisor, centro, atual: [...p.de], anterior: [...p.de] });
  }

  let tempo = 0;
  const tmp = [0, 0, 0];
  const som = (evento, v) => {
    if (!sintetizador?.ativo || v <= 0) return;
    if (evento === "tremendo") sintetizador.chiado({ duracao: 0.7, volume: 0.1 * v, filtro: { tipo: "bandpass", de: 600, para: 300, q: 2 } });
    if (evento === "caindo") {
      sintetizador.chiado({ duracao: 0.2, volume: 0.18 * v, filtro: { tipo: "bandpass", de: 1200, para: 400 } });
      sintetizador.tom({ tipo: "triangle", de: 160, para: 70, duracao: 0.3, volume: 0.12 * v });
    }
  };

  return {
    atualizar(dt, pes) {
      tempo += dt;
      for (const q of moveis) {
        for (let i = 0; i < 3; i += 1) q.anterior[i] = q.atual[i];
        posicaoTrilho(q.p, tempo, tmp);
        for (let i = 0; i < 3; i += 1) q.atual[i] = tmp[i];
        q.g.position.fromArray(q.atual);
        q.corda.scale.y = Math.max(0.1, q.p.ate[1] + 4.1 - (q.atual[1] + 3.2));
        q.centro.x = q.atual[0];
        q.centro.y = q.atual[1] - q.p.medidas[1] / 2;
        q.centro.z = q.atual[2];
        fisica.posicionarColisor(q.colisor, q.centro, ROTACAO);
      }
      for (const d of desabas) {
        const { p, maquina } = d;
        const evento = maquina.atualizar(dt, maquina.solida && sobrePlataforma(pes, p.x, p.topo, p.z, p.medidas));
        if (evento) som(evento, 1 - Math.hypot(pes.x - p.x, pes.y - p.topo, pes.z - p.z) / 20);
        const t = maquina.tremor;
        d.g.position.set(p.x + Math.sin(tempo * 47) * t, p.topo + maquina.queda, p.z + Math.cos(tempo * 61) * t);
        d.g.rotation.x = maquina.estado === "caindo" ? -maquina.queda * 0.08 : 0;
        d.g.visible = maquina.visivel;
        if (maquina.solida !== d.solido) {
          d.solido = maquina.solida;
          fisica.ativarColisor(d.colisor, d.solido);
        }
      }
    },
    arrastoChao(pes, saida) {
      for (const q of moveis) {
        const [sx, , sz] = q.p.medidas;
        const [ax, ay, az] = q.anterior;
        if (pes.y - ay > 0.12 || ay - pes.y > 0.25) continue;
        if (Math.abs(pes.x - ax) > sx / 2 + FOLGA_PES || Math.abs(pes.z - az) > sz / 2 + FOLGA_PES) continue;
        saida.x = q.atual[0] - ax;
        saida.y = q.atual[1] - ay;
        saida.z = q.atual[2] - az;
        return true;
      }
      return false;
    },
    /** Estado atual, para depuração e testes. */
    estados() {
      return [
        ...moveis.map((q) => ({ id: q.p.id, y: q.atual[1], estado: q.p.tipo })),
        ...desabas.map((d) => ({ id: d.p.id, y: d.g.position.y, estado: d.maquina.estado })),
      ];
    },
    reiniciar() {
      tempo = 0;
      for (const q of moveis) {
        for (let i = 0; i < 3; i += 1) q.atual[i] = q.anterior[i] = q.p.de[i];
      }
      for (const d of desabas) d.maquina.reiniciar();
    },
    liberar() {
      for (const q of [...moveis, ...desabas]) {
        fisica.removerColisor(q.colisor);
        q.g.removeFromParent();
      }
      for (const d of disposaveis) d.dispose();
    },
  };
}
