/**
 * Balões de emoção (folha RPG Maker VX Ace: 8 quadros × 10 linhas, 32px).
 * Mesma folha do projeto Pokémon AI — assets/ui/emocoes.png.
 */

import * as THREE from "three";

const URL_FOLHA = "assets/ui/emocoes.png";
const COLUNAS = 8;
const LINHAS = 10;

export const EMOCAO = Object.freeze({
  EXCLAMACAO: 0,
  PERGUNTA: 1,
  MUSICA: 2,
  CORACAO: 3,
  RAIVA: 4,
  SUOR: 5,
  TEIA: 6,
  RETICENCIAS: 7,
  LAMPADA: 8,
  SONO: 9,
});

/** Entrada: a folha inteira (balão surgindo + pontinhos) uma vez. */
const ENTRADA_S = 0.8;
/** Depois, "digitando": . → .. → ... (segura o último). */
const CICLO_DIGITANDO = Object.freeze([
  { quadro: 1, s: 0.22 },
  { quadro: 2, s: 0.22 },
  { quadro: 3, s: 1.1 },
]);
const CICLO_DIGITANDO_S = CICLO_DIGITANDO.reduce((soma, p) => soma + p.s, 0);
const QUADRO_PARADO = COLUNAS - 1;

/** @type {Promise<THREE.Texture | null> | null} */
let folhaPromessa = null;

function carregarFolha() {
  folhaPromessa ??= new THREE.TextureLoader()
    .loadAsync(URL_FOLHA)
    .then((textura) => {
      textura.colorSpace = THREE.SRGBColorSpace;
      textura.magFilter = THREE.NearestFilter;
      textura.minFilter = THREE.NearestFilter;
      textura.generateMipmaps = false;
      return textura;
    })
    .catch(() => {
      console.warn("Folha de emoções ausente", URL_FOLHA);
      return null;
    });
  return folhaPromessa;
}

/**
 * @param {number} idade segundos desde que o balão apareceu
 */
function quadroDaReticencia(idade) {
  if (idade < ENTRADA_S) return Math.min(COLUNAS - 1, Math.floor((idade / ENTRADA_S) * COLUNAS));
  let t = (idade - ENTRADA_S) % CICLO_DIGITANDO_S;
  for (const passo of CICLO_DIGITANDO) {
    if (t < passo.s) return passo.quadro;
    t -= passo.s;
  }
  return QUADRO_PARADO;
}

/**
 * Balão em billboard. `ancora` é o ponto do balão (0–1, origem embaixo à
 * esquerda) que fica na posição dada — o padrão põe o rabicho no ponto e o
 * balão cresce pra cima e pra direita na tela (canto superior direito da cabeça).
 * @param {{
 *   linha?: number,
 *   tamanho?: number,
 *   ancora?: { x: number, y: number },
 *   reduzirMovimento?: () => boolean,
 * }} [opcoes]
 */
export async function criarBalaoEmocao(opcoes = {}) {
  const linha = Math.max(0, Math.min(LINHAS - 1, opcoes.linha ?? EMOCAO.RETICENCIAS));
  const tamanho = opcoes.tamanho ?? 0.2;
  // Ponta do rabicho na folha (canto inferior esquerdo de cada quadro)
  const ancora = opcoes.ancora ?? { x: 0.3, y: 0.04 };
  const reduzir = opcoes.reduzirMovimento ?? (() => false);

  const folha = await carregarFolha();
  if (!folha) return null;

  const textura = folha.clone();
  textura.repeat.set(1 / COLUNAS, 1 / LINHAS);
  textura.offset.y = 1 - (linha + 1) / LINHAS;

  const material = new THREE.SpriteMaterial({
    map: textura,
    transparent: true,
    alphaTest: 0.1,
    depthWrite: false,
    toneMapped: false,
  });
  const sprite = new THREE.Sprite(material);
  sprite.name = "balao-emocao";
  sprite.center.set(ancora.x, ancora.y);
  sprite.scale.set(tamanho, tamanho, 1);
  sprite.renderOrder = 3;

  const nascimento = performance.now();
  const base = new THREE.Vector3();
  let quadroAtual = -1;

  function definirQuadro(quadro) {
    if (quadro === quadroAtual) return;
    quadroAtual = quadro;
    textura.offset.x = quadro / COLUNAS;
  }
  definirQuadro(0);

  return {
    objeto: sprite,
    /** @param {THREE.Vector3} ponto onde fica a âncora do balão, no espaço do pai */
    posicionar(ponto) {
      base.copy(ponto);
    },
    /** Por quadro: anima os pontinhos e um leve flutuar. */
    atualizar() {
      sprite.position.copy(base);
      if (reduzir()) {
        definirQuadro(QUADRO_PARADO);
        return;
      }
      const idade = (performance.now() - nascimento) / 1000;
      definirQuadro(quadroDaReticencia(idade));
      sprite.position.y += Math.sin(idade * 2.6) * tamanho * 0.06;
    },
    destruir() {
      sprite.removeFromParent();
      material.dispose();
      textura.dispose();
    },
  };
}
