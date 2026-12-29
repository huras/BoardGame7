import * as THREE from "three";
import { ajustarSombraSol } from "../../comum/luz/sombra-sol.js";

/** Sol com sombra ajustada ao salão inteiro e preenchimento para o personagem. */
export function criarAmbienteGinasio({ grupo, renderer, sol: direcao, limites }) {
  const sol = new THREE.DirectionalLight(0xffecd0, 4.6);
  sol.castShadow = true;
  const lado = Math.min(4096, renderer?.capabilities.maxTextureSize ?? 2048);
  sol.shadow.mapSize.set(lado, lado);
  sol.shadow.bias = -0.0003;
  sol.shadow.normalBias = 0.03;
  sol.shadow.radius = 2;
  ajustarSombraSol(sol, direcao, limites);
  /* Os materiais do prédio ignoram esta luz; ela serve ao personagem. */
  const hemi = new THREE.HemisphereLight(0xdfe8ff, 0xb08868, 0.9);
  grupo.add(sol, sol.target, hemi);

  return {
    sol,
    configuracao: {
      fundo: new THREE.Color(0x9cc4ec),
      neblina: { tipo: "exponencial", cor: 0xc8d4e4, densidade: 0.0015 },
      exposicao: 1.0,
      reflexo: null,
      intensidadeReflexo: 0.6,
      visao: { perto: 0.1, longe: 1400 },
      posProcesso: {
        bloom: { forca: 0.35, raio: 0.6, limiar: 1.9 },
        grading: { vinheta: 0.25, saturacao: 1.05, contraste: 1.05, sombras: new THREE.Color(0x6c7c98), luzes: new THREE.Color(0xffe8cc), grao: 0.01 },
      },
    },
    liberar() {
      sol.dispose();
      hemi.dispose();
    },
  };
}
