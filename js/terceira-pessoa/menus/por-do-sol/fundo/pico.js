import * as THREE from "three";
import { PICO, alturaTerreno } from "../layout/layout-vale.js";
import { criarRuido, criarSorteio, suave } from "../../comum/ruido.js";
import { criarConstrutor } from "../../comum/construtor.js";

/** Agulha rochosa facetada. */
function agulha(c, ruido, x, y, z, raio, altura, semente) {
  const aneis = 18;
  const pontos = [];
  const raios = [];
  for (let i = 0; i <= aneis; i += 1) {
    const t = i / aneis;
    pontos.push([x + Math.sin(t * 3 + semente) * raio * 0.15, y + t * altura, z + Math.cos(t * 2 + semente) * raio * 0.1]);
    raios.push(Math.max(0.5, raio * (1 - t) ** 0.85 * (1 + 0.12 * Math.sin(t * 17 + semente))));
  }
  c.tubo(pontos, raios, 14, {
    deformar: (a, t) => 1 + ruido(Math.cos(a) * 1.5 + semente, Math.sin(a) * 1.5 + t * 6) * 0.35,
    k: (t) => {
      const v = 0.6 + t * 0.5;
      return [v, v, v];
    },
  });
}

/** Maciço distante com o aglomerado de agulhas contra o sol. */
export function criarPico({ cena, materiais }) {
  const ruido = criarRuido(404);
  const s = criarSorteio(808);
  const c = criarConstrutor();
  const base = alturaTerreno(PICO.x, PICO.z) - 20;
  const H = PICO.altura - base;

  // Morro de base.
  const morro = new THREE.SphereGeometry(1, 64, 32, 0, Math.PI * 2, 0, Math.PI / 2);
  const P = morro.attributes.position;
  for (let i = 0; i < P.count; i += 1) {
    const x = P.getX(i);
    const y = P.getY(i);
    const z = P.getZ(i);
    const r = Math.hypot(x, z);
    const n = ruido.cristas(x * 2.5 + 3, z * 2.5, 4);
    const perfil = (1 - suave(0, 1, r)) ** 1.4;
    P.setXYZ(i, x * 380, (perfil * 0.5 + n * 0.2 * (1 - r)) * H + y * 0, z * 260);
  }
  morro.computeVertexNormals();
  c.anexar(morro, new THREE.Matrix4().makeTranslation(PICO.x, base, PICO.z), {
    k: (p) => {
      const v = 0.5 + ((p[1] - base) / H) * 0.6;
      return [v, v, v];
    },
  });
  morro.dispose();

  agulha(c, ruido, PICO.x, base + H * 0.25, PICO.z, 70, H * 0.78, 1);
  for (let i = 0; i < 18; i += 1) {
    const lado = (i / 17 - 0.5) * 2 + (s() - 0.5) * 0.1;
    const dx = lado * 170;
    const dz = (s() - 0.5) * 100;
    const h = H * (0.62 - Math.abs(lado) * 0.38) * (0.75 + s() * 0.45);
    agulha(c, ruido, PICO.x + dx, base + H * (0.3 - Math.abs(lado) * 0.22), PICO.z + dz, 22 + s() * 26, h, i * 3.7 + 2);
  }

  const geo = c.geometria();
  geo.computeVertexNormals();
  const malha = new THREE.Mesh(geo, materiais.pico);
  malha.name = "por-do-sol:pico";
  cena.add(malha);
  return {
    malha,
    liberar() {
      malha.removeFromParent();
      geo.dispose();
    },
  };
}
