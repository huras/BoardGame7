import * as THREE from "three";
import { colisaoCaixa, conteiner, criarLote, palete, tubulacao } from "../../fabrica/kit-modular.js";
import { criarSorteio } from "../../../../manequim-lowpoly/geometria.js";
import { GALERIA, PLATAFORMA, baiaEm, centroBaia } from "./medidas-galeria.js";

/**
 * Detalhe miúdo de cada baía, sorteado com semente própria: rebocadores parados, carretéis de cabo,
 * caixotes, tambores, contêineres, um pórtico rolante travado no meio do caminho, torres de luz
 * apagadas, cabos pendurados do teto e mangueiras largadas no chão. Tudo parado: a galeria foi
 * deixada às pressas. Cada baía é um lote (poucas draw calls) num grupo próprio, visível só até
 * duas baías de distância do observador (a câmera: o resto é engolido pela neblina e pela escala).
 */

export const ALCANCE_BAIAS = 2;

/**
 * Detalhe miúdo da baía entra no quadro quando o observador está até `alcance` baías dela.
 * @param {number} baia 1..15
 * @param {number} xObservador X da câmera (não o da jogadora na cabine)
 */
export function detalheDaBaiaVisivel(baia, xObservador, alcance = ALCANCE_BAIAS) {
  return Math.abs(baia - baiaEm(xObservador)) <= alcance;
}

/** Faixas livres (x local) dos lados do berço, longe das colunas da fachada e dos pórticos. */
const FAIXA = { x: [36, 66], z: [44, GALERIA.frente - 10] };

/** Gira (dx, dz) em Y como o Three faz (x' = x cos + z sen; z' = −x sen + z cos). */
function girar(x, z, giro, dx, dz) {
  const c = Math.cos(giro);
  const s = Math.sin(giro);
  return [x + dx * c + dz * s, z - dx * s + dz * c];
}

/** Euler que deita um cilindro com o eixo no z local de uma peça girada `giro` em Y (ordem XYZ: Z vale primeiro). */
function eixoLateral(giro) {
  return [0, giro + Math.PI / 2, Math.PI / 2];
}

/** Rebocador de aeronave: chassi baixo amarelo, cabine atrás, rodas grandes e engate. */
function rebocador(l, m, col, x, z, giro) {
  const em = (dx, dz) => girar(x, z, giro, dx, dz);
  l.caixa(m.amarelo, x, 0.75, z, 4.2, 0.9, 2.2, giro);
  l.caixa(m.grafite, x, 0.3, z, 4.4, 0.3, 2.3, giro);
  const [cx, cz] = em(-1.2, 0);
  l.caixa(m.grafite, cx, 1.75, cz, 1.4, 1.1, 1.9, giro);
  l.caixa(m.vidro, cx, 1.8, cz, 1.3, 0.7, 1.95, giro);
  for (const [dx, dz] of [[-1.4, -1.05], [-1.4, 1.05], [1.4, -1.05], [1.4, 1.05]]) {
    const [rx, rz] = em(dx, dz);
    l.adicionar(new THREE.CylinderGeometry(0.55, 0.55, 0.45, 16), m.borracha, [rx, 0.55, rz], eixoLateral(giro));
  }
  const [ex, ez] = em(2.5, 0);
  l.caixa(m.aco, ex, 0.55, ez, 0.9, 0.2, 0.3, giro);
  // Giroflex apagado no teto.
  l.cilindro(m.laranja, cx, 2.42, cz, 0.14, 0.22, { lados: 10 });
  colisaoCaixa(col, x, 1.05, z, 4.6, 2.1, 2.4, giro);
}

/** Carretel de cabo grosso, deitado. */
function carretel(l, m, col, x, z, giro) {
  const raio = 1.1;
  for (const dz of [-0.55, 0.55]) {
    const [px, pz] = girar(x, z, giro, 0, dz);
    l.adicionar(new THREE.CylinderGeometry(raio, raio, 0.1, 22), m.grafite, [px, raio, pz], eixoLateral(giro));
  }
  l.adicionar(new THREE.CylinderGeometry(raio * 0.82, raio * 0.82, 1.0, 22), m.laranja, [x, raio, z], eixoLateral(giro));
  l.adicionar(new THREE.CylinderGeometry(0.2, 0.2, 1.3, 10), m.aco, [x, raio, z], eixoLateral(giro));
  colisaoCaixa(col, x, raio, z, raio * 2, raio * 2, 1.3, giro);
}

/** Pilha de caixotes (1 a 3 de altura). */
function caixotes(l, m, col, sorteio, x, z, giro) {
  const altura = 1 + Math.floor(sorteio() * 3);
  for (let n = 0; n < altura; n += 1) {
    const deriva = (sorteio() - 0.5) * 0.25;
    l.caixa(m.madeira, x + deriva, 0.8 + n * 1.6, z - deriva, 1.55, 1.55, 1.55, giro + deriva * 0.6);
    l.caixa(m.aco, x + deriva, 0.8 + n * 1.6, z - deriva, 1.6, 0.12, 1.6, giro + deriva * 0.6);
  }
  colisaoCaixa(col, x, altura * 0.8, z, 1.7, altura * 1.6, 1.7, giro);
}

/** Grupo de tambores. */
function tambores(l, m, col, sorteio, x, z) {
  const n = 3 + Math.floor(sorteio() * 4);
  for (let i = 0; i < n; i += 1) {
    const dx = (i % 3) * 0.66 - 0.66;
    const dz = Math.floor(i / 3) * 0.66;
    const tombado = sorteio() < 0.12;
    const mat = sorteio() < 0.5 ? m.marinho : m.laranja;
    if (tombado) l.adicionar(new THREE.CylinderGeometry(0.3, 0.3, 0.9, 14), mat, [x + dx + 0.4, 0.3, z + dz + 1.2], [0, sorteio() * Math.PI, Math.PI / 2]);
    else l.cilindro(mat, x + dx, 0.45, z + dz, 0.3, 0.9, { lados: 14 });
  }
  colisaoCaixa(col, x, 0.45, z + 0.33, 2.1, 0.9, 1.5);
}

/** Torre de luz no chão: poste, cabeça com quatro refletores apagados. */
function torreLuz(l, m, col, x, z) {
  const altura = 13;
  l.caixa(m.concreto, x, 0.3, z, 1.6, 0.6, 1.6);
  l.cilindro(m.grafite, x, altura / 2, z, 0.18, altura, { lados: 10 });
  l.caixa(m.aco, x, altura, z, 2.6, 0.2, 0.3);
  for (const dx of [-0.9, -0.3, 0.3, 0.9]) {
    l.caixa(m.grafite, x + dx, altura + 0.4, z + 0.1, 0.5, 0.5, 0.4);
    l.caixa(m.borracha, x + dx, altura + 0.4, z + 0.32, 0.42, 0.42, 0.04);
  }
  colisaoCaixa(col, x, altura / 2, z, 0.5, altura, 0.5);
}

/** Topo do carro do pórtico, logo abaixo da face interna das costelas do teto plano. */
export function topoPorticoRolante() {
  return GALERIA.topo - GALERIA.costela.espessura - 1.8;
}

/** Altura das pernas: o carro assenta sobre a viga e o conjunto para abaixo das costelas. */
export function alturaPorticoRolante() {
  return topoPorticoRolante() - 2.9;
}

/** Pórtico rolante travado sobre o berço: pernas sobre trilhos, viga, carro e gancho baixado. */
function porticoRolante(l, m, col, sorteio, xc, z) {
  const meio = 30;
  const altura = alturaPorticoRolante();
  const perna = 1.9;
  const zPerna = (dz, y) => {
    const t = THREE.MathUtils.clamp((y - 1.2) / (altura - 2.2), 0, 1);
    return z + dz * (1 - 0.7 * t);
  };
  for (const lado of [-1, 1]) {
    const x = xc + lado * meio;
    l.caixa(m.aco, x, 0.06, (FAIXA.z[0] + FAIXA.z[1]) / 2, 0.7, 0.12, FAIXA.z[1] - FAIXA.z[0]);
    for (const dz of [-4.6, 4.6]) l.barra(m.amarelo, [x, 1.2, z + dz], [x, altura - 1, z + dz * 0.3], perna, perna);
    for (let y = 12; y < altura - 8; y += 12) {
      const za = zPerna(-4.6, y);
      const zb = zPerna(4.6, y);
      l.caixa(m.amarelo, x, y, (za + zb) / 2, perna * 0.72, 0.55, Math.abs(zb - za));
      const y2 = Math.min(y + 12, altura - 8);
      if (y2 > y + 1) {
        l.barra(m.amarelo, [x, y, za], [x, y2, zPerna(4.6, y2)], 0.42, 0.42);
        l.barra(m.amarelo, [x, y, zb], [x, y2, zPerna(-4.6, y2)], 0.42, 0.42);
      }
    }
    l.caixa(m.amarelo, x, altura - 0.6, z, 2.1, 1.8, 3.6);
    l.caixa(m.grafite, x, 0.7, z, 2.1, 1.4, 11);
    for (const dz of [-4.8, 4.8]) l.adicionar(new THREE.CylinderGeometry(0.62, 0.62, 0.7, 14), m.grafite, [x, 0.62, z + dz], [0, 0, Math.PI / 2]);
    l.caixa(m.listras, x, 1.6, z, 2.12, 0.45, 11.02);
    colisaoCaixa(col, x, 0.7, z, 2.1, 1.4, 11);
    for (const dz of [-4.6, 4.6]) colisaoCaixa(col, x, altura / 2, z + dz * 0.65, 2, altura, 2);
  }
  l.caixa(m.amarelo, xc, altura + 0.6, z, meio * 2 + 2.4, 3.2, 3.1);
  l.caixa(m.listras, xc, altura - 0.72, z, meio * 2 + 2.42, 0.35, 3.12);
  const xCarro = xc + (sorteio() - 0.5) * meio;
  l.caixa(m.grafite, xCarro, altura + 2.3, z, 3.6, 1.2, 3.4);
  const yGancho = 14 + sorteio() * 8;
  for (const dz of [-0.45, 0.45]) l.barra(m.cabo, [xCarro, altura - 0.7, z + dz], [xCarro, yGancho + 1.6, z + dz * 0.4], 0.14);
  l.caixa(m.amarelo, xCarro, yGancho + 1.1, z, 1.2, 1.05, 0.95);
  l.adicionar(new THREE.TorusGeometry(0.55, 0.14, 8, 16, Math.PI * 1.4), m.aco, [xCarro, yGancho - 0.1, z], [0, 0, Math.PI * 0.8]);
}

/** Cabo pendurado em catenária entre dois pontos do teto. */
function caboPendurado(l, m, a, b, flecha) {
  const n = 14;
  let anterior = a;
  for (let i = 1; i <= n; i += 1) {
    const t = i / n;
    const p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - flecha * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
    // Feixe de cabos de força: fino demais vira pontilhado a 50 m.
    l.barra(m.cabo, anterior, p, 0.2);
    anterior = p;
  }
}

/**
 * @param {{ grupo: THREE.Object3D, m: Record<string, THREE.Material>, col: any[] }} p
 */
export function criarDetalhesBaias({ grupo, m, col }) {
  const baias = [];
  const geometrias = [];
  const yCostela = GALERIA.topo - GALERIA.costela.espessura;

  for (let k = 1; k <= GALERIA.baias; k += 1) {
    const sorteio = criarSorteio(6100 + k * 37);
    const xc = centroBaia(k);
    const daEstrela = k === GALERIA.baiaEstrela;
    const l = criarLote(`galeria:detalhes:${k}`);
    const ocupados = [];
    const [px, pz] = PLATAFORMA.centro;
    if (daEstrela) {
      // Plataforma, caminho da escotilha até ela e a descida da nave ficam livres.
      ocupados.push({ x: px, z: pz, r: 24 }, { x: GALERIA.centroEstrela + 6, z: 48, r: 18 }, { x: px, z: 140, r: 22 });
    }
    /** Sorteia um ponto livre numa faixa lateral (r = raio de folga). */
    const lugar = (r, faixa = FAIXA) => {
      for (let t = 0; t < 24; t += 1) {
        const lado = sorteio() < 0.5 ? -1 : 1;
        const x = xc + lado * (faixa.x[0] + sorteio() * (faixa.x[1] - faixa.x[0]));
        const z = faixa.z[0] + sorteio() * (faixa.z[1] - faixa.z[0]);
        if (ocupados.every((o) => Math.hypot(o.x - x, o.z - z) > o.r + r)) {
          ocupados.push({ x, z, r });
          return [x, z];
        }
      }
      return null;
    };
    const giroLivre = () => sorteio() * Math.PI * 2;
    const giroReto = () => Math.floor(sorteio() * 4) * (Math.PI / 2) + (sorteio() - 0.5) * 0.12;

    // Pórtico rolante em algumas baías (nunca na da Estrela: a nave desce por ali).
    if (!daEstrela && sorteio() < 0.45) porticoRolante(l, m, col, sorteio, xc, 70 + sorteio() * 70);
    for (const lado of [-1, 1]) {
      if (sorteio() >= 0.7) continue;
      const z = 70 + sorteio() * 80;
      torreLuz(l, m, col, xc + lado * 72, z);
      ocupados.push({ x: xc + lado * 72, z, r: 1.5 });
    }
    for (let n = 0, total = 1 + Math.floor(sorteio() * 2); n < total; n += 1) {
      const p = lugar(4);
      if (p) rebocador(l, m, col, p[0], p[1], giroLivre());
    }
    for (let n = 0, total = Math.floor(sorteio() * 3); n < total; n += 1) {
      const p = lugar(2);
      if (p) carretel(l, m, col, p[0], p[1], giroLivre());
    }
    for (let n = 0, total = 2 + Math.floor(sorteio() * 4); n < total; n += 1) {
      const p = lugar(1.6);
      if (p) caixotes(l, m, col, sorteio, p[0], p[1], giroReto());
    }
    for (let n = 0, total = 1 + Math.floor(sorteio() * 2); n < total; n += 1) {
      const p = lugar(2, { x: FAIXA.x, z: [44, 60] });
      if (p) tambores(l, m, col, sorteio, p[0], p[1]);
    }
    if (sorteio() < 0.6) {
      const p = lugar(4.5);
      const cores = [m.conteinerVermelho, m.conteinerAzul, m.conteinerVerde];
      if (p) conteiner(l, m, col, p[0], p[1], giroReto(), cores[Math.floor(sorteio() * cores.length)]);
    }
    for (let n = 0, total = 2 + Math.floor(sorteio() * 3); n < total; n += 1) {
      const p = lugar(1.2);
      if (p) palete(l, m, p[0], p[1], giroReto());
    }

    // Cabos pendurados entre costelas vizinhas.
    for (let n = 0, total = 1 + Math.floor(sorteio() * 3); n < total; n += 1) {
      const xa = xc - 70 + Math.floor(sorteio() * 7) * 20;
      const z = 70 + sorteio() * 80;
      caboPendurado(l, m, [xa, yCostela, z], [xa + 20, yCostela, z + (sorteio() - 0.5) * 10], 8 + sorteio() * 22);
    }
    // Mangueiras largadas no chão, saindo da calha do fundo.
    for (let n = 0, total = 1 + Math.floor(sorteio() * 2); n < total; n += 1) {
      const lado = sorteio() < 0.5 ? -1 : 1;
      const x0 = xc + lado * (36 + sorteio() * 30);
      const pontos = [[x0, 0.12, 33]];
      let x = x0;
      let z = 33;
      for (let i = 0; i < 5; i += 1) {
        x += (sorteio() - 0.5) * 6;
        z += 2.5 + sorteio() * 4;
        pontos.push([x, 0.12, z]);
      }
      tubulacao(l, m, pontos, 0.11, sorteio() < 0.5 ? m.borracha : m.amarelo);
    }

    const g = new THREE.Group();
    g.name = `galeria:baia:${k}`;
    grupo.add(g);
    geometrias.push(...l.finalizar(g, { sombra: true }));
    baias.push(g);
  }

  let baiaAtual = -1;
  return {
    /** @param {number} xObservador X da câmera */
    atualizar(xObservador) {
      const k = baiaEm(xObservador);
      if (k === baiaAtual) return;
      baiaAtual = k;
      baias.forEach((g, i) => {
        g.visible = detalheDaBaiaVisivel(i + 1, xObservador);
      });
    },
    liberar() {
      for (const g of baias) g.removeFromParent();
      for (const geo of geometrias) geo.dispose();
    },
  };
}
