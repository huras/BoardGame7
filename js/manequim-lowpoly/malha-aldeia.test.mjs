import assert from "node:assert/strict";
import test from "node:test";

function contextoFalso() {
  const noop = () => {};
  return new Proxy(
    {
      measureText: () => ({ width: 0 }),
      createLinearGradient: () => ({ addColorStop: noop }),
      createRadialGradient: () => ({ addColorStop: noop }),
      getImageData: () => ({ data: new Uint8ClampedArray(4) }),
    },
    { get: (alvo, chave) => alvo[chave] ?? noop },
  );
}

globalThis.Path2D ??= class {
  constructor() {
    return new Proxy(this, { get: () => () => {} });
  }
};

if (!globalThis.document) {
  globalThis.document = {
    createElement(tag) {
      if (tag === "canvas") return { width: 0, height: 0, getContext: () => contextoFalso() };
      return { style: {}, appendChild() {}, setAttribute() {} };
    },
  };
}

const { criarAyla, criarLira, criarSera } = await import("./malha-aldeia.js");
const { criarInventario } = await import("../terceira-pessoa/inventario/inventario.js");
const { CORPOS } = await import("../terceira-pessoa/corpos.js");
const { ITENS } = await import("../terceira-pessoa/inventario/itens.js");

const MULHERES = [
  ["ayla", "Ayla", criarAyla, "ondas"],
  ["sera", "Sera", criarSera, "cheio"],
  ["lira", "Lira", criarLira, "cachos"],
];

test("as três mulheres da aldeia são corpos selecionáveis", () => {
  for (const [id, rotulo] of MULHERES) assert.equal(CORPOS[id].rotulo, rotulo);
});

test("cada mulher veste o traje de pelo e o cabelo do seu estilo", () => {
  const roupas = ["top-aldeia", "tanga-aldeia", "colar-aldeia", "braceletes-aldeia"];
  for (const id of roupas) assert.ok(ITENS[id], id);
  for (const [id, , criar, estilo] of MULHERES) {
    const mulher = criar();
    const { grupo } = mulher;
    assert.equal(grupo.name, id);
    assert.equal(grupo.getObjectByName("corpo-princesa").userData.porte, "aldeia");
    assert.ok(grupo.getObjectByName(`cabelo-aldeia-${estilo}`), estilo);
    let mechasCoroa = 0;
    grupo.traverse((o) => {
      if (!o.isSkinnedMesh || !o.name.startsWith("cabelo-aldeia")) return;
      o.geometry.computeBoundingBox();
      if (o.geometry.boundingBox.max.y > 1.62) mechasCoroa += 1;
    });
    assert.equal(mechasCoroa, 1, `${id} mechas nascem na coroa`);
    const traje = [];
    grupo.traverse((o) => {
      if (o.isSkinnedMesh && roupas.some((i) => o.name.startsWith(`${i}-`))) traje.push(o);
    });
    for (const i of roupas) assert.ok(traje.some((m) => m.name.startsWith(`${i}-`)), `${id} ${i}`);
    for (const malha of traje) {
      const { position, skinWeight, skinIndex } = malha.geometry.attributes;
      assert.ok(position.count > 8 && position.array.every(Number.isFinite), malha.name);
      const ossos = malha.skeleton.bones.length;
      for (let v = 0; v < skinWeight.count; v += 1) {
        const soma = skinWeight.getX(v) + skinWeight.getY(v) + skinWeight.getZ(v) + skinWeight.getW(v);
        assert.ok(Math.abs(soma - 1) < 1e-3, `${malha.name}: pesos`);
        assert.ok(skinIndex.getX(v) < ossos, `${malha.name}: osso`);
      }
    }
    for (let i = 0; i < 4; i += 1) for (const f of mulher.fisicas) f.atualizar(1 / 30);
    const inv = criarInventario(mulher.pecas);
    assert.deepEqual(Object.values(inv.equipados).filter(Boolean).sort(), Object.keys(mulher.pecas).sort());
    const corpoPele = grupo.getObjectByName("corpo-princesa");
    const usadosDecote = new Set(corpoPele.geometry.index.array);
    const posDecote = corpoPele.geometry.attributes.position;
    let decote = 0;
    let decotePresente = 0;
    for (let i = 0; i < posDecote.count; i += 1) {
      if (Math.abs(posDecote.getX(i)) > 0.04 || posDecote.getY(i) < 1.19 || posDecote.getY(i) > 1.26 || posDecote.getZ(i) < 0.08) continue;
      decote += 1;
      if (usadosDecote.has(i)) decotePresente += 1;
    }
    assert.ok(decote > 30 && decotePresente === decote, `${id} pele do decote continua fechada`);
    const lateral = grupo.getObjectByName("tanga-aldeia-peloClaro");
    const posLateral = lateral.geometry.attributes.position;
    const pesoLateral = lateral.geometry.attributes.skinWeight;
    const indiceLateral = lateral.geometry.attributes.skinIndex;
    let coxaPecas = 0;
    let coxaSegue = 0;
    for (let i = 0; i < posLateral.count; i += 1) {
      if (posLateral.getY(i) > 0.68) continue;
      const lado = posLateral.getX(i) >= 0 ? "LeftUpLeg" : "RightUpLeg";
      let coxa = 0;
      for (let k = 0; k < 4; k += 1) {
        if (lateral.skeleton.bones[indiceLateral.getComponent(i, k)].name.endsWith(lado)) coxa += pesoLateral.getComponent(i, k);
      }
      coxaPecas += 1;
      if (coxa > 0.85) coxaSegue += 1;
    }
    assert.ok(coxaPecas > 20 && coxaSegue === coxaPecas, `${id} aba lateral acompanha a coxa`);
    const usados = () => new Set(corpoPele.geometry.index.array);
    const contar = (pred) => {
      const dentro = usados();
      const pos = corpoPele.geometry.attributes.position;
      const skinIndex = corpoPele.geometry.attributes.skinIndex;
      const skinWeight = corpoPele.geometry.attributes.skinWeight;
      const ossos = corpoPele.skeleton.bones;
      let total = 0;
      let presentes = 0;
      for (let i = 0; i < pos.count; i += 1) {
        let peso = 0;
        for (let k = 0; k < 4; k += 1) {
          if (pred.osso.test(ossos[skinIndex.getComponent(i, k)].name)) peso += skinWeight.getComponent(i, k);
        }
        if (peso < 0.45 || !pred.onde(pos, i)) continue;
        total += 1;
        if (dentro.has(i)) presentes += 1;
      }
      return { total, presentes };
    };
    const maos = contar({ osso: /Hand/, onde: () => true });
    const coxaExterna = contar({
      osso: /UpLeg/,
      onde: (pos, i) => pos.getY(i) > 0.66 && pos.getY(i) < 0.8 && Math.hypot(pos.getX(i), pos.getZ(i)) > 0.14,
    });
    const coxaInterna = contar({
      osso: /UpLeg/,
      onde: (pos, i) => pos.getY(i) > 0.7 && pos.getY(i) < 0.84 && Math.abs(pos.getX(i)) < 0.06,
    });
    const sobSeio = contar({
      osso: /Spine/,
      onde: (pos, i) => {
        const n = corpoPele.geometry.attributes.normal;
        return pos.getY(i) > 1.1 && pos.getY(i) < 1.2 && pos.getZ(i) > 0.05 && n.getY(i) < -0.15;
      },
    });
    const coresCabelo = [];
    grupo.traverse((o) => {
      if (o.isMesh && o.name.startsWith("cabelo-aldeia") && o.geometry.attributes.color) {
        const c = o.geometry.attributes.color;
        coresCabelo.push([c.getX(0), c.getY(0), c.getZ(0)]);
      }
    });
    inv.desequipar("pernas");
    const maosSem = contar({ osso: /Hand/, onde: () => true });
    const coxaSem = contar({
      osso: /UpLeg/,
      onde: (pos, i) => pos.getY(i) > 0.66 && pos.getY(i) < 0.8 && Math.hypot(pos.getX(i), pos.getZ(i)) > 0.14,
    });
    const coxaInternaSem = contar({
      osso: /UpLeg/,
      onde: (pos, i) => pos.getY(i) > 0.7 && pos.getY(i) < 0.84 && Math.abs(pos.getX(i)) < 0.06,
    });
    inv.desequipar("torso");
    const sobSeioSem = contar({
      osso: /Spine/,
      onde: (pos, i) => {
        const n = corpoPele.geometry.attributes.normal;
        return pos.getY(i) > 1.1 && pos.getY(i) < 1.2 && pos.getZ(i) > 0.05 && n.getY(i) < -0.15;
      },
    });
    assert.ok(maos.total > 100 && maos.presentes === maosSem.presentes, `${id} mãos com a tanga`);
    assert.ok(coxaExterna.total > 20 && coxaExterna.presentes === coxaSem.presentes, `${id} coxa externa com a tanga`);
    assert.ok(coxaInterna.total > 20 && coxaInterna.presentes === coxaInternaSem.presentes, `${id} coxa interna com a tanga`);
    assert.ok(sobSeio.total > 20 && sobSeio.presentes === sobSeioSem.presentes, `${id} parte de baixo do seio`);
    assert.ok(coresCabelo.length >= 2 && coresCabelo.every((c) => coresCabelo[0].every((v, k) => Math.abs(v - c[k]) < 0.02)), `${id} cor do cabelo`);
    inv.equipar(inv.mochila.indexOf("tanga-aldeia"));
    inv.equipar(inv.mochila.indexOf("top-aldeia"));
    for (const encaixe of Object.keys(inv.equipados)) inv.desequipar(encaixe);
    assert.ok(traje.every((m) => !m.visible));
    for (const d of mulher.disposaveis) d.dispose();
  }
});
