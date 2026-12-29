import * as THREE from "three";
import { criarBaseMorfo, criarMola, trecho } from "./morfo-braco.js";

/** Carcaça hexagonal (vértices em ±X, faces planas em ±Z) que sai da luva. */
const CARCACA = {
  aneis: [[-0.185, 0.046], [-0.2, 0.056], [-0.292, 0.056], [-0.302, 0.05]],
  recolhido: 0.06,
  janela: [0.18, 0.6],
};

/** Bloco frontal com os quatro tubos de lançamento. */
const FRENTE = {
  aneis: [[-0.296, 0.052], [-0.304, 0.055], [-0.318, 0.055], [-0.322, 0.05]],
  recolhido: 0.12,
  janela: [0.32, 0.84],
  yFace: -0.322,
};

/** Tubos 2×2 na face frontal; cada um com uma ogiva vermelha visível. */
const TUBOS = {
  posicoes: [[0.021, 0.021], [-0.021, 0.021], [-0.021, -0.021], [0.021, -0.021]],
  raio: 0.0125,
  yOgiva: -0.317,
  yOgivaRecarga: -0.296,
  tempoRecarga: 0.45,
};

/** Trilhos laterais que abrem no fim da transformação. */
const TRILHOS = { abertura: 0.5, janela: [0.66, 1] };

const COICE = { distancia: 0.016, rigidez: 1100, amortecimento: 46 };

/**
 * Lança-mísseis de antebraço: carcaça hexagonal, quatro tubos com ogivas que recarregam
 * e um anel de status que acende âmbar travando e vermelho travado.
 * @param {{ antebraco: THREE.Object3D, materiais: Record<string, THREE.Material> }} opcoes
 */
export function criarMissilBraco({ antebraco, materiais }) {
  const base = criarBaseMorfo(antebraco, "missil-braco", 57);
  const { raiz, deAneis, malha, guardar } = base;

  const carcaca = base.segmento(raiz, CARCACA.recolhido, CARCACA.janela);
  malha(deAneis(CARCACA.aneis, { lados: 6 }), materiais.azul, carcaca.grupo);

  const materialStatus = base.materialBrilho(0x2a1408);
  materialStatus.toneMapped = true;
  const status = new THREE.Mesh(guardar(new THREE.TorusGeometry(0.0565, 0.0032, 4, 6)), materialStatus);
  status.rotation.x = Math.PI / 2;
  status.position.y = -0.245;
  carcaca.grupo.add(status);

  const geoTrilho = guardar(new THREE.BoxGeometry(0.004, 0.075, 0.026));
  geoTrilho.translate(0.002, -0.0375, 0);
  const trilhos = [1, -1].map((lado) => {
    const pivo = new THREE.Group();
    pivo.position.set(0.056 * lado, -0.205, 0);
    pivo.scale.x = lado;
    const dobradica = new THREE.Group();
    pivo.add(dobradica);
    malha(geoTrilho, materiais.branco, dobradica);
    carcaca.grupo.add(pivo);
    return dobradica;
  });

  const frente = base.segmento(raiz, FRENTE.recolhido, FRENTE.janela);
  const corpoFrente = new THREE.Group();
  frente.grupo.add(corpoFrente);
  malha(deAneis(FRENTE.aneis, { lados: 6 }), materiais.branco, corpoFrente);

  const geoAro = guardar(new THREE.TorusGeometry(TUBOS.raio, 0.0026, 5, 14));
  const geoFundo = guardar(new THREE.CylinderGeometry(TUBOS.raio, TUBOS.raio, 0.002, 14));
  const geoOgiva = guardar(new THREE.ConeGeometry(TUBOS.raio * 0.72, 0.02, 10));
  geoOgiva.rotateX(Math.PI);
  const materialOgiva = base.materialBrilho(0x3a0c0c, 0.3);
  materialOgiva.emissive.setHex(0xff3a2a);
  materialOgiva.emissiveIntensity = 0.7;
  materialOgiva.toneMapped = true;

  const tubos = TUBOS.posicoes.map(([x, z]) => {
    const aro = malha(geoAro, materiais.juntas, corpoFrente, false);
    aro.rotation.x = Math.PI / 2;
    aro.position.set(x, FRENTE.yFace - 0.0008, z);
    const fundo = malha(geoFundo, materiais.juntas, corpoFrente, false);
    fundo.position.set(x, FRENTE.yFace - 0.0004, z);
    const ogiva = malha(geoOgiva, materialOgiva, corpoFrente, false);
    ogiva.position.set(x, TUBOS.yOgiva, z);
    const boca = new THREE.Object3D();
    boca.position.set(x, FRENTE.yFace - 0.012, z);
    corpoFrente.add(boca);
    return { ogiva, boca, recarga: 1 };
  });

  const centro = new THREE.Object3D();
  centro.name = "boca-missil";
  centro.position.y = FRENTE.yFace - 0.012;
  corpoFrente.add(centro);

  const coice = criarMola(COICE);
  const trava = { fracao: 0, travado: false, tempo: 0, flash: 0 };
  const corStatus = new THREE.Color();
  const AMBAR = new THREE.Color(0xffb02e);
  const VERMELHO = new THREE.Color(0xff3030);
  const OCIOSO = new THREE.Color(0x3ee6ff);
  let progresso = 0;

  function definirProgresso(t) {
    progresso = THREE.MathUtils.clamp(t, 0, 1);
    raiz.visible = progresso > 0.12;
    carcaca.aplicar(progresso);
    frente.aplicar(progresso);
    const abre = THREE.MathUtils.smoothstep(trecho(progresso, TRILHOS.janela), 0, 1);
    for (const d of trilhos) d.rotation.z = TRILHOS.abertura * abre;
  }

  /**
   * @param {number} fracao 0..1 da aquisição da trava
   * @param {boolean} travado
   */
  function definirTrava(fracao, travado) {
    trava.fracao = fracao;
    trava.travado = travado;
  }

  /** Esvazia o tubo, dá coice e acende o status. */
  function lancar(indice) {
    const tubo = tubos[indice % tubos.length];
    tubo.recarga = 0;
    trava.flash = 1;
    coice.chutar(COICE.distancia * COICE.rigidez * 0.12);
  }

  function atualizar(dt) {
    trava.tempo += dt;
    trava.flash = Math.max(0, trava.flash - dt * 7);
    corpoFrente.position.y = coice.atualizar(dt);
    for (const t of tubos) {
      t.recarga = Math.min(1, t.recarga + dt / TUBOS.tempoRecarga);
      const sobe = THREE.MathUtils.smoothstep(t.recarga, 0.35, 1);
      t.ogiva.position.y = THREE.MathUtils.lerp(TUBOS.yOgivaRecarga, TUBOS.yOgiva, sobe);
      t.ogiva.visible = t.recarga > 0.3;
    }

    const pronto = THREE.MathUtils.smoothstep(trecho(progresso, [0.8, 1]), 0, 1);
    let intensidade;
    if (trava.travado) {
      corStatus.copy(VERMELHO);
      intensidade = 2.4 + Math.sin(trava.tempo * 30) * 0.8;
    } else if (trava.fracao > 0) {
      corStatus.copy(OCIOSO).lerp(AMBAR, Math.min(1, trava.fracao * 2));
      intensidade = 1 + trava.fracao * 1.6 + (Math.sin(trava.tempo * (14 + trava.fracao * 30)) > 0 ? 0.6 : 0);
    } else {
      corStatus.copy(OCIOSO);
      intensidade = 0.9;
    }
    materialStatus.emissive.copy(corStatus);
    materialStatus.emissiveIntensity = (intensidade + trava.flash * 3) * pronto;
  }

  definirProgresso(0);
  atualizar(0);

  return {
    id: "missil",
    bocas: tubos.map((t) => t.boca),
    /** Centro da face, usado como origem da mira. */
    boca: centro,
    definirProgresso,
    definirTrava,
    lancar,
    atualizar,
    get progresso() {
      return progresso;
    },
    reiniciar() {
      coice.zerar();
      for (const t of tubos) t.recarga = 1;
      definirTrava(0, false);
      trava.flash = 0;
      definirProgresso(0);
      atualizar(0);
    },
    disposaveis: base.disposaveis,
  };
}
