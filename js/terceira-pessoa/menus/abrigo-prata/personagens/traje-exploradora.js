/**
 * Macacão prateado, luvas e botas recortados do corpo contínuo da princesa.
 */
import * as THREE from "three";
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
    bota: material(0x8e949c, { metalness: 0.55, roughness: 0.38 }),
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
  const campoBota = (p, w) => (p.y < 0.275 || corpo.pesoDe(w, ehPe) > 0.35 ? 1 : -1);

  vestirPeca(base, malhaCorpo, "macacao-traje", recortarInflado(corpo, campoTraje, 0.007).geometria(), materiais.traje);
  vestirPeca(base, malhaCorpo, "luvas-luva", recortarInflado(corpo, campoLuva, 0.005).geometria(), materiais.luva);
  vestirPeca(base, malhaCorpo, "botas-bota", recortarInflado(corpo, campoBota, 0.014).geometria(), materiais.bota);

  coberturaDaPele(ctx, (p, w) => {
    if (campoBota(p, w) > 0 || campoLuva(p, w) > 0) return true;
    return campoTraje(p, w) > 0;
  });
}
