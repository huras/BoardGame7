import * as THREE from "three";
import { paraMundo } from "../cabanas/planta-cabana.js";
import { CABANAS, RIACHO, TRILHAS, alturaTerreno } from "../layout/layout-vila.js";

const ARESTAS = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];

/** Sobreposição do F1: colisores, trilhas e limites das cabanas. */
export function criarDepuracaoVila({ grupo, colisores }) {
  const raiz = new THREE.Group();
  raiz.name = "vila-selva:depuracao";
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

    const caminho = (lista, cor) => {
      const pts = [];
      for (const t of lista) {
        for (let i = 0; i < t.length - 1; i += 1) {
          const L = Math.hypot(t[i + 1][0] - t[i][0], t[i + 1][1] - t[i][1]);
          const n = Math.max(1, Math.ceil(L));
          for (let k = 0; k < n; k += 1) {
            for (const f of [k / n, (k + 1) / n]) {
              const x = t[i][0] + (t[i + 1][0] - t[i][0]) * f;
              const z = t[i][1] + (t[i + 1][1] - t[i][1]) * f;
              pts.push(x, alturaTerreno(x, z) + 0.15, z);
            }
          }
        }
      }
      linhas(pts, cor);
    };
    caminho(TRILHAS, 0x60ff60);
    caminho([RIACHO.pontos], 0x6080ff);

    const limites = [];
    const portas = [];
    for (const c of CABANAS) {
      const l = c.limites;
      const q = [[l.x0, l.z0], [l.x1, l.z0], [l.x1, l.z1], [l.x0, l.z1]].map(([x, z]) => paraMundo(c, x, z));
      for (let i = 0; i < 4; i += 1) {
        const a = q[i];
        const b = q[(i + 1) % 4];
        limites.push(a[0], c.y + 0.1, a[1], b[0], c.y + 0.1, b[1]);
      }
      portas.push(c.pe[0], c.y + 0.2, c.pe[1], c.porta[0], c.y + c.planta.pisoY + 0.2, c.porta[1]);
    }
    linhas(limites, 0xffc040);
    linhas(portas, 0xff40c0);
  }

  return {
    grupo: raiz,
    definir(ligada) {
      if (ligada && !montada) montar();
      raiz.visible = !!ligada;
    },
    liberar() {
      raiz.removeFromParent();
      for (const d of disposaveis) d.dispose();
    },
  };
}
