import * as THREE from "three";
import { CABANAS, TRILHAS, alturaTerreno } from "../layout/layout-aldeia.js";

const ARESTAS = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];

/** Sobreposição do F1: colisores, trilhas e cabanas. */
export function criarDepuracaoAldeia({ grupo, colisores }) {
  const raiz = new THREE.Group();
  raiz.name = "aldeia-savana:depuracao";
  raiz.visible = false;
  grupo.add(raiz);
  const disposaveis = [];
  let montada = false;

  const linhas = (pontos, cor) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pontos, 3));
    const m = new THREE.LineBasicMaterial({ color: cor, depthTest: false, transparent: true, opacity: 0.85, fog: false });
    disposaveis.push(g, m);
    const l = new THREE.LineSegments(g, m);
    l.renderOrder = 1000;
    l.frustumCulled = false;
    raiz.add(l);
  };

  function montar() {
    montada = true;
    const caixas = [];
    for (const { c, h, giro } of colisores) {
      const cos = Math.cos(giro);
      const sin = Math.sin(giro);
      const v = [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1], [-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]].map(([a, b, d]) => {
        const x = a * h.x;
        const z = d * h.z;
        return [c.x + x * cos + z * sin, c.y + b * h.y, c.z - x * sin + z * cos];
      });
      for (const [i, j] of ARESTAS) caixas.push(...v[i], ...v[j]);
    }
    linhas(caixas, 0x40c0ff);
    const trilhas = [];
    for (const t of TRILHAS) {
      for (let i = 0; i < t.length - 1; i += 1) {
        trilhas.push(t[i][0], alturaTerreno(t[i][0], t[i][1]) + 0.1, t[i][1], t[i + 1][0], alturaTerreno(t[i + 1][0], t[i + 1][1]) + 0.1, t[i + 1][1]);
      }
    }
    linhas(trilhas, 0xe0c060);
    const aneis = [];
    for (const c of CABANAS) {
      for (let i = 0; i < 24; i += 1) {
        const a0 = (i / 24) * Math.PI * 2;
        const a1 = ((i + 1) / 24) * Math.PI * 2;
        aneis.push(
          c.x + Math.sin(a0) * c.planta.raio, c.y + 0.05, c.z + Math.cos(a0) * c.planta.raio,
          c.x + Math.sin(a1) * c.planta.raio, c.y + 0.05, c.z + Math.cos(a1) * c.planta.raio,
        );
      }
    }
    linhas(aneis, 0x80e080);
  }

  return {
    grupo: raiz,
    definir(ligado) {
      if (ligado && !montada) montar();
      raiz.visible = !!ligado;
    },
    liberar() {
      for (const d of disposaveis) d.dispose();
      raiz.removeFromParent();
    },
  };
}
