import * as THREE from "three";
import { SO_CENARIO } from "../fisica-personagem.js";
import { criarGeometriaPoca } from "./geometrias-destrutiveis.js";
import { criarOpcoesParticula, criarParticulas } from "./particulas.js";
import { FURO_LIQUIDO, LIQUIDOS, TAMBOR, volumeTambor } from "./tipos-destrutiveis.js";

const G = 9.81;
const AREA_FURO = Math.PI * FURO_LIQUIDO.raio * FURO_LIQUIDO.raio;
const FUROS_POR_TAMBOR = 12;
/** Gotas por segundo por furo (cada uma leva sua parte do volume). */
const GOTAS_POR_SEGUNDO = 260;
/** Espessura da lâmina da poça (m): volume → área. */
const ESPESSURA_POCA = 0.003;
const POCA = { capacidade: 48, raioMaximo: 2.8, juntarACada: 0.5 };
/** Fogo na poça de óleo: duração e quanto óleo queima por segundo (m³/s). */
const FOGO_POCA = { duracao: 14, queima: 0.0012 };
const RAIO_CHAO_A_CADA = 0.25;
const MASSA_A_CADA = 0.2;
const TIPOS = Object.keys(LIQUIDOS);
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const BAIXO = { x: 0, y: -1, z: 0 };

/**
 * @typedef {{ local: THREE.Vector3, normal: THREE.Vector3, chao: number, proximoRaio: number }} FuroLiquido
 * @typedef {{
 *   tipo: keyof typeof LIQUIDOS, volume: number, furos: FuroLiquido[], proximaMassa: number,
 *   vazao: number,
 * }} EstadoLiquido
 *   vazao: m³/s saindo neste quadro (som do jorro)
 */

/**
 * Líquido dos tambores furados: cada furo abaixo do nível joga um jato com velocidade de
 * Torricelli (√(2 g h), h = altura do líquido acima do furo, no mundo: o tambor tombado ou rolando
 * vaza pelo lado certo), o tambor perde massa e as gotas que chegam ao chão viram poças que
 * crescem e se juntam. Poça de óleo pega fogo com explosão por perto.
 * @param {{
 *   fisica: Awaited<ReturnType<typeof import("../fisica-personagem.js").criarFisicaPersonagem>>,
 *   pai: THREE.Object3D,
 *   materiais: ReturnType<typeof import("./materiais-destrutiveis.js").criarMateriaisDestrutiveis>,
 *   fogo: ReturnType<typeof import("./fogo.js").criarFogo>,
 *   aoMudarMassa: (prop: object) => void,
 * }} opcoes
 */
export function criarLiquidos({ fisica, pai, materiais, fogo, aoMudarMassa }) {
  const volumeCheio = volumeTambor(1);
  /** Props com furo e líquido (os que precisam de conta no quadro). */
  const vazando = new Set();
  const gotas = criarParticulas(pai, { capacidade: 4000, suave: 0.45, aoPousar: pousar });
  const og = criarOpcoesParticula();
  const coresJato = TIPOS.map((t) => new THREE.Color(LIQUIDOS[t].corJato));

  const geoPoca = criarGeometriaPoca();
  const malhas = {};
  const pocas = [];
  for (const tipo of TIPOS) {
    const malha = new THREE.InstancedMesh(geoPoca, materiais.pocas[tipo], POCA.capacidade);
    malha.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    malha.frustumCulled = false;
    malha.receiveShadow = true;
    malha.renderOrder = 1;
    for (let i = 0; i < POCA.capacidade; i += 1) malha.setMatrixAt(i, ZERO);
    pai.add(malha);
    malhas[tipo] = { malha, proximo: 0, mudou: false };
    for (let i = 0; i < POCA.capacidade; i += 1) {
      pocas.push({ tipo, slot: i, ativo: false, centro: new THREE.Vector3(), volume: 0, raio: 0, raioAlvo: 0, fogo: 0, ordem: i });
    }
  }

  const rotPose = new THREE.Quaternion();
  const inversa = new THREE.Quaternion();
  const centro = new THREE.Vector3();
  const cima = new THREE.Vector3();
  const pMundo = new THREE.Vector3();
  const pSaida = new THREE.Vector3();
  const nMundo = new THREE.Vector3();
  const v = new THREE.Vector3();
  const origemRaio = new THREE.Vector3();
  const matriz = new THREE.Matrix4();
  const qPoca = new THREE.Quaternion();
  const escalaPoca = new THREE.Vector3();
  const lixo = new THREE.Vector3();
  let vazaoTotal = 0;
  let relogio = 0;
  let proximaJuncao = 0;

  /**
   * Estado inicial de líquido de um prop (tambor de óleo/água).
   * @param {keyof typeof LIQUIDOS} tipo
   * @param {number} nivel fração da altura
   * @returns {EstadoLiquido}
   */
  function criarEstado(tipo, nivel) {
    return { tipo, volume: volumeTambor(nivel), furos: [], proximaMassa: 0, vazao: 0 };
  }

  /** Massa do líquido que sobrou (kg). */
  function massa(estado) {
    return estado.volume * LIQUIDOS[estado.tipo].densidade;
  }

  /**
   * Fura o tambor: o furo guarda ponto e normal no espaço do tambor.
   * @param {{ pose: THREE.Matrix4, liquido: EstadoLiquido, colisor: object }} prop
   */
  function furar(prop, ponto, normal) {
    const est = prop.liquido;
    if (!est || est.furos.length >= FUROS_POR_TAMBOR) return;
    prop.pose.decompose(centro, rotPose, lixo);
    inversa.copy(rotPose).invert();
    const local = new THREE.Vector3().subVectors(ponto, centro).applyQuaternion(inversa);
    const n = new THREE.Vector3().copy(normal).applyQuaternion(inversa).normalize();
    est.furos.push({ local, normal: n, chao: -Infinity, proximoRaio: 0 });
    vazando.add(prop);
  }

  /** Altura do líquido no mundo (aproximação linear pelo volume na extensão vertical do tambor). */
  function superficie(estado) {
    const fracao = estado.volume / volumeCheio;
    const y = Math.abs(cima.y);
    const extensao = TAMBOR.altura * y + 2 * TAMBOR.raio * Math.sqrt(Math.max(0, 1 - y * y));
    return centro.y - extensao / 2 + fracao * extensao;
  }

  function atualizarTambor(prop, dt) {
    const est = prop.liquido;
    if (!prop.ativo || est.volume <= 1e-5) {
      est.vazao = 0;
      vazando.delete(prop);
      return;
    }
    prop.pose.decompose(centro, rotPose, lixo);
    cima.set(0, 1, 0).applyQuaternion(rotPose);
    const nivel = superficie(est);
    const indiceTipo = TIPOS.indexOf(est.tipo);
    let saiu = 0;
    est.vazao = 0;
    for (const furo of est.furos) {
      pMundo.copy(furo.local).applyQuaternion(rotPose).add(centro);
      const carga = nivel - pMundo.y;
      if (carga <= 0.004) continue;
      nMundo.copy(furo.normal).applyQuaternion(rotPose);
      const rapidez = Math.sqrt(2 * G * carga);
      const vazao = FURO_LIQUIDO.descarga * AREA_FURO * rapidez;
      const dv = Math.min(vazao * dt, est.volume - saiu);
      if (dv <= 0) break;
      saiu += dv;
      vazaoTotal += vazao;
      est.vazao += vazao;

      if (relogio >= furo.proximoRaio) {
        furo.proximoRaio = relogio + RAIO_CHAO_A_CADA;
        origemRaio.copy(pMundo).addScaledVector(nMundo, Math.min(0.6, rapidez * 0.25));
        const hit = fisica.lancarRaio(origemRaio, BAIXO, 6, SO_CENARIO, prop.colisor);
        furo.chao = hit ? hit.ponto.y : pMundo.y - 6;
      }
      const quantas = Math.max(1, Math.round(GOTAS_POR_SEGUNDO * dt * (0.4 + Math.min(1, rapidez / 3))));
      og.cor.copy(coresJato[indiceTipo]);
      og.corFim = null;
      og.alfa = est.tipo === "agua" ? 0.55 : 0.95;
      og.alfaFim = og.alfa;
      og.vida = 3;
      og.gravidade = 1;
      og.arrasto = 0.15;
      og.chao = furo.chao;
      og.carga = dv / quantas;
      og.etiqueta = indiceTipo;
      for (let k = 0; k < quantas; k += 1) {
        // Espalha a saída ao longo do quadro: o jato fica contínuo em vez de contas a cada quadro.
        const atraso = Math.random() * dt;
        v.copy(nMundo).multiplyScalar(rapidez * (0.94 + Math.random() * 0.08));
        v.x += (Math.random() - 0.5) * 0.08;
        v.y += (Math.random() - 0.5) * 0.08 - G * atraso;
        v.z += (Math.random() - 0.5) * 0.08;
        pSaida.copy(pMundo).addScaledVector(v, atraso);
        og.tamanho = 0.03 + Math.random() * 0.018 + Math.min(0.02, rapidez * 0.006);
        og.tamanhoFim = og.tamanho * 1.6;
        gotas.emitir(pSaida, v, og);
      }
    }
    if (saiu > 0) {
      est.volume = Math.max(0, est.volume - saiu);
      if (relogio >= est.proximaMassa || est.volume === 0) {
        est.proximaMassa = relogio + MASSA_A_CADA;
        aoMudarMassa(prop);
      }
    }
  }

  /** Gota no chão: engorda a poça do mesmo líquido mais perto ou abre uma nova. */
  function pousar(x, y, z, carga, etiqueta) {
    const tipo = TIPOS[etiqueta];
    let melhor = null;
    let menor = Infinity;
    for (const p of pocas) {
      if (!p.ativo || p.tipo !== tipo || Math.abs(p.centro.y - y) > 0.15) continue;
      const dx = p.centro.x - x;
      const dz = p.centro.z - z;
      const d2 = dx * dx + dz * dz;
      const alcance = p.raio + 0.25;
      if (d2 < alcance * alcance && d2 < menor) {
        menor = d2;
        melhor = p;
      }
    }
    if (!melhor) melhor = abrirPoca(tipo, x, y, z);
    melhor.volume += carga;
    melhor.raioAlvo = Math.min(POCA.raioMaximo, Math.sqrt(melhor.volume / (Math.PI * ESPESSURA_POCA)));
  }

  function abrirPoca(tipo, x, y, z) {
    const m = malhas[tipo];
    const slot = m.proximo;
    m.proximo = (m.proximo + 1) % POCA.capacidade;
    m.malha.count = Math.max(m.malha.count, slot + 1);
    const p = pocas[TIPOS.indexOf(tipo) * POCA.capacidade + slot];
    p.ativo = true;
    p.centro.set(x, y + 0.004 + (slot % 8) * 0.0007, z);
    p.volume = 0;
    p.raio = 0.05;
    p.raioAlvo = 0.05;
    p.fogo = 0;
    p.ordem = Math.random() * Math.PI * 2;
    return p;
  }

  function fecharPoca(p) {
    p.ativo = false;
    const m = malhas[p.tipo];
    m.malha.setMatrixAt(p.slot, ZERO);
    m.mudou = true;
  }

  /** Poças do mesmo líquido que se tocam viram uma só (a maior engole a menor). */
  function juntar() {
    for (let i = 0; i < pocas.length; i += 1) {
      const a = pocas[i];
      if (!a.ativo) continue;
      for (let j = i + 1; j < pocas.length; j += 1) {
        const b = pocas[j];
        if (!b.ativo || b.tipo !== a.tipo || Math.abs(a.centro.y - b.centro.y) > 0.15) continue;
        const d = Math.hypot(a.centro.x - b.centro.x, a.centro.z - b.centro.z);
        if (d > (a.raio + b.raio) * 0.6) continue;
        const [maior, menor] = a.volume >= b.volume ? [a, b] : [b, a];
        const t = menor.volume / Math.max(1e-6, maior.volume + menor.volume);
        maior.centro.x += (menor.centro.x - maior.centro.x) * t;
        maior.centro.z += (menor.centro.z - maior.centro.z) * t;
        maior.volume += menor.volume;
        maior.raioAlvo = Math.min(POCA.raioMaximo, Math.sqrt(maior.volume / (Math.PI * ESPESSURA_POCA)));
        maior.fogo = Math.max(maior.fogo, menor.fogo);
        fecharPoca(menor);
        if (!a.ativo) break;
      }
    }
  }

  function atualizar(dt) {
    relogio += dt;
    vazaoTotal = 0;
    for (const prop of vazando) atualizarTambor(prop, dt);
    gotas.atualizar(dt);
    if (relogio >= proximaJuncao) {
      proximaJuncao = relogio + POCA.juntarACada;
      juntar();
    }
    for (const p of pocas) {
      if (!p.ativo) continue;
      const m = malhas[p.tipo];
      if (p.fogo > 0) {
        p.fogo = Math.max(0, p.fogo - dt);
        p.volume = Math.max(0, p.volume - FOGO_POCA.queima * dt);
        const forca = Math.min(1, p.fogo / 2) * Math.min(1, (FOGO_POCA.duracao - p.fogo) / 0.4 + 0.3);
        fogo.poca(p.centro, p.raio, forca, dt);
        if (p.fogo === 0 || p.volume === 0) {
          fecharPoca(p);
          continue;
        }
        p.raioAlvo = Math.min(POCA.raioMaximo, Math.sqrt(p.volume / (Math.PI * ESPESSURA_POCA)));
      }
      if (Math.abs(p.raioAlvo - p.raio) < 0.002) continue;
      p.raio += (p.raioAlvo - p.raio) * Math.min(1, dt * 2.5);
      qPoca.setFromAxisAngle(cima.set(0, 1, 0), p.ordem);
      escalaPoca.set(p.raio * 2, 1, p.raio * 2);
      matriz.compose(p.centro, qPoca, escalaPoca);
      m.malha.setMatrixAt(p.slot, matriz);
      m.mudou = true;
    }
    for (const tipo of TIPOS) {
      const m = malhas[tipo];
      if (!m.mudou) continue;
      m.malha.instanceMatrix.needsUpdate = true;
      m.mudou = false;
    }
  }

  /**
   * Explosão em `ponto`: poças de óleo inflamáveis ao alcance pegam fogo. Devolve quantas.
   */
  function inflamar(ponto, raio) {
    let acesas = 0;
    for (const p of pocas) {
      if (!p.ativo || !LIQUIDOS[p.tipo].inflamavel || p.fogo > 0) continue;
      if (Math.abs(p.centro.y - ponto.y) > raio) continue;
      const d = Math.hypot(p.centro.x - ponto.x, p.centro.z - ponto.z);
      if (d > raio + p.raio) continue;
      p.fogo = FOGO_POCA.duracao;
      acesas += 1;
    }
    return acesas;
  }

  /** Há poça em chamas tocando a região (para acender tambor explosivo por cima dela)? */
  function chamasEm(ponto, raio) {
    for (const p of pocas) {
      if (!p.ativo || p.fogo <= 0) continue;
      if (Math.abs(p.centro.y - ponto.y) > 1.2) continue;
      if (Math.hypot(p.centro.x - ponto.x, p.centro.z - ponto.z) < p.raio + raio) return true;
    }
    return false;
  }

  function limpar() {
    vazando.clear();
    gotas.limpar();
    for (const p of pocas) if (p.ativo) fecharPoca(p);
    for (const tipo of TIPOS) {
      const m = malhas[tipo];
      m.malha.count = 0;
      m.proximo = 0;
      m.malha.instanceMatrix.needsUpdate = true;
      m.mudou = false;
    }
  }

  return {
    criarEstado,
    massa,
    furar,
    atualizar,
    inflamar,
    chamasEm,
    /** Vazão somada de todos os furos neste quadro (m³/s), para o som do jorro. */
    get vazao() {
      return vazaoTotal;
    },
    get emChamas() {
      let n = 0;
      for (const p of pocas) if (p.ativo && p.fogo > 0) n += 1;
      return n;
    },
    limpar,
    liberar() {
      gotas.liberar();
      for (const tipo of TIPOS) {
        malhas[tipo].malha.removeFromParent();
        malhas[tipo].malha.dispose();
      }
      geoPoca.dispose();
    },
  };
}
