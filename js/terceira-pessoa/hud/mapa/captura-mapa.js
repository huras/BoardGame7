import * as THREE from "three";

/** Lado maior da imagem do chão (px) e teto de px por metro. */
const RESOLUCAO = 2048;
const PX_POR_METRO = 40;
/** Margem em volta das salas, proporcional ao lado maior. */
const MARGEM = 0.12;

/**
 * @typedef {{
 *   modo?: "aberto" | "corte" | "nenhum",
 *   altura?: number,
 *   fundo?: number,
 *   exposicao?: number,
 *   ocultar?: () => (THREE.Object3D | null | undefined)[],
 *   preparar?: () => (() => void),
 * }} CapturaMapa
 *   aberto: vista de cima do cenário inteiro · corte: tira o teto `altura` m acima do piso
 *   fundo: quantos metros abaixo do piso ainda entram · ocultar: o que não aparece na imagem
 *   preparar: ajuste de LOD antes da foto; devolve como desfazer
 */

/** Área fotografada, com margem em volta dos limites da planta. */
export function areaDaCaptura(l) {
  const m = Math.max(l.x1 - l.x0, l.z1 - l.z0) * MARGEM;
  return { x0: l.x0 - m, z0: l.z0 - m, x1: l.x1 + m, z1: l.z1 + m };
}

/** Exposição que leva a luminância média da foto ao cinza desejado. */
export function exposicaoDaMedida(amostras, alvo = 0.12) {
  let soma = 0;
  let n = 0;
  for (let i = 0; i < amostras.length; i += 4) {
    if (amostras[i + 3] < 128) continue;
    soma += (amostras[i] / 255) * 16 - 12;
    n += 1;
  }
  return n ? THREE.MathUtils.clamp(alvo / 2 ** (soma / n), 0.2, 4) : 1;
}

function criarPasseFinal() {
  const material = new THREE.ShaderMaterial({
    uniforms: { tCena: { value: null }, uExposicao: { value: 1 }, uBorda: { value: 0 }, uMedida: { value: 0 }, uDireto: { value: 0 } },
    depthTest: false,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tCena;
      uniform float uExposicao;
      uniform float uBorda;
      uniform float uMedida;
      uniform float uDireto;
      varying vec2 vUv;
      void main() {
        vec4 t = texture2D(tCena, vUv);
        vec3 c = max(t.rgb / max(t.a, 1e-3), 0.0);
        if (uDireto > 0.5) c = mix(c / 12.92, pow((min(c, 1.0) + 0.055) / 1.055, vec3(2.4)), step(0.04045, c));
        c *= uExposicao;
        if (uMedida > 0.5) {
          // Luminância em log para medir a exposição.
          float lum = log2(max(dot(c, vec3(0.2126, 0.7152, 0.0722)), 1e-4));
          gl_FragColor = vec4(vec3(clamp((lum + 12.0) / 16.0, 0.0, 1.0)), t.a);
          return;
        }
        c = uDireto > 0.5 ? c / (1.0 + c * 0.25) : c / (1.0 + c * 0.6);
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        /* Leitura cartográfica: um pouco menos de cor e um tom frio nas sombras. */
        c = mix(vec3(l), c, 0.72) * 0.92 + vec3(0.004, 0.01, 0.016) * (1.0 - l);
        c = mix(c * 12.92, 1.055 * pow(min(c, 1.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
        vec2 e = min(vUv, 1.0 - vUv);
        float alfa = uBorda > 0.0 ? smoothstep(0.0, uBorda, min(e.x, e.y)) : 1.0;
        gl_FragColor = vec4(c, t.a * alfa);
      }`,
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  const malha = new THREE.Mesh(geo, material);
  malha.frustumCulled = false;
  const cena = new THREE.Scene().add(malha);
  return { cena, camera: new THREE.Camera(), material, liberar: () => (material.dispose(), geo.dispose()) };
}

/** Ocultos por padrão: céus desenhados ao fundo, partículas e brilhos somados. */
function foraDaFoto(o) {
  if (o.renderOrder <= -100 || o.isPoints || o.isSprite || o.isLine) return true;
  const m = o.material;
  return !!m && !Array.isArray(m) && (m.blending === THREE.AdditiveBlending || (m.transparent && !m.depthWrite && m.side === THREE.BackSide));
}

/**
 * Foto ortográfica de cima do cenário, usada como fundo do mapa. Feita sob demanda uma vez por
 * mapa e devolvida num canvas 2D.
 * @param {{ renderer: THREE.WebGLRenderer, cena: THREE.Scene }} opcoes
 */
export function criarCapturaMapa({ renderer, cena }) {
  const passe = criarPasseFinal();
  const camera = new THREE.OrthographicCamera();
  camera.up.set(0, 0, -1);
  const corAntes = new THREE.Color();
  const escondidos = [];
  const sombras = [];

  function esconder(o) {
    if (o?.visible) {
      o.visible = false;
      escondidos.push(o);
    }
  }

  /** Esconde o que é desenhado e mantém as luzes: mudar as luzes recompilaria os materiais. */
  function esconderMalhas(o) {
    if (!o?.visible || o.isLight) return;
    if (o.isMesh || o.isPoints || o.isLine || o.isSprite) esconder(o);
    else for (const f of o.children) esconderMalhas(f);
  }

  /**
   * @param {import("../../cenario.js").Cenario} cenario
   * @param {{ x0: number, z0: number, x1: number, z1: number }} limites
   */
  function capturar(cenario, limites) {
    const cfg = cenario.planta?.captura ?? {};
    const modo = cfg.modo ?? "corte";
    if (modo === "nenhum") return null;

    const area = areaDaCaptura(limites);
    const lx = area.x1 - area.x0;
    const lz = area.z1 - area.z0;
    const lado = Math.min(RESOLUCAO, renderer.capabilities.maxTextureSize);
    const densidade = Math.min(PX_POR_METRO, lado / Math.max(lx, lz));
    const w = Math.max(16, Math.round(lx * densidade));
    const h = Math.max(16, Math.round(lz * densidade));
    const cx = (area.x0 + area.x1) / 2;
    const cz = (area.z0 + area.z1) / 2;
    const piso = cenario.pontoInicial.y;
    const topo = piso + (cfg.altura ?? (modo === "aberto" ? 60 : 2.4));
    const fundo = cfg.fundo ?? (modo === "aberto" ? 120 : 30);

    camera.left = -lx / 2;
    camera.right = lx / 2;
    camera.top = lz / 2;
    camera.bottom = -lz / 2;
    camera.near = 0.05;
    camera.far = topo - piso + fundo;
    camera.position.set(cx, topo, cz);
    camera.lookAt(cx, topo - 1, cz);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    // Sem pós-processo a cena vai direto à tela: um alvo do mesmo tipo reaproveita os programas.
    const direto = !cenario.ambiente?.posProcesso;
    const alvo = direto
      ? new THREE.WebGLRenderTarget(w, h, { samples: 4, colorSpace: renderer.outputColorSpace, internalFormat: "RGBA8" })
      : new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 });
    alvo.isXRRenderTarget = direto;
    const final = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false });
    const pixels = new Uint8Array(w * h * 4);
    const medida = new THREE.WebGLRenderTarget(64, 64, { depthBuffer: false });

    const anterior = renderer.getRenderTarget();
    const alfaAntes = renderer.getClearAlpha();
    renderer.getClearColor(corAntes);
    const limpezaAntes = renderer.autoClear;
    const neblina = cena.fog;
    const neblinaAntes = neblina ? [neblina.near, neblina.far, neblina.density] : null;
    const fundoAntes = cena.background;
    const desfazer = cfg.preparar?.();

    try {
      for (const o of cena.children) if (o !== cenario.grupo) esconderMalhas(o);
      esconderMalhas(cenario.inimigos?.grupo);
      cena.traverse((o) => {
        if (o.isLight && o.shadow) {
          // O mapa de sombra acompanha a jogadora: zerado, não deixa um quadrado na foto.
          sombras.push(o.shadow, o.shadow.intensity);
          o.shadow.intensity = 0;
        }
      });
      cenario.grupo.traverse((o) => foraDaFoto(o) && esconderMalhas(o));
      for (const o of cfg.ocultar?.() ?? []) esconderMalhas(o);
      cena.background = null;
      if (neblina?.isFogExp2) neblina.density = 0;
      else if (neblina) {
        neblina.near = 1e8;
        neblina.far = 1e9;
      }
      renderer.autoClear = true;
      renderer.setClearColor(0x000000, 0);
      renderer.setRenderTarget(alvo);
      renderer.render(cena, camera);

      passe.material.uniforms.tCena.value = alvo.texture;
      const u = passe.material.uniforms;
      u.uDireto.value = direto ? 1 : 0;
      u.uExposicao.value = 1;
      u.uMedida.value = 1;
      renderer.setRenderTarget(medida);
      renderer.render(passe.cena, passe.camera);
      const amostras = new Uint8Array(64 * 64 * 4);
      renderer.readRenderTargetPixels(medida, 0, 0, 64, 64, amostras);
      u.uMedida.value = 0;
      u.uExposicao.value = exposicaoDaMedida(amostras) * (cfg.exposicao ?? 1);
      u.uBorda.value = modo === "aberto" ? 0.1 : 0.04;
      renderer.setRenderTarget(final);
      renderer.render(passe.cena, passe.camera);
      renderer.readRenderTargetPixels(final, 0, 0, w, h, pixels);
    } finally {
      renderer.setRenderTarget(anterior);
      renderer.setClearColor(corAntes, alfaAntes);
      renderer.autoClear = limpezaAntes;
      cena.background = fundoAntes;
      if (neblina?.isFogExp2) neblina.density = neblinaAntes[2];
      else if (neblina) [neblina.near, neblina.far] = neblinaAntes;
      for (let i = 0; i < sombras.length; i += 2) sombras[i].intensity = sombras[i + 1];
      sombras.length = 0;
      for (const o of escondidos) o.visible = true;
      escondidos.length = 0;
      desfazer?.();
      alvo.dispose();
      final.dispose();
      medida.dispose();
    }

    const imagem = document.createElement("canvas");
    imagem.width = w;
    imagem.height = h;
    const dados = new ImageData(w, h);
    const linha = w * 4;
    for (let y = 0; y < h; y += 1) {
      const de = (h - 1 - y) * linha;
      dados.data.set(pixels.subarray(de, de + linha), y * linha);
    }
    imagem.getContext("2d").putImageData(dados, 0, 0);
    return { imagem, area, modo };
  }

  return {
    capturar,
    liberar() {
      passe.liberar();
    },
  };
}
