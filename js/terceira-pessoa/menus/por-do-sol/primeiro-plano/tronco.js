import * as THREE from "three";
import { pontoTela } from "../layout/enquadramento.js";
import { TRONCO } from "../layout/primeiro-plano.js";
import { criarRuido, criarSorteio, suave } from "../../comum/ruido.js";
import { criarConstrutor } from "../../comum/construtor.js";
import { cartaoFolha } from "../vegetacao/geometria-arvore.js";

/** Tronco inclinado na borda direita e galhos que pendem do alto à esquerda. */
export function criarTroncos({ grupo, materiais, floresta }) {
  const ruido = criarRuido(313);
  const s = criarSorteio(314);
  const c = criarConstrutor();
  const D = TRONCO.distancia;

  const pontos = [];
  const raios = [];
  for (let i = 0; i <= 80; i += 1) {
    const t = i / 80;
    const v = 1.6 - t * 1.9;
    const u = 0.83 + t * 0.4 + Math.sin(t * 6) * 0.012;
    pontos.push(pontoTela(u, v, D + t * 2));
    raios.push(0.5 - t * 0.18 + (1 - suave(0, 0.2, t)) * 0.35 + ruido(t * 8, 1.1) * 0.06);
  }
  const casca = (t) => {
    const k = 0.7 + t * 0.3;
    return [k, k, k];
  };
  const sulcos = (a, t, l) => 1 + Math.sin(a * 9 + l * 1.3) * 0.05 + ruido(Math.cos(a) * 2.5 + l * 0.7, Math.sin(a) * 2.5) * 0.18;
  c.tubo(pontos, raios, 32, {
    k: (t, p) => {
      const k = 0.55 + t * 0.35 + ruido(p[0] * 3, p[1] * 3) * 0.25;
      return [k, k, k];
    },
    deformar: sulcos,
  });

  // Cipó enrolado no tronco.
  const cipo = pontos.map((p, i) => {
    const a = i * 0.5;
    const r = raios[i] * 1.08;
    return [p[0] + Math.cos(a) * r, p[1], p[2] + Math.sin(a) * r];
  });
  c.tubo(cipo, cipo.map(() => 0.035), 5, { k: [0.5, 0.55, 0.35] });

  // Galhos no canto superior esquerdo.
  const folhas = criarConstrutor({ extra: 2 });
  const ramos = [
    [[-0.1, -0.05], [0.08, 0.06], [0.2, 0.12], [0.28, 0.2]],
    [[0.05, -0.1], [0.15, 0.0], [0.3, 0.03]],
    [[-0.05, 0.12], [0.06, 0.2], [0.12, 0.3]],
  ];
  for (const ramo of ramos) {
    const pts = ramo.map(([u, v], i) => pontoTela(u, v, 12 + i * 0.8));
    c.tubo(pts, pts.map((_, i) => 0.16 * (1 - i / pts.length) + 0.02), 6, { k: casca });
    for (let i = 1; i < pts.length; i += 1) {
      for (let k = 0; k < 7; k += 1) {
        const p = [pts[i][0] + (s() - 0.5) * 1.6, pts[i][1] + (s() - 0.6) * 1.0, pts[i][2] + (s() - 0.5) * 1.2];
        cartaoFolha(folhas, p, 1.1 + s() * 0.6, s, [pts[i][0], pts[i][1] + 0.4, pts[i][2]], 1.6, 1);
      }
    }
  }

  const geo = c.geometria();
  geo.computeVertexNormals();
  const malha = new THREE.Mesh(geo, materiais.casca);
  malha.name = "por-do-sol:tronco";
  malha.castShadow = malha.receiveShadow = true;
  grupo.add(malha);

  const geoF = folhas.geometria("aVento");
  // Folhas pendentes balançam por igual.
  const vento = geoF.attributes.aVento;
  for (let i = 0; i < vento.count; i += 1) vento.setX(i, 0.35);
  const malhaF = new THREE.Mesh(geoF, floresta.materiais.folhas);
  malhaF.customDepthMaterial = floresta.materiais.prof;
  malhaF.castShadow = true;
  grupo.add(malhaF);

  return {
    liberar() {
      malha.removeFromParent();
      malhaF.removeFromParent();
      geo.dispose();
      geoF.dispose();
    },
  };
}
