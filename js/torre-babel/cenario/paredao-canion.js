import * as THREE from "three";
import { VOLTA, hash } from "../geometria-babel.js";
import { perfilParedao, LINHAS_PERFIL, RAIO_MEDIO_PAREDAO } from "./forma-paredao.js";
import {
  RUIDO_GLSL,
  POS_MUNDO_VERTEX_PARS,
  POS_MUNDO_VERTEX,
  POS_MUNDO_FRAGMENT_PARS,
  atenuarNevoa,
} from "./ruido-glsl.js";
import { criarCachoeiras } from "./cachoeiras.js";
import { criarVegetacaoSetor } from "./vegetacao-patamares.js";

const SETORES = 32;
const LADOS_ALTO = 48;
const LADOS_BAIXO = 10;
const DISTANCIA_LOD_BAIXO = 1100;

const COR_TALUDE = new THREE.Color(0xb07a4a);
const COR_CAPA = new THREE.Color(0x7e4a2e);
const COR_BORDA_VERDE = new THREE.Color(0x66752f);
const COR_BORDA_TERRA = new THREE.Color(0x9a7a4a);
const COR_TOPO_VERDE = new THREE.Color(0x6f7c36);
const COR_TOPO_SECO = new THREE.Color(0x8c7a44);
const CORES_ESTRATO = [0x9a5638, 0xb86c44, 0xc89a6a, 0xa4603c, 0xc07a4c].map((c) => new THREE.Color(c));

function corDoPonto(ponto, ang, linha, destino) {
  const { tipo, y } = ponto;
  if (tipo === "talude") destino.copy(COR_TALUDE);
  else if (tipo === "capa") destino.copy(COR_CAPA);
  else if (tipo === "borda") destino.copy(COR_BORDA_TERRA).lerp(COR_BORDA_VERDE, 0.45 + hash(Math.round(ang * 2000), linha) * 0.5);
  else if (tipo === "topo") destino.copy(linha < LINHAS_PERFIL - 4 ? COR_TOPO_VERDE : COR_TOPO_SECO);
  else {
    const faixa = Math.floor(y / 9 + Math.sin(ang * 5) * 0.5);
    destino.copy(CORES_ESTRATO[((faixa % CORES_ESTRATO.length) + CORES_ESTRATO.length) % CORES_ESTRATO.length]);
  }
  return destino.multiplyScalar(0.92 + hash(Math.round(ang * 4000), linha + 31) * 0.16);
}

/**
 * Malha de um setor do anel: grade (ângulo x ponto do perfil), com os
 * vértices relativos ao centro do setor para o LOD medir a distância certa.
 */
function geometriaSetor(setor, lados, relevo, centro) {
  const posicoes = new Float32Array((lados + 1) * LINHAS_PERFIL * 3);
  const cores = new Float32Array(posicoes.length);
  const cor = new THREE.Color();
  let v = 0;
  for (let i = 0; i <= lados; i++) {
    const ang = ((setor + i / lados) / SETORES) * VOLTA;
    const sen = Math.sin(ang);
    const cos = Math.cos(ang);
    const { pontos } = perfilParedao(ang, relevo);
    for (let j = 0; j < LINHAS_PERFIL; j++) {
      const p = pontos[j];
      posicoes[v * 3] = sen * p.r - centro.x;
      posicoes[v * 3 + 1] = p.y - centro.y;
      posicoes[v * 3 + 2] = cos * p.r - centro.z;
      corDoPonto(p, ang, j, cor);
      cores[v * 3] = cor.r;
      cores[v * 3 + 1] = cor.g;
      cores[v * 3 + 2] = cor.b;
      v++;
    }
  }
  const indices = [];
  for (let i = 0; i < lados; i++) {
    for (let j = 0; j < LINHAS_PERFIL - 1; j++) {
      const a = i * LINHAS_PERFIL + j;
      const b = a + LINHAS_PERFIL;
      indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(posicoes, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(cores, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function criarMaterialRocha() {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = atenuarNevoa(
      shader.vertexShader
        .replace("#include <common>", `#include <common>\n${POS_MUNDO_VERTEX_PARS}`)
        .replace("#include <project_vertex>", `#include <project_vertex>\n${POS_MUNDO_VERTEX}`),
    );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${POS_MUNDO_FRAGMENT_PARS}\n${RUIDO_GLSL}`)
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        {
          vec3 cimaVista = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
          float ingreme = 1.0 - smoothstep(0.55, 0.85, abs(dot(normal, cimaVista)));
          vec3 wp = vPosMundo;
          float fFino = 1.0 - smoothstep(60.0, 420.0, length(vViewPosition));
          float desvio = fbm2(wp.xz * 0.012) * 6.0;
          float estrias = ruido2(vec2(wp.y * 0.45 + desvio, 0.5));
          float estriasFinas = ruido2(vec2(wp.y * 2.2 + desvio * 2.0, (wp.x + wp.z) * 0.05));
          float manchas = fbm2(wp.xz * 0.02 + vec2(wp.y * 0.015));
          float escorrido = smoothstep(0.62, 0.8, ruido2(vec2((wp.x - wp.z) * 0.08, wp.y * 0.004)));
          vec3 corRocha = diffuseColor.rgb;
          corRocha *= mix(1.0, 0.8 + estrias * 0.35, ingreme);
          corRocha *= mix(1.0, 0.9 + estriasFinas * 0.2, ingreme * fFino);
          corRocha *= 0.88 + manchas * 0.24;
          corRocha *= 1.0 - escorrido * 0.25 * ingreme;
          corRocha = mix(corRocha, corRocha * vec3(0.85, 1.0, 0.7), (1.0 - ingreme) * smoothstep(0.4, 0.7, manchas) * 0.5);
          diffuseColor.rgb = corRocha;
        }`,
      );
  };
  mat.customProgramCacheKey = () => "rocha-paredao";
  return mat;
}

/**
 * Paredão de cânion contínuo em volta do vale da Babel: patamares de estrato
 * vermelho com bordas verdes, ravinas com cachoeiras e um desfiladeiro onde
 * passa a trilha da caravana. O anel é dividido em setores com LOD.
 */
export function criarParedao() {
  const grupo = new THREE.Group();
  const disposaveis = [];
  const matRocha = criarMaterialRocha();
  const matVegetacao = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true });
  matVegetacao.onBeforeCompile = (shader) => {
    shader.vertexShader = atenuarNevoa(shader.vertexShader);
  };
  matVegetacao.customProgramCacheKey = () => "vegetacao-paredao";
  disposaveis.push(matRocha, matVegetacao);

  for (let s = 0; s < SETORES; s++) {
    const angMeio = ((s + 0.5) / SETORES) * VOLTA;
    const centro = new THREE.Vector3(Math.sin(angMeio) * (RAIO_MEDIO_PAREDAO + 150), 150, Math.cos(angMeio) * (RAIO_MEDIO_PAREDAO + 150));

    const geoAlto = geometriaSetor(s, LADOS_ALTO, true, centro);
    const geoBaixo = geometriaSetor(s, LADOS_BAIXO, false, centro);
    disposaveis.push(geoAlto, geoBaixo);

    const nivelAlto = new THREE.Group();
    const malhaAlta = new THREE.Mesh(geoAlto, matRocha);
    malhaAlta.receiveShadow = true;
    nivelAlto.add(malhaAlta);
    const geoVeg = criarVegetacaoSetor({
      angIni: (s / SETORES) * VOLTA,
      angFim: ((s + 1) / SETORES) * VOLTA,
      centro,
      semente: 3100 + s * 13,
    });
    if (geoVeg) {
      disposaveis.push(geoVeg);
      const malhaVeg = new THREE.Mesh(geoVeg, matVegetacao);
      malhaVeg.receiveShadow = true;
      nivelAlto.add(malhaVeg);
    }

    const malhaBaixa = new THREE.Mesh(geoBaixo, matRocha);
    malhaBaixa.receiveShadow = true;

    const lod = new THREE.LOD();
    lod.position.copy(centro);
    lod.addLevel(nivelAlto, 0);
    lod.addLevel(malhaBaixa, DISTANCIA_LOD_BAIXO);
    grupo.add(lod);
  }

  const cachoeiras = criarCachoeiras();
  grupo.add(cachoeiras.grupo);
  disposaveis.push(...cachoeiras.disposaveis);

  return { grupo, animar: cachoeiras.animar, disposaveis };
}
