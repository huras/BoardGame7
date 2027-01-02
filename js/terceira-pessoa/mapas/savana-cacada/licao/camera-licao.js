import * as THREE from "three";

const olhar = new THREE.Vector3();
const desejada = new THREE.Vector3();
const cabecaFalante = new THREE.Vector3();
const cabecaBrikaTmp = new THREE.Vector3();
const cabecaBrekkaTmp = new THREE.Vector3();
const ancoraAbre = new THREE.Vector3();
const olharHorizonte = new THREE.Vector3();
const olharBrika = new THREE.Vector3();
const poseHorizonte = new THREE.Vector3();
const poseDescida = new THREE.Vector3();
const poseBrika = new THREE.Vector3();
const olharSuave = new THREE.Vector3();
const quatAlvo = new THREE.Quaternion();
const matOlhar = new THREE.Matrix4();

/** Altura da cabeça da goblin, medida do pé da cápsula. */
const ALTURA_CABECA = 1.32;

function rumoDe(a, b) {
  return Math.atan2(b.x - a.x, b.z - a.z);
}

function pontoCabeca(cabeca, corpo, saida, dy = 0) {
  if (cabeca) return saida.set(cabeca.x, cabeca.y + dy, cabeca.z);
  return saida.set(corpo.x, corpo.y + ALTURA_CABECA + dy, corpo.z);
}

function frenteDe(p, y, rumo, dist, saida) {
  return saida.set(p.x + Math.sin(rumo) * dist, y, p.z + Math.cos(rumo) * dist);
}

const ABRE_DESCIDA_EM = 1.9;
const ABRE_DESCIDA = 2.85;
const ABRE_OLHAR_EM = 3.85;
const ABRE_OLHAR = 2.7;

function maisSuave(t) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * x * (x * (x * 6 - 15) + 10);
}

function faixa(tempo, inicio, duracao) {
  return maisSuave((tempo - inicio) / duracao);
}

/**
 * Planos da lição: horizonte, descida e só então a Brika; depois vista, corpo, rosto, dois, ombros, revelação baixa e lente longa.
 */
export function criarCameraLicao() {
  let plano = null;
  let mistura = 0;
  let posePronta = false;
  let tempoAbre = 0;
  let abrePronta = false;
  let rumoAbre = 0;
  const atual = { fov: 58 };
  const poseCena = { posicao: new THREE.Vector3(), quaternion: new THREE.Quaternion(), fov: 50 };
  const poseOrbital = { posicao: new THREE.Vector3(), quaternion: new THREE.Quaternion() };

  return {
    definir(nome) {
      if (nome !== "abre") {
        tempoAbre = 0;
        abrePronta = false;
      }
      plano = nome;
    },
    get ativa() {
      return !!plano || mistura > 0.001;
    },
    /**
     * @param {number} dt
     * @param {THREE.PerspectiveCamera} camera
     * @param {{ brika: {x,y,z}, brekka: {x,y,z}, zebra: {x,y,z}, rumoBrika: number, rumoBrekka: number, quem?: string, cabecaBrika?: {x,y,z}, cabecaBrekka?: {x,y,z} }} quadro
     */
    aplicar(dt, camera, quadro) {
      if (!plano) {
        if (mistura <= 0) {
          posePronta = false;
          return;
        }
        poseOrbital.posicao.copy(camera.position);
        poseOrbital.quaternion.copy(camera.quaternion);
        const fovOrbital = camera.fov;
        mistura = Math.max(0, mistura - dt * 2.4);
        camera.position.lerpVectors(poseOrbital.posicao, poseCena.posicao, mistura);
        camera.quaternion.slerpQuaternions(poseOrbital.quaternion, poseCena.quaternion, mistura);
        camera.fov = fovOrbital + (poseCena.fov - fovOrbital) * mistura;
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld();
        if (mistura <= 0) posePronta = false;
        return;
      }
      if (!posePronta) {
        poseCena.posicao.copy(camera.position);
        poseCena.quaternion.copy(camera.quaternion);
        poseCena.fov = camera.fov;
        atual.fov = camera.fov;
        posePronta = true;
      }
      mistura = Math.min(1, mistura + dt * 2.2);
      const { brika, brekka, zebra, rumoBrika, rumoBrekka, quem } = quadro;
      const falaBrekka = quem === "Brekka";
      const falante = falaBrekka ? brekka : brika;
      const rumoFala = falaBrekka ? rumoBrekka : rumoBrika;
      pontoCabeca(quadro.cabecaBrika, brika, cabecaBrikaTmp);
      pontoCabeca(quadro.cabecaBrekka, brekka, cabecaBrekkaTmp);
      pontoCabeca(falaBrekka ? quadro.cabecaBrekka : quadro.cabecaBrika, falante, cabecaFalante);
      let fov = 50;
      if (plano === "abre") {
        if (!abrePronta) {
          tempoAbre = 0;
          abrePronta = true;
          rumoAbre = rumoBrika;
          ancoraAbre.set(brika.x, brika.y, brika.z);
        }
        tempoAbre += dt;
        const desce = faixa(tempoAbre, ABRE_DESCIDA_EM, ABRE_DESCIDA);
        const acha = faixa(tempoAbre, ABRE_OLHAR_EM, ABRE_OLHAR);
        const rHorizon = rumoAbre + 0.12;
        poseHorizonte.set(
          ancoraAbre.x - Math.sin(rHorizon) * 2.4,
          ancoraAbre.y + 15.6,
          ancoraAbre.z - Math.cos(rHorizon) * 2.4,
        );
        poseDescida.set(
          ancoraAbre.x - Math.sin(rHorizon) * 4.6,
          ancoraAbre.y + 6.4,
          ancoraAbre.z - Math.cos(rHorizon) * 4.6,
        );
        const rBrika = rumoBrika + 0.85;
        poseBrika.set(brika.x - Math.sin(rBrika) * 6.2, brika.y + 2.15, brika.z - Math.cos(rBrika) * 6.2);
        desejada.copy(poseHorizonte).lerp(poseDescida, desce).lerp(poseBrika, acha);
        olharHorizonte.set(
          ancoraAbre.x + Math.sin(rumoAbre) * 58,
          ancoraAbre.y + 8.4 - 2.2 * desce,
          ancoraAbre.z + Math.cos(rumoAbre) * 58,
        );
        olharBrika.set(brika.x, brika.y + 1.08, brika.z);
        olhar.copy(olharHorizonte).lerp(olharBrika, acha);
        fov = 62 + (54 - 62) * desce + (50 - 54) * acha;
        if (tempoAbre <= dt + 1e-4) {
          poseCena.posicao.copy(desejada);
          olharSuave.copy(olhar);
          atual.fov = fov;
        } else {
          poseCena.posicao.lerp(desejada, 1 - Math.exp(-11 * dt));
          olharSuave.lerp(olhar, 1 - Math.exp(-2.15 * dt));
        }
      } else if (plano === "seguir") {
        const r = rumoBrika + 0.35;
        desejada.set(brika.x - Math.sin(r) * 3.3, brika.y + 1.62, brika.z - Math.cos(r) * 3.3);
        olhar.set(cabecaBrikaTmp.x, cabecaBrikaTmp.y - 0.12, cabecaBrikaTmp.z);
        fov = 42;
      } else if (plano === "vista") {
        const r = rumoBrika + 1.15;
        desejada.set(brika.x - Math.sin(r) * 8.4, brika.y + 2.45, brika.z - Math.cos(r) * 8.4);
        olhar.set(brika.x + Math.sin(rumoBrika) * 7.5, brika.y + 1.15, brika.z + Math.cos(rumoBrika) * 7.5);
        fov = 52;
      } else if (plano === "corpo") {
        frenteDe(falante, cabecaFalante.y + 0.08, rumoFala + 0.72, 2.55, desejada);
        olhar.set(cabecaFalante.x, cabecaFalante.y - 0.22, cabecaFalante.z);
        fov = 36;
      } else if (plano === "rosto") {
        frenteDe(falante, cabecaFalante.y + 0.03, rumoFala + 0.32, 1.48, desejada);
        olhar.set(cabecaFalante.x, cabecaFalante.y - 0.04, cabecaFalante.z);
        fov = 30;
      } else if (plano === "dois") {
        const mx = (brika.x + brekka.x) / 2;
        const mz = (brika.z + brekka.z) / 2;
        const my = (cabecaBrikaTmp.y + cabecaBrekkaTmp.y) / 2;
        const r = rumoDe(brika, brekka) + Math.PI / 2;
        desejada.set(mx + Math.sin(r) * 4.1, my + 0.48, mz + Math.cos(r) * 4.1);
        olhar.set(mx, my - 0.1, mz);
        fov = 42;
      } else if (plano === "ombro") {
        const r = rumoDe(brika, brekka);
        desejada.set(
          cabecaBrikaTmp.x - Math.sin(r) * 1.05 + Math.cos(r) * 0.48,
          cabecaBrikaTmp.y + 0.18,
          cabecaBrikaTmp.z - Math.cos(r) * 1.05 - Math.sin(r) * 0.48,
        );
        olhar.set(cabecaBrekkaTmp.x, cabecaBrekkaTmp.y - 0.04, cabecaBrekkaTmp.z);
        fov = 32;
      } else if (plano === "ombro-inverso") {
        const r = rumoDe(brekka, brika);
        desejada.set(
          cabecaBrekkaTmp.x - Math.sin(r) * 1.05 + Math.cos(r) * 0.48,
          cabecaBrekkaTmp.y + 0.18,
          cabecaBrekkaTmp.z - Math.cos(r) * 1.05 - Math.sin(r) * 0.48,
        );
        olhar.set(cabecaBrikaTmp.x, cabecaBrikaTmp.y - 0.04, cabecaBrikaTmp.z);
        fov = 32;
      } else if (plano === "revelar") {
        const r = rumoDe(brekka, brika);
        desejada.set(brekka.x - Math.sin(r) * 1.85 + Math.cos(r) * 0.42, brekka.y + 0.58, brekka.z - Math.cos(r) * 1.85 - Math.sin(r) * 0.42);
        olhar.set(brika.x, brika.y + 0.92, brika.z);
        fov = 44;
      } else if (plano === "encontrar") {
        const r = rumoDe(brekka, brika);
        desejada.set(brekka.x - Math.sin(r) * 3.4 + Math.cos(r) * 1.1, brekka.y + 1.72, brekka.z - Math.cos(r) * 3.4 - Math.sin(r) * 1.1);
        olhar.set((brika.x + brekka.x) / 2, (cabecaBrikaTmp.y + cabecaBrekkaTmp.y) / 2 - 0.16, (brika.z + brekka.z) / 2);
        fov = 40;
      } else {
        const r = rumoDe(brika, zebra);
        desejada.set(cabecaBrikaTmp.x - Math.sin(r) * 1.25, cabecaBrikaTmp.y + 0.28, cabecaBrikaTmp.z - Math.cos(r) * 1.25);
        olhar.set(zebra.x, zebra.y + 0.85, zebra.z);
        fov = 26;
      }
      camera.up.set(0, 1, 0);
      if (plano === "abre") {
        camera.position.copy(poseCena.posicao);
        matOlhar.lookAt(camera.position, olharSuave, camera.up);
        quatAlvo.setFromRotationMatrix(matOlhar);
        if (tempoAbre <= dt + 1e-4) poseCena.quaternion.copy(quatAlvo);
        else poseCena.quaternion.slerp(quatAlvo, 1 - Math.exp(-2.4 * dt));
        camera.quaternion.copy(poseCena.quaternion);
        atual.fov += (fov - atual.fov) * (1 - Math.exp(-2.2 * dt));
      } else {
        const k = 1 - Math.exp(-7 * dt);
        poseCena.posicao.lerp(desejada, k);
        camera.position.copy(poseCena.posicao);
        camera.lookAt(olhar);
        poseCena.quaternion.copy(camera.quaternion);
        atual.fov += (fov - atual.fov) * k;
      }
      camera.fov = atual.fov;
      poseCena.fov = camera.fov;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    },
    soltar() {
      plano = null;
      tempoAbre = 0;
      abrePronta = false;
    },
  };
}
