import test from "node:test";
import assert from "node:assert/strict";
import { GALERIA, PLATAFORMA, centroBaia } from "./medidas-galeria.js";
import { VOO, criarVoo } from "./voo-chegada.js";

const voo = criarVoo();
const DT = 1 / 60;

function amostras() {
  const lista = [];
  for (let t = 0; t <= voo.duracao + 1e-9; t += DT) lista.push({ t, ...voo.pose(t) });
  return lista;
}
const quadros = amostras();

test("voo: contínuo (sem saltos entre quadros) e terminando parado no ponto de pairar", () => {
  for (let i = 1; i < quadros.length; i += 1) {
    const passo = quadros[i].posicao.distanceTo(quadros[i - 1].posicao);
    const limite = Math.max(quadros[i].velocidade.length(), quadros[i - 1].velocidade.length()) * DT * 1.2 + 1e-3;
    assert.ok(passo <= limite, `salto de ${passo.toFixed(3)} m em t=${quadros[i].t.toFixed(2)}`);
  }
  const fim = voo.pose(voo.duracao);
  assert.ok(fim.posicao.distanceTo({ x: VOO.pairar[0], y: VOO.pairar[1], z: VOO.pairar[2] }) < 1e-6);
  assert.ok(fim.velocidade.length() < 1e-6);
  // Chega de nariz para o fundo (−z): a pirueta depois vira para o cânion.
  assert.ok(Math.abs(Math.abs(fim.rumo) - Math.PI) < 0.05);
  assert.ok(Math.abs(fim.inclinacao) < 0.02);
});

test("voo: nunca abaixo do piso e, dentro da galeria, sempre sob a verga", () => {
  const vergaBaixo = GALERIA.pe - GALERIA.verga.altura;
  for (const q of quadros) {
    assert.ok(q.posicao.y > PLATAFORMA.topo + 4, `baixo demais em t=${q.t.toFixed(2)}`);
    if (q.posicao.z < GALERIA.frente + 4) assert.ok(q.posicao.y + 6 < vergaBaixo, `raspa na verga em t=${q.t.toFixed(2)}`);
  }
});

test("voo: atravessa a abertura longe das pernas dos pórticos da baía 7", () => {
  const xc = centroBaia(GALERIA.baiaEstrela);
  const meio = GALERIA.largura / 2 - GALERIA.portico.largura / 2;
  const folga = 12;
  let cruzou = false;
  for (const q of quadros) {
    if (q.posicao.z > GALERIA.frente - GALERIA.portico.espessura - 2 && q.posicao.z < GALERIA.frente + 2) {
      cruzou = true;
      assert.ok(Math.abs(q.posicao.x - xc) < meio - folga, `perto do pórtico em x=${q.posicao.x.toFixed(1)}`);
    }
  }
  assert.ok(cruzou);
});

test("voo: inclina para dentro das curvas, com limite", () => {
  let maxima = 0;
  for (const q of quadros) {
    assert.ok(Math.abs(q.inclinacao) <= VOO.inclinacaoMaxima + 1e-9);
    maxima = Math.max(maxima, Math.abs(q.inclinacao));
  }
  assert.ok(maxima > 0.15, `inclinação máxima ${maxima.toFixed(3)}`);
  // A entrada na baía é uma curva para a direita (de oeste para norte): asa direita baixa.
  const curva = quadros.filter((q) => q.posicao.x > 60 && q.posicao.x < 300);
  assert.ok(curva.some((q) => q.inclinacao > 0.1));
});

test("voo: atitude suave, sem trancos de um quadro para o outro", () => {
  for (let i = 1; i < quadros.length; i += 1) {
    const di = Math.abs(quadros[i].inclinacao - quadros[i - 1].inclinacao);
    const da = Math.abs(quadros[i].arfagem - quadros[i - 1].arfagem);
    // Rolagem até ~1 rad/s (curva fechada na entrada da baía); tranco seria dezenas de rad/s.
    assert.ok(di < 1 * DT, `inclinação pulou ${di.toFixed(4)} rad em t=${quadros[i].t.toFixed(2)}`);
    assert.ok(da < 0.6 * DT, `arfagem pulou ${da.toFixed(4)} rad em t=${quadros[i].t.toFixed(2)}`);
  }
});

test("voo: aceleração confere com a derivada da velocidade (alimenta as nacelas)", () => {
  const h = 0.02;
  for (const t of [3, 8, 13, 17, 20]) {
    const a = voo.pose(t).aceleracao;
    const dv = voo.pose(t + h).velocidade.sub(voo.pose(t - h).velocidade).divideScalar(2 * h);
    assert.ok(a.distanceTo(dv) < Math.max(1.5, dv.length() * 0.15), `t=${t}: ${a.toArray()} vs ${dv.toArray()}`);
  }
});

test("voo: começa longe, no cânion, fora da galeria", () => {
  const inicio = voo.pose(0).posicao;
  assert.ok(inicio.z > GALERIA.frente + 60 && inicio.x > 1000);
  assert.ok(voo.pose(0).velocidade.length() > 60);
});
