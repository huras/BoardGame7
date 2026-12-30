/**
 * Macacão prateado, luvas e botas recortados do corpo contínuo da princesa.
 */
import * as THREE from "three";
import { anelPe } from "../../../../manequim-lowpoly/malha-manequim.js";
import { criarSorteio, malhaDeAneis } from "../../../../manequim-lowpoly/geometria.js";
import { coberturaDaPele, criarContextoRoupa } from "../../../../manequim-lowpoly/roupas-planetas.js";
import { recortar, vestirPeca } from "../../../../manequim-lowpoly/peca-vestida.js";
import { PALETA } from "../materiais/paleta.js";

const material = (cor, extras = {}) => new THREE.MeshStandardMaterial({
  color: cor, roughness: 0.42, metalness: 0.28, vertexColors: true, ...extras,
});

const ehMao = (n) => /Hand/.test(n);
const ehAnte = (n) => /ForeArm/.test(n);
const ehPe = (n) => /Foot|Toe/.test(n);

function recortarInflado(corpo, campo, folga) {
  const { peca, origem } = recortar(corpo, campo);
  origem.forEach(({ p, n }, i) => peca.pontos[i].copy(p).addScaledVector(n, folga));
  return peca;
}

/**
 * Veste o traje da exploradora sobre o corpo da princesa.
 * @param {ReturnType<typeof import("../../../../manequim-lowpoly/malha-manequim.js").criarManequimLowPoly>} base
 * @param {THREE.SkinnedMesh} malhaCorpo
 * @param {{ mangaCurta: boolean }} variante
 */
export function criarTrajeExploradora(base, malhaCorpo, variante) {
  const ctx = criarContextoRoupa(base, malhaCorpo);
  const { corpo } = ctx;
  const materiais = {
    traje: material(PALETA.prata, { metalness: 0.58, roughness: 0.36 }),
    luva: material(0xe6e8ec, { metalness: 0.08, roughness: 0.48 }),
    bota: material(PALETA.prata, { metalness: 0.58, roughness: 0.36 }),
  };
  base.disposaveis.push(...Object.values(materiais));

  const campoTraje = (p, w) => {
    if (p.y > 1.402 || p.y < 0.248) return -1;
    if (corpo.pesoDe(w, ehMao) > 0.42) return -1;
    if (variante.mangaCurta && corpo.pesoDe(w, ehAnte) > 0.48) return -1;
    return 1;
  };
  const campoLuva = (p, w) => {
    if (corpo.pesoDe(w, ehMao) > 0.28) return 1;
    if (!variante.mangaCurta && corpo.pesoDe(w, ehAnte) > 0.35 && p.y < 1.02) return 1;
    if (variante.mangaCurta && corpo.pesoDe(w, ehAnte) > 0.4) return 1;
    return -1;
  };
  const campoCano = (p) => (p.y < 0.275 && p.y > 0.092 ? 1 : -1);
  const peCoberto = (p, w) => p.y < 0.275 || corpo.pesoDe(w, ehPe) > 0.28;

  vestirPeca(base, malhaCorpo, "macacao-traje", recortarInflado(corpo, campoTraje, 0.007).geometria(), materiais.traje);
  vestirPeca(base, malhaCorpo, "luvas-luva", recortarInflado(corpo, campoLuva, 0.005).geometria(), materiais.luva);
  vestirPeca(base, malhaCorpo, "botas-bota", recortarInflado(corpo, campoCano, 0.014).geometria(), materiais.bota);
  for (const lado of ["Left", "Right"]) vestirBicoBota(base, lado, materiais.bota);

  coberturaDaPele(ctx, (p, w) => {
    if (peCoberto(p, w) || campoLuva(p, w) > 0) return true;
    return campoTraje(p, w) > 0;
  });
}

/** Casca fechada da bota: calcanhar, cano baixo, gáspea e biqueira lisa. */
const FORMA_BOTA = [
  { z: -0.08, w: 0.034, h: 0.128 },
  { z: -0.056, w: 0.044, h: 0.178 },
  { z: -0.02, w: 0.046, h: 0.17 },
  { z: 0.02, w: 0.046, h: 0.135 },
  { z: 0.05, w: 0.045, h: 0.115 },
  { z: 0.08, w: 0.044, h: 0.095 },
  { z: 0.11, w: 0.042, h: 0.07 },
  { z: 0.136, w: 0.038, h: 0.056 },
  { z: 0.156, w: 0.032, h: 0.044 },
  { z: 0.17, w: 0.022, h: 0.03 },
];

function subdividirAnel(anel, vezes = 2) {
  const saida = [];
  for (let i = 0; i < anel.length; i += 1) {
    const a = anel[i];
    const b = anel[(i + 1) % anel.length];
    saida.push(a.clone());
    for (let s = 1; s < vezes; s += 1) saida.push(a.clone().lerp(b, s / vezes));
  }
  return saida;
}

function aneisDaBota(chao) {
  const secoes = [];
  for (let i = 0; i < FORMA_BOTA.length - 1; i += 1) {
    const a = FORMA_BOTA[i];
    const b = FORMA_BOTA[i + 1];
    secoes.push(a, { z: (a.z + b.z) / 2, w: (a.w + b.w) / 2, h: (a.h + b.h) / 2 });
  }
  secoes.push(FORMA_BOTA[FORMA_BOTA.length - 1]);
  return secoes.map((s) => subdividirAnel(anelPe(s, chao)));
}

function vestirBicoBota(base, lado, material) {
  const pe = base.articulacoes[`${lado}Foot`];
  base.grupo.updateMatrixWorld(true);
  const chao = -pe.getWorldPosition(new THREE.Vector3()).y;
  const geo = malhaDeAneis(aneisDaBota(chao), {
    cor: new THREE.Color(1, 1, 1),
    sorteio: criarSorteio(lado === "Left" ? 3 : 5),
    variacao: 0,
  });
  const malha = new THREE.Mesh(geo, material);
  malha.name = `bico-bota${lado}`;
  malha.castShadow = malha.receiveShadow = true;
  pe.add(malha);
  base.disposaveis.push(geo);
}
