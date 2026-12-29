import * as THREE from "three";
import { criarBaseMorfo, criarMola, trecho } from "./morfo-braco.js";

/**
 * Segmentos telescópicos no espaço do antebraço (o braço aponta para −Y).
 * `recolhido`: quanto o segmento sobe para dentro da luva com o canhão guardado.
 * `janela`: trecho do progresso da transformação em que ele desliza para fora.
 */
const SEGMENTOS = [
  {
    material: "azul",
    aneis: [[-0.19, 0.043], [-0.205, 0.045], [-0.238, 0.045], [-0.252, 0.042]],
    recolhido: 0.05,
    janela: [0.18, 0.62],
  },
  {
    material: "branco",
    aneis: [[-0.244, 0.039], [-0.258, 0.04], [-0.284, 0.04], [-0.294, 0.037]],
    recolhido: 0.095,
    janela: [0.3, 0.78],
  },
];

/** Boca: tubo com lábio dobrado para dentro (alma do cano), sem tampa. */
const BOCA = {
  aneis: [[-0.286, 0.036], [-0.318, 0.037], [-0.327, 0.034], [-0.329, 0.024], [-0.31, 0.021]],
  recolhido: 0.135,
  janela: [0.42, 0.92],
  yNucleo: -0.312,
  ySaida: -0.333,
};

/** Aletas de ventilação no primeiro segmento: ângulo em volta do cano e abertura máxima. */
const ALETAS = { angulos: [Math.PI / 2, Math.PI, -Math.PI / 2], y: -0.21, abertura: 0.42, janela: [0.7, 1] };

/** Coice da boca a cada disparo (m) e mola de volta. */
const COICE = { distancia: 0.02, rigidez: 900, amortecimento: 42 };

/**
 * Braço-canhão: segmentos telescópicos deslizam para fora da luva, aletas abrem
 * e um núcleo de energia na boca acende com a carga.
 * @param {{
 *   antebraco: THREE.Object3D,
 *   materiais: { azul: THREE.Material, branco: THREE.Material, juntas: THREE.Material },
 * }} opcoes
 */
export function criarCanhaoBraco({ antebraco, materiais }) {
  const base = criarBaseMorfo(antebraco, "canhao-braco", 41);
  const { raiz, deAneis, malha, guardar } = base;

  const segmentos = SEGMENTOS.map((s) => {
    const seg = base.segmento(raiz, s.recolhido, s.janela);
    malha(deAneis(s.aneis), materiais[s.material], seg.grupo);
    return seg;
  });

  const grupoBoca = base.segmento(raiz, BOCA.recolhido, BOCA.janela);
  const corpoBoca = new THREE.Group();
  grupoBoca.grupo.add(corpoBoca);
  malha(deAneis(BOCA.aneis, { tampas: false }), materiais.azul, corpoBoca);

  const materialNucleo = base.materialBrilho(0x0a1418, 0.35);
  const nucleo = new THREE.Mesh(guardar(new THREE.CylinderGeometry(0.021, 0.021, 0.004, 20)), materialNucleo);
  nucleo.position.y = BOCA.yNucleo;
  corpoBoca.add(nucleo);

  const materialFaixa = base.materialBrilho(0x0a2a33);
  materialFaixa.toneMapped = true;
  const faixa = new THREE.Mesh(guardar(new THREE.TorusGeometry(0.0405, 0.0028, 6, 28)), materialFaixa);
  faixa.rotation.x = Math.PI / 2;
  faixa.position.y = -0.27;
  segmentos[1].grupo.add(faixa);

  const boca = new THREE.Object3D();
  boca.name = "boca-canhao";
  boca.position.y = BOCA.ySaida;
  corpoBoca.add(boca);

  // Placa tangente ao cano: abre como persiana de ventilação.
  const geoAleta = guardar(new THREE.BoxGeometry(0.026, 0.03, 0.004));
  geoAleta.translate(0, -0.015, 0.002);
  const dobradicas = ALETAS.angulos.map((ang) => {
    const pivo = new THREE.Group();
    pivo.rotation.y = ang;
    pivo.position.set(Math.sin(ang) * 0.044, ALETAS.y, Math.cos(ang) * 0.044);
    const dobradica = new THREE.Group();
    pivo.add(dobradica);
    malha(geoAleta, materiais.juntas, dobradica);
    segmentos[0].grupo.add(pivo);
    return dobradica;
  });

  const coice = criarMola(COICE);
  const brilho = { cor: new THREE.Color(1, 1, 1), intensidade: 0, pulso: 0, flash: 0, tempo: 0 };
  let progresso = 0;

  /** @param {number} t 0 = guardado, 1 = canhão pronto */
  function definirProgresso(t) {
    progresso = THREE.MathUtils.clamp(t, 0, 1);
    raiz.visible = progresso > 0.12;
    for (const s of segmentos) s.aplicar(progresso);
    grupoBoca.aplicar(progresso);
    const abre = THREE.MathUtils.smoothstep(trecho(progresso, ALETAS.janela), 0, 1);
    for (const d of dobradicas) d.rotation.x = -ALETAS.abertura * abre;
  }

  /**
   * @param {number} fracao 0..1 da carga (0 = só a luz de pronto)
   * @param {THREE.ColorRepresentation} cor cor do nível atual
   * @param {boolean} pulsando nível de carga completo: o núcleo pisca
   */
  function definirCarga(fracao, cor, pulsando) {
    brilho.cor.set(cor);
    brilho.intensidade = 1.2 + fracao * 4.5;
    brilho.pulso = pulsando ? 1 : 0;
  }

  /** Clarão no núcleo e coice da boca para trás. */
  function dispararFlash(forca = 1) {
    brilho.flash = 1;
    coice.chutar(COICE.distancia * COICE.rigidez * 0.12 * forca);
  }

  function atualizar(dt) {
    brilho.tempo += dt;
    brilho.flash = Math.max(0, brilho.flash - dt * 9);
    corpoBoca.position.y = coice.atualizar(dt);

    const pronto = THREE.MathUtils.smoothstep(trecho(progresso, [0.8, 1]), 0, 1);
    const pulso = brilho.pulso ? 0.65 + 0.35 * Math.sin(brilho.tempo * 28) : 1;
    const intensidade = (brilho.intensidade * pulso + brilho.flash * 8) * pronto;
    materialNucleo.emissive.copy(brilho.cor);
    materialNucleo.emissiveIntensity = intensidade;
    materialFaixa.emissive.copy(brilho.cor);
    materialFaixa.emissiveIntensity = intensidade * 0.45;
  }

  definirProgresso(0);
  atualizar(0);

  return {
    id: "canhao",
    boca,
    definirProgresso,
    definirCarga,
    dispararFlash,
    atualizar,
    get progresso() {
      return progresso;
    },
    /** Guarda e apaga tudo (troca de corpo no meio de uma ação). */
    reiniciar() {
      coice.zerar();
      brilho.flash = 0;
      definirCarga(0, 0xffffff, false);
      definirProgresso(0);
      atualizar(0);
    },
    disposaveis: base.disposaveis,
  };
}
