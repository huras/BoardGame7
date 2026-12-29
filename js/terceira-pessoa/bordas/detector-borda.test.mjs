import assert from "node:assert/strict";
import { test } from "node:test";
import { detectarBorda, seguirLabio } from "./detector-borda.js";

const CORPO = {
  pes: { x: 0, y: 0.55, z: 0.45 },
  frente: { x: 0, z: -1 },
  velocidade: { x: 0, y: 0.4, z: -2 },
  alturaMaos: 2.05,
  pesAbaixo: 1.88,
};

/** Parede em z = 0, topo em y = 2.2, chão em y = 0. */
function mundoCaixa({ guarda = false, topoY = 2.2 } = {}) {
  return {
    raio(origem, direcao, alcance) {
      if (direcao.y < -0.5) {
        if (origem.z < 0.05 && origem.y > topoY - 0.05 && origem.y < topoY + 1.6) {
          return { ponto: { x: origem.x, y: topoY, z: origem.z }, normal: { x: 0, y: 1, z: 0 }, colisor: "topo" };
        }
        if (origem.y > 0.02) return { ponto: { x: origem.x, y: 0, z: origem.z }, normal: { x: 0, y: 1, z: 0 }, colisor: "chao" };
        return null;
      }
      if (guarda && direcao.z < -0.2 && origem.z > 0.04 && origem.z < 0.2 && origem.y > topoY + 0.2 && origem.y < topoY + 1) {
        return { ponto: { x: origem.x, y: origem.y, z: 0.02 }, normal: { x: 0, y: 0, z: 1 }, distancia: 0.08, colisor: "guarda" };
      }
      if (direcao.z < -0.2 && origem.z > 0 && origem.z + direcao.z * alcance <= 0.05) {
        const t = origem.z / -direcao.z;
        if (t > alcance || origem.y > topoY) return null;
        return { ponto: { x: origem.x, y: origem.y, z: 0 }, normal: { x: 0, y: 0, z: 1 }, colisor: "face" };
      }
      return null;
    },
    livre(centro) {
      if (guarda && centro.z < -0.05 && centro.y > topoY && centro.y < topoY + 1.2) return false;
      return true;
    },
  };
}

test("acha a borda de uma caixa quando o pulo alcança o lábio", () => {
  const borda = detectarBorda(CORPO, mundoCaixa());
  assert.ok(borda);
  assert.ok(Math.abs(borda.topo - 2.2) < 1e-6);
  assert.ok(borda.normal.z > 0.9);
  assert.equal(borda.colisor, "topo");
});

test("recusa borda baixa demais para pendurar os pés", () => {
  assert.equal(detectarBorda({ ...CORPO, pes: { x: 0, y: 0.1, z: 0.45 } }, mundoCaixa({ topoY: 1.2 })), null);
});

test("no pulo alto ainda agarra quando os pés já passaram da metade", () => {
  const borda = detectarBorda({ ...CORPO, pes: { x: 0, y: 1.45, z: 0.45 } }, mundoCaixa());
  assert.ok(borda);
});

test("recusa quando o guarda-corpo ocupa o lugar de ficar em pé", () => {
  assert.equal(detectarBorda(CORPO, mundoCaixa({ guarda: true })), null);
});

test("recusa guarda-corpo fino na quina mesmo com espaço para o cilindro", () => {
  const mundo = mundoCaixa();
  const livre = mundo.livre.bind(mundo);
  mundo.livre = () => true;
  mundo.raio = (origem, direcao, alcance) => {
    if (direcao.z < -0.2 && origem.z > 0.04 && origem.z < 0.2 && origem.y > 2.4 && origem.y < 3.2) {
      return { ponto: { x: origem.x, y: origem.y, z: 0.02 }, normal: { x: 0, y: 0, z: 1 }, distancia: 0.08, colisor: "guarda" };
    }
    return mundoCaixa().raio(origem, direcao, alcance);
  };
  void livre;
  assert.equal(detectarBorda(CORPO, mundo), null);
});

test("recusa quem está se afastando da face", () => {
  assert.equal(detectarBorda({ ...CORPO, velocidade: { x: 0, y: 0, z: 2 } }, mundoCaixa()), null);
});

const TOPO = 2.2;
const PES_ABAIXO = 1.08;

function impacto(origem, direcao, t, ponto, normal, colisor) {
  if (t < 0 || t > 1e6) return null;
  return { ponto, normal, distancia: t, colisor };
}

/** Parede reta em z = 0, lábio de x0 a x1. */
function mundoReta({ x0 = -4, x1 = 4, guardaX = null } = {}) {
  return {
    raio(origem, direcao, alcance) {
      if (direcao.y < -0.5) {
        if (origem.z < 0.08 && origem.x >= x0 && origem.x <= x1 && origem.y > TOPO - 0.05) {
          return { ponto: { x: origem.x, y: TOPO, z: origem.z }, normal: { x: 0, y: 1, z: 0 }, colisor: "topo" };
        }
        if (origem.y > 0.02) return { ponto: { x: origem.x, y: 0, z: origem.z }, normal: { x: 0, y: 1, z: 0 }, colisor: "chao" };
        return null;
      }
      if (Math.abs(direcao.z) > 0.4 && origem.z > 0 && origem.x >= x0 && origem.x <= x1) {
        const t = origem.z / -direcao.z;
        if (t < 0 || t > alcance) return null;
        if (guardaX != null && Math.abs(origem.x - guardaX) < 0.35 && origem.y > TOPO + 0.2 && origem.y < TOPO + 1.2) {
          return impacto(origem, direcao, t, { x: origem.x, y: origem.y, z: 0.02 }, { x: 0, y: 0, z: 1 }, "guarda");
        }
        if (origem.y > TOPO) return null;
        return { ponto: { x: origem.x + direcao.x * t, y: origem.y, z: 0 }, normal: { x: 0, y: 0, z: 1 }, distancia: t, colisor: "face" };
      }
      return null;
    },
    livre() {
      return true;
    },
  };
}

/** Canto externo: faces +Z (x <= 1) e +X (z <= 0). */
function mundoCantoExterno() {
  return {
    raio(origem, direcao, alcance) {
      if (direcao.y < -0.5) {
        const noTopo = origem.y > TOPO - 0.05 && ((origem.z <= 0.02 && origem.x <= 1.02) || (origem.x <= 1.02 && origem.z <= 0.02 && origem.x >= 0.9));
        if (noTopo) return { ponto: { x: origem.x, y: TOPO, z: origem.z }, normal: { x: 0, y: 1, z: 0 }, colisor: "topo" };
        if (origem.y > 0.02) return { ponto: { x: origem.x, y: 0, z: origem.z }, normal: { x: 0, y: 1, z: 0 }, colisor: "chao" };
        return null;
      }
      let melhor = null;
      if (direcao.z < -0.3 && origem.z > 0 && origem.x <= 1.02) {
        const t = origem.z / -direcao.z;
        const x = origem.x + direcao.x * t;
        if (t >= 0 && t <= alcance && x <= 1.02 && origem.y <= TOPO) {
          melhor = { ponto: { x, y: origem.y, z: 0 }, normal: { x: 0, y: 0, z: 1 }, distancia: t, colisor: "face-z" };
        }
      }
      if (direcao.x < -0.3 && origem.x > 1 && origem.z <= 0.02) {
        const t = (origem.x - 1) / -direcao.x;
        const z = origem.z + direcao.z * t;
        if (t >= 0 && t <= alcance && z <= 0.02 && origem.y <= TOPO && (!melhor || t < melhor.distancia)) {
          melhor = { ponto: { x: 1, y: origem.y, z }, normal: { x: 1, y: 0, z: 0 }, distancia: t, colisor: "face-x" };
        }
      }
      return melhor;
    },
    livre() {
      return true;
    },
  };
}

/** Canto interno: faces +Z (x >= 0) e +X (z >= 0), vão em x > 0, z > 0. */
function mundoCantoInterno() {
  return {
    raio(origem, direcao, alcance) {
      if (direcao.y < -0.5) {
        if (origem.y > TOPO - 0.05 && (origem.z <= 0.05 || origem.x <= 0.05)) {
          return { ponto: { x: origem.x, y: TOPO, z: origem.z }, normal: { x: 0, y: 1, z: 0 }, colisor: "topo" };
        }
        if (origem.y > 0.02) return { ponto: { x: origem.x, y: 0, z: origem.z }, normal: { x: 0, y: 1, z: 0 }, colisor: "chao" };
        return null;
      }
      let melhor = null;
      if (direcao.z < -0.3 && origem.z > 0 && origem.x >= -0.02) {
        const t = origem.z / -direcao.z;
        const x = origem.x + direcao.x * t;
        if (t >= 0 && t <= alcance && x >= -0.02 && origem.y <= TOPO) {
          melhor = { ponto: { x, y: origem.y, z: 0 }, normal: { x: 0, y: 0, z: 1 }, distancia: t, colisor: "face-z" };
        }
      }
      if (direcao.x < -0.3 && origem.x > 0 && origem.z >= -0.02) {
        const t = origem.x / -direcao.x;
        const z = origem.z + direcao.z * t;
        if (t >= 0 && t <= alcance && z >= -0.02 && origem.y <= TOPO && (!melhor || t < melhor.distancia)) {
          melhor = { ponto: { x: 0, y: origem.y, z }, normal: { x: 1, y: 0, z: 0 }, distancia: t, colisor: "face-x" };
        }
      }
      return melhor;
    },
    livre(centro) {
      return centro.x > 0.05 && centro.z > 0.05;
    },
  };
}

const LABIO_RETO = { labio: { x: 0, y: TOPO, z: 0.02 }, normal: { x: 0, z: 1 }, topo: TOPO, colisor: "topo" };

test("segue o lábio reto enquanto a face continua", () => {
  const proximo = seguirLabio(LABIO_RETO, { x: -0.25, z: 0 }, mundoReta(), PES_ABAIXO);
  assert.ok(proximo);
  assert.ok(proximo.normal.z > 0.9);
  assert.ok(Math.abs(proximo.labio.x + 0.25) < 0.08);
});

test("para quando o lábio acaba", () => {
  const atual = { ...LABIO_RETO, labio: { x: 0.95, y: TOPO, z: 0.02 } };
  assert.equal(seguirLabio(atual, { x: 0.3, z: 0 }, mundoReta({ x1: 1 }), PES_ABAIXO), null);
});

test("para no guarda-corpo", () => {
  const atual = { ...LABIO_RETO, labio: { x: 0.7, y: TOPO, z: 0.02 } };
  assert.equal(seguirLabio(atual, { x: 0.25, z: 0 }, mundoReta({ guardaX: 0.95 }), PES_ABAIXO), null);
});

test("contorna o canto externo", () => {
  const atual = { labio: { x: 0.92, y: TOPO, z: 0.02 }, normal: { x: 0, z: 1 }, topo: TOPO };
  const proximo = seguirLabio(atual, { x: 0.2, z: 0 }, mundoCantoExterno(), PES_ABAIXO);
  assert.ok(proximo);
  assert.ok(proximo.normal.x > 0.8);
});

test("contorna o canto interno", () => {
  const atual = { labio: { x: 0.12, y: TOPO, z: 0.02 }, normal: { x: 0, z: 1 }, topo: TOPO };
  const proximo = seguirLabio(atual, { x: -0.2, z: 0 }, mundoCantoInterno(), PES_ABAIXO);
  assert.ok(proximo);
  assert.ok(proximo.normal.x > 0.8);
});
