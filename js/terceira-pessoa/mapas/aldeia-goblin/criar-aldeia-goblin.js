/** Aldeia goblin: clareira de terra ao entardecer, com as sete goblins em fila. */
import * as THREE from "three";
import { criarConstrutor } from "../../menus/comum/construtor.js";
import { geometriaAcacia, geometriaArbusto, geometriaTufo } from "../../menus/comum/geometria-savana.js";
import { criarSorteio } from "../../menus/comum/ruido.js";
import { criarTexturaAcacia, criarTexturaCapim, criarTexturaSolo } from "../../menus/comum/texturas-savana.js";
import { matriz, parede, telhado, vara } from "../../menus/baoba-noturno/aldeia/pecas.js";

import { plantaDeCaixas } from "../../hud/minimapa/geometria-minimapa.js";
import { criarFogoAldeia } from "./fogo-aldeia.js";

export const PONTO_INICIAL = [0, 0, 8];
export const VITRINE = {
  centro: [0, 0, -1.5],
  espaco: 2.15,
  rumo: 0,
  corpos: ["brekka", "brika", "chefe-goblin", "rikka", "sarni", "vexa", "korba"],
  alturaEtiqueta: 2.08,
};

const RAIO = 14;
const COR_CEU = 0xe8a060;

/**
 * @param {Awaited<ReturnType<typeof import("../../fisica-personagem.js").criarFisicaPersonagem>>} fisica
 * @param {import("../../cenario.js").ContextoCenario} contexto
 */
export function criarAldeiaGoblin(fisica, contexto) {
  const grupo = new THREE.Group();
  grupo.name = "aldeia-goblin";
  const disposaveis = [];
  const colisores = [];
  const guardar = (d) => (disposaveis.push(d), d);
  const sorteio = criarSorteio(91);
  const colidir = (centro, meias) => colisores.push(fisica.adicionarCaixa(
    { x: centro[0], y: centro[1], z: centro[2] },
    { x: meias[0], y: meias[1], z: meias[2] },
  ));

  const solo = criarTexturaSolo(128);
  guardar(solo.dados);
  guardar(solo.normal);
  solo.dados.repeat.set(18, 18);
  solo.normal.repeat.set(18, 18);

  const chao = new THREE.Mesh(
    guardar(new THREE.CircleGeometry(42, 48).rotateX(-Math.PI / 2)),
    guardar(new THREE.MeshStandardMaterial({ map: solo.dados, normalMap: solo.normal, color: 0xc4a06a, roughness: 0.95 })),
  );
  chao.position.y = -0.003;
  chao.receiveShadow = true;
  grupo.add(chao);
  colidir([0, -0.5, 0], [42, 0.5, 42]);

  const terra = new THREE.Mesh(
    guardar(new THREE.CircleGeometry(RAIO - 0.4, 40).rotateX(-Math.PI / 2)),
    guardar(new THREE.MeshStandardMaterial({ map: solo.dados, color: 0x8a6238, roughness: 1 })),
  );
  terra.position.y = 0;
  terra.receiveShadow = true;
  grupo.add(terra);

  /* Paliçada com vão no portão, do lado de onde a jogadora chega. */
  const madeira = guardar(new THREE.MeshStandardMaterial({ color: 0x6b4a30, roughness: 0.86 }));
  const estacas = criarConstrutor();
  const postes = 46;
  for (let i = 0; i < postes; i += 1) {
    const a = (i / postes) * Math.PI * 2;
    const noPortao = Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < 0.22;
    if (noPortao) continue;
    const x = Math.sin(a) * RAIO;
    const z = Math.cos(a) * RAIO;
    const h = 2.3 + sorteio() * 0.35;
    vara(estacas, [x, -0.1, z], [x + (sorteio() - 0.5) * 0.05, h, z], 0.09, 0.05, 5, 0.8 + sorteio() * 0.3);
    colidir([x, h / 2, z], [0.16, h / 2, 0.16]);
  }
  const palicada = new THREE.Mesh(guardar(estacas.geometria()), madeira);
  palicada.castShadow = true;
  palicada.receiveShadow = true;
  grupo.add(palicada);

  const portao = new THREE.Group();
  portao.name = "portao";
  for (const s of [-1, 1]) {
    const poste = new THREE.Mesh(guardar(new THREE.CylinderGeometry(0.14, 0.16, 2.8, 6)), madeira);
    poste.position.set(s * 1.7, 1.4, RAIO);
    poste.castShadow = true;
    portao.add(poste);
    colidir([s * 1.7, 1.4, RAIO], [0.18, 1.4, 0.18]);
  }
  const viga = new THREE.Mesh(guardar(new THREE.BoxGeometry(3.7, 0.16, 0.16)), madeira);
  viga.position.set(0, 2.7, RAIO);
  portao.add(viga);
  grupo.add(portao);

  /* Cabanas de barro e palha. */
  const barro = criarConstrutor();
  const palha = criarConstrutor();
  const casas = [
    { x: -8.2, z: 4.5, r: 2.1, h: 2.2, giro: 0.4, s: 1 },
    { x: 8.4, z: 3.8, r: 2.0, h: 2.1, giro: -0.5, s: 2 },
    { x: -7.6, z: -6.5, r: 2.2, h: 2.3, giro: 2.4, s: 3 },
    { x: 7.8, z: -6.2, r: 2.0, h: 2.15, giro: -2.2, s: 4 },
    { x: 0, z: -9.2, r: 3.1, h: 2.8, giro: 0, s: 5, chefe: true },
  ];
  const matBarro = guardar(new THREE.MeshStandardMaterial({ color: 0xa56b42, roughness: 0.92, vertexColors: true }));
  const matPalha = guardar(new THREE.MeshStandardMaterial({ color: 0xc4a15a, roughness: 0.9, vertexColors: true, side: THREE.DoubleSide }));
  for (const casa of casas) {
    const b = criarConstrutor();
    const p = criarConstrutor();
    parede(b, { raio: casa.r, altura: casa.h, semente: casa.s, lados: 16, pintura: casa.chefe ? [1.3, 0.7, 0.4] : [1.45, 0.85, 0.5] });
    telhado(p, { raio: casa.r + 0.4, base: casa.h - 0.08, altura: casa.r * 0.9, camadas: 4, lados: 16, semente: casa.s });
    const m = matriz(casa.x, 0, casa.z, casa.giro);
    barro.anexar(b.geometria(), m);
    palha.anexar(p.geometria(), m);
    colidir([casa.x, casa.h / 2, casa.z], [casa.r * 0.85, casa.h / 2, casa.r * 0.85]);
    const marca = new THREE.Object3D();
    marca.name = casa.chefe ? "cabana-chefe" : `cabana-${casa.s}`;
    marca.position.set(casa.x, 0, casa.z);
    grupo.add(marca);
  }
  const malhaBarro = new THREE.Mesh(guardar(barro.geometria()), matBarro);
  const malhaPalha = new THREE.Mesh(guardar(palha.geometria()), matPalha);
  malhaBarro.castShadow = malhaPalha.castShadow = true;
  malhaBarro.receiveShadow = malhaPalha.receiveShadow = true;
  grupo.add(malhaBarro, malhaPalha);

  /* Totens, tochas e fogueira. */
  const osso = guardar(new THREE.MeshStandardMaterial({ color: 0xd8c4a0, roughness: 0.55 }));
  for (const [x, z] of [[-3.2, -4.2], [3.2, -4.2]]) {
    const totem = new THREE.Group();
    totem.name = "totem";
    const haste = new THREE.Mesh(guardar(new THREE.CylinderGeometry(0.12, 0.16, 2.4, 6)), madeira);
    haste.position.y = 1.2;
    haste.castShadow = true;
    const cranio = new THREE.Mesh(guardar(new THREE.SphereGeometry(0.22, 8, 6)), osso);
    cranio.position.y = 2.45;
    totem.add(haste, cranio);
    totem.position.set(x, 0, z);
    grupo.add(totem);
    colidir([x, 1.2, z], [0.2, 1.2, 0.2]);
  }

  const postosTocha = [[-4.5, 1.5], [4.5, 1.5], [-2.4, RAIO - 1.2], [2.4, RAIO - 1.2]];
  const fogo = criarFogoAldeia({ fogueira: [0, 3.2], tochas: postosTocha });
  grupo.add(fogo.grupo);
  for (const [x, z] of postosTocha) colidir([x, 0.86, z], [0.08, 0.86, 0.08]);
  colidir([0, 0.28, 3.2], [0.55, 0.28, 0.55]);

  /* Savana fora da paliçada. */
  const folha = criarTexturaAcacia(128);
  guardar(folha);
  const capim = criarTexturaCapim(128);
  guardar(capim);
  const matTronco = guardar(new THREE.MeshStandardMaterial({ color: 0x6a5340, roughness: 0.9, vertexColors: true }));
  const matFolha = guardar(new THREE.MeshStandardMaterial({ map: folha, color: 0x8aaa48, roughness: 0.8, side: THREE.DoubleSide, alphaTest: 0.35, vertexColors: true }));
  const arvores = [[-20, -8], [18, -12], [-22, 10], [21, 8], [-16, 18], [15, 20], [0, -22]];
  arvores.forEach(([x, z], i) => {
    const geo = geometriaAcacia({ semente: 20 + i, altura: 8, largura: 6, cartoes: 140, detalhe: 1 });
    const tronco = new THREE.Mesh(guardar(geo.tronco), matTronco);
    const folhas = new THREE.Mesh(guardar(geo.folhas), matFolha);
    tronco.position.set(x, 0, z);
    folhas.position.set(x, 0, z);
    tronco.castShadow = true;
    grupo.add(tronco, folhas);
    colidir([x, 2, z], [0.35, 2, 0.35]);
  });

  const tufo = geometriaTufo({ semente: 4, laminas: 7 });
  const matCapim = guardar(new THREE.MeshStandardMaterial({ map: capim, color: 0xb7a24a, roughness: 0.9, side: THREE.DoubleSide, alphaTest: 0.3, vertexColors: true }));
  const tufos = new THREE.InstancedMesh(guardar(tufo), matCapim, 80);
  const m = new THREE.Matrix4();
  for (let i = 0; i < 80; i += 1) {
    const a = sorteio() * Math.PI * 2;
    const r = RAIO + 1.5 + sorteio() * 16;
    const s = 0.6 + sorteio() * 0.7;
    m.makeScale(s, s, s).setPosition(Math.sin(a) * r, 0, Math.cos(a) * r);
    tufos.setMatrixAt(i, m);
  }
  grupo.add(tufos);

  const arbusto = geometriaArbusto({ semente: 8, cartoes: 40 });
  const matArbusto = guardar(new THREE.MeshStandardMaterial({ map: folha, color: 0x6f8a38, roughness: 0.85, side: THREE.DoubleSide, alphaTest: 0.35, vertexColors: true }));
  for (const [x, z] of [[-18, 2], [17, -2], [-12, 16], [11, -18]]) {
    const malha = new THREE.Mesh(guardar(arbusto), matArbusto);
    malha.position.set(x, 0, z);
    malha.scale.setScalar(1.4);
    grupo.add(malha);
  }

  const sol = new THREE.DirectionalLight(0xffc080, 2.6);
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  sol.shadow.camera.near = 0.5;
  sol.shadow.camera.far = 60;
  for (const lado of ["left", "bottom"]) sol.shadow.camera[lado] = -22;
  for (const lado of ["right", "top"]) sol.shadow.camera[lado] = 22;
  sol.shadow.bias = -0.0004;
  sol.shadow.normalBias = 0.02;
  const desvioSol = new THREE.Vector3(-8, 7, 10);
  grupo.add(sol, sol.target, new THREE.HemisphereLight(0xffd0a0, 0x5a4030, 1.15));
  disposaveis.push(sol);

  const piso = { tipo: "piso", centro: [0, -0.5, 0], medidas: [84, 1, 84] };

  return {
    grupo,
    ambiente: {
      fundo: new THREE.Color(COR_CEU),
      neblina: { tipo: "linear", cor: 0xd49258, perto: 28, longe: 70 },
      exposicao: 1.05,
      posProcesso: {
        bloom: { forca: 0.32, raio: 0.42, limiar: 1.12 },
        grading: { vinheta: 0.28, saturacao: 1.08, contraste: 1.04, sombras: 0x6a4830, luzes: 0xffe0b0, grao: 0.012 },
      },
    },
    pontoInicial: new THREE.Vector3(...PONTO_INICIAL),
    planta: plantaDeCaixas([piso], "Aldeia goblin"),
    atualizar(dt, quadro) {
      fogo.atualizar(dt, quadro);
    },
    sincronizarVista(quadro) {
      fogo.sincronizarVista(quadro);
    },
    seguirSombra(alvo) {
      sol.target.position.copy(alvo);
      sol.position.copy(alvo).add(desvioSol);
    },
    liberar() {
      fogo.liberar();
      grupo.removeFromParent();
      for (const c of colisores) fisica.removerColisor(c);
      for (const d of disposaveis) d.dispose();
    },
  };
}
