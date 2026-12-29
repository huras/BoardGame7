import * as THREE from "three";
import { ColladaLoader } from "three/examples/jsm/loaders/ColladaLoader.js";
import { criarFisicaSeios, medirCentroDeMassa } from "../js/manequim-lowpoly/fisica-seios.js";
import { criarOssoMola } from "../js/manequim-lowpoly/osso-mola.js";
import { criarFisicaGluteos, prepararGluteos } from "../js/manequim-lowpoly/fisica-gluteos.js";
import { coresDaPeleProxima, criarTexturaPeleNua, posicoesNoMundo } from "./pele-nua.js";

/* ---------- configuração dos corpos ---------- */

const LADOS = [
  ["Left", "L"],
  ["Right", "R"],
];

/** Biped do 3ds Max → Mixamo (pais antes dos filhos). */
function ossosBiped() {
  const mapa = { Hips: "Bip001_Pelvis", Spine: "Bip001_Spine", Spine2: "Bip001_Spine1", Neck: "Bip001_Neck", Head: "Bip001_Head" };
  const dedos = [["Thumb", 0], ["Index", 1], ["Middle", 2], ["Ring", 3], ["Pinky", 4]];
  for (const [m, s] of LADOS) {
    Object.assign(mapa, {
      [`${m}Shoulder`]: `Bip001_${s}_Clavicle`,
      [`${m}Arm`]: `Bip001_${s}_UpperArm`,
      [`${m}ForeArm`]: `Bip001_${s}_Forearm`,
      [`${m}Hand`]: `Bip001_${s}_Hand`,
    });
    for (const [dedo, n] of dedos) {
      mapa[`${m}Hand${dedo}1`] = `Bip001_${s}_Finger${n}`;
      mapa[`${m}Hand${dedo}2`] = `Bip001_${s}_Finger${n}1`;
    }
  }
  for (const [m, s] of LADOS) {
    Object.assign(mapa, {
      [`${m}UpLeg`]: `Bip001_${s}_Thigh`,
      [`${m}Leg`]: `Bip001_${s}_Calf`,
      [`${m}Foot`]: `Bip001_${s}_Foot`,
      [`${m}ToeBase`]: `Bip001_${s}_Toe0`,
    });
  }
  return mapa;
}

/**
 * cabeca: ajuste da nossa cabeça sobre o osso da cabeça do corpo (metros, escala uniforme).
 * pele: malha cuja textura tem o tom de pele a casar.
 * Caminhos relativos a esta pasta.
 */
export const CORPOS = {
  annerose: {
    rotulo: "Annerose (coelhinha)",
    dae: "annerose-coelhinha/annerose_costume_20_F.dae",
    ossoCabeca: "Bip001_Head",
    ossos: ossosBiped(),
    esconder: /charface|charhair|emotion/,
    orelhas: /charbody_acc/,
    pele: /0000_charbody/,
    cabeca: { dy: -0.004, dz: -0.006, escala: 0.95 },
    seios: [["Bone_breast_L"], ["Bone_breast_R"]],
    coxas: { esquerda: "Bip001_L_Thigh", direita: "Bip001_R_Thigh" },
    semGemeo: /^tail/,
    /** Salto alto: o pé guarda o ângulo do sapato em vez de deitar reto como o do Mixamo. */
    manterRepouso: ["LeftFoot", "RightFoot", "LeftToeBase", "RightToeBase"],
    pompom: "tail_Bone_1",
    /** Peças opcionais recortadas da malha pelos ossos dominantes de cada uma. */
    pecas: {
      coleira: {
        rotulo: "Gola e gravata",
        partes: [{ malha: /0003_charbody/, ossos: ["Bip001_Neck", "Bip001_Spine1"] }],
      },
      punhos: {
        rotulo: "Punhos",
        partes: [
          { malha: /0003_charbody/, ossos: ["Bip001_L_Forearm", "Bip001_R_Forearm"] },
          { malha: /0001_charbody/, ossos: ["Bip001_L_Forearm", "Bip001_R_Forearm"] },
        ],
      },
      roupa: {
        rotulo: "Corset e calcinha",
        partes: [
          {
            malha: /0001_charbody/,
            ossos: ["Bip001_Pelvis", "Bip001_Spine", "Bip001_Spine1", "Bone_breast_L", "Bone_breast_R"],
          },
          { malha: /0004_charbody/, ossos: ["Bip001_Pelvis", "Bip001_Spine", "Bip001_Spine1"] },
        ],
        /** Sem a peça, a pele que ficava por baixo é repintada a partir da pele visível em volta. */
        peleNua: {
          malha: /0000_charbody/,
          seios: ["Bone_breast_L", "Bone_breast_R"],
          /** Debaixo do corset o corpo não tem malha: a própria superfície do corset vira pele. */
          preencher: { malha: /0001_charbody/, semOssos: ["Bone_breast_L", "Bone_breast_R"] },
        },
      },
    },
    /** A geometria vem em Y para cima e o esqueleto em Z para cima; o bind do arquivo só traz a escala. */
    bindYParaZ: true,
  },
};

const PASTA = import.meta.url.replace(/[^/?]*(\?.*)?$/, "");
/** Bojo com o centro a menos disso (m) de cima da pele fica fora do enchimento: a pele já está ali. */
const DISTANCIA_BOJO_PELE = 0.02;

/* ---------- carregamento ---------- */

/** Média dos pixels de pele (r > g > b) da textura nos vértices da malha, em sRGB. */
function amostrarPele(malha) {
  const img = malha.material.map?.image;
  if (!img) return null;
  const c = document.createElement("canvas");
  c.width = img.width;
  c.height = img.height;
  const ctx = c.getContext("2d");
  ctx.drawImage(img, 0, 0);
  const dados = ctx.getImageData(0, 0, c.width, c.height).data;
  const uv = malha.geometry.attributes.uv;
  const soma = [0, 0, 0];
  let n = 0;
  for (let i = 0; i < uv.count; i += 1) {
    const u = uv.getX(i) - Math.floor(uv.getX(i));
    const v = uv.getY(i) - Math.floor(uv.getY(i));
    const x = Math.min(c.width - 1, Math.floor(u * c.width));
    const y = Math.min(c.height - 1, Math.floor((malha.material.map.flipY ? 1 - v : v) * c.height));
    const p = (y * c.width + x) * 4;
    const [r, g, b] = [dados[p] / 255, dados[p + 1] / 255, dados[p + 2] / 255];
    if (!(r > g && g > b && r - b > 30 / 255)) continue;
    soma[0] += r;
    soma[1] += g;
    soma[2] += b;
    n += 1;
  }
  return n ? new THREE.Color().setRGB(soma[0] / n, soma[1] / n, soma[2] / n, THREE.SRGBColorSpace) : null;
}

function paraStandard(material) {
  return new THREE.MeshStandardMaterial({
    name: material.name,
    map: material.map ?? null,
    transparent: material.transparent,
    alphaTest: material.alphaTest || (material.transparent ? 0 : 0.35),
    roughness: 0.62,
    metalness: 0,
    side: THREE.DoubleSide,
  });
}

/**
 * Peças que saem da malha cortando triângulos (cauda, coleira, punhos...). Várias peças podem
 * morar na mesma malha, então o índice é remontado a partir do original sem todas as ocultas.
 */
function criarRecortes() {
  /** malha -> { completo: number[], pecas: Map<id, Set<número do triângulo>> } */
  const porMalha = new Map();
  const ocultas = new Set();
  /** id -> funções chamadas com a visibilidade nova (ex.: trocar a textura da pele). */
  const ouvintes = new Map();

  /** Marca como da peça `id` os triângulos com algum vértice preso (peso > 0,5) aos ossos dados. */
  function registrar(id, malha, ossos) {
    const geo = malha.geometry;
    if (!porMalha.has(malha)) {
      const completo = geo.index
        ? [...geo.index.array]
        : Array.from({ length: geo.attributes.position.count }, (_, i) => i);
      porMalha.set(malha, { completo, pecas: new Map() });
    }
    const { completo, pecas } = porMalha.get(malha);
    const indices = new Set(ossos.map((o) => malha.skeleton.bones.indexOf(o)));
    const si = geo.attributes.skinIndex;
    const sw = geo.attributes.skinWeight;
    const peso = (v) => {
      let soma = 0;
      for (let k = 0; k < 4; k += 1) if (indices.has(si.getComponent(v, k))) soma += sw.getComponent(v, k);
      return soma;
    };
    const triangulos = pecas.get(id) ?? new Set();
    for (let t = 0; t < completo.length; t += 3) {
      if (peso(completo[t]) > 0.5 || peso(completo[t + 1]) > 0.5 || peso(completo[t + 2]) > 0.5) triangulos.add(t / 3);
    }
    pecas.set(id, triangulos);
  }

  /** Marca triângulos escolhidos por fora (números de triângulo do índice original). */
  function registrarTriangulos(id, malha, numeros) {
    const geo = malha.geometry;
    if (!porMalha.has(malha)) {
      const completo = geo.index
        ? [...geo.index.array]
        : Array.from({ length: geo.attributes.position.count }, (_, i) => i);
      porMalha.set(malha, { completo, pecas: new Map() });
    }
    const { pecas } = porMalha.get(malha);
    const triangulos = pecas.get(id) ?? new Set();
    for (const t of numeros) triangulos.add(t);
    pecas.set(id, triangulos);
  }

  function definir(id, visivel) {
    if (visivel) ocultas.delete(id);
    else ocultas.add(id);
    for (const [malha, { completo, pecas }] of porMalha) {
      if (!pecas.has(id)) continue;
      const cortes = [...pecas].filter(([p]) => ocultas.has(p)).map(([, tris]) => tris);
      const mantidos = [];
      for (let t = 0; t < completo.length; t += 3) {
        if (!cortes.some((tris) => tris.has(t / 3))) mantidos.push(completo[t], completo[t + 1], completo[t + 2]);
      }
      malha.geometry.setIndex(mantidos);
    }
    for (const fn of ouvintes.get(id) ?? []) fn(visivel);
  }

  /** Triângulos (índices de vértice, em trios) da peça na malha, pela lista original. */
  function triangulosDa(id, malha) {
    const dados = porMalha.get(malha);
    const tris = dados?.pecas.get(id);
    if (!tris) return [];
    const saida = [];
    for (const t of tris) saida.push(dados.completo[t * 3], dados.completo[t * 3 + 1], dados.completo[t * 3 + 2]);
    return saida;
  }

  function aoDefinir(id, fn) {
    if (!ouvintes.has(id)) ouvintes.set(id, []);
    ouvintes.get(id).push(fn);
  }

  return {
    registrar,
    registrarTriangulos,
    definir,
    triangulosDa,
    aoDefinir,
    malhasDa: (id) => [...porMalha].filter(([, d]) => d.pecas.has(id)).map(([m]) => m),
    /** Índice original da malha, antes de qualquer peça ser escondida. */
    listaCompleta: (malha) => porMalha.get(malha)?.completo ?? null,
  };
}

/**
 * Cópia dos triângulos da roupa presos aos ossos dados, com material de pele lisa. Divide os
 * atributos com a malha original (skinning e ossos gêmeos dos glúteos continuam valendo).
 */
/** Peso de cada vértice nos ossos dados (e nos gêmeos injetados deles). */
function medidorDePeso(malha, ossos) {
  const alvos = new Set(ossos);
  const indices = new Set();
  malha.skeleton.bones.forEach((o, i) => {
    if (alvos.has(o) || alvos.has(o.userData.gemeoDe)) indices.add(i);
  });
  const si = malha.geometry.attributes.skinIndex;
  const sw = malha.geometry.attributes.skinWeight;
  return (v) => {
    let soma = 0;
    for (let k = 0; k < 4; k += 1) if (indices.has(si.getComponent(v, k))) soma += sw.getComponent(v, k);
    return soma;
  };
}

/** Vértices (em trios) dos triângulos sem nenhum vértice preso (> 0,5) aos ossos dados. */
function triangulosSoltosDe(malha, ossos, vertices) {
  const peso = medidorDePeso(malha, ossos);
  const saida = [];
  for (let t = 0; t < vertices.length; t += 3) {
    const tri = [vertices[t], vertices[t + 1], vertices[t + 2]];
    if (tri.every((v) => peso(v) <= 0.5)) saida.push(...tri);
  }
  return saida;
}

/**
 * Vértices (em trios) dos triângulos presos aos ossos dados (os bojos) que não têm pele por
 * baixo: o artista não modelou a parte do seio que o bojo cobria, então o bojo vira a pele ali.
 */
function bojosSemPele(malha, ossos, vertices, malhaPele) {
  const peso = medidorDePeso(malha, ossos);
  const pos = posicoesNoMundo(malha);
  const indicePele = malhaPele.geometry.index
    ? [...malhaPele.geometry.index.array]
    : Array.from({ length: malhaPele.geometry.attributes.position.count }, (_, i) => i);
  const temPele = criarBuscaSuperficie(posicoesNoMundo(malhaPele), indicePele);
  const p = new THREE.Vector3();
  const centro = new THREE.Vector3();
  const saida = [];
  for (let t = 0; t < vertices.length; t += 3) {
    const tri = [vertices[t], vertices[t + 1], vertices[t + 2]];
    if (tri.every((v) => peso(v) <= 0.5)) continue;
    centro.set(0, 0, 0);
    for (const v of tri) centro.add(p.fromArray(pos, v * 3));
    if (temPele(centro.divideScalar(3), DISTANCIA_BOJO_PELE, true)) continue;
    saida.push(...tri);
  }
  return saida;
}

/**
 * Triângulos da pele (números do índice original) que ficam colados debaixo do enchimento:
 * sobras do corpo cortado que apareceriam através dele. Seios ficam sempre.
 */
function pelePorBaixo(malhaPele, origem, verticesEnchimento, seios) {
  const posPele = posicoesNoMundo(malhaPele);
  const posFonte = posicoesNoMundo(origem);
  const sobre = criarBuscaSuperficie(posFonte, verticesEnchimento);
  const pesoSeio = medidorDePeso(malhaPele, seios);
  const indice = malhaPele.geometry.index ? [...malhaPele.geometry.index.array] : null;
  const total = indice ? indice.length : malhaPele.geometry.attributes.position.count;
  const p = new THREE.Vector3();
  const centro = new THREE.Vector3();
  const numeros = [];
  for (let t = 0; t < total; t += 3) {
    const tri = indice ? [indice[t], indice[t + 1], indice[t + 2]] : [t, t + 1, t + 2];
    if (tri.some((v) => pesoSeio(v) >= 0.3)) continue;
    if (!tri.every((v) => sobre(p.fromArray(posPele, v * 3), 0.025, false))) continue;
    centro.set(0, 0, 0);
    for (const v of tri) centro.add(p.fromArray(posPele, v * 3));
    if (sobre(centro.divideScalar(3), 0.02, true)) numeros.push(t / 3);
  }
  return numeros;
}

/**
 * Busca na superfície dos triângulos (vértices em trios): devolve se o ponto está a menos de
 * `distancia` dela e, com `noMiolo`, se o ponto mais perto cai dentro de um triângulo (não na borda).
 */
function criarBuscaSuperficie(pos, vertices) {
  const celula = 0.06;
  const grade = new Map();
  const triangulos = [];
  for (let t = 0; t < vertices.length; t += 3) {
    const tri = new THREE.Triangle(
      new THREE.Vector3().fromArray(pos, vertices[t] * 3),
      new THREE.Vector3().fromArray(pos, vertices[t + 1] * 3),
      new THREE.Vector3().fromArray(pos, vertices[t + 2] * 3),
    );
    const c = tri.getMidpoint(new THREE.Vector3());
    const chave = `${Math.floor(c.x / celula)},${Math.floor(c.y / celula)},${Math.floor(c.z / celula)}`;
    if (!grade.has(chave)) grade.set(chave, []);
    grade.get(chave).push(triangulos.length);
    triangulos.push(tri);
  }
  const perto = new THREE.Vector3();
  const bari = new THREE.Vector3();
  return (ponto, distancia, noMiolo) => {
    const cx = Math.floor(ponto.x / celula);
    const cy = Math.floor(ponto.y / celula);
    const cz = Math.floor(ponto.z / celula);
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dz = -1; dz <= 1; dz += 1) {
          for (const i of grade.get(`${cx + dx},${cy + dy},${cz + dz}`) ?? []) {
            const tri = triangulos[i];
            tri.closestPointToPoint(ponto, perto);
            if (perto.distanceTo(ponto) >= distancia) continue;
            if (!noMiolo) return true;
            tri.getBarycoord(perto, bari);
            if (bari.x > 0.02 && bari.y > 0.02 && bari.z > 0.02) return true;
          }
        }
      }
    }
    return false;
  };
}

function criarEnchimentoPele(origem, vertices, corPele, cores) {
  const geo = new THREE.BufferGeometry();
  for (const [nome, atributo] of Object.entries(origem.geometry.attributes)) {
    if (nome !== "color") geo.setAttribute(nome, atributo);
  }
  if (cores) geo.setAttribute("color", new THREE.BufferAttribute(cores, 3));
  geo.setIndex(vertices);
  const material = new THREE.MeshStandardMaterial({
    color: cores ? 0xffffff : (corPele?.clone() ?? new THREE.Color(0xf2c4ae)),
    vertexColors: !!cores,
    roughness: 0.62,
    metalness: 0,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  });
  const enchimento = new THREE.SkinnedMesh(geo, material);
  enchimento.name = `${origem.name}_pele`;
  enchimento.castShadow = true;
  enchimento.receiveShadow = true;
  enchimento.visible = false;
  enchimento.frustumCulled = false;
  origem.parent.add(enchimento);
  enchimento.position.copy(origem.position);
  enchimento.quaternion.copy(origem.quaternion);
  enchimento.scale.copy(origem.scale);
  enchimento.bind(origem.skeleton, origem.bindMatrix);
  enchimento.bindMode = origem.bindMode;
  return enchimento;
}

/* ---------- pompom de coelhinha ---------- */

/** Rabinho de pelúcia: leve e fofo, então mola rápida, pouco amortecida e com folga para quicar. */
function montarPompom(corpo, osso) {
  const malhas = corpo.malhas.filter((m) => m.isSkinnedMesh && m.skeleton.bones.includes(osso));
  for (const malha of malhas) corpo.recortes.registrar("cauda", malha, [osso]);
  const mola = criarOssoMola(osso, {
    centroLocal: medirCentroDeMassa(osso, malhas),
    frequencia: 3.6,
    amortecimento: 0.16,
    intensidade: 1,
    gravidade: 0.4,
    rigidez: { lado: 1, vertical: 1, frente: 1.4 },
    limite: { lado: 0.35, cima: 0.35, baixo: 0.4, frente: 0.2, tras: 0.3 },
  });
  let modo = "fisica";
  corpo.cauda = {
    definir(novo) {
      modo = novo;
      corpo.recortes.definir("cauda", modo !== "removida");
      if (modo === "removida") mola.restaurar();
      else mola.reiniciar();
    },
  };
  corpo.atualizarExtras = (dt) => {
    if (modo === "fisica") mola.atualizar(dt);
  };
}

const carregados = new Map();

/**
 * Carrega (uma vez) um corpo de referência com articulações no padrão do Mixamo, encaixe da
 * nossa cabeça, tom de pele, peças recortáveis, pompom e física de seios e glúteos.
 * O grupo volta fora da cena e na origem.
 * @param {keyof typeof CORPOS} id
 * @param {{ presetSeios?: string, presetGluteos?: string, corPeleBase: THREE.Color }} opcoes
 *   corPeleBase: cor da pele da nossa cabeça, para calcular o tom que casa com o corpo
 */
export async function carregarCorpo(id, { presetSeios, presetGluteos, corPeleBase }) {
  if (carregados.has(id)) return carregados.get(id);
  const cfg = CORPOS[id];
  const gerente = new THREE.LoadingManager();
  const texturasProntas = new Promise((resolver) => {
    gerente.onLoad = resolver;
  });
  const colada = await new ColladaLoader(gerente).loadAsync(PASTA + cfg.dae);
  await texturasProntas;
  const raiz = colada.scene;
  const grupo = new THREE.Group();
  grupo.add(raiz);

  const malhas = [];
  raiz.traverse((o) => {
    if (!o.isMesh) return;
    malhas.push(o);
    o.castShadow = true;
    o.receiveShadow = true;
    o.material = Array.isArray(o.material)
      ? o.material.map((m) => paraStandard(m))
      : paraStandard(o.material);
    if (cfg.esconder?.test(o.name)) o.visible = false;
    if (cfg.bindYParaZ && o.isSkinnedMesh) {
      const s = o.bindMatrix.elements[0];
      o.bindMatrix.makeRotationX(Math.PI / 2).scale(new THREE.Vector3(s, s, s));
      o.bindMatrixInverse.copy(o.bindMatrix).invert();
    }
  });
  grupo.updateMatrixWorld(true);

  const porNome = (nome) => raiz.getObjectByName(nome);
  const ossoCabeca = porNome(cfg.ossoCabeca);
  const articulacoes = {};
  for (const [mixamo, nome] of Object.entries(cfg.ossos)) {
    const no = porNome(nome);
    if (no) articulacoes[mixamo] = no;
    else console.warn(`[${id}] osso não encontrado: ${nome}`);
  }

  const posicao = new THREE.Vector3();
  ossoCabeca.getWorldPosition(posicao);
  const { dy, dz, escala } = cfg.cabeca;
  const desejado = new THREE.Matrix4().compose(
    new THREE.Vector3(posicao.x, posicao.y + dy, posicao.z + dz),
    new THREE.Quaternion(),
    new THREE.Vector3(escala, escala, escala),
  );
  const encaixe = { posicao: new THREE.Vector3(), giro: new THREE.Quaternion(), escala: new THREE.Vector3() };
  ossoCabeca.matrixWorld.clone().invert().multiply(desejado).decompose(encaixe.posicao, encaixe.giro, encaixe.escala);

  const malhaPele = cfg.pele ? malhas.find((m) => cfg.pele.test(m.name)) : malhas.find((m) => m.isSkinnedMesh);
  const corPele = malhaPele && amostrarPele(malhaPele);
  const tom = new THREE.Color(1, 1, 1);
  if (corPele) tom.setRGB(corPele.r / corPeleBase.r, corPele.g / corPeleBase.g, corPele.b / corPeleBase.b);

  const corpo = {
    id,
    grupo,
    malhas,
    articulacoes,
    ossoCabeca,
    encaixe,
    tom,
    corPele,
    manterRepouso: cfg.manterRepouso ?? [],
    atualizarExtras: () => {},
    malhasOrelhas: cfg.orelhas ? malhas.filter((m) => cfg.orelhas.test(m.name)) : [],
    recortes: criarRecortes(),
    pecas: Object.entries(cfg.pecas ?? {}).map(([idPeca, { rotulo }]) => ({ id: idPeca, rotulo })),
  };
  for (const [idPeca, { partes }] of Object.entries(cfg.pecas ?? {})) {
    for (const { malha, ossos } of partes) {
      const alvo = malhas.find((m) => m.isSkinnedMesh && malha.test(m.name));
      corpo.recortes.registrar(idPeca, alvo, ossos.map(porNome));
    }
  }
  for (const [idPeca, { peleNua }] of Object.entries(cfg.pecas ?? {})) {
    if (!peleNua) continue;
    const malhaPele = malhas.find((m) => m.isSkinnedMesh && peleNua.malha.test(m.name));
    const mapaVestida = malhaPele.material.map;
    const seios = (peleNua.seios ?? []).map(porNome);
    let preencher = null;
    if (peleNua.preencher) {
      const origem = malhas.find((m) => m.isSkinnedMesh && peleNua.preencher.malha.test(m.name));
      const daPeca = corpo.recortes.triangulosDa(idPeca, origem);
      const ossosBojo = peleNua.preencher.semOssos.map(porNome);
      const vertices = [
        ...triangulosSoltosDe(origem, ossosBojo, daPeca),
        ...bojosSemPele(origem, ossosBojo, daPeca, malhaPele),
      ];
      corpo.recortes.registrarTriangulos(idPeca, malhaPele, pelePorBaixo(malhaPele, origem, vertices, seios));
      preencher = { origem, vertices };
    }
    /** Criado na primeira vez: os glúteos religam a malha da roupa a outro esqueleto depois daqui. */
    let enchimento = null;
    let mapaNua = null;
    corpo.recortes.aoDefinir(idPeca, (visivel) => {
      if (!visivel && !mapaNua) {
        mapaNua = criarTexturaPeleNua({
          malhaPele,
          roupa: corpo.recortes
            .malhasDa(idPeca)
            .filter((malha) => malha !== malhaPele)
            .map((malha) => ({ malha, triangulos: corpo.recortes.triangulosDa(idPeca, malha) })),
          seios,
          frente: grupo.getWorldDirection(new THREE.Vector3()),
        });
      }
      if (!visivel && preencher && !enchimento) {
        const cores = coresDaPeleProxima(malhaPele, mapaNua, preencher.origem, preencher.vertices);
        enchimento = criarEnchimentoPele(preencher.origem, preencher.vertices, corPele, cores);
        malhas.push(enchimento);
      }
      malhaPele.material.map = visivel ? mapaVestida : mapaNua;
      malhaPele.material.needsUpdate = true;
      if (enchimento) enchimento.visible = !visivel;
    });
  }
  if (cfg.pompom) montarPompom(corpo, porNome(cfg.pompom));
  if (cfg.seios) {
    corpo.fisicaSeios = criarFisicaSeios({
      lados: cfg.seios.map((cadeia) => cadeia.map(porNome)),
      malhas: malhas.filter((m) => m.isSkinnedMesh && m.visible),
      preset: presetSeios,
    });
  }
  if (cfg.coxas) {
    const malhasPele = malhas.filter((m) => m.isSkinnedMesh && m.visible);
    const lados = prepararGluteos(
      malhasPele,
      { esquerda: porNome(cfg.coxas.esquerda), direita: porNome(cfg.coxas.direita) },
      (osso) => cfg.semGemeo?.test(osso.name),
    );
    corpo.fisicaGluteos = criarFisicaGluteos({ lados, preset: presetGluteos });
  }
  carregados.set(id, corpo);
  return corpo;
}

/** Corpos já carregados (para a página trocar visibilidade). */
export function corposCarregados() {
  return carregados.values();
}

/** Põe a nossa cabeça no osso da cabeça do corpo com o encaixe calculado. */
export function encaixarCabeca(cabeca, pai, encaixe) {
  pai.add(cabeca);
  cabeca.position.copy(encaixe.posicao);
  cabeca.quaternion.copy(encaixe.giro);
  cabeca.scale.copy(encaixe.escala);
}
