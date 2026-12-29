import * as THREE from "three";
import { criarSorteio } from "../../../manequim-lowpoly/geometria.js";

/**
 * Materiais de rocha da caverna. A rocha é deslocada por ruído (sem UV que preste), então a textura
 * vem por projeção triplanar no mundo. As trincas brilham pelo atributo `calor` de cada vértice
 * (1 rente à lava, 0 longe dela) e pulsam devagar.
 */

const LADO = 512;

function criarCanvas() {
  const canvas = document.createElement("canvas");
  canvas.width = LADO;
  canvas.height = LADO;
  return { canvas, ctx: canvas.getContext("2d") };
}

/** Desenha nas cópias que atravessam a borda: a textura repete sem emenda. */
function envolvendo(x, y, alcance, fn) {
  for (const dx of [-LADO, 0, LADO]) {
    for (const dy of [-LADO, 0, LADO]) {
      const px = x + dx;
      const py = y + dy;
      if (px + alcance < 0 || px - alcance > LADO || py + alcance < 0 || py - alcance > LADO) continue;
      fn(px, py);
    }
  }
}

function manchas(ctx, sorteio, quantidade, [r0, r1], cor, [a0, a1]) {
  for (let i = 0; i < quantidade; i += 1) {
    const r = r0 + sorteio() * (r1 - r0);
    const a = a0 + sorteio() * (a1 - a0);
    envolvendo(sorteio() * LADO, sorteio() * LADO, r, (x, y) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${cor},${a})`);
      g.addColorStop(1, `rgba(${cor},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    });
  }
}

/** Passeios aleatórios que se ramificam: trincas escuras (rocha) ou brilhantes (máscara de calor). */
function trincas(ctx, sorteio, quantidade, estilo, largura) {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const passear = (x, y, ang, passos, l) => {
    const pontos = [[x, y]];
    for (let p = 0; p < passos; p += 1) {
      ang += (sorteio() - 0.5) * 0.9;
      x += Math.cos(ang) * 7;
      y += Math.sin(ang) * 7;
      pontos.push([x, y]);
      if (l > 0.6 && sorteio() < 0.06) passear(x, y, ang + (sorteio() < 0.5 ? -1 : 1) * (0.6 + sorteio()), passos - p, l * 0.6);
    }
    ctx.lineWidth = l;
    for (const dx of [-LADO, 0, LADO]) {
      for (const dy of [-LADO, 0, LADO]) {
        ctx.beginPath();
        pontos.forEach(([px, py], i) => (i ? ctx.lineTo(px + dx, py + dy) : ctx.moveTo(px + dx, py + dy)));
        ctx.stroke();
      }
    }
  };
  for (let i = 0; i < quantidade; i += 1) {
    ctx.strokeStyle = estilo(sorteio);
    passear(sorteio() * LADO, sorteio() * LADO, sorteio() * Math.PI * 2, 14 + Math.floor(sorteio() * 26), largura * (0.6 + sorteio() * 0.8));
  }
}

function textura(canvas, cor) {
  const t = new THREE.CanvasTexture(canvas);
  if (cor) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

function canvasBasalto(sorteio, base) {
  const { canvas, ctx } = criarCanvas();
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, LADO, LADO);
  manchas(ctx, sorteio, 60, [30, 140], "0,0,0", [0.08, 0.22]);
  manchas(ctx, sorteio, 40, [20, 90], "120,96,80", [0.04, 0.1]);
  for (let i = 0; i < 14000; i += 1) {
    const v = sorteio();
    ctx.fillStyle = v < 0.5 ? `rgba(0,0,0,${0.15 + v * 0.3})` : `rgba(170,150,135,${(v - 0.5) * 0.18})`;
    ctx.fillRect(sorteio() * LADO, sorteio() * LADO, 1 + sorteio() * 2, 1 + sorteio() * 2);
  }
  trincas(ctx, sorteio, 22, (s) => `rgba(8,6,5,${0.4 + s() * 0.4})`, 2.2);
  return canvas;
}

function canvasCalor(sorteio) {
  const { canvas, ctx } = criarCanvas();
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, LADO, LADO);
  ctx.filter = "blur(1.5px)";
  trincas(ctx, sorteio, 16, (s) => `rgba(255,255,255,${0.55 + s() * 0.45})`, 2.6);
  ctx.filter = "none";
  trincas(ctx, sorteio, 10, () => "rgba(255,255,255,0.9)", 1.1);
  return canvas;
}

const VERTEX_DECLARACOES = /* glsl */ `
  attribute float calor;
  varying float vCalor;
  varying vec3 vPosMundo;
  varying vec3 vNormalMundo;
`;

const VERTEX_MUNDO = /* glsl */ `
  vec4 posTri = vec4(transformed, 1.0);
  vec3 normalTri = objectNormal;
  #ifdef USE_INSTANCING
    posTri = instanceMatrix * posTri;
    normalTri = mat3(instanceMatrix) * normalTri;
  #endif
  posTri = modelMatrix * posTri;
  vPosMundo = posTri.xyz;
  vNormalMundo = normalize(mat3(modelMatrix) * normalTri);
  vCalor = calor;
`;

const FRAGMENT_DECLARACOES = /* glsl */ `
  uniform sampler2D uMapaTri;
  uniform sampler2D uCalorTri;
  uniform float uEscala;
  uniform float uTempo;
  uniform vec3 uCorTrinca;
  varying float vCalor;
  varying vec3 vPosMundo;
  varying vec3 vNormalMundo;

  vec4 triplanar(sampler2D mapa, vec3 p, vec3 peso) {
    return texture2D(mapa, p.zy) * peso.x + texture2D(mapa, p.xz) * peso.y + texture2D(mapa, p.xy) * peso.z;
  }
`;

const FRAGMENT_MAPA = /* glsl */ `
  vec3 pesoTri = pow(abs(normalize(vNormalMundo)), vec3(4.0));
  pesoTri /= dot(pesoTri, vec3(1.0));
  vec3 pTri = vPosMundo * uEscala;
  diffuseColor.rgb *= triplanar(uMapaTri, pTri, pesoTri).rgb;
`;

const FRAGMENT_EMISSIVO = /* glsl */ `
  float trincaTri = triplanar(uCalorTri, pTri * 0.7 + 0.37, pesoTri).r;
  float pulsoTri = 0.7 + 0.3 * sin(uTempo * 1.3 + vPosMundo.x * 0.21 + vPosMundo.z * 0.17 + vPosMundo.y * 0.4);
  float calorTri = clamp(vCalor, 0.0, 1.0);
  // Topo plano (onde se pisa) quase sem trinca: o chão firme tem que se ler diferente da lava.
  float topoTri = 1.0 - 0.85 * smoothstep(0.55, 0.9, normalize(vNormalMundo).y);
  totalEmissiveRadiance += uCorTrinca * trincaTri * calorTri * calorTri * pulsoTri * topoTri;
`;

/**
 * Rocha PBR com textura triplanar e trincas de calor. As geometrias precisam do atributo `calor`.
 * @param {{ mapa: THREE.Texture, calor: THREE.Texture, cor: number, escala: number, rugosidade: number,
 *   corTrinca: THREE.Color, tempo: { value: number } }} p
 */
function criarRochaTriplanar({ mapa, calor, cor, escala, rugosidade, corTrinca, tempo }) {
  const material = new THREE.MeshStandardMaterial({ color: cor, roughness: rugosidade, metalness: 0.02 });
  const uniforms = {
    uMapaTri: { value: mapa },
    uCalorTri: { value: calor },
    uEscala: { value: escala },
    uTempo: tempo,
    uCorTrinca: { value: corTrinca },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${VERTEX_DECLARACOES}`)
      .replace("#include <project_vertex>", `#include <project_vertex>\n${VERTEX_MUNDO}`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${FRAGMENT_DECLARACOES}`)
      .replace("#include <map_fragment>", FRAGMENT_MAPA)
      .replace("#include <emissivemap_fragment>", FRAGMENT_EMISSIVO);
  };
  material.customProgramCacheKey = () => "rocha-triplanar";
  return material;
}

/**
 * @returns {{ materiais: { rocha: THREE.MeshStandardMaterial, basalto: THREE.MeshStandardMaterial,
 *   obsidiana: THREE.MeshStandardMaterial }, atualizar: (dt: number) => void, liberar: () => void }}
 */
export function criarMateriaisCaverna() {
  const sorteio = criarSorteio(1313);
  const tempo = { value: 0 };
  const mapaRocha = textura(canvasBasalto(sorteio, "#6e5f56"), true);
  const mapaBasalto = textura(canvasBasalto(sorteio, "#4c484a"), true);
  const mapaCalor = textura(canvasCalor(sorteio), false);
  const corTrinca = new THREE.Color(0xff5a12).multiplyScalar(2.6);

  const materiais = {
    rocha: criarRochaTriplanar({ mapa: mapaRocha, calor: mapaCalor, cor: 0xb8aaa0, escala: 0.22, rugosidade: 0.92, corTrinca, tempo }),
    basalto: criarRochaTriplanar({ mapa: mapaBasalto, calor: mapaCalor, cor: 0xc4c0c4, escala: 0.35, rugosidade: 0.78, corTrinca, tempo }),
    obsidiana: criarRochaTriplanar({ mapa: mapaBasalto, calor: mapaCalor, cor: 0x6a6670, escala: 0.5, rugosidade: 0.28, corTrinca, tempo }),
  };
  const disposaveis = [mapaRocha, mapaBasalto, mapaCalor, ...Object.values(materiais)];

  return {
    materiais,
    /** Texturas cruas (o cânion da galeria monta a própria rocha com elas). */
    texturas: { rocha: mapaRocha, basalto: mapaBasalto, calor: mapaCalor },
    atualizar(dt) {
      tempo.value = (tempo.value + dt) % 1000;
    },
    liberar() {
      for (const d of disposaveis) d.dispose();
    },
  };
}
