import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { criarLote } from "../../mapas/fabrica/kit-modular.js";
import { criarGeometriaChama } from "../../extras/propulsores.js";
import { aleta, asa, caixaChanfrada, capota, engrenagem, loftSecoes, mancal, nacela, pernaTripe, pilono, segmentoEscada } from "./geometria-nave.js";
import { criarMateriaisNave } from "./materiais-nave.js";
import { DECALQUES } from "./textura-casco.js";
import {
  ASAS,
  CABINES,
  COLISORES,
  COLISORES_ESCADA,
  ELEVACAO_POUSADA,
  ESCADA,
  FOLGA_RECORTE,
  NACELA,
  PILONO,
  PINTURA,
  PIVO_NACELA,
  PONTE,
  PONTOS,
  SECOES_FUSELAGEM,
  TRIPE,
  VIGA,
} from "./medidas-nave.js";

/**
 * Nave estelar da protagonista, montada a partir das três vistas da referência.
 *
 * Hierarquia: `grupo` (espaço do solo, origem no chão sob as sapatas) → `corpo` (erguido de
 * ELEVACAO_POUSADA; toda a modelagem é no espaço do corpo). Peças estáticas vão para um lote por
 * material; só o que se mexe tem grupo próprio:
 * - nacela (casca, turbina, chamas, cubo e coroa): `pivo` no eixo transversal → giro em X →
 *   `contra` desfazendo o pivô, assim a geometria continua assada no espaço do corpo (a pintura
 *   do casco é avaliada na posição do vértice);
 * - pinhões do giro (fixos no pilone, girando na razão da coroa);
 * - pernas e amortecedores dos tripés: InstancedMesh por material, matrizes por quadro;
 * - escada: porta da carenagem, giro da escada recolhida e segmentos telescópicos;
 * - capota traseira (dobradiça de trás) e chamas.
 */

const CONFIG = {
  /** Motor parado no hangar: brilho e chama baixos, a nave parece viva. */
  motorOcioso: 0.12,
  /** Giro das turbinas (rad/s) entre motor 0 e 1. */
  turbina: { minima: 1.2, maxima: 38 },
  chama: { raio: 0.52, comprimento: [0.7, 3.4], tremulacao: 0.08 },
  /** Estrobo: dois clarões curtos por ciclo. */
  estrobo: { ciclo: 1.6, instantes: [0, 0.18], duracao: 0.05 },
  /** Ângulo da capota aberta (rad) e taxa de aproximação (1/s). */
  capota: { aberta: 0.8, taxa: 2.4 },
  /** Tripé: tempo de abrir (s) e atraso entre as três pernas (fração do curso). */
  tripe: { duracao: 1.6, atraso: 0.15 },
  /**
   * Escada: tempo total (s) e fases do curso: porta abre, escada gira para fora, segmentos
   * esticam até o chão.
   */
  escada: { duracao: 3.4, porta: [0, 0.2], giro: [0.18, 0.55], esticar: [0.55, 1], aberturaPorta: 1.5 },
};

/** Carenagem da escada na lateral −X da fuselagem (espaço do corpo). */
const CARENAGEM = (() => {
  const [tx, ty, tz] = ESCADA.topo;
  return { xDentro: tx + 0.1, xFora: tx - 0.2, y0: ty - 0.32, y1: ty + 0.32, z0: tz - ESCADA.comprimentoSegmento - 0.1, z1: tz + 0.35 };
})();

const suave = (t) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};
const fase = (t, [a, b]) => suave((t - a) / (b - a));

/** Plano de decalque com a UV na região do atlas. */
function geometriaDecalque(nome, largura) {
  const d = DECALQUES[nome];
  const geo = new THREE.PlaneGeometry(largura, largura / d.proporcao);
  const [u0, v0, u1, v1] = d.caixa;
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
  return geo;
}

/** Espelha em X mantendo as faces para fora (inverte a ordem dos triângulos). */
function espelharX(geo) {
  geo.scale(-1, 1, 1);
  const idx = geo.index;
  if (idx) {
    for (let i = 0; i < idx.count; i += 3) {
      const b = idx.getX(i + 1);
      idx.setX(i + 1, idx.getX(i + 2));
      idx.setX(i + 2, b);
    }
  } else {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i += 3) {
      for (const nome of Object.keys(geo.attributes)) {
        const a = geo.attributes[nome];
        for (let k = 0; k < a.itemSize; k += 1) {
          const v = a.getComponent(i + 1, k);
          a.setComponent(i + 1, k, a.getComponent(i + 2, k));
          a.setComponent(i + 2, k, v);
        }
      }
    }
  }
  geo.computeVertexNormals();
  return geo;
}

function montarFuselagem(l, m) {
  l.adicionar(loftSecoes(SECOES_FUSELAGEM, { lados: 56, porTrecho: 8 }), m.casco);
  // Lente octogonal no nariz (a tampa da ponta é plana em z = 6,5).
  const nariz = SECOES_FUSELAGEM.at(-1);
  const yLente = nariz.y + (nariz.cima - nariz.baixo) / 2 - 0.02;
  l.adicionar(new THREE.CircleGeometry(0.3, 8).rotateZ(Math.PI / 8), m.brilhoAzul, [0, yLente, nariz.z + 0.012]);
  l.adicionar(new THREE.RingGeometry(0.3, 0.42, 8).rotateZ(Math.PI / 8), m.grafite, [0, yLente, nariz.z + 0.008]);
  // Saída auxiliar na cauda.
  const cauda = SECOES_FUSELAGEM[0];
  l.cilindro(m.metalEscuro, 0, cauda.y, cauda.z - 0.12, 0.34, 0.3, { eixo: "z", lados: 16 });
  l.adicionar(new THREE.CircleGeometry(0.24, 16).rotateY(Math.PI), m.brilhoBocal, [0, cauda.y, cauda.z - 0.275]);
  // Tomadas de ar e frisos de luz nas laterais do nariz.
  for (const lado of [1, -1]) {
    l.adicionar(caixaChanfrada(0.08, 0.26, 0.7, 0.03), m.grafite, [1.08 * lado, 2.55, 5.0], [0, 0, 0]);
    l.caixa(m.brilhoAzul, 1.11 * lado, 2.88, 4.75, 0.02, 0.05, 0.32);
    l.caixa(m.brilhoAzul, 1.24 * lado, 3.6, -1.4, 0.02, 0.05, 0.42);
  }
}

/**
 * Cockpit afundado no casco (espaço da base da capota, y = 0 na borda do recorte): cuba elíptica
 * do tamanho do recorte, piso, assento ejetável reclinado, painel com telas e quebra-luz,
 * consoles laterais, manche e pedais. Cabe uma piloto sentada com a cabeça sob o vidro.
 */
function montarInterior(l, m, c) {
  const pos = new THREE.Vector3();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(c.inclinacao, 0, 0));
  const base = new THREE.Vector3(0, c.y, c.z);
  const em = (x, y, z) => pos.set(x, y, z).applyQuaternion(q).add(base).toArray();
  const giro = (rx) => q.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, 0)));
  const a = c.largura + FOLGA_RECORTE;
  const b = c.comprimento + FOLGA_RECORTE;
  const fundo = c.fundo;

  const altura = fundo + 0.03;
  const cuba = new THREE.CylinderGeometry(1, 1, altura, 48, 1, true).scale(a, 1, b);
  l.adicionar(cuba, m.cuba, em(0, 0.03 - altura / 2, 0), q.clone());
  const piso = new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2).scale(a, 1, b);
  l.adicionar(piso, m.interior, em(0, -fundo, 0), q.clone());

  // Assento: pedestal, almofada, encosto reclinado com trilhos, apoio de cabeça e alça amarela.
  const assento = -fundo + 0.3;
  const zAssento = -b * 0.3;
  l.adicionar(caixaChanfrada(0.34, 0.24, 0.4, 0.03), m.metalEscuro, em(0, -fundo + 0.12, zAssento), q.clone());
  l.adicionar(caixaChanfrada(0.5, 0.1, 0.48, 0.035), m.estofado, em(0, assento, zAssento), q.clone());
  const reclinio = -0.26;
  const alturaEncosto = 0.66;
  const meio = new THREE.Vector3(0, alturaEncosto / 2, 0).applyEuler(new THREE.Euler(reclinio, 0, 0));
  const zEncosto = zAssento - 0.26;
  l.adicionar(caixaChanfrada(0.48, alturaEncosto, 0.12, 0.04), m.estofado, em(0, assento + meio.y, zEncosto + meio.z), giro(reclinio));
  for (const lado of [1, -1]) {
    l.adicionar(caixaChanfrada(0.05, alturaEncosto + 0.1, 0.16, 0.015), m.grafite, em(0.27 * lado, assento + meio.y, zEncosto + meio.z - 0.02), giro(reclinio));
  }
  const topo = new THREE.Vector3(0, alturaEncosto + 0.1, 0).applyEuler(new THREE.Euler(reclinio, 0, 0));
  l.adicionar(caixaChanfrada(0.34, 0.2, 0.14, 0.04), m.grafite, em(0, assento + topo.y, zEncosto + topo.z), giro(reclinio));
  l.adicionar(new THREE.TorusGeometry(0.06, 0.012, 6, 12, Math.PI), m.amarelo, em(0, assento + 0.06, zAssento + 0.26), giro(-0.4));

  // Painel de instrumentos sob o quebra-luz, telas viradas para a piloto.
  const zPainel = b * 0.66;
  l.adicionar(caixaChanfrada(a * 1.45, 0.36, 0.26, 0.04), m.interior, em(0, -0.2, zPainel), q.clone());
  l.adicionar(caixaChanfrada(a * 1.5, 0.05, 0.36, 0.02), m.grafite, em(0, 0.0, zPainel + 0.04), giro(0.12));
  const telaQ = giro(-0.35);
  for (const [x, mat, largura] of [[-a * 0.42, m.telas, 0.2], [0, m.telasAmbar, 0.16], [a * 0.42, m.telas, 0.2]]) {
    l.adicionar(new THREE.PlaneGeometry(largura, 0.14), mat, em(x, -0.18, zPainel - 0.135), telaQ.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI, 0))));
  }

  // Consoles laterais com telinhas e manetes; manche entre as pernas e pedais no piso.
  for (const lado of [1, -1]) {
    const x = (a - 0.16) * lado;
    l.adicionar(caixaChanfrada(0.16, 0.14, 0.7, 0.03), m.interior, em(x, -fundo + 0.42, -b * 0.08), q.clone());
    l.adicionar(new THREE.PlaneGeometry(0.1, 0.16).rotateX(-Math.PI / 2), m.telas, em(x, -fundo + 0.495, b * 0.02), q.clone());
    l.adicionar(caixaChanfrada(0.04, 0.1, 0.05, 0.01), m.metalEscuro, em(x, -fundo + 0.53, -b * 0.2), q.clone());
    l.adicionar(caixaChanfrada(0.1, 0.03, 0.2, 0.01), m.metalEscuro, em(0.12 * lado, -fundo + 0.04, b * 0.5), giro(-0.5));
  }
  l.adicionar(new THREE.CylinderGeometry(0.018, 0.026, 0.42, 8), m.metalEscuro, em(0, -fundo + 0.45, b * 0.1), q.clone());
  l.adicionar(caixaChanfrada(0.05, 0.08, 0.05, 0.015), m.grafite, em(0, -fundo + 0.68, b * 0.1), q.clone());
}

function montarCabines(l, m, lCapota) {
  const f = CABINES.frente;
  const vidroF = capota(f);
  l.adicionar(vidroF.vidro, m.vidro, [0, f.y, f.z], [f.inclinacao, 0, 0]);
  l.adicionar(vidroF.aro, m.grafite, [0, f.y, f.z], [f.inclinacao, 0, 0]);
  l.adicionar(vidroF.nervura, m.grafite, [0, f.y, f.z], [f.inclinacao, 0, 0]);
  montarInterior(l, m, f);

  const t = CABINES.tras;
  montarInterior(l, m, t);
  // Capota traseira no espaço da dobradiça (borda de trás da base).
  const vidroT = capota(t);
  lCapota.adicionar(vidroT.vidro, m.vidro, [0, 0, t.comprimento]);
  lCapota.adicionar(vidroT.aro, m.grafite, [0, 0, t.comprimento]);
  lCapota.adicionar(vidroT.nervura, m.grafite, [0, 0, t.comprimento]);
  // Atuadores da dobradiça (ficam no casco).
  const dobradica = t.z - t.comprimento;
  for (const lado of [1, -1]) {
    l.cilindro(m.cromo, 0.32 * lado, t.y + 0.04, dobradica - FOLGA_RECORTE - 0.06, 0.05, 0.22, { eixo: "x", lados: 10 });
  }
}

/**
 * Ligação fixa das nacelas: pilone interno carenado até a pista do mancal, motor do giro com
 * suporte sob o pilone, viga externa com o mancal de fora, ponte e montante até o nariz.
 * Devolve onde ficam os pinhões (grupos próprios, giram com a coroa).
 */
function montarLigacoes(l, m) {
  const { x, y, raio } = NACELA;
  const [, , zPivo] = PIVO_NACELA;
  const { interno, mancal: mc, coroa, pinhao } = PILONO;
  const distPinhao = coroa.raio + pinhao.raio;
  const yPinhao = y + Math.sin(pinhao.anguloPinhao) * distPinhao;
  const zPinhao = zPivo + Math.cos(pinhao.anguloPinhao) * distPinhao;
  const pinhoes = [];
  for (const lado of [1, -1]) {
    const lateral = (geo) => (lado > 0 ? geo : espelharX(geo));
    // Pilone interno: nasce dentro da fuselagem e entra na pista do mancal.
    const p = lateral(pilono({ comprimento: interno.x1 - interno.x0 + 0.02, corda: interno.corda, espessura: interno.espessura }));
    l.adicionar(p, m.casco, [interno.x0 * lado, y, zPivo]);
    // Pista fixa com parafusos (eixo em X).
    const pecas = mancal(mc);
    l.adicionar(pecas.pista, m.metalEscuro, [interno.x1 * lado, y, zPivo]);
    for (const b of pecas.parafusos) l.adicionar(b, m.cromo, [interno.x1 * lado, y, zPivo]);
    pecas.cubo.dispose();
    pecas.tampa.dispose();
    // Motor do giro: carcaça sob o pilone, suporte e cabo até a fuselagem.
    const xMotor = (interno.x1 + 0.12) * lado;
    l.cilindro(m.metalEscuro, xMotor - 0.14 * lado, yPinhao, zPinhao, 0.1, 0.36, { eixo: "x", lados: 14 });
    l.cilindro(m.grafite, xMotor - 0.33 * lado, yPinhao, zPinhao, 0.075, 0.06, { eixo: "x", lados: 14 });
    l.barra(m.grafite, [xMotor - 0.14 * lado, yPinhao + 0.06, zPinhao], [xMotor - 0.14 * lado, y - interno.espessura * 0.4, zPinhao], 0.12, 0.08);
    l.tubo(m.borracha, [xMotor - 0.36 * lado, yPinhao, zPinhao - 0.05], [interno.x0 * lado, yPinhao + 0.08, zPinhao - 0.25], 0.025, 6);
    pinhoes.push({ posicao: [coroa.x * lado, yPinhao, zPinhao], lado });

    // Viga externa com o mancal de fora embutido na face de dentro.
    const comp = VIGA.z1 - VIGA.z0;
    l.adicionar(caixaChanfrada(VIGA.largura * 2, VIGA.altura * 2, comp, 0.06), m.casco, [VIGA.x * lado, VIGA.y, (VIGA.z0 + VIGA.z1) / 2]);
    l.adicionar(new THREE.ConeGeometry(VIGA.altura * 0.9, 0.5, 12).rotateX(-Math.PI / 2), m.casco, [VIGA.x * lado, VIGA.y, VIGA.z0 - 0.24]);
    const xMancalFora = (x + raio + PILONO.folga + 0.06) * lado;
    l.cilindro(m.metalEscuro, xMancalFora, y, zPivo, mc.raio * 0.8, 0.12, { eixo: "x", lados: 28 });
    l.cilindro(m.grafite, xMancalFora + 0.08 * lado, y, zPivo, mc.raio * 0.55, 0.06, { eixo: "x", lados: 28 });

    // Ponte do nariz e montante até a ponta da viga.
    const ponte = lateral(pilono({ comprimento: VIGA.x - PONTE.x0, corda: PONTE.corda * 2, espessura: PONTE.espessura * 2 }));
    l.adicionar(ponte, m.casco, [PONTE.x0 * lado, PONTE.y, PONTE.z]);
    const baseMontante = VIGA.y + VIGA.altura;
    l.adicionar(caixaChanfrada(VIGA.largura * 1.6, PONTE.y - baseMontante + 0.1, PONTE.corda * 2, 0.04), m.casco, [VIGA.x * lado, (baseMontante + PONTE.y) / 2, PONTE.z]);
    // Luz de posição na ponta da viga.
    l.caixa(m.brilhoAzul, (VIGA.x + VIGA.largura + 0.005) * lado, VIGA.y, VIGA.z1 - 0.6, 0.02, 0.06, 0.6);
  }
  return pinhoes;
}

/**
 * Partes que giram com a nacela, no lote dela (espaço do corpo, nacela deitada): casca, entrada,
 * bocal, frisos, aletas, decalques, cubos e coroa.
 */
function montarNacela(l, m, decalque, lado) {
  const { x, y, raio, z0, comprimento } = NACELA;
  const [, , zPivo] = PIVO_NACELA;
  const n = nacela({ raio, comprimento });
  const pos = [x * lado, y, z0];
  l.adicionar(n.casca, m.casco, pos);
  l.adicionar(n.interno, m.entrada, pos);
  l.adicionar(n.disco, m.brilhoAzul, pos);
  l.adicionar(n.anelBrilho, m.brilhoAzul, pos);
  l.adicionar(n.bocal, m.brilhoBocal, pos);
  // Frisos de luz e grelha na saída grafite (como na vista lateral).
  l.caixa(m.brilhoAzul, (x + raio + 0.005) * lado, y + 0.1, z0 + 1.15, 0.02, 0.07, 0.36);
  l.caixa(m.brilhoAzul, (x + raio * 0.72) * lado, y + raio * 0.72, z0 + comprimento - 1.6, 0.02, 0.06, 0.3, 0);
  // Aletas laranja no topo da traseira.
  l.adicionar(aleta([[0, 0], [-1.3, 0], [-1.45, 0.6], [-0.85, 0.6]], 0.1), m.laranja, [x * lado, y + raio - 0.08, z0 + 2.2], [0, 0, -0.3 * lado]);

  // Cubo de dentro (atravessa a pista) com a coroa dentada, cubo de fora até o mancal da viga.
  const { mancal: mc, coroa, interno } = PILONO;
  const xFace = x - raio;
  const xCubo0 = interno.x1 - mc.largura * 0.8;
  const xCubo1 = xFace + 0.25;
  l.cilindro(m.cromo, ((xCubo0 + xCubo1) / 2) * lado, y, zPivo, mc.raioCubo, xCubo1 - xCubo0, { eixo: "x", lados: 28 });
  l.adicionar(engrenagem({ raio: coroa.raio, dentes: coroa.dentes, largura: coroa.largura, furo: mc.raioCubo * 0.9 }), m.metalEscuro, [coroa.x * lado, y, zPivo]);
  const xFora0 = x + raio - 0.2;
  const xFora1 = x + raio + PILONO.folga + 0.12;
  l.cilindro(m.cromo, ((xFora0 + xFora1) / 2) * lado, y, zPivo, mc.raioCubo * 0.75, xFora1 - xFora0, { eixo: "x", lados: 24 });
  // Parafusos do flange do cubo na casca.
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    l.cilindro(m.cromo, (xFace + 0.12) * lado, y + Math.cos(a) * 0.3, zPivo + Math.sin(a) * 0.3, 0.025, 0.06, { eixo: "x", lados: 6 });
  }

  // Trilhos rebaixados onde as pernas do tripé deitam recolhidas.
  for (const a of TRIPE.angulos) {
    const r = TRIPE.raio - 0.07;
    const giro = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -a);
    l.adicionar(new THREE.BoxGeometry(0.24, 0.05, TRIPE.comprimento + 0.2).applyQuaternion(giro), m.grafite, [x * lado + Math.sin(a) * r, y + Math.cos(a) * r, z0 + TRIPE.z + TRIPE.comprimento / 2]);
  }

  // Decalques que viajam com a nacela.
  const giroLado = [0, (Math.PI / 2) * lado, 0];
  l.adicionar(geometriaDecalque("matricula", 1.3), decalque, [(x + raio + 0.012) * lado, y, 1.4], giroLado);
  l.adicionar(geometriaDecalque("naoPise", 0.5), decalque, [x * lado, y + raio + 0.012, 2.4], [-Math.PI / 2, 0, Math.PI]);

  // Turbina giratória: pás e cubo num lote próprio, girando no eixo da nacela.
  const lt = criarLote(`nave:turbina${lado}`);
  for (const pa of n.pas) lt.adicionar(pa, m.metalEscuro);
  lt.adicionar(n.cubo, m.cromo);
  return { turbina: lt, posicaoTurbina: pos };
}

function montarAsas(l, m) {
  for (const lado of [1, -1]) {
    for (const nome of ["frente", "tras"]) {
      const a = ASAS[nome];
      const { corpo, bordaAtaque } = asa({ ...a, envergadura: a.envergadura * lado });
      const pos = [ASAS.raizX * lado, ASAS.y, a.zFrente];
      const giro = [0, 0, ASAS.diedro * lado];
      l.adicionar(corpo, m.casco, pos, giro);
      l.adicionar(bordaAtaque, m.laranja, pos, giro);
    }
  }
}

function montarDerivas(l, m) {
  l.adicionar(aleta([[-2.0, 0], [-4.95, 0], [-5.15, 1.35], [-4.15, 1.35]], 0.14), m.casco, [0, 3.8, 0]);
  l.adicionar(aleta([[-3.2, 0], [-4.3, -0.6], [-5.4, -0.6], [-5.2, 0]], 0.12), m.grafite, [0, 2.15, 0]);
  // Antena no dorso.
  l.cilindro(m.cromo, 0, 4.5, -0.9, 0.018, 0.5, { lados: 6, raioTopo: 0.008 });
}

function montarLuzesNavegacao(l, m) {
  const t = ASAS.tras;
  for (const lado of [1, -1]) {
    const x = (ASAS.raizX + t.envergadura + 0.03) * lado;
    const y = ASAS.y + Math.sin(ASAS.diedro) * t.envergadura;
    const z = t.zFrente - t.enflechamento - t.ponta / 2;
    // Bombordo (+X, à esquerda de quem pilota) vermelho, boreste verde.
    l.adicionar(new THREE.SphereGeometry(0.07, 10, 8), lado > 0 ? m.navVermelha : m.navVerde, [x, y, z]);
  }
  l.adicionar(new THREE.SphereGeometry(0.06, 10, 8), m.estrobo, [0, 5.17, -5.12]);
  l.adicionar(new THREE.SphereGeometry(0.06, 10, 8), m.estrobo, [0, 3.0, -5.62]);
}

/** Carenagem fixa da escada (aberta por fora e por baixo; a porta em L fecha as duas faces). */
function montarCarenagem(l, m) {
  const c = CARENAGEM;
  const comp = c.z1 - c.z0;
  const zm = (c.z0 + c.z1) / 2;
  l.adicionar(caixaChanfrada(c.xDentro - c.xFora, 0.05, comp, 0.02), m.grafite, [(c.xDentro + c.xFora) / 2, c.y1, zm]);
  l.adicionar(caixaChanfrada(0.05, c.y1 - c.y0, comp, 0.02), m.grafite, [c.xDentro, (c.y0 + c.y1) / 2, zm]);
  for (const z of [c.z0, c.z1]) l.adicionar(caixaChanfrada(c.xDentro - c.xFora, c.y1 - c.y0, 0.05, 0.02), m.grafite, [(c.xDentro + c.xFora) / 2, (c.y0 + c.y1) / 2, z]);
  // Dobradiça da escada: bloco e pino no eixo do giro (guardada × aberta).
  const [tx, ty, tz] = ESCADA.topo;
  const [gx, gy, gz] = ESCADA.direcaoGuardada;
  const [ax, ay, az] = ESCADA.direcaoAberta;
  const eixo = [gy * az - gz * ay, gz * ax - gx * az, gx * ay - gy * ax];
  l.adicionar(caixaChanfrada(0.14, 0.18, 0.18, 0.03), m.metalEscuro, [c.xDentro - 0.05, ty, tz + 0.05]);
  l.tubo(m.cromo, [tx - eixo[0] * 0.12, ty - eixo[1] * 0.12, tz], [tx + eixo[0] * 0.12, ty + eixo[1] * 0.12, tz], 0.04, 8);
}

/** Porta em L no espaço da dobradiça (canto de cima e de fora, eixo em Z). */
function montarPorta(l, m, decalque) {
  const c = CARENAGEM;
  const comp = c.z1 - c.z0;
  const altura = c.y1 - c.y0;
  const fundo = c.xDentro - c.xFora;
  l.adicionar(caixaChanfrada(0.035, altura, comp, 0.012), m.grafite, [0, -altura / 2, 0]);
  l.adicionar(caixaChanfrada(fundo, 0.035, comp, 0.012), m.grafite, [fundo / 2, -altura, 0]);
  l.adicionar(geometriaDecalque("perigo", 0.9), decalque, [-0.02, -altura / 2, 0], [0, -Math.PI / 2, 0]);
  // Faixas amarelas de borda.
  l.caixa(m.amarelo, -0.02, -0.04, 0, 0.01, 0.05, comp - 0.1);
  l.caixa(m.amarelo, -0.02, -altura + 0.04, 0, 0.01, 0.05, comp - 0.1);
}

/** Segmentos da escada no espaço do giro (escada ao longo de +Y, largura em X). */
function montarSegmentos(m) {
  const lotes = [];
  for (let k = 0; k < ESCADA.segmentos; k += 1) {
    const l = criarLote(`nave:escada${k}`);
    const recuo = k * 0.03;
    const s = segmentoEscada({ comprimento: ESCADA.comprimentoSegmento, largura: ESCADA.largura, degrau: ESCADA.degrau, recuo });
    for (const g of s.trilhos) l.adicionar(g, m.amarelo);
    for (const g of s.degraus) l.adicionar(g, m.metalEscuro);
    if (k === ESCADA.segmentos - 1) {
      const meia = ESCADA.largura / 2 - recuo;
      for (const lado of [1, -1]) l.caixa(m.borracha, meia * lado, ESCADA.comprimentoSegmento + 0.03, 0, 0.12, 0.06, 0.16);
    } else {
      // Guias no pé do segmento onde o próximo corre.
      for (const lado of [1, -1]) l.caixa(m.metalEscuro, (ESCADA.largura / 2 - recuo) * lado, ESCADA.comprimentoSegmento - 0.06, 0.04, 0.08, 0.1, 0.1);
    }
    lotes.push(l);
  }
  return lotes;
}

/** Quaternion de uma base ortonormal (colunas X, Y, Z). */
function quatBase(x, y, z) {
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}

/**
 * @returns {{
 *   grupo: THREE.Group,
 *   partes: { corpo: THREE.Group, capotaTraseira: THREE.Group, chamas: THREE.Mesh[], nacelas: THREE.Group[], escada: THREE.Group },
 *   colisores: typeof COLISORES,
 *   colisoresEscada: typeof COLISORES_ESCADA,
 *   pontos: typeof PONTOS,
 *   ancorasLuz: { posicao: THREE.Vector3, cor: THREE.Color, intensidade: number, alcance: number }[],
 *   atualizar: (dt: number, estado?: { motor?: number, abertura?: number, nacelas?: number[], tripe?: number, escada?: number }) => void,
 *   readonly escadaAberta: boolean,
 *   readonly tripe: number,
 *   liberar: () => void,
 * }}
 */
export function criarNaveEstelar() {
  const kit = criarMateriaisNave(PINTURA, { recortes: Object.values(CABINES), folga: FOLGA_RECORTE });
  const m = kit.materiais;
  const grupo = new THREE.Group();
  grupo.name = "nave-estelar";
  const corpo = new THREE.Group();
  corpo.name = "nave:corpo";
  corpo.position.y = ELEVACAO_POUSADA;
  grupo.add(corpo);
  const geometrias = [];

  /* ---------- casco estático ---------- */
  const casco = criarLote("nave:casco");
  const lCapota = criarLote("nave:capota");
  montarFuselagem(casco, m);
  montarCabines(casco, m, lCapota);
  const posPinhoes = montarLigacoes(casco, m);
  montarAsas(casco, m);
  montarDerivas(casco, m);
  montarLuzesNavegacao(casco, m);
  montarCarenagem(casco, m);
  for (const lado of [1, -1]) {
    casco.adicionar(geometriaDecalque("nome", 1.55), kit.decalque, [0.085 * lado, 4.42, -3.85], [0, (Math.PI / 2) * lado, 0]);
    casco.adicionar(geometriaDecalque("numero", 0.42), kit.decalque, [1.03 * lado, 2.95, 5.95], [0, (Math.PI / 2) * lado - 0.3 * lado, 0]);
  }
  geometrias.push(...casco.finalizar(corpo, { sombra: true }));

  const t = CABINES.tras;
  const capotaTraseira = new THREE.Group();
  capotaTraseira.name = "capota-traseira";
  capotaTraseira.position.set(0, t.y, t.z - t.comprimento);
  capotaTraseira.rotation.x = t.inclinacao;
  corpo.add(capotaTraseira);
  geometrias.push(...lCapota.finalizar(capotaTraseira, { sombra: true }));

  /* ---------- pinhões do giro ---------- */
  const pinhoes = posPinhoes.map(({ posicao, lado }) => {
    const l = criarLote(`nave:pinhao${lado}`);
    const { pinhao } = PILONO;
    l.adicionar(engrenagem({ raio: pinhao.raio, dentes: pinhao.dentes, largura: PILONO.coroa.largura + 0.02 }), m.cromo);
    l.cilindro(m.metalEscuro, -0.07 * lado, 0, 0, 0.04, 0.12, { eixo: "x", lados: 8 });
    const g = new THREE.Group();
    g.position.fromArray(posicao);
    corpo.add(g);
    geometrias.push(...l.finalizar(g, { sombra: false }));
    return g;
  });
  const razaoPinhao = PILONO.coroa.dentes / PILONO.pinhao.dentes;

  /* ---------- nacelas ---------- */
  const geoChama = criarGeometriaChama();
  const chamas = [];
  const turbinas = [];
  const nacelas = [1, -1].map((lado) => {
    const pivo = new THREE.Group();
    pivo.name = `nave:nacela${lado}`;
    pivo.position.set(PIVO_NACELA[0] * lado, PIVO_NACELA[1], PIVO_NACELA[2]);
    const contra = new THREE.Group();
    contra.position.set(-PIVO_NACELA[0] * lado, -PIVO_NACELA[1], -PIVO_NACELA[2]);
    pivo.add(contra);
    corpo.add(pivo);
    const l = criarLote(`nave:nacela${lado}`);
    const { turbina, posicaoTurbina } = montarNacela(l, m, kit.decalque, lado);
    geometrias.push(...l.finalizar(contra, { sombra: true }));
    const gTurbina = new THREE.Group();
    gTurbina.position.fromArray(posicaoTurbina);
    contra.add(gTurbina);
    geometrias.push(...turbina.finalizar(gTurbina, { sombra: true }));
    turbinas.push(gTurbina);
    for (const [mat, ordem, fator] of [[kit.chama, 2, 1], [kit.nucleoChama, 3, 0.55]]) {
      const chama = new THREE.Mesh(geoChama, mat);
      chama.position.set(NACELA.x * lado, NACELA.y, NACELA.z0 + 0.12);
      chama.rotation.x = Math.PI / 2;
      chama.renderOrder = ordem;
      chama.frustumCulled = false;
      chama.userData.fator = fator;
      contra.add(chama);
      chamas.push(chama);
    }
    return { pivo, lado, angulo: Math.PI / 2 };
  });

  /* ---------- tripés: InstancedMesh por material, 6 pernas ---------- */
  const perna = pernaTripe({ comprimento: TRIPE.comprimento, sapata: TRIPE.sapata });
  const juntar = (geos) => {
    const g = mergeGeometries(geos.map((x) => (x.index ? x : x.toNonIndexed())), false);
    for (const x of geos) x.dispose();
    geometrias.push(g);
    return g;
  };
  const cilindroUnitario = (raio, lados) => {
    const g = new THREE.CylinderGeometry(raio, raio, 1, lados);
    g.translate(0, 0.5, 0);
    geometrias.push(g);
    return g;
  };
  const nPernas = TRIPE.angulos.length * 2;
  const instancias = [
    new THREE.InstancedMesh(juntar(perna.estrutura), m.metalEscuro, nPernas),
    new THREE.InstancedMesh(juntar(perna.cromo), m.cromo, nPernas),
    new THREE.InstancedMesh(juntar(perna.sapata), m.borracha, nPernas),
    new THREE.InstancedMesh(cilindroUnitario(0.055, 10), m.metalEscuro, nPernas),
    new THREE.InstancedMesh(cilindroUnitario(0.03, 8), m.cromo, nPernas),
  ];
  const [instEstrutura, instCromo, instSapata, instCorpoAmortecedor, instHaste] = instancias;
  for (const im of instancias) {
    im.castShadow = true;
    im.receiveShadow = true;
    im.frustumCulled = false;
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    corpo.add(im);
  }
  /** Dados fixos de cada perna no espaço da nacela deitada (corpo). */
  const pernas = [];
  const Z = new THREE.Vector3(0, 0, 1);
  for (const nac of nacelas) {
    for (const [j, a] of TRIPE.angulos.entries()) {
      const radial = new THREE.Vector3(Math.sin(a), Math.cos(a), 0);
      const eixoNacela = new THREE.Vector3(NACELA.x * nac.lado, NACELA.y, 0);
      const pino = new THREE.Vector3().crossVectors(Z, radial);
      pernas.push({
        nac,
        ordem: j,
        radial,
        pino,
        articulacao: eixoNacela.clone().addScaledVector(radial, TRIPE.raio).setZ(NACELA.z0 + TRIPE.z),
        ancora: eixoNacela.clone().addScaledVector(radial, NACELA.raio * 0.98).setZ(NACELA.z0 + TRIPE.z + TRIPE.amortecedor.ancora),
        // Sapata assentada: face de apoio para a entrada (o chão com a nacela em pé).
        baseSapata: quatBase(pino, Z, new THREE.Vector3().crossVectors(pino, Z)),
      });
    }
  }

  const _dir = new THREE.Vector3();
  const _z = new THREE.Vector3();
  const _p = new THREE.Vector3();
  const _a = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const _qAberta = new THREE.Quaternion();
  const _qRel = new THREE.Quaternion();
  const _m = new THREE.Matrix4();
  const _mPivo = new THREE.Matrix4();
  const _mLocal = new THREE.Matrix4();
  const _um = new THREE.Vector3(1, 1, 1);
  const _esc = new THREE.Vector3();
  const _cima = new THREE.Vector3(0, 1, 0);
  const matrizesPivo = nacelas.map(() => new THREE.Matrix4());

  /** Direção da perna para o ângulo `beta` do eixo −Z (π recolhida, `abertura` aberta). */
  function direcaoPerna(pe, beta, alvo) {
    return alvo.set(0, 0, -Math.cos(beta)).addScaledVector(pe.radial, Math.sin(beta));
  }
  function quatPerna(pe, beta, alvo) {
    direcaoPerna(pe, beta, _dir);
    _z.crossVectors(pe.pino, _dir);
    return alvo.setFromRotationMatrix(_m.makeBasis(pe.pino, _dir, _z));
  }

  function posicionarPernas(cursoTripe) {
    for (const [i, nac] of nacelas.entries()) {
      const mp = matrizesPivo[i];
      mp.makeTranslation(nac.pivo.position.x, nac.pivo.position.y, nac.pivo.position.z);
      mp.multiply(_mPivo.makeRotationX(-nac.angulo));
      mp.multiply(_mPivo.makeTranslation(-nac.pivo.position.x, -nac.pivo.position.y, -nac.pivo.position.z));
    }
    const { abertura, comprimento, amortecedor, angulos } = TRIPE;
    for (const [k, pe] of pernas.entries()) {
      const mp = matrizesPivo[nacelas.indexOf(pe.nac)];
      const atraso = CONFIG.tripe.atraso * pe.ordem;
      const curso = suave((cursoTripe * (1 + CONFIG.tripe.atraso * (angulos.length - 1)) - atraso));
      const beta = Math.PI + (abertura - Math.PI) * curso;
      quatPerna(pe, beta, _q);
      _mLocal.compose(pe.articulacao, _q, _um);
      instEstrutura.setMatrixAt(k, _m.multiplyMatrices(mp, _mLocal));
      instCromo.setMatrixAt(k, _m);
      // Sapata: presa à perna, assentada no chão com a perna toda aberta.
      quatPerna(pe, abertura, _qAberta);
      _qRel.copy(_q).multiply(_qAberta.invert()).multiply(pe.baseSapata);
      direcaoPerna(pe, beta, _dir);
      _p.copy(pe.articulacao).addScaledVector(_dir, comprimento);
      _mLocal.compose(_p, _qRel, _um);
      instSapata.setMatrixAt(k, _m.multiplyMatrices(mp, _mLocal));
      // Amortecedor: corpo preso no casco, haste presa na perna; os dois esticam com a distância.
      _p.copy(pe.articulacao).addScaledVector(_dir, comprimento * amortecedor.fracao);
      _a.subVectors(_p, pe.ancora);
      const dist = Math.max(_a.length(), 1e-3);
      _q.setFromUnitVectors(_cima, _a.divideScalar(dist));
      _mLocal.compose(pe.ancora, _q, _esc.set(1, dist * 0.58, 1));
      instCorpoAmortecedor.setMatrixAt(k, _m.multiplyMatrices(mp, _mLocal));
      _mLocal.compose(_p.addScaledVector(_a, -dist * 0.5), _q, _esc.set(1, dist * 0.5, 1));
      instHaste.setMatrixAt(k, _m.multiplyMatrices(mp, _mLocal));
    }
    for (const im of instancias) im.instanceMatrix.needsUpdate = true;
  }

  /* ---------- escada ---------- */
  const escada = new THREE.Group();
  escada.name = "nave:escada";
  corpo.add(escada);
  const porta = new THREE.Group();
  porta.position.set(CARENAGEM.xFora, CARENAGEM.y1, (CARENAGEM.z0 + CARENAGEM.z1) / 2);
  escada.add(porta);
  const lPorta = criarLote("nave:porta-escada");
  montarPorta(lPorta, m, kit.decalque);
  geometrias.push(...lPorta.finalizar(porta, { sombra: true }));
  const giroEscada = new THREE.Group();
  giroEscada.position.fromArray(ESCADA.topo);
  escada.add(giroEscada);
  const dGuardada = new THREE.Vector3(...ESCADA.direcaoGuardada);
  const dAberta = new THREE.Vector3(...ESCADA.direcaoAberta);
  const larguraAberta = new THREE.Vector3(0, 0, 1);
  const qEscadaAberta = quatBase(larguraAberta, dAberta, new THREE.Vector3().crossVectors(larguraAberta, dAberta));
  // Recolhida: a mesma escada girada 90° de volta em torno de (guardada × aberta).
  const eixoGiroEscada = new THREE.Vector3().crossVectors(dGuardada, dAberta).normalize();
  const qEscadaGuardada = new THREE.Quaternion().setFromAxisAngle(eixoGiroEscada, -Math.PI / 2).multiply(qEscadaAberta);
  const segmentos = montarSegmentos(m).map((l, k) => {
    const g = new THREE.Group();
    // Os de baixo correm por fora (longe do casco com a escada guardada).
    g.position.z = -k * 0.075;
    giroEscada.add(g);
    geometrias.push(...l.finalizar(g, { sombra: true }));
    return g;
  });
  const passoEscada = (ESCADA.comprimento - ESCADA.comprimentoSegmento) / (ESCADA.segmentos - 1);

  function posicionarEscada(curso) {
    const e = CONFIG.escada;
    porta.rotation.z = -fase(curso, e.porta) * e.aberturaPorta;
    const giro = fase(curso, e.giro);
    giroEscada.quaternion.slerpQuaternions(qEscadaGuardada, qEscadaAberta, giro);
    const esticar = fase(curso, e.esticar);
    for (const [k, g] of segmentos.entries()) g.position.y = k * passoEscada * esticar;
    giroEscada.visible = curso > 0.001;
  }

  grupo.traverse((o) => {
    if (o.isMesh && o.material === m.casco) o.customDepthMaterial = kit.profundidadeCasco;
  });

  /* ---------- luzes ---------- */
  const ancorasLuz = [
    { posicao: new THREE.Vector3(), cor: new THREE.Color(0x4fb2ff), intensidade: 1.3, alcance: 7 },
    { posicao: new THREE.Vector3(0, 2.6 + ELEVACAO_POUSADA, 7.4), cor: new THREE.Color(0x5cc8ff), intensidade: 0.6, alcance: 4.5 },
  ];
  const intensidadesBase = ancorasLuz.map((a) => a.intensidade);
  /** Luz dos bocais: 1,4 m além do bocal, no meio das duas nacelas (segue o giro). */
  function posicionarLuzBocais() {
    const w = NACELA.z0 - PIVO_NACELA[2] - 1.4;
    let y = 0;
    let z = 0;
    for (const nac of nacelas) {
      y += w * Math.sin(nac.angulo);
      z += w * Math.cos(nac.angulo);
    }
    ancorasLuz[0].posicao.set(0, PIVO_NACELA[1] + y / nacelas.length + ELEVACAO_POUSADA, PIVO_NACELA[2] + z / nacelas.length);
  }

  let tempo = 0;
  let abertura = 0;
  let cursoTripe = 1;
  let cursoEscada = 0;
  let motorVisivel = CONFIG.motorOcioso;
  /** Último estado aplicado às pernas (só recalcula as matrizes quando muda). */
  const aplicado = { tripe: -1, a0: NaN, a1: NaN };
  posicionarEscada(0);

  /**
   * @param {number} dt
   * @param {{ motor?: number, abertura?: number, nacelas?: number[], tripe?: number, escada?: number }} [estado]
   *   motor 0..1 (ocioso se omitido) · abertura 0..1 da capota traseira · nacelas: ângulos (rad,
   *   0 deitada com o bocal para trás, π/2 em pé com o bocal para baixo; +X e −X) · tripe 0..1
   *   (recolhido/aberto) · escada 0..1 (guardada/no chão). Tripé e escada andam no próprio ritmo.
   */
  function atualizar(dt, estado = {}) {
    tempo += dt;
    const motor = Math.max(CONFIG.motorOcioso, estado.motor ?? CONFIG.motorOcioso);
    motorVisivel += (motor - motorVisivel) * (1 - Math.exp(-6 * dt));
    abertura += ((estado.abertura ?? 1) - abertura) * (1 - Math.exp(-CONFIG.capota.taxa * dt));
    const alvoTripe = estado.tripe ?? 1;
    cursoTripe += Math.sign(alvoTripe - cursoTripe) * Math.min(Math.abs(alvoTripe - cursoTripe), dt / CONFIG.tripe.duracao);
    const alvoEscada = estado.escada ?? 0;
    const passo = Math.min(Math.abs(alvoEscada - cursoEscada), dt / CONFIG.escada.duracao);
    if (passo > 0) {
      cursoEscada += Math.sign(alvoEscada - cursoEscada) * passo;
      posicionarEscada(cursoEscada);
    }

    capotaTraseira.rotation.x = t.inclinacao - abertura * CONFIG.capota.aberta;
    const angulos = estado.nacelas;
    for (const [i, nac] of nacelas.entries()) {
      nac.angulo = angulos?.[i] ?? Math.PI / 2;
      nac.pivo.rotation.x = -nac.angulo;
      pinhoes[i].rotation.x = nac.angulo * razaoPinhao;
    }
    if (aplicado.tripe !== cursoTripe || aplicado.a0 !== nacelas[0].angulo || aplicado.a1 !== nacelas[1].angulo) {
      posicionarPernas(cursoTripe);
      aplicado.tripe = cursoTripe;
      aplicado.a0 = nacelas[0].angulo;
      aplicado.a1 = nacelas[1].angulo;
    }
    posicionarLuzBocais();

    const giro = (CONFIG.turbina.minima + (CONFIG.turbina.maxima - CONFIG.turbina.minima) * motorVisivel) * dt;
    for (const tb of turbinas) tb.rotation.z += giro;

    const { raio, comprimento: [c0, c1], tremulacao } = CONFIG.chama;
    const tremido = 1 + (Math.random() - 0.5) * 2 * tremulacao;
    const comprimento = (c0 + (c1 - c0) * motorVisivel * motorVisivel) * tremido;
    const r = raio * (0.8 + 0.2 * motorVisivel);
    for (const ch of chamas) {
      const f = ch.userData.fator;
      ch.scale.set(r * f, comprimento * (0.6 + 0.4 * f), r * f);
    }

    const faseEstrobo = tempo % CONFIG.estrobo.ciclo;
    const piscar = CONFIG.estrobo.instantes.some((c) => faseEstrobo >= c && faseEstrobo < c + CONFIG.estrobo.duracao) ? 1 : 0.04;
    kit.atualizar(dt, { motor: motorVisivel, piscar });
    ancorasLuz[0].intensidade = intensidadesBase[0] * (0.5 + motorVisivel * 1.6) * (0.92 + Math.random() * 0.08);
    ancorasLuz[1].intensidade = intensidadesBase[1] * (0.7 + motorVisivel * 0.6);
  }
  atualizar(0, {});

  return {
    grupo,
    partes: { corpo, capotaTraseira, chamas, nacelas: nacelas.map((n) => n.pivo), escada },
    colisores: COLISORES,
    colisoresEscada: COLISORES_ESCADA,
    pontos: PONTOS,
    ancorasLuz,
    atualizar,
    /** Escada toda esticada no chão (os colisores dela podem ligar). */
    get escadaAberta() {
      return cursoEscada >= 1;
    },
    /** Escada toda guardada e porta fechada. */
    get escadaGuardada() {
      return cursoEscada <= 0;
    },
    /** Curso atual do tripé (0 recolhido, 1 aberto). */
    get tripe() {
      return cursoTripe;
    },
    liberar() {
      grupo.removeFromParent();
      for (const g of geometrias) g.dispose();
      for (const im of instancias) im.dispose();
      geoChama.dispose();
      kit.liberar();
    },
  };
}
