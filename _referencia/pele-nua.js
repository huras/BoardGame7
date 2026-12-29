import * as THREE from "three";

/**
 * Distância (m) da pele até a roupa para a pele contar como coberta, e o tamanho da célula
 * da grade de busca (igual à distância, para olhar só as 27 células vizinhas).
 */
const DISTANCIA_COBERTA = 0.03;
/**
 * Sombra laranja que o artista pintou na beira da roupa: pele com verde/vermelho abaixo de
 * razaoMax começa a contar como borda (toda em razaoMin), repintada nos triângulos a menos de
 * `distancia` m da roupa e até `alcance` px em volta deles.
 */
const BORDA_LARANJA = { razaoMin: 0.68, razaoMax: 0.8, distancia: 0.07, alcance: 24 };
/** Limites do sombreado largo do original aplicado sobre a cor repintada. */
const SOMBRA = { min: 0.96, max: 1.06 };
/** Aréola e mamilo em metros, cores relativas ao tom da pele em volta. */
const AREOLA = { inclinacao: 0.25, raio: 0.017, mamilo: 0.0055, cor: [0.93, 0.7, 0.68], corMamilo: [0.86, 0.6, 0.58] };

/**
 * Textura da pele sem a roupa: a parte da pele que ficava debaixo das peças (achada pela
 * proximidade das malhas da roupa na pose atual) é repintada por pull-push a partir da pele
 * visível, guardando o sombreado largo do original; depois pinta aréolas na ponta dos seios.
 * @param {{
 *   malhaPele: THREE.SkinnedMesh,
 *   roupa: { malha: THREE.SkinnedMesh, triangulos: number[] }[],
 *   seios: THREE.Bone[],
 *   frente: THREE.Vector3,
 * }} opcoes frente: direção para onde o corpo olha, no mundo
 * @returns {THREE.Texture}
 */
export function criarTexturaPeleNua({ malhaPele, roupa, seios, frente }) {
  const original = malhaPele.material.map;
  const img = original.image;
  const L = img.width;
  const A = img.height;
  const tela = document.createElement("canvas");
  tela.width = L;
  tela.height = A;
  const ctx = tela.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const base = ctx.getImageData(0, 0, L, A);

  const posPele = posicoesNoMundo(malhaPele);
  const cobertos = verticesCobertos(posPele, roupa);
  const geo = malhaPele.geometry;
  const uv = geo.attributes.uv;
  const indice = geo.index ? [...geo.index.array] : Array.from({ length: uv.count }, (_, i) => i);
  const paraPixel = (i) => [uv.getX(i) * L, (original.flipY ? 1 - uv.getY(i) : uv.getY(i)) * A];

  const ilhas = rasterizar(L, A, indice, paraPixel, () => true, 0);
  const coberta = rasterizar(L, A, indice, paraPixel, (a, b, c) => cobertos[a] + cobertos[b] + cobertos[c] >= 2, 3);
  const suave = rasterizar(L, A, indice, paraPixel, (a, b, c) => cobertos[a] + cobertos[b] + cobertos[c] >= 2, 10);
  const pertos = verticesCobertos(posPele, roupa, BORDA_LARANJA.distancia);
  const faixa = rasterizar(L, A, indice, paraPixel, (a, b, c) => pertos[a] + pertos[b] + pertos[c] >= 1, BORDA_LARANJA.alcance);

  const n = L * A;
  const cor = new Float32Array(n * 3);
  const peso = new Float32Array(n);
  /** Quanto o pixel é da sombra laranja pintada na beira da roupa (0 = pele clara). */
  const laranja = new Float32Array(n);
  const px = base.data;
  for (let i = 0; i < n; i += 1) {
    const r = px[i * 4] / 255;
    const g = px[i * 4 + 1] / 255;
    const b = px[i * 4 + 2] / 255;
    cor[i * 3] = r;
    cor[i * 3 + 1] = g;
    cor[i * 3 + 2] = b;
    const parecePele = r > g && g > b && r > 0.55 && r - b > 0.12;
    if (parecePele) {
      laranja[i] = 1 - THREE.MathUtils.smoothstep(g / r, BORDA_LARANJA.razaoMin, BORDA_LARANJA.razaoMax);
    }
    peso[i] = parecePele ? (ilhas[i] / 255) * (1 - coberta[i] / 255) * (1 - laranja[i]) ** 2 : 0;
  }
  const preenchida = puxarEmpurrar(cor, peso, L, A);

  // Sombreado largo do original (sem as linhas finas da roupa pintada) sobre a cor preenchida.
  const lumaOriginal = borrarLuma(px, L, A, 9);
  const lumaPreenchida = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    lumaPreenchida[i] = 0.3 * preenchida[i * 3] + 0.59 * preenchida[i * 3 + 1] + 0.11 * preenchida[i * 3 + 2];
  }
  for (let i = 0; i < n; i += 1) {
    const a = Math.max(suave[i] / 255, (faixa[i] / 255) * laranja[i]) * (ilhas[i] / 255);
    if (a <= 0) continue;
    const sombra = THREE.MathUtils.clamp(lumaOriginal[i] / Math.max(1e-3, lumaPreenchida[i]), SOMBRA.min, SOMBRA.max);
    for (let k = 0; k < 3; k += 1) {
      const novo = Math.min(1, preenchida[i * 3 + k] * sombra);
      px[i * 4 + k] = Math.round((cor[i * 3 + k] * (1 - a) + novo * a) * 255);
    }
  }
  ctx.putImageData(base, 0, 0);

  /**
   * O bico fica à frente do centro do seio, puxado um pouco para cima: a pele modelada acaba
   * na beira do antigo bojo, e a aréola tem que caber inteira nela.
   */
  const rumoBico = frente.clone().setY(0).normalize().add(new THREE.Vector3(0, AREOLA.inclinacao, 0)).normalize();
  for (const osso of seios) pintarAreola(ctx, malhaPele, posPele, osso, rumoBico, indice, paraPixel, preenchida, L);

  const textura = new THREE.CanvasTexture(tela);
  textura.colorSpace = original.colorSpace;
  textura.flipY = original.flipY;
  textura.wrapS = original.wrapS;
  textura.wrapT = original.wrapT;
  textura.anisotropy = original.anisotropy;
  return textura;
}

/**
 * Cor (linear) para cada vértice de `malha` usado em `vertices`: média, pesada pela distância,
 * da textura `textura` nos vértices da pele mais próximos que tenham cor de pele.
 * Vértices sem pele por perto ficam com a média de toda a pele clara.
 * @returns {Float32Array | null} RGB por vértice da malha, ou null se não achar pele nenhuma
 */
export function coresDaPeleProxima(malhaPele, textura, malha, vertices) {
  const img = textura.image;
  const L = img.width;
  const A = img.height;
  const tela = document.createElement("canvas");
  tela.width = L;
  tela.height = A;
  const ctx = tela.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const px = ctx.getImageData(0, 0, L, A).data;
  const uv = malhaPele.geometry.attributes.uv;
  const posPele = posicoesNoMundo(malhaPele);
  const celula = 0.04;
  const grade = new Map();
  const chave = (x, y, z) => `${x},${y},${z}`;
  const corPele = [];
  for (let i = 0; i < uv.count; i += 1) {
    const u = uv.getX(i) - Math.floor(uv.getX(i));
    const v = uv.getY(i) - Math.floor(uv.getY(i));
    const x = Math.min(L - 1, Math.floor(u * L));
    const y = Math.min(A - 1, Math.floor((textura.flipY ? 1 - v : v) * A));
    const acc = [0, 0, 0];
    let n = 0;
    for (let dy = -3; dy <= 3; dy += 1) {
      for (let dx = -3; dx <= 3; dx += 1) {
        const p = (THREE.MathUtils.clamp(y + dy, 0, A - 1) * L + THREE.MathUtils.clamp(x + dx, 0, L - 1)) * 4;
        const [r, g, b] = [px[p] / 255, px[p + 1] / 255, px[p + 2] / 255];
        if (!(r > g && g > b && r > 0.55 && r - b > 0.12 && g / r >= BORDA_LARANJA.razaoMax)) continue;
        acc[0] += r;
        acc[1] += g;
        acc[2] += b;
        n += 1;
      }
    }
    if (n < 4) continue;
    corPele[i] = new THREE.Color().setRGB(acc[0] / n, acc[1] / n, acc[2] / n, THREE.SRGBColorSpace);
    const k = chave(
      Math.floor(posPele[i * 3] / celula),
      Math.floor(posPele[i * 3 + 1] / celula),
      Math.floor(posPele[i * 3 + 2] / celula),
    );
    if (!grade.has(k)) grade.set(k, []);
    grade.get(k).push(i);
  }
  if (!grade.size) return null;
  const amostras = corPele.filter(Boolean);
  const geral = new THREE.Color(
    amostras.reduce((s, c) => s + c.r, 0) / amostras.length,
    amostras.reduce((s, c) => s + c.g, 0) / amostras.length,
    amostras.reduce((s, c) => s + c.b, 0) / amostras.length,
  );

  const pos = posicoesNoMundo(malha);
  const saida = new Float32Array(malha.geometry.attributes.position.count * 3);
  const media = new THREE.Color();
  for (const i of new Set(vertices)) {
    const x = pos[i * 3];
    const y = pos[i * 3 + 1];
    const z = pos[i * 3 + 2];
    const candidatos = [];
    for (let raio = 1; raio <= 5 && candidatos.length < 6; raio += 1) {
      candidatos.length = 0;
      const cx = Math.floor(x / celula);
      const cy = Math.floor(y / celula);
      const cz = Math.floor(z / celula);
      for (let dx = -raio; dx <= raio; dx += 1) {
        for (let dy = -raio; dy <= raio; dy += 1) {
          for (let dz = -raio; dz <= raio; dz += 1) {
            for (const j of grade.get(chave(cx + dx, cy + dy, cz + dz)) ?? []) {
              const d = Math.hypot(posPele[j * 3] - x, posPele[j * 3 + 1] - y, posPele[j * 3 + 2] - z);
              candidatos.push([d, j]);
            }
          }
        }
      }
    }
    candidatos.sort((a, b) => a[0] - b[0]);
    media.setRGB(0, 0, 0);
    let soma = 0;
    for (const [d, j] of candidatos.slice(0, 6)) {
      const w = 1 / Math.max(0.005, d);
      media.r += corPele[j].r * w;
      media.g += corPele[j].g * w;
      media.b += corPele[j].b * w;
      soma += w;
    }
    if (soma > 0) saida.set([media.r / soma, media.g / soma, media.b / soma], i * 3);
    else saida.set([geral.r, geral.g, geral.b], i * 3);
  }
  return saida;
}

/** Posição de mundo de cada vértice já com o skinning da pose atual. */
export function posicoesNoMundo(malha) {
  malha.updateMatrixWorld(true);
  malha.skeleton.update();
  const total = malha.geometry.attributes.position.count;
  const saida = new Float32Array(total * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < total; i += 1) {
    malha.getVertexPosition(i, v);
    v.applyMatrix4(malha.matrixWorld);
    saida.set([v.x, v.y, v.z], i * 3);
  }
  return saida;
}

/** 1 para cada vértice da pele a menos de `distancia` de algum vértice da roupa. */
export function verticesCobertos(posPele, roupa, distancia = DISTANCIA_COBERTA) {
  const celula = distancia;
  const grade = new Map();
  const chave = (x, y, z) => `${x},${y},${z}`;
  const v = new THREE.Vector3();
  for (const { malha, triangulos } of roupa) {
    malha.updateMatrixWorld(true);
    for (const i of new Set(triangulos)) {
      malha.getVertexPosition(i, v);
      v.applyMatrix4(malha.matrixWorld);
      const k = chave(Math.floor(v.x / celula), Math.floor(v.y / celula), Math.floor(v.z / celula));
      if (!grade.has(k)) grade.set(k, []);
      grade.get(k).push(v.x, v.y, v.z);
    }
  }
  const total = posPele.length / 3;
  const cobertos = new Uint8Array(total);
  const limite2 = distancia * distancia;
  for (let i = 0; i < total; i += 1) {
    const x = posPele[i * 3];
    const y = posPele[i * 3 + 1];
    const z = posPele[i * 3 + 2];
    const cx = Math.floor(x / celula);
    const cy = Math.floor(y / celula);
    const cz = Math.floor(z / celula);
    busca: for (let dx = -1; dx <= 1; dx += 1) {
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dz = -1; dz <= 1; dz += 1) {
          const lista = grade.get(chave(cx + dx, cy + dy, cz + dz));
          if (!lista) continue;
          for (let j = 0; j < lista.length; j += 3) {
            const ex = lista[j] - x;
            const ey = lista[j + 1] - y;
            const ez = lista[j + 2] - z;
            if (ex * ex + ey * ey + ez * ez < limite2) {
              cobertos[i] = 1;
              break busca;
            }
          }
        }
      }
    }
  }
  return cobertos;
}

/** Máscara (0..255) dos triângulos aceitos no espaço UV, com borda esfumada de `borrao` px. */
function rasterizar(L, A, indice, paraPixel, aceitar, borrao) {
  const tela = document.createElement("canvas");
  tela.width = L;
  tela.height = A;
  const ctx = tela.getContext("2d", { willReadFrequently: true });
  ctx.fillStyle = "#fff";
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 1.5;
  // Um caminho por triângulo: UVs espelhadas se sobrepõem com giro oposto e se anulariam num caminho só.
  for (let t = 0; t < indice.length; t += 3) {
    const [a, b, c] = [indice[t], indice[t + 1], indice[t + 2]];
    if (!aceitar(a, b, c)) continue;
    const pa = paraPixel(a);
    const pb = paraPixel(b);
    const pc = paraPixel(c);
    ctx.beginPath();
    ctx.moveTo(pa[0], pa[1]);
    ctx.lineTo(pb[0], pb[1]);
    ctx.lineTo(pc[0], pc[1]);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  if (borrao > 0) {
    const copia = document.createElement("canvas");
    copia.width = L;
    copia.height = A;
    const c2 = copia.getContext("2d", { willReadFrequently: true });
    c2.filter = `blur(${borrao}px)`;
    c2.drawImage(tela, 0, 0);
    // Borrar espalha para fora e para dentro; reforça para a máscara cobrir a área toda.
    c2.filter = "none";
    c2.globalCompositeOperation = "lighter";
    c2.drawImage(copia, 0, 0);
    return canalVermelho(c2, L, A);
  }
  return canalVermelho(ctx, L, A);
}

function canalVermelho(ctx, L, A) {
  const d = ctx.getImageData(0, 0, L, A).data;
  const saida = new Uint8ClampedArray(L * A);
  for (let i = 0; i < saida.length; i += 1) saida[i] = d[i * 4];
  return saida;
}

/** Luma borrada (canvas blur) para guardar só o sombreado largo. */
function borrarLuma(px, L, A, raio) {
  const tela = document.createElement("canvas");
  tela.width = L;
  tela.height = A;
  const ctx = tela.getContext("2d", { willReadFrequently: true });
  const dados = new ImageData(new Uint8ClampedArray(px), L, A);
  ctx.putImageData(dados, 0, 0);
  const copia = document.createElement("canvas");
  copia.width = L;
  copia.height = A;
  const c2 = copia.getContext("2d", { willReadFrequently: true });
  c2.filter = `blur(${raio}px)`;
  c2.drawImage(tela, 0, 0);
  const d = c2.getImageData(0, 0, L, A).data;
  const saida = new Float32Array(L * A);
  for (let i = 0; i < saida.length; i += 1) {
    saida[i] = (0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2]) / 255;
  }
  return saida;
}

/**
 * Pull-push: média ponderada em pirâmide (só pixels de peso > 0 contam) e volta preenchendo
 * os buracos com o nível mais grosso amostrado bilinear. Devolve cor RGB para todos os pixels.
 */
function puxarEmpurrar(cor, peso, L, A) {
  const niveis = [{ cor, peso, L, A }];
  while (niveis.at(-1).L > 1 || niveis.at(-1).A > 1) {
    const f = niveis.at(-1);
    const l2 = Math.max(1, f.L >> 1);
    const a2 = Math.max(1, f.A >> 1);
    const c2 = new Float32Array(l2 * a2 * 3);
    const p2 = new Float32Array(l2 * a2);
    for (let y = 0; y < a2; y += 1) {
      for (let x = 0; x < l2; x += 1) {
        let s = 0;
        const acc = [0, 0, 0];
        for (let dy = 0; dy < 2; dy += 1) {
          for (let dx = 0; dx < 2; dx += 1) {
            const fx = Math.min(f.L - 1, x * 2 + dx);
            const fy = Math.min(f.A - 1, y * 2 + dy);
            const i = fy * f.L + fx;
            const w = f.peso[i];
            s += w;
            acc[0] += f.cor[i * 3] * w;
            acc[1] += f.cor[i * 3 + 1] * w;
            acc[2] += f.cor[i * 3 + 2] * w;
          }
        }
        const j = y * l2 + x;
        if (s > 0) {
          c2[j * 3] = acc[0] / s;
          c2[j * 3 + 1] = acc[1] / s;
          c2[j * 3 + 2] = acc[2] / s;
        }
        p2[j] = Math.min(1, s);
      }
    }
    niveis.push({ cor: c2, peso: p2, L: l2, A: a2 });
  }
  for (let k = niveis.length - 2; k >= 0; k -= 1) {
    const f = niveis[k];
    const g = niveis[k + 1];
    const saida = new Float32Array(f.cor.length);
    for (let y = 0; y < f.A; y += 1) {
      for (let x = 0; x < f.L; x += 1) {
        const i = y * f.L + x;
        const gx = Math.min(g.L - 1, Math.max(0, (x + 0.5) / 2 - 0.5));
        const gy = Math.min(g.A - 1, Math.max(0, (y + 0.5) / 2 - 0.5));
        const x0 = Math.floor(gx);
        const y0 = Math.floor(gy);
        const x1 = Math.min(g.L - 1, x0 + 1);
        const y1 = Math.min(g.A - 1, y0 + 1);
        const tx = gx - x0;
        const ty = gy - y0;
        const w = f.peso[i];
        for (let c = 0; c < 3; c += 1) {
          const grosso =
            (g.cor[(y0 * g.L + x0) * 3 + c] * (1 - tx) + g.cor[(y0 * g.L + x1) * 3 + c] * tx) * (1 - ty) +
            (g.cor[(y1 * g.L + x0) * 3 + c] * (1 - tx) + g.cor[(y1 * g.L + x1) * 3 + c] * tx) * ty;
          saida[i * 3 + c] = f.cor[i * 3 + c] * w + grosso * (1 - w);
        }
      }
    }
    f.cor = saida;
  }
  return niveis[0].cor;
}

/**
 * Aréola no bico: o vértice mais avançado na direção `rumo` entre os que o osso do seio move,
 * com o raio convertido para pixels pela densidade de UV dos triângulos em volta.
 */
function pintarAreola(ctx, malha, pos, osso, rumo, indice, paraPixel, preenchida, L) {
  const geo = malha.geometry;
  const si = geo.attributes.skinIndex;
  const sw = geo.attributes.skinWeight;
  const indiceOsso = malha.skeleton.bones.indexOf(osso);
  if (indiceOsso < 0) return;
  const centro = new THREE.Vector3();
  osso.getWorldPosition(centro);
  let ponta = -1;
  let maior = -Infinity;
  for (let i = 0; i < si.count; i += 1) {
    let w = 0;
    for (let k = 0; k < 4; k += 1) if (si.getComponent(i, k) === indiceOsso) w += sw.getComponent(i, k);
    if (w < 0.5) continue;
    const d =
      (pos[i * 3] - centro.x) * rumo.x + (pos[i * 3 + 1] - centro.y) * rumo.y + (pos[i * 3 + 2] - centro.z) * rumo.z;
    if (d > maior) {
      maior = d;
      ponta = i;
    }
  }
  if (ponta < 0) return;

  let areaUv = 0;
  let areaMundo = 0;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let t = 0; t < indice.length; t += 3) {
    const tri = [indice[t], indice[t + 1], indice[t + 2]];
    if (!tri.includes(ponta)) continue;
    const [p0, p1, p2] = tri.map(paraPixel);
    areaUv += Math.abs((p1[0] - p0[0]) * (p2[1] - p0[1]) - (p2[0] - p0[0]) * (p1[1] - p0[1])) / 2;
    a.fromArray(pos, tri[0] * 3);
    b.fromArray(pos, tri[1] * 3);
    c.fromArray(pos, tri[2] * 3);
    areaMundo += b.sub(a).cross(c.sub(a)).length() / 2;
  }
  if (areaMundo <= 0) return;
  const pxPorMetro = Math.sqrt(areaUv / areaMundo);
  const [x, y] = paraPixel(ponta);
  const j = Math.min(preenchida.length / 3 - 1, Math.round(y) * L + Math.round(x));
  const pele = [preenchida[j * 3], preenchida[j * 3 + 1], preenchida[j * 3 + 2]];
  const rgba = (mult, alfa) =>
    `rgba(${pele.map((v, k) => Math.round(Math.min(1, v * mult[k]) * 255)).join(",")},${alfa})`;

  const raio = AREOLA.raio * pxPorMetro;
  const grad = ctx.createRadialGradient(x, y, 0, x, y, raio);
  grad.addColorStop(0, rgba(AREOLA.cor, 1));
  grad.addColorStop(0.7, rgba(AREOLA.cor, 0.9));
  grad.addColorStop(1, rgba(AREOLA.cor, 0));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, raio, 0, Math.PI * 2);
  ctx.fill();

  const raioMamilo = AREOLA.mamilo * pxPorMetro;
  const gradMamilo = ctx.createRadialGradient(x, y, 0, x, y, raioMamilo);
  gradMamilo.addColorStop(0, rgba(AREOLA.corMamilo, 1));
  gradMamilo.addColorStop(0.6, rgba(AREOLA.corMamilo, 0.85));
  gradMamilo.addColorStop(1, rgba(AREOLA.corMamilo, 0));
  ctx.fillStyle = gradMamilo;
  ctx.beginPath();
  ctx.arc(x, y, raioMamilo, 0, Math.PI * 2);
  ctx.fill();
}
