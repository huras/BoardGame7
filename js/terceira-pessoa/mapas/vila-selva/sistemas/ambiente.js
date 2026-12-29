import * as THREE from "three";
import { misturar } from "../../../menus/comum/ruido.js";
import { CABANAS } from "../layout/layout-vila.js";
import { COR_NEVOA_VILA, COR_SOL_VILA, DIRECAO_SOL_VILA } from "../materiais/materiais-vila.js";

const SOMBRA = { distancia: 60, meia: 26, mapa: 2048 };
const FORA = { exposicao: 1.12, vinheta: 0.3, saturacao: 0.92, contraste: 1.07, sombras: new THREE.Color(0x46606e), luzes: new THREE.Color(0xffe4c0) };
const DENTRO = { exposicao: 1.6, vinheta: 0.45, saturacao: 0.9, contraste: 1.04, sombras: new THREE.Color(0x5c4e44), luzes: new THREE.Color(0xffcf94) };

/** Sol quente sobre a vila, preenchimento frio, sombra que acompanha o jogador e adaptação ao entrar. */
export function criarAmbienteVila({ grupo, renderer, reflexo }) {
  const sol = new THREE.DirectionalLight(COR_SOL_VILA, 3.3);
  sol.castShadow = true;
  sol.shadow.mapSize.set(SOMBRA.mapa, SOMBRA.mapa);
  const cam = sol.shadow.camera;
  cam.left = cam.bottom = -SOMBRA.meia;
  cam.right = cam.top = SOMBRA.meia;
  cam.near = 1;
  cam.far = SOMBRA.distancia * 2;
  sol.shadow.bias = -0.0004;
  sol.shadow.normalBias = 0.035;
  sol.shadow.radius = 2.5;
  const hemisferio = new THREE.HemisphereLight(0xc8dcf2, 0x6a5e44, 2.0);
  const preenchimento = new THREE.DirectionalLight(0xa8c0e0, 0.7);
  preenchimento.position.set(-0.6, 0.35, -0.6);
  grupo.add(sol, sol.target, hemisferio, preenchimento);

  /* Par fixo de lampiões que vai para as cabanas mais próximas. */
  const lampioes = [0, 1].map(() => {
    const l = new THREE.PointLight(0xffb066, 0, 7, 1.5);
    grupo.add(l);
    return { luz: l, cabana: null, forca: 0 };
  });
  let tempo = 0;

  const texel = (SOMBRA.meia * 2) / SOMBRA.mapa;
  const base = new THREE.Matrix4().lookAt(DIRECAO_SOL_VILA, new THREE.Vector3(), new THREE.Vector3(0, 1, 0));
  const inversa = base.clone().invert();
  const p = new THREE.Vector3();
  function seguirSombra(alvo) {
    p.copy(alvo).applyMatrix4(inversa);
    p.x = Math.round(p.x / texel) * texel;
    p.y = Math.round(p.y / texel) * texel;
    p.applyMatrix4(base);
    sol.target.position.copy(p);
    sol.position.copy(p).addScaledVector(DIRECAO_SOL_VILA, SOMBRA.distancia);
  }

  const grading = { vinheta: FORA.vinheta, saturacao: FORA.saturacao, contraste: FORA.contraste, sombras: FORA.sombras.clone(), luzes: FORA.luzes.clone(), grao: 0.014 };
  const configuracao = {
    fundo: new THREE.Color(COR_NEVOA_VILA),
    neblina: { tipo: "exponencial", cor: COR_NEVOA_VILA, densidade: 0.002 },
    exposicao: FORA.exposicao,
    reflexo,
    intensidadeReflexo: 0.7,
    visao: { perto: 0.1, longe: 1200 },
    posProcesso: { bloom: { forca: 0.4, raio: 0.5, limiar: 1.4 }, grading },
  };

  let dentro = 0;
  const ordem = CABANAS.map((c) => ({ c, d: 0 }));

  function atualizarLampioes(dt, foco) {
    for (const o of ordem) o.d = Math.hypot(o.c.x - foco.x, o.c.z - foco.z);
    ordem.sort((a, b) => a.d - b.d);
    const desejadas = [ordem[0].c, ordem[1].c];
    const livres = desejadas.filter((c) => !lampioes.some((l) => l.cabana === c));
    lampioes.forEach((l, i) => {
      const manter = desejadas.includes(l.cabana);
      const alvo = manter ? 1 : 0;
      l.forca += (alvo - l.forca) * (1 - Math.exp(-6 * dt));
      if (!manter && (l.forca < 0.05 || !l.cabana)) {
        l.cabana = livres.shift() ?? null;
        if (l.cabana) {
          const c = l.cabana;
          /* Um pouco para o meio do cômodo, longe da parede. */
          const x = misturar(c.lampiao[0], c.x, 0.25);
          const z = misturar(c.lampiao[1], c.z, 0.25);
          l.luz.position.set(x, c.y + c.planta.lampiao.y + 0.4, z);
        }
      }
      const treme = 0.9 + Math.sin(tempo * 9 + i * 2) * 0.04 + Math.sin(tempo * 23 + i) * 0.03;
      l.luz.intensity = l.cabana ? 5 * l.forca * treme : 0;
    });
  }

  return {
    configuracao,
    seguirSombra,
    lampioes: lampioes.map((l) => l.luz),
    get dentro() {
      return dentro;
    },
    atualizar(dt, foco, naCabana) {
      tempo += dt;
      atualizarLampioes(dt, foco);
      const alvo = naCabana ? 1 : 0;
      dentro += (alvo - dentro) * (1 - Math.exp(-1.8 * dt));
      if (Math.abs(alvo - dentro) < 0.001) dentro = alvo;
      grading.vinheta = misturar(FORA.vinheta, DENTRO.vinheta, dentro);
      grading.saturacao = misturar(FORA.saturacao, DENTRO.saturacao, dentro);
      grading.contraste = misturar(FORA.contraste, DENTRO.contraste, dentro);
      grading.sombras.lerpColors(FORA.sombras, DENTRO.sombras, dentro);
      grading.luzes.lerpColors(FORA.luzes, DENTRO.luzes, dentro);
      if (renderer) renderer.toneMappingExposure = misturar(FORA.exposicao, DENTRO.exposicao, dentro);
      hemisferio.intensity = misturar(2.0, 1.5, dentro);
    },
    liberar() {
      sol.dispose();
      hemisferio.dispose();
      preenchimento.dispose();
      for (const l of lampioes) l.luz.dispose();
    },
  };
}
