import * as THREE from "three";
import { criarOpcoesParticula, criarParticulas } from "../particulas.js";

const BRANCO = new THREE.Color(1, 1, 1);

/**
 * Cacos de vidro: chuva de pontos claros que caem, pousam no chão e ficam brilhando um tempo
 * (reflexo) antes de sumir. Um pool só para todas as instalações.
 * @param {THREE.Object3D} pai
 */
export function criarEstilhacos(pai) {
  const cacos = criarParticulas(pai, { capacidade: 1800, suave: 0.25 });
  const o = criarOpcoesParticula();
  const v = new THREE.Vector3();
  const corCaco = new THREE.Color();

  /**
   * @param {THREE.Vector3} ponto de onde saem
   * @param {THREE.Vector3} eixo direção média (normal da superfície ou para baixo)
   * @param {THREE.ColorRepresentation} cor tom do vidro
   * @param {number} quantidade
   * @param {number} chao altura onde pousam
   * @param {number} [forca] velocidade de saída (m/s)
   */
  function emitir(ponto, eixo, cor, quantidade, chao, forca = 2.2) {
    corCaco.set(cor);
    o.gravidade = 1;
    o.arrasto = 0.35;
    o.chao = chao + 0.01;
    o.alfaFim = 0;
    for (let k = 0; k < quantidade; k += 1) {
      v.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(1.6).add(eixo).normalize();
      v.multiplyScalar(forca * (0.35 + Math.random() * 0.9));
      // Uns poucos cacos saem quase brancos (pegando a luz), o resto no tom do vidro.
      o.cor.copy(corCaco).lerp(BRANCO, Math.random() < 0.25 ? 0.8 : Math.random() * 0.3);
      o.corFim = null;
      o.alfa = 0.85 + Math.random() * 0.15;
      o.tamanho = 0.012 + Math.random() * 0.022;
      o.tamanhoFim = o.tamanho * 0.9;
      o.vida = 3 + Math.random() * 4;
      cacos.emitir(ponto, v, o);
    }
  }

  return {
    emitir,
    atualizar: (dt) => cacos.atualizar(dt),
    limpar: () => cacos.limpar(),
    liberar: () => cacos.liberar(),
    get total() {
      return cacos.total;
    },
  };
}
