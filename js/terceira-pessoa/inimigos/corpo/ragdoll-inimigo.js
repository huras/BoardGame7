import * as THREE from "three";
import { SEGMENTOS, medirSegmento, meiaAlturaCapsula } from "./segmentos-corpo.js";

/**
 * Tempos do corpo caído (s): quanto fica no chão, quanto leva afundando enquanto solta fumaça, e o
 * limite de simulação (corpos que não dormem param de ser simulados depois disso).
 */
export const RAGDOLL = { noChao: 6, afundar: 1.6, profundidade: 1.1, simularAte: 7, amortecimento: 0.35, amortecimentoAngular: 1.4 };

const pTmp = new THREE.Vector3();
const qTmp = new THREE.Quaternion();
const qPai = new THREE.Quaternion();
const qA = new THREE.Quaternion();
const qB = new THREE.Quaternion();
const pA = new THREE.Vector3();
const pB = new THREE.Vector3();
const inv = new THREE.Quaternion();
const ancoraMundo = new THREE.Vector3();
const CIMA = new THREE.Vector3(0, 1, 0);

/** Ponto do mundo no espaço local de um corpo (posição + rotação). */
function paraLocal(pontoMundo, centro, rotacao, saida) {
  inv.copy(rotacao).invert();
  return saida.subVectors(pontoMundo, centro).applyQuaternion(inv);
}

/**
 * Ragdoll de uma inimiga: na morte, um corpo Rapier por segmento (as mesmas 11 formas das
 * hitboxes) unido ao pai por junta esférica, lançado com a velocidade que ela tinha mais o
 * impulso do golpe. Os ossos copiam os corpos (interpolados entre passos) até ela afundar e sumir.
 * Os corpos existem só enquanto ela está caída: nada de física parada por inimiga viva.
 * @param {{
 *   fisica: Awaited<ReturnType<typeof import("../../fisica-personagem.js").criarFisicaPersonagem>>,
 *   articulacoes: Record<string, THREE.Object3D>,
 *   grupo: THREE.Object3D,
 *   efeitos: ReturnType<typeof import("../../efeitos-mundo.js").criarEfeitosMundo>,
 * }} opcoes
 */
export function criarRagdollInimigo({ fisica, articulacoes, grupo, efeitos }) {
  /** @type {{ s: object, corpo: object, osso: THREE.Object3D, offsetRot: THREE.Quaternion, offsetPos: THREE.Vector3 }[]} */
  let partes = [];
  let tempo = 0;
  let ativo = false;
  let afundado = 0;
  let simulando = false;
  const centro = new THREE.Vector3();
  const rotacao = new THREE.Quaternion();

  /**
   * @param {{
   *   velocidade: { x: number, y: number, z: number },
   *   impulso: THREE.Vector3 | null, ponto: THREE.Vector3 | null, segmento: string | null,
   *   explosao: { centro: THREE.Vector3, forca: number } | null,
   * }} golpe
   */
  function derrubar({ velocidade, impulso, ponto, segmento, explosao }) {
    liberarCorpos();
    grupo.updateMatrixWorld(true);
    const porNome = new Map();
    for (const s of SEGMENTOS) {
      const comprimento = medirSegmento(s, articulacoes, centro, rotacao);
      const forma =
        s.zona === "cabeca" ? { tipo: "bola", raio: s.raio } : { tipo: "capsula", meiaAltura: meiaAlturaCapsula(comprimento, s.raio), raio: s.raio };
      const corpo = fisica.criarCorpoDinamico({
        forma,
        posicao: centro,
        rotacao,
        massa: s.massa,
        atrito: 0.9,
        restituicao: 0.05,
        amortecimentoLinear: RAGDOLL.amortecimento,
        amortecimentoAngular: RAGDOLL.amortecimentoAngular,
        grupo: "ragdoll",
        dormindo: false,
      });
      const osso = articulacoes[s.de];
      osso.getWorldQuaternion(qTmp);
      osso.getWorldPosition(pTmp);
      const parte = {
        s,
        corpo,
        osso,
        offsetRot: rotacao.clone().invert().multiply(qTmp),
        offsetPos: paraLocal(pTmp, centro, rotacao, new THREE.Vector3()),
        centro: centro.clone(),
        rotacao: rotacao.clone(),
      };
      partes.push(parte);
      porNome.set(s.nome, parte);
      fisica.definirVelocidade(corpo, velocidade, { x: 0, y: 0, z: 0 });
    }
    // Juntas no ponto em que o filho nasce do pai.
    for (const p of partes) {
      if (!p.s.pai) continue;
      const pai = porNome.get(p.s.pai);
      p.osso.getWorldPosition(ancoraMundo);
      const a = paraLocal(ancoraMundo, pai.centro, pai.rotacao, pA);
      const b = paraLocal(ancoraMundo, p.centro, p.rotacao, pB);
      fisica.unirCorpos(pai.corpo, p.corpo, { x: a.x, y: a.y, z: a.z }, { x: b.x, y: b.y, z: b.z });
    }
    if (impulso && ponto) {
      const alvo = porNome.get(segmento) ?? porNome.get("peito");
      fisica.aplicarImpulso(alvo.corpo, impulso, ponto);
    }
    if (explosao) {
      for (const p of partes) {
        pTmp.subVectors(p.centro, explosao.centro);
        const d = Math.max(0.6, pTmp.length());
        pTmp.normalize();
        pTmp.y = Math.abs(pTmp.y) + 0.6;
        pTmp.normalize().multiplyScalar((explosao.forca * p.s.massa) / d);
        fisica.aplicarImpulso(p.corpo, pTmp, p.centro);
      }
    }
    tempo = 0;
    afundado = 0;
    ativo = true;
    simulando = true;
  }

  /** Copia a pose dos corpos (interpolada) para os ossos, pai antes do filho. */
  function copiarPose() {
    const alfa = fisica.alfa;
    for (const p of partes) {
      const { anterior, atual } = p.corpo;
      pA.set(anterior.p.x, anterior.p.y, anterior.p.z);
      pB.set(atual.p.x, atual.p.y, atual.p.z);
      pA.lerp(pB, alfa);
      qA.set(anterior.q.x, anterior.q.y, anterior.q.z, anterior.q.w);
      qB.set(atual.q.x, atual.q.y, atual.q.z, atual.q.w);
      qA.slerp(qB, alfa);
      // Rotação de mundo do osso = rotação do corpo × deslocamento guardado.
      qTmp.copy(qA).multiply(p.offsetRot);
      p.osso.parent.getWorldQuaternion(qPai);
      p.osso.quaternion.copy(qPai.invert().multiply(qTmp));
      if (!p.s.pai) {
        // Só o quadril anda: o resto pendura dele pelas rotações.
        pTmp.copy(p.offsetPos).applyQuaternion(qA).add(pA);
        p.osso.parent.worldToLocal(pTmp);
        p.osso.position.copy(pTmp);
      }
      p.osso.updateMatrixWorld(true);
    }
  }

  function liberarCorpos() {
    for (const p of partes) fisica.removerCorpo(p.corpo);
    partes = [];
    simulando = false;
  }

  /**
   * @param {number} dt
   * @returns {boolean} ainda caída (false: sumiu, pode renascer)
   */
  function atualizar(dt) {
    if (!ativo) return false;
    tempo += dt;
    if (simulando) {
      copiarPose();
      const dormindo = partes.every((p) => p.corpo.corpo.isSleeping());
      if (dormindo || tempo > RAGDOLL.simularAte) {
        // Parada: congela a pose atual e solta a física.
        liberarCorpos();
      }
    }
    if (tempo > RAGDOLL.noChao) {
      const antes = afundado;
      afundado = Math.min(1, (tempo - RAGDOLL.noChao) / RAGDOLL.afundar);
      if (simulando) liberarCorpos();
      grupo.position.y -= (afundado - antes) * RAGDOLL.profundidade;
      grupo.updateMatrixWorld(true);
      if (Math.floor(antes * 10) !== Math.floor(afundado * 10)) {
        articulacoes.Spine1.getWorldPosition(pTmp);
        pTmp.y = Math.max(pTmp.y, grupo.position.y + RAGDOLL.profundidade * 0.9);
        efeitos.fumaca.emitir(pTmp, { tamanho: [0.15, 0.7], vida: 1.4, cor: 0x2a2a30, alfa: 0.5, subida: 0.9 });
        if (afundado < 0.5) efeitos.vfx.faiscas(pTmp, CIMA, 0.9, 4, 0x7fc8ff, 0.7);
      }
      if (afundado >= 1) {
        ativo = false;
        grupo.visible = false;
        return false;
      }
    }
    return true;
  }

  return {
    derrubar,
    atualizar,
    get ativo() {
      return ativo;
    },
    /** Posição do peito caído (para efeitos e para o ímã da granada não puxar o corpo). */
    peito(saida) {
      return articulacoes.Spine1.getWorldPosition(saida);
    },
    encerrar() {
      liberarCorpos();
      ativo = false;
    },
  };
}
