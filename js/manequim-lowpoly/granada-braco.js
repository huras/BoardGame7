import * as THREE from "three";
import { criarBaseMorfo, criarMola, trecho } from "./morfo-braco.js";

/** Tambor de seis câmaras que gira um passo a cada lançamento. */
const TAMBOR = {
  aneis: [[-0.19, 0.046], [-0.2, 0.06], [-0.262, 0.06], [-0.272, 0.05]],
  recolhido: 0.06,
  janela: [0.18, 0.6],
  camaras: 6,
  raioCamara: 0.0145,
  distanciaCamara: 0.056,
  yCamara: -0.231,
};

/** Cano largo de boca aberta, com colar azul. */
const CANO = {
  aneis: [[-0.262, 0.036], [-0.27, 0.039], [-0.334, 0.039], [-0.34, 0.036], [-0.342, 0.028], [-0.33, 0.026]],
  colar: [[-0.276, 0.041], [-0.28, 0.044], [-0.293, 0.044], [-0.297, 0.041]],
  recolhido: 0.12,
  janela: [0.34, 0.88],
  yNucleo: -0.33,
  ySaida: -0.348,
};

const COICE = { distancia: 0.026, rigidez: 700, amortecimento: 34 };
const GIRO_TAMBOR = { rigidez: 520, amortecimento: 34 };
const COR_BRILHO = new THREE.Color(0x7dff6a);

/**
 * Lança-granadas de antebraço: tambor giratório e cano largo; a faixa indica a munição.
 * @param {{ antebraco: THREE.Object3D, materiais: Record<string, THREE.Material> }} opcoes
 */
export function criarGranadaBraco({ antebraco, materiais }) {
  const base = criarBaseMorfo(antebraco, "granada-braco", 73);
  const { raiz, deAneis, malha, guardar } = base;

  const seg = base.segmento(raiz, TAMBOR.recolhido, TAMBOR.janela);
  const tambor = new THREE.Group();
  seg.grupo.add(tambor);
  malha(deAneis(TAMBOR.aneis, { lados: 12 }), materiais.azul, tambor);

  const geoCamara = guardar(new THREE.CylinderGeometry(TAMBOR.raioCamara, TAMBOR.raioCamara, 0.05, 10));
  for (let k = 0; k < TAMBOR.camaras; k += 1) {
    const ang = (k / TAMBOR.camaras) * Math.PI * 2;
    const camara = malha(geoCamara, materiais.branco, tambor);
    camara.position.set(Math.sin(ang) * TAMBOR.distanciaCamara, TAMBOR.yCamara, Math.cos(ang) * TAMBOR.distanciaCamara);
  }

  const materialFaixa = base.materialBrilho(0x0c2a10);
  materialFaixa.toneMapped = true;
  const faixa = new THREE.Mesh(guardar(new THREE.TorusGeometry(0.052, 0.003, 5, 12)), materialFaixa);
  faixa.rotation.x = Math.PI / 2;
  faixa.position.y = -0.268;
  tambor.add(faixa);

  const cano = base.segmento(raiz, CANO.recolhido, CANO.janela);
  const corpoCano = new THREE.Group();
  cano.grupo.add(corpoCano);
  malha(deAneis(CANO.aneis, { tampas: false }), materiais.branco, corpoCano);
  malha(deAneis(CANO.colar), materiais.azul, corpoCano);

  const materialNucleo = base.materialBrilho();
  const nucleo = new THREE.Mesh(guardar(new THREE.CylinderGeometry(0.026, 0.026, 0.004, 18)), materialNucleo);
  nucleo.position.y = CANO.yNucleo;
  corpoCano.add(nucleo);

  const boca = new THREE.Object3D();
  boca.name = "boca-granada";
  boca.position.y = CANO.ySaida;
  corpoCano.add(boca);

  const coice = criarMola(COICE);
  const giro = criarMola(GIRO_TAMBOR);
  const estado = { municao: 1, flash: 0, tempo: 0, passo: 0 };
  let progresso = 0;

  function definirProgresso(t) {
    progresso = THREE.MathUtils.clamp(t, 0, 1);
    raiz.visible = progresso > 0.12;
    seg.aplicar(progresso);
    cano.aplicar(progresso);
  }

  /** @param {number} fracao 0..1 de granadas disponíveis */
  function definirMunicao(fracao) {
    estado.municao = fracao;
  }

  /** Coice, clarão e um passo do tambor. */
  function dispararFlash() {
    estado.flash = 1;
    coice.chutar(COICE.distancia * COICE.rigidez * 0.12);
    estado.passo += 1;
    giro.definirAlvo((estado.passo * Math.PI * 2) / TAMBOR.camaras);
  }

  function atualizar(dt) {
    estado.tempo += dt;
    estado.flash = Math.max(0, estado.flash - dt * 6);
    corpoCano.position.y = coice.atualizar(dt);
    tambor.rotation.y = giro.atualizar(dt);

    const pronto = THREE.MathUtils.smoothstep(trecho(progresso, [0.8, 1]), 0, 1);
    const respira = 0.8 + 0.2 * Math.sin(estado.tempo * 3.2);
    materialFaixa.emissive.copy(COR_BRILHO);
    materialFaixa.emissiveIntensity = (0.3 + estado.municao * 1.6 * respira + estado.flash * 2) * pronto;
    materialNucleo.emissive.copy(COR_BRILHO);
    materialNucleo.emissiveIntensity = (0.6 + estado.municao * 1.4 + estado.flash * 7) * pronto;
  }

  definirProgresso(0);
  atualizar(0);

  return {
    id: "granada",
    boca,
    definirProgresso,
    definirMunicao,
    dispararFlash,
    atualizar,
    get progresso() {
      return progresso;
    },
    reiniciar() {
      coice.zerar();
      estado.passo = 0;
      giro.zerar();
      estado.flash = 0;
      definirMunicao(1);
      definirProgresso(0);
      atualizar(0);
    },
    disposaveis: base.disposaveis,
  };
}
