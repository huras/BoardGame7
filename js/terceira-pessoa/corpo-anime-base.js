import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { criarMotorRosto } from "../manequim-lowpoly/expressao/motor-rosto.js";
import { criarCalcaAnime } from "./calca-anime.js";
import { criarPeitoralDourado } from "./peitoral-dourado.js";

const PASTA = "assets/fire-emblem/cat-womans/third-person-rpg/busty-anime-girl-base";
export const ARQUIVO_CORPO_ANIME_BASE = `${PASTA}/source/AnimeBaseModelUpload.fbx`;

/** Altura final do corpo, do chão ao topo da cabeça, em metros. */
const ALTURA = 1.65;

/** Cada material do FBX, com a textura e o canal de UV que serve para ela (os outros são antigos). */
const PARTES = {
  "Body Mat": { nome: "body", textura: "BodyAlbedo", uv: "uv3" },
  "Undergarments Mat": { nome: "roupa-intima", textura: "UndergarmentsAlbedo", uv: "uv1", alfa: "UndergarmentsAlpha", uvAlfa: "uv2" },
  "Head Mat": { nome: "cabeca", textura: "HeadAlbedo", uv: "uv" },
  "Eyes Mat": { nome: "olhos", textura: "EyesAlbedo", uv: "uv" },
  "Hair Mat": { nome: "cabelo", textura: "HairAlbedo", uv: "uv" },
};

const DEDOS = ["Thumb", "Index", "Middle", "Ring", "Pinky"];

/** Ossos cujo ângulo próprio já está de pé: alinhá-los ao Mixamo curvaria o tronco e a cabeça. */
const MANTER_REPOUSO = [
  "Spine",
  "Spine1",
  "Spine2",
  "Neck",
  "Head",
  "LeftShoulder",
  "RightShoulder",
  "LeftFoot",
  "RightFoot",
  "LeftToeBase",
  "RightToeBase",
];

/** Ossos do arquivo e o nome Mixamo que cada um recebe. */
function mapaDeOssos() {
  const mapa = { Hips: "Hips", Spine: "Spine", Chest: "Spine2", Neck: "Neck", Head: "Head" };
  for (const [l, lado] of [["L", "Left"], ["R", "Right"]]) {
    Object.assign(mapa, {
      [`Clavical${l}`]: `${lado}Shoulder`,
      [`Arm${l}`]: `${lado}Arm`,
      [`ArmTwist${l}001`]: `${lado}ForeArm`,
      [`ArmTwist${l}002`]: `${lado}ForeArm`,
      [`Hand${l}`]: `${lado}Hand`,
      [`Boob${l}`]: "Spine2",
      [`Eye${l}`]: "Head",
      [`Thigh${l}`]: `${lado}UpLeg`,
      [`Booty${l}`]: `${lado}UpLeg`,
      [`Calf${l}`]: `${lado}Leg`,
      [`Foot${l}`]: `${lado}Foot`,
      [`Toes${l}`]: `${lado}ToeBase`,
    });
    for (const dedo of DEDOS) {
      for (let i = 1; i <= 3; i += 1) {
        const origem = `${dedo === "Pinky" ? `Pinky${l.toLowerCase()}` : `${dedo}${l}`}00${i}`;
        mapa[origem] = `${lado}Hand${dedo}${i}`;
      }
    }
  }
  return mapa;
}
const MAPA_OSSOS = mapaDeOssos();

/** Hierarquia do esqueleto novo, pais antes dos filhos. */
function hierarquia() {
  const lista = [
    ["Hips", null],
    ["Spine", "Hips"],
    ["Spine1", "Spine"],
    ["Spine2", "Spine1"],
    ["Neck", "Spine2"],
    ["Head", "Neck"],
    ["HeadTop_End", "Head"],
  ];
  for (const lado of ["Left", "Right"]) {
    lista.push(
      [`${lado}Shoulder`, "Spine2"],
      [`${lado}Arm`, `${lado}Shoulder`],
      [`${lado}ForeArm`, `${lado}Arm`],
      [`${lado}Hand`, `${lado}ForeArm`],
    );
    for (const dedo of DEDOS) {
      for (let i = 1; i <= 4; i += 1) lista.push([`${lado}Hand${dedo}${i}`, i === 1 ? `${lado}Hand` : `${lado}Hand${dedo}${i - 1}`]);
    }
    lista.push(
      [`${lado}UpLeg`, "Hips"],
      [`${lado}Leg`, `${lado}UpLeg`],
      [`${lado}Foot`, `${lado}Leg`],
      [`${lado}ToeBase`, `${lado}Foot`],
      [`${lado}Toe_End`, `${lado}ToeBase`],
    );
  }
  return lista;
}

/** Posições dos ossos na pose de ligação do FBX (o arquivo vem guardado numa pose de vitrine). */
function lerPoseDeLigacao(malhas) {
  const matrizes = new Map();
  const ossos = new Map();
  for (const malha of malhas) {
    malha.skeleton.bones.forEach((osso, i) => {
      const externo = osso.parent?.name === osso.name ? osso.parent : osso;
      if (ossos.get(osso.name) === externo) return;
      matrizes.set(osso.name, malha.skeleton.boneInverses[i].clone().invert());
      ossos.set(osso.name, externo);
    });
  }
  const posicao = (nome) => new THREE.Vector3().setFromMatrixPosition(matrizes.get(nome));
  const ponta = (nome) => {
    const fim = ossos.get(nome).children.find((c) => c.name === `${nome}_end`);
    return fim ? fim.position.clone().applyMatrix4(matrizes.get(nome)) : null;
  };
  return { matrizes, posicao, ponta };
}

function limites(malha, material) {
  const caixa = new THREE.Box3();
  const geo = malha.geometry;
  const materiais = [].concat(malha.material);
  const v = new THREE.Vector3();
  for (const g of geo.groups) {
    if (materiais[g.materialIndex].name !== material) continue;
    for (let i = g.start; i < g.start + g.count; i += 1) {
      caixa.expandByPoint(v.fromBufferAttribute(geo.attributes.position, i).applyMatrix4(malha.bindMatrix));
    }
  }
  return caixa;
}

function montarEsqueleto(ligacao, grupo, paraMetros, topo) {
  const posicoes = {};
  for (const [origem, destino] of Object.entries(MAPA_OSSOS)) {
    if (!posicoes[destino] && ligacao.matrizes.has(origem)) posicoes[destino] = paraMetros(ligacao.posicao(origem));
  }
  posicoes.Spine1 = posicoes.Spine.clone().lerp(posicoes.Spine2, 0.5);
  posicoes.HeadTop_End = new THREE.Vector3(0, topo, posicoes.Head.z);
  for (const [l, lado] of [["L", "Left"], ["R", "Right"]]) {
    const fim = (origem, anterior, atual) => {
      const p = ligacao.ponta(origem);
      if (p) return paraMetros(p);
      return posicoes[atual].clone().multiplyScalar(2).sub(posicoes[anterior]);
    };
    posicoes[`${lado}Toe_End`] = fim(`Toes${l}`, `${lado}Foot`, `${lado}ToeBase`);
    for (const dedo of DEDOS) {
      const origem = `${dedo === "Pinky" ? `Pinky${l.toLowerCase()}` : `${dedo}${l}`}003`;
      posicoes[`${lado}Hand${dedo}4`] = fim(origem, `${lado}Hand${dedo}2`, `${lado}Hand${dedo}3`);
    }
  }

  const articulacoes = {};
  for (const [nome, pai] of hierarquia()) {
    const osso = new THREE.Bone();
    osso.name = nome;
    osso.position.copy(posicoes[nome]);
    if (pai) osso.position.sub(posicoes[pai]);
    (pai ? articulacoes[pai] : grupo).add(osso);
    articulacoes[nome] = osso;
  }
  grupo.updateMatrixWorld(true);
  return { articulacoes, posicoes };
}

/** Leva os braços da pose em A para a pose em T do manequim. */
function abrirBracos(articulacoes) {
  const de = new THREE.Vector3();
  const para = new THREE.Vector3();
  const giro = new THREE.Quaternion();
  const mundo = new THREE.Quaternion();
  const pai = new THREE.Quaternion();
  for (const [lado, s] of [["Left", 1], ["Right", -1]]) {
    para.set(s, 0, 0);
    for (const [nome, filho] of [
      [`${lado}Arm`, `${lado}ForeArm`],
      [`${lado}ForeArm`, `${lado}Hand`],
      [`${lado}Hand`, `${lado}HandMiddle1`],
    ]) {
      const osso = articulacoes[nome];
      osso.updateWorldMatrix(true, true);
      articulacoes[filho].getWorldPosition(de).sub(osso.getWorldPosition(new THREE.Vector3())).normalize();
      giro.setFromUnitVectors(de, para);
      osso.getWorldQuaternion(mundo).premultiply(giro);
      osso.parent.getWorldQuaternion(pai).invert();
      osso.quaternion.copy(pai.multiply(mundo));
      osso.updateMatrixWorld(true);
    }
  }
}

/** Separa cada material numa geometria própria, em metros e com os pesos no esqueleto novo. */
function separarPartes(malha, paraMetros, indiceDoOsso, posicoes) {
  const geo = malha.geometry;
  const { position, normal, skinIndex, skinWeight } = geo.attributes;
  const materiais = [].concat(malha.material);
  const matrizNormal = new THREE.Matrix3().getNormalMatrix(malha.bindMatrix);
  const destino = malha.skeleton.bones.map((osso) => indiceDoOsso.get(MAPA_OSSOS[osso.name] ?? "Head"));
  const spine = indiceDoOsso.get("Spine");
  const spine1 = indiceDoOsso.get("Spine1");
  const spine2 = indiceDoOsso.get("Spine2");

  const porMaterial = new Map();
  for (const g of geo.groups) {
    const nome = materiais[g.materialIndex].name;
    if (!PARTES[nome]) continue;
    if (!porMaterial.has(nome)) porMaterial.set(nome, []);
    for (let i = g.start; i < g.start + g.count; i += 1) porMaterial.get(nome).push(i);
  }

  const v = new THREE.Vector3();
  return [...porMaterial].map(([nome, lista]) => {
    const parte = PARTES[nome];
    const n = lista.length;
    const pos = new Float32Array(n * 3);
    const nor = new Float32Array(n * 3);
    const uv = new Float32Array(n * 2);
    const uvAlfa = parte.uvAlfa ? new Float32Array(n * 2) : null;
    const indices = new Uint16Array(n * 4);
    const pesos = new Float32Array(n * 4);
    const origemUv = geo.attributes[parte.uv];
    const origemAlfa = parte.uvAlfa ? geo.attributes[parte.uvAlfa] : null;
    const soma = new Map();
    const somar = (osso, w) => soma.set(osso, (soma.get(osso) ?? 0) + w);

    lista.forEach((i, k) => {
      paraMetros(v.fromBufferAttribute(position, i).applyMatrix4(malha.bindMatrix)).toArray(pos, k * 3);
      const y = pos[k * 3 + 1];
      v.fromBufferAttribute(normal, i).applyMatrix3(matrizNormal).normalize().toArray(nor, k * 3);
      uv[k * 2] = origemUv.getX(i);
      uv[k * 2 + 1] = origemUv.getY(i);
      if (uvAlfa) {
        uvAlfa[k * 2] = origemAlfa.getX(i);
        uvAlfa[k * 2 + 1] = origemAlfa.getY(i);
      }
      soma.clear();
      for (let c = 0; c < 4; c += 1) {
        const w = skinWeight.getComponent(i, c);
        if (w <= 0) continue;
        const osso = destino[skinIndex.getComponent(i, c)];
        if (osso === spine) {
          /* O arquivo tem só duas vértebras: a parte de cima da coluna passa para a Spine1. */
          const t = THREE.MathUtils.smoothstep(y, posicoes.Spine.y, posicoes.Spine1.y);
          somar(spine, w * (1 - t));
          somar(spine1, w * t);
        } else if (osso === spine2) {
          const t = THREE.MathUtils.smoothstep(y, posicoes.Spine1.y, posicoes.Spine2.y);
          somar(spine1, w * (1 - t));
          somar(spine2, w * t);
        } else somar(osso, w);
      }
      const maiores = [...soma].filter(([, w]) => w > 0).sort((a, b) => b[1] - a[1]).slice(0, 4);
      const total = maiores.reduce((s, [, w]) => s + w, 0) || 1;
      maiores.forEach(([osso, w], c) => {
        indices[k * 4 + c] = osso;
        pesos[k * 4 + c] = w / total;
      });
    });

    const saida = new THREE.BufferGeometry();
    saida.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    saida.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    saida.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    if (uvAlfa) saida.setAttribute("uv1", new THREE.BufferAttribute(uvAlfa, 2));
    saida.setAttribute("skinIndex", new THREE.BufferAttribute(indices, 4));
    saida.setAttribute("skinWeight", new THREE.BufferAttribute(pesos, 4));
    return { parte, geo: saida };
  });
}

/** Grava a pose atual do esqueleto nos vértices. */
function assarPose(geo, matrizes) {
  const { position, normal, skinIndex, skinWeight } = geo.attributes;
  const m = new THREE.Matrix4();
  const v = new THREE.Vector3();
  const mn = new THREE.Matrix3();
  for (let i = 0; i < position.count; i += 1) {
    m.elements.fill(0);
    for (let c = 0; c < 4; c += 1) {
      const w = skinWeight.getComponent(i, c);
      if (w <= 0) continue;
      const e = matrizes[skinIndex.getComponent(i, c)].elements;
      for (let k = 0; k < 16; k += 1) m.elements[k] += e[k] * w;
    }
    v.fromBufferAttribute(position, i).applyMatrix4(m);
    position.setXYZ(i, v.x, v.y, v.z);
    v.fromBufferAttribute(normal, i).applyMatrix3(mn.setFromMatrix4(m)).normalize();
    normal.setXYZ(i, v.x, v.y, v.z);
  }
}

/** Divide a roupa íntima em cima e embaixo, para cada metade sumir com a peça que a cobre. */
function dividirRoupaIntima(geo, altura) {
  const pos = geo.attributes.position;
  const metades = [[], []];
  for (let t = 0; t < pos.count; t += 3) {
    const y = (pos.getY(t) + pos.getY(t + 1) + pos.getY(t + 2)) / 3;
    metades[y > altura ? 0 : 1].push(t, t + 1, t + 2);
  }
  return metades.map((lista) => {
    const saida = new THREE.BufferGeometry();
    for (const [nome, a] of Object.entries(geo.attributes)) {
      const dados = new a.array.constructor(lista.length * a.itemSize);
      lista.forEach((i, k) => {
        for (let c = 0; c < a.itemSize; c += 1) dados[k * a.itemSize + c] = a.array[i * a.itemSize + c];
      });
      saida.setAttribute(nome, new THREE.BufferAttribute(dados, a.itemSize));
    }
    return saida;
  });
}

function liberarArquivo(raiz) {
  raiz.traverse((no) => {
    if (!no.isMesh) return;
    no.geometry.dispose();
    for (const material of [].concat(no.material)) material.dispose();
    no.skeleton?.dispose();
  });
}

/**
 * Monta o corpo anime base a partir da raiz do FBX já lido.
 * @param {THREE.Object3D} raiz
 * @param {Record<string, THREE.Texture>} [texturas] por nome do arquivo, sem extensão
 */
export function montarCorpoAnimeBase(raiz, texturas = {}) {
  const origem = [];
  raiz.traverse((no) => {
    if (no.isSkinnedMesh) origem.push(no);
  });
  const corpoOrigem = origem.find((m) => m.name === "Body");
  const cabecaOrigem = origem.find((m) => m.name === "Head");
  if (!corpoOrigem || !cabecaOrigem) throw new Error("O arquivo do corpo anime base não tem as malhas Body e Head.");

  const ligacao = lerPoseDeLigacao(origem);
  const chao = limites(corpoOrigem, "Body Mat").min.y;
  const topoArquivo = limites(cabecaOrigem, "Head Mat").max.y;
  const escala = ALTURA / (topoArquivo - chao);
  const paraMetros = (p) => p.set(p.x * escala, (p.y - chao) * escala, p.z * escala);

  const grupo = new THREE.Group();
  grupo.name = "anime-base";
  const { articulacoes, posicoes } = montarEsqueleto(ligacao, grupo, paraMetros, ALTURA);
  const ossos = Object.values(articulacoes);
  const indiceDoOsso = new Map(ossos.map((osso, i) => [osso.name, i]));
  const partes = origem.flatMap((m) => separarPartes(m, paraMetros, indiceDoOsso, posicoes));
  liberarArquivo(raiz);

  const repouso = new THREE.Skeleton(ossos);
  abrirBracos(articulacoes);
  grupo.updateMatrixWorld(true);
  const matrizes = ossos.map((osso, i) => new THREE.Matrix4().multiplyMatrices(osso.matrixWorld, repouso.boneInverses[i]));
  repouso.dispose();
  for (const { geo } of partes) assarPose(geo, matrizes);
  const finais = ossos.map((osso) => osso.getWorldPosition(new THREE.Vector3()));
  ossos.forEach((osso, i) => {
    osso.quaternion.identity();
    osso.position.copy(finais[i]);
    if (osso.parent.isBone) osso.position.sub(finais[indiceDoOsso.get(osso.parent.name)]);
  });
  grupo.updateMatrixWorld(true);

  const esqueleto = new THREE.Skeleton(ossos);
  const disposaveis = [esqueleto, ...Object.values(texturas)];
  const prender = (nome, geo, material) => {
    const malha = new THREE.SkinnedMesh(geo, material);
    malha.name = nome;
    malha.castShadow = true;
    malha.receiveShadow = true;
    malha.frustumCulled = false;
    grupo.add(malha);
    malha.bind(esqueleto, new THREE.Matrix4());
    disposaveis.push(geo);
    return malha;
  };

  let corpo = null;
  let intimaCima = null;
  let intimaBaixo = null;
  for (const { parte, geo } of partes) {
    const material = new THREE.MeshStandardMaterial({ map: texturas[parte.textura] ?? null, roughness: 0.7, metalness: 0 });
    disposaveis.push(material);
    if (parte.nome === "cabelo" || parte.nome === "olhos") material.side = THREE.DoubleSide;
    if (parte.alfa) {
      const alfa = texturas[parte.alfa] ?? null;
      if (alfa) {
        alfa.channel = 1;
        material.alphaMap = alfa;
        material.alphaTest = 0.5;
      }
      material.side = THREE.DoubleSide;
      const [cima, baixo] = dividirRoupaIntima(geo, posicoes.Spine1.y);
      geo.dispose();
      intimaCima = prender("roupa-intima-cima", cima, material);
      intimaBaixo = prender("roupa-intima-baixo", baixo, material);
      continue;
    }
    const malha = prender(parte.nome, geo, material);
    if (parte.nome === "body") corpo = malha;
  }

  const peitoral = criarPeitoralDourado({ grupo, articulacoes, corpo, esqueleto, disposaveis, tamanho: 1.35, volume: 0.3, subida: 0.008 });

  const joelho = posicoes.LeftLeg.y;
  const tornozelo = posicoes.LeftFoot.y;
  const virilha = posicoes.Hips.y - 0.02;
  const cintura = posicoes.Spine.y + 0.02;
  const alturas = [
    [1.2, cintura + 0.2],
    [1.0, cintura],
    [0.87, THREE.MathUtils.lerp(virilha, cintura, 0.5)],
    [0.8, virilha + 0.02],
    [0.477, joelho],
    [0.088, tornozelo],
    [0, 0],
  ];
  const vestirCalca = criarCalcaAnime({ grupo, corpo, esqueleto, disposaveis, alturas });

  const pecas = {
    "peitoral-dourado": (vestida) => {
      for (const malha of peitoral) malha.visible = vestida;
      if (intimaCima) intimaCima.visible = !vestida;
    },
    "calca-branca": (vestida) => {
      vestirCalca(vestida);
      if (intimaBaixo) intimaBaixo.visible = !vestida;
    },
  };
  for (const vestir of Object.values(pecas)) vestir(true);

  return { grupo, articulacoes, corpo, rosto: criarMotorRosto(), pecas, disposaveis, manterRepouso: MANTER_REPOUSO };
}

/** Baixa o FBX e as texturas e monta o corpo anime base. */
export async function carregarCorpoAnimeBase() {
  const carregador = new THREE.TextureLoader();
  const nomes = Object.values(PARTES).flatMap((p) => (p.alfa ? [p.textura, p.alfa] : [p.textura]));
  const alfas = new Set(Object.values(PARTES).map((p) => p.alfa).filter(Boolean));
  const [arquivo, ...imagens] = await Promise.all([
    fetch(ARQUIVO_CORPO_ANIME_BASE).then((resposta) => {
      if (!resposta.ok) throw new Error(`Falha ao baixar o corpo anime base (${resposta.status}).`);
      return resposta.arrayBuffer();
    }),
    ...nomes.map((nome) => carregador.loadAsync(`${PASTA}/textures/${nome}.png`)),
  ]);
  const texturas = {};
  nomes.forEach((nome, i) => {
    const t = imagens[i];
    if (!alfas.has(nome)) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    texturas[nome] = t;
  });
  return montarCorpoAnimeBase(new FBXLoader().parse(arquivo, ""), texturas);
}
