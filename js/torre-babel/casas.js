import * as THREE from "three";
import { ALTURA_NIVEL, casasDoNivel, hash } from "./geometria-babel.js";
import {
  plantaCasa,
  localParaMundoCasa,
  MOVEL,
  PORTA_CASA,
  JANELA_CASA,
  ESPESSURA_TELHADO_CASA,
  ALTURA_MURETA_CASA,
  BEIRAL_CASA,
} from "./planta-casa.js";
import { criarMaterialCasa, criarMaterialPorta } from "./materiais-babel.js";

/** Classes de superfície lidas pelo shader das casas. */
export const PARTE_CASA = {
  EXTERNA: 0,
  INTERNA: 1,
  TELHADO: 2,
  PISO: 3,
  MADEIRA: 4,
  PANO: 5,
  PEDRA: 6,
  CERAMICA: 7,
  FOGO: 8,
  FORRO: 9,
};
const AUTO = -1;

/** Terraços que recebem casas (os de cima ficam vazios). */
export const NIVEIS_COM_CASAS = 40;
const NIVEIS_PROCURADOS = NIVEIS_COM_CASAS;
const CORES_CASA = [0xe2cfae, 0xd4b48a, 0xeadcc2, 0xc89a6a, 0xd9bf98, 0xb98a62].map((c) => new THREE.Color(c));
const ABERTURA_MAX = 1.75;
const RAIO_ABRIR_PORTA = 3.4;

const FACES = [
  { n: [1, 0, 0], c: (b) => [[b[1], b[2], b[5]], [b[1], b[2], b[4]], [b[1], b[3], b[4]], [b[1], b[3], b[5]]] },
  { n: [-1, 0, 0], c: (b) => [[b[0], b[2], b[4]], [b[0], b[2], b[5]], [b[0], b[3], b[5]], [b[0], b[3], b[4]]] },
  { n: [0, 1, 0], c: (b) => [[b[0], b[3], b[4]], [b[0], b[3], b[5]], [b[1], b[3], b[5]], [b[1], b[3], b[4]]] },
  { n: [0, -1, 0], c: (b) => [[b[0], b[2], b[5]], [b[0], b[2], b[4]], [b[1], b[2], b[4]], [b[1], b[2], b[5]]] },
  { n: [0, 0, 1], c: (b) => [[b[0], b[2], b[5]], [b[1], b[2], b[5]], [b[1], b[3], b[5]], [b[0], b[3], b[5]]] },
  { n: [0, 0, -1], c: (b) => [[b[1], b[2], b[4]], [b[0], b[2], b[4]], [b[0], b[3], b[4]], [b[1], b[3], b[4]]] },
];

/**
 * Acumula triângulos de todas as casas num único buffer estático, já no
 * espaço do mundo, guardando também a posição e a normal locais da casa
 * para o shader (reboco, adobe, interior iluminado pela lareira).
 */
function criarAcumulador() {
  const pos = [];
  const nor = [];
  const loc = [];
  const norLoc = [];
  const parte = [];
  const cor = [];
  const casaAtr = [];
  const luz = [];
  let atual = null;

  function vertice(x, y, z, nx, ny, nz, p) {
    const { c, s, cx, cz, y0, planta, corCasa } = atual;
    pos.push(cx + x * c + z * s, y0 + y, cz - x * s + z * c);
    nor.push(nx * c + nz * s, ny, -nx * s + nz * c);
    loc.push(x, y, z);
    norLoc.push(nx, ny, nz);
    parte.push(p);
    cor.push(corCasa.r, corCasa.g, corCasa.b);
    casaAtr.push(planta.W, planta.D, planta.H, planta.semente);
    luz.push(planta.lampada.x, planta.lampada.y, planta.lampada.z);
  }

  function classificar(cx, cy, cz, n) {
    const { xi, zi, H } = atual.planta;
    if (cy > H + 0.01) return n[1] > 0.5 ? PARTE_CASA.TELHADO : PARTE_CASA.EXTERNA;
    const dentro = Math.abs(cx) <= xi + 0.01 && Math.abs(cz) <= zi + 0.01;
    return dentro ? PARTE_CASA.INTERNA : PARTE_CASA.EXTERNA;
  }

  /** Caixa alinhada aos eixos locais; com AUTO a classe sai da posição de cada face. */
  function caixa(x0, x1, y0, y1, z0, z1, p, porFace = null) {
    const b = [x0, x1, y0, y1, z0, z1];
    for (const face of FACES) {
      const q = face.c(b);
      const n = face.n;
      let classe = p;
      if (porFace) classe = porFace(n);
      if (classe === AUTO) {
        classe = classificar((q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2, (q[0][2] + q[2][2]) / 2, n);
      }
      for (const i of [0, 1, 2, 0, 2, 3]) vertice(q[i][0], q[i][1], q[i][2], n[0], n[1], n[2], classe);
    }
  }

  /** Geometria qualquer (local da casa) já posicionada; vira não indexada. */
  function geometria(geo, x, y, z, p, escala = 1) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const ps = g.attributes.position;
    const ns = g.attributes.normal;
    for (let i = 0; i < ps.count; i++) {
      vertice(ps.getX(i) * escala + x, ps.getY(i) * escala + y, ps.getZ(i) * escala + z, ns.getX(i), ns.getY(i), ns.getZ(i), p);
    }
    if (g !== geo) g.dispose();
  }

  return {
    comecar(casa, planta, y0) {
      atual = {
        c: Math.cos(casa.angulo),
        s: Math.sin(casa.angulo),
        cx: casa.raio * Math.sin(casa.angulo),
        cz: casa.raio * Math.cos(casa.angulo),
        y0,
        planta,
        corCasa: CORES_CASA[Math.floor(planta.semente * CORES_CASA.length) % CORES_CASA.length],
      };
    },
    caixa,
    geometria,
    criar() {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
      geo.setAttribute("color", new THREE.Float32BufferAttribute(cor, 3));
      geo.setAttribute("aLocal", new THREE.Float32BufferAttribute(loc, 3));
      geo.setAttribute("aNormalLocal", new THREE.Float32BufferAttribute(norLoc, 3));
      geo.setAttribute("aParte", new THREE.Float32BufferAttribute(parte, 1));
      geo.setAttribute("aCasa", new THREE.Float32BufferAttribute(casaAtr, 4));
      geo.setAttribute("aLuz", new THREE.Float32BufferAttribute(luz, 3));
      geo.computeBoundingSphere();
      return geo;
    },
  };
}

/** Parede reta com aberturas retangulares: emite as caixas que sobram em volta de cada vão. */
function paredeComAberturas(u0, u1, altura, aberturas, emitir) {
  const ordenadas = [...aberturas].sort((a, b) => a.u0 - b.u0);
  let cursor = u0;
  for (const a of ordenadas) {
    if (a.u0 > cursor) emitir(cursor, a.u0, 0, altura);
    if (a.y0 > 0) emitir(a.u0, a.u1, 0, a.y0);
    emitir(a.u0, a.u1, a.y1, altura);
    cursor = a.u1;
  }
  if (cursor < u1) emitir(cursor, u1, 0, altura);
}

const geoJarro = new THREE.LatheGeometry(
  [[0.001, 0], [0.16, 0.02], [0.24, 0.18], [0.25, 0.38], [0.18, 0.62], [0.1, 0.74], [0.12, 0.82], [0.001, 0.82]].map(
    ([x, y]) => new THREE.Vector2(x, y),
  ),
  10,
);
const geoCesto = new THREE.CylinderGeometry(0.26, 0.2, 0.42, 10, 1, false);
geoCesto.translate(0, 0.21, 0);
const geoCaldeirao = new THREE.LatheGeometry(
  [[0.001, 0], [0.14, 0.01], [0.24, 0.1], [0.27, 0.22], [0.25, 0.32], [0.27, 0.35], [0.24, 0.35], [0.22, 0.3], [0.001, 0.26]].map(
    ([x, y]) => new THREE.Vector2(x, y),
  ),
  12,
);
const geoTora = new THREE.CylinderGeometry(0.06, 0.06, 0.6, 6);
geoTora.rotateZ(Math.PI / 2);

/**
 * Monta a casa em coordenadas locais chamando `a.caixa(x0, x1, y0, y1, z0, z1, parte)`
 * e `a.geometria(geo, x, y, z, parte, escala)`. Usada pela malha e pela colisão.
 */
export function construirCasa(a, planta) {
  const { W, D, H, T, xi, zi, portaX } = planta;
  const P = PARTE_CASA;
  const janelaComo = (u) => ({ u0: u - JANELA_CASA.meia, u1: u + JANELA_CASA.meia, y0: JANELA_CASA.peitoril, y1: JANELA_CASA.topo });
  const janelasDe = (parede) => planta.janelas.filter((j) => j.parede === parede).map((j) => janelaComo(j.u));

  a.caixa(-xi, xi, 0, 0.06, -zi, zi, P.PISO);
  a.caixa(portaX - PORTA_CASA.meia, portaX + PORTA_CASA.meia, 0, 0.08, -D / 2 - 0.25, -zi, P.PEDRA);

  const frente = [{ u0: portaX - PORTA_CASA.meia, u1: portaX + PORTA_CASA.meia, y0: 0, y1: PORTA_CASA.altura }, ...janelasDe("frente")];
  paredeComAberturas(-W / 2, W / 2, H, frente, (u0, u1, y0, y1) => a.caixa(u0, u1, y0, y1, -D / 2, -zi, AUTO));
  paredeComAberturas(-W / 2, W / 2, H, janelasDe("fundo"), (u0, u1, y0, y1) => a.caixa(u0, u1, y0, y1, zi, D / 2, AUTO));
  paredeComAberturas(-zi, zi, H, janelasDe("esquerda"), (u0, u1, y0, y1) => a.caixa(-W / 2, -xi, y0, y1, u0, u1, AUTO));
  paredeComAberturas(-zi, zi, H, janelasDe("direita"), (u0, u1, y0, y1) => a.caixa(xi, W / 2, y0, y1, u0, u1, AUTO));

  const vergaPorta = PORTA_CASA.altura;
  a.caixa(portaX - PORTA_CASA.meia - 0.22, portaX + PORTA_CASA.meia + 0.22, vergaPorta, vergaPorta + 0.2, -D / 2 - 0.06, -zi + 0.04, P.MADEIRA);
  for (const j of planta.janelas) {
    const u0 = j.u - JANELA_CASA.meia;
    const u1 = j.u + JANELA_CASA.meia;
    const vy = JANELA_CASA.topo;
    const py = JANELA_CASA.peitoril;
    if (j.parede === "frente" || j.parede === "fundo") {
      const zf = j.parede === "frente" ? -D / 2 : D / 2;
      const zd = j.parede === "frente" ? -zi : zi;
      const [za, zb] = zf < zd ? [zf - 0.06, zd + 0.03] : [zd - 0.03, zf + 0.06];
      a.caixa(u0 - 0.16, u1 + 0.16, vy, vy + 0.16, za, zb, P.MADEIRA);
      const [sa, sb] = zf < zd ? [zf - 0.1, zd] : [zd, zf + 0.1];
      a.caixa(u0 - 0.06, u1 + 0.06, py - 0.08, py, sa, sb, P.PEDRA);
    } else {
      const xf = j.parede === "esquerda" ? -W / 2 : W / 2;
      const xd = j.parede === "esquerda" ? -xi : xi;
      const [xa, xb] = xf < xd ? [xf - 0.06, xd + 0.03] : [xd - 0.03, xf + 0.06];
      a.caixa(xa, xb, vy, vy + 0.16, u0 - 0.16, u1 + 0.16, P.MADEIRA);
      const [sa, sb] = xf < xd ? [xf - 0.1, xd] : [xd, xf + 0.1];
      a.caixa(sa, sb, py - 0.08, py, u0 - 0.06, u1 + 0.06, P.PEDRA);
    }
  }

  const topoLaje = H + ESPESSURA_TELHADO_CASA;
  const bx = W / 2 + BEIRAL_CASA;
  const bz = D / 2 + BEIRAL_CASA;
  a.caixa(-bx, bx, H, topoLaje, -bz, bz, AUTO, (n) => (n[1] > 0.5 ? P.TELHADO : n[1] < -0.5 ? P.FORRO : P.EXTERNA));
  const m = 0.25;
  const ym = topoLaje + ALTURA_MURETA_CASA;
  a.caixa(-bx, bx, topoLaje, ym, -bz, -bz + m, P.EXTERNA);
  a.caixa(-bx, bx, topoLaje, ym, bz - m, bz, P.EXTERNA);
  a.caixa(-bx, -bx + m, topoLaje, ym, -bz + m, bz - m, P.EXTERNA);
  a.caixa(bx - m, bx, topoLaje, ym, -bz + m, bz - m, P.EXTERNA);
  a.caixa(planta.lampada.x - 0.12, planta.lampada.x + 0.12, topoLaje, topoLaje + 0.7, planta.lampada.z - 0.12, planta.lampada.z + 0.12, P.EXTERNA);

  for (let x = -xi + 0.45; x < xi - 0.2; x += 0.9) {
    a.caixa(x - 0.09, x + 0.09, H - 0.24, H, -zi, zi, P.MADEIRA);
    a.caixa(x - 0.09, x + 0.09, H - 0.24, H - 0.04, -D / 2 - 0.38, -D / 2, P.MADEIRA);
    a.caixa(x - 0.09, x + 0.09, H - 0.24, H - 0.04, D / 2, D / 2 + 0.38, P.MADEIRA);
  }

  for (const mv of planta.moveis) {
    const x0 = mv.x - mv.sx / 2;
    const x1 = mv.x + mv.sx / 2;
    const z0 = mv.z - mv.sz / 2;
    const z1 = mv.z + mv.sz / 2;
    switch (mv.tipo) {
      case MOVEL.CAMA: {
        a.caixa(x0, x1, 0.12, 0.3, z0, z1, P.MADEIRA);
        for (const [px, pz] of [[x0, z0], [x1 - 0.08, z0], [x0, z1 - 0.08], [x1 - 0.08, z1 - 0.08]]) {
          a.caixa(px, px + 0.08, 0, 0.12, pz, pz + 0.08, P.MADEIRA);
        }
        a.caixa(x0 + 0.05, x1 - 0.05, 0.3, 0.46, z0 + 0.05, z1 - 0.05, P.PANO);
        const cabeceira = mv.x > 0 ? x1 : x0;
        const dir = mv.x > 0 ? -1 : 1;
        a.caixa(Math.min(cabeceira, cabeceira + dir * 0.45), Math.max(cabeceira, cabeceira + dir * 0.45), 0.46, 0.58, z0 + 0.15, z1 - 0.15, P.PANO);
        a.caixa(Math.min(cabeceira, cabeceira + dir * 0.08), Math.max(cabeceira, cabeceira + dir * 0.08), 0, 0.85, z0, z1, P.MADEIRA);
        break;
      }
      case MOVEL.MESA: {
        a.caixa(x0, x1, mv.sy - 0.07, mv.sy, z0, z1, P.MADEIRA);
        for (const [px, pz] of [[x0 + 0.06, z0 + 0.06], [x1 - 0.14, z0 + 0.06], [x0 + 0.06, z1 - 0.14], [x1 - 0.14, z1 - 0.14]]) {
          a.caixa(px, px + 0.08, 0, mv.sy - 0.07, pz, pz + 0.08, P.MADEIRA);
        }
        a.geometria(geoJarro, mv.x + 0.4, mv.sy, mv.z - 0.1, P.CERAMICA, 0.35);
        a.caixa(mv.x - 0.45, mv.x - 0.05, mv.sy, mv.sy + 0.05, mv.z - 0.2, mv.z + 0.15, P.MADEIRA);
        break;
      }
      case MOVEL.BANCO: {
        a.caixa(x0, x1, mv.sy - 0.06, mv.sy, z0, z1, P.MADEIRA);
        a.caixa(x0 + 0.08, x0 + 0.16, 0, mv.sy - 0.06, z0 + 0.03, z1 - 0.03, P.MADEIRA);
        a.caixa(x1 - 0.16, x1 - 0.08, 0, mv.sy - 0.06, z0 + 0.03, z1 - 0.03, P.MADEIRA);
        break;
      }
      case MOVEL.LAREIRA: {
        const e = 0.2;
        a.caixa(x0, x1, 0, mv.sy, z0, z0 + e, P.PEDRA);
        a.caixa(x0, x1, 0, mv.sy, z1 - e, z1, P.PEDRA);
        a.caixa(x0, x0 + e, 0, mv.sy, z0 + e, z1 - e, P.PEDRA);
        a.caixa(x1 - e, x1, 0, mv.sy, z0 + e, z1 - e, P.PEDRA);
        a.caixa(x0 + e, x1 - e, 0, 0.08, z0 + e, z1 - e, P.PEDRA);
        a.geometria(geoTora, mv.x, 0.14, mv.z - 0.1, P.MADEIRA);
        a.geometria(geoTora, mv.x, 0.14, mv.z + 0.1, P.MADEIRA);
        a.caixa(mv.x - 0.2, mv.x + 0.2, 0.12, 0.42, mv.z - 0.2, mv.z + 0.2, P.FOGO);
        a.geometria(geoCaldeirao, mv.x, mv.sy, mv.z, P.CERAMICA);
        break;
      }
      case MOVEL.JARRO:
        a.geometria(geoJarro, mv.x, 0, mv.z, P.CERAMICA, mv.sy / 0.82);
        break;
      case MOVEL.ESTEIRA:
        a.caixa(x0, x1, 0.06, 0.08, z0, z1, P.PANO);
        break;
      case MOVEL.PRATELEIRA: {
        a.caixa(x0, x1, mv.y, mv.y + mv.sy, z0, z1, P.MADEIRA);
        const dir = mv.x > 0 ? 1 : -1;
        for (const dz of [-0.55, 0.55]) {
          a.caixa(mv.x + dir * 0.1 - 0.03, mv.x + dir * 0.1 + 0.03, mv.y - 0.3, mv.y, mv.z + dz - 0.03, mv.z + dz + 0.03, P.MADEIRA);
        }
        for (const dz of [-0.5, 0.05, 0.5]) a.geometria(geoJarro, mv.x, mv.y + mv.sy, mv.z + dz, P.CERAMICA, 0.3);
        break;
      }
      case MOVEL.CESTO:
        a.geometria(geoCesto, mv.x, 0.06, mv.z, P.PANO);
        break;
      default:
        break;
    }
  }
}

/**
 * Casas de adobe nos terraços: ocas, com porta de verdade (que abre quando
 * alguém chega perto), janelas vazadas, vigas, telhado com mureta e interior
 * mobiliado e aceso pela lareira. Poucas dezenas de casas: um buffer estático
 * e uma malha instanciada para as folhas das portas.
 */
export function criarCasas(grupo, disposaveis, uNoite, uTempo, extras = []) {
  const acumulador = criarAcumulador();
  const portas = [];
  function adicionar(idx, casa, y0) {
    const planta = plantaCasa(idx, casa);
    acumulador.comecar(casa, planta, y0);
    construirCasa(acumulador, planta);
    portas.push({ casa, planta, y0, abertura: planta.portaAberta ? ABERTURA_MAX : 0 });
  }
  for (let idx = 0; idx < NIVEIS_PROCURADOS; idx++) {
    const y0 = (idx + 1) * ALTURA_NIVEL;
    for (const casa of casasDoNivel(idx)) adicionar(idx, casa, y0);
  }
  for (const { idx, casa, y0 } of extras) adicionar(idx, casa, y0);

  const geo = acumulador.criar();
  const material = criarMaterialCasa(uNoite, uTempo);
  const malha = new THREE.Mesh(geo, material);
  malha.name = "babel-casas";
  malha.castShadow = true;
  malha.receiveShadow = true;
  grupo.add(malha);

  const geoFolha = new THREE.BoxGeometry(1, 1, 1);
  geoFolha.translate(0.5, 0.5, 0);
  const matPorta = criarMaterialPorta();
  const folhas = new THREE.InstancedMesh(geoFolha, matPorta, Math.max(1, portas.length));
  folhas.name = "babel-casas-portas";
  folhas.castShadow = true;
  folhas.receiveShadow = true;
  folhas.count = portas.length;
  grupo.add(folhas);
  disposaveis.push(geo, material, geoFolha, matPorta, geoJarro, geoCesto, geoTora, geoCaldeirao);

  const aux = new THREE.Object3D();
  const ponto = { x: 0, z: 0 };
  for (const p of portas) {
    const { planta } = p;
    localParaMundoCasa(p.casa, planta.portaX, -planta.D / 2 + 0.5, ponto);
    p.centroX = ponto.x;
    p.centroZ = ponto.z;
    localParaMundoCasa(p.casa, planta.portaX - PORTA_CASA.meia, -planta.zi - 0.05, ponto);
    p.dobradicaX = ponto.x;
    p.dobradicaZ = ponto.z;
    p.semente = hash(p.casa.indice + 7, p.y0);
    p.desenhada = -1;
  }

  function posicionarFolha(i, p) {
    aux.position.set(p.dobradicaX, p.y0 + 0.08, p.dobradicaZ);
    aux.rotation.set(0, p.casa.angulo - p.abertura, 0);
    aux.scale.set(PORTA_CASA.meia * 2 - 0.04, PORTA_CASA.altura - 0.1, 0.08);
    aux.updateMatrix();
    folhas.setMatrixAt(i, aux.matrix);
    p.desenhada = p.abertura;
  }
  portas.forEach((p, i) => posicionarFolha(i, p));
  folhas.instanceMatrix.needsUpdate = true;

  let tempoAnterior = null;
  return {
    /** Abre as portas de quem está perto (jogador ou câmera) e fecha as demais aos poucos. */
    animar(t, ator) {
      const dt = tempoAnterior === null ? 0 : Math.min(0.1, Math.max(0, t - tempoAnterior));
      tempoAnterior = t;
      let mudou = false;
      for (let i = 0; i < portas.length; i++) {
        const p = portas[i];
        const perto =
          Math.abs(ator.y - p.y0 - 1) < 3 && Math.hypot(ator.x - p.centroX, ator.z - p.centroZ) < RAIO_ABRIR_PORTA;
        const alvo = p.planta.portaAberta || perto ? ABERTURA_MAX : 0;
        if (p.abertura !== alvo) {
          const passo = dt * 2.4;
          p.abertura = alvo > p.abertura ? Math.min(alvo, p.abertura + passo) : Math.max(alvo, p.abertura - passo);
        }
        if (p.abertura !== p.desenhada) {
          posicionarFolha(i, p);
          mudou = true;
        }
      }
      if (mudou) folhas.instanceMatrix.needsUpdate = true;
    },
  };
}
