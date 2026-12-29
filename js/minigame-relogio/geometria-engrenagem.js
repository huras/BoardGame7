import * as THREE from "three";
import { raioPasso } from "./utilitarios.js";

/** @type {Map<string, THREE.BufferGeometry>} */
const cacheEngrenagens = new Map();
/** @type {Map<string, THREE.BufferGeometry>} */
const cacheExtras = new Map();

/**
 * Perfil aproximado de dente involuto (suficiente visualmente + raio de passo exato).
 */
function criarFormaEngrenagem(dentes, modulo, furo) {
  const raioP = raioPasso(dentes, modulo);
  const raioExt = raioP + modulo * 0.55;
  const raioRaiz = Math.max(furo * 0.55, raioP - modulo * 0.7);
  const forma = new THREE.Shape();

  for (let i = 0; i < dentes; i += 1) {
    const a0 = (i / dentes) * Math.PI * 2;
    const a1 = ((i + 0.28) / dentes) * Math.PI * 2;
    const a2 = ((i + 0.42) / dentes) * Math.PI * 2;
    const a3 = ((i + 0.58) / dentes) * Math.PI * 2;
    const a4 = ((i + 0.72) / dentes) * Math.PI * 2;
    const a5 = ((i + 1) / dentes) * Math.PI * 2;

    const pts = [
      [Math.cos(a0) * raioRaiz, Math.sin(a0) * raioRaiz],
      [Math.cos(a1) * raioExt, Math.sin(a1) * raioExt],
      [Math.cos(a2) * raioExt, Math.sin(a2) * raioExt],
      [Math.cos(a3) * raioRaiz, Math.sin(a3) * raioRaiz],
      [Math.cos(a4) * raioRaiz, Math.sin(a4) * raioRaiz],
      [Math.cos(a5) * raioRaiz, Math.sin(a5) * raioRaiz],
    ];

    for (let p = 0; p < pts.length; p += 1) {
      const [x, y] = pts[p];
      if (i === 0 && p === 0) forma.moveTo(x, y);
      else forma.lineTo(x, y);
    }
  }
  forma.closePath();

  if (furo > 0.001) {
    const furoPath = new THREE.Path();
    furoPath.absarc(0, 0, furo, 0, Math.PI * 2, true);
    forma.holes.push(furoPath);
  }

  return { forma, raioP, raioExt };
}

/**
 * @param {number} dentes
 * @param {number} modulo
 * @param {number} espessura
 * @param {number} furo
 * @returns {THREE.BufferGeometry}
 */
export function obterGeometriaEngrenagem(dentes, modulo, espessura, furo) {
  const chave = `g:${dentes}:${modulo.toFixed(3)}:${espessura.toFixed(3)}:${furo.toFixed(3)}`;
  let geo = cacheEngrenagens.get(chave);
  if (geo) return geo;

  const { forma } = criarFormaEngrenagem(dentes, modulo, furo);
  geo = new THREE.ExtrudeGeometry(forma, {
    depth: espessura,
    bevelEnabled: true,
    bevelThickness: Math.min(0.012, espessura * 0.15),
    bevelSize: Math.min(0.01, modulo * 0.12),
    bevelSegments: 1,
    curveSegments: 2,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, espessura / 2, 0);
  geo.computeVertexNormals();
  cacheEngrenagens.set(chave, geo);
  return geo;
}

/**
 * @param {"cilindro"|"ancora"|"ponteiroHora"|"ponteiroMinuto"|"eixo"|"mola"} tipo
 * @param {Record<string, number>} dims
 */
export function obterGeometriaExtra(tipo, dims) {
  const chave = `x:${tipo}:${JSON.stringify(dims)}`;
  let geo = cacheExtras.get(chave);
  if (geo) return geo;

  switch (tipo) {
    case "cilindro":
    case "mola": {
      geo = new THREE.CylinderGeometry(
        dims.raio,
        dims.raio,
        dims.altura,
        24,
        1,
        false
      );
      break;
    }
    case "eixo": {
      geo = new THREE.CylinderGeometry(
        dims.raio,
        dims.raio,
        dims.altura,
        12,
        1,
        false
      );
      break;
    }
    case "ancora": {
      const forma = new THREE.Shape();
      const r = dims.raio ?? 0.12;
      forma.moveTo(-r * 0.2, 0);
      forma.lineTo(-r, r * 0.55);
      forma.lineTo(-r * 0.75, r * 0.7);
      forma.lineTo(0, r * 0.15);
      forma.lineTo(r * 0.75, r * 0.7);
      forma.lineTo(r, r * 0.55);
      forma.lineTo(r * 0.2, 0);
      forma.lineTo(r * 0.15, -r * 0.55);
      forma.lineTo(-r * 0.15, -r * 0.55);
      forma.closePath();
      geo = new THREE.ExtrudeGeometry(forma, {
        depth: dims.espessura ?? 0.04,
        bevelEnabled: false,
      });
      geo.rotateX(-Math.PI / 2);
      geo.translate(0, (dims.espessura ?? 0.04) / 2, 0);
      break;
    }
    case "ponteiroHora": {
      geo = new THREE.BoxGeometry(dims.largura ?? 0.04, dims.altura ?? 0.02, dims.comprimento ?? 0.28);
      geo.translate(0, (dims.altura ?? 0.02) / 2, -(dims.comprimento ?? 0.28) * 0.28);
      break;
    }
    case "ponteiroMinuto": {
      geo = new THREE.BoxGeometry(dims.largura ?? 0.03, dims.altura ?? 0.02, dims.comprimento ?? 0.42);
      geo.translate(0, (dims.altura ?? 0.02) / 2, -(dims.comprimento ?? 0.42) * 0.32);
      break;
    }
    default: {
      geo = new THREE.BoxGeometry(0.1, 0.1, 0.1);
    }
  }

  geo.computeVertexNormals();
  cacheExtras.set(chave, geo);
  return geo;
}

export function limparCacheGeometria() {
  for (const g of cacheEngrenagens.values()) g.dispose();
  for (const g of cacheExtras.values()) g.dispose();
  cacheEngrenagens.clear();
  cacheExtras.clear();
}
