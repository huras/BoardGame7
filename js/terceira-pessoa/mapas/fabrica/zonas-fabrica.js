import * as THREE from "three";
import {
  cerca,
  colisaoCaixa,
  conteiner,
  eletrocalha,
  escada,
  estante,
  guardaCorpo,
  painelControle,
  passarela,
  pilarI,
  portao,
  trelica,
  tubulacao,
} from "./kit-modular.js";
import { ESCADA_A_CURTO, LINHA, PASSARELA_A, PONTOS } from "./layout-fabrica.js";
import { texturaTexto } from "./materiais-fabrica.js";

/**
 * Decoração jogável de cada sala: estrutura, adereços com colisão (cobertura para CS), luzes,
 * sinalização e âncoras para os sistemas animados (fornos, cadinho, respiros, poças de luz).
 *
 * Props destrutíveis por papel no CS: caixa de aço escuro (fixa, indestrutível) é a cobertura
 * confiável nos bombsites e gargalos; madeira e metal (empurráveis) no pátio e nas salas; tambores
 * explosivos em volta da fundição/A (risco e recompensa); óleo nas docas; água na pintura.
 */

const COR_POCA_QUENTE = 0xffc88a;
const COR_POCA_FRIA = 0xa8c8ff;

/**
 * @typedef {{
 *   fornos: Array<{ x: number, z: number, boca: number[] }>,
 *   canal: { x: [number, number], z: number, largura: number },
 *   cadinho: { x: [number, number], z: number, y: number, despejo: number },
 *   respiros: number[][],
 *   giroflex: number[][],
 *   pocas: Array<[number, number, number, number]>,
 *   cabine: { x: [number, number], z: [number, number] },
 *   bancadas: number[][],
 *   pinturaTrilho: { x: [number, number], z: [number, number], y: number },
 * }} AncorasFabrica
 *   pocas: [x, z, raio, cor] de luz falsa no chão embaixo das luminárias
 */

/**
 * @param {{
 *   lote: ReturnType<typeof import("./kit-modular.js").criarLote>,
 *   loteSemSombra: ReturnType<typeof import("./kit-modular.js").criarLote>,
 *   m: Record<string, THREE.Material>,
 *   col: Array,
 *   grupo: THREE.Group,
 *   disposaveis: Array<{ dispose(): void }>,
 *   telas: { status: THREE.Material, controle: THREE.Material },
 *   aderecos: ReturnType<typeof import("../../destrutiveis/campo-destrutiveis.js").criarCampoDestrutiveis>,
 *   instalacoes: ReturnType<typeof import("../../destrutiveis/instalacoes/campo-instalacoes.js").criarCampoInstalacoes>,
 * }} p
 *   instalacoes: lâmpadas, telas, consoles e racks quebráveis (a parte que acende/quebra sai do lote)
 * @returns {AncorasFabrica}
 */
export function montarZonas({ lote: l, loteSemSombra: ls, m, col, grupo, disposaveis, telas, aderecos, instalacoes }) {
  /** @type {AncorasFabrica} */
  const ancoras = {
    fornos: [],
    canal: { x: [-2, 22], z: -29.4, largura: 0.7 },
    cadinho: { x: [-3, 23], z: -26, y: 8.2, despejo: 10 },
    respiros: [],
    giroflex: [],
    pocas: [],
    cabine: { x: [-22, -14], z: [18, 24] },
    bancadas: [],
    pinturaTrilho: { x: [-22.5, -1.5], z: [19.6, 23.4], y: 4.9 },
  };

  /** Caixa destrutível: tipo, posição, aresta, giro em Y e altura do apoio (empilhar). */
  const caixaProp = (tipo, x, z, lado, giro = 0, base = 0) => aderecos.adicionar({ tipo, x, z, lado, giro, base });
  const tamborProp = (tipo, x, z, giro = 0) => aderecos.adicionar({ tipo, x, z, giro });

  /** Índice da poça de luz falsa nova (a lâmpada que a alimenta apaga a poça ao quebrar). */
  const poca = (x, z, raio, cor) => ancoras.pocas.push([x, z, raio, cor]) - 1;

  /** Luminária industrial pendente: cabo, cúpula e disco instanciados (quebra e balança no cabo). */
  const lampada = (x, y, z, topo, fria = false) => {
    instalacoes.adicionar({ tipo: "luminaria", x, y, z, topo, fria, poca: poca(x, z, fria ? 3.2 : 4.2, fria ? COR_POCA_FRIA : COR_POCA_QUENTE) });
  };
  /** Luminária de corredor: régua fria no teto (a carcaça fica no lote; o tubo quebra). */
  const regua = (x, z, teto, giro = 0) => {
    ls.caixa(m.aco, x, teto - 0.08, z, 1.4, 0.12, 0.28, giro);
    instalacoes.adicionar({
      tipo: "regua",
      lente: { posicao: [x, teto - 0.15, z], giro: [0, giro, 0], medidas: [1.3, 0.03, 0.2] },
      colisor: { posicao: [x, teto - 0.11, z], giro: [0, giro, 0], medidas: [1.4, 0.2, 0.28] },
      material: m.lampadaFria,
      poca: poca(x, z, 2.6, COR_POCA_FRIA),
    });
  };

  /** Decalque plano com texto (parede ou piso). */
  const decalque = (opcoes, largura, altura, posicao, giro, emissivo = 0) => {
    const textura = texturaTexto(opcoes);
    const material = new THREE.MeshStandardMaterial({
      map: textura,
      transparent: true,
      depthWrite: false,
      roughness: 0.6,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      emissive: emissivo ? 0xffffff : 0x000000,
      emissiveMap: emissivo ? textura : null,
      emissiveIntensity: emissivo,
    });
    const geo = new THREE.PlaneGeometry(largura, altura);
    const malha = new THREE.Mesh(geo, material);
    malha.position.fromArray(posicao);
    malha.rotation.set(giro[0], giro[1], giro[2]);
    malha.receiveShadow = true;
    malha.renderOrder = 2;
    grupo.add(malha);
    disposaveis.push(textura, material, geo);
    return malha;
  };
  const NO_CHAO = [-Math.PI / 2, 0, 0];

  /** Faixa pintada no chão (borda de área) como caixas finas. */
  const faixaChao = (material, x0, z0, x1, z1, largura = 0.12) => {
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    const horizontal = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    l.caixa(material, cx, 0.004, cz, horizontal ? Math.abs(x1 - x0) : largura, 0.008, horizontal ? largura : Math.abs(z1 - z0));
  };
  const retanguloChao = (material, [x0, x1], [z0, z1], largura) => {
    faixaChao(material, x0, z0, x1, z0, largura);
    faixaChao(material, x0, z1, x1, z1, largura);
    faixaChao(material, x0, z0, x0, z1, largura);
    faixaChao(material, x1, z0, x1, z1, largura);
  };

  /* ===================== SALÃO DE MONTAGEM ===================== */
  {
    const xsPilar = [-16, -8, 0, 8, 16];
    for (const x of xsPilar) {
      pilarI(l, m, x, -11.55, 14);
      pilarI(l, m, x, 11.55, 14);
      colisaoCaixa(col, x, 1, 11.55, 0.8, 2, 0.8);
      trelica(l, m, [x, -12], [x, 12], 12.3, 1.5);
    }
    for (const z of [-6, 6]) {
      pilarI(l, m, -19.55, z, 14, Math.PI / 2);
      pilarI(l, m, 19.55, z, 14, Math.PI / 2);
    }
    colisaoCaixa(col, -19.55, 1, 6, 0.8, 2, 0.8);
    colisaoCaixa(col, 19.55, 1, 6, 0.8, 2, 0.8);
    for (const z of [-8, 0, 8]) l.barra(m.aco, [-20, 13.75, z], [20, 13.75, z], 0.2, 0.18);
    // Trilhos da ponte rolante sobre consoles nos pilares.
    for (const z of [-11.1, 11.1]) {
      l.caixa(m.amarelo, 0, 10.55, z, 40, 0.5, 0.36);
      l.caixa(m.aco, 0, 10.85, z, 40, 0.1, 0.12);
      for (const x of xsPilar) l.caixa(m.aco, x, 10.1, z + Math.sign(z) * 0.2, 0.3, 0.5, 0.6);
    }
    // Claraboias (luar) embaixo do telhado.
    for (const x of [-14, -6, 2, 10]) {
      for (const z of [-5, 5]) {
        ls.caixa(m.aco, x, 13.93, z, 2.9, 0.08, 2.9);
        ls.caixa(m.ceu, x, 13.88, z, 2.6, 0.04, 2.6);
      }
    }
    for (const x of [-12, -4, 4, 12]) for (const z of [-8, 0, 8]) lampada(x, 9.4, z, 13.7);
    eletrocalha(l, m, [-20, -10.2], [20, -10.2], 8, 13.7);
    eletrocalha(l, m, [-20, 10.2], [20, 10.2], 7.2, 13.7);
    tubulacao(l, m, [[-20, 5.2, 11.3], [20, 5.2, 11.3]], 0.16, m.acoClaro);
    tubulacao(l, m, [[-20, 5.8, 11.35], [-3, 5.8, 11.35], [-3, 0.6, 11.35]], 0.1, m.amarelo);
    tubulacao(l, m, [[20, 6.4, -11.3], [-20, 6.4, -11.3]], 0.22, m.marinho);

    // Cerca da área dos robôs e passarela até o A curto.
    cerca(l, m, col, [-20, LINHA.cerca], [20, LINHA.cerca]);
    // Folga acima da cerca: ninguém pula para dentro da área dos robôs.
    colisaoCaixa(col, 0, 3.4, LINHA.cerca, 40, 2.4, 0.1);
    const { x: [px0, px1], z: [pz0, pz1], y: py, escada: e } = PASSARELA_A;
    passarela(l, m, col, { x0: px0, x1: px1, z0: pz0, z1: pz1, y: py, guarda: { oeste: true, leste: true } });
    const meiaEscada = e.largura / 2;
    guardaCorpo(l, m, col, [px0, pz1], [e.x - meiaEscada, pz1], py);
    guardaCorpo(l, m, col, [e.x + meiaEscada, pz1], [px1, pz1], py);
    escada(l, m, col, { x: e.x, z: e.z, largura: e.largura, altura: py, comprimento: e.comprimento, direcao: "-z" });

    // Estante e cobertura no lado sul (fora da faixa de luta e do eixo da câmera de luta).
    estante(l, m, col, -10.5, 10.4, 9, 0, 2);
    conteiner(l, m, col, -15.5, 8.4, 0, m.conteinerAzul);
    caixaProp("caixaMadeira", -16.6, 2.6, 1.3, 0.2);
    caixaProp("caixaMetal", -15.2, 2.9, 1.1, -0.15);
    caixaProp("caixaMadeira", -16.4, 2.7, 1, 0.5, 1.3);
    caixaProp("caixaMadeira", 18.6, 4.2, 1.3, 0.1);
    caixaProp("caixaMetal", 18.7, 2.8, 1.1, -0.3);
    tamborProp("tamborExplosivo", -9.5, 8.6);
    tamborProp("tamborAgua", -8.85, 8.95, 0.7);
    tamborProp("tamborMetal", 9.4, 8.7);

    // Faixa de luta (arena) e passeios pintados.
    const a = PONTOS.arenaLuta;
    const meiaL = a.largura / 2;
    const meiaP = a.profundidade / 2;
    retanguloChao(m.listras, [a.centro[0] - meiaL, a.centro[0] + meiaL], [a.centro[2] - meiaP, a.centro[2] + meiaP], 0.35);
    retanguloChao(m.amarelo, [-19.4, 19.4], [-1.9, 9.4], 0.1);
    decalque({ texto: "PRATA", fonte: "900 230px Arial Black, Arial", largura: 1024, altura: 256, cor: "#d8dde4", desgaste: 0.15 }, 14, 3.5, [0, 9.2, -11.45], [0, 0, 0]);
    decalque({ texto: "LINHA DE MONTAGEM 07", fonte: "800 64px Arial, sans-serif", largura: 1024, altura: 128, cor: "#e7b416" }, 12, 1.5, [0, 6.9, -11.45], [0, 0, 0]);
    decalque({ texto: "ANDROIDES\nSÉRIE P", fonte: "800 120px Arial, sans-serif", cor: "#49a6ff", desgaste: 0.1 }, 4, 4, [-19.45, 8, 0], [0, Math.PI / 2, 0], 1.2);
    // Portais da esteira nas paredes (abertura escura e cortina de tiras).
    for (const lado of [-1, 1]) {
      const x = lado * 19.45;
      ls.caixa(m.borracha, x, 1.6, LINHA.zEsteira, 0.04, 3.2, 3);
      for (let k = 0; k < 10; k += 1) {
        ls.caixa(m.vidro, x - lado * 0.08, 1.75, LINHA.zEsteira - 1.35 + k * 0.3, 0.02, 2.9, 0.26);
      }
      l.caixa(m.listras, x - lado * 0.1, 3.4, LINHA.zEsteira, 0.2, 0.3, 3.4);
      l.caixa(m.listras, x - lado * 0.1, 1.7, LINHA.zEsteira - 1.65, 0.2, 3.4, 0.3);
      l.caixa(m.listras, x - lado * 0.1, 1.7, LINHA.zEsteira + 1.65, 0.2, 3.4, 0.3);
      const g = [x - lado * 0.35, 3.75, LINHA.zEsteira + 1.65];
      instalacoes.adicionar({ tipo: "giroflex", colisor: { posicao: [g[0], g[1] - 0.04, g[2]], medidas: [0.34, 0.4, 0.34] }, giroflex: ancoras.giroflex.push(g) - 1 });
    }
    // Telas de status presas na cerca, voltadas para o salão.
    for (const x of [-10, 4]) {
      l.caixa(m.grafite, x, 2.75, LINHA.cerca + 0.08, 2.2, 1.3, 0.1);
      instalacoes.adicionar({ tipo: "tela", lente: { posicao: [x, 2.75, LINHA.cerca + 0.14], medidas: [2, 1.1, 0.02] }, material: telas.status, frente: [0, 0, 1] });
    }
    portao(l, m, -20, 0, 6, 5.6, "z", 0.85);
    portao(l, m, 20, 0, 8, 4.3, "z", 1);
  }

  /* ===================== PÁTIO DE CARGA (spawn TR) ===================== */
  {
    // Docas encostadas na parede da fábrica, com escadas nas pontas.
    for (const [z0, z1, escadaZ, direcao] of [
      [-14, -3.6, -17.6, "+z"],
      [3.6, 14, 17.6, "-z"],
    ]) {
      const cz = (z0 + z1) / 2;
      l.caixa(m.concreto, -32, 0.6, cz, 4, 1.2, z1 - z0);
      l.caixa(m.listras, -34.02, 1.1, cz, 0.06, 0.2, z1 - z0);
      for (let z = z0 + 1; z < z1; z += 2) l.caixa(m.borracha, -34.1, 0.7, z, 0.22, 0.5, 0.35);
      colisaoCaixa(col, -32, 0.6, cz, 4, 1.2, z1 - z0);
      escada(l, m, col, { x: -32, z: escadaZ, largura: 2.4, altura: 1.2, comprimento: 3.6, direcao, corrimao: false });
    }
    portao(l, m, -30, 0, 6, 5.6, "z", 0.85);
    decalque({ texto: "DOCA 03", fonte: "900 150px Arial Black, Arial", largura: 1024, altura: 256, cor: "#e7b416" }, 6, 1.5, [-30.45, 6.8, 0], [0, -Math.PI / 2, 0]);

    // Carreta e cavalo mecânico.
    {
      const x = -42.4;
      const z = -16;
      l.caixa(m.aco, x, 0.75, z, 2.5, 0.3, 12.5);
      l.caixa(m.conteinerVermelho, x, 2.35, z, 2.5, 2.9, 12.2);
      for (const dz of [-5.2, -4, 4.5]) {
        for (const lado of [-1, 1]) l.cilindro(m.borracha, x + lado * 1.05, 0.5, z + dz, 0.5, 0.4, { eixo: "x", lados: 16 });
      }
      l.caixa(m.marinho, x, 1.6, z + 7.6, 2.5, 2.4, 2.4);
      l.caixa(m.vidro, x, 2.2, z + 8.82, 2.2, 0.9, 0.04);
      l.caixa(m.aco, x, 0.6, z + 7.4, 2.4, 0.5, 3);
      for (const lado of [-1, 1]) l.cilindro(m.borracha, x + lado * 1.05, 0.5, z + 7.8, 0.5, 0.4, { eixo: "x", lados: 16 });
      for (const lado of [-1, 1]) {
        instalacoes.adicionar({ tipo: "farol", lente: { posicao: [x + lado * 0.9, 1.2, z + 8.82], medidas: [0.3, 0.15, 0.04] }, material: m.lampada });
      }
      colisaoCaixa(col, x, 1.9, z + 1, 2.6, 3.8, 15.6);
    }
    conteiner(l, m, col, -36.8, -21, Math.PI / 2, m.conteinerVerde);
    conteiner(l, m, col, -36.8, -21, Math.PI / 2, m.conteinerAzul, 2.59);
    conteiner(l, m, col, -42, 9, 0.04, m.conteinerAzul);
    conteiner(l, m, col, -37.5, 12.6, -0.25, m.conteinerVermelho);
    conteiner(l, m, col, -44, -2.5, Math.PI / 2, m.conteinerVerde);
    caixaProp("caixaMadeira", -36, -6.5, 1.3);
    caixaProp("caixaMetal", -35.8, -5.1, 1.1, 0.3);
    caixaProp("caixaMadeira", -38.5, 5.2, 1.2, -0.2);
    // Óleo encostado nas docas (vaza e pode pegar fogo).
    for (const [tipo, x, z] of [
      ["tamborOleo", -45, 16.5],
      ["tamborOleo", -44.3, 16.9],
      ["tamborMetal", -45.2, 15.8],
      ["tamborOleo", -33.5, -28.5],
      ["tamborMetal", -34.2, -28.8],
    ]) {
      tamborProp(tipo, x, z, x * 1.7);
    }
    // Faixas da rua e postes de holofote.
    for (let z = -26; z <= 14; z += 5) faixaChao(m.amarelo, -39, z, -39, z + 2.6, 0.18);
    for (const [x, z, giro] of [[-45.4, -29.4, 0.6], [-45.4, 17.4, 2.5], [-30.8, -29.4, -0.6], [-30.8, 17.4, -2.5]]) {
      l.cilindro(m.aco, x, 4.5, z, 0.12, 9, { raioTopo: 0.08, lados: 10 });
      l.cilindro(m.concreto, x, 0.3, z, 0.35, 0.6, { lados: 10 });
      colisaoCaixa(col, x, 4.5, z, 0.5, 9, 0.5);
      const pocaPoste = poca(x + Math.sin(giro) * 6, z + Math.cos(giro) * 6, 7, COR_POCA_QUENTE);
      for (const k of [-1, 1]) {
        const hx = x + Math.sin(giro + k * 0.35) * 0.5;
        const hz = z + Math.cos(giro + k * 0.35) * 0.5;
        const giroCabeca = [0.5, giro + k * 0.35, 0];
        l.adicionar(new THREE.BoxGeometry(0.7, 0.45, 0.25), m.aco, [hx, 8.8, hz], giroCabeca);
        instalacoes.adicionar({
          tipo: "holofote",
          lente: { posicao: [hx + Math.sin(giro) * 0.14, 8.7, hz + Math.cos(giro) * 0.14], giro: giroCabeca, medidas: [0.6, 0.35, 0.03] },
          colisor: { posicao: [hx, 8.8, hz], giro: giroCabeca, medidas: [0.7, 0.45, 0.25] },
          material: m.lampada,
          poca: pocaPoste,
        });
      }
    }
  }

  /* ===================== PORTÃO OESTE ===================== */
  regua(-27, 0, 7, Math.PI / 2);
  regua(-23, 0, 7, Math.PI / 2);
  tubulacao(l, m, [[-30, 6.2, -2.6], [-20, 6.2, -2.6]], 0.14, m.acoClaro);
  caixaProp("caixaAco", -25, 2.2, 1.2, 0.1);

  /* ===================== CORREDOR LESTE ===================== */
  for (const x of [22.5, 25, 27.5]) regua(x, 0, 4.5, Math.PI / 2);
  for (let x = 21; x < 29.5; x += 0.62) {
    l.caixa(m.grafite, x + 0.3, 1, -3.68, 0.58, 2, 0.6);
    l.caixa(m.aco, x + 0.3, 1.6, -3.37, 0.4, 0.03, 0.02);
  }
  colisaoCaixa(col, 25.3, 1, -3.68, 8.8, 2, 0.6);
  caixaProp("caixaAco", 26.5, 3.2, 1.1, 0.3);

  /* ===================== SALA DE CONTROLE (spawn CT) ===================== */
  {
    for (const z of [-7.5, -4.5, 4.5, 7.5]) painelControle(l, m, instalacoes, 41.5, z, Math.PI / 2, telas.controle);
    // Parede de monitores, aberta no meio para a porta do laboratório (acessoLab).
    for (const lado of [-1, 1]) l.caixa(m.grafite, 45.7, 2.8, lado * 4.5, 0.3, 3.2, 3);
    for (const z of [-4.5, 4.5]) {
      for (let j = 0; j < 2; j += 1) {
        instalacoes.adicionar({
          tipo: "tela",
          lente: { posicao: [45.54, 1.9 + j * 1.55, z], medidas: [0.02, 1.4, 2.8] },
          material: j === 0 ? telas.status : telas.controle,
          frente: [-1, 0, 0],
        });
      }
    }
    // Racks de servidor: o gabinete fica no lote; LEDs e colisor de cada rack são instalação
    // (fura, LEDs piscam vermelho na avaria, entra em curto ao morrer).
    for (const z of [-11.3, 11.3]) {
      const frente = -Math.sign(z);
      for (let x = 31.5; x < 44; x += 0.8) {
        l.caixa(m.grafite, x, 1.05, z, 0.7, 2.1, 0.9);
        const leds = [];
        for (let k = 0; k < 6; k += 1) leds.push({ posicao: [x - 0.2 + (k % 2) * 0.1, 0.5 + k * 0.28, z + frente * 0.46], cor: k % 3 ? "verde" : "ciano" });
        instalacoes.adicionar({ tipo: "rack", colisor: { posicao: [x, 1.05, z], medidas: [0.7, 2.1, 0.9] }, frente: [0, 0, frente], leds });
      }
    }
    for (let x = 32; x <= 44; x += 4) for (const z of [-8, 0, 8]) regua(x, z, 5);
    decalque({ texto: "CONTROLE", fonte: "900 120px Arial Black, Arial", largura: 1024, altura: 256, cor: "#49a6ff" }, 5, 1.25, [30.45, 3.6, 7], [0, Math.PI / 2, 0], 1.5);
    caixaProp("caixaMetal", 33, -2.5, 1.2);
    caixaProp("caixaMetal", 33.2, 2.6, 1.2, 0.4);
  }

  /* ===================== FUNDIÇÃO (bombsite A) ===================== */
  {
    for (const x of [0, 10, 20]) {
      const z = -32.6;
      l.cilindro(m.aco, x, 0.3, z, 2.5, 0.6, { lados: 20 });
      l.cilindro(m.grafite, x, 3.1, z, 2.2, 5, { lados: 20 });
      for (const y of [1.2, 3, 4.8]) l.cilindro(m.aco, x, y, z, 2.25, 0.22, { lados: 20 });
      l.adicionar(new THREE.CylinderGeometry(0.9, 2.3, 1.6, 20, 1, true), m.aco, [x, 6.4, z]);
      l.cilindro(m.aco, x, 9.6, z, 0.75, 4.8, { lados: 16 });
      // Boca do forno: moldura de aço e brasa por dentro.
      l.caixa(m.aco, x, 1.7, z + 2.15, 1.9, 1.7, 0.3);
      ls.caixa(m.laranjaQuente, x, 1.65, z + 2.31, 1.4, 1.2, 0.04);
      l.caixa(m.listras, x, 0.05, z + 3.2, 3.2, 0.06, 1.4);
      colisaoCaixa(col, x, 3, z, 4.6, 6, 4.6);
      ancoras.fornos.push({ x, z, boca: [x, 1.65, z + 2.6] });
      ancoras.respiros.push([x + 1.6, 5.6, z + 1.2]);
    }
    // Canal de metal fundido sob grade (o brilho vem dos efeitos).
    const c = ancoras.canal;
    l.caixa(m.aco, (c.x[0] + c.x[1]) / 2, 0.03, c.z, c.x[1] - c.x[0] + 0.3, 0.06, c.largura + 0.3);
    ls.caixa(m.grade, (c.x[0] + c.x[1]) / 2, 0.07, c.z, c.x[1] - c.x[0], 0.02, c.largura);
    // Monotrilho do cadinho.
    const cd = ancoras.cadinho;
    l.caixa(m.amarelo, (cd.x[0] + cd.x[1]) / 2, cd.y + 1.2, cd.z, cd.x[1] - cd.x[0], 0.45, 0.3);
    for (let x = cd.x[0]; x <= cd.x[1]; x += 6.5) l.barra(m.aco, [x, cd.y + 1.4, cd.z], [x, 12, cd.z], 0.12, 0.12);
    // Lingoteira (onde o cadinho despeja) e pilhas de lingotes como cobertura.
    l.caixa(m.grafite, cd.despejo, 0.45, cd.z + 0.2, 2.4, 0.9, 1.4);
    ls.caixa(m.laranjaQuente, cd.despejo, 0.91, cd.z + 0.2, 2.1, 0.02, 1.1);
    colisaoCaixa(col, cd.despejo, 0.45, cd.z + 0.2, 2.4, 0.9, 1.4);
    const lingotes = (x, z, sx, sz, camadas, giro = 0) => {
      for (let k = 0; k < camadas; k += 1) {
        const g = giro + (k % 2) * Math.PI / 2;
        l.caixa(m.acoClaro, x, 0.2 + k * 0.4, z, sx, 0.38, sz, g);
      }
      colisaoCaixa(col, x, camadas * 0.2, z, Math.max(sx, sz), camadas * 0.4, Math.max(sx, sz), giro);
    };
    lingotes(4.5, -24.5, 1.6, 1.6, 3);
    lingotes(15, -23.5, 1.8, 1.8, 3, 0.3);
    lingotes(9.5, -22.6, 1.4, 1.4, 2);
    lingotes(-2.5, -22.5, 1.6, 1.6, 4);
    conteiner(l, m, col, 21.5, -22.6, 0, m.conteinerVermelho);
    caixaProp("caixaAco", -3.6, -27.7, 1.3);
    caixaProp("caixaAco", 24, -27.4, 1.2, 0.2);
    caixaProp("caixaMadeira", 24.2, -28.7, 1, -0.3, 1.2);
    // Explosivos nas bordas do bombsite A: quem se esconde atrás deles corre risco.
    tamborProp("tamborExplosivo", 17.2, -25.6);
    tamborProp("tamborExplosivo", 17.85, -25.15, 1.1);
    tamborProp("tamborExplosivo", 2.4, -26.4, 0.4);
    tamborProp("tamborOleo", 2.95, -26.9, 2.2);
    for (const x of [-1, 9, 19]) for (const z of [-27, -22]) lampada(x, 8.6, z, 11.8);
    decalque({ texto: "A", fonte: "900 420px Arial Black, Arial", cor: "#e7b416" }, 3.4, 3.4, [6.4, 0.012, -28.2], NO_CHAO);
    retanguloChao(m.amarelo, PONTOS.bombsiteA.x, PONTOS.bombsiteA.z, 0.14);
    decalque({ texto: "FUNDIÇÃO", fonte: "900 130px Arial Black, Arial", largura: 1024, altura: 256, cor: "#ff8a3d" }, 6, 1.5, [-5.45, 7.5, -28], [0, Math.PI / 2, 0], 1);
    tubulacao(l, m, [[-6, 9, -35.4], [26, 9, -35.4]], 0.3, m.aco);
  }

  /* ===================== A LONGO / A CURTO / CT-A ===================== */
  for (const x of [-27, -21, -15, -9]) regua(x, -27, 5, Math.PI / 2);
  tubulacao(l, m, [[-30, 4.1, -29.6], [-6, 4.1, -29.6]], 0.18, m.acoClaro);
  tubulacao(l, m, [[-30, 4.5, -29.5], [-6, 4.5, -29.5]], 0.1, m.amarelo);
  caixaProp("caixaMadeira", -24.5, -25.1, 1.3);
  caixaProp("caixaMetal", -17, -28.9, 1.2, 0.3);
  caixaProp("caixaAco", -11, -25.2, 1.3, -0.2);
  caixaProp("caixaMadeira", -11.1, -25.3, 1, 0.4, 1.3);
  portao(l, m, -30, -27, 6, 4.6, "z", 1);
  portao(l, m, -6, -27, 6, 4.6, "z", 0.8);
  {
    const { x: [ax0, ax1], patamar: [pz0, pz1], pe } = ESCADA_A_CURTO;
    const cx = (ax0 + ax1) / 2;
    const altura = PASSARELA_A.y;
    l.caixa(m.concreto, cx, altura / 2, (pz0 + pz1) / 2, ax1 - ax0, altura, pz1 - pz0);
    l.caixa(m.listras, cx, altura - 0.05, pz0 + 0.1, ax1 - ax0, 0.1, 0.2);
    colisaoCaixa(col, cx, altura / 2, (pz0 + pz1) / 2, ax1 - ax0, altura, pz1 - pz0);
    escada(l, m, col, { x: cx, z: pe, largura: ax1 - ax0, altura, comprimento: pz0 - pe, direcao: "+z" });
    regua(cx, -13, 8, 0);
    regua(cx, -18, 8, 0);
  }
  for (const z of [-27, -21, -15]) regua(33, z, 5);
  regua(28, -27, 5, Math.PI / 2);
  caixaProp("caixaAco", 34.6, -20, 1.2);
  caixaProp("caixaMetal", 31.4, -24.8, 1.1, 0.2);

  /* ===================== PINTURA E TESTES (bombsite B) ===================== */
  {
    const { x: [bx0, bx1], z: [bz0, bz1] } = ancoras.cabine;
    // Cabine de pintura: estrutura, cortinas translúcidas nos lados norte/sul, aberta nas pontas.
    for (const x of [bx0, (bx0 + bx1) / 2, bx1]) {
      for (const z of [bz0, bz1]) {
        l.caixa(m.aco, x, 2, z, 0.18, 4, 0.18);
        colisaoCaixa(col, x, 2, z, 0.2, 4, 0.2);
      }
    }
    for (const z of [bz0, bz1]) {
      l.caixa(m.aco, (bx0 + bx1) / 2, 4.05, z, bx1 - bx0, 0.18, 0.18);
      ls.caixa(m.vidro, (bx0 + bx1) / 2, 2, z, bx1 - bx0, 3.9, 0.03);
      colisaoCaixa(col, (bx0 + bx1) / 2, 2, z, bx1 - bx0, 4, 0.1);
    }
    // Sem chapa no teto: os androides pendurados passam por dentro; só travessas e réguas de luz.
    for (let x = bx0 + 1; x < bx1; x += 2) {
      l.caixa(m.aco, x, 4.05, (bz0 + bz1) / 2, 0.12, 0.12, bz1 - bz0);
      for (const z of [bz0 + 0.9, bz1 - 0.9]) {
        instalacoes.adicionar({
          tipo: "regua",
          lente: { posicao: [x, 3.95, z], medidas: [1.2, 0.03, 0.25] },
          colisor: { posicao: [x, 3.97, z], medidas: [1.2, 0.08, 0.27] },
          material: m.lampadaFria,
        });
      }
    }
    ls.caixa(m.grade, (bx0 + bx1) / 2, 0.05, (bz0 + bz1) / 2, bx1 - bx0, 0.04, bz1 - bz0);
    ancoras.respiros.push([bx0 + 2, 3.6, (bz0 + bz1) / 2], [bx1 - 2, 3.6, (bz0 + bz1) / 2]);
    decalque({ texto: "CABINE DE PINTURA", fonte: "800 70px Arial, sans-serif", largura: 1024, altura: 128, cor: "#e7b416" }, 6, 0.75, [(bx0 + bx1) / 2, 4.5, bz1 + 0.12], [0, 0, 0]);

    // Trilho aéreo da linha de pintura (os androides pendurados são animados na linha).
    const t = ancoras.pinturaTrilho;
    const cantos = [[t.x[0], t.z[0]], [t.x[1], t.z[0]], [t.x[1], t.z[1]], [t.x[0], t.z[1]]];
    cantos.forEach((a, i) => {
      const b = cantos[(i + 1) % 4];
      l.barra(m.amarelo, [a[0], t.y, a[1]], [b[0], t.y, b[1]], 0.16, 0.22);
    });
    for (let x = t.x[0]; x <= t.x[1]; x += 3.5) {
      for (const z of t.z) l.barra(m.aco, [x, t.y, z], [x, 8, z], 0.06, 0.06);
    }

    // Bancadas de teste (cobertura no bombsite).
    for (const [x, z] of [[-12.5, 28.5], [-7, 31.5]]) {
      l.cilindro(m.grafite, x, 0.14, z, 1.15, 0.28, { lados: 24 });
      ls.adicionar(new THREE.TorusGeometry(1.05, 0.025, 6, 48), m.ciano, [x, 0.29, z], [Math.PI / 2, 0, 0]);
      for (const k of [0, 1]) {
        const a = k * Math.PI;
        l.caixa(m.aco, x + Math.cos(a) * 1.25, 1.4, z + Math.sin(a) * 1.25, 0.14, 2.8, 0.14);
      }
      l.caixa(m.aco, x, 2.85, z, 2.64, 0.12, 0.14);
      colisaoCaixa(col, x, 0.9, z, 1.4, 1.8, 1.4);
      ancoras.bancadas.push([x, 0.28, z]);
    }
    decalque({ texto: "B", fonte: "900 420px Arial Black, Arial", cor: "#e7b416" }, 5, 5, [-10, 0.012, 29.5], NO_CHAO);
    retanguloChao(m.amarelo, PONTOS.bombsiteB.x, PONTOS.bombsiteB.z, 0.14);
    estante(l, m, col, -12, 35.3, 16, 0, 2);
    // Água de lavagem da cabine de pintura.
    for (const [tipo, x, z] of [
      ["tamborAgua", 2.2, 33.6],
      ["tamborAgua", 1.5, 34.1],
      ["tamborMetal", 2.5, 34.4],
      ["tamborAgua", -22.5, 33],
    ]) {
      tamborProp(tipo, x, z, z * 2.3);
    }
    caixaProp("caixaMadeira", -21, 30.5, 1.3, 0.2);
    caixaProp("caixaMetal", -19.8, 31.2, 1.1, -0.3);
    caixaProp("caixaAco", -1.5, 25.5, 1.3);
    caixaProp("caixaMadeira", 1.4, 19, 1.2, 0.3);
    for (const x of [-18, -9, 0]) for (const z of [20, 28]) lampada(x, 6.2, z, 7.8, x > -10);
    decalque({ texto: "PINTURA E TESTES", fonte: "900 90px Arial Black, Arial", largura: 1024, altura: 160, cor: "#49a6ff" }, 7, 1.1, [-10, 6, 16.45], [0, 0, 0], 1.2);
    portao(l, m, -9, 16, 6, 4.2, "x", 1);
  }

  /* ===================== CORREDORES SUL / TÚNEL ===================== */
  for (const x of [7, 13, 19, 25]) regua(x, 19, 5, Math.PI / 2);
  for (const z of [14, 18]) regua(33, z, 5);
  caixaProp("caixaAco", 10, 17.1, 1.3);
  caixaProp("caixaMadeira", 16.5, 20.9, 1.3, 0.25);
  caixaProp("caixaMetal", 23, 17.2, 1.2, -0.2);
  caixaProp("caixaMadeira", 23.1, 17.3, 1, 0.3, 1.2);
  tubulacao(l, m, [[4, 4.2, 21.6], [30, 4.2, 21.6]], 0.16, m.acoClaro);
  for (const z of [15, 19, 23, 27, 31]) {
    ls.caixa(m.aco, -29.9, 2.6, z, 0.08, 0.22, 0.4);
    instalacoes.adicionar({
      tipo: "sinalizador",
      lente: { posicao: [-29.82, 2.6, z], giro: [0, Math.PI / 2, 0], medidas: [0.3, 0.16, 0.04] },
      colisor: { posicao: [-29.86, 2.6, z], giro: [0, Math.PI / 2, 0], medidas: [0.4, 0.22, 0.12] },
      material: m.vermelho,
      poca: poca(-28.6, z, 1.6, 0xff4030),
    });
  }
  tubulacao(l, m, [[-27.25, 2.3, 14], [-27.25, 2.3, 28]], 0.14, m.acoClaro);
  tubulacao(l, m, [[-27.3, 2.75, 14], [-27.3, 2.75, 28], [-24, 2.75, 28]], 0.09, m.amarelo);
  tubulacao(l, m, [[-29.7, 0.4, 14], [-29.7, 0.4, 32]], 0.12, m.marinho);
  ancoras.respiros.push([-28.5, 2.9, 22]);
  regua(-25.5, 30, 3.2, 0);

  return ancoras;
}
