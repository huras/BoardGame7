/**
 * Dados das instalações quebráveis do mapa (sem Three.js): lâmpadas, telas, consoles e racks de
 * servidor. São fixas (colisor estático): quebram, apagam, soltam faísca e fumaça, mas não voam.
 * O dano usa a mesma escala dos props (`danoDoAcerto`, `EXPLOSAO.dano`).
 */

/**
 * vida: dano até quebrar (1 = qualquer tiro); raio: alcance da explosão medido da borda;
 * som: material do impacto depois de quebrada (casco); vidro: cor dos cacos ao quebrar;
 * luz: cor do clarão ao estourar (null = sem clarão); balanca: pendente que balança no cabo.
 */
export const TIPOS_INSTALACAO = {
  luminaria: { vida: 1, raio: 0.45, som: "metalOco", vidro: 0xf4ecd8, luz: 0xffe6c0, balanca: true, cacos: 46 },
  luminariaFria: { vida: 1, raio: 0.45, som: "metalOco", vidro: 0xdde9ff, luz: 0xd4e6ff, balanca: true, cacos: 46 },
  regua: { vida: 1, raio: 0.4, som: "aco", vidro: 0xdde9ff, luz: 0xd4e6ff, balanca: false, cacos: 30 },
  holofote: { vida: 1, raio: 0.4, som: "aco", vidro: 0xf4ecd8, luz: 0xffe6c0, balanca: false, cacos: 26 },
  farol: { vida: 1, raio: 0.2, som: "metalCheio", vidro: 0xf4ecd8, luz: 0xffe6c0, balanca: false, cacos: 12 },
  giroflex: { vida: 1, raio: 0.2, som: "metalCheio", vidro: 0xffa030, luz: 0xff8a10, balanca: false, cacos: 16 },
  sinalizador: { vida: 1, raio: 0.2, som: "metalCheio", vidro: 0xff8a7a, luz: 0xff2a1a, balanca: false, cacos: 10 },
  tela: { vida: 1, raio: 0.6, som: "aco", vidro: 0x9fc4e8, luz: 0x49a6ff, balanca: false, cacos: 40 },
  console: { vida: 150, raio: 0.8, som: "metalCheio", vidro: 0x9fc4e8, luz: null, balanca: false, cacos: 0 },
  rack: { vida: 120, raio: 0.5, som: "metalCheio", vidro: 0x9fc4e8, luz: null, balanca: false, cacos: 0 },
};

/** Tipos que apagam (lâmpada morta, poça de luz no chão some). */
export const TIPOS_LUZ = new Set(["luminaria", "luminariaFria", "regua", "holofote", "farol", "sinalizador", "giroflex"]);

/** Morte da lâmpada: pisca antes de apagar (s) e o soquete ainda solta faísca por um tempo. */
export const APAGAR = { piscar: 0.45, faiscando: 9, intervaloFaisca: [0.8, 3.2] };

/** Tela: chiado de imagem antes de rachar (s) e período de cada troca vivo/rachado. */
export const GLITCH = { duracao: 0.28, periodo: 0.035 };

/** Pendente: comprimento útil vem do cabo; amortecimento (1/s) e ganho do tiro (rad/s por N·s). */
export const PENDULO = { amortecimento: 0.55, ganho: 0.11, angMax: 0.9, repouso: 0.004 };

/**
 * Rack e console em curto: faíscas intermitentes, fumaça fina e chiado elétrico.
 * avaria: fração da vida abaixo da qual LEDs começam a piscar vermelho.
 */
export const CURTO = { duracao: 14, intervaloFaisca: [0.15, 0.9], fumacaPorSegundo: 5, avaria: 0.6 };

/** Cores dos LEDs de rack (HDR: o material multiplica, o bloom pega o que passa de 1). */
export const COR_LED = { verde: [0.9, 4, 1.4], ciano: [0.6, 2.4, 5], vermelho: [5, 0.5, 0.3], apagado: [0.02, 0.02, 0.02] };
