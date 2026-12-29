/**
 * Progresso simulado ao pular estágios (debug): como se Key tivesse
 * limpo e coletado tudo nos mapas anteriores.
 */
import { NIVEL_DESBLOQUEIO_CAPTURA, SLOTS_ITEM_MAX } from "../params.js";
import { xpNecessarioParaSubir } from "../motor/experiencia.js";
import { ganhosPiso } from "../motor/crescimento.js";
import { CLASSES } from "./unidades.js";
import {
  CATALOGO_ITENS,
  TIPOS_ITEM,
  criarInstanciaItem,
  obterDefItem,
} from "./itens.js";
import { ESTAGIOS, obterEstagio } from "./estagios.js";

/**
 * Base do Key no estágio 1 (antes de qualquer luta).
 * @param {object} [estagio1]
 */
function baseKeyDoEstagio1(estagio1) {
  const key =
    (estagio1?.criarUnidades?.() || []).find((u) => u.id === "j1") || null;
  const classe = CLASSES.espadachim;
  return {
    nivel: 1,
    xp: 0,
    hpMax: key?.hpMax ?? 5,
    atk: key?.atk ?? classe.atk,
    def: key?.def ?? classe.def,
    spd: key?.spd ?? classe.spd,
  };
}

/**
 * @param {object} estagio
 * @returns {object[]}
 */
function inimigosDoEstagio(estagio) {
  const lista = [];
  for (const u of estagio.criarUnidades?.() || []) {
    if (u.equipe === "inimigo") lista.push(u);
  }
  for (const u of estagio.criarUnidadesReveladas?.() || []) {
    if (u.equipe === "inimigo") lista.push(u);
  }
  for (const u of estagio.criarUnidadesOnda2?.() || []) {
    if (u.equipe === "inimigo") lista.push(u);
  }
  return lista;
}

/**
 * Simula level-ups a partir da base + XP total.
 * @param {object} base
 * @param {number} xpTotal
 */
function aplicarXpENiveis(base, xpTotal) {
  // Skip de estágio: só piso (sem rolls de chance)
  const unidadeFake = { classe: "espadachim" };
  let nivel = base.nivel;
  let xp = Math.max(0, xpTotal | 0);
  let hpMax = base.hpMax;
  let atk = base.atk;
  let def = base.def;
  let spd = base.spd;

  while (xp >= xpNecessarioParaSubir(nivel)) {
    xp -= xpNecessarioParaSubir(nivel);
    nivel += 1;
    const g = ganhosPiso(unidadeFake);
    hpMax += g.hpMax || 0;
    atk += g.atk || 0;
    def += g.def || 0;
    spd += g.spd || 0;
  }

  return { nivel, xp, hpMax, atk, def, spd, hp: hpMax };
}

/**
 * Progresso + flags de diálogo para entrar no estágio `indiceAlvo`
 * como se os anteriores tivessem sido zerados.
 *
 * @param {number} indiceAlvo 1-based
 * @returns {null | {
 *   progresso: object,
 *   jaFalouPrimeiroNivel: boolean,
 *   jaFalouCaptura: boolean,
 *   jaFalouPrimeiroGolpeSlime: boolean,
 *   jaFalouAvisoOutroSlime: boolean,
 * }}
 */
export function progressoAoEntrarNoEstagio(indiceAlvo) {
  const alvo = Math.max(1, Math.floor(Number(indiceAlvo) || 1));
  if (alvo <= 1) return null;

  const estagio1 = obterEstagio(1);
  const base = baseKeyDoEstagio1(estagio1);

  let xpTotal = 0;
  /** @type {object[]} */
  const itens = [
    criarInstanciaItem({
      id: "inv-relogio-chaves",
      tipo: TIPOS_ITEM.RELOGIO_TEMPORAL,
    }),
  ];
  /** @type {object[]} */
  const criaturas = [];
  let armaEquipada = null;
  let armaNome = null;

  for (const estagio of ESTAGIOS) {
    if (estagio.indice >= alvo) break;

    const inimigos = inimigosDoEstagio(estagio);
    // Estágio 2: captura 1 slime; estágio 3: captura a Slime Girl azul
    // (estágio 4: resgate das caçadoras + rosa/verde — sem captura obrigatória)
    let capturado = null;
    if (estagio.indice === 2) {
      capturado =
        inimigos.find((u) => u.classe === "slime") || inimigos[0] || null;
    } else if (estagio.indice === 3) {
      capturado =
        inimigos.find((u) => u.classe === "slimeGirl") || null;
    }

    for (const inimigo of inimigos) {
      if (capturado && inimigo.id === capturado.id) continue;
      const classe = CLASSES[inimigo.classe] || {};
      xpTotal += inimigo.xpDerrota ?? classe.xpDerrota ?? 100;
    }

    if (capturado) {
      criaturas.push({
        id: `cap_${capturado.id}`,
        nome: capturado.nome,
        classe: capturado.classe,
        nivel: capturado.nivel ?? 1,
        xp: 0,
        hpMax: capturado.hpMax,
        hp: capturado.hpMax,
        atk: capturado.atk,
        def: capturado.def,
        spd: capturado.spd,
        mov: capturado.mov,
        alcanceMin: capturado.alcanceMin,
        alcanceMax: capturado.alcanceMax,
        sprite: capturado.sprite,
        capturada: true,
        naoMove: false,
      });
    }

    for (const chao of estagio.criarItensChao?.() || []) {
      if (itens.length >= SLOTS_ITEM_MAX) break;
      const meta = obterDefItem(chao.tipo) || CATALOGO_ITENS[chao.tipo];
      const instancia = criarInstanciaItem({
        id: `inv-debug-${chao.id || chao.tipo}-${itens.length + 1}`,
        tipo: chao.tipo,
        nome: chao.nome || meta?.nome,
      });
      itens.push(instancia);
      if (
        meta?.categoria === "arma" ||
        chao.tipo === TIPOS_ITEM.BASTAO ||
        chao.tipo === TIPOS_ITEM.ESPADA_ISEKAI
      ) {
        armaEquipada = instancia.tipo;
        armaNome = instancia.nome;
      }
    }
  }

  const stats = aplicarXpENiveis(base, xpTotal);

  return {
    progresso: {
      ...stats,
      armaEquipada,
      armaNome,
      itens,
      criaturas,
      timelineDesbloqueada: false,
    },
    jaFalouPrimeiroNivel: stats.nivel >= 2,
    jaFalouCaptura: stats.nivel >= NIVEL_DESBLOQUEIO_CAPTURA,
    // Estágio 1 já foi “zerado” se pulou além dele
    jaFalouPrimeiroGolpeSlime: alvo > 1,
    jaFalouAvisoOutroSlime: alvo > 1,
    // Cenas pós-captura já “vistas” se pulou além do estágio em que ocorrem
    jaFalouCenaSlimeCapturado: alvo > 2,
    jaFalouCenaSlimeGirlCapturada: alvo > 3,
  };
}
