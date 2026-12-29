import * as THREE from "three";
import { COR_HORIZONTE, DIRECAO_SOL } from "../fundo/ceu.js";

/** Luz, neblina e grading por zona, misturados com suavidade. */
const ZONAS = {
  cidade: { neblina: COR_HORIZONTE, densidade: 0.0022, ceu: 0xd8ecf2, chao: 0xb07a52, hemisferio: 1.5, sol: 0xffe2b8, intensidade: 3.1, exposicao: 1.0, reflexo: 0.55, sombras: 0x6a5a78, luzes: 0xffd8a8, vinheta: 0.28, saturacao: 1.08 },
  obras: { neblina: 0xeed8b4, densidade: 0.0024, ceu: 0xdceaf0, chao: 0xa88060, hemisferio: 1.55, sol: 0xffe6c4, intensidade: 3.0, exposicao: 1.0, reflexo: 0.6, sombras: 0x665e78, luzes: 0xffdcb0, vinheta: 0.3, saturacao: 1.05 },
  sala: { neblina: 0xead6b8, densidade: 0.0018, ceu: 0xfff0dc, chao: 0x8a6a50, hemisferio: 1.7, sol: 0xffd9a0, intensidade: 3.2, exposicao: 1.08, reflexo: 0.8, sombras: 0x5e5470, luzes: 0xffd090, vinheta: 0.38, saturacao: 1.1 },
};
const NOMES = Object.keys(ZONAS);
const CAMPOS_COR = ["neblina", "ceu", "chao", "sol", "sombras", "luzes"];
const SOMBRA = { distancia: 60, meia: 22, mapa: 2048 };

export function criarAmbienteFuga({ grupo, reflexo }) {
  const zonas = NOMES.map((n) => ZONAS[n]);
  const cores = Object.fromEntries(CAMPOS_COR.map((c) => [c, zonas.map((z) => new THREE.Color(z[c]))]));
  const z0 = ZONAS.cidade;

  const sol = new THREE.DirectionalLight(z0.sol, z0.intensidade);
  sol.castShadow = true;
  sol.shadow.mapSize.set(SOMBRA.mapa, SOMBRA.mapa);
  const cam = sol.shadow.camera;
  cam.left = cam.bottom = -SOMBRA.meia;
  cam.right = cam.top = SOMBRA.meia;
  cam.near = 1;
  cam.far = SOMBRA.distancia * 2;
  sol.shadow.bias = -0.0004;
  sol.shadow.normalBias = 0.04;
  const hemisferio = new THREE.HemisphereLight(z0.ceu, z0.chao, z0.hemisferio);
  grupo.add(sol, sol.target, hemisferio);

  // Prende a sombra à grade de texels no espaço da luz.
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

  const configuracao = {
    fundo: new THREE.Color(z0.neblina),
    neblina: { tipo: "exponencial", cor: z0.neblina, densidade: z0.densidade },
    exposicao: z0.exposicao,
    reflexo,
    intensidadeReflexo: z0.reflexo,
    visao: { perto: 0.15, longe: 1800 },
    posProcesso: {
      bloom: { forca: 0.45, raio: 0.5, limiar: 1.4 },
      grading: { vinheta: z0.vinheta, saturacao: z0.saturacao, contraste: 1.06, sombras: new THREE.Color(z0.sombras), luzes: new THREE.Color(z0.luzes), grao: 0.015 },
    },
  };

  const pesos = [1, 0, 0];
  const alvos = [1, 0, 0];
  let mudou = true;
  const num = (campo) => zonas.reduce((s, z, i) => s + z[campo] * pesos[i], 0);
  const cor = (destino, campo) => {
    destino.setRGB(0, 0, 0);
    cores[campo].forEach((c, i) => {
      destino.r += c.r * pesos[i];
      destino.g += c.g * pesos[i];
      destino.b += c.b * pesos[i];
    });
    return destino;
  };

  return {
    configuracao,
    seguirSombra,
    sol,
    get pesoSala() {
      return pesos[2];
    },
    definirZona(nome) {
      const i = Math.max(0, NOMES.indexOf(nome));
      for (let k = 0; k < alvos.length; k += 1) alvos[k] = k === i ? 1 : 0;
    },
    atualizar(dt, renderer) {
      const a = 1 - Math.exp(-2.5 * dt);
      for (let k = 0; k < pesos.length; k += 1) {
        const antes = pesos[k];
        pesos[k] += (alvos[k] - pesos[k]) * a;
        if (Math.abs(alvos[k] - pesos[k]) < 0.002) pesos[k] = alvos[k];
        if (antes !== pesos[k]) mudou = true;
      }
      if (!mudou) return;
      mudou = false;
      cor(hemisferio.color, "ceu");
      cor(hemisferio.groundColor, "chao");
      hemisferio.intensity = num("hemisferio");
      cor(sol.color, "sol");
      sol.intensity = num("intensidade");
      cor(configuracao.fundo, "neblina");
      const g = configuracao.posProcesso.grading;
      cor(g.sombras, "sombras");
      cor(g.luzes, "luzes");
      g.vinheta = num("vinheta");
      g.saturacao = num("saturacao");
      const cena = grupo.parent;
      if (cena?.fog?.isFogExp2) {
        cena.fog.color.copy(configuracao.fundo);
        cena.fog.density = num("densidade");
      }
      if (cena?.background?.isColor) cena.background.copy(configuracao.fundo);
      if (cena) cena.environmentIntensity = num("reflexo");
      renderer.toneMappingExposure = num("exposicao");
    },
    liberar() {
      sol.dispose();
      hemisferio.dispose();
    },
  };
}
