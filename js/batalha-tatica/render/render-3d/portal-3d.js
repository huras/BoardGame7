import * as THREE from "three";
import { tileParaMundo } from "./coordenadas.js";

/**
 * Portal cinemático do prólogo (estágio 1).
 */
export function criarPortal3d(cena) {
  const grupo = new THREE.Group();
  grupo.name = "portal";
  grupo.visible = false;
  cena.add(grupo);

  const anel = new THREE.Mesh(
    new THREE.TorusGeometry(0.55, 0.08, 8, 32),
    new THREE.MeshBasicMaterial({
      color: 0x88ccff,
      transparent: true,
      opacity: 0.85,
    }),
  );
  anel.rotation.x = Math.PI / 2;

  const nucleo = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 24),
    new THREE.MeshBasicMaterial({
      color: 0xc8e8ff,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  nucleo.rotation.x = -Math.PI / 2;

  const luz = new THREE.PointLight(0xaad8ff, 0, 6);
  grupo.add(anel, nucleo, luz);

  /** @type {null | object} */
  let estado = null;
  const particulas = [];
  for (let i = 0; i < 20; i++) {
    const p = new THREE.Mesh(
      new THREE.SphereGeometry(0.04, 4, 4),
      new THREE.MeshBasicMaterial({
        color: 0xb8e0ff,
        transparent: true,
        opacity: 0.8,
      }),
    );
    p.visible = false;
    grupo.add(p);
    particulas.push({
      mesh: p,
      vx: 0,
      vy: 0,
      vz: 0,
      vida: 0,
      vidaMax: 1,
    });
  }

  function definir(est) {
    estado = est;
    if (!est) {
      grupo.visible = false;
      return;
    }
    grupo.visible = true;
    const m = tileParaMundo(est.x, est.y, 0.05);
    grupo.position.set(m.x, 0.2, m.z);
  }

  function emitir(spitVx = 0, spitVy = 0) {
    for (const p of particulas) {
      if (p.vida > 0) continue;
      p.vida = 1;
      p.vidaMax = 0.5 + Math.random() * 0.5;
      p.vx = (Math.random() - 0.5) * 1.2 + spitVx * 0.4;
      p.vy = 0.8 + Math.random() * 1.2;
      p.vz = (Math.random() - 0.5) * 1.2 + spitVy * 0.4;
      p.mesh.position.set(0, 0.2, 0);
      p.mesh.visible = true;
      break;
    }
  }

  /**
   * @param {number} dt
   * @param {number} agora
   */
  function tick(dt, agora) {
    if (!estado || !grupo.visible) return;
    const prog = estado.progresso ?? 1;
    const fase = estado.fase || "aberto";
    let escala = 1;
    let op = 0.85;
    if (fase === "nascendo") {
      escala = 0.2 + prog * 0.8;
      op = prog * 0.9;
    } else if (fase === "colapsando") {
      escala = 1 - prog * 0.9;
      op = 1 - prog;
    } else if (fase === "cuspir") {
      escala = 1 + Math.sin(prog * Math.PI) * 0.25;
      if (Math.random() < 0.4) emitir(estado.spitVx || 0, estado.spitVy || 0);
    }
    anel.scale.setScalar(escala);
    nucleo.scale.setScalar(escala * 0.95);
    anel.material.opacity = op;
    nucleo.material.opacity = op * 0.65;
    luz.intensity = op * 2.2;
    anel.rotation.z = agora * 0.002;

    const sec = dt / 1000;
    for (const p of particulas) {
      if (p.vida <= 0) continue;
      p.vida -= sec / p.vidaMax;
      p.mesh.position.x += p.vx * sec;
      p.mesh.position.y += p.vy * sec;
      p.mesh.position.z += p.vz * sec;
      p.vy -= 2.5 * sec;
      p.mesh.material.opacity = Math.max(0, p.vida);
      if (p.vida <= 0) p.mesh.visible = false;
    }
  }

  function limpar() {
    definir(null);
    for (const p of particulas) {
      p.vida = 0;
      p.mesh.visible = false;
    }
  }

  return { definir, tick, limpar, grupo };
}
