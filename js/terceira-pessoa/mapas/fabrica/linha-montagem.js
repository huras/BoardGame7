import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { LINHA } from "./layout-fabrica.js";
import { assarAndroideMontagem } from "./androide-montagem.js";
import { criarFrotaRobos } from "./braco-robotico.js";

/**
 * Linha de montagem 07: esteira com berços que avançam em ciclo de takt, estações de robôs que
 * encaixam, soldam, parafusam e pintam os Androides Pratas, inspeção com anel de varredura,
 * linha de pintura com androides pendurados, bancadas de teste e ponte rolante.
 *
 * Tudo que se repete é instanciado: peças do androide (uma InstancedMesh por peça e material
 * para todos os berços, pendurados e bancadas), berços, ganchos e a frota de robôs.
 */

const ALTURA_BERCO = 0.14;
const QTD_BERCOS = LINHA.paradas + 2;
const QTD_PENDURADOS = 8;
const VELOCIDADE_PINTURA = 0.45;

/**
 * Estações por parada k (x = xPrimeira + passo·k). Lado N fica atrás do androide (−Z),
 * lado S na frente (+Z). Pontos de solda/parafuso: [peça, dx, dy] sobre a âncora da peça.
 */
const ESTACOES = [
  { k: 1, robos: [{ lado: "N", tarefa: "montar", peca: "pernaE" }, { lado: "S", tarefa: "montar", peca: "pernaD" }] },
  {
    k: 2,
    robos: [
      { lado: "N", tarefa: "soldar", pontos: [["pernaE", 0, 0], ["tronco", 0, -0.02], ["pernaD", 0, 0]] },
      { lado: "S", tarefa: "soldar", pontos: [["pernaD", 0, 0.02], ["tronco", 0, 0], ["pernaE", 0, 0.02]] },
    ],
  },
  { k: 3, robos: [{ lado: "N", tarefa: "montar", peca: "bracoE" }, { lado: "S", tarefa: "montar", peca: "bracoD" }] },
  {
    k: 4,
    robos: [
      { lado: "N", tarefa: "parafusar", pontos: [["bracoE", 0, 0], ["bracoE", 0, -0.08], ["bracoD", 0, 0], ["bracoD", 0, -0.08]] },
      { lado: "S", tarefa: "soldar", pontos: [["bracoD", 0, 0], ["bracoE", 0, 0]] },
    ],
  },
  {
    k: 5,
    robos: [
      { lado: "N", tarefa: "montar", peca: "cabeca" },
      { lado: "S", tarefa: "parafusar", pontos: [["tronco", -0.1, 0.35], ["tronco", 0.1, 0.35], ["tronco", 0.1, 0.15], ["tronco", -0.1, 0.15]] },
    ],
  },
  {
    k: 6,
    robos: [
      { lado: "N", tarefa: "soldar", pontos: [["cabeca", -0.05, 0], ["cabeca", 0.05, 0]] },
      { lado: "S", tarefa: "soldar", pontos: [["cabeca", 0, 0.02], ["tronco", 0, 0.45], ["tronco", 0, 0.25]] },
    ],
  },
  { k: 7, robos: [{ lado: "N", tarefa: "montar", peca: "cabelo" }, { lado: "S", tarefa: "pintar" }] },
];
const ESTACAO_INSPECAO = 8;

/** Em que parada cada peça é encaixada (o tronco já chega no berço). */
const PARADA_DA_PECA = { tronco: -Infinity };
for (const e of ESTACOES) for (const r of e.robos) if (r.tarefa === "montar") PARADA_DA_PECA[r.peca] = e.k;

/** Linha do tempo do encaixe (s desde o início do trabalho). */
const MONTAR = { chegar: 0.7, descer: 1.0, pegar: 1.25, levar: 2.9, encaixar: 3.3, soltar: 3.6 };

const xParada = (k) => LINHA.xPrimeira + LINHA.passo * k;
const suave = (t) => THREE.MathUtils.smoothstep(t, 0, 1);

/**
 * @param {{
 *   grupo: THREE.Group,
 *   lote: ReturnType<typeof import("./kit-modular.js").criarLote>,
 *   loteSemSombra: ReturnType<typeof import("./kit-modular.js").criarLote>,
 *   materiais: Record<string, THREE.Material>,
 *   efeitos: ReturnType<typeof import("./efeitos-fabrica.js").criarEfeitosFabrica>,
 *   ancoras: import("./zonas-fabrica.js").AncorasFabrica,
 * }} p
 */
export function criarLinhaMontagem({ grupo, lote: l, loteSemSombra: ls, materiais: m, efeitos, ancoras }) {
  const disposaveis = [];
  const raiz = new THREE.Group();
  raiz.name = "linha-montagem";
  grupo.add(raiz);

  const zE = LINHA.zEsteira;
  const yBerco = LINHA.alturaEsteira;
  const yAndroide = yBerco + ALTURA_BERCO;

  /* ---------------- androide assado e instâncias das peças ---------------- */
  const androide = assarAndroideMontagem();
  const pecaPorId = Object.fromEntries(androide.pecas.map((p) => [p.id, p]));
  const qtdBancadas = ancoras.bancadas.length;
  const totalAndroides = QTD_BERCOS + QTD_PENDURADOS + qtdBancadas;
  /** @type {Record<string, THREE.InstancedMesh[]>} */
  const instanciasPeca = {};
  for (const p of androide.pecas) {
    instanciasPeca[p.id] = p.malhas.map(({ geometria, material }) => {
      const inst = new THREE.InstancedMesh(geometria, material, totalAndroides);
      inst.castShadow = true;
      inst.receiveShadow = true;
      inst.frustumCulled = false;
      inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      raiz.add(inst);
      return inst;
    });
  }
  const matriz = new THREE.Matrix4();
  const matrizZero = new THREE.Matrix4().makeScale(0, 0, 0);
  const quat = new THREE.Quaternion();
  const escalaUm = new THREE.Vector3(1, 1, 1);
  const eixoY = new THREE.Vector3(0, 1, 0);
  const eixoZ = new THREE.Vector3(0, 0, 1);

  function posicionarPeca(id, indice, posicao, giroY = 0, balanco = 0) {
    quat.setFromAxisAngle(eixoY, giroY);
    if (balanco) quat.multiply(tmpQuat.setFromAxisAngle(eixoZ, balanco));
    matriz.compose(posicao, quat, escalaUm);
    for (const inst of instanciasPeca[id]) inst.setMatrixAt(indice, matriz);
  }
  function esconderPeca(id, indice) {
    for (const inst of instanciasPeca[id]) inst.setMatrixAt(indice, matrizZero);
  }
  const tmpQuat = new THREE.Quaternion();

  /* ---------------- esteira (estática + textura correndo) ---------------- */
  {
    const [x0, x1] = LINHA.x;
    const cx = (x0 + x1) / 2;
    const comp = x1 - x0;
    const meia = LINHA.larguraEsteira / 2;
    ls.caixa(m.esteira, cx, yBerco - 0.03, zE, comp, 0.06, LINHA.larguraEsteira);
    for (const s of [-1, 1]) {
      l.caixa(m.aco, cx, yBerco - 0.08, zE + s * (meia + 0.08), comp, 0.22, 0.14);
      l.caixa(m.amarelo, cx, yBerco + 0.05, zE + s * (meia + 0.08), comp, 0.04, 0.16);
    }
    for (let x = x0 + 1; x < x1; x += 2) {
      for (const s of [-1, 1]) l.caixa(m.grafite, x, (yBerco - 0.2) / 2, zE + s * (meia + 0.05), 0.12, yBerco - 0.2, 0.12);
      l.caixa(m.grafite, x, 0.25, zE, 0.08, 0.08, LINHA.larguraEsteira + 0.1);
      l.cilindro(m.cromo, x + 1, yBerco - 0.16, zE, 0.06, LINHA.larguraEsteira, { lados: 10, eixo: "z" });
    }
    // Calhas de cabos sob a esteira e caixa de comando nas pontas.
    l.caixa(m.cabo, cx, 0.12, zE + meia - 0.1, comp, 0.08, 0.12);
    for (const x of [-19, 19]) l.caixa(m.marinho, x, 0.55, zE + meia + 0.55, 0.6, 1.1, 0.4);
  }
  const texturaEsteira = m.esteira.map;

  /* ---------------- berços ---------------- */
  /** @type {THREE.InstancedMesh[]} */
  const instanciasBerco = [];
  {
    const hips = pecaPorId.tronco.ancora.y;
    const pecas = [
      [new THREE.BoxGeometry(1.2, ALTURA_BERCO, 1.0).translate(0, ALTURA_BERCO / 2, 0), m.acoClaro],
      [new THREE.BoxGeometry(1.24, 0.03, 1.04).translate(0, ALTURA_BERCO - 0.01, 0), m.listras],
      [new THREE.BoxGeometry(0.12, hips + ALTURA_BERCO - 0.1, 0.12).translate(0, (hips + ALTURA_BERCO - 0.1) / 2, -0.42), m.grafite],
      [new THREE.BoxGeometry(0.34, 0.1, 0.32).translate(0, hips + ALTURA_BERCO - 0.08, -0.28), m.grafite],
      [new THREE.BoxGeometry(0.08, 0.05, 0.02).translate(0.4, ALTURA_BERCO * 0.5, 0.51), m.verde],
      [new THREE.BoxGeometry(0.08, 0.05, 0.02).translate(-0.4, ALTURA_BERCO * 0.5, 0.51), m.verde],
    ];
    const porMaterial = new Map();
    for (const [geo, material] of pecas) {
      if (!porMaterial.has(material)) porMaterial.set(material, []);
      porMaterial.get(material).push(geo);
    }
    for (const [material, geos] of porMaterial) {
      const geometria = mergeGeometries(geos, false);
      for (const g of geos) g.dispose();
      disposaveis.push(geometria);
      const inst = new THREE.InstancedMesh(geometria, material, QTD_BERCOS);
      inst.castShadow = true;
      inst.receiveShadow = true;
      inst.frustumCulled = false;
      inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      raiz.add(inst);
      instanciasBerco.push(inst);
    }
  }
  /** Cada berço guarda a parada onde trabalha neste ciclo (−1..paradas). */
  const bercos = Array.from({ length: QTD_BERCOS }, (_, i) => ({ k: i - 1 }));

  /* ---------------- robôs ---------------- */
  const FERRAMENTA_DA_TAREFA = { montar: "garra", soldar: "solda", parafusar: "parafuso", pintar: "spray" };
  const tarefas = [];
  for (const e of ESTACOES) {
    for (const r of e.robos) {
      const sinal = r.lado === "N" ? 1 : -1;
      tarefas.push({
        ...r,
        k: e.k,
        sinal,
        x: xParada(e.k),
        z: r.lado === "N" ? LINHA.zRobosNorte : LINHA.zRobosSul,
        ferramenta: FERRAMENTA_DA_TAREFA[r.tarefa],
      });
    }
  }
  const frota = criarFrotaRobos({
    grupo: raiz,
    materiais: m,
    robos: tarefas.map((t) => ({ x: t.x, z: t.z, giro: t.sinal > 0 ? 0 : Math.PI, ferramenta: t.ferramenta })),
  });

  // Pedestais, alimentadores de peças e placas das estações.
  for (const t of tarefas) {
    l.caixa(m.grafite, t.x, frota.medidas.pedestal / 2, t.z, 0.95, frota.medidas.pedestal, 0.95);
    l.caixa(m.listras, t.x, 0.06, t.z, 1.15, 0.12, 1.15);
    l.caixa(m.amarelo, t.x, frota.medidas.pedestal - 0.03, t.z, 1, 0.06, 1);
  }

  /** Por tarefa: direção fixa da ferramenta, alimentador e pontos de trabalho (espaço do androide). */
  const AJUSTE_PEGA = {
    pernaE: [0, -0.22, 0],
    pernaD: [0, -0.22, 0],
    bracoE: [0.18, -0.02, 0],
    bracoD: [-0.18, -0.02, 0],
    cabeca: [0, 0.14, 0],
    cabelo: [0, 0.2, 0],
  };
  for (const t of tarefas) {
    t.direcao = new THREE.Vector3(0, -0.45, t.sinal).normalize();
    if (t.tarefa === "montar") {
      const p = pecaPorId[t.peca];
      const lateral = Math.sign(p.ancora.x || (t.peca.endsWith("E") ? 1 : -1)) * 0.75;
      t.alimentador = new THREE.Vector3(lateral, -0.3, -t.sinal * 1.2);
      t.pega = p.ancora.clone().add(new THREE.Vector3().fromArray(AJUSTE_PEGA[t.peca] ?? [0, 0, 0]));
      t.aproximacao = new THREE.Vector3(0, 0.04, -t.sinal * 0.32);
      // Suporte do alimentador: poste do chão até logo abaixo da pega, recuado da peça.
      const px = t.x + t.alimentador.x;
      const pz = zE + t.alimentador.z - t.sinal * 0.0;
      const topo = yAndroide + t.alimentador.y + t.pega.y - 0.12;
      const pzPoste = pz - t.sinal * 0.32;
      l.caixa(m.grafite, px, topo / 2, pzPoste, 0.1, topo, 0.1);
      l.caixa(m.grafite, px, 0.04, pzPoste, 0.5, 0.08, 0.5);
      l.caixa(m.amarelo, px, topo, (pz + pzPoste) / 2, 0.08, 0.06, Math.abs(pzPoste - pz) + 0.1);
    } else if (t.tarefa === "pintar") {
      t.pontos = [];
      for (let linha = 0; linha < 5; linha += 1) {
        const y = 1.65 - linha * 0.33;
        for (const s of linha % 2 ? [1, -1] : [-1, 1]) t.pontos.push(new THREE.Vector3(s * 0.32, y, -t.sinal * 0.3));
      }
    } else {
      t.pontos = t.pontos.map(([id, dx, dy]) => {
        const a = pecaPorId[id].ancora;
        return new THREE.Vector3(a.x + dx, a.y + dy, a.z - t.sinal * 0.14);
      });
    }
  }

  /* ---------------- brilho das tochas ---------------- */
  const geoBrilho = new THREE.SphereGeometry(0.05, 10, 8);
  const materialBrilho = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xbfe4ff).multiplyScalar(9), toneMapped: true });
  disposaveis.push(geoBrilho, materialBrilho);
  const brilhos = new THREE.InstancedMesh(geoBrilho, materialBrilho, tarefas.length);
  brilhos.frustumCulled = false;
  brilhos.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  raiz.add(brilhos);

  /* ---------------- inspeção ---------------- */
  const anelInspecao = (() => {
    const x = xParada(ESTACAO_INSPECAO);
    for (const s of [-1, 1]) {
      l.caixa(m.grafite, x, 1.75, zE + s * 1.35, 0.22, 3.5, 0.22);
      ls.caixa(m.ciano, x - 0.12, 1.75, zE + s * 1.35, 0.02, 3, 0.06);
      ls.caixa(m.ciano, x + 0.12, 1.75, zE + s * 1.35, 0.02, 3, 0.06);
    }
    l.caixa(m.grafite, x, 3.55, zE, 0.3, 0.2, 2.96);
    ls.caixa(m.ciano, x, 3.44, zE, 0.06, 0.02, 2.6);
    const geo = new THREE.TorusGeometry(0.62, 0.02, 6, 48).rotateX(Math.PI / 2);
    disposaveis.push(geo);
    const anel = new THREE.Mesh(geo, m.ciano);
    anel.position.set(x, yAndroide, zE);
    raiz.add(anel);
    return anel;
  })();

  /* ---------------- linha de pintura (pendurados) ---------------- */
  const trilho = ancoras.pinturaTrilho;
  const perimetro = 2 * (trilho.x[1] - trilho.x[0] + (trilho.z[1] - trilho.z[0]));
  const ganchos = (() => {
    const geo = mergeGeometries([
      new THREE.CylinderGeometry(0.02, 0.02, 0.55, 6).translate(0, -0.275, 0),
      new THREE.BoxGeometry(0.16, 0.1, 0.1).translate(0, 0, 0),
      new THREE.TorusGeometry(0.07, 0.015, 5, 12).translate(0, -0.6, 0),
    ]);
    disposaveis.push(geo);
    const inst = new THREE.InstancedMesh(geo, m.aco, QTD_PENDURADOS);
    inst.castShadow = true;
    inst.frustumCulled = false;
    inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    raiz.add(inst);
    return inst;
  })();
  const pontoTrilho = new THREE.Vector3();
  /** Posição e direção ao longo do retângulo do trilho, sentido horário visto de cima. */
  function noTrilho(s) {
    const lx = trilho.x[1] - trilho.x[0];
    const lz = trilho.z[1] - trilho.z[0];
    s = ((s % perimetro) + perimetro) % perimetro;
    if (s < lx) return pontoTrilho.set(trilho.x[0] + s, 0, trilho.z[0]), 0;
    s -= lx;
    if (s < lz) return pontoTrilho.set(trilho.x[1], 0, trilho.z[0] + s), Math.PI / 2;
    s -= lz;
    if (s < lx) return pontoTrilho.set(trilho.x[1] - s, 0, trilho.z[1]), Math.PI;
    s -= lx;
    return pontoTrilho.set(trilho.x[0], 0, trilho.z[1] - s), -Math.PI / 2;
  }

  /* ---------------- ponte rolante ---------------- */
  const ponte = (() => {
    const g = new THREE.Group();
    const caixa = (mat, sx, sy, sz, x, y, z, pai = g) => {
      const geo = new THREE.BoxGeometry(sx, sy, sz);
      disposaveis.push(geo);
      const malha = new THREE.Mesh(geo, mat);
      malha.position.set(x, y, z);
      malha.castShadow = true;
      malha.receiveShadow = true;
      pai.add(malha);
      return malha;
    };
    caixa(m.amarelo, 0.7, 1, 22.4, 0, 11.2, 0);
    caixa(m.amarelo, 0.7, 1, 22.4, 1.6, 11.2, 0);
    for (const z of [-11.1, 11.1]) caixa(m.grafite, 2.8, 0.6, 0.9, 0.8, 10.95, z);
    caixa(m.listras, 2.4, 0.08, 0.3, 0.8, 10.6, -10.9);
    const carro = new THREE.Group();
    g.add(carro);
    caixa(m.grafite, 1.8, 0.8, 1.5, 0.8, 11.9, 0, carro);
    caixa(m.amarelo, 0.6, 0.6, 0.6, 0.8, 11.9, 0.95, carro);
    const geoCabo = new THREE.CylinderGeometry(0.025, 0.025, 4.6, 6);
    disposaveis.push(geoCabo);
    for (const dx of [-0.15, 0.15]) {
      const cabo = new THREE.Mesh(geoCabo, m.cabo);
      cabo.position.set(0.8 + dx, 8.4, 0);
      carro.add(cabo);
    }
    caixa(m.amarelo, 0.5, 0.45, 0.35, 0.8, 6, 0, carro);
    caixa(m.aco, 0.06, 0.6, 0.06, 0.8, 5.5, 0, carro);
    // Carga: engradado de torsos prontos.
    caixa(m.madeira, 2.2, 1.1, 1.4, 0.8, 4.6, 0, carro);
    caixa(m.aco, 2.3, 0.08, 1.5, 0.8, 5.17, 0, carro);
    raiz.add(g);
    return { grupo: g, carro };
  })();

  /* ---------------- estado e atualização ---------------- */
  const cicloTotal = LINHA.takt.avanco + LINHA.takt.trabalho;
  let tempoCiclo = LINHA.takt.avanco;
  let tempo = 0;
  let produzidas = 1284;
  let avancoAnterior = 1;
  const estado = { produzidas, trabalhando: false, fracaoCiclo: 0 };

  const todasPecas = Object.values(instanciasPeca).flat();
  const bercoNaParada = new Int32Array(QTD_BERCOS);
  const matrizBrilho = new THREE.Matrix4();
  for (let i = 0; i < tarefas.length; i += 1) brilhos.setMatrixAt(i, matrizZero);
  const baseParada = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const tmp2 = new THREE.Vector3();
  const tmp3 = new THREE.Vector3();
  const vMist = new THREE.Vector3();

  /** Posição mundial de um ponto do espaço do androide numa parada (berço parado lá). */
  const mundoNaParada = (alvo, k, local) => alvo.set(xParada(k) + local.x, yAndroide + local.y, zE + local.z);

  function atualizarTarefa(t, robo, trabalhando, tt) {
    robo.giroFerramenta = 0;
    robo.alvo.copy(robo.repouso);
    robo.direcao.copy(t.direcao);
    t.soldando = false;
    if (!trabalhando) return;

    if (t.tarefa === "montar") {
      const { chegar, descer, pegar, levar, encaixar, soltar } = MONTAR;
      mundoNaParada(tmp, t.k, t.pega).add(t.alimentador);
      if (tt < chegar) {
        robo.alvo.copy(tmp).addScaledVector(t.direcao, -0.25).y += 0.25;
      } else if (tt < pegar) {
        robo.alvo.copy(tmp);
      } else if (tt < soltar) {
        // Leva do alimentador até a aproximação (em arco) e depois encaixa.
        mundoNaParada(tmp2, t.k, t.pega);
        if (tt < levar) {
          const e = suave((tt - pegar) / (levar - pegar));
          tmp3.copy(tmp2).add(t.aproximacao);
          robo.alvo.lerpVectors(tmp, tmp3, e).y += Math.sin(Math.PI * e) * 0.45;
        } else {
          const e = suave((tt - levar) / (encaixar - levar));
          tmp3.copy(tmp2).add(t.aproximacao);
          robo.alvo.lerpVectors(tmp3, tmp2, e);
        }
      } else if (tt < soltar + 0.5) {
        mundoNaParada(tmp2, t.k, t.pega);
        robo.alvo.copy(tmp2).addScaledVector(t.direcao, -0.3);
      }
      return;
    }

    // Soldar, parafusar e pintar percorrem pontos.
    const pontos = t.pontos;
    const chegada = 0.6;
    const porPonto = t.tarefa === "pintar" ? 0.32 : t.tarefa === "soldar" ? 1.05 : 0.85;
    const mover = t.tarefa === "pintar" ? 0.32 : 0.35;
    const recuo = t.tarefa === "pintar" ? 0.28 : 0.03;
    const fim = chegada + pontos.length * porPonto;
    if (tt < chegada) {
      mundoNaParada(robo.alvo, t.k, pontos[0]).addScaledVector(t.direcao, -0.3);
      return;
    }
    if (tt >= fim) {
      if (tt < fim + 0.4) mundoNaParada(robo.alvo, t.k, pontos[pontos.length - 1]).addScaledVector(t.direcao, -0.35);
      return;
    }
    const i = Math.min(pontos.length - 1, Math.floor((tt - chegada) / porPonto));
    const local = tt - chegada - i * porPonto;
    if (t.tarefa === "pintar") {
      const proximo = pontos[Math.min(pontos.length - 1, i + 1)];
      tmp.lerpVectors(pontos[i], proximo, local / porPonto);
      mundoNaParada(robo.alvo, t.k, tmp).addScaledVector(t.direcao, -recuo);
      t.pintando = true;
      return;
    }
    mundoNaParada(robo.alvo, t.k, pontos[i]).addScaledVector(t.direcao, -recuo);
    if (local < mover) {
      robo.alvo.addScaledVector(t.direcao, -0.12);
      return;
    }
    if (t.tarefa === "soldar") {
      // Cordão: oscila de leve ao longo do ponto.
      robo.alvo.x += Math.sin(local * 18) * 0.012;
      robo.alvo.y += (local - mover) * 0.05;
      t.soldando = true;
    } else {
      robo.alvo.addScaledVector(t.direcao, 0.03 * suave((local - mover) / 0.2));
      robo.giroFerramenta = tempo * 40;
    }
  }

  function atualizar(dt) {
    tempo += dt;
    tempoCiclo += dt;
    if (tempoCiclo >= cicloTotal) {
      tempoCiclo -= cicloTotal;
      for (const b of bercos) {
        b.k += 1;
        if (b.k > LINHA.paradas) {
          b.k = -1;
          produzidas += 1;
        }
      }
      avancoAnterior = 0;
    }
    const avancando = tempoCiclo < LINHA.takt.avanco;
    const eAvanco = avancando ? suave(tempoCiclo / LINHA.takt.avanco) : 1;
    const tt = avancando ? 0 : tempoCiclo - LINHA.takt.avanco;
    texturaEsteira.offset.x -= ((eAvanco - avancoAnterior) * LINHA.passo) / 0.5;
    avancoAnterior = eAvanco;

    // Robôs: alvos primeiro, IK depois; peças em trânsito seguem a garra.
    for (let i = 0; i < tarefas.length; i += 1) {
      tarefas[i].pintando = false;
      atualizarTarefa(tarefas[i], frota.robos[i], !avancando, tt);
    }
    frota.atualizar(dt);

    // Berços e peças presas a eles.
    for (let i = 0; i < QTD_BERCOS; i += 1) {
      const b = bercos[i];
      bercoNaParada[b.k + 1] = i;
      const x = THREE.MathUtils.lerp(xParada(b.k - 1), xParada(b.k), eAvanco);
      baseParada.set(x, yBerco, zE);
      matriz.makeTranslation(baseParada.x, baseParada.y, baseParada.z);
      for (const inst of instanciasBerco) inst.setMatrixAt(i, matriz);
      baseParada.y = yAndroide;
      for (const p of androide.pecas) {
        const parada = PARADA_DA_PECA[p.id] ?? -Infinity;
        if (parada < b.k) posicionarPeca(p.id, i, baseParada);
        else esconderPeca(p.id, i);
      }
    }
    for (const inst of instanciasBerco) inst.instanceMatrix.needsUpdate = true;

    // Peças em encaixe (no alimentador, na garra ou recém-encaixadas na parada).
    for (let i = 0; i < tarefas.length; i += 1) {
      const t = tarefas[i];
      const robo = frota.robos[i];
      if (t.tarefa === "montar") {
        const indice = bercoNaParada[t.k + 1];
        const p = pecaPorId[t.peca];
        mundoNaParada(tmp, t.k, tmp3.set(0, 0, 0));
        if (avancando || tt < MONTAR.pegar) {
          tmp.add(t.alimentador);
        } else if (tt < MONTAR.soltar) {
          // Origem da peça = ponta da garra − pega.
          tmp.copy(robo.pontaMundo).sub(p.ancora).sub(tmp2.fromArray(AJUSTE_PEGA[t.peca] ?? [0, 0, 0]));
        }
        posicionarPeca(t.peca, indice, tmp);
      }
      matrizBrilho.copy(matrizZero);
      if (t.soldando) {
        matrizBrilho.compose(robo.pontaMundo, quat.identity(), tmp2.setScalar(0.7 + Math.random() * 0.9));
        efeitos.registrarSolda(robo.pontaMundo);
        if (Math.random() < 0.75) {
          tmp.copy(t.direcao).negate();
          tmp.y += 0.6;
          efeitos.faiscas.emitir(robo.pontaMundo, tmp.normalize(), 3, { forca: 2.8, abertura: 1.3, vida: 0.75, tamanho: 0.032 });
        }
      } else if (t.pintando && Math.random() < 0.6) {
        vMist.copy(t.direcao).multiplyScalar(1.1);
        tmp.copy(robo.pontaMundo).addScaledVector(t.direcao, 0.05);
        efeitos.fumaca.emitir(tmp, { velocidade: vMist, tamanho: [0.08, 0.55], vida: 0.9, cor: 0xdfe6ee, alfa: 0.2, subida: 0.08 });
      }
      brilhos.setMatrixAt(i, matrizBrilho);
    }
    brilhos.instanceMatrix.needsUpdate = true;

    // Inspeção: o anel varre o androide parado.
    anelInspecao.visible = !avancando;
    if (!avancando) {
      const f = (tt * 0.55) % 1;
      anelInspecao.position.y = yAndroide + 0.05 + (f < 0.5 ? f * 2 : 2 - f * 2) * (androide.altura - 0.05);
    }

    // Pendurados da pintura.
    for (let j = 0; j < QTD_PENDURADOS; j += 1) {
      const giro = noTrilho(tempo * VELOCIDADE_PINTURA + (j * perimetro) / QTD_PENDURADOS);
      const balanco = Math.sin(tempo * 1.3 + j * 1.7) * 0.025;
      tmp.set(pontoTrilho.x, trilho.y - 0.62 - androide.altura, pontoTrilho.z);
      const indice = QTD_BERCOS + j;
      for (const p of androide.pecas) posicionarPeca(p.id, indice, tmp, giro + Math.PI / 2, balanco);
      matriz.makeTranslation(pontoTrilho.x, trilho.y - 0.08, pontoTrilho.z);
      ganchos.setMatrixAt(j, matriz);
    }
    ganchos.instanceMatrix.needsUpdate = true;

    // Bancadas de teste: androide girando devagar.
    for (let j = 0; j < qtdBancadas; j += 1) {
      tmp.fromArray(ancoras.bancadas[j]);
      const indice = QTD_BERCOS + QTD_PENDURADOS + j;
      for (const p of androide.pecas) posicionarPeca(p.id, indice, tmp, tempo * 0.25 + j * 2);
    }

    for (const inst of todasPecas) inst.instanceMatrix.needsUpdate = true;

    // Ponte rolante: vai e volta pelo salão, carro corre na ponte.
    ponte.grupo.position.x = Math.sin(tempo * 0.09) * 13 - 0.8;
    ponte.carro.position.z = Math.sin(tempo * 0.17 + 1) * 6;

    estado.produzidas = produzidas;
    estado.trabalhando = !avancando;
    estado.fracaoCiclo = tempoCiclo / cicloTotal;
    return estado;
  }

  return {
    atualizar,
    estado,
    liberar() {
      frota.liberar();
      raiz.removeFromParent();
      androide.liberar();
      for (const d of disposaveis) d.dispose();
    },
  };
}
