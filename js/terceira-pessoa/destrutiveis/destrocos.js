import * as THREE from "three";
import {
  CHAPA,
  criarGeometriaChapa,
  criarGeometriaTabua,
  criarGeometriaTampaSolta,
} from "./geometrias-destrutiveis.js";
import { TAMBOR } from "./tipos-destrutiveis.js";

/** Segundos até um destroço começar a sumir (se já parou) e teto mesmo rolando. */
const VIDA = { parado: 6, maxima: 11, sumir: 0.9 };
const ESPESSURA_TABUA = 0.035;
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const UM = new THREE.Vector3(1, 1, 1);

/**
 * @typedef {{
 *   ativo: boolean, corpo: import("../fisica-personagem.js").CorpoDinamico | null,
 *   escala: THREE.Vector3, idade: number, sumindo: number, dormia: boolean,
 *   som: "tabua" | "chapa", ultimaBatida: number,
 * }} Destroco
 */

/**
 * Destroços físicos: tábuas e ripas do caixote quebrado (peças pré-fraturadas pela medida da
 * caixa) e chapas/tampas do tambor estourado. Pool por tipo de peça (o mais antigo é reciclado),
 * uma `InstancedMesh` por peça, corpos no grupo DESTROCO (não atrapalham personagem, câmera nem
 * tiros). Depois de parar, afundam e encolhem e o corpo sai do mundo.
 * @param {{
 *   fisica: Awaited<ReturnType<typeof import("../fisica-personagem.js").criarFisicaPersonagem>>,
 *   pai: THREE.Object3D,
 *   materiais: ReturnType<typeof import("./materiais-destrutiveis.js").criarMateriaisDestrutiveis>,
 * }} opcoes
 */
export function criarDestrocos({ fisica, pai, materiais }) {
  const pecas = {
    tabua: { geo: criarGeometriaTabua(), material: materiais.tabua, capacidade: 132, som: "tabua" },
    chapa: { geo: criarGeometriaChapa(), material: materiais.chapa, capacidade: 40, som: "chapa" },
    tampa: { geo: criarGeometriaTampaSolta(), material: materiais.tampaSolta, capacidade: 10, som: "chapa" },
  };
  /** handle do colisor → destroço (para o som das batidas) */
  const porColisor = new Map();
  for (const peca of Object.values(pecas)) {
    peca.malha = new THREE.InstancedMesh(peca.geo, peca.material, peca.capacidade);
    peca.malha.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    peca.malha.castShadow = true;
    peca.malha.receiveShadow = true;
    peca.malha.frustumCulled = false;
    peca.malha.count = 0;
    peca.proximo = 0;
    peca.ativos = 0;
    /** @type {Destroco[]} */
    peca.slots = Array.from({ length: peca.capacidade }, () => ({
      ativo: false,
      corpo: null,
      escala: new THREE.Vector3(1, 1, 1),
      idade: 0,
      sumindo: 0,
      dormia: false,
      som: peca.som,
      ultimaBatida: -1,
    }));
    for (let i = 0; i < peca.capacidade; i += 1) peca.malha.setMatrixAt(i, ZERO);
    pai.add(peca.malha);
  }

  const pos = new THREE.Vector3();
  const rot = new THREE.Quaternion();
  const qa = new THREE.Quaternion();
  const qb = new THREE.Quaternion();
  const escala = new THREE.Vector3();
  const matriz = new THREE.Matrix4();
  const local = new THREE.Vector3();
  const mundo = new THREE.Vector3();
  const rotPose = new THREE.Quaternion();
  const rotPeca = new THREE.Quaternion();
  const meias = new THREE.Vector3();
  const vel = new THREE.Vector3();
  const ang = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const nMundo = new THREE.Vector3();
  const lixo = new THREE.Vector3();
  const eixoY = new THREE.Vector3(0, 1, 0);

  function soltar(peca, i) {
    const s = peca.slots[i];
    if (!s.ativo) return;
    if (s.corpo) {
      porColisor.delete(s.corpo.colisor.handle);
      fisica.removerCorpo(s.corpo);
    }
    s.ativo = false;
    s.corpo = null;
    peca.ativos -= 1;
    peca.malha.setMatrixAt(i, ZERO);
  }

  /**
   * @param {"tabua" | "chapa" | "tampa"} nome
   * @param {THREE.Vector3} posicao
   * @param {THREE.Quaternion} rotacao
   * @param {THREE.Vector3} meiasColisor
   * @param {THREE.Vector3} escalaMalha escala da instância (tábua: a medida da peça; chapa/tampa: 1)
   */
  function lancar(nome, posicao, rotacao, meiasColisor, escalaMalha, massa, linear, angular) {
    const peca = pecas[nome];
    const i = peca.proximo;
    peca.proximo = (peca.proximo + 1) % peca.capacidade;
    soltar(peca, i);
    const corpo = fisica.criarCorpoDinamico({
      forma: { tipo: "caixa", meias: meiasColisor },
      posicao,
      rotacao,
      massa,
      atrito: 0.8,
      restituicao: 0.18,
      amortecimentoLinear: 0.1,
      amortecimentoAngular: 0.5,
      grupo: "destroco",
      forcaEvento: massa * 9.81 * 10,
      dormindo: false,
    });
    fisica.definirVelocidade(corpo, linear, angular);
    const s = peca.slots[i];
    s.ativo = true;
    s.corpo = corpo;
    s.escala.copy(escalaMalha);
    s.idade = 0;
    s.sumindo = 0;
    s.dormia = false;
    peca.ativos += 1;
    peca.malha.count = Math.max(peca.malha.count, i + 1);
    porColisor.set(corpo.colisor.handle, s);
    matriz.compose(posicao, rotacao, escalaMalha);
    peca.malha.setMatrixAt(i, matriz);
    peca.malha.instanceMatrix.needsUpdate = true;
  }

  /** Velocidade de uma peça: herda a do prop, sai de `origem` e da própria face, com giro. */
  function velocidadePeca(base, origem, forca, normal) {
    dir.subVectors(mundo, origem);
    if (dir.lengthSq() < 1e-6) dir.copy(normal);
    dir.normalize();
    vel.copy(base)
      .addScaledVector(dir, forca * (0.55 + Math.random() * 0.6))
      .addScaledVector(normal, 0.8 + Math.random() * 1.2);
    vel.y += 0.6 + Math.random() * 1.6;
    ang.set((Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12);
  }

  /**
   * Caixote vira 18 tábuas (3 por face) e 4 ripas de quina.
   * @param {THREE.Matrix4} pose matriz do caixote sem escala
   * @param {number} lado aresta (m)
   * @param {THREE.Vector3} velBase velocidade do caixote ao quebrar
   * @param {THREE.Vector3} origem de onde veio a força (ponto do tiro ou centro da explosão)
   * @param {number} forca m/s que a força dá às peças
   */
  function quebrarCaixa(pose, lado, velBase, origem, forca) {
    pose.decompose(lixo, rotPose, lixo);
    // Tábuas estreitas o bastante para não nascerem dentro das ripas de quina (sem empurrão falso).
    const meio = lado / 2 - ESPESSURA_TABUA / 2;
    const largura = lado * 0.25;
    const comprimento = lado * 0.8;
    for (const [nx, ny, nz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
      for (let k = -1; k <= 1; k += 1) {
        const desvio = k * lado * 0.27;
        if (nx) {
          local.set(nx * meio, 0, desvio);
          meias.set(ESPESSURA_TABUA / 2, comprimento / 2, largura / 2);
        } else if (ny) {
          local.set(desvio, ny * meio, 0);
          meias.set(largura / 2, ESPESSURA_TABUA / 2, comprimento / 2);
        } else {
          local.set(desvio, 0, nz * meio);
          meias.set(largura / 2, comprimento / 2, ESPESSURA_TABUA / 2);
        }
        mundo.copy(local).applyMatrix4(pose);
        nMundo.set(nx, ny, nz).applyQuaternion(rotPose);
        velocidadePeca(velBase, origem, forca, nMundo);
        escala.copy(meias).multiplyScalar(2);
        lancar("tabua", mundo, rotPose, meias, escala, 0.9, vel, ang);
      }
    }
    const ripa = lado * 0.09;
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      local.set(sx * (lado / 2 - ripa / 2), 0, sz * (lado / 2 - ripa / 2));
      mundo.copy(local).applyMatrix4(pose);
      nMundo.set(sx, 0, sz).normalize().applyQuaternion(rotPose);
      velocidadePeca(velBase, origem, forca * 0.8, nMundo);
      meias.set(ripa / 2, lado / 2, ripa / 2);
      escala.copy(meias).multiplyScalar(2);
      lancar("tabua", mundo, rotPose, meias, escala, 1.4, vel, ang);
    }
  }

  /**
   * Tambor estourado: 8 chapas rasgadas (duas fileiras) e as duas tampas.
   * @param {THREE.Matrix4} pose matriz do tambor sem escala
   * @param {THREE.Vector3} velBase
   */
  function estourarTambor(pose, velBase) {
    pose.decompose(lixo, rotPose, lixo);
    const raio = TAMBOR.raio * 0.9;
    for (const fileira of [-1, 1]) {
      for (let k = 0; k < 4; k += 1) {
        const a = (k / 4) * Math.PI * 2 + (fileira > 0 ? Math.PI / 4 : 0) + (Math.random() - 0.5) * 0.4;
        local.set(Math.sin(a) * raio, (fileira * CHAPA.altura) / 2, Math.cos(a) * raio);
        mundo.copy(local).applyMatrix4(pose);
        rotPeca.setFromAxisAngle(eixoY, a);
        rot.multiplyQuaternions(rotPose, rotPeca);
        nMundo.set(Math.sin(a), 0.3 * fileira, Math.cos(a)).normalize().applyQuaternion(rotPose);
        vel.copy(velBase).addScaledVector(nMundo, 7 + Math.random() * 6);
        vel.y += 3 + Math.random() * 5;
        ang.set((Math.random() - 0.5) * 22, (Math.random() - 0.5) * 22, (Math.random() - 0.5) * 22);
        lancar("chapa", mundo, rot, CHAPA.meias, UM, 1.6, vel, ang);
      }
    }
    for (const lado of [-1, 1]) {
      local.set(0, (lado * TAMBOR.altura) / 2, 0);
      mundo.copy(local).applyMatrix4(pose);
      nMundo.set(0, lado, 0).applyQuaternion(rotPose);
      vel.copy(velBase).addScaledVector(nMundo, lado > 0 ? 10 + Math.random() * 4 : 3);
      vel.x += (Math.random() - 0.5) * 3;
      vel.z += (Math.random() - 0.5) * 3;
      ang.set((Math.random() - 0.5) * 16, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 16);
      meias.set(TAMBOR.raio * 0.7, 0.012, TAMBOR.raio * 0.7);
      lancar("tampa", mundo, rotPose, meias, UM, 1.2, vel, ang);
    }
  }

  /** Pose interpolada, idade, sumiço. */
  function atualizar(dt, alfa) {
    for (const peca of Object.values(pecas)) {
      if (peca.ativos === 0) continue;
      let mudou = false;
      for (let i = 0; i < peca.malha.count; i += 1) {
        const s = peca.slots[i];
        if (!s.ativo) continue;
        s.idade += dt;
        const parado = s.corpo.corpo.isSleeping();
        if (s.sumindo === 0 && ((parado && s.idade > VIDA.parado) || s.idade > VIDA.maxima)) s.sumindo = 1e-4;
        if (s.sumindo > 0) {
          s.sumindo += dt / VIDA.sumir;
          if (s.sumindo >= 1) {
            soltar(peca, i);
            mudou = true;
            continue;
          }
        } else if (parado && s.dormia) {
          continue;
        }
        s.dormia = parado;
        const { anterior: a, atual: b } = s.corpo;
        pos.set(a.p.x + (b.p.x - a.p.x) * alfa, a.p.y + (b.p.y - a.p.y) * alfa, a.p.z + (b.p.z - a.p.z) * alfa);
        qa.set(a.q.x, a.q.y, a.q.z, a.q.w);
        qb.set(b.q.x, b.q.y, b.q.z, b.q.w);
        rot.slerpQuaternions(qa, qb, alfa);
        const encolher = 1 - s.sumindo;
        pos.y -= s.sumindo * 0.08;
        escala.copy(s.escala).multiplyScalar(encolher);
        matriz.compose(pos, rot, escala);
        peca.malha.setMatrixAt(i, matriz);
        mudou = true;
      }
      if (mudou) peca.malha.instanceMatrix.needsUpdate = true;
    }
  }

  function limpar() {
    for (const peca of Object.values(pecas)) {
      for (let i = 0; i < peca.capacidade; i += 1) soltar(peca, i);
      peca.malha.count = 0;
      peca.proximo = 0;
      peca.malha.instanceMatrix.needsUpdate = true;
    }
  }

  return {
    quebrarCaixa,
    estourarTambor,
    atualizar,
    /** Destroço dono do colisor (batidas), ou undefined. */
    doColisor(handle) {
      return porColisor.get(handle);
    },
    get total() {
      let t = 0;
      for (const peca of Object.values(pecas)) t += peca.ativos;
      return t;
    },
    limpar,
    liberar() {
      limpar();
      for (const peca of Object.values(pecas)) {
        peca.malha.removeFromParent();
        peca.malha.dispose();
        peca.geo.dispose();
      }
    },
  };
}
