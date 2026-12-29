import test from "node:test";
import assert from "node:assert/strict";
import { CONFIG_VOO, criarFisicaVoo, tetoDoPerfil } from "./fisica-voo.js";

const DT = 1 / 60;
const PARADO = { mover: { x: 0, y: 0 }, subir: 0, turbo: false, guinadaCamera: Math.PI };
const VOLUME = { xMin: -500, xMax: 500, zMin: -200, zMax: 200, tetoEm: () => 90, raio: 8, altura: 6 };
const AMBIENTE = { chao: 0, volume: VOLUME };

function rodar(voo, segundos, comandos, ambiente = AMBIENTE, aoQuadro) {
  let saida = null;
  for (let t = 0; t < segundos; t += DT) {
    saida = voo.atualizar(DT, { ...PARADO, ...comandos }, ambiente);
    aoQuadro?.(voo.estado, saida);
  }
  return saida;
}

test("voo: parada no chão fica no chão; subir decola", () => {
  const voo = criarFisicaVoo();
  voo.colocar({ x: 0, y: 0, z: 0 }, 0);
  let s = rodar(voo, 1, {});
  assert.ok(s.noChao);
  assert.equal(voo.estado.posicao.y, 0);
  s = rodar(voo, 2, { subir: 1 });
  assert.equal(s.noChao, false);
  assert.ok(voo.estado.posicao.y > 8);
});

test("voo: acelera até o cruzeiro sem passar e freia sem voltar", () => {
  const voo = criarFisicaVoo();
  voo.colocar({ x: 0, y: 30, z: 0 }, 0);
  // Câmera com guinada π olha para +z: frente da câmera.
  let maxima = 0;
  rodar(voo, 6, { mover: { x: 0, y: 1 } }, AMBIENTE, (e) => {
    maxima = Math.max(maxima, Math.hypot(e.velocidade.x, e.velocidade.z));
  });
  assert.ok(voo.estado.velocidade.z > CONFIG_VOO.cruzeiro * 0.98);
  assert.ok(maxima <= CONFIG_VOO.cruzeiro + 1e-6);
  rodar(voo, 4, {}, AMBIENTE, (e) => assert.ok(e.velocidade.z >= -1e-9));
  assert.ok(Math.abs(voo.estado.velocidade.z) < 0.1);
});

test("voo: turbo passa do cruzeiro e o nariz vira para a câmera", () => {
  const voo = criarFisicaVoo();
  voo.colocar({ x: 0, y: 30, z: 0 }, 0);
  // Guinada 0: a câmera olha para −z; o nariz (rumo 0 = +z) precisa dar meia-volta.
  const amplo = { chao: 0, volume: { ...VOLUME, zMin: -2000 } };
  rodar(voo, 6, { mover: { x: 0, y: 1 }, turbo: true, guinadaCamera: 0 }, amplo);
  assert.ok(Math.hypot(voo.estado.velocidade.x, voo.estado.velocidade.z) > CONFIG_VOO.cruzeiro * 1.5);
  const rumo = Math.atan2(Math.sin(voo.estado.rumo), Math.cos(voo.estado.rumo));
  assert.ok(Math.abs(Math.abs(rumo) - Math.PI) < 0.05);
});

test("voo: inclina para o lado da curva e endireita parada", () => {
  const voo = criarFisicaVoo();
  voo.colocar({ x: 0, y: 30, z: 0 }, 0);
  let menor = 0;
  // Câmera olhando para +x (guinada −π/2): o nariz gira para +x, curva à esquerda.
  rodar(voo, 0.6, { mover: { x: 0, y: 1 }, guinadaCamera: -Math.PI / 2 }, AMBIENTE, (e) => {
    menor = Math.min(menor, e.inclinacao);
  });
  assert.ok(menor < -0.05);
  rodar(voo, 5, {});
  assert.ok(Math.abs(voo.estado.inclinacao) < 0.02);
  assert.ok(Math.abs(voo.estado.arfagem) < 0.02);
});

test("voo: não sai do volume nem com turbo contra a parede e o teto", () => {
  const voo = criarFisicaVoo();
  voo.colocar({ x: 0, y: 30, z: 0 }, 0);
  const volume = { ...VOLUME, zMax: 120, tetoEm: (z) => 70 - Math.max(0, z - 80) };
  rodar(voo, 20, { mover: { x: 0, y: 1 }, turbo: true, subir: 1 }, { chao: 0, volume }, (e) => {
    assert.ok(e.posicao.z <= volume.zMax - volume.raio + 1e-9);
    const teto = Math.min(volume.tetoEm(e.posicao.z - volume.raio), volume.tetoEm(e.posicao.z + volume.raio)) - volume.altura;
    assert.ok(e.posicao.y <= teto + 1e-9);
  });
});

test("voo: pouso automático desce devagar e toca com velocidade vertical zero", () => {
  const voo = criarFisicaVoo();
  voo.colocar({ x: 0, y: 10, z: 0 }, 0);
  let tocou = null;
  let vToque = Infinity;
  for (let t = 0; t < 15 && !tocou; t += DT) {
    const antes = voo.estado.velocidade.y;
    const s = voo.atualizar(DT, { ...PARADO, pousar: true }, AMBIENTE);
    if (s.noChao) {
      tocou = s;
      vToque = antes;
    }
  }
  assert.ok(tocou);
  assert.equal(voo.estado.velocidade.y, 0);
  assert.ok(Math.abs(vToque) < CONFIG_VOO.descidaToque + 0.3);
});

test("voo: deslizar tira só a componente que entra na parede", () => {
  const voo = criarFisicaVoo();
  voo.colocar({ x: 0, y: 30, z: 0 }, 0);
  Object.assign(voo.estado.velocidade, { x: 5, y: 0, z: 10 });
  voo.deslizar({ x: 0, y: 0, z: -1 });
  assert.deepEqual(voo.estado.velocidade, { x: 5, y: 0, z: 0 });
  voo.deslizar({ x: 1, y: 0, z: 0 });
  assert.deepEqual(voo.estado.velocidade, { x: 5, y: 0, z: 0 });
});

test("tetoDoPerfil: interpola e segura as pontas", () => {
  const teto = tetoDoPerfil([
    [30, 70],
    [52, 92],
    [158, 92],
    [180, 70],
  ]);
  assert.equal(teto(0), 70);
  assert.equal(teto(41), 81);
  assert.equal(teto(100), 92);
  assert.equal(teto(169), 81);
  assert.equal(teto(400), 70);
});

test("voo: pouso na vaga centraliza, vira para o rumo dela e só desce alinhada", () => {
  const voo = criarFisicaVoo();
  const vaga = { x: 28, z: 92, rumo: 0 };
  voo.colocar({ x: 38, y: 12, z: 84 }, 2.2);
  voo.estado.velocidade.x = 8;
  let tocou = null;
  let tempo = 0;
  rodar(voo, 20, { pousar: true, vaga, mover: { x: 1, y: 1 } }, { chao: 0.3, volume: VOLUME }, (e, s) => {
    tempo += DT;
    const desvio = Math.hypot(e.posicao.x - vaga.x, e.posicao.z - vaga.z);
    if (s.altura < 4 && !tocou) assert.ok(desvio < 1.5, `baixa demais longe do centro (${desvio.toFixed(2)} m)`);
    if (s.noChao && !tocou) tocou = { desvio, rumo: Math.abs(Math.atan2(Math.sin(e.rumo - vaga.rumo), Math.cos(e.rumo - vaga.rumo))), tempo };
  });
  assert.ok(tocou, "não tocou o deque");
  assert.ok(tocou.desvio < 0.3, `tocou a ${tocou.desvio.toFixed(2)} m do centro`);
  assert.ok(tocou.rumo < 0.1, `tocou com rumo errado (${tocou.rumo.toFixed(2)} rad)`);
  assert.ok(tocou.tempo < 15, `demorou ${tocou.tempo.toFixed(1)} s`);
});
