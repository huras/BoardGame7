import * as THREE from "three";

/** O FBX pode trazer "mixamorig:Hips", "mixamorigHips" ou "mixamorig1:Hips". */
export const PREFIXO_MIXAMO = /^mixamorig\d*[:_]?/i;
const DEDOS = ["Thumb", "Index", "Middle", "Ring", "Pinky"];

/** Osso seguinte de cada osso, usado para saber para onde ele aponta na pose de repouso. */
function montarFilhos() {
  const filhos = {
    Spine: "Spine1",
    Spine1: "Spine2",
    Spine2: "Neck",
    Neck: "Head",
    Head: "HeadTop_End",
  };
  for (const l of ["Left", "Right"]) {
    Object.assign(filhos, {
      [`${l}Shoulder`]: `${l}Arm`,
      [`${l}Arm`]: `${l}ForeArm`,
      [`${l}ForeArm`]: `${l}Hand`,
      [`${l}Hand`]: `${l}HandMiddle1`,
      [`${l}UpLeg`]: `${l}Leg`,
      [`${l}Leg`]: `${l}Foot`,
      [`${l}Foot`]: `${l}ToeBase`,
      [`${l}ToeBase`]: `${l}Toe_End`,
    });
    for (const dedo of DEDOS) {
      for (let i = 1; i <= 3; i += 1) filhos[`${l}Hand${dedo}${i}`] = `${l}Hand${dedo}${i + 1}`;
    }
  }
  return filhos;
}
const FILHOS = montarFilhos();

const quatTemp = new THREE.Quaternion();
const posTemp = new THREE.Vector3();

/** Rotação no espaço da raiz (ignora onde a raiz está na cena). */
export function quatNaRaiz(no, invRaiz, alvo = new THREE.Quaternion()) {
  return no.getWorldQuaternion(alvo).premultiply(invRaiz);
}

export function posNaRaiz(no, invMatrizRaiz, alvo = new THREE.Vector3()) {
  return no.getWorldPosition(alvo).applyMatrix4(invMatrizRaiz);
}

/** Põe o osso com a rotação `quat` dada no espaço da raiz (o pai precisa estar atualizado). */
export function definirQuatNaRaiz(no, quat, invRaiz) {
  quatNaRaiz(no.parent, invRaiz, quatTemp).invert();
  no.quaternion.copy(quatTemp).multiply(quat);
}

/** @param {Record<string, THREE.Object3D>} articulacoes */
export function capturarPose(articulacoes) {
  return new Map(
    Object.entries(articulacoes).map(([nome, no]) => [nome, { q: no.quaternion.clone(), p: no.position.clone() }]),
  );
}

export function restaurarPose(grupo, articulacoes, pose) {
  for (const [nome, no] of Object.entries(articulacoes)) {
    const { q, p } = pose.get(nome);
    no.quaternion.copy(q);
    no.position.copy(p);
  }
  grupo.updateMatrixWorld(true);
}

/**
 * Esqueleto Mixamo de origem (raiz de um FBX): ossos por nome sem prefixo e pose de repouso
 * no espaço da raiz, lida antes de qualquer animação tocar.
 * @param {THREE.Object3D} raiz
 * @param {Record<string, unknown>} [articulacoes] nomes aceitos (os do personagem); sem ela, todos os ossos
 */
export function lerFonteMixamo(raiz, articulacoes) {
  const ossos = new Map();
  raiz.traverse((obj) => {
    const chave = obj.name.replace(PREFIXO_MIXAMO, "");
    if (articulacoes ? !(chave in articulacoes) : !obj.isBone) return;
    if (!ossos.has(chave) || (obj.isBone && !ossos.get(chave).isBone)) ossos.set(chave, obj);
  });
  if (!ossos.has("Hips")) throw new Error("O arquivo não usa o esqueleto do Mixamo.");

  raiz.updateMatrixWorld(true);
  const invRaiz = quatNaRaiz(raiz, new THREE.Quaternion()).invert();
  const invMatriz = raiz.matrixWorld.clone().invert();
  const repouso = new Map();
  for (const [chave, osso] of ossos) {
    repouso.set(chave, { q: quatNaRaiz(osso, invRaiz), p: posNaRaiz(osso, invMatriz) });
  }
  return { raiz, ossos, repouso, invRaiz, invMatriz };
}

/**
 * Passa a pose atual de um esqueleto Mixamo para as articulações do personagem.
 * A pose de repouso do arquivo (T, A ou outra) é casada com a do personagem alinhando a direção
 * de cada osso, e o movimento é aplicado como diferença em relação a esse repouso.
 * @param {{ grupo: THREE.Object3D, articulacoes: Record<string, THREE.Object3D> }} personagem
 * @param {ReturnType<typeof lerFonteMixamo>} fonte
 * @param {{ manterRepouso?: string[], poseRepouso?: Map<string, { q: THREE.Quaternion, p: THREE.Vector3 }> }} [opcoes]
 *   manterRepouso: ossos que guardam o ângulo próprio (ex.: pés modelados em salto alto).
 *   poseRepouso: pose de repouso do personagem (padrão: a atual).
 */
export function criarRetargetMixamo(personagem, fonte, { manterRepouso = [], poseRepouso } = {}) {
  const { grupo, articulacoes } = personagem;
  const entradas = Object.entries(articulacoes);
  const repousoProprio = new Set(manterRepouso);
  const pose = poseRepouso ?? capturarPose(articulacoes);

  const invRaizPersonagem = () => quatNaRaiz(grupo, new THREE.Quaternion()).invert();

  /** Gira o personagem para apontar os ossos como no repouso do arquivo e guarda o resultado. */
  function calibrar() {
    restaurarPose(grupo, articulacoes, pose);
    const invRaiz = invRaizPersonagem();
    const invMatriz = grupo.matrixWorld.clone().invert();
    const repouso = new Map();
    const dirNossa = new THREE.Vector3();
    const dirFonte = new THREE.Vector3();
    const giro = new THREE.Quaternion();

    for (const [nome, no] of entradas) {
      const filho = FILHOS[nome];
      const nosso = filho && articulacoes[filho];
      if (nosso && !repousoProprio.has(nome) && fonte.repouso.has(nome) && fonte.repouso.has(filho)) {
        no.updateWorldMatrix(true, true);
        dirNossa.copy(posNaRaiz(nosso, invMatriz)).sub(posNaRaiz(no, invMatriz, posTemp));
        dirFonte.copy(fonte.repouso.get(filho).p).sub(fonte.repouso.get(nome).p);
        if (dirNossa.lengthSq() > 1e-10 && dirFonte.lengthSq() > 1e-10) {
          giro.setFromUnitVectors(dirNossa.normalize(), dirFonte.normalize());
          definirQuatNaRaiz(no, quatNaRaiz(no, invRaiz).premultiply(giro), invRaiz);
        }
      }
      repouso.set(nome, quatNaRaiz(no, invRaiz));
    }

    const alturaNossa = posNaRaiz(articulacoes.Hips, invMatriz).y;
    const alturaFonte = fonte.repouso.get("Hips")?.p.y ?? 0;
    restaurarPose(grupo, articulacoes, pose);
    return { repouso, escala: alturaFonte > 1e-6 ? alturaNossa / alturaFonte : 0 };
  }

  const calibracao = calibrar();
  const atual = new THREE.Quaternion();
  const alvo = new THREE.Quaternion();

  /**
   * Copia a pose da fonte (a raiz precisa estar com as matrizes atualizadas).
   * @param {boolean} [noLugar] descarta o deslocamento horizontal do quadril
   */
  function aplicar(noLugar = true) {
    const invNossa = invRaizPersonagem();
    for (const [nome, no] of entradas) {
      const osso = fonte.ossos.get(nome);
      if (!osso) continue;
      quatNaRaiz(osso, fonte.invRaiz, atual);
      alvo
        .copy(fonte.repouso.get(nome).q)
        .invert()
        .premultiply(atual)
        .multiply(calibracao.repouso.get(nome));
      definirQuatNaRaiz(no, alvo, invNossa);
    }

    const quadril = articulacoes.Hips;
    const desloc = posNaRaiz(fonte.ossos.get("Hips"), fonte.invMatriz)
      .sub(fonte.repouso.get("Hips").p)
      .multiplyScalar(calibracao.escala);
    if (noLugar) {
      desloc.x = 0;
      desloc.z = 0;
    }
    desloc.applyQuaternion(quatNaRaiz(quadril.parent, invNossa, quatTemp).invert());
    quadril.position.copy(pose.get("Hips").p).add(desloc);
  }

  /**
   * Lê a pose da fonte sem tocar no personagem: grava em `saida` a rotação de cada osso
   * no espaço da raiz do personagem (para mesclar camadas por cima da pose principal).
   * @param {Map<string, THREE.Quaternion>} saida
   * @param {Iterable<string>} nomes
   */
  function amostrar(saida, nomes) {
    for (const nome of nomes) {
      const osso = fonte.ossos.get(nome);
      const calib = calibracao.repouso.get(nome);
      if (!osso || !calib) continue;
      let q = saida.get(nome);
      if (!q) {
        q = new THREE.Quaternion();
        saida.set(nome, q);
      }
      quatNaRaiz(osso, fonte.invRaiz, atual);
      q.copy(fonte.repouso.get(nome).q).invert().premultiply(atual).multiply(calib);
    }
    return saida;
  }

  return {
    aplicar,
    amostrar,
    /** Quanto a fonte encolhe/estica para o personagem (altura do quadril). */
    escala: calibracao.escala,
  };
}
