import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** Materiais procedurais resolvidos no shader curvo (atributo aMaterial). */
export const MAT = {
  FACHADA: 0,
  ARENITO: 1,
  REBOCO: 2,
  PISO: 3,
  MADEIRA: 4,
  PEDRA_ESCURA: 5,
  TABUADO: 6,
};

/** Zonas de iluminação (atributo aZona): escolhem lâmpadas, oclusão e luz direta. */
export const ZONA = {
  EXTERIOR: 0,
  GALERIA_INF: 1,
  SALA_INF: 2,
  GALERIA_SUP: 3,
  SALA_SUP: 4,
};

const ATRIBUTOS_BASE = ["position", "normal", "uv"];
const ladoA = new THREE.Vector3();
const ladoB = new THREE.Vector3();
const normalFace = new THREE.Vector3();
const centroFace = new THREE.Vector3();

export const fixo = (material, zona) => () => ({ material, zona });

/**
 * Classificação pela normal da face, no referencial do módulo:
 * +z aponta para fora da torre, +y para cima e +x ao longo da fachada.
 */
export function porNormal({ frente, tras, lados, cima, baixo, eixoU }) {
  return (n) => {
    if (cima && n.y > 0.7) return cima;
    if (baixo && n.y < -0.7) return baixo;
    if (eixoU && Math.abs(n.x) > 0.7) return eixoU;
    if (frente && n.z > 0.5) return frente;
    if (tras && n.z < -0.5) return tras;
    return lados;
  };
}

function caixaOrdenada(a, b) {
  return a < b ? [a, b] : [b, a];
}

/** Setor de coroa circular (aduelas, nervuras, molduras de arco). */
export function setorAnular(cx, cy, r0, r1, a0, a1) {
  const s = new THREE.Shape();
  s.absarc(cx, cy, r1, a0, a1, false);
  s.absarc(cx, cy, r0, a1, a0, true);
  s.closePath();
  return s;
}

/** Contorno retangular com uma abertura em arco pleno mordendo a base. */
export function contornoComArco(u0, u1, y0, y1, arco) {
  const s = new THREE.Shape();
  s.moveTo(u0, y0);
  if (arco) {
    s.lineTo(arco.centro - arco.meia, y0);
    s.lineTo(arco.centro - arco.meia, arco.nascente);
    s.absarc(arco.centro, arco.nascente, arco.meia, Math.PI, 0, true);
    s.lineTo(arco.centro + arco.meia, y0);
  }
  s.lineTo(u1, y0);
  s.lineTo(u1, y1);
  s.lineTo(u0, y1);
  s.closePath();
  return s;
}

/** Caminho de janela em arco (para furos em Shape). */
export function furoArqueado(centro, meia, peitoril, nascente) {
  const p = new THREE.Path();
  p.moveTo(centro - meia, peitoril);
  p.lineTo(centro + meia, peitoril);
  p.lineTo(centro + meia, nascente);
  p.absarc(centro, nascente, meia, 0, Math.PI, false);
  p.closePath();
  return p;
}

/** Perfil poligonal (x = saliência para fora, y = altura) para molduras corridas. */
export function perfil(pontos) {
  const s = new THREE.Shape();
  s.moveTo(pontos[0][0], pontos[0][1]);
  for (let i = 1; i < pontos.length; i++) s.lineTo(pontos[i][0], pontos[i][1]);
  s.closePath();
  return s;
}

/**
 * Acumula peças de um módulo de baia autorado "desenrolado"
 * (u ao longo da fachada, y para cima, z = -profundidade) e gera uma
 * geometria não indexada com material e zona por triângulo.
 */
export function criarConstrutorModulo() {
  const partes = [];

  function preparar(geoOriginal, classificar) {
    const geo = geoOriginal.index ? geoOriginal.toNonIndexed() : geoOriginal;
    if (geo !== geoOriginal) geoOriginal.dispose();
    for (const nome of Object.keys(geo.attributes)) {
      if (!ATRIBUTOS_BASE.includes(nome)) geo.deleteAttribute(nome);
    }
    if (!geo.attributes.uv) {
      geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    }
    geo.computeVertexNormals();
    const pos = geo.attributes.position;
    const total = pos.count;
    const materiais = new Float32Array(total);
    const zonas = new Float32Array(total);
    for (let v = 0; v < total; v += 3) {
      ladoA.set(pos.getX(v + 1) - pos.getX(v), pos.getY(v + 1) - pos.getY(v), pos.getZ(v + 1) - pos.getZ(v));
      ladoB.set(pos.getX(v + 2) - pos.getX(v), pos.getY(v + 2) - pos.getY(v), pos.getZ(v + 2) - pos.getZ(v));
      normalFace.crossVectors(ladoA, ladoB).normalize();
      centroFace.set(
        (pos.getX(v) + pos.getX(v + 1) + pos.getX(v + 2)) / 3,
        (pos.getY(v) + pos.getY(v + 1) + pos.getY(v + 2)) / 3,
        (pos.getZ(v) + pos.getZ(v + 1) + pos.getZ(v + 2)) / 3,
      );
      const { material, zona } = classificar(normalFace, centroFace);
      for (let j = 0; j < 3; j++) {
        materiais[v + j] = material;
        zonas[v + j] = zona;
      }
    }
    geo.setAttribute("aMaterial", new THREE.BufferAttribute(materiais, 1));
    geo.setAttribute("aZona", new THREE.BufferAttribute(zonas, 1));
    partes.push(geo);
  }

  return {
    /** Geometria já posicionada no referencial do módulo. */
    adicionar(geo, classificar) {
      preparar(geo, classificar);
    },
    /** Caixa alinhada: u0..u1 ao longo da fachada, y0..y1, o0..o1 de profundidade. */
    caixa(u0, u1, y0, y1, o0, o1, classificar) {
      const [ua, ub] = caixaOrdenada(u0, u1);
      const [ya, yb] = caixaOrdenada(y0, y1);
      const [oa, ob] = caixaOrdenada(o0, o1);
      const geo = new THREE.BoxGeometry(ub - ua, yb - ya, ob - oa);
      geo.translate((ua + ub) / 2, (ya + yb) / 2, -(oa + ob) / 2);
      preparar(geo, classificar);
    },
    /** Extrusão de um contorno (u, y) através da profundidade o0..o1. */
    frente(shape, o0, o1, classificar, segmentos = 24) {
      const geo = new THREE.ExtrudeGeometry(shape, { depth: o1 - o0, bevelEnabled: false, curveSegments: segmentos });
      geo.translate(0, 0, -o1);
      preparar(geo, classificar);
    },
    /** Extrusão de um perfil (x = -o, y) ao longo da fachada de u0 a u1. */
    lateral(shape, u0, u1, classificar, segmentos = 24) {
      const geo = new THREE.ExtrudeGeometry(shape, { depth: u1 - u0, bevelEnabled: false, curveSegments: segmentos });
      geo.rotateY(-Math.PI / 2);
      geo.translate(u1, 0, 0);
      preparar(geo, classificar);
    },
    geometria() {
      const geo = mergeGeometries(partes);
      for (const p of partes) p.dispose();
      partes.length = 0;
      geo.computeBoundingSphere();
      return geo;
    },
  };
}
