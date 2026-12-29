import * as THREE from "three";
import { anelY, malhaDeAneis, suavizarGeometria } from "./geometria.js";
import { PERFIL_CABECA } from "./rosto.js";

/** Quinas da armadura mais fechadas que isto continuam vincadas (peças de máquina). */
export const ANGULO_DOBRA = THREE.MathUtils.degToRad(38);

const CHAVES_SECAO = ["rx", "zf", "zb", "cx", "cz", "inclX"];

/** Seção interpolada na altura `y` (tabela em ordem de altura decrescente). */
export function secaoEm(secoes, y) {
  const valor = (s, chave) => s[chave] ?? (chave === "zb" ? s.zf : 0);
  let i = secoes.findIndex((s) => s.y < y);
  if (i <= 0) i = i === 0 ? 1 : secoes.length - 1;
  const a = secoes[i - 1];
  const b = secoes[i];
  const t = THREE.MathUtils.clamp((a.y - y) / (a.y - b.y), 0, 1);
  const saida = { y };
  for (const chave of CHAVES_SECAO) saida[chave] = THREE.MathUtils.lerp(valor(a, chave), valor(b, chave), t);
  return saida;
}

export function inflar(s, folga) {
  return { ...s, rx: s.rx + folga, zf: s.zf + folga, zb: (s.zb ?? s.zf) + folga };
}

/** Casca por cima de um trecho do corpo: alturas e folga de cada anel. */
export function aneisCasca(secoes, trecho, lados = 16, exp = 2.25) {
  return trecho.map(([y, folga]) => anelY(inflar(secaoEm(secoes, y), folga), lados, exp));
}

/** Perfil da cabeça na altura `y`, com zf/zb já como posições absolutas em Z. */
export function perfilCabecaEm(y) {
  const alto = PERFIL_CABECA[0];
  if (y >= alto.y) return { ...alto };
  const s = secaoEm(PERFIL_CABECA, y);
  return { rx: s.rx, zf: s.zf, zb: s.zb };
}

/**
 * Ponto do anel de `anelY` no ângulo `ang` (0 = frente, positivo = +X), sem fechar o anel:
 * serve para cascas abertas (visor, placas) que seguem o mesmo contorno das peças.
 */
export function pontoDaSecao(s, ang, exp = 2.25) {
  const potencia = (v) => Math.sign(v) * Math.abs(v) ** (2 / exp);
  const { y, rx, zf, zb = zf, cx = 0, cz = 0 } = s;
  const cos = potencia(Math.cos(ang));
  return new THREE.Vector3(cx + potencia(Math.sin(ang)) * rx, y, cz + cos * (cos > 0 ? zf : zb));
}

/**
 * Ponto na superfície do tronco em (x, y), seguindo o contorno da seção e afastado `folga`:
 * `lado` 1 é a frente e -1 as costas.
 */
export function pontoDoTronco(secoes, x, y, folga, lado = 1, exp = 2.25) {
  const s = inflar(secaoEm(secoes, y), folga);
  const seno = Math.min(1, (Math.abs(x) / s.rx) ** (exp / 2));
  const cosseno = Math.sqrt(1 - seno * seno) ** (2 / exp);
  return new THREE.Vector3(x, y, (s.cz ?? 0) + cosseno * (lado > 0 ? s.zf : s.zb) * lado);
}

/** Malha aberta (sem costura nem tampas) ligando linhas de pontos do mesmo tamanho. */
export function malhaDeLinhas(linhas) {
  const pos = [];
  for (let i = 0; i < linhas.length - 1; i += 1) {
    const a = linhas[i];
    const b = linhas[i + 1];
    for (let k = 0; k < a.length - 1; k += 1) {
      for (const p of [a[k], b[k], a[k + 1], a[k + 1], b[k], b[k + 1]]) pos.push(p.x, p.y, p.z);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

/** Anel de `lados` pontos no plano perpendicular à tangente. */
export function anelPerpendicular(centro, tangente, raio, lados) {
  const lateral = new THREE.Vector3(1, 0, 0);
  const frente = new THREE.Vector3().crossVectors(tangente, lateral).normalize();
  const anel = [];
  for (let k = 0; k < lados; k += 1) {
    const ang = ((k + 0.5) / lados) * Math.PI * 2;
    anel.push(
      centro
        .clone()
        .addScaledVector(lateral, Math.cos(ang) * raio * 1.1)
        .addScaledVector(frente, Math.sin(ang) * raio * 0.85),
    );
  }
  return anel;
}

/**
 * Atalhos para montar peças rígidas: todas as geometrias vão para `disposaveis`.
 * @param {{ dispose: () => void }[]} disposaveis
 * @param {() => number} sorteio
 */
export function criarMontador(disposaveis, sorteio) {
  const adicionar = (pai, geo, material, posicao = null, anguloDobra = ANGULO_DOBRA) => {
    const lisa = suavizarGeometria(geo, anguloDobra);
    geo.dispose();
    const malha = new THREE.Mesh(lisa, material);
    malha.castShadow = true;
    malha.receiveShadow = true;
    if (posicao) malha.position.set(...posicao);
    pai.add(malha);
    disposaveis.push(lisa);
    return malha;
  };
  const deAneis = (aneis) => malhaDeAneis(aneis, { cor: new THREE.Color(1, 1, 1), sorteio, variacao: 0 });
  const adicionarPrimitiva = (pai, geo, material, posicao, rotacao = [0, 0, 0], escala = [1, 1, 1]) => {
    const malha = new THREE.Mesh(geo, material);
    malha.position.set(...posicao);
    malha.rotation.set(...rotacao);
    malha.scale.set(...escala);
    malha.castShadow = true;
    pai.add(malha);
    disposaveis.push(geo);
    return malha;
  };
  /** Faixa fina sobre o corpo (linha de energia, cinto, colar). */
  const faixa = (pai, secoes, yCima, yBaixo, folga, material, lados = 16) =>
    adicionar(pai, deAneis(aneisCasca(secoes, [[yCima, folga], [yBaixo, folga]], lados)), material);
  /** Cilindro fino entre dois pontos (linhas de energia em relevo). */
  const linha = (pai, a, b, raio, material, lados = 6) => {
    const eixo = new THREE.Vector3().subVectors(b, a);
    const malha = adicionarPrimitiva(
      pai,
      new THREE.CylinderGeometry(raio, raio, eixo.length() + raio, lados),
      material,
      [(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2],
    );
    malha.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), eixo.normalize());
    return malha;
  };
  return { adicionar, deAneis, adicionarPrimitiva, faixa, linha };
}

/**
 * Corpo vira traje; juntas viram rótulas de metal; mãos viram luvas. A cabeça fica como está.
 * @param {ReturnType<typeof import("./malha-manequim.js").criarManequimLowPoly>} base
 * @param {{ traje: THREE.Material, juntas: THREE.Material, luva: THREE.Material }} mat
 */
export function vestirTraje(base, mat) {
  const { articulacoes, materialPele } = base;
  const dentroDe = (obj, raiz) => {
    for (let o = obj; o; o = o.parent) if (o === raiz) return true;
    return false;
  };
  const maos = [articulacoes.LeftHand, articulacoes.RightHand];
  base.grupo.traverse((o) => {
    if (!o.isMesh || o.material !== materialPele) return;
    if (dentroDe(o, articulacoes.Head)) return;
    if (o.userData.junta) o.material = mat.juntas;
    else if (maos.some((m) => dentroDe(o, m))) o.material = mat.luva;
    else o.material = mat.traje;
  });
}

const CIRCUITO_DECLARACOES_VERTICE = /* glsl */ `
varying vec3 vPosCircuito;
varying vec3 vNormalCircuito;
`;

const CIRCUITO_CORPO_VERTICE = /* glsl */ `
vPosCircuito = position;
vNormalCircuito = objectNormal;
`;

const CIRCUITO_DECLARACOES_FRAGMENTO = /* glsl */ `
varying vec3 vPosCircuito;
varying vec3 vNormalCircuito;
uniform vec3 uCorLinha;
uniform float uIntensidade;
uniform vec3 uCorPainel;
uniform float uPaineis;
uniform float uTrilhas;
uniform float uLarguraBorda;

float sortearCircuito( vec2 c ) {
  return fract( sin( dot( c, vec2( 127.1, 311.7 ) ) ) * 43758.5453 );
}

/**
 * Trilhas em degraus: cada célula tem uma trilha vertical num x sorteado e, na borda de baixo,
 * um trecho horizontal que liga ao x da célula de baixo. Colunas acendem em trechos de 3 células.
 */
float trilhas( vec2 q, float larguraX, float larguraY ) {
  vec2 c = floor( q );
  vec2 f = fract( q );
  float ativa = step( 0.42, sortearCircuito( vec2( c.x, floor( c.y / 3.0 ) ) ) );
  float xa = 0.5 + ( sortearCircuito( c + vec2( 0.0, 31.0 ) ) - 0.5 ) * 0.6;
  float xb = 0.5 + ( sortearCircuito( c + vec2( 0.0, 30.0 ) ) - 0.5 ) * 0.6;
  vec2 aa = clamp( fwidth( q ), vec2( 1e-4 ), vec2( 0.04 ) );
  float vertical = 1.0 - smoothstep( larguraX, larguraX + aa.x, abs( f.x - xa ) );
  float dentro = step( min( xa, xb ) - larguraX, f.x ) * step( f.x, max( xa, xb ) + larguraX );
  float horizontal = ( 1.0 - smoothstep( larguraY, larguraY + aa.y, f.y ) ) * dentro;
  return ativa * max( vertical, horizontal );
}
`;

/**
 * Recorte dos painéis do traje: um GLSL que define `float campoPainel( vec3 p )`, positivo dentro
 * do painel (em metros aproximados, coordenadas do modelo). `chave` separa os programas compilados.
 * @typedef {{ chave: string, glsl: string }} CampoPainel
 */

/** Painéis escuros da androide prateada: laterais da cintura e interior das coxas. */
export const CAMPO_PAINEL_PADRAO = Object.freeze({
  chave: "padrao",
  glsl: /* glsl */ `
float campoPainel( vec3 p ) {
  float ax = abs( p.x );
  float faixaCintura = min( p.y - 0.84, 1.13 - p.y );
  float larguraV = mix( 0.02, 0.15, pow( clamp( ( p.y - 0.86 ) / 0.22, 0.0, 1.0 ), 0.8 ) );
  float frente = step( -0.005, p.z );
  float claro = mix( p.y - 1.0, larguraV - ax, frente );
  float cintura = min( faixaCintura, -claro );
  float faixaCoxa = min( 0.86 - p.y, p.y - 0.4 );
  float centroCoxa = mix( 0.066, 0.09, clamp( ( p.y - 0.477 ) / 0.39, 0.0, 1.0 ) );
  float coxa = min( faixaCoxa, centroCoxa - ax );
  return max( cintura, coxa );
}
`,
});

const CIRCUITO_COR = /* glsl */ `
float painel = 0.0;
float bordaPainel = 0.0;
if ( uPaineis > 0.5 ) {
  float campo = campoPainel( vPosCircuito );
  float aaPainel = max( fwidth( campo ), 1e-4 );
  painel = smoothstep( -aaPainel, aaPainel, campo );
  bordaPainel = 1.0 - smoothstep( uLarguraBorda, uLarguraBorda + aaPainel, abs( campo ) );
}
diffuseColor.rgb = mix( diffuseColor.rgb, uCorPainel, painel );
vec3 nCircuito = normalize( vNormalCircuito );
float lateral = smoothstep( 0.35, 0.65, abs( nCircuito.x ) / ( abs( nCircuito.x ) + abs( nCircuito.z ) + 1e-4 ) );
vec2 qFrente = vec2( vPosCircuito.x * 11.0, vPosCircuito.y / 0.11 );
vec2 qLado = vec2( vPosCircuito.z * 11.0 + 7.3, vPosCircuito.y / 0.11 );
float trilha = mix( trilhas( qFrente, 0.02, 0.02 ), trilhas( qLado, 0.02, 0.02 ), lateral );
trilha *= 1.0 - smoothstep( 0.8, 0.95, abs( nCircuito.y ) );
vec2 derivadaTrilha = fwidth( mix( qFrente, qLado, lateral ) );
trilha *= ( 1.0 - smoothstep( 0.12, 0.3, max( derivadaTrilha.x, derivadaTrilha.y ) ) ) * uTrilhas;
float brilhoCircuito = max( trilha, bordaPainel );
diffuseColor.rgb *= 1.0 - 0.3 * brilhoCircuito;
`;

const CIRCUITO_EMISSIVO = /* glsl */ `
totalEmissiveRadiance += uCorLinha * uIntensidade * brilhoCircuito;
`;

/**
 * Metal com trilhas de circuito acesas, desenhadas no shader pela posição do vértice na malha
 * (sem UV). Em peças do tronco e das pernas, que usam coordenadas do modelo, `paineis` pinta
 * os recortes do traje com borda acesa (o recorte vem de `campoPainel`); `trilhas: false` deixa
 * só os recortes.
 * @param {{ cor: number, corLinha: number, corPainel?: number, paineis?: boolean, trilhas?: boolean,
 *   campoPainel?: CampoPainel, larguraBorda?: number, intensidade?: number, roughness?: number,
 *   metalness?: number }} opcoes
 *   larguraBorda: meia largura da borda acesa dos painéis, em metros
 */
export function criarMaterialCircuito({
  cor,
  corLinha,
  corPainel = 0x2e3d6e,
  paineis = false,
  trilhas = true,
  campoPainel = CAMPO_PAINEL_PADRAO,
  larguraBorda = 0.0025,
  intensidade = 1.5,
  roughness = 0.3,
  metalness = 0.1,
}) {
  const material = new THREE.MeshStandardMaterial({ color: cor, roughness, metalness });
  const uniformes = {
    uCorLinha: { value: new THREE.Color(corLinha) },
    uIntensidade: { value: intensidade },
    uCorPainel: { value: new THREE.Color(corPainel) },
    uPaineis: { value: paineis ? 1 : 0 },
    uTrilhas: { value: trilhas ? 1 : 0 },
    uLarguraBorda: { value: larguraBorda },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniformes);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${CIRCUITO_DECLARACOES_VERTICE}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${CIRCUITO_CORPO_VERTICE}`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${CIRCUITO_DECLARACOES_FRAGMENTO}\n${campoPainel.glsl}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${CIRCUITO_COR}`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n${CIRCUITO_EMISSIVO}`);
  };
  material.customProgramCacheKey = () => `circuito:${campoPainel.chave}`;
  material.userData.uniformes = uniformes;
  return material;
}
