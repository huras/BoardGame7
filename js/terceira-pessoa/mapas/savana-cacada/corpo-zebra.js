import * as THREE from "three";
import { criarZebraLowPoly } from "../../../zebra-lowpoly/malha-zebra.js";
import { ZEBRA } from "./rebanho-zebras.js";

/** Porte de uma zebra adulta, cerca de 1,4 m na cernelha. */
export const ESCALA_ZEBRA = 0.85;

const { smoothstep, lerp } = THREE.MathUtils;
const aproximar = (v, alvo, k, dt) => v + (alvo - v) * (1 - Math.exp(-k * dt));

/** Modelo compartilhado das zebras, com a névoa da savana. */
export function criarModeloZebra(atmosfera) {
  const { grupo, disposaveis } = criarZebraLowPoly();
  grupo.rotation.y = 0;
  const materiais = new Set();
  grupo.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.receiveShadow = true;
    if (materiais.has(o.material)) return;
    materiais.add(o.material);
    atmosfera.aplicar(o.material, { chave: "zebra" });
  });
  return {
    clonar(tamanho = 1, semente = 0) {
      return criarCorpoZebra(grupo.clone(true), ESCALA_ZEBRA * tamanho, semente);
    },
    liberar() {
      for (const d of disposaveis) d.dispose();
    },
  };
}

/** Pose procedural de pastar, andar, galopar e tombar. */
function criarCorpoZebra(modelo, escala, semente) {
  const raiz = new THREE.Group();
  const tombo = new THREE.Group();
  raiz.add(tombo);
  tombo.add(modelo);
  modelo.rotation.y = -Math.PI / 2;
  modelo.scale.setScalar(escala);
  const pegar = (n) => modelo.getObjectByName(n);
  const corpo = pegar("corpo");
  const pescoco = pegar("pescoco");
  const cabeca = pegar("cabeca");
  const cauda = pegar("cauda");
  const pernas = [0, 1, 2, 3].map((i) => pegar(`perna-${i}`));
  const centro = new THREE.Object3D();
  centro.position.set(0, 1.05, 0);
  corpo.add(centro);
  const rosto = new THREE.Object3D();
  rosto.position.set(0.25, -0.1, 0);
  cabeca.add(rosto);

  const pose = { fase: semente * 2, tempo: semente * 7, pasta: 1, anda: 0, galopa: 0, ergue: 0, queda: 0 };

  function zerar() {
    Object.assign(pose, { pasta: 1, anda: 0, galopa: 0, ergue: 0, queda: 0 });
    tombo.rotation.set(0, 0, 0);
    tombo.position.set(0, 0, 0);
    tombo.scale.setScalar(1);
  }

  /** @param {{ estado: string, velocidade: number, destino: object | null, tempo: number, lado: number }} z */
  function animar(dt, z) {
    pose.tempo += dt;
    const caida = z.estado === "caida";
    const v = caida ? 0 : z.velocidade;
    pose.pasta = aproximar(pose.pasta, z.estado === "pastar" && !z.destino ? 1 : 0, 2.5, dt);
    pose.anda = aproximar(pose.anda, Math.min(1, v / ZEBRA.passo), 6, dt);
    pose.galopa = aproximar(pose.galopa, smoothstep(v, 2, ZEBRA.galope * 0.8), 6, dt);
    pose.ergue = aproximar(pose.ergue, z.estado === "alerta" || z.estado === "fugir" ? 1 : 0, 6, dt);
    pose.queda = caida ? smoothstep(z.tempo, 0, 0.7) : 0;
    pose.fase += dt * lerp(4.5, 13, pose.galopa) * pose.anda;

    const { fase, tempo, pasta, anda, galopa, ergue, queda } = pose;
    const viva = 1 - queda;
    /* Passo em diagonal e galope com as dianteiras juntas. */
    const fasesPasso = [0, Math.PI, Math.PI, 0];
    const fasesGalope = [0, 0.5, Math.PI, Math.PI + 0.5];
    for (let i = 0; i < 4; i += 1) {
      const f = fase + lerp(fasesPasso[i], fasesGalope[i], galopa);
      const amp = lerp(0.32, 0.75, galopa) * anda;
      pernas[i].rotation.z = Math.sin(f) * amp * viva + (i < 2 ? 0.25 : -0.2) * queda + (i % 2 ? 0.1 : -0.1) * queda;
    }
    corpo.position.y = (Math.abs(Math.sin(fase)) * 0.03 * anda + Math.max(0, Math.sin(fase)) * 0.12 * galopa) * viva;
    corpo.rotation.z = Math.sin(fase + 1) * 0.06 * galopa * viva;

    const mastiga = Math.sin(tempo * 5) * 0.05 * pasta;
    pescoco.rotation.z = (-1.1 * pasta + ergue * 0.18 * (1 - galopa) - galopa * 0.3 + Math.sin(fase * 2) * 0.04 * anda) * viva - queda * 0.4;
    pescoco.rotation.y = 0;
    cabeca.rotation.z = -0.35 * pasta * viva + mastiga + galopa * 0.25;
    cabeca.rotation.y = (Math.sin(tempo * 0.7) * 0.15 * (1 - pasta) + Math.sin(tempo * 0.9) * 0.12 * pasta) * viva;
    cauda.rotation.x = Math.sin(tempo * 2.2) * 0.35 * (1 - galopa) * viva;
    cauda.rotation.z = -0.6 * galopa * viva;

    tombo.rotation.z = -z.lado * (Math.PI / 2) * queda;
    tombo.position.y = 0.42 * escala * queda;
    const some = caida ? smoothstep(z.tempo, ZEBRA.tempoCaida - 0.8, ZEBRA.tempoCaida) : 0;
    tombo.scale.setScalar(Math.max(0.01, 1 - some));
  }

  return { raiz, centro, rosto, escala, animar, zerar };
}
