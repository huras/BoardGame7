import * as THREE from "three";

/** Sorteio determinístico: o modelo sai igual em todo carregamento. */
export function criarSorteio(semente) {
  let s = semente >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function potencia(v, exp) {
  return Math.sign(v) * Math.abs(v) ** (2 / exp);
}

/**
 * Anel em volta do eixo Y. Ângulo 0 aponta para a frente (+Z).
 * @param {{
 *   y: number, rx: number, zf: number, zb?: number,
 *   cx?: number, cz?: number, inclX?: number, inclZ?: number, curva?: number,
 *   curvaTras?: number, sulcoTras?: { profundidade: number, largura: number },
 * }} s zf/zb: raio para a frente e para trás; inclX/inclZ: inclinação do corte;
 *   curva: quanto o meio do anel desce em relação às laterais (curvaTras só atrás);
 *   sulcoTras: vinco vertical no meio das costas
 * @param {number} lados
 * @param {number} exp 2 = elipse, acima disso fica mais quadrado
 */
export function anelY(s, lados, exp = 2.25) {
  const {
    y, rx, zf, zb = zf, cx = 0, cz = 0,
    inclX = 0, inclZ = 0, curva = 0, curvaTras = 0, sulcoTras = null,
  } = s;
  const pontos = [];
  for (let k = 0; k < lados; k += 1) {
    const ang = ((k + 0.5) / lados) * Math.PI * 2;
    const dx = potencia(Math.sin(ang), exp) * rx;
    const cos = potencia(Math.cos(ang), exp);
    let dz = cos * (cos > 0 ? zf : zb);
    const meio = 1 - (dx / rx) ** 2;
    let queda = curva * meio;
    if (cos < 0) {
      queda += curvaTras * meio * -cos;
      if (sulcoTras) {
        dz += sulcoTras.profundidade * Math.max(0, 1 - Math.abs(dx) / sulcoTras.largura);
      }
    }
    pontos.push(
      new THREE.Vector3(cx + dx, y + dx * inclX + dz * inclZ - queda, cz + dz),
    );
  }
  return pontos;
}

/**
 * Lança um raio sobre a geometria a partir do plano z = 0 deslocado contra a direção.
 * @returns {{ ponto: THREE.Vector3, normal: THREE.Vector3 } | null}
 */
export function pousarNaSuperficie(geo, x, y, direcao) {
  const material = new THREE.MeshBasicMaterial();
  const alvo = new THREE.Mesh(geo, material);
  const origem = new THREE.Vector3(x, y, 0).addScaledVector(direcao, -1);
  const [toque] = new THREE.Raycaster(origem, direcao.clone().normalize()).intersectObject(
    alvo,
    false,
  );
  material.dispose();
  if (!toque) return null;
  return { ponto: toque.point.clone(), normal: toque.face.normal.clone() };
}

function centroDe(anel) {
  const c = new THREE.Vector3();
  for (const p of anel) c.add(p);
  return c.divideScalar(anel.length);
}

/**
 * Liga anéis consecutivos em uma malha facetada, com leve variação de tom por face.
 * @param {THREE.Vector3[][]} aneis
 * @param {{
 *   cor: THREE.Color, sorteio: () => number,
 *   variacao?: number, tampas?: boolean, fios?: { listras: number },
 * }} opcoes
 *   fios: grava as coordenadas de fio (atributo `fio`: x = em volta do anel em listras inteiras,
 *   y = 0 no primeiro anel e 1 no último, z = semente da peça) e a direção do fio
 *   (atributo `tangenteFio`, de um anel para o seguinte), usadas pelo material de cabelo
 */
export function malhaDeAneis(aneis, opcoes) {
  const { cor, sorteio, variacao = 0.05, tampas = true, fios = null } = opcoes;
  const pos = [];
  const cores = [];
  const coordFio = [];
  const tangentes = [];
  const tom = new THREE.Color();
  const ultimoAnel = aneis.length - 1;
  const lados = aneis[0].length;
  const semente = fios ? sementeDaPeca(aneis[0][0]) : 0;
  const direcoes = fios ? direcoesDosAneis(aneis) : null;

  /** Vértice no anel i, posição k (k pode passar de `lados` para fechar a costura). */
  const vertice = (p, i, k, kDirecao = k) => {
    pos.push(p.x, p.y, p.z);
    cores.push(tom.r, tom.g, tom.b);
    if (!fios) return;
    coordFio.push((k / lados) * fios.listras, i / ultimoAnel, semente);
    const t = direcoes[i][kDirecao % lados];
    tangentes.push(t.x, t.y, t.z);
  };
  const sortearTom = () => {
    tom.copy(cor).multiplyScalar(1 + (sorteio() - 0.5) * 2 * variacao);
  };

  for (let i = 0; i < ultimoAnel; i += 1) {
    const cima = aneis[i];
    const baixo = aneis[i + 1];
    for (let k = 0; k < lados; k += 1) {
      const p = (k + 1) % lados;
      sortearTom();
      vertice(cima[k], i, k);
      vertice(baixo[k], i + 1, k);
      vertice(cima[p], i, k + 1);
      vertice(cima[p], i, k + 1);
      vertice(baixo[k], i + 1, k);
      vertice(baixo[p], i + 1, k + 1);
    }
  }

  if (tampas) {
    const primeiro = aneis[0];
    const ultimo = aneis[ultimoAnel];
    const c0 = centroDe(primeiro);
    const c1 = centroDe(ultimo);
    sortearTom();
    for (let k = 0; k < lados; k += 1) {
      const p = (k + 1) % lados;
      vertice(c0, 0, k + 0.5, k);
      vertice(primeiro[k], 0, k);
      vertice(primeiro[p], 0, k + 1);
      vertice(c1, ultimoAnel, k + 0.5, k);
      vertice(ultimo[p], ultimoAnel, k + 1);
      vertice(ultimo[k], ultimoAnel, k);
    }
  }

  const extras = fios ? [{ dados: coordFio, tamanho: 3 }, { dados: tangentes, tamanho: 3 }] : [];
  orientarParaFora(pos, [{ dados: cores, tamanho: 3 }, ...extras]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(cores, 3));
  if (fios) {
    geo.setAttribute("fio", new THREE.Float32BufferAttribute(coordFio, 3));
    geo.setAttribute("tangenteFio", new THREE.Float32BufferAttribute(tangentes, 3));
  }
  geo.computeVertexNormals();
  return geo;
}

/** Semente estável por peça (sem gastar o sorteio, para os penteados não mudarem). */
function sementeDaPeca(p) {
  const s = Math.sin(p.x * 127.1 + p.y * 311.7 + p.z * 74.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Direção de cada vértice para o anel seguinte (diferença central). */
function direcoesDosAneis(aneis) {
  const ultimo = aneis.length - 1;
  return aneis.map((anel, i) =>
    anel.map((_, k) => {
      const d = aneis[Math.min(ultimo, i + 1)][k].clone().sub(aneis[Math.max(0, i - 1)][k]);
      return d.lengthSq() > 1e-14 ? d.normalize() : new THREE.Vector3(0, -1, 0);
    }),
  );
}

/**
 * Versão lisa de uma malha facetada: cada vértice recebe a média das normais das faces
 * que o tocam (exceto dobras mais fechadas que `anguloDobra`) e a média das cores,
 * para o tom variar em degradê em vez de em retalhos.
 * @param {THREE.BufferGeometry} geoFacetada
 * @param {number} [anguloDobra] em radianos
 */
export function suavizarGeometria(geoFacetada, anguloDobra = Math.PI / 3) {
  const geo = geoFacetada.index ? geoFacetada.toNonIndexed() : geoFacetada.clone();
  const pos = geo.attributes.position;
  const cor = geo.attributes.color;
  const total = pos.count;

  const normaisFace = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let i = 0; i < total; i += 3) {
    a.fromBufferAttribute(pos, i);
    b.fromBufferAttribute(pos, i + 1);
    c.fromBufferAttribute(pos, i + 2);
    normaisFace.push(b.sub(a).cross(c.sub(a)).clone());
  }

  const grupos = new Map();
  for (let i = 0; i < total; i += 1) {
    const chave = `${Math.round(pos.getX(i) * 1e4)},${Math.round(pos.getY(i) * 1e4)},${Math.round(pos.getZ(i) * 1e4)}`;
    if (!grupos.has(chave)) grupos.set(chave, []);
    grupos.get(chave).push(i);
  }

  const limite = Math.cos(anguloDobra);
  const normais = new Float32Array(total * 3);
  const cores = cor ? new Float32Array(total * 3) : null;
  const soma = new THREE.Vector3();
  const propria = new THREE.Vector3();
  const outra = new THREE.Vector3();
  for (const vertices of grupos.values()) {
    let r = 0;
    let g = 0;
    let bl = 0;
    if (cor) {
      for (const v of vertices) {
        r += cor.getX(v);
        g += cor.getY(v);
        bl += cor.getZ(v);
      }
    }
    for (const v of vertices) {
      propria.copy(normaisFace[Math.floor(v / 3)]).normalize();
      soma.set(0, 0, 0);
      for (const w of vertices) {
        const n = normaisFace[Math.floor(w / 3)];
        if (outra.copy(n).normalize().dot(propria) >= limite) soma.add(n);
      }
      if (soma.lengthSq() < 1e-20) soma.copy(propria);
      soma.normalize();
      normais.set([soma.x, soma.y, soma.z], v * 3);
      if (cores) cores.set([r / vertices.length, g / vertices.length, bl / vertices.length], v * 3);
    }
  }
  geo.setAttribute("normal", new THREE.BufferAttribute(normais, 3));
  if (cores) geo.setAttribute("color", new THREE.BufferAttribute(cores, 3));
  return geo;
}

/**
 * Volume com sinal negativo indica faces viradas para dentro (peças espelhadas).
 * @param {number[]} pos
 * @param {{ dados: number[], tamanho: number }[]} [junto] atributos por vértice trocados junto com a posição
 */
function orientarParaFora(pos, junto = []) {
  let volume = 0;
  const ox = pos[0];
  const oy = pos[1];
  const oz = pos[2];
  for (let i = 0; i < pos.length; i += 9) {
    const ax = pos[i] - ox;
    const ay = pos[i + 1] - oy;
    const az = pos[i + 2] - oz;
    const bx = pos[i + 3] - ox;
    const by = pos[i + 4] - oy;
    const bz = pos[i + 5] - oz;
    const cx = pos[i + 6] - ox;
    const cy = pos[i + 7] - oy;
    const cz = pos[i + 8] - oz;
    volume +=
      ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
  }
  if (volume >= 0) return;
  for (const { dados, tamanho } of [{ dados: pos, tamanho: 3 }, ...junto]) {
    for (let i = 0; i < dados.length; i += tamanho * 3) {
      for (let j = 0; j < tamanho; j += 1) {
        const v = dados[i + tamanho + j];
        dados[i + tamanho + j] = dados[i + 2 * tamanho + j];
        dados[i + 2 * tamanho + j] = v;
      }
    }
  }
}

/** Esfera facetada usada nas juntas. */
export function aneisEsfera(raio, { lados = 10, faixas = 6, ex = 1, ey = 1, ez = 1 } = {}) {
  const aneis = [];
  for (let i = 0; i <= faixas; i += 1) {
    const phi = 0.22 + (i / faixas) * (Math.PI - 0.44);
    const r = Math.sin(phi) * raio;
    aneis.push(
      anelY({ y: Math.cos(phi) * raio * ey, rx: r * ex, zf: r * ez }, lados, 2),
    );
  }
  return aneis;
}
