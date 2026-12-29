import assert from "node:assert/strict";
import test from "node:test";

function contextoFalso() {
  const noop = () => {};
  return {
    fillRect: noop,
    clearRect: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    bezierCurveTo: noop,
    arc: noop,
    ellipse: noop,
    fill: noop,
    stroke: noop,
    save: noop,
    restore: noop,
    translate: noop,
    scale: noop,
    rotate: noop,
    clip: noop,
    drawImage: noop,
    fillText: noop,
    measureText: () => ({ width: 0 }),
    createLinearGradient: () => ({ addColorStop: noop }),
    createRadialGradient: () => ({ addColorStop: noop }),
    getImageData: () => ({ data: new Uint8ClampedArray(4) }),
    putImageData: noop,
    setTransform: noop,
  };
}

if (!globalThis.document) {
  globalThis.document = {
    createElement(tag) {
      if (tag === "canvas") {
        const canvas = { width: 0, height: 0, getContext: () => contextoFalso() };
        return canvas;
      }
      return { style: {}, appendChild() {}, setAttribute() {} };
    },
  };
}

const { criarPrincesa } = await import("./malha-princesa.js");

const JUNTAS = ["Hips", "Spine", "Spine1", "Spine2", "Neck", "Head", "LeftArm", "RightArm", "LeftUpLeg", "RightUpLeg", "LeftLeg", "RightLeg"];

test("a princesa mantém as juntas do Mixamo e as peças principais", () => {
  const princesa = criarPrincesa();
  for (const nome of JUNTAS) assert.ok(princesa.articulacoes[nome], nome);
  assert.equal(princesa.grupo.name, "princesa");
  assert.equal(princesa.seios.lados.length, 0);
  assert.equal(princesa.gluteos.lados.length, 0);
  assert.ok(princesa.cabelo);
  const nomes = [];
  princesa.grupo.traverse((o) => {
    if (o.name) nomes.push(o.name);
  });
  assert.ok(nomes.includes("top-bronze"));
  assert.ok(nomes.includes("calca"));
  assert.ok(nomes.includes("ombreira"));
  assert.ok(nomes.includes("pano-lateral"));
  assert.ok(nomes.includes("cabelo-princesa"));
  assert.equal(nomes.filter((n) => n === "ombreira").length, 1);
  assert.equal(princesa.grupo.getObjectByName("ombreira").parent, princesa.articulacoes.LeftArm);
});

test("a calça da princesa é uma malha só que acompanha as pernas", () => {
  const princesa = criarPrincesa();
  const calcas = [];
  princesa.grupo.traverse((o) => {
    if (o.name === "calca") calcas.push(o);
  });
  assert.equal(calcas.length, 1);
  const [calca] = calcas;
  assert.ok(calca.isSkinnedMesh);

  const { position, skinWeight } = calca.geometry.attributes;
  let barra = -1;
  let cintura = -1;
  for (let i = 0; i < position.count; i += 1) {
    const soma = skinWeight.getX(i) + skinWeight.getY(i) + skinWeight.getZ(i) + skinWeight.getW(i);
    assert.ok(Math.abs(soma - 1) < 1e-4, `pesos do vértice ${i}`);
    if (barra < 0 && position.getX(i) > 0.05 && position.getY(i) < 0.12) barra = i;
    if (cintura < 0 && position.getY(i) > 0.98) cintura = i;
  }
  assert.ok(barra >= 0 && cintura >= 0);

  const antes = calca.getVertexPosition(barra, calca.position.clone());
  const cinturaAntes = calca.getVertexPosition(cintura, calca.position.clone());
  princesa.articulacoes.LeftUpLeg.rotation.x = -0.6;
  princesa.grupo.updateMatrixWorld(true);
  calca.skeleton.update();
  const depois = calca.getVertexPosition(barra, calca.position.clone());
  const cinturaDepois = calca.getVertexPosition(cintura, calca.position.clone());
  assert.ok(depois.z - antes.z > 0.2);
  assert.ok(cinturaDepois.distanceTo(cinturaAntes) < 1e-4);
});

test("o cinto da princesa desce em V na frente e divide o esqueleto com a calça", () => {
  const princesa = criarPrincesa();
  const calca = princesa.grupo.getObjectByName("calca");
  const cinto = princesa.grupo.getObjectByName("cinto-v");
  assert.equal(cinto.skeleton, calca.skeleton);

  const { position } = cinto.geometry.attributes;
  let frente = -Infinity;
  let lado = -Infinity;
  for (let i = 0; i < position.count; i += 1) {
    const x = Math.abs(position.getX(i));
    const y = position.getY(i);
    if (x < 0.005 && position.getZ(i) > 0) frente = Math.max(frente, y);
    if (x > 0.1) lado = Math.max(lado, y);
  }
  assert.ok(lado - frente > 0.1);
});

test("o corpo da princesa liga tronco, braços, mãos, pernas e pés numa malha contínua", () => {
  const princesa = criarPrincesa();
  const corpo = princesa.grupo.getObjectByName("corpo-princesa");
  assert.ok(corpo.isSkinnedMesh);
  for (const membro of ["LeftArm", "LeftUpLeg", "RightUpLeg"]) {
    princesa.articulacoes[membro].traverse((o) => {
      if (o.isMesh && o.material === princesa.materialPele) assert.equal(o.visible, false);
    });
  }

  const { skinIndex, skinWeight } = corpo.geometry.attributes;
  const idx = corpo.geometry.index.array;
  const arestas = new Set();
  for (let i = 0; i < idx.length; i += 3) {
    for (let k = 0; k < 3; k += 1) {
      const chave = `${idx[i + k]}_${idx[i + ((k + 1) % 3)]}`;
      assert.ok(!arestas.has(chave), "faces com o mesmo sentido");
      arestas.add(chave);
    }
  }
  for (const chave of arestas) {
    const [a, b] = chave.split("_");
    assert.ok(arestas.has(`${b}_${a}`), "malha fechada");
  }

  const mao = corpo.skeleton.bones.findIndex((o) => o.name === "CorpoLeftHand");
  const pe = corpo.skeleton.bones.findIndex((o) => o.name === "CorpoLeftFoot");
  let vertice = -1;
  let verticePe = -1;
  for (let i = 0; i < skinWeight.count; i += 1) {
    const soma = skinWeight.getX(i) + skinWeight.getY(i) + skinWeight.getZ(i) + skinWeight.getW(i);
    assert.ok(Math.abs(soma - 1) < 1e-4, `pesos do vértice ${i}`);
    if (vertice < 0 && skinIndex.getX(i) === mao && skinWeight.getX(i) > 0.99) vertice = i;
    if (verticePe < 0 && skinIndex.getX(i) === pe && skinWeight.getX(i) > 0.99) verticePe = i;
  }
  assert.ok(vertice >= 0 && verticePe >= 0);
  const antes = corpo.getVertexPosition(vertice, corpo.position.clone());
  const peAntes = corpo.getVertexPosition(verticePe, corpo.position.clone());
  princesa.articulacoes.LeftArm.rotation.z = 1.4;
  princesa.articulacoes.LeftUpLeg.rotation.x = -0.6;
  princesa.grupo.updateMatrixWorld(true);
  corpo.skeleton.update();
  const depois = corpo.getVertexPosition(vertice, corpo.position.clone());
  const peDepois = corpo.getVertexPosition(verticePe, corpo.position.clone());
  assert.ok(depois.y - antes.y > 0.2);
  assert.ok(peDepois.z - peAntes.z > 0.2);
});

test("tirar a armadura e a calça mostra o corpo por baixo", () => {
  const princesa = criarPrincesa();
  const corpo = princesa.grupo.getObjectByName("corpo-princesa");
  const forma = (nome) => corpo.morphTargetInfluences[corpo.morphTargetDictionary[nome]];
  princesa.pecas["tiara-dourada"](false);
  princesa.pecas["armadura-bronze"](false);
  princesa.pecas["calca-branca"](false);
  for (const nome of ["tiara", "gema-tiara", "top-bronze", "ombreira", "calca", "cinto-v", "pano-lateral"]) {
    assert.equal(princesa.grupo.getObjectByName(nome).visible, false, nome);
  }
  assert.equal(forma("semTop"), 1);
  assert.equal(forma("semCalca"), 1);
  const { position, normal, color } = corpo.geometry.morphAttributes;
  for (const lista of [position, normal, color]) {
    assert.equal(lista.length, 2);
    for (const alvo of lista) assert.ok(alvo.array.every(Number.isFinite), alvo.name);
  }
  for (const alvo of color) assert.ok(alvo.array.some((v) => v < 0), `pigmentação de ${alvo.name}`);
  princesa.pecas["armadura-bronze"](true);
  princesa.pecas["calca-branca"](true);
  assert.equal(princesa.grupo.getObjectByName("top-bronze").visible, true);
  assert.equal(forma("semTop"), 0);
  assert.equal(forma("semCalca"), 0);
});
