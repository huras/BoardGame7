import * as THREE from "three";
import { criarBaseMorfo, criarMola, trecho } from "./morfo-braco.js";

/** Carcaça do motor que gira o rotor. */
const MOTOR = {
  aneis: [[-0.185, 0.044], [-0.2, 0.05], [-0.246, 0.05], [-0.256, 0.044]],
  recolhido: 0.06,
  janela: [0.16, 0.56],
};

/** Rotor com três canos de laser em volta do eixo do antebraço. */
const ROTOR = {
  recolhido: 0.11,
  janela: [0.3, 0.88],
  cubo: [[-0.25, 0.03], [-0.256, 0.034], [-0.27, 0.034], [-0.274, 0.03]],
  bracadeiras: [
    [[-0.31, 0.036], [-0.313, 0.038], [-0.323, 0.038], [-0.326, 0.036]],
    [[-0.338, 0.035], [-0.341, 0.037], [-0.349, 0.037], [-0.352, 0.035]],
  ],
  canos: 3,
  distancia: 0.022,
  raioCano: 0.0095,
  yCano: [-0.24, -0.36],
  ySaida: -0.366,
};

const COICE = { distancia: 0.004, rigidez: 1600, amortecimento: 60 };
const COR_CALOR = new THREE.Color(0xff3a12);
const COR_LASER = new THREE.Color(0xff2b55);

/**
 * Metralhadora tripla de laser: o rotor gira com a velocidade pedida e os canos
 * avermelham com o calor acumulado.
 * @param {{ antebraco: THREE.Object3D, materiais: Record<string, THREE.Material> }} opcoes
 */
export function criarMetralhadoraBraco({ antebraco, materiais }) {
  const base = criarBaseMorfo(antebraco, "metralhadora-braco", 89);
  const { raiz, deAneis, malha, guardar } = base;

  const motor = base.segmento(raiz, MOTOR.recolhido, MOTOR.janela);
  malha(deAneis(MOTOR.aneis), materiais.azul, motor.grupo);

  const materialAnelCalor = base.materialBrilho(0x2a0e08);
  materialAnelCalor.toneMapped = true;
  const anelCalor = new THREE.Mesh(guardar(new THREE.TorusGeometry(0.0505, 0.003, 5, 24)), materialAnelCalor);
  anelCalor.rotation.x = Math.PI / 2;
  anelCalor.position.y = -0.225;
  motor.grupo.add(anelCalor);

  const seg = base.segmento(raiz, ROTOR.recolhido, ROTOR.janela);
  const corpo = new THREE.Group();
  seg.grupo.add(corpo);
  const rotor = new THREE.Group();
  corpo.add(rotor);
  malha(deAneis(ROTOR.cubo), materiais.juntas, rotor);
  for (const aneis of ROTOR.bracadeiras) malha(deAneis(aneis), materiais.branco, rotor);

  const materialCano = guardar(new THREE.MeshStandardMaterial({
    color: 0x2a2f3a,
    metalness: 0.8,
    roughness: 0.32,
    emissive: COR_CALOR,
    emissiveIntensity: 0,
  }));
  const materialPonta = base.materialBrilho(0x1a0408, 0.3);
  materialPonta.emissive.copy(COR_LASER);

  const [yTopo, yFim] = ROTOR.yCano;
  const comprimento = yTopo - yFim;
  const geoCano = guardar(new THREE.CylinderGeometry(ROTOR.raioCano, ROTOR.raioCano, comprimento, 10));
  const geoPonta = guardar(new THREE.CylinderGeometry(ROTOR.raioCano * 0.6, ROTOR.raioCano * 0.6, 0.004, 10));
  const bocas = [];
  for (let k = 0; k < ROTOR.canos; k += 1) {
    const ang = (k / ROTOR.canos) * Math.PI * 2;
    const x = Math.sin(ang) * ROTOR.distancia;
    const z = Math.cos(ang) * ROTOR.distancia;
    const cano = malha(geoCano, materialCano, rotor);
    cano.position.set(x, (yTopo + yFim) / 2, z);
    const ponta = malha(geoPonta, materialPonta, rotor, false);
    ponta.position.set(x, yFim - 0.0015, z);
    const boca = new THREE.Object3D();
    boca.position.set(x, ROTOR.ySaida, z);
    rotor.add(boca);
    bocas.push(boca);
  }

  const centro = new THREE.Object3D();
  centro.name = "boca-metralhadora";
  centro.position.y = ROTOR.ySaida;
  corpo.add(centro);

  const coice = criarMola(COICE);
  const estado = { velocidade: 0, calor: 0, flash: 0, superaquecida: false, tempo: 0 };
  let progresso = 0;

  function definirProgresso(t) {
    progresso = THREE.MathUtils.clamp(t, 0, 1);
    raiz.visible = progresso > 0.12;
    motor.aplicar(progresso);
    seg.aplicar(progresso);
  }

  /** @param {number} radianosPorSegundo velocidade do rotor */
  function definirGiro(radianosPorSegundo) {
    estado.velocidade = radianosPorSegundo;
  }

  /**
   * @param {number} calor 0..1
   * @param {boolean} superaquecida
   */
  function definirCalor(calor, superaquecida) {
    estado.calor = calor;
    estado.superaquecida = superaquecida;
  }

  function dispararFlash() {
    estado.flash = 1;
    coice.chutar(COICE.distancia * COICE.rigidez * 0.12);
  }

  function atualizar(dt) {
    estado.tempo += dt;
    estado.flash = Math.max(0, estado.flash - dt * 30);
    rotor.rotation.y = (rotor.rotation.y + estado.velocidade * dt) % (Math.PI * 2);
    corpo.position.y = coice.atualizar(dt);

    const pronto = THREE.MathUtils.smoothstep(trecho(progresso, [0.8, 1]), 0, 1);
    const brasa = estado.calor * estado.calor;
    const alerta = estado.superaquecida ? 0.75 + 0.25 * Math.sin(estado.tempo * 22) : 1;
    materialCano.emissiveIntensity = brasa * 2.6 * alerta * pronto;
    materialAnelCalor.emissive.copy(COR_LASER).lerp(COR_CALOR, estado.calor);
    materialAnelCalor.emissiveIntensity = (0.5 + estado.calor * 2.2) * alerta * pronto;
    materialPonta.emissiveIntensity = (0.8 + estado.flash * 5) * pronto;
  }

  definirProgresso(0);
  atualizar(0);

  return {
    id: "metralhadora",
    bocas,
    boca: centro,
    definirProgresso,
    definirGiro,
    definirCalor,
    dispararFlash,
    atualizar,
    get progresso() {
      return progresso;
    },
    reiniciar() {
      coice.zerar();
      rotor.rotation.y = 0;
      definirGiro(0);
      definirCalor(0, false);
      estado.flash = 0;
      definirProgresso(0);
      atualizar(0);
    },
    disposaveis: base.disposaveis,
  };
}
