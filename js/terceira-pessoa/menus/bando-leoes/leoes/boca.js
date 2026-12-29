import * as THREE from "three";
import { criarConstrutor } from "../../comum/construtor.js";
import { criarSorteio } from "../../comum/ruido.js";
import { criarMaterialProprio } from "../materiais/material-proprio.js";
import { ROSTO, VARIANTES } from "./escultura/anatomia.js";
import { GLSL_LUZ_PELO } from "./pelagem/sombreamento.js";

export function criarMaterialDetalhe(atmosfera, luz) {
  return criarMaterialProprio(atmosfera, {
    chave: "detalhe",
    uniformes: luz,
    vertexColors: true,
    side: THREE.DoubleSide,
    fragmentoCabeca: GLSL_LUZ_PELO,
    luz: /* glsl */ `
      vec3 n = dot(N, V) < 0.0 ? -N : N;
      saida = luzPelo(diffuseColor.rgb, n, V, sombra, 0.7, 0.3);
      saida += uCorPreench * pow(max(dot(n, normalize(uDirPreench + V)), 0.0), 30.0) * 0.15;
    `,
  });
}

const linear = (hex) => new THREE.Color(hex).toArray();

/** Geometrias no espaço da cabeça, já na escala da variante. */
export function criarGeometriasRosto(nome) {
  const V = VARIANTES[nome];
  const s = V.escalaCabeca;
  const P = (x, y, z) => [x * s * V.largura, y * s, z * s];
  const esfera = new THREE.SphereGeometry(1, 16, 10);
  const m = new THREE.Matrix4();
  const bola = (c, p, r, k) => c.anexar(esfera, m.makeScale(r[0] * s * V.largura, r[1] * s, r[2] * s).setPosition(...P(...p)), { k });
  const dente = linear(0x7d725f), gengiva = linear(0x3a1414), fundo = linear(0x140606), lingua = linear(0x5e2e2a);
  const b = ROSTO.boca;

  const cima = criarConstrutor({ uv: false });
  bola(cima, [0, b - 0.018, 0.0], [0.036, 0.036, 0.042], fundo);
  bola(cima, [0, b + 0.006, 0.03], [0.028, 0.008, 0.036], gengiva);
  for (const l of [1, -1]) {
    cima.tubo([P(l * 0.02, b + 0.008, 0.05), P(l * 0.02, b - 0.004, 0.052), P(l * 0.019, b - 0.011, 0.05)], [0.004 * s, 0.003 * s, 0.0008 * s], 8, { k: dente });
  }

  const baixo = criarConstrutor({ uv: false });
  bola(baixo, [0, b - 0.014, 0.02], [0.022, 0.009, 0.04], lingua);
  for (const l of [1, -1]) baixo.tubo([P(l * 0.015, b - 0.022, 0.05), P(l * 0.015, b - 0.01, 0.053)], [0.0035 * s, 0.0008 * s], 6, { k: dente });

  // Bigodes
  const bigodes = criarConstrutor({ uv: false });
  const r = criarSorteio(V.macho ? 5 : 8);
  const branco = linear(0xb8ac98);
  for (const l of [1, -1]) {
    for (let i = 0; i < 9; i += 1) {
      const fila = i % 3;
      const raiz = [l * (0.035 + r() * 0.018), -0.11 - fila * 0.008, 0.085 - r() * 0.02];
      const comp = 0.05 + r() * 0.04;
      const queda = (r() - 0.3) * 0.05 + fila * 0.008;
      const recuo = 0.01 + r() * 0.04;
      const pts = [], raios = [];
      for (let k = 0; k <= 5; k += 1) {
        const t = k / 5;
        pts.push(P(raiz[0] + l * comp * t, raiz[1] + 0.008 * t - queda * t * t, raiz[2] - recuo * t * t));
        raios.push((0.0005 - t * 0.00035) * s);
      }
      bigodes.tubo(pts, raios, 3, { k: branco });
    }
  }
  esfera.dispose();
  return { cima: cima.geometria(), baixo: baixo.geometria(), bigodes: bigodes.geometria() };
}

export function montarRosto({ nome, ossos, geos, material }) {
  const H = new THREE.Vector3(...VARIANTES[nome].cabeca);
  const por = (geo, osso) => {
    const malha = new THREE.Mesh(geo, material);
    malha.position.copy(H).sub(osso.userData.repouso);
    osso.add(malha);
  };
  por(geos.cima, ossos.cabeca);
  por(geos.bigodes, ossos.cabeca);
  por(geos.baixo, ossos.mandibula);
}
