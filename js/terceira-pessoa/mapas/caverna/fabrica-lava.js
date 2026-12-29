import * as THREE from "three";
import { tubulacao } from "../fabrica/kit-modular.js";
import { caixaDoApoio } from "./blockout-caverna.js";
import { APOIOS, CASCATAS, ESCOTILHA, LIGACOES, PLATAFORMAS, SALAS } from "./layout-caverna.js";

/**
 * Câmaras de lava como fábrica dentro da montanha: forro de chapa ondulada igual ao do hangar,
 * nervuras, canos finos e grossos, e bocas de cano vazando. A lava do chão sai desses vazamentos.
 * A faixa alta da parede e o miolo da montanha continuam de rocha, por cima do forro.
 */

/** Altura livre de rocha no alto da parede (m), onde a montanha ainda aparece. */
export const FAIXA_ROCHA = 2.4;

/**
 * A chapa do hangar é escura e metálica: na sala de lava, sem o céu do hangar, o chão e a parede
 * somem. Estas cópias clareiam o albedo, baixam o metal e devolvem um pouco do calor da lava.
 */
function materialDaFabrica(base, cor, metalness, roughness, emissive, emissiveIntensity) {
  const mat = base.clone();
  mat.color.set(cor);
  mat.metalness = metalness;
  mat.roughness = roughness;
  mat.emissive.set(emissive);
  mat.emissiveIntensity = emissiveIntensity;
  return mat;
}

function criarMateriaisFabricaLava(m) {
  return {
    parede: materialDaFabrica(m.paredeMetal, 0xd0d6dc, 0.18, 0.58, 0x7a4224, 0.55),
    nervura: materialDaFabrica(m.grafite, 0x5c6570, 0.38, 0.48, 0x3a2014, 0.16),
    teto: materialDaFabrica(m.teto, 0x6d7680, 0.26, 0.58, 0x3a2418, 0.14),
    piso: materialDaFabrica(m.aco, 0x8b939c, 0.32, 0.5, 0x4a2816, 0.2),
    cano: materialDaFabrica(m.aco, 0x6e7680, 0.45, 0.4, 0x2a1810, 0.08),
  };
}

/** Topo mais alto em que se pisa na sala, para cano e boca não atravessarem passarela. */
export function maiorTopoDaSala(sala) {
  let topo = sala.lava;
  for (const apoio of APOIOS) {
    if (apoio.sala === sala.id) topo = Math.max(topo, apoio.topo);
  }
  for (const plataforma of PLATAFORMAS) {
    if (plataforma.sala !== sala.id) continue;
    if (plataforma.topo !== undefined) topo = Math.max(topo, plataforma.topo);
    if (plataforma.de) topo = Math.max(topo, plataforma.de[1], plataforma.ate[1]);
  }
  return topo;
}

/** Boca do cano que vaza, acima da lava, das passarelas e abaixo da faixa de rocha. */
export function alturaBocaVazamento(sala) {
  const tetoUtil = sala.teto - FAIXA_ROCHA - 0.35;
  const altura = sala.lava + Math.max(4.2, (sala.teto - sala.lava) * 0.38);
  return Math.min(tetoUtil, Math.max(altura, maiorTopoDaSala(sala) + 1.35));
}

export function raioDoTronco(sala) {
  return Math.min(1.35, Math.max(0.72, (sala.teto - sala.lava) * 0.045));
}

/** Topo do colar da escotilha, acima do piso da ligação. */
const TOPO_COLAR = ESCOTILHA.altura + 0.5;
/** Folga entre o cano e o colar, para a porta abrir sem o tubo na frente. */
const FOLGA_CANO_PORTA = 0.25;

function paredeDaLigacao(sala, lig) {
  if (lig.eixo === "z") return lig.plano === sala.z[0] ? "n" : "s";
  return lig.plano === sala.x[0] ? "o" : "l";
}

/** Paredes em que um cano corre na altura do tronco: a do tronco e a de cada vazamento. */
function paredesComCanoAlto(sala) {
  const aoLongoX = sala.x[1] - sala.x[0] >= sala.z[1] - sala.z[0];
  const paredes = new Set([paredeDoTronco(sala, aoLongoX)]);
  for (const c of CASCATAS) if (c.sala === sala.id) paredes.add(c.parede);
  return paredes;
}

/**
 * Tronco logo acima da boca, ainda abaixo da faixa de rocha e livre das passarelas.
 * Se a parede tem escotilha, o cano médio sobe para passar por cima do colar.
 */
export function alturaTronco(sala) {
  const raio = raioDoTronco(sala);
  const raioMedio = Math.max(0.22, raio * 0.38);
  const tetoUtil = sala.teto - FAIXA_ROCHA - raio - 0.25;
  const boca = alturaBocaVazamento(sala);
  let y = Math.max(boca + raio + 0.85, maiorTopoDaSala(sala) + raio + 0.7);
  const aoLongoX = sala.x[1] - sala.x[0] >= sala.z[1] - sala.z[0];
  const tronco = paredeDoTronco(sala, aoLongoX);
  const paredes = paredesComCanoAlto(sala);
  for (const lig of LIGACOES) {
    if (lig.a !== sala.id && lig.b !== sala.id) continue;
    const parede = paredeDaLigacao(sala, lig);
    if (!paredes.has(parede)) continue;
    const livre = lig.piso + TOPO_COLAR + FOLGA_CANO_PORTA;
    // Na parede do tronco o cano médio fica abaixo do grosso; no ramal vale o próprio tronco.
    y = Math.max(y, parede === tronco ? livre + raio + 0.42 + raioMedio : livre + raio);
  }
  return Math.min(tetoUtil, y);
}

function salasDeLava() {
  return SALAS.filter((s) => s.lava !== undefined);
}

/** Vãos de escotilha nesta parede, para o forro e os canos não taparem a passagem. */
function vaosDaParede(sala, eixo, plano) {
  return LIGACOES.filter((l) => (l.a === sala.id || l.b === sala.id) && l.eixo === eixo && l.plano === plano).map((l) => ({
    u0: (l.faixa[0] + l.faixa[1]) / 2 - ESCOTILHA.largura / 2 - 0.35,
    u1: (l.faixa[0] + l.faixa[1]) / 2 + ESCOTILHA.largura / 2 + 0.35,
    v0: l.piso - 0.1,
    v1: l.piso + ESCOTILHA.altura + 0.25,
  }));
}

/**
 * Trechos da nervura da junta que ficam fora dos vãos.
 * A junta é só uma linha em `u`: o meio da parede alta cai fora da porta e deixava a barra atravessar a entrada.
 */
export function trechosDaNervura(vaos, u, v0, v1) {
  let cortes = [[v0, v1]];
  for (const f of vaos) {
    if (u <= f.u0 || u >= f.u1) continue;
    const proximos = [];
    for (const [a, b] of cortes) {
      if (f.v1 <= a || f.v0 >= b) {
        proximos.push([a, b]);
        continue;
      }
      if (f.v0 > a) proximos.push([a, f.v0]);
      if (f.v1 < b) proximos.push([f.v1, b]);
    }
    cortes = proximos;
  }
  return cortes.filter(([a, b]) => b - a >= 0.15);
}

/**
 * Painéis na face interna da parede, do piso até a faixa de rocha, furados nas escotilhas.
 * A caixa de colisão continua por fora; o painel só veste o lado de dentro.
 */
function forrarParede(sala, lote, m, eixo, plano, fora, u0, u1) {
  const vaos = vaosDaParede(sala, eixo, plano);
  const v0 = sala.piso;
  const v1 = sala.teto - FAIXA_ROCHA;
  const passo = 2.4;
  const dentro = plano - fora * 0.08;
  for (let u = u0; u < u1 - 0.05; u += passo) {
    const ua = u;
    const ub = Math.min(u1, u + passo);
    const meioU = (ua + ub) / 2;
    const largura = ub - ua;
    // Parte de baixo e parte de cima, se o vão da escotilha corta o painel.
    const cortes = [[v0, v1]];
    for (const f of vaos) {
      if (ub <= f.u0 || ua >= f.u1) continue;
      const proximos = [];
      for (const [a, b] of cortes) {
        if (f.v1 <= a || f.v0 >= b) {
          proximos.push([a, b]);
          continue;
        }
        if (f.v0 > a) proximos.push([a, f.v0]);
        if (f.v1 < b) proximos.push([f.v1, b]);
      }
      cortes.length = 0;
      cortes.push(...proximos);
    }
    for (const [a, b] of cortes) {
      if (b - a < 0.15) continue;
      const meioV = (a + b) / 2;
      if (eixo === "x") lote.caixa(m.parede, dentro, meioV, meioU, 0.12, b - a, largura - 0.04);
      else lote.caixa(m.parede, meioU, meioV, dentro, largura - 0.04, b - a, 0.12);
    }
    // Nervura na junta, cortada onde a escotilha atravessa a parede.
    for (const [a, b] of trechosDaNervura(vaos, ua, v0, v1)) {
      const meioV = (a + b) / 2;
      if (eixo === "x") lote.caixa(m.nervura, dentro - fora * 0.05, meioV, ua, 0.16, b - a, 0.18);
      else lote.caixa(m.nervura, ua, meioV, dentro - fora * 0.05, 0.18, b - a, 0.16);
    }
  }
}

function forrarSala(sala, lote, m) {
  forrarParede(sala, lote, m, "x", sala.x[0], -1, sala.z[0], sala.z[1]);
  forrarParede(sala, lote, m, "x", sala.x[1], 1, sala.z[0], sala.z[1]);
  forrarParede(sala, lote, m, "z", sala.z[0], -1, sala.x[0], sala.x[1]);
  forrarParede(sala, lote, m, "z", sala.z[1], 1, sala.x[0], sala.x[1]);
  const cx = (sala.x[0] + sala.x[1]) / 2;
  const cz = (sala.z[0] + sala.z[1]) / 2;
  lote.caixa(m.teto, cx, sala.teto - 0.08, cz, sala.x[1] - sala.x[0] - 0.3, 0.14, sala.z[1] - sala.z[0] - 0.3);
  // Vigas do teto.
  const aoLongoX = sala.x[1] - sala.x[0] >= sala.z[1] - sala.z[0];
  const a0 = aoLongoX ? sala.x[0] : sala.z[0];
  const a1 = aoLongoX ? sala.x[1] : sala.z[1];
  for (let a = a0 + 3; a < a1 - 2; a += 4.5) {
    if (aoLongoX) lote.caixa(m.nervura, a, sala.teto - 0.28, cz, 0.28, 0.32, sala.z[1] - sala.z[0] - 0.6);
    else lote.caixa(m.nervura, cx, sala.teto - 0.28, a, sala.x[1] - sala.x[0] - 0.6, 0.32, 0.28);
  }
}

/** Passarela e coluna de aço no lugar da rocha, com a mesma caixa de colisão. */
function montarApoioMetal(apoio, sala, lote, m) {
  if (apoio.forma === "hex") {
    const altura = apoio.topo - sala.piso;
    lote.cilindro(m.piso, apoio.x, sala.piso + altura / 2, apoio.z, apoio.raio * 0.86, altura, { lados: 6 });
    // O anel fica abaixo do topo: no mesmo plano, as duas faces brigam e o piso pisca.
    lote.cilindro(m.nervura, apoio.x, apoio.topo - 0.09, apoio.z, apoio.raio * 1.02, 0.08, { lados: 6 });
    lote.cilindro(m.nervura, apoio.x, sala.piso + 0.08, apoio.z, apoio.raio * 1.05, 0.16, { lados: 6 });
    return;
  }
  const c = caixaDoApoio(apoio);
  const cx = (c.x[0] + c.x[1]) / 2;
  const cz = (c.z[0] + c.z[1]) / 2;
  const sx = c.x[1] - c.x[0];
  const sz = c.z[1] - c.z[0];
  const sy = c.topo - c.base;
  // Uma caixa só, com o topo no piso de colisão. A tampa extra ficava quase no mesmo plano e piscava.
  lote.caixa(m.piso, cx, c.base + sy / 2, cz, sx - 0.04, sy, sz - 0.04);
}

function pontoParede(sala, parede, centro, recuo) {
  if (parede === "n") return { x: centro, z: sala.z[0] + recuo, nx: 0, nz: 1 };
  if (parede === "s") return { x: centro, z: sala.z[1] - recuo, nx: 0, nz: -1 };
  if (parede === "o") return { x: sala.x[0] + recuo, z: centro, nx: 1, nz: 0 };
  return { x: sala.x[1] - recuo, z: centro, nx: -1, nz: 0 };
}

function paredeDoTronco(sala, aoLongoX) {
  return aoLongoX ? "n" : "o";
}

function paredeOposta(parede) {
  if (parede === "n") return "s";
  if (parede === "s") return "n";
  if (parede === "o") return "l";
  return "o";
}

/** Ponto no eixo do tronco, na coordenada `aoLongo` da sala. */
function pontoTronco(sala, aoLongoX, aoLongo, y, paredeCoord) {
  return aoLongoX ? [aoLongo, y, paredeCoord] : [paredeCoord, y, aoLongo];
}

function limitarAoLongo(sala, aoLongoX, valor) {
  const a0 = (aoLongoX ? sala.x[0] : sala.z[0]) + 2.2;
  const a1 = (aoLongoX ? sala.x[1] : sala.z[1]) - 2.2;
  return Math.min(a1, Math.max(a0, valor));
}

/**
 * Canos da sala: tronco grosso na altura de jogo, cano médio e finos, e um ramal até cada boca.
 * A lava do chão sai dessas bocas.
 */
function montarCanos(sala, lote, ls, m, matLava) {
  const cx = (sala.x[0] + sala.x[1]) / 2;
  const cz = (sala.z[0] + sala.z[1]) / 2;
  const aoLongoX = sala.x[1] - sala.x[0] >= sala.z[1] - sala.z[0];
  const raioGrosso = raioDoTronco(sala);
  const yGrosso = alturaTronco(sala);
  const yMedio = yGrosso - raioGrosso - 0.42;
  const yFino = Math.min(sala.teto - FAIXA_ROCHA - 0.28, yGrosso + raioGrosso + 0.28);
  const a0 = (aoLongoX ? sala.x[0] : sala.z[0]) + 2.2;
  const a1 = (aoLongoX ? sala.x[1] : sala.z[1]) - 2.2;
  const parede = aoLongoX ? sala.z[0] + raioGrosso + 0.35 : sala.x[0] + raioGrosso + 0.35;
  const aoLongo = (a, y, b) => (aoLongoX ? [a, y, b] : [b, y, a]);

  tubulacao(lote, m, [aoLongo(a0, yGrosso, parede), aoLongo(a1, yGrosso, parede)], raioGrosso, m.cano);
  tubulacao(lote, m, [aoLongo(a0, yMedio, parede + 0.15), aoLongo(a1, yMedio, parede + 0.15)], Math.max(0.22, raioGrosso * 0.38), m.nervura);
  tubulacao(lote, m, [aoLongo(a0, yFino, parede - 0.18), aoLongo(a1, yFino, parede - 0.18)], 0.07, m.laranja);
  tubulacao(lote, m, [aoLongo(a0, yFino + 0.16, parede - 0.18), aoLongo(a1, yFino + 0.16, parede - 0.18)], 0.045, m.acoClaro);

  // Canos finos na parede oposta, logo abaixo da faixa de rocha, acima de qualquer passarela.
  const yAlto = sala.teto - FAIXA_ROCHA - 0.42;
  const paredeOpostaCoord = aoLongoX ? sala.z[1] - 0.38 : sala.x[1] - 0.38;
  tubulacao(lote, m, [aoLongo(a0, yAlto, paredeOpostaCoord), aoLongo(a1, yAlto, paredeOpostaCoord)], 0.08, m.laranja);
  tubulacao(lote, m, [aoLongo(a0, yAlto - 0.2, paredeOpostaCoord), aoLongo(a1, yAlto - 0.2, paredeOpostaCoord)], 0.05, m.acoClaro);

  const miolo = raioGrosso * 0.62;
  if (aoLongoX) ls.cilindro(matLava, cx, yGrosso, parede, miolo, a1 - a0 - 0.4, { eixo: "x", lados: 12, abertoNasPontas: true });
  else ls.cilindro(matLava, parede, yGrosso, cz, miolo, a1 - a0 - 0.4, { eixo: "z", lados: 12, abertoNasPontas: true });

  const boca = alturaBocaVazamento(sala);
  const tronco = paredeDoTronco(sala, aoLongoX);
  for (const c of CASCATAS) {
    if (c.sala !== sala.id) continue;
    const raioRamo = Math.max(0.28, c.largura * 0.16);
    const saida = pontoParede(sala, c.parede, c.centro, 1.05);
    const pontos = [];
    if (c.parede === tronco) {
      const ao = limitarAoLongo(sala, aoLongoX, c.centro);
      pontos.push(pontoTronco(sala, aoLongoX, ao, yGrosso, parede));
    } else if (c.parede === paredeOposta(tronco)) {
      const ao = limitarAoLongo(sala, aoLongoX, c.centro);
      const fundo = aoLongoX ? sala.z[1] - raioRamo - 0.4 : sala.x[1] - raioRamo - 0.4;
      pontos.push(pontoTronco(sala, aoLongoX, ao, yGrosso, parede));
      pontos.push(pontoTronco(sala, aoLongoX, ao, yGrosso, fundo));
    } else {
      // Parede lateral: segue o tronco até o canto e corre pela lateral até o vazamento.
      const noInicio = aoLongoX ? c.parede === "o" : c.parede === "n";
      const canto = noInicio ? a0 : a1;
      const recuoLateral = raioRamo + 0.4;
      pontos.push(pontoTronco(sala, aoLongoX, canto, yGrosso, parede));
      if (aoLongoX) {
        const lateralX = c.parede === "o" ? sala.x[0] + recuoLateral : sala.x[1] - recuoLateral;
        pontos.push([lateralX, yGrosso, c.centro]);
      } else {
        const lateralZ = c.parede === "n" ? sala.z[0] + recuoLateral : sala.z[1] - recuoLateral;
        pontos.push([c.centro, yGrosso, lateralZ]);
      }
    }
    pontos.push([saida.x, yGrosso, saida.z]);
    pontos.push([saida.x, boca + 0.35, saida.z]);
    pontos.push([saida.x + saida.nx * 0.15, boca, saida.z + saida.nz * 0.15]);
    tubulacao(lote, m, pontos, raioRamo, m.cano);

    const giroY = saida.nz < 0 ? Math.PI : saida.nx > 0 ? Math.PI / 2 : saida.nx < 0 ? -Math.PI / 2 : 0;
    ls.adicionar(new THREE.CircleGeometry(Math.max(0.22, c.largura * 0.14), 14), matLava, [saida.x + saida.nx * 0.2, boca, saida.z + saida.nz * 0.2], [0, giroY, 0]);

    const bomba = pontoParede(sala, c.parede, c.centro, 0.55);
    const base = Math.max(sala.lava + 0.55, Math.min(boca - 2.2, maiorTopoDaSala(sala) + 0.9));
    lote.caixa(m.nervura, bomba.x, base, bomba.z, bomba.nx !== 0 ? 0.7 : 1.3, 1.1, bomba.nz !== 0 ? 0.7 : 1.3);
    lote.caixa(m.amarelo, bomba.x, base + 0.62, bomba.z, bomba.nx !== 0 ? 0.74 : 1.34, 0.08, bomba.nz !== 0 ? 0.74 : 1.34);
  }
}

/** Luminárias frias na chapa, para o metal do hangar aparecer mesmo com a lava embaixo. */
function montarLuminarias(sala, lote, m, ancoras) {
  const aoLongoX = sala.x[1] - sala.x[0] >= sala.z[1] - sala.z[0];
  const y = Math.min(sala.teto - FAIXA_ROCHA - 0.7, alturaTronco(sala) + raioDoTronco(sala) + 1.1);
  const a0 = aoLongoX ? sala.x[0] : sala.z[0];
  const a1 = aoLongoX ? sala.x[1] : sala.z[1];
  const passos = Math.max(2, Math.round((a1 - a0) / 14));
  for (let i = 0; i < passos; i += 1) {
    const t = (i + 0.5) / passos;
    const ao = a0 + (a1 - a0) * t;
    const faces = aoLongoX
      ? [
          { x: ao, z: sala.z[0] + 0.22, nx: 0, nz: 1 },
          { x: ao, z: sala.z[1] - 0.22, nx: 0, nz: -1 },
        ]
      : [
          { x: sala.x[0] + 0.22, z: ao, nx: 1, nz: 0 },
          { x: sala.x[1] - 0.22, z: ao, nx: -1, nz: 0 },
        ];
    for (const face of faces) {
      lote.caixa(m.nervura, face.x, y, face.z, face.nx !== 0 ? 0.18 : 0.7, 0.22, face.nz !== 0 ? 0.18 : 0.7);
      lote.caixa(m.acoClaro, face.x + face.nx * 0.08, y - 0.02, face.z + face.nz * 0.08, face.nx !== 0 ? 0.08 : 0.52, 0.1, face.nz !== 0 ? 0.08 : 0.52);
      ancoras.push({
        sala: sala.id,
        posicao: new THREE.Vector3(face.x + face.nx * 0.7, y - 0.15, face.z + face.nz * 0.7),
        cor: new THREE.Color(0xcfe0ff),
        intensidade: 4.2,
        alcance: 16,
      });
      ancoras.push({
        sala: sala.id,
        posicao: new THREE.Vector3(face.x + face.nx * 1.4, Math.max(sala.lava + 3.2, sala.piso + 4.5), face.z + face.nz * 1.4),
        cor: new THREE.Color(0xffb078),
        intensidade: 7.5,
        alcance: 13,
        preenchimento: true,
      });
    }
  }
}

/**
 * @param {{
 *   m: Record<string, THREE.Material>,
 *   loteDe: (sala: string) => { estrutura: { caixa: Function, cilindro: Function, adicionar: Function }, semSombra: { cilindro: Function, adicionar: Function } },
 * }} p
 */
export function montarFabricaLava({ m, loteDe }) {
  const matLava = new THREE.MeshStandardMaterial({
    color: 0x2a0804,
    emissive: 0xff5a14,
    emissiveIntensity: 3.4,
    roughness: 0.4,
    side: THREE.DoubleSide,
  });
  const materiais = criarMateriaisFabricaLava(m);
  const ancoras = [];
  for (const sala of salasDeLava()) {
    const { estrutura, semSombra } = loteDe(sala.id);
    forrarSala(sala, estrutura, materiais);
    for (const apoio of APOIOS) {
      if (apoio.sala !== sala.id || apoio.forma === "metal") continue;
      montarApoioMetal(apoio, sala, estrutura, materiais);
    }
    montarCanos(sala, estrutura, semSombra, { ...m, ...materiais }, matLava);
    montarLuminarias(sala, estrutura, { ...m, ...materiais }, ancoras);
  }
  return {
    ancoras,
    materiais,
    liberar() {
      matLava.dispose();
      for (const mat of Object.values(materiais)) mat.dispose();
    },
  };
}
