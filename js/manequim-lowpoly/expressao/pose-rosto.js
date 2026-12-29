/**
 * Pose do rosto: todos os números que o renderizador precisa para desenhar o rosto.
 * Camadas (emoção, fala, olhar, piscar) só produzem poses ou deslocamentos parciais,
 * então misturar estados é interpolar números, como em blendshapes.
 *
 * Convenções:
 * - "esquerdo" é o lado esquerdo da personagem (+X do modelo).
 * - olharX > 0 olha para a esquerda dela; olharY > 0 olha para cima (ambos em -1..1).
 * - sobrancelha: altura > 0 sobe; inclinacaoInterna > 0 levanta a ponta de dentro (preocupação),
 *   < 0 abaixa (raiva); curva > 0 arqueia.
 * - boca: cantos > 0 sorri, < 0 entristece; largura 1 é a neutra; assimetria > 0 sobe o canto esquerdo.
 */

export function criarOlho() {
  return { abertura: 1, apertoInferior: 0, olharX: 0, olharY: 0, pupila: 1 };
}

export function criarSobrancelha() {
  return { altura: 0, inclinacaoInterna: 0, curva: 0 };
}

export function criarBoca() {
  return {
    abertura: 0,
    largura: 1,
    cantos: 0,
    arredondar: 0,
    dentesSup: 0,
    dentesInf: 0,
    lingua: 0,
    assimetria: 0,
  };
}

export function poseNeutra() {
  return {
    olhos: { esquerdo: criarOlho(), direito: criarOlho() },
    sobrancelhas: { esquerda: criarSobrancelha(), direita: criarSobrancelha() },
    boca: criarBoca(),
    rubor: 0,
  };
}

/** Copia todos os números de `origem` para `destino`, que precisa ter a mesma forma. */
export function copiarPose(destino, origem) {
  for (const chave of Object.keys(origem)) {
    const valor = origem[chave];
    if (typeof valor === "number") destino[chave] = valor;
    else copiarPose(destino[chave], valor);
  }
  return destino;
}

/** destino = a + (b - a) * t, campo a campo. */
export function misturarPoses(destino, a, b, t) {
  for (const chave of Object.keys(a)) {
    const va = a[chave];
    if (typeof va === "number") destino[chave] = va + (b[chave] - va) * t;
    else misturarPoses(destino[chave], va, b[chave], t);
  }
  return destino;
}

/**
 * Soma um deslocamento parcial (só os campos presentes) multiplicado por `peso`.
 * Atalhos aceitos no deslocamento: `olhos` e `sobrancelhas` com campos soltos valem para os dois lados.
 */
export function somarDeslocamento(pose, delta, peso = 1) {
  if (!delta || peso === 0) return pose;
  for (const chave of Object.keys(delta)) {
    const valor = delta[chave];
    if (typeof valor === "number") {
      if (chave in pose && typeof pose[chave] === "number") {
        pose[chave] += valor * peso;
      } else {
        for (const lado of Object.values(pose)) {
          if (lado && typeof lado === "object" && chave in lado) lado[chave] += valor * peso;
        }
      }
    } else if (pose[chave]) {
      somarDeslocamento(pose[chave], valor, peso);
    }
  }
  return pose;
}

const LIMITES = {
  olho: { abertura: [0, 1.3], apertoInferior: [0, 1], olharX: [-1, 1], olharY: [-1, 1], pupila: [0.5, 1.4] },
  sobrancelha: { altura: [-1, 1], inclinacaoInterna: [-1, 1], curva: [-1, 1] },
  boca: {
    abertura: [0, 1],
    largura: [0.45, 1.45],
    cantos: [-1, 1],
    arredondar: [0, 1],
    dentesSup: [0, 1],
    dentesInf: [0, 1],
    lingua: [0, 1],
    assimetria: [-1, 1],
  },
};

function limitarGrupo(obj, limites) {
  for (const [chave, [min, max]] of Object.entries(limites)) {
    obj[chave] = Math.min(max, Math.max(min, obj[chave]));
  }
}

/** Mantém a pose dentro do que o renderizador sabe desenhar. */
export function limitarPose(pose) {
  limitarGrupo(pose.olhos.esquerdo, LIMITES.olho);
  limitarGrupo(pose.olhos.direito, LIMITES.olho);
  limitarGrupo(pose.sobrancelhas.esquerda, LIMITES.sobrancelha);
  limitarGrupo(pose.sobrancelhas.direita, LIMITES.sobrancelha);
  limitarGrupo(pose.boca, LIMITES.boca);
  pose.rubor = Math.min(1, Math.max(0, pose.rubor));
  return pose;
}
