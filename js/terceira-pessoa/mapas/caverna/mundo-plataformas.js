import * as THREE from "three";
import { criarLote } from "../fabrica/kit-modular.js";
import { giroHex, verticesHex } from "./blockout-caverna.js";
import { PLATAFORMAS, salaPorId } from "./layout-caverna.js";
import { criarMaquinaDesaba, posicaoTrilho } from "./plataformas-caverna.js";
import { colunaHex, preencherCalor } from "./rocha-caverna.js";

/** Altura do bloco que desaba (o topo é o piso; o resto afunda na lava ou fica pendurado). */
const ALTURA_BLOCO = 2;
/** Folga horizontal (m) para contar como "em cima" (raio da cápsula). */
const FOLGA_PES = 0.3;

/**
 * Plataformas móveis no mundo: trenó de metal com propulsores (trilho pendurado numa viga ou
 * elevador em colunas-guia) e blocos de basalto que desabam. Cada uma tem colisor próprio movido
 * a cada quadro; `arrastoChao` diz quanto a plataforma sob os pés andou.
 * @param {{
 *   fisica: any,
 *   m: Record<string, THREE.Material>,
 *   mc: { basalto: THREE.Material },
 *   grupoDe: (sala: string) => THREE.Object3D,
 *   sintetizador?: any,
 *   acoLava?: THREE.Material,
 * }} p
 */
export function criarPlataformasMundo({ fisica, m, mc, grupoDe, sintetizador = null, acoLava = null }) {
  const disposaveis = [];
  const colisores = [];
  const matTrinca = new THREE.MeshStandardMaterial({ color: 0x110400, emissive: 0xff5a14, emissiveIntensity: 1.2, roughness: 0.8 });
  const matPropulsor = new THREE.MeshStandardMaterial({ color: 0x110400, emissive: 0xff7a2a, emissiveIntensity: 6, roughness: 0.6 });
  disposaveis.push(matTrinca, matPropulsor);
  const tmp = [0, 0, 0];

  const moveis = [];
  const desabas = [];

  for (const p of PLATAFORMAS) {
    const sala = salaPorId(p.sala);
    const grupoSala = grupoDe(p.sala);
    if (p.tipo === "desaba") {
      const giro = giroHex(p.id);
      const grupo = new THREE.Group();
      grupo.position.set(p.x, p.topo, p.z);
      grupoSala.add(grupo);
      const geo = colunaHex(p.raio, ALTURA_BLOCO, giro, 2);
      geo.translate(0, -ALTURA_BLOCO, 0);
      // O calor segue a altura no mundo (a base perto da lava brilha mais).
      geo.translate(0, p.topo, 0);
      preencherCalor(geo, sala, 0.15);
      geo.translate(0, -p.topo, 0);
      const bloco = new THREE.Mesh(geo, sala.lava !== undefined ? (acoLava ?? m.aco) : mc.basalto);
      bloco.castShadow = true;
      bloco.receiveShadow = true;
      const anel = new THREE.Mesh(new THREE.CylinderGeometry(p.raio * 1.03, p.raio * 1.03, 0.07, 6), matTrinca);
      anel.geometry.rotateY(giro);
      anel.position.y = -0.3;
      grupo.add(bloco, anel);
      disposaveis.push(geo, anel.geometry);
      // Longe da lava, o bloco fica pendurado no teto por correntes (que descem junto quando cai).
      const base = sala.lava ?? sala.piso;
      if (p.topo - base > 4) {
        const comprimento = sala.teto - p.topo + 1;
        for (const lado of [-1, 1]) {
          const corrente = new THREE.Mesh(new THREE.BoxGeometry(0.07, comprimento, 0.07), m.aco);
          corrente.position.set(lado * p.raio * 0.5, comprimento / 2, 0);
          corrente.castShadow = true;
          grupo.add(corrente);
          disposaveis.push(corrente.geometry);
        }
      }
      const colisor = fisica.adicionarConvexo(verticesHex(p.raio, ALTURA_BLOCO, giro), { x: p.x, y: p.topo - ALTURA_BLOCO, z: p.z });
      colisores.push(colisor);
      desabas.push({ p, grupo, colisor, maquina: criarMaquinaDesaba(), solido: true, fase: Math.random() * 10 });
      continue;
    }

    const [sx, sy, sz] = p.medidas;
    const grupo = new THREE.Group();
    grupo.position.fromArray(p.de);
    grupoSala.add(grupo);
    const lote = criarLote(`plataforma:${p.id}`);
    // O aço termina 1 cm abaixo do tampo: no mesmo plano as duas faces piscavam.
    lote.caixa(m.aco, 0, -sy / 2, 0, sx, sy - 0.02, sz);
    lote.caixa(m.grafite, 0, -0.005, 0, sx - 0.12, 0.01, sz - 0.12);
    lote.caixa(m.listras, 0, -0.09, sz / 2 + 0.005, sx, 0.12, 0.01);
    lote.caixa(m.listras, 0, -0.09, -sz / 2 - 0.005, sx, 0.12, 0.01);
    lote.caixa(m.listras, sx / 2 + 0.005, -0.09, 0, 0.01, 0.12, sz);
    lote.caixa(m.listras, -sx / 2 - 0.005, -0.09, 0, 0.01, 0.12, sz);
    const propulsores = [];
    for (const ex of [-1, 1]) {
      for (const ez of [-1, 1]) {
        const px = ex * (sx / 2 - 0.45);
        const pz = ez * (sz / 2 - 0.45);
        lote.cilindro(m.grafite, px, -sy - 0.12, pz, 0.26, 0.24, { lados: 10, raioTopo: 0.3 });
        propulsores.push([px, -sy - 0.25, pz]);
      }
    }
    if (p.tipo === "trilho") {
      // Cabos até a viga (descem com a plataforma).
      const subida = 4;
      for (const ex of [-1, 1]) lote.barra(m.cabo, [ex * (sx / 2 - 0.2), 0, 0], [ex * 0.4, subida - 0.2, 0], 0.05);
      lote.caixa(m.grafite, 0, subida - 0.2, 0, 1.2, 0.25, 0.4);
    }
    disposaveis.push(...lote.finalizar(grupo));
    const geoChama = new THREE.CircleGeometry(0.22, 12);
    geoChama.rotateX(Math.PI / 2);
    disposaveis.push(geoChama);
    for (const pos of propulsores) {
      const chama = new THREE.Mesh(geoChama, matPropulsor);
      chama.position.fromArray(pos);
      grupo.add(chama);
    }

    // Partes fixas: viga do trilho (pendurada no teto) ou colunas-guia do elevador.
    const fixo = criarLote(`plataforma-fixa:${p.id}`);
    if (p.tipo === "trilho") {
      const y = p.de[1] + 4;
      const dx = p.ate[0] - p.de[0];
      const dz = p.ate[2] - p.de[2];
      const comprimento = Math.hypot(dx, dz);
      const ux = dx / comprimento;
      const uz = dz / comprimento;
      const a = [p.de[0] - ux * 1.5, y, p.de[2] - uz * 1.5];
      const b = [p.ate[0] + ux * 1.5, y, p.ate[2] + uz * 1.5];
      fixo.barra(m.aco, a, b, 0.3, 0.45);
      for (const ponta of [a, b]) {
        fixo.barra(m.aco, [ponta[0], y, ponta[2]], [ponta[0], sala.teto + 0.5, ponta[2]], 0.16);
        fixo.caixa(m.grafite, ponta[0], y, ponta[2], 0.5, 0.6, 0.5);
      }
    } else {
      const base = sala.lava !== undefined ? sala.lava - 0.5 : sala.piso;
      // Travessa acima do arco do pulo de quem sai do elevador.
      const topo = Math.max(p.de[1], p.ate[1]) + 3.6;
      // Colunas nos lados em Z: a rota do rio corre em X e não bate nelas.
      for (const ez of [-1, 1]) {
        const z = p.de[2] + ez * (sz / 2 + 0.3);
        fixo.caixa(m.aco, p.de[0], (base + topo) / 2, z, 0.45, topo - base, 0.3);
        fixo.caixa(m.amarelo, p.de[0], topo - 0.2, z, 0.5, 0.4, 0.34);
      }
      fixo.caixa(m.aco, p.de[0], topo + 0.15, p.de[2], 0.45, 0.3, sz + 0.9);
    }
    disposaveis.push(...fixo.finalizar(grupoSala));

    const centro = { x: p.de[0], y: p.de[1] - sy / 2, z: p.de[2] };
    const colisor = fisica.adicionarCaixa(centro, { x: sx / 2, y: sy / 2, z: sz / 2 });
    colisores.push(colisor);
    moveis.push({
      p,
      grupo,
      colisor,
      centro,
      atual: [...p.de],
      anterior: [...p.de],
      ancoraLuz: { sala: p.sala, posicao: new THREE.Vector3(), cor: new THREE.Color(0xff7a2a), intensidade: 0.9, alcance: 4.5 },
    });
  }

  let tempo = 0;
  const ROTACAO = { x: 0, y: 0, z: 0, w: 1 };

  const som = {
    tremer(v) {
      sintetizador?.chiado({ duracao: 0.6, volume: 0.14 * v, filtro: { tipo: "lowpass", de: 500, para: 180 } });
      sintetizador?.tom({ tipo: "sawtooth", de: 48, para: 40, duracao: 0.6, volume: 0.07 * v, filtro: { tipo: "lowpass", de: 200 } });
    },
    cair(v) {
      sintetizador?.chiado({ duracao: 0.25, volume: 0.22 * v, filtro: { tipo: "highpass", de: 1800, para: 500 } });
      sintetizador?.tom({ tipo: "sine", de: 140, para: 38, duracao: 0.7, volume: 0.2 * v });
    },
    voltar(v) {
      sintetizador?.tom({ tipo: "sine", de: 70, para: 110, duracao: 0.5, volume: 0.08 * v });
    },
  };

  return {
    /** Âncoras de luz dos propulsores (pool de luzes). */
    ancoras: moveis.map((q) => q.ancoraLuz),
    /**
     * @param {number} dt
     * @param {{ x: number, y: number, z: number }} pes
     */
    atualizar(dt, pes) {
      tempo += dt;
      for (const q of moveis) {
        q.anterior[0] = q.atual[0];
        q.anterior[1] = q.atual[1];
        q.anterior[2] = q.atual[2];
        posicaoTrilho(q.p, tempo, tmp);
        q.atual[0] = tmp[0];
        q.atual[1] = tmp[1];
        q.atual[2] = tmp[2];
        q.grupo.position.fromArray(q.atual);
        q.centro.x = q.atual[0];
        q.centro.y = q.atual[1] - q.p.medidas[1] / 2;
        q.centro.z = q.atual[2];
        fisica.posicionarColisor(q.colisor, q.centro, ROTACAO);
        q.ancoraLuz.posicao.set(q.atual[0], q.atual[1] - q.p.medidas[1] - 0.6, q.atual[2]);
      }
      for (const d of desabas) {
        const { p } = d;
        const sobre =
          Math.abs(pes.y - p.topo) < 0.15 && Math.hypot(pes.x - p.x, pes.z - p.z) < p.raio * Math.cos(Math.PI / 6) + FOLGA_PES;
        const evento = d.maquina.atualizar(dt, sobre && d.maquina.solida);
        const distancia = Math.hypot(pes.x - p.x, pes.y - p.topo, pes.z - p.z);
        const v = Math.max(0, 1 - distancia / 24);
        if (evento === "tremendo") som.tremer(v);
        else if (evento === "caindo") som.cair(v);
        else if (evento === "voltando") som.voltar(v);
        d.fase += dt * 47;
        const tremor = d.maquina.tremor;
        d.grupo.position.set(p.x + Math.sin(d.fase) * tremor, p.topo + d.maquina.queda, p.z + Math.cos(d.fase * 1.3) * tremor);
        d.grupo.visible = d.maquina.visivel;
        const solido = d.maquina.solida;
        if (solido !== d.solido) {
          d.solido = solido;
          fisica.ativarColisor(d.colisor, solido);
        }
      }
      matTrinca.emissiveIntensity = 1.2 + Math.sin(tempo * 2.3) * 0.25;
      for (const d of desabas) if (d.maquina.estado === "tremendo") matTrinca.emissiveIntensity = 3.5 + Math.sin(tempo * 40) * 1.5;
      matPropulsor.emissiveIntensity = 5.5 + Math.sin(tempo * 31) * 0.8 + Math.sin(tempo * 17) * 0.5;
    },
    /** Quanto a plataforma sob `pes` andou neste quadro (false se não está numa). */
    arrastoChao(pes, saida) {
      for (const q of moveis) {
        const [sx, , sz] = q.p.medidas;
        const [ax, ay, az] = q.anterior;
        // Pés rente ao topo: no pulo, já no quadro seguinte sai da faixa.
        if (pes.y - ay > 0.12 || ay - pes.y > 0.25) continue;
        if (Math.abs(pes.x - ax) > sx / 2 + FOLGA_PES || Math.abs(pes.z - az) > sz / 2 + FOLGA_PES) continue;
        saida.x = q.atual[0] - ax;
        saida.y = q.atual[1] - ay;
        saida.z = q.atual[2] - az;
        return true;
      }
      return false;
    },
    /**
     * Topo atual de cada plataforma móvel, para a etiqueta do depurador acompanhar o movimento.
     * @param {{ id: string, x: number, y: number, z: number, estado: string }[]} saida
     */
    posesEtiqueta(saida) {
      saida.length = 0;
      for (const q of moveis) saida.push({ id: q.p.id, x: q.atual[0], y: q.atual[1], z: q.atual[2], estado: q.p.tipo });
      for (const d of desabas) {
        saida.push({ id: d.p.id, x: d.grupo.position.x, y: d.grupo.position.y, z: d.grupo.position.z, estado: d.maquina.estado });
      }
    },
    reiniciar() {
      tempo = 0;
      for (const d of desabas) d.maquina.reiniciar();
    },
    liberar() {
      for (const c of colisores) fisica.removerColisor(c);
      for (const q of moveis) q.grupo.removeFromParent();
      for (const d of desabas) d.grupo.removeFromParent();
      for (const x of disposaveis) x.dispose();
    },
  };
}
