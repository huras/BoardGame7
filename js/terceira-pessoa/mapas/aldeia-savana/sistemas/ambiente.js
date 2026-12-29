import * as THREE from "three";
import { misturar } from "../../../menus/comum/ruido.js";
import { CABANAS } from "../layout/layout-aldeia.js";
import { COR_NEVOA, COR_SOL, DIRECAO_SOL } from "./ceu.js";

const SOMBRA = { distancia: 55, meia: 24, mapa: 2048 };
const FORA = { exposicao: 1.12, vinheta: 0.26, saturacao: 1.02, contraste: 1.05 };
const DENTRO = { exposicao: 1.52, vinheta: 0.36, saturacao: 0.98, contraste: 1.03 };

/** Luz quente de fim de tarde, sombra que acompanha o jogador e o fogo das cabanas próximas. */
export function criarAmbienteAldeia({ grupo, renderer, reflexo }) {
  const sol = new THREE.DirectionalLight(COR_SOL, 2.8);
  sol.castShadow = true;
  sol.shadow.mapSize.set(SOMBRA.mapa, SOMBRA.mapa);
  const cam = sol.shadow.camera;
  cam.left = cam.bottom = -SOMBRA.meia;
  cam.right = cam.top = SOMBRA.meia;
  cam.near = 1;
  cam.far = SOMBRA.distancia * 2;
  sol.shadow.bias = -0.0004;
  sol.shadow.normalBias = 0.03;
  const hemisferio = new THREE.HemisphereLight(0xd8d0c0, 0x7a6248, 1.55);
  const preenchimento = new THREE.DirectionalLight(0xe0c8a0, 0.85);
  preenchimento.position.set(-0.5, 0.3, -0.4);
  grupo.add(sol, sol.target, hemisferio, preenchimento);

  const fogos = [0, 1].map(() => {
    const l = new THREE.PointLight(0xff9a4a, 0, 11, 1.4);
    grupo.add(l);
    return { luz: l, cabana: null, forca: 0 };
  });
  let tempo = 0;
  let dentro = 0;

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

  const grading = {
    vinheta: FORA.vinheta, saturacao: FORA.saturacao, contraste: FORA.contraste,
    sombras: new THREE.Color(0x6a5848), luzes: new THREE.Color(0xffe0b8), grao: 0.012,
  };
  const configuracao = {
    fundo: new THREE.Color(COR_NEVOA),
    neblina: { tipo: "exponencial", cor: COR_NEVOA, densidade: 0.0016 },
    exposicao: FORA.exposicao,
    reflexo,
    intensidadeReflexo: 0.55,
    visao: { perto: 0.1, longe: 1400 },
    posProcesso: { bloom: { forca: 0.18, raio: 0.4, limiar: 1.6 }, grading },
  };

  const ordem = CABANAS.map((c) => ({ c, d: 0 }));

  return {
    configuracao,
    seguirSombra,
    get dentro() {
      return dentro;
    },
    atualizar(dt, foco, naCabana) {
      tempo += dt;
      for (const o of ordem) o.d = Math.hypot(o.c.x - foco.x, o.c.z - foco.z);
      ordem.sort((a, b) => a.d - b.d);
      const desejadas = [ordem[0].c, ordem[1].c];
      const livres = desejadas.filter((c) => !fogos.some((l) => l.cabana === c));
      fogos.forEach((l, i) => {
        const manter = desejadas.includes(l.cabana);
        l.forca += ((manter ? 1 : 0) - l.forca) * (1 - Math.exp(-6 * dt));
        if (!manter && (l.forca < 0.05 || !l.cabana)) {
          l.cabana = livres.shift() ?? null;
          if (l.cabana) l.luz.position.set(l.cabana.fogo[0], l.cabana.y + 0.45, l.cabana.fogo[1]);
        }
        const treme = 0.88 + Math.sin(tempo * 11 + i) * 0.08;
        l.luz.intensity = l.cabana ? 6.4 * l.forca * treme : 0;
      });
      const alvo = naCabana ? 1 : 0;
      dentro += (alvo - dentro) * (1 - Math.exp(-1.8 * dt));
      grading.vinheta = misturar(FORA.vinheta, DENTRO.vinheta, dentro);
      grading.saturacao = misturar(FORA.saturacao, DENTRO.saturacao, dentro);
      grading.contraste = misturar(FORA.contraste, DENTRO.contraste, dentro);
      if (renderer) renderer.toneMappingExposure = misturar(FORA.exposicao, DENTRO.exposicao, dentro);
      hemisferio.intensity = misturar(1.55, 1.35, dentro);
    },
    liberar() {
      sol.dispose();
      hemisferio.dispose();
      preenchimento.dispose();
      for (const l of fogos) l.luz.dispose();
    },
  };
}
