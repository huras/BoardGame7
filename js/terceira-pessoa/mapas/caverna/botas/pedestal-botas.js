import * as THREE from "three";
import { PEDESTAL_BOTAS } from "../layout-caverna.js";

/**
 * Pedestal das botas de foguete pairante. A coleta é por proximidade; depois disso o par some
 * e o brilho do altar apaga.
 * @param {{
 *   grupo: THREE.Object3D,
 *   materiais: Record<string, THREE.Material>,
 *   jaColetado?: boolean,
 * }} p
 */
export function criarPedestalBotas({ grupo, materiais, jaColetado = false }) {
  const [x, y, z] = PEDESTAL_BOTAS.posicao;
  const raiz = new THREE.Group();
  raiz.name = "pedestal-botas";
  raiz.position.set(x, y, z);
  grupo.add(raiz);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.86, 0.28, 8), materiais.grafite ?? materiais.aco);
  base.position.y = 0.14;
  base.castShadow = true;
  base.receiveShadow = true;
  const tampo = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.08, 16), materiais.acoClaro ?? materiais.aco);
  tampo.position.y = 0.32;
  const matAro = new THREE.MeshStandardMaterial({ color: 0x3a2a22, roughness: 0.45, metalness: 0.55, emissive: 0xff7a32, emissiveIntensity: 0.55 });
  const aro = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.035, 8, 24), matAro);
  aro.rotation.x = Math.PI / 2;
  aro.position.y = 0.3;
  raiz.add(base, tampo, aro);

  const matBota = new THREE.MeshStandardMaterial({ color: 0xf07a1e, metalness: 0.4, roughness: 0.38, emissive: 0xff6a18, emissiveIntensity: 0.35 });
  const matSola = new THREE.MeshStandardMaterial({ color: 0x1c2236, metalness: 0.3, roughness: 0.5 });
  const botas = new THREE.Group();
  botas.position.y = 0.72;
  for (const lado of [-1, 1]) {
    const bota = new THREE.Group();
    bota.position.set(lado * 0.16, 0, 0);
    const cano = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.22, 10), matBota);
    cano.position.y = 0.12;
    const pe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.07, 0.24), matBota);
    pe.position.set(0, 0.02, 0.06);
    const sola = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.025, 0.25), matSola);
    sola.position.set(0, -0.02, 0.06);
    const bocal = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.04, 10), matSola);
    bocal.rotation.x = Math.PI / 2;
    bocal.position.set(0, 0.03, -0.08);
    bota.add(cano, pe, sola, bocal);
    botas.add(bota);
  }
  raiz.add(botas);

  const matHalo = new THREE.MeshBasicMaterial({ color: 0xffb060, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.025, 8, 28), matHalo);
  halo.rotation.x = Math.PI / 2;
  halo.position.y = 0.7;
  raiz.add(halo);

  let coletado = jaColetado;
  if (coletado) {
    botas.visible = false;
    halo.visible = false;
    matBota.emissiveIntensity = 0;
    matAro.emissiveIntensity = 0.12;
  }

  const ancora = { sala: PEDESTAL_BOTAS.sala, posicao: new THREE.Vector3(x, y + 1.1, z), cor: new THREE.Color(0xff9a40), intensidade: coletado ? 0.7 : 2.4, alcance: 8, tremula: 0.12 };

  return {
    ancora,
    get coletado() {
      return coletado;
    },
    /**
     * @param {number} dt
     * @param {{ x: number, y: number, z: number }} pes
     * @returns {boolean} verdadeiro no quadro da coleta
     */
    atualizar(dt, pes) {
      if (!coletado) {
        botas.rotation.y += dt * 0.7;
        botas.position.y = 0.72 + Math.sin(performance.now() * 0.002) * 0.05;
        halo.rotation.z += dt * 0.8;
      }
      if (coletado) return false;
      const dx = pes.x - x;
      const dz = pes.z - z;
      if (Math.hypot(dx, dz) > PEDESTAL_BOTAS.raio || Math.abs(pes.y - y) > 1.6) return false;
      coletado = true;
      botas.visible = false;
      halo.visible = false;
      matAro.emissiveIntensity = 0.12;
      ancora.intensidade = 0.7;
      return true;
    },
    liberar() {
      raiz.removeFromParent();
      base.geometry.dispose();
      tampo.geometry.dispose();
      halo.geometry.dispose();
      matBota.dispose();
      matSola.dispose();
      matHalo.dispose();
      aro.geometry.dispose();
      matAro.dispose();
      botas.traverse((obj) => {
        if (obj.isMesh) obj.geometry.dispose();
      });
    },
  };
}
