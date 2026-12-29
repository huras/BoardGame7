/**
 * Armas de osso das caçadoras: lâminas curvas e clava, com o cabo enrolado em couro.
 * Ficam presas à mão e os dedos fecham em volta do cabo enquanto a arma está equipada.
 * Não há golpe: a arma é só o item visual do inventário.
 */
import * as THREE from "three";
import { pecaRigida } from "./malha-goblins.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);

function materialOsso() {
  return new THREE.MeshStandardMaterial({ color: 0xe4d2b4, roughness: 0.48 });
}
function materialCabo() {
  return new THREE.MeshStandardMaterial({ color: 0x5a3c28, roughness: 0.86 });
}

/** Lâmina curva ao longo de +Y, saindo do cabo que atravessa a palma em X. */
function lamina(comprimento, largura, curva) {
  const forma = new THREE.Shape();
  forma.moveTo(-0.008, 0);
  forma.quadraticCurveTo(curva, comprimento * 0.45, -largura * 0.2, comprimento);
  forma.quadraticCurveTo(curva + largura * 0.4, comprimento * 0.7, largura * 0.35, comprimento * 0.2);
  forma.lineTo(0.01, 0);
  forma.closePath();
  const geo = new THREE.ExtrudeGeometry(forma, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 1, steps: 1 });
  geo.translate(0, 0.028, -0.004);
  return geo;
}

function cabo(comprimento = 0.09, raio = 0.011) {
  const geo = new THREE.CylinderGeometry(raio, raio * 0.92, comprimento, 8);
  geo.rotateZ(Math.PI / 2);
  return geo;
}

function clava() {
  const pontos = [];
  for (let i = 0; i <= 8; i += 1) {
    const t = i / 8;
    pontos.push(new THREE.Vector2(0.012 + Math.sin(t * Math.PI) * 0.018 + t * 0.012, t * 0.3 - 0.02));
  }
  return new THREE.LatheGeometry(pontos, 8);
}

/**
 * @param {"espada"|"faca"|"adagas"|"clava"} tipo
 */
export function criarArmasOsso(base, tipo) {
  const osso = materialOsso();
  const couro = materialCabo();
  base.disposaveis.push(osso, couro);
  const pecas = [];

  const por = (mao, nome, geoOsso, geoCabo, escala = 1) => {
    const grupo = new THREE.Group();
    grupo.name = nome;
    const laminaMalha = new THREE.Mesh(geoOsso, osso);
    const caboMalha = new THREE.Mesh(geoCabo, couro);
    laminaMalha.castShadow = true;
    caboMalha.castShadow = true;
    grupo.add(laminaMalha, caboMalha);
    grupo.scale.setScalar(escala);
    base.grupo.updateMatrixWorld(true);
    const junta = base.articulacoes[mao];
    const pulso = new THREE.Vector3();
    const ponta = new THREE.Vector3();
    junta.getWorldPosition(pulso);
    base.articulacoes[`${mao}Middle1`].getWorldPosition(ponta);
    const dedos = ponta.sub(pulso).normalize();
    const mundo = pulso.clone().addScaledVector(dedos, 0.062);
    const qMao = new THREE.Quaternion();
    junta.getWorldQuaternion(qMao);
    /* O cabo atravessa a palma, de lado, para os dedos fecharem em volta dele. */
    const atravessa = new THREE.Vector3(1, 0, 0).applyQuaternion(qMao).normalize();
    const laminaDir = dedos.clone().addScaledVector(atravessa, -dedos.dot(atravessa));
    if (laminaDir.lengthSq() < 1e-6) laminaDir.set(0, -1, 0);
    laminaDir.normalize();
    const fora = new THREE.Vector3().crossVectors(atravessa, laminaDir).normalize();
    laminaDir.crossVectors(fora, atravessa).normalize();
    const qMundo = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(atravessa, laminaDir, fora));
    grupo.position.copy(junta.worldToLocal(mundo.clone()));
    grupo.quaternion.copy(qMao).invert().multiply(qMundo);
    junta.add(grupo);
    base.disposaveis.push(geoOsso, geoCabo);
    pecas.push({ grupo, mao });
    return grupo;
  };

  if (tipo === "espada") por("RightHand", "espada-osso", lamina(0.28, 0.055, 0.04), cabo(0.1, 0.012));
  else if (tipo === "faca") por("RightHand", "faca-osso", lamina(0.2, 0.042, 0.032), cabo(0.085, 0.011));
  else if (tipo === "adagas") {
    por("RightHand", "adaga-osso-direita", lamina(0.2, 0.038, 0.03), cabo(0.09, 0.01));
    por("LeftHand", "adaga-osso-esquerda", lamina(0.2, 0.038, 0.03), cabo(0.09, 0.01));
  } else por("RightHand", "clava-osso", clava(), cabo(0.11, 0.013));

  return pecas;
}

const DEDOS = ["Index", "Middle", "Ring", "Pinky"];
const DOBRA = [1.45, 1.55, 1.15];

/** Fecha os dedos da mão enquanto a arma correspondente estiver visível. */
export function criarPegaOsso(base, armas) {
  const maos = new Map();
  for (const lado of ["Left", "Right"]) {
    const juntas = [];
    const sinal = lado === "Right" ? 1 : -1;
    for (const d of DEDOS) {
      for (let i = 1; i <= 3; i += 1) {
        const no = base.articulacoes[`${lado}Hand${d}${i}`];
        if (no) juntas.push({ no, repouso: no.quaternion.clone(), giro: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, DOBRA[i - 1] * sinal)) });
      }
    }
    const polegar = [
      [base.articulacoes[`${lado}HandThumb1`], new THREE.Euler(-0.3, 0, 0.7 * sinal)],
      [base.articulacoes[`${lado}HandThumb2`], new THREE.Euler(0, 0, 0.4 * sinal)],
      [base.articulacoes[`${lado}HandThumb3`], new THREE.Euler(0, 0, 0.35 * sinal)],
    ];
    for (const [no, e] of polegar) if (no) juntas.push({ no, repouso: no.quaternion.clone(), giro: new THREE.Quaternion().setFromEuler(e) });
    maos.set(`${lado}Hand`, juntas);
  }

  return {
    aplicar() {
      for (const [mao, juntas] of maos) {
        const segura = armas.some((a) => a.mao === mao && a.grupo.visible);
        if (!segura) continue;
        for (const j of juntas) j.no.quaternion.copy(j.repouso).multiply(j.giro);
      }
    },
  };
}

/** Mostra ou esconde as armas de um item. */
export function visibilidadeArmas(armas, vestida) {
  for (const a of armas) a.grupo.visible = vestida;
}
