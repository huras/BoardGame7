import * as THREE from "three";
import { COM_ALVOS } from "../../fisica-personagem.js";

const CONFIG = {
  capacidade: 8,
  raio: 0.06,
  /** Saída do tubo: devagar e caindo um pouco antes de o motor acender. */
  ejecao: { tempo: 0.13, velocidade: 9, queda: 2.5 },
  cruzeiro: 46,
  aceleracao: 95,
  /** Giro máximo (rad/s): começa preguiçoso e fica mais ágil com o tempo de voo. */
  giro: [2.6, 8],
  /** Fração do tempo-até-o-alvo usada para antecipar o movimento dele. */
  antecipacao: 0.9,
  /** Explode a essa distância do alvo travado (drones mexem entre quadros). */
  espoleta: 0.42,
  vida: 4,
  /** Um sopro de fumaça a cada tantos metros voados. */
  passoRastro: 0.38,
};

const FRENTE = new THREE.Vector3(0, 0, 1);
const CIMA = new THREE.Vector3(0, 1, 0);

/**
 * Onde mirar numa parte travável: o centro dela (`centro`, das hitboxes das inimigas, cujo osso fica
 * na base do segmento) ou a posição do objeto (drones, já centrados).
 * @param {{ objeto: THREE.Object3D, centro?: THREE.Vector3 }} parte
 * @param {THREE.Vector3} saida
 */
export function centroDaParte(parte, saida) {
  return parte.centro ? saida.copy(parte.centro) : parte.objeto.getWorldPosition(saida);
}

/**
 * Mísseis em voo: pool fixo, corpo/ogiva/aletas/chama em InstancedMesh, guiagem por
 * perseguição com antecipação e giro limitado, varredura de esfera contra cenário e alvos,
 * espoleta de proximidade e rastro de fumaça espaçado pela distância (não pelo quadro).
 * @param {{
 *   cena: THREE.Scene,
 *   fisica: { varrerEsfera: Function },
 *   fumaca: ReturnType<typeof import("../efeitos/fumaca.js").criarFumaca>,
 *   aoExplodir: (ponto: THREE.Vector3, normal: THREE.Vector3) => void,
 * }} opcoes
 */
export function criarMisseis({ cena, fisica, fumaca, aoExplodir }) {
  const grupo = new THREE.Group();
  grupo.name = "misseis";
  cena.add(grupo);

  const geoCorpo = new THREE.CylinderGeometry(0.032, 0.032, 0.26, 10).rotateX(Math.PI / 2);
  const geoOgiva = new THREE.ConeGeometry(0.032, 0.09, 10).rotateX(Math.PI / 2).translate(0, 0, 0.175);
  const geoAleta = new THREE.BoxGeometry(0.14, 0.004, 0.06).translate(0, 0, -0.1);
  const geoChama = new THREE.ConeGeometry(0.028, 0.18, 8).rotateX(-Math.PI / 2).translate(0, 0, -0.22);
  const matCorpo = new THREE.MeshStandardMaterial({ color: 0xe8ecf2, roughness: 0.4, metalness: 0.2 });
  const matOgiva = new THREE.MeshStandardMaterial({ color: 0xe0352b, roughness: 0.35 });
  const matAleta = new THREE.MeshStandardMaterial({ color: 0x30343c, roughness: 0.5, metalness: 0.4 });
  const matChama = new THREE.MeshBasicMaterial({
    color: 0xffb347,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const disposaveis = [geoCorpo, geoOgiva, geoAleta, geoChama, matCorpo, matOgiva, matAleta, matChama];

  const instanciar = (geo, mat, sombra) => {
    const m = new THREE.InstancedMesh(geo, mat, CONFIG.capacidade);
    m.count = 0;
    m.frustumCulled = false;
    m.castShadow = sombra;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    grupo.add(m);
    return m;
  };
  const corpos = instanciar(geoCorpo, matCorpo, true);
  const ogivas = instanciar(geoOgiva, matOgiva, true);
  const aletasH = instanciar(geoAleta, matAleta, false);
  const aletasV = instanciar(geoAleta, matAleta, false);
  const chamas = instanciar(geoChama, matChama, false);
  const malhas = [corpos, ogivas, aletasH, aletasV, chamas];

  const misseis = Array.from({ length: CONFIG.capacidade }, () => ({
    pos: new THREE.Vector3(),
    dir: new THREE.Vector3(),
    velocidade: 0,
    idade: 0,
    rolagem: 0,
    /** @type {{ objeto: THREE.Object3D, atingivel: boolean } | null} */
    alvo: null,
    alvoAnterior: new THREE.Vector3(),
    temAnterior: false,
    /** Sem trava: ponto mirado no disparo (centro da retícula), seguido até passar por ele. */
    ponto: new THREE.Vector3(),
    temPonto: false,
    rastro: 0,
  }));
  let n = 0;

  const proximo = new THREE.Vector3();
  const alvoPos = new THREE.Vector3();
  const alvoVel = new THREE.Vector3();
  const desejada = new THREE.Vector3();
  const ponto = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const sopro = new THREE.Vector3();
  const velSopro = new THREE.Vector3();
  const giroQ = new THREE.Quaternion();
  const identidade = new THREE.Quaternion();
  const rot = new THREE.Quaternion();
  const rolagemQ = new THREE.Quaternion();
  const quartoDeVolta = new THREE.Quaternion().setFromAxisAngle(FRENTE, Math.PI / 2);
  const um = new THREE.Vector3(1, 1, 1);
  const escalaChama = new THREE.Vector3();
  const matriz = new THREE.Matrix4();

  /**
   * @param {THREE.Vector3} origem
   * @param {THREE.Vector3} direcao unitária
   * @param {{ objeto: THREE.Object3D, atingivel: boolean } | null} alvo parte travada (ou reto)
   * @param {THREE.Vector3 | null} [pontoMira] sem trava: ponto mirado, para a queda da ejeção e o
   *   tubo deslocado não tirarem o míssil do centro da retícula
   */
  function disparar(origem, direcao, alvo, pontoMira = null) {
    if (n >= CONFIG.capacidade) return false;
    const m = misseis[n];
    n += 1;
    m.pos.copy(origem);
    m.dir.copy(direcao);
    m.velocidade = CONFIG.ejecao.velocidade;
    m.idade = 0;
    m.rolagem = Math.random() * Math.PI;
    m.alvo = alvo;
    m.temPonto = !alvo && pontoMira !== null;
    if (m.temPonto) m.ponto.copy(pontoMira);
    m.temAnterior = false;
    m.rastro = 0;
    return true;
  }

  function remover(i) {
    const u = n - 1;
    if (i !== u) {
      const tmp = misseis[i];
      misseis[i] = misseis[u];
      misseis[u] = tmp;
    }
    misseis[u].alvo = null;
    misseis[u].temPonto = false;
    n = u;
  }

  function guiar(m, dt) {
    if (m.alvo && !m.alvo.atingivel) m.alvo = null;
    if (m.alvo) {
      centroDaParte(m.alvo, alvoPos);
      if (m.temAnterior && dt > 0) alvoVel.subVectors(alvoPos, m.alvoAnterior).divideScalar(dt);
      else alvoVel.set(0, 0, 0);
      m.alvoAnterior.copy(alvoPos);
      m.temAnterior = true;
    } else if (m.temPonto) {
      alvoPos.copy(m.ponto);
      alvoVel.set(0, 0, 0);
      // Passou pelo ponto (ou chegou nele): dali em diante segue reto.
      desejada.subVectors(alvoPos, m.pos);
      if (desejada.dot(m.dir) <= 0 || desejada.lengthSq() < 0.25) {
        m.temPonto = false;
        return;
      }
    } else return;
    if (m.idade < CONFIG.ejecao.tempo) return;

    const distancia = m.pos.distanceTo(alvoPos);
    const tempoAte = distancia / Math.max(1, m.velocidade);
    desejada.copy(alvoPos).addScaledVector(alvoVel, tempoAte * CONFIG.antecipacao).sub(m.pos).normalize();
    const angulo = Math.acos(THREE.MathUtils.clamp(m.dir.dot(desejada), -1, 1));
    if (angulo > 1e-4) {
      // Rumo a um ponto fixo o giro já é o máximo: só corrige a queda da ejeção e o tubo deslocado.
      const agilidade = m.alvo ? THREE.MathUtils.clamp((m.idade - CONFIG.ejecao.tempo) / 1.2, 0, 1) : 1;
      const passo = THREE.MathUtils.lerp(CONFIG.giro[0], CONFIG.giro[1], agilidade) * dt;
      giroQ.setFromUnitVectors(m.dir, desejada);
      m.dir.applyQuaternion(identidade.slerp(giroQ, Math.min(1, passo / angulo))).normalize();
      identidade.identity();
    }
  }

  /** Sopros de fumaça espaçados pela distância entre a posição antiga e a nova. */
  function soltarRastro(m, de, distancia) {
    m.rastro += distancia;
    while (m.rastro >= CONFIG.passoRastro) {
      m.rastro -= CONFIG.passoRastro;
      const t = m.rastro / Math.max(1e-4, distancia);
      sopro.copy(de).lerp(m.pos, 1 - t).addScaledVector(m.dir, -0.24);
      velSopro.set(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5).multiplyScalar(0.35);
      fumaca.emitir(sopro, { velocidade: velSopro, tamanho: [0.08, 0.5], vida: 1.5, cor: 0xb9b4ab, alfa: 0.5, subida: 0.25 });
    }
  }

  function explodirMissil(i, p, nrm) {
    aoExplodir(p, nrm);
    remover(i);
  }

  function atualizar(dt) {
    for (let i = n - 1; i >= 0; i -= 1) {
      const m = misseis[i];
      m.idade += dt;
      m.rolagem += dt * 9;
      if (m.idade < CONFIG.ejecao.tempo) {
        m.dir.addScaledVector(CIMA, -CONFIG.ejecao.queda * dt * 0.1).normalize();
      } else {
        m.velocidade = Math.min(CONFIG.cruzeiro, m.velocidade + CONFIG.aceleracao * dt);
      }
      guiar(m, dt);

      proximo.copy(m.pos).addScaledVector(m.dir, m.velocidade * dt);
      const hit = fisica.varrerEsfera(m.pos, proximo, CONFIG.raio, COM_ALVOS);
      if (hit) {
        ponto.lerpVectors(m.pos, proximo, hit.fracao);
        normal.set(hit.normal.x, hit.normal.y, hit.normal.z);
        if (normal.lengthSq() < 1e-6) normal.copy(m.dir).negate();
        else normal.normalize();
        explodirMissil(i, ponto, normal);
        continue;
      }
      ponto.copy(m.pos);
      m.pos.copy(proximo);
      if (m.idade >= CONFIG.ejecao.tempo) soltarRastro(m, ponto, ponto.distanceTo(m.pos));

      if (m.alvo && m.pos.distanceTo(alvoPos.copy(m.alvoAnterior)) < CONFIG.espoleta) {
        normal.copy(m.dir).negate();
        explodirMissil(i, m.pos, normal);
        continue;
      }
      if (m.idade > CONFIG.vida) explodirMissil(i, m.pos, normal.copy(CIMA));
    }
    desenhar();
  }

  function desenhar() {
    for (let i = 0; i < n; i += 1) {
      const m = misseis[i];
      rot.setFromUnitVectors(FRENTE, m.dir).multiply(rolagemQ.setFromAxisAngle(FRENTE, m.rolagem));
      matriz.compose(m.pos, rot, um);
      corpos.setMatrixAt(i, matriz);
      ogivas.setMatrixAt(i, matriz);
      aletasH.setMatrixAt(i, matriz);
      rot.multiply(quartoDeVolta);
      matriz.compose(m.pos, rot, um);
      aletasV.setMatrixAt(i, matriz);
      const motor = m.idade < CONFIG.ejecao.tempo ? 0.15 : 0.8 + Math.random() * 0.45;
      escalaChama.set(1 + Math.random() * 0.2, 1, motor);
      matriz.compose(m.pos, rot, escalaChama);
      chamas.setMatrixAt(i, matriz);
    }
    for (const malha of malhas) {
      malha.count = n;
      malha.instanceMatrix.needsUpdate = true;
    }
  }

  return {
    disparar,
    atualizar,
    get total() {
      return n;
    },
    limpar() {
        for (let i = 0; i < n; i += 1) {
        misseis[i].alvo = null;
        misseis[i].temPonto = false;
      }
      n = 0;
      desenhar();
    },
    liberar() {
      cena.remove(grupo);
      for (const malha of malhas) malha.dispose();
      for (const d of disposaveis) d.dispose();
    },
  };
}
