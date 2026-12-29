import * as THREE from "three";
import { COR_NEVOA, DIRECAO_SOL } from "../materiais/atmosfera.js";

const SOMBRA = { distancia: 60, meia: 24, mapa: 2048 };

/** Luz difusa de céu encoberto, sombra presa à grade de texels e grading da selva. */
export function criarAmbienteSelva({ grupo, reflexo }) {
  const sol = new THREE.DirectionalLight(0xfff0d6, 2.6);
  sol.castShadow = true;
  sol.shadow.mapSize.set(SOMBRA.mapa, SOMBRA.mapa);
  const cam = sol.shadow.camera;
  cam.left = cam.bottom = -SOMBRA.meia;
  cam.right = cam.top = SOMBRA.meia;
  cam.near = 1;
  cam.far = SOMBRA.distancia * 2;
  sol.shadow.bias = -0.0004;
  sol.shadow.normalBias = 0.04;
  sol.shadow.radius = 3;
  const hemisferio = new THREE.HemisphereLight(0xcfe0e2, 0x4a5234, 1.9);
  /* Preenchimento suave do lado oposto, para as sombras não fecharem. */
  const preenchimento = new THREE.DirectionalLight(0xc8d8e0, 0.7);
  preenchimento.position.set(0.6, 0.4, -0.7);
  grupo.add(sol, sol.target, hemisferio, preenchimento);

  const texel = (SOMBRA.meia * 2) / SOMBRA.mapa;
  const base = new THREE.Matrix4().lookAt(DIRECAO_SOL, new THREE.Vector3(), new THREE.Vector3(0, 1, 0));
  const inversa = base.clone().invert();
  const p = new THREE.Vector3();
  function seguirSombra(alvo) {
    p.copy(alvo).applyMatrix4(inversa);
    p.x = Math.round(p.x / texel) * texel;
    p.y = Math.round(p.y / texel) * texel;
    p.applyMatrix4(base);
    sol.target.position.copy(p);
    sol.position.copy(p).addScaledVector(DIRECAO_SOL, SOMBRA.distancia);
  }

  const grading = { vinheta: 0.34, saturacao: 1.05, contraste: 1.08, sombras: new THREE.Color(0x4a5e62), luzes: new THREE.Color(0xf2e6cc), grao: 0.018 };
  const configuracao = {
    fundo: new THREE.Color(COR_NEVOA),
    /* Os materiais da selva têm névoa própria; esta vale para os personagens. */
    neblina: { tipo: "exponencial", cor: COR_NEVOA, densidade: 0.0025 },
    exposicao: 1.0,
    reflexo,
    intensidadeReflexo: 0.6,
    visao: { perto: 0.1, longe: 1200 },
    posProcesso: { bloom: { forca: 0.35, raio: 0.55, limiar: 1.3 }, grading },
  };

  const calma = { sombras: grading.sombras.clone(), luzes: grading.luzes.clone() };
  const tensa = { sombras: new THREE.Color(0x5a4a4a), luzes: new THREE.Color(0xffd8b0) };
  let tensao = 0;
  let alvo = 0;

  return {
    configuracao,
    seguirSombra,
    sol,
    /** Esquenta o grading durante a luta. */
    definirTensao(ligada) {
      alvo = ligada ? 1 : 0;
    },
    atualizar(dt) {
      if (tensao === alvo) return;
      tensao += (alvo - tensao) * (1 - Math.exp(-2 * dt));
      if (Math.abs(alvo - tensao) < 0.002) tensao = alvo;
      grading.sombras.lerpColors(calma.sombras, tensa.sombras, tensao);
      grading.luzes.lerpColors(calma.luzes, tensa.luzes, tensao);
      grading.vinheta = 0.34 + tensao * 0.12;
      grading.contraste = 1.08 + tensao * 0.05;
    },
    liberar() {
      sol.dispose();
      hemisferio.dispose();
      preenchimento.dispose();
    },
  };
}
