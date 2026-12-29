/**
 * Holofotes de palco sobre as casas que o peão pode pisar após o 1d6.
 * Feixe volumétrico falso + poça de luz no topo da peça + SpotLight real.
 */

import * as THREE from "three";
import { PARAMETROS as P } from "../dados/parametros.js";
import { eixosVisuaisDaCasa } from "../nucleo/eixos-visuais.js";

const MAX_HOLOFOTES = 8;
const ALTURA_FEIXE = 2.4;
const DESLOCAMENTO_LAMPADA = 1.45;
const RAIO_LAMPADA = 0.07;
const RAIO_BASE = 0.5;
const GELS = Object.freeze([
  0xffe2a8,
  0xffd080,
  0xfff0cc,
  0xffc978,
  0xffe8b4,
  0xffd4a0,
]);

const _n = new THREE.Vector3();
const _x = new THREE.Vector3();
const _y = new THREE.Vector3(0, 1, 0);
const _z = new THREE.Vector3(0, 0, 1);
const _cima = new THREE.Vector3();
const _lado = new THREE.Vector3();
const _lampada = new THREE.Vector3();
const _eixoFeixe = new THREE.Vector3();
const _rig = new THREE.Vector3(0.42, 0, 0.91);
const _basis = new THREE.Matrix4();
const SEGMENTOS_FEIXE = 28;

const FEIXE_VERT = /* glsl */ `
varying vec3 vLocal;
varying vec3 vNormalVisao;
varying vec3 vDirVisao;

void main() {
  vLocal = position;
  vec4 visao = modelViewMatrix * vec4(position, 1.0);
  vNormalVisao = normalize(normalMatrix * normal);
  vDirVisao = normalize(-visao.xyz);
  gl_Position = projectionMatrix * visao;
}
`;

const FEIXE_FRAG = /* glsl */ `
precision highp float;

uniform vec3 uCor;
uniform float uIntensidade;
uniform float uTempo;
uniform vec3 uLampada;
uniform float uRaioTopo;
uniform float uRaioBase;

varying vec3 vLocal;
varying vec3 vNormalVisao;
varying vec3 vDirVisao;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

void main() {
  // Espaço do tile: base em y=0 (plano da face), lâmpada em uLampada.
  float tAlt = clamp(vLocal.y / max(1e-4, uLampada.y), 0.0, 1.0);
  vec3 centroFatia = uLampada * tAlt;
  float raioEsperado = mix(uRaioBase, uRaioTopo, tAlt);
  float radial = length(vLocal.xz - centroFatia.xz) / max(1e-4, raioEsperado);

  float nucleo = pow(max(0.0, 1.0 - radial), 1.35);
  float dentro = 1.0 - smoothstep(0.92, 1.08, radial);
  float ndv = abs(dot(normalize(vNormalVisao), normalize(vDirVisao)));
  float silhueta = pow(1.0 - ndv, 1.15);
  float parede = 0.2 + silhueta * 0.9;

  float poeira = hash21(vLocal.xz * 22.0 + vec2(uTempo * 0.55, -uTempo * 0.35));
  poeira = smoothstep(0.84, 0.99, poeira) * (1.0 - tAlt * 0.4);

  float queda = mix(0.28, 1.0, 1.0 - tAlt);
  float alpha =
    (nucleo * 0.75 + parede * 0.55 + poeira * 0.18) * dentro * queda * uIntensidade;

  vec3 cor = uCor * (0.95 + nucleo * 0.7 + poeira * 0.45);
  gl_FragColor = vec4(cor, clamp(alpha, 0.0, 0.95));
}
`;

const POCA_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const POCA_FRAG = /* glsl */ `
precision highp float;

uniform vec3 uCor;
uniform float uIntensidade;
uniform float uTempo;

varying vec2 vUv;

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float d = length(p);
  float disco = 1.0 - smoothstep(0.18, 0.98, d);
  float anel = smoothstep(0.62, 0.78, d) * (1.0 - smoothstep(0.78, 1.02, d));
  float nucleo = 1.0 - smoothstep(0.0, 0.42, d);
  float pulso = 0.92 + 0.08 * sin(uTempo * 2.4);
  float alpha = (disco * 0.55 + anel * 0.45 + nucleo * 0.35) * uIntensidade * pulso;
  vec3 cor = mix(uCor, vec3(1.0, 0.96, 0.88), nucleo * 0.45);
  gl_FragColor = vec4(cor, clamp(alpha, 0.0, 0.9));
}
`;

/**
 * @param {number} cor
 */
function criarMaterialFeixe(cor) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uCor: { value: new THREE.Color(cor) },
      uIntensidade: { value: 0 },
      uTempo: { value: 0 },
      uLampada: { value: new THREE.Vector3() },
      uRaioTopo: { value: RAIO_LAMPADA },
      uRaioBase: { value: RAIO_BASE },
    },
    vertexShader: FEIXE_VERT,
    fragmentShader: FEIXE_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

/**
 * @param {number} cor
 */
function criarMaterialPoca(cor) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uCor: { value: new THREE.Color(cor) },
      uIntensidade: { value: 0 },
      uTempo: { value: 0 },
    },
    vertexShader: POCA_VERT,
    fragmentShader: POCA_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

/**
 * @param {THREE.Object3D} mesh
 */
function semRaio(mesh) {
  mesh.raycast = () => {};
}

/**
 * Direção do rig no plano do tile (mesmo cálculo em qualquer face).
 * @param {THREE.Vector3} normal
 * @param {THREE.Vector3} cima
 * @param {THREE.Vector3} destino
 */
function direcaoRigNoTile(normal, cima, destino) {
  destino.copy(cima);
  destino.addScaledVector(normal, -destino.dot(normal));
  if (destino.lengthSq() < 1e-6) {
    destino.copy(_rig).addScaledVector(normal, -_rig.dot(normal));
  }
  if (destino.lengthSq() < 1e-6) destino.set(1, 0, 0);
  destino.normalize();
  _eixoFeixe.crossVectors(normal, destino).normalize();
  destino.addScaledVector(_eixoFeixe, 0.85).normalize();
  return destino;
}

/**
 * Lâmpada no espaço local do tile: Y = normal, −Z = cima da arte.
 */
function lampadaLocalCanonica() {
  _n.set(0, 1, 0);
  _cima.set(0, 0, -1);
  direcaoRigNoTile(_n, _cima, _lado);
  return new THREE.Vector3()
    .addScaledVector(_n, ALTURA_FEIXE)
    .addScaledVector(_lado, DESLOCAMENTO_LAMPADA);
}

const LAMPADA_LOCAL = lampadaLocalCanonica();

/**
 * Feixe oblíquo: base circular no plano da face, ponta na lâmpada.
 * @param {THREE.Vector3} lampLocal
 */
function criarGeometriaFeixeNoTile(lampLocal) {
  const positions = [];
  const indices = [];

  for (let i = 0; i <= SEGMENTOS_FEIXE; i += 1) {
    const a = (i / SEGMENTOS_FEIXE) * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    positions.push(c * RAIO_BASE, 0, s * RAIO_BASE);
    positions.push(
      lampLocal.x + c * RAIO_LAMPADA,
      lampLocal.y,
      lampLocal.z + s * RAIO_LAMPADA,
    );
  }

  for (let i = 0; i < SEGMENTOS_FEIXE; i += 1) {
    const b0 = i * 2;
    const t0 = b0 + 1;
    const b1 = b0 + 2;
    const t1 = b0 + 3;
    indices.push(b0, b1, t1, b0, t1, t0);
  }

  // Tampa no plano do tile: o fundo do holofote fica paralelo à face.
  const centroBase = positions.length / 3;
  positions.push(0, 0, 0);
  for (let i = 0; i < SEGMENTOS_FEIXE; i += 1) {
    indices.push(centroBase, i * 2, (i + 1) * 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Alinha o grupo à face: Y = normal, −Z = cima do tile.
 * @param {THREE.Object3D} obj
 * @param {{ x: number, y: number, z: number }} normal
 * @param {{ x: number, y: number, z: number }} cima
 */
function orientarGrupoNoTile(obj, normal, cima) {
  _n.set(normal.x, normal.y, normal.z).normalize();
  _cima.set(cima.x, cima.y, cima.z);
  _cima.addScaledVector(_n, -_cima.dot(_n));
  if (_cima.lengthSq() < 1e-6) _cima.set(0, 0, -1);
  _cima.normalize();
  _z.copy(_cima).negate();
  _x.crossVectors(_n, _z).normalize();
  _z.crossVectors(_x, _n).normalize();
  _basis.makeBasis(_x, _n, _z);
  obj.quaternion.setFromRotationMatrix(_basis);
}

/**
 * @param {THREE.Scene} cena
 * @param {number} indice
 */
function criarSlot(cena, indice) {
  const cor = GELS[indice % GELS.length];
  const grupo = new THREE.Group();
  grupo.name = `holofote-destino-${indice}`;
  grupo.visible = false;

  // Base do facho no plano do tile; o cone reto deixava o disco torto na face.
  const geoFeixe = criarGeometriaFeixeNoTile(LAMPADA_LOCAL);
  const matFeixe = criarMaterialFeixe(cor);
  matFeixe.uniforms.uLampada.value.copy(LAMPADA_LOCAL);
  const feixe = new THREE.Mesh(geoFeixe, matFeixe);
  feixe.renderOrder = 6;
  feixe.frustumCulled = false;
  semRaio(feixe);
  feixe.visible = false;
  grupo.add(feixe);

  const geoPoca = new THREE.CircleGeometry(0.56, 32);
  const matPoca = criarMaterialPoca(cor);
  const poca = new THREE.Mesh(geoPoca, matPoca);
  poca.rotation.x = -Math.PI / 2;
  poca.position.y = 0.012;
  poca.renderOrder = 5;
  semRaio(poca);
  grupo.add(poca);

  const matCaixa = new THREE.MeshStandardMaterial({
    color: 0x2a241c,
    metalness: 0.55,
    roughness: 0.42,
    transparent: true,
    opacity: 0,
  });
  const caixa = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.085, 0.1, 10),
    matCaixa,
  );
  caixa.castShadow = false;
  semRaio(caixa);
  caixa.visible = false;
  cena.add(caixa);

  const matLente = new THREE.MeshBasicMaterial({
    color: cor,
    transparent: true,
    opacity: 0,
    toneMapped: false,
  });
  const lente = new THREE.Mesh(new THREE.CircleGeometry(0.09, 16), matLente);
  semRaio(lente);
  lente.visible = false;
  cena.add(lente);

  const luz = new THREE.SpotLight(cor, 0, 8.5, 0.42, 0.62, 1.25);
  luz.castShadow = false;
  cena.add(luz);
  cena.add(luz.target);
  cena.add(grupo);

  return {
    idCasa: /** @type {number | null} */ (null),
    grupo,
    feixe,
    caixa,
    lente,
    luz,
    matFeixe,
    matPoca,
    matLente,
    matCaixa,
    intensidade: 0,
    alvo: 0,
    fase: indice * 1.17,
    geos: [geoFeixe, geoPoca, caixa.geometry, lente.geometry],
    mats: [matFeixe, matPoca, matCaixa, matLente],
  };
}

/**
 * @param {THREE.Scene} cena
 * @param {{
 *   chave?: THREE.DirectionalLight,
 *   hemisferio?: THREE.HemisphereLight,
 *   preenchimento?: THREE.DirectionalLight,
 *   contraluz?: THREE.DirectionalLight,
 *   underline?: THREE.DirectionalLight,
 * } | null} [ambiente]
 */
export function criarHolofotesDestino(cena, ambiente = null) {
  /** @type {ReturnType<typeof criarSlot>[]} */
  const slots = [];
  for (let i = 0; i < MAX_HOLOFOTES; i += 1) {
    slots.push(criarSlot(cena, i));
  }

  const luzesBase = ambiente
    ? {
        chave: ambiente.chave?.intensity ?? 1.55,
        hemisferio: ambiente.hemisferio?.intensity ?? 0.55,
        preenchimento: ambiente.preenchimento?.intensity ?? 0.65,
        contraluz: ambiente.contraluz?.intensity ?? 0.45,
        underline: ambiente.underline?.intensity ?? 0.35,
      }
    : null;

  let modoPalco = 0;
  let modoPalcoAlvo = 0;
  let tempo = 0;
  /** @type {((id: number) => { peca?: object, casa?: object } | null) | null} */
  let resolverAtual = null;
  /** @type {Set<number>} */
  let idsAtuais = new Set();

  function aplicarModoPalco(t) {
    if (!ambiente || !luzesBase) return;
    const k = t;
    if (ambiente.chave) {
      ambiente.chave.intensity = THREE.MathUtils.lerp(luzesBase.chave, 0.72, k);
    }
    if (ambiente.hemisferio) {
      ambiente.hemisferio.intensity = THREE.MathUtils.lerp(
        luzesBase.hemisferio,
        0.3,
        k,
      );
    }
    if (ambiente.preenchimento) {
      ambiente.preenchimento.intensity = THREE.MathUtils.lerp(
        luzesBase.preenchimento,
        0.36,
        k,
      );
    }
    if (ambiente.contraluz) {
      ambiente.contraluz.intensity = THREE.MathUtils.lerp(
        luzesBase.contraluz,
        0.22,
        k,
      );
    }
    if (ambiente.underline) {
      ambiente.underline.intensity = THREE.MathUtils.lerp(
        luzesBase.underline,
        0.16,
        k,
      );
    }
  }

  /**
   * @param {ReturnType<typeof criarSlot>} slot
   * @param {object} casa
   * @param {object | null | undefined} peca
   */
  function posicionarSlot(slot, casa, peca) {
    const { normal, cima } = eixosVisuaisDaCasa(casa);
    _n.set(normal.x, normal.y, normal.z).normalize();

    const origem = peca?.grupo?.position
      ? peca.grupo.position
      : casa.mundo;
    const elevPeca = peca?.dinamica?.elevacao ?? 0;
    const alturaTopo = (P.alturaPeca ?? 0.22) + 0.018 + elevPeca;

    orientarGrupoNoTile(slot.grupo, normal, cima);
    slot.grupo.position.set(
      origem.x + _n.x * alturaTopo,
      origem.y + _n.y * alturaTopo,
      origem.z + _n.z * alturaTopo,
    );

    // Rig de palco: lâmpada deslocada no plano do tile (visível de cima)
    // Diagonal no vão entre casas — o canhão não cai em cima do tile vizinho
    _cima.set(cima.x, cima.y, cima.z);
    direcaoRigNoTile(_n, _cima, _lado);

    _lampada
      .copy(slot.grupo.position)
      .addScaledVector(_n, ALTURA_FEIXE)
      .addScaledVector(_lado, DESLOCAMENTO_LAMPADA);

    _eixoFeixe.subVectors(_lampada, slot.grupo.position).normalize();

    slot.caixa.position.copy(_lampada).addScaledVector(_eixoFeixe, 0.08);
    slot.caixa.quaternion.setFromUnitVectors(_y, _eixoFeixe);
    slot.lente.position.copy(_lampada).addScaledVector(_eixoFeixe, -0.02);
    slot.lente.quaternion.setFromUnitVectors(_z, _eixoFeixe.clone().negate());

    slot.luz.position.copy(_lampada);
    slot.luz.target.position.copy(slot.grupo.position);
    slot.luz.target.updateMatrixWorld();
  }

  /**
   * @param {Iterable<number>} ids
   * @param {(id: number) => { peca?: object, casa?: object } | null} resolver
   */
  function definirDestinos(ids, resolver) {
    resolverAtual = resolver;
    idsAtuais = new Set(ids);
    const lista = [...idsAtuais].filter((id) => {
      const info = resolver(id);
      return Boolean(info?.casa);
    });

    /** @type {Set<number>} */
    const mantidos = new Set();
    for (const slot of slots) {
      if (slot.idCasa != null && lista.includes(slot.idCasa)) {
        const info = resolver(slot.idCasa);
        slot.alvo = 1;
        if (info?.casa) posicionarSlot(slot, info.casa, info.peca);
        slot.grupo.visible = true;
        mantidos.add(slot.idCasa);
      } else {
        slot.alvo = 0;
      }
    }

    for (const id of lista) {
      if (mantidos.has(id)) continue;
      const slot =
        slots.find((s) => s.alvo === 0 && s.intensidade < 0.04) ??
        slots.find((s) => s.alvo === 0);
      if (!slot) break;
      const info = resolver(id);
      if (!info?.casa) continue;
      slot.idCasa = id;
      slot.alvo = 1;
      slot.intensidade = Math.min(slot.intensidade, 0.05);
      posicionarSlot(slot, info.casa, info.peca);
      slot.grupo.visible = true;
      mantidos.add(id);
    }

    modoPalcoAlvo = lista.length > 0 ? 1 : 0;
  }

  function limpar() {
    definirDestinos([], () => null);
  }

  /**
   * @param {number} dt
   */
  function atualizar(dt) {
    tempo += Math.max(0, dt);
    const k = 1 - Math.exp(-10 * Math.max(0, dt));
    modoPalco += (modoPalcoAlvo - modoPalco) * k;
    aplicarModoPalco(modoPalco);

    if (resolverAtual) {
      for (const slot of slots) {
        if (slot.idCasa == null || slot.alvo <= 0) continue;
        const info = resolverAtual(slot.idCasa);
        if (info?.casa) posicionarSlot(slot, info.casa, info.peca);
      }
    }

    let algum = modoPalco > 0.01;
    for (const slot of slots) {
      slot.intensidade += (slot.alvo - slot.intensidade) * k;
      if (slot.intensidade < 0.01 && slot.alvo <= 0) {
        slot.intensidade = 0;
        slot.grupo.visible = false;
        slot.feixe.visible = false;
        slot.caixa.visible = false;
        slot.lente.visible = false;
        slot.luz.intensity = 0;
        slot.idCasa = null;
        continue;
      }
      algum = true;
      slot.grupo.visible = true;
      slot.feixe.visible = true;
      slot.caixa.visible = true;
      slot.lente.visible = true;
      const pulso =
        slot.alvo > 0.5 ? 1 + Math.sin(tempo * 2.15 + slot.fase) * 0.07 : 1;
      const i = slot.intensidade * pulso;
      slot.matFeixe.uniforms.uIntensidade.value = i;
      slot.matFeixe.uniforms.uTempo.value = tempo;
      slot.matPoca.uniforms.uIntensidade.value = i;
      slot.matPoca.uniforms.uTempo.value = tempo;
      slot.matLente.opacity = 0.95 * slot.intensidade;
      slot.matCaixa.opacity = 0.35 * slot.intensidade;
      slot.luz.intensity = 14 * i;
    }
    return algum;
  }

  function destruir() {
    for (const slot of slots) {
      cena.remove(slot.grupo);
      cena.remove(slot.feixe);
      cena.remove(slot.caixa);
      cena.remove(slot.lente);
      cena.remove(slot.luz);
      cena.remove(slot.luz.target);
      for (const g of slot.geos) g.dispose();
      for (const m of slot.mats) m.dispose();
      slot.luz.dispose?.();
    }
    if (luzesBase) {
      modoPalco = 0;
      aplicarModoPalco(0);
    }
  }

  return {
    definirDestinos,
    limpar,
    atualizar,
    destruir,
    estaAtivo: () => modoPalcoAlvo > 0 || modoPalco > 0.01,
  };
}
