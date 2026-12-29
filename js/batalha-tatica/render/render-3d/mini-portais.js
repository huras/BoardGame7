import * as THREE from "three";
import { tileParaMundo } from "./coordenadas.js";

const MAX = 24;
const CORES = {
  disponivel: 0x66e0a8,
  fronteira: 0xffc857,
  bloqueado: 0x6a7180,
};

/**
 * Marcadores compactos estilo warp RO / Bomberman.
 * @param {THREE.Scene} cena
 */
export function criarMiniPortais(cena) {
  const grupo = new THREE.Group();
  grupo.name = "mini-portais";
  cena.add(grupo);

  const geoAnel = new THREE.TorusGeometry(0.28, 0.045, 6, 16);
  const geoPilar = new THREE.CylinderGeometry(0.06, 0.08, 0.55, 6);
  const geoBase = new THREE.CircleGeometry(0.32, 16);

  /** @type {{ grupo: THREE.Group, anel: THREE.Mesh, pilar: THREE.Mesh, base: THREE.Mesh, matAnel: THREE.MeshBasicMaterial, matPilar: THREE.MeshBasicMaterial, matBase: THREE.MeshBasicMaterial }[]} */
  const slots = [];

  for (let i = 0; i < MAX; i++) {
    const g = new THREE.Group();
    g.visible = false;

    const matAnel = new THREE.MeshBasicMaterial({
      color: CORES.disponivel,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    const matPilar = new THREE.MeshBasicMaterial({
      color: CORES.disponivel,
      transparent: true,
      opacity: 0.75,
    });
    const matBase = new THREE.MeshBasicMaterial({
      color: CORES.disponivel,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const anel = new THREE.Mesh(geoAnel, matAnel);
    anel.rotation.x = Math.PI / 2;
    anel.position.y = 0.55;

    const pilar = new THREE.Mesh(geoPilar, matPilar);
    pilar.position.y = 0.28;

    const base = new THREE.Mesh(geoBase, matBase);
    base.rotation.x = -Math.PI / 2;
    base.position.y = 0.04;

    g.add(base, pilar, anel);
    grupo.add(g);
    slots.push({ grupo: g, anel, pilar, base, matAnel, matPilar, matBase });
  }

  /** @type {{ x: number, y: number, estado: string, rotulo?: string }[]} */
  let ativos = [];

  /**
   * @param {{ x: number, y: number, estado?: string, rotulo?: string, h?: number }[] | null} lista
   * @param {(x: number, y: number) => number} [alturaEm]
   */
  function definir(lista, alturaEm) {
    ativos = Array.isArray(lista) ? lista.slice(0, MAX) : [];
    for (let i = 0; i < MAX; i++) {
      const slot = slots[i];
      const item = ativos[i];
      if (!item) {
        slot.grupo.visible = false;
        continue;
      }
      const est = item.estado || "disponivel";
      if (est === "oculto") {
        slot.grupo.visible = false;
        continue;
      }
      const cor = CORES[est] ?? CORES.disponivel;
      slot.matAnel.color.setHex(cor);
      slot.matPilar.color.setHex(cor);
      slot.matBase.color.setHex(cor);
      slot.matAnel.opacity = est === "bloqueado" ? 0.45 : 0.92;
      slot.matPilar.opacity = est === "bloqueado" ? 0.4 : 0.78;

      const h = alturaEm?.(item.x, item.y) ?? item.h ?? 0;
      const m = tileParaMundo(item.x, item.y, 0);
      slot.grupo.position.set(m.x, h, m.z);
      slot.grupo.visible = true;
    }
  }

  function tick(agora) {
    const t = agora * 0.0025;
    for (let i = 0; i < ativos.length; i++) {
      const slot = slots[i];
      if (!slot.grupo.visible) continue;
      const est = ativos[i]?.estado || "disponivel";
      if (est === "bloqueado") {
        slot.anel.rotation.z = 0;
        continue;
      }
      slot.anel.rotation.z = t * (est === "fronteira" ? 2.2 : 1.4);
      slot.anel.position.y = 0.5 + Math.sin(t * 2 + i) * 0.06;
    }
  }

  function limpar() {
    definir([]);
    for (const s of slots) {
      s.matAnel.dispose();
      s.matPilar.dispose();
      s.matBase.dispose();
    }
    geoAnel.dispose();
    geoPilar.dispose();
    geoBase.dispose();
    cena.remove(grupo);
  }

  return { definir, tick, limpar };
}
