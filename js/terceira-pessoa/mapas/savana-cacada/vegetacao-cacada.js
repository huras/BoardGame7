import * as THREE from "three";
import { geometriaAcacia, geometriaArbusto, geometriaCruzada, geometriaTufo } from "../../menus/comum/geometria-savana.js";
import { criarRuido, criarSorteio, suave } from "../../menus/comum/ruido.js";
import { ACACIAS, MOITAS, espalharAcacias, espalharArbustos } from "../../menus/savana-amanhecer/layout/layout-amanhecer.js";
import { criarMaterialFolhagem } from "../../menus/savana-amanhecer/materiais/materiais.js";
import { PALETA } from "../../menus/savana-amanhecer/materiais/paleta.js";
import { geometriaArvoreta, geometriaFlor } from "../../menus/savana-amanhecer/vegetacao/geometria.js";
import { instanciar } from "../../menus/savana-amanhecer/vegetacao/vegetacao.js";
import { ACACIAS_LONGE, ACACIAS_PERTO, ARBUSTOS, AREA, DENSIDADE, alturaTerreno, margemRio } from "./layout-cacada.js";

const BLOCO = 24;
const ALCANCE_CAPIM = 70;

/** Acácias, arbustos e capim da área de caça e do entorno. */
export function criarVegetacaoCacada({ grupo: pai, atmosfera, materiais }) {
  const grupo = new THREE.Group();
  grupo.name = "savana-cacada:vegetacao";
  pai.add(grupo);
  const disposaveis = [];
  const guardar = (o) => (disposaveis.push(o), o);
  const add = (o) => (grupo.add(o), guardar(o));
  const { folhas, tronco, casca, profFolhas, texturas } = materiais;

  const plantar = (g, a, escala, giro, matTronco) => {
    const t = new THREE.Mesh(guardar(g.tronco), matTronco);
    const f = new THREE.Mesh(guardar(g.folhas), folhas);
    f.customDepthMaterial = profFolhas;
    for (const m of [t, f]) {
      m.position.set(a.x, a.y, a.z);
      m.scale.setScalar(escala);
      m.rotation.y = giro;
      m.castShadow = m.receiveShadow = true;
      grupo.add(m);
    }
  };
  ACACIAS.forEach((a, i) => {
    plantar(geometriaAcacia({ semente: 300 + i * 17, largura: i < 2 ? 7.5 : 6.5, cartoes: i < 2 ? 900 : 350, galhos: i < 2 ? 8 : 6, detalhe: i < 2 ? 2 : 1 }), a, a.altura / 10, i * 1.3, i < 2 ? casca : tronco);
  });
  MOITAS.forEach((a, i) => plantar(geometriaArvoreta({ semente: 40 + i, cartoes: 160 }), a, a.altura, i * 2.1, tronco));

  /* Espelha uma segunda leva para trás do mirante, onde o menu não planta nada. */
  const espelhar = (lista) => lista.map((a) => ({ ...a, z: -a.z, y: alturaTerreno(a.x, -a.z) }));
  const fundo = espalharAcacias({ densidade: DENSIDADE * 0.6, semente: 1411 });
  const meio = [...ACACIAS_PERTO, ...espelhar(fundo.meio)];
  const longe = [...ACACIAS_LONGE, ...espelhar(fundo.longe)];
  const perto = [...ACACIAS_PERTO];
  const resto = meio.slice(perto.length);

  const gPerto = geometriaAcacia({ semente: 77, largura: 6.5, cartoes: 180, galhos: 6, detalhe: 1 });
  const escalaAcacia = (a) => ({ escala: a.altura / 10 });
  add(instanciar(guardar(gPerto.tronco), tronco, perto, escalaAcacia, { sombra: true, nome: "acacias-tronco" }));
  add(instanciar(guardar(gPerto.folhas), folhas, perto, escalaAcacia, { sombra: true, profundidade: profFolhas, nome: "acacias" }));
  add(instanciar(gPerto.tronco, tronco, resto, escalaAcacia, { nome: "acacias-fundo-tronco" }));
  add(instanciar(gPerto.folhas, folhas, resto, escalaAcacia, { nome: "acacias-fundo" }));

  /* Laterais fora do leque do menu. */
  const s = criarSorteio(2101);
  const ruido = criarRuido(2107);
  for (let i = 0; i < 160; i += 1) {
    const a = (s() < 0.5 ? -1 : 1) * (1.15 + s() * 0.85);
    const d = 250 + s() * 900;
    const x = Math.sin(a) * d;
    const z = -Math.cos(a) * d;
    longe.push({ x, y: alturaTerreno(x, z), z, altura: 5 + s() * 6, giro: s() * Math.PI * 2, tom: s() });
  }
  const matImp = guardar(criarMaterialFolhagem(atmosfera, { chave: "impostor", mapa: texturas.impostor, recorte: 0.35, translucidez: 0.6 }));
  add(instanciar(guardar(geometriaCruzada({ largura: 1.5, altura: 1.15, peso: 0.3 })), matImp, longe, (a) => ({ escala: a.altura }), { nome: "acacias-longe" }));

  const arbustos = [...ARBUSTOS, ...espelhar(espalharArbustos({ densidade: DENSIDADE * 0.5, semente: 1413 }))];
  for (let i = 0; i < 160; i += 1) {
    const x = AREA.x0 - 30 + s() * (AREA.x1 - AREA.x0 + 60);
    const z = AREA.z0 - 30 + s() * (AREA.z1 - AREA.z0 + 60);
    const raio = 0.7 + s() * 1.1;
    const giro = s() * Math.PI * 2;
    const tom = s();
    if (margemRio(x, z) > raio + 2) arbustos.push({ x, y: alturaTerreno(x, z), z, raio, giro, tom });
  }
  add(instanciar(guardar(geometriaArbusto({ semente: 9, cartoes: 40 })), folhas, arbustos, (a) => ({ escala: Math.min(a.raio, 2.6), afundar: a.raio * 0.1 }), { nome: "arbustos" }));

  /* Capim em blocos que só aparecem perto da câmera. */
  const matCartao = guardar(criarMaterialFolhagem(atmosfera, { chave: "capim", mapa: texturas.capim, cor: 0x9a8a50, recorte: 0.3, translucidez: 0.9 }));
  const matTufo = guardar(criarMaterialFolhagem(atmosfera, { chave: "tufo", cor: 0x6a6036, translucidez: 0.7 }));
  const matFlor = guardar(criarMaterialFolhagem(atmosfera, { chave: "flor", cor: PALETA.flor, translucidez: 0.8 }));
  const gCartao = guardar(geometriaCruzada({ largura: 1.6, altura: 1 }));
  const gTufo = guardar(geometriaTufo({ semente: 5, laminas: 5 }));
  const gFlor = guardar(geometriaFlor({ semente: 3 }));
  const blocos = [];
  for (let bx = AREA.x0 - BLOCO; bx < AREA.x1 + BLOCO; bx += BLOCO) {
    for (let bz = AREA.z0 - BLOCO; bz < AREA.z1 + BLOCO; bz += BLOCO) {
      const capim = [];
      const flores = [];
      for (let i = 0; i < 750; i += 1) {
        const x = bx + s() * BLOCO;
        const z = bz + s() * BLOCO;
        const r = s();
        const giro = s() * Math.PI * 2;
        const moita = suave(-0.2, 0.2, ruido.fbm(x * 0.08, z * 0.08, 2));
        if (r > 0.35 + moita * 0.65 || margemRio(x, z) < 1.2) continue;
        const y = alturaTerreno(x, z) - 0.03;
        capim.push({ x, y, z, altura: 0.22 + moita * 0.22 + s() * 0.14, giro, tom: Math.min(1, moita * 0.7 + s() * 0.3) });
        if (i % 70 === 0) flores.push({ x, y, z, altura: 0.55 + s() * 0.2, giro, tom: s() });
      }
      if (!capim.length) continue;
      const b = new THREE.Group();
      const cartoes = guardar(instanciar(gCartao, matCartao, capim.filter((_, i) => i % 2 === 0), (a) => ({ escala: a.altura * 1.4, altura: a.altura * 1.2 })));
      const tufos = guardar(instanciar(gTufo, matTufo, capim, (a) => ({ escala: a.altura * 1.6, altura: a.altura })));
      b.add(cartoes, tufos);
      if (flores.length) b.add(guardar(instanciar(gFlor, matFlor, flores, (a) => ({ escala: a.altura }))));
      b.visible = false;
      grupo.add(b);
      blocos.push({ b, tufos, x: bx + BLOCO / 2, z: bz + BLOCO / 2 });
    }
  }

  return {
    /** Esconde o capim para a foto do mapa. */
    semCapim() {
      const antes = blocos.map((b) => b.b.visible);
      for (const b of blocos) b.b.visible = false;
      return () => blocos.forEach((b, i) => (b.b.visible = antes[i]));
    },
    seguir(p) {
      for (const b of blocos) {
        const d2 = (b.x - p.x) ** 2 + (b.z - p.z) ** 2;
        b.b.visible = d2 < ALCANCE_CAPIM ** 2;
        b.tufos.visible = d2 < 30 ** 2;
      }
    },
    liberar() {
      grupo.removeFromParent();
      for (const d of disposaveis) d.dispose();
    },
  };
}
