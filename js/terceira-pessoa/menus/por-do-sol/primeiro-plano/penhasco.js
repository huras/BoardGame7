import * as THREE from "three";
import { escalaTela, pontoTela } from "../layout/enquadramento.js";
import { PENHASCO } from "../layout/primeiro-plano.js";
import { criarRuido, misturar, suave } from "../../comum/ruido.js";

/** Silhueta do penhasco: u da borda direita em função de v. */
const PERFIL = [
  [-0.4, 0.15],
  [0.0, 0.13],
  [0.15, 0.12],
  [0.3, 0.1],
  [0.42, 0.13],
  [0.5, 0.19],
  [0.58, 0.21],
  [0.75, 0.22],
  [1.0, 0.24],
  [1.5, 0.26],
];

export function bordaPenhasco(v) {
  for (let i = 0; i < PERFIL.length - 1; i += 1) {
    const [v0, u0] = PERFIL[i];
    const [v1, u1] = PERFIL[i + 1];
    if (v <= v1) return misturar(u0, u1, suave(v0, v1, v));
  }
  return PERFIL[PERFIL.length - 1][1];
}

/**
 * Parede rochosa contínua. A grade percorre a face frontal e dobra na quina para formar a
 * lateral do penhasco; estratos em degraus e fendas verticais quebram a superfície.
 */
export function criarPenhasco({ grupo, materiais, qualidade }) {
  const ruido = criarRuido(2024);
  const linhas = qualidade.densidade < 0.5 ? 140 : 260;
  const colunas = qualidade.densidade < 0.5 ? 100 : 180;
  const D = PENHASCO.distancia;
  const metro = escalaTela(D);
  const largura = metro * 1.78;
  const n = (linhas + 1) * (colunas + 1);
  const pos = new Float32Array(n * 3);
  const cor = new Float32Array(n * 3);

  for (let i = 0; i <= linhas; i += 1) {
    const v = misturar(-0.4, 1.5, i / linhas);
    const y = -v * metro;
    const camada = y * 1.1 + ruido.fbm(0.3, y * 0.2, 2) * 0.8;
    const degrau = Math.floor(camada);
    const fr = camada - degrau;
    const saliencia = ruido(degrau * 1.91, 3.3) * 0.01 + (fr - 0.5) * 0.004;
    const borda = bordaPenhasco(v) + saliencia + ruido.fbm(y * 0.5, 7.1, 3) * 0.02;
    const ancora = pontoTela(borda, v, D);

    for (let j = 0; j <= colunas; j += 1) {
      const t = j / colunas;
      // 0..0.75 face frontal, 0.75..1 lateral recuando.
      let x, z, nx, nz;
      if (t < 0.75) {
        const s = 1 - (1 - t / 0.75) ** 1.6;
        const recuo = (1 - s) * largura * 0.6;
        x = ancora[0] - recuo;
        z = ancora[2] + recuo * 0.25;
        nx = 0.24; nz = 0.97;
      } else {
        const s = (t - 0.75) / 0.25;
        const ang = s * Math.PI * 0.5;
        const raio = 0.8;
        x = ancora[0] + Math.sin(ang) * raio - s * 1.5;
        z = ancora[2] - (1 - Math.cos(ang)) * raio - s * s * 8;
        nx = Math.sin(ang); nz = Math.cos(ang);
      }
      const px = x * 0.5 + z * 0.5;
      const cam = y * 1.1 + px * 0.25 + ruido.fbm(px * 0.3, y * 0.2, 2) * 1.2;
      const dg = Math.floor(cam);
      const f = cam - dg;
      // Blocos facetados: cada célula de estrato tem um plano inclinado próprio.
      const cel = Math.floor(px * 0.7 + ruido(dg * 0.3, 1.0) * 2);
      const fc = px * 0.7 + ruido(dg * 0.3, 1.0) * 2 - cel;
      const incl = ruido(cel * 3.1, dg * 2.3);
      const estrato = incl * 0.6 + (fc - 0.5) * ruido(cel, dg + 9) * 0.8 - suave(0.85, 1.0, f) * 0.3 - suave(0.9, 1.0, fc) * 0.25;
      const coluna = ruido.cristas(px * 1.4, y * 0.3, 3);
      const bloco = ruido.fbm(px * 1.2 + 11, y * 1.2, 4);
      const massa = ruido.fbm(px * 0.25 + 3, y * 0.2, 2) * 1.6;
      const relevo = estrato * 0.6 + bloco * 0.5 - coluna * 0.6 + massa;
      const k = i * (colunas + 1) + j;
      pos[k * 3] = x + nx * relevo;
      pos[k * 3 + 1] = ancora[1];
      pos[k * 3 + 2] = z + nz * relevo;
      const ao = 0.35 + 0.65 * suave(-0.9, 0.5, relevo - massa);
      const tom = 0.8 + ruido(dg * 0.77, 5.5) * 0.3 + ruido(px * 0.4, y * 0.4) * 0.2;
      cor[k * 3] = ao * tom;
      cor[k * 3 + 1] = ao * tom * 0.95;
      cor[k * 3 + 2] = ao * tom * 1.02;
    }
  }
  const idx = [];
  const w = colunas + 1;
  for (let i = 0; i < linhas; i += 1) {
    for (let j = 0; j < colunas; j += 1) {
      const a = i * w + j;
      idx.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(cor, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const malha = new THREE.Mesh(geo, materiais.rocha);
  malha.name = "por-do-sol:penhasco";
  malha.castShadow = malha.receiveShadow = true;
  grupo.add(malha);
  return {
    malha,
    liberar() {
      malha.removeFromParent();
      geo.dispose();
    },
  };
}
