/** Piso + chance (%): ganho = fixo + (roll chance → +1). */
const C = {
  /** Ex-2 */ forte: { fixo: 1, chance: 55 },
  /** Ex-1 */ medio: { fixo: 0, chance: 50 },
  /** Ex-0 */ fraco: { fixo: 0, chance: 25 },
};

/** Classes / presets de unidades demo. */
export const CLASSES = {
  espadachim: {
    classe: "espadachim",
    mov: 5,
    alcanceMin: 1,
    alcanceMax: 1,
    atk: 9,
    def: 5,
    spd: 8,
    hpMax: 28,
    xpGolpe: 30,
    xpDerrota: 100,
    crescimentos: {
      hpMax: C.forte,
      atk: C.medio,
      def: C.medio,
      spd: C.medio,
    },
  },
  lanceiro: {
    classe: "lanceiro",
    mov: 4,
    alcanceMin: 1,
    alcanceMax: 1,
    atk: 10,
    def: 7,
    spd: 5,
    hpMax: 32,
    xpGolpe: 30,
    xpDerrota: 100,
    crescimentos: {
      hpMax: C.forte,
      atk: C.medio,
      def: C.medio,
      spd: C.fraco,
    },
  },
  arqueiro: {
    classe: "arqueiro",
    mov: 5,
    alcanceMin: 2,
    alcanceMax: 2,
    atk: 8,
    def: 3,
    spd: 7,
    hpMax: 24,
    xpGolpe: 30,
    xpDerrota: 100,
    crescimentos: {
      hpMax: C.medio,
      atk: C.medio,
      def: C.fraco,
      spd: C.medio,
    },
  },
  cavaleiro: {
    classe: "cavaleiro",
    mov: 6,
    alcanceMin: 1,
    alcanceMax: 1,
    atk: 8,
    def: 6,
    spd: 9,
    hpMax: 26,
    xpGolpe: 30,
    xpDerrota: 100,
    crescimentos: {
      hpMax: C.medio,
      atk: C.medio,
      def: C.medio,
      spd: C.medio,
    },
  },
  mago: {
    classe: "mago",
    mov: 4,
    alcanceMin: 1,
    alcanceMax: 2,
    atk: 11,
    def: 2,
    spd: 6,
    hpMax: 20,
    xpGolpe: 30,
    xpDerrota: 100,
    crescimentos: {
      hpMax: C.medio,
      atk: C.medio,
      def: C.fraco,
      spd: C.medio,
    },
  },
  slime: {
    classe: "slime",
    mov: 3,
    alcanceMin: 1,
    alcanceMax: 1,
    atk: 4,
    def: 2,
    spd: 3,
    atravessaAgua: true,
    // Key atk 9 − def 2 = 7 → 2 hits (12 HP); crítico 11 ainda deixa vivo
    hpMax: 12,
    // Recompensa total por slime = 100 XP (golpes + complemento no kill)
    xpGolpe: 30,
    xpDerrota: 100,
    crescimentos: {
      hpMax: C.medio,
      atk: C.medio,
      def: C.fraco,
      spd: C.fraco,
    },
  },
  /**
   * Bone Skirmisher — infantaria base da facção osso.
   * Frontline/flanker rápida: alto MOV/SPD, armadura mínima, hit-and-run.
   */
  boneSkirmisher: {
    classe: "boneSkirmisher",
    rotulo: "Bone Skirmisher",
    mov: 6,
    alcanceMin: 1,
    alcanceMax: 1,
    atk: 7,
    def: 3,
    spd: 10,
    hpMax: 22,
    xpGolpe: 30,
    xpDerrota: 100,
    crescimentos: {
      hpMax: C.medio,
      atk: C.medio,
      def: C.fraco,
      spd: C.forte,
    },
  },
  /** Brekka / veteranas de lança — mais firmes que skirmishers. */
  goblinGuerrilha: {
    classe: "goblinGuerrilha",
    rotulo: "Guerrilheira Tribal",
    mov: 5,
    alcanceMin: 1,
    alcanceMax: 1,
    atk: 8,
    def: 5,
    spd: 7,
    hpMax: 26,
    xpGolpe: 30,
    xpDerrota: 100,
    crescimentos: {
      hpMax: C.forte,
      atk: C.medio,
      def: C.medio,
      spd: C.medio,
    },
  },
  /** Suporte: combate fraco; cura com Totem Ancestral. */
  herbalista: {
    classe: "herbalista",
    mov: 5,
    alcanceMin: 1,
    alcanceMax: 1,
    atk: 6,
    def: 4,
    spd: 7,
    hpMax: 24,
    xpGolpe: 30,
    xpDerrota: 100,
    crescimentos: {
      hpMax: C.medio,
      atk: C.fraco,
      def: C.medio,
      spd: C.medio,
    },
  },
  slimeGirl: {
    classe: "slimeGirl",
    // mov usado quando o jogador captura; como inimiga a IA respeita naoMove
    mov: 3,
    naoMove: true,
    invocaSlimes: true,
    atravessaAgua: true,
    alcanceMin: 2,
    alcanceMax: 2,
    atk: 7,
    def: 4,
    spd: 4,
    hpMax: 28,
    xpGolpe: 30,
    xpDerrota: 100,
    crescimentos: {
      hpMax: C.forte,
      atk: C.medio,
      def: C.medio,
      spd: C.fraco,
    },
  },
  slimeGirlRosa: {
    classe: "slimeGirlRosa",
    mov: 3,
    naoMove: true,
    invocaSlimes: true,
    atravessaAgua: true,
    statusAoHit: "veneno",
    alcanceMin: 2,
    alcanceMax: 2,
    atk: 7,
    def: 4,
    spd: 5,
    hpMax: 26,
    xpGolpe: 30,
    xpDerrota: 100,
    crescimentos: {
      hpMax: C.forte,
      atk: C.medio,
      def: C.medio,
      spd: C.fraco,
    },
  },
  slimeGirlVerde: {
    classe: "slimeGirlVerde",
    mov: 3,
    naoMove: true,
    invocaSlimes: true,
    atravessaAgua: true,
    statusAoHit: "acido",
    alcanceMin: 2,
    alcanceMax: 2,
    atk: 8,
    def: 4,
    spd: 4,
    hpMax: 26,
    xpGolpe: 30,
    xpDerrota: 100,
    crescimentos: {
      hpMax: C.forte,
      atk: C.medio,
      def: C.medio,
      spd: C.fraco,
    },
  },
  lobo: {
    classe: "lobo",
    mov: 6,
    alcanceMin: 1,
    alcanceMax: 1,
    atk: 9,
    def: 4,
    spd: 9,
    hpMax: 20,
    xpGolpe: 30,
    xpDerrota: 100,
    crescimentos: {
      hpMax: C.medio,
      atk: C.medio,
      def: C.fraco,
      spd: C.medio,
    },
  },
  goblinRival: {
    classe: "goblinRival",
    marcaRainhaDemonio: true,
    mov: 5,
    alcanceMin: 1,
    alcanceMax: 1,
    atk: 8,
    def: 4,
    spd: 7,
    hpMax: 22,
    xpGolpe: 30,
    xpDerrota: 100,
    crescimentos: {
      hpMax: C.forte,
      atk: C.medio,
      def: C.medio,
      spd: C.medio,
    },
  },
  goblinChefe: {
    classe: "goblinChefe",
    mov: 4,
    alcanceMin: 1,
    alcanceMax: 1,
    atk: 10,
    def: 7,
    spd: 5,
    hpMax: 34,
    xpGolpe: 30,
    xpDerrota: 100,
    crescimentos: {
      hpMax: C.forte,
      atk: C.medio,
      def: C.medio,
      spd: C.fraco,
    },
  },
  /** Segmento de paliçada — alvo de combate; não age nem se move. */
  palicada: {
    classe: "palicada",
    mov: 0,
    alcanceMin: 0,
    alcanceMax: 0,
    atk: 0,
    def: 6,
    spd: 0,
    hpMax: 6,
    xpGolpe: 0,
    xpDerrota: 0,
    naoMove: true,
    estrutura: true,
    crescimentos: {
      hpMax: C.fraco,
      atk: C.fraco,
      def: C.fraco,
      spd: C.fraco,
    },
  },
};

/**
 * Rótulo de UI da classe (fallback: id técnico).
 * @param {string | { classe?: string } | null | undefined} classeOuUnidade
 */
export function obterRotuloClasse(classeOuUnidade) {
  const id =
    typeof classeOuUnidade === "string"
      ? classeOuUnidade
      : classeOuUnidade?.classe;
  if (!id) return "?";
  return CLASSES[id]?.rotulo || id;
}

/**
 * @param {object} def
 * @returns {object}
 */
export function criarUnidade(def) {
  const base = CLASSES[def.classe] || CLASSES.espadachim;
  const hpMax = def.hpMax ?? base.hpMax;
  return {
    id: def.id,
    nome: def.nome,
    equipe: def.equipe,
    classe: base.classe,
    x: def.x,
    y: def.y,
    hp: def.hp ?? hpMax,
    hpMax,
    mov: def.mov ?? base.mov,
    alcanceMin: def.alcanceMin ?? base.alcanceMin,
    alcanceMax: def.alcanceMax ?? base.alcanceMax,
    atk: def.atk ?? base.atk,
    def: def.def ?? base.def,
    spd: def.spd ?? base.spd,
    nivel: def.nivel ?? 1,
    xp: def.xp ?? 0,
    xpGolpe: def.xpGolpe ?? base.xpGolpe ?? 15,
    xpDerrota: def.xpDerrota ?? base.xpDerrota ?? 100,
    xpConcedida: 0,
    armaEquipada: def.armaEquipada ?? null,
    armaNome: def.armaNome ?? null,
    itens: Array.isArray(def.itens)
      ? def.itens.map((i) => ({ ...i }))
      : [],
    capturada: def.capturada ?? false,
    capturavel: def.capturavel !== false,
    sprite: def.sprite || null,
    retrato: def.retrato || null,
    naoMove: Boolean(def.naoMove ?? base.naoMove),
    estrutura: Boolean(def.estrutura ?? base.estrutura),
    invocaSlimes: Boolean(def.invocaSlimes ?? base.invocaSlimes),
    atravessaAgua: Boolean(def.atravessaAgua ?? base.atravessaAgua),
    statusAoHit: def.statusAoHit ?? base.statusAoHit ?? null,
    invocadoraId: def.invocadoraId ?? null,
    status: def.status ? { ...def.status } : {},
    /** Se definido, a IA só considera alvos dessas classes. */
    iaSomenteClasses: Array.isArray(def.iaSomenteClasses)
      ? [...def.iaSomenteClasses]
      : null,
    /** Se vivo/alcançável, a IA prioriza este id (ex.: Chefe no estágio 5). */
    iaAlvoIdPreferido: def.iaAlvoIdPreferido ?? null,
    /**
     * IA reativa: só ataca/aproxima se já houver alvo no alcance de movimento+ataque.
     * Sem alvo em alcance, espera no tile (não persegue pelo mapa).
     */
    iaReativa: Boolean(def.iaReativa),
    /** Oculta no mapa até revelarPeca no diálogo. */
    ocultaAteCena: Boolean(def.ocultaAteCena),
    /** Espia o protagonista — conta na aura de XP mesmo fora do raio visual. */
    espiando: Boolean(def.espiando),
    /** IA só espera (ex.: Chefe observando o comando). */
    somenteObserva: Boolean(def.somenteObserva),
    /** Marca de onda (ex.: "assaltoLobos") — outros podem segurar enquanto isto viver. */
    marcadorOnda: def.marcadorOnda ?? null,
    /** Enquanto existir aliado vivo com este marcadorOnda, não se move (pode reagir no tile). */
    segurarEnquantoMarcador: def.segurarEnquantoMarcador ?? null,
    /** Líder do stack no tile (solo = true). */
    ehLiderGrupo: def.ehLiderGrupo !== false,
    /**
     * Lore: marcada pela Rainha Demônio — pode subir de nível sem Yuusha.
     * Sem marca e longe do protagonista, só equipamento fortalece.
     */
    marcaRainhaDemonio: Boolean(
      def.marcaRainhaDemonio ?? base.marcaRainhaDemonio,
    ),
    jaAgida: false,
    viva: true,
  };
}
