/**
 * Roteiros de diálogo antes do combate.
 * Tom: visual novel — narração em 3ª pessoa, pensamentos em 1ª pessoa e fala natural,
 * com hesitação, humor e descoberta. Evitar prosa telegráfica (“trailer”) e checklist de tropes.
 *
 * modo: "narracao" (sem falante/retrato) | "pensamento" (Chaves, sem placa de nome) | "fala" (padrão).
 */

import { SPRITE_ESPADA_ISEKAI_ENFERRUJADA } from "./itens.js";
import { ZOOM_CENA_EMBOSCADA } from "../params.js";

export const RETRATO_PROTAGONISTA =
  "assets/fire-emblem/cat-womans/protagonist-young-man-torso-dialog.png";

export const RETRATO_PROTAGONISTA_CONFUSO =
  "assets/fire-emblem/cat-womans/protagonist-young-man-torso-dialog-thinking-confused.png";

export const RETRATO_PROTAGONISTA_PERCEBE =
  "assets/fire-emblem/cat-womans/protagonist-young-man-torso-dialog-noticing-something.png";

export const RETRATO_PROTAGONISTA_PENSA =
  "assets/fire-emblem/cat-womans/protagonist-young-man-torso-dialog-though-something.png";

export const RETRATO_PROTAGONISTA_LUTA =
  "assets/fire-emblem/cat-womans/protagonist-young-man-torso-dialog-im-going-to-fight-you.png";

export const RETRATO_PROTAGONISTA_ASSUSTADO =
  "assets/fire-emblem/cat-womans/protagonist-young-man-torso-dialog-scared-incredulous.png";

export const RETRATO_PROTAGONISTA_OH_SHIT =
  "assets/fire-emblem/cat-womans/protagonist-young-man-torso-dialog-oh-shit.png";

export const RETRATO_PROTAGONISTA_VERGONHA =
  "assets/fire-emblem/cat-womans/protagonist-young-man-torso-dialog-ero-vergonha.png";

/**
 * Intro do estágio 1 — após o portal; nota ruínas + espada (análise da lâmina vem ao pegar).
 */
export const DIALOGO_INTRO_ESTAGIO_1 = {
  id: "intro-estagio-1",
  falante: "Chaves",
  retrato: RETRATO_PROTAGONISTA,
  linhas: [
    {
      modo: "narracao",
      texto: "O portal se fecha com um estalo seco, e Chaves cai de costas num chão coberto de folhas úmidas.",
    },
    {
      modo: "narracao",
      texto: "Cheiro de terra molhada. Pássaros ao longe. Nenhum som de cidade, nenhuma buzina, nada.",
    },
    {
      modo: "pensamento",
      texto: "…Ugh. O chão está úmido. Folhas… pássaros.",
      retrato: RETRATO_PROTAGONISTA_CONFUSO,
    },
    {
      modo: "pensamento",
      texto: "Aquele buraco de luz me cuspiu aqui. Só pode ter sido isso.",
      retrato: RETRATO_PROTAGONISTA_CONFUSO,
    },
    {
      modo: "pensamento",
      texto: "Eu… estou no meio de uma floresta?",
      retrato: RETRATO_PROTAGONISTA_CONFUSO,
    },
    {
      modo: "pensamento",
      texto: "Espera… isso não é só mata.",
      retrato: RETRATO_PROTAGONISTA_PERCEBE,
      camera: { x: 3.5, y: 5 },
    },
    {
      modo: "narracao",
      texto: "Entre as raízes, blocos de pedra cobertos de musgo surgem aos poucos. Um pedaço de parede. Depois outro.",
    },
    {
      modo: "pensamento",
      texto: "Pedra lavrada. Isso é ruína. E das bem velhas.",
      retrato: RETRATO_PROTAGONISTA_PERCEBE,
      camera: { x: 3.5, y: 4.5 },
    },
    {
      modo: "pensamento",
      texto: "Alguém morou aqui um dia. Ou só passou… e sumiu.",
      retrato: RETRATO_PROTAGONISTA_PENSA,
      camera: { x: 4, y: 5.5 },
    },
    {
      modo: "pensamento",
      texto: "Não é exatamente o melhor sinal pra quem acabou de cair do céu.",
      retrato: RETRATO_PROTAGONISTA_CONFUSO,
      camera: "j1",
    },
    {
      modo: "narracao",
      texto: "Um brilho fraco de metal escapa do meio das folhas, a poucos passos dele.",
    },
    {
      modo: "pensamento",
      texto: "Espera. O que é aquilo no chão?",
      retrato: RETRATO_PROTAGONISTA_PERCEBE,
      camera: { entre: ["j1", "item-espada-isekai-1"] },
      zoom: ZOOM_CENA_EMBOSCADA,
    },
    {
      modo: "pensamento",
      texto: "Uma espada…?",
      retrato: RETRATO_PROTAGONISTA_PERCEBE,
      camera: { entre: ["j1", "item-espada-isekai-1"] },
      zoom: ZOOM_CENA_EMBOSCADA,
    },
    {
      modo: "pensamento",
      texto: "Sem arma, duvido que meus socos façam muita coisa por aqui.",
      retrato: RETRATO_PROTAGONISTA_PENSA,
    },
    { modo: "pensamento", texto: "Melhor pegar isso.", retrato: RETRATO_PROTAGONISTA_PENSA },
    {
      modo: "narracao",
      texto: "Chaves estende a mão e fecha os dedos no cabo áspero de ferrugem.",
    },
  ],
};

/**
 * Estágio 1 — logo após equipar a espada: analisa a lâmina, vê o próprio status, cai a ficha de “jogo”.
 * Roda antes do slime entrar em cena.
 */
export const DIALOGO_APOS_PEGAR_ESPADA = {
  id: "apos-pegar-espada",
  falante: "Chaves",
  retrato: RETRATO_PROTAGONISTA,
  linhas: [
    {
      modo: "narracao",
      texto: "A lâmina pesa mais do que parece. Chaves a vira sob a luz que escorre entre as folhas.",
    },
    {
      modo: "pensamento",
      texto: "Essa espada...",
      camera: "j1",
      retrato: RETRATO_PROTAGONISTA_PENSA,
    },
    {
      modo: "pensamento",
      texto: "Enferrujada… e quebrada. Mas ainda corta, eu acho.",
      retrato: RETRATO_PROTAGONISTA_PERCEBE,
    },
    {
      modo: "narracao",
      texto: "Na guarda, dois encaixes vazios em forma de cristal olham de volta, como órbitas sem olhos.",
      imagem: SPRITE_ESPADA_ISEKAI_ENFERRUJADA,
    },
    {
      modo: "pensamento",
      texto: "Dois buracos com formato de cristal… como se faltassem pedras nela.",
      retrato: RETRATO_PROTAGONISTA_PENSA,
      imagem: SPRITE_ESPADA_ISEKAI_ENFERRUJADA,
    },
    {
      texto: "Espera. O que é isso…?",
      retrato: RETRATO_PROTAGONISTA_PERCEBE,
      camera: "j1",
      tooltip: "j1",
    },
    {
      modo: "narracao",
      texto: "Um painel translúcido paira no ar, sobre o ombro de Chaves, com letras que parecem feitas de luz.",
    },
    {
      texto: "Números… em mim?",
      retrato: RETRATO_PROTAGONISTA_ASSUSTADO,
    },
    {
      modo: "pensamento",
      texto: "…",
      camera: false,
      tooltip: "j1",
      retrato: RETRATO_PROTAGONISTA_ASSUSTADO,
    },
    {
      modo: "pensamento",
      texto: "Nv. 1 · HP…? Isso tá escrito no ar. Em cima de mim.",
      camera: false,
      tooltip: "j1",
      retrato: RETRATO_PROTAGONISTA_ASSUSTADO,
    },
    {
      modo: "pensamento",
      texto: "É como se eu estivesse… dentro de um jogo.",
      camera: false,
      tooltip: "j1",
      retrato: RETRATO_PROTAGONISTA_ASSUSTADO,
    },
    {
      modo: "narracao",
      texto: "Chaves balança a mão diante dos números. Eles não saem do lugar.",
    },
    {
      texto: "Sai do portal, pega uma espada, e do nada aparece status…?",
      camera: "j1",
      limparTooltip: true,
      retrato: RETRATO_PROTAGONISTA_OH_SHIT,
    },
    {
      modo: "pensamento",
      texto: "Se eu saí daquele portal… será que eu tenho algum papel nesse mundo?",
      retrato: RETRATO_PROTAGONISTA_PENSA,
    },
    {
      modo: "pensamento",
      texto: "Tomara que não seja nada muito difícil. Ia ser um saco…",
      retrato: RETRATO_PROTAGONISTA_PENSA,
    },
    {
      modo: "pensamento",
      texto: "Por enquanto… sobreviver já basta.",
      retrato: RETRATO_PROTAGONISTA_PENSA,
    },
  ],
};

/**
 * Estágio 1 — slime aparece depois que Chaves pega a espada (e já entendeu o “jogo”).
 */
export const DIALOGO_ESTAGIO_1_SLIME = {
  id: "estagio-1-slime",
  falante: "Chaves",
  retrato: RETRATO_PROTAGONISTA,
  linhas: [
    {
      modo: "narracao",
      texto: "Um farfalhar úmido vem da folhagem. Chaves prende a respiração e aperta o cabo da espada.",
    },
    { texto: "Tem alguma coisa se movendo ali!", camera: "i1", retrato: RETRATO_PROTAGONISTA_PERCEBE },
    {
      modo: "narracao",
      texto: "Uma massa azul e gelatinosa se arrasta para fora das folhas, brilhando como se tivesse acabado de sair da chuva.",
    },
    { modo: "pensamento", texto: "...um slime?", camera: false, retrato: RETRATO_PROTAGONISTA_CONFUSO },
    {
      modo: "pensamento",
      texto: "Tem números flutuando em cima dele também.",
      camera: false,
      tooltip: "i1",
      retrato: RETRATO_PROTAGONISTA_PERCEBE,
    },
    {
      modo: "narracao",
      texto: "Os números pairam sobre o slime, pulsando no mesmo ritmo do corpo mole.",
    },
    {
      modo: "pensamento",
      texto: "Devem ser o status dele.",
      camera: false,
      tooltip: "i1",
      retrato: RETRATO_PROTAGONISTA_PENSA,
    },
    {
      modo: "pensamento",
      texto: "Deixa eu ver o que está escrito…",
      camera: false,
      tooltip: "i1",
      retrato: RETRATO_PROTAGONISTA_PERCEBE,
    },
    { modo: "pensamento", texto: "...", camera: false, tooltip: "i1", retrato: RETRATO_PROTAGONISTA_ASSUSTADO },
    { texto: "Nv. 1 · HP 12/12?!", camera: false, tooltip: "i1", retrato: RETRATO_PROTAGONISTA_CONFUSO },
    {
      modo: "pensamento",
      texto: "Consigo ver o nível e a vida dele… e ele não parece muito forte.",
      camera: false,
      tooltip: "i1",
      retrato: RETRATO_PROTAGONISTA_PERCEBE,
    },
    {
      texto: "...Vish, ele tá vindo pra cima!",
      camera: "i1",
      unidadeId: "i1",
      moverEmDirecaoDe: "j1",
      fadeOstMs: 900,
      ost: "batalha",
      limparTooltip: true,
      retrato: RETRATO_PROTAGONISTA_OH_SHIT,
    },
    {
      modo: "narracao",
      texto: "O slime pula e ricocheteia pelo chão, deixando um rastro brilhante a poucos passos dele. Chaves ergue a espada com as duas mãos.",
    },
    { texto: "Agora o pau vai quebrar...", retrato: RETRATO_PROTAGONISTA_LUTA },
    {
      modo: "pensamento",
      texto: "Se derrotar inimigos der experiência… provavelmente vou ficar mais forte.",
      retrato: RETRATO_PROTAGONISTA_PENSA,
    },
  ],
};

/**
 * Estágio 1 — após o primeiro golpe no slime (ainda vivo).
 */
export const DIALOGO_PRIMEIRO_GOLPE_SLIME = {
  id: "primeiro-golpe-slime",
  falante: "Chaves",
  retrato: RETRATO_PROTAGONISTA,
  linhas: [
    {
      modo: "narracao",
      texto: "A lâmina enferrujada afunda na gosma e o slime recua, tremendo, com um pedaço a menos.",
    },
    { texto: "Até que isso é fácil!", retrato: RETRATO_PROTAGONISTA },
    {
      modo: "pensamento",
      texto: "Calma. Ele ainda está de pé.",
      retrato: RETRATO_PROTAGONISTA_PENSA,
    },
    { texto: "Certo! Na próxima eu derroto ele!", retrato: RETRATO_PROTAGONISTA_LUTA },
  ],
};

/**
 * Reação do Chaves ao primeiro level-up.
 */
export const DIALOGO_POS_PRIMEIRO_NIVEL = {
  id: "pos-primeiro-nivel",
  falante: "Chaves",
  retrato: RETRATO_PROTAGONISTA,
  linhas: [
    {
      modo: "narracao",
      texto: "O slime se desfaz numa poça brilhante. Um calor estranho sobe pelos braços de Chaves, como se o corpo tivesse acabado de acordar.",
    },
    { texto: "Uau…", retrato: RETRATO_PROTAGONISTA_CONFUSO },
    {
      modo: "pensamento",
      texto: "Agora mesmo senti uma energia nova fluindo pelo meu corpo.",
      retrato: RETRATO_PROTAGONISTA_PERCEBE,
    },
    {
      modo: "narracao",
      texto: "Sobre a cabeça dele, o número do nível troca de valor num brilho rápido.",
    },
    {
      modo: "pensamento",
      texto: "Olhando meu status, parece que eu subi de nível…",
      retrato: RETRATO_PROTAGONISTA_PERCEBE,
    },
    {
      modo: "pensamento",
      texto: "Essa sensação é… intensa. Quase demais.",
      retrato: RETRATO_PROTAGONISTA_PERCEBE,
    },
    { modo: "pensamento", texto: "Curioso…", retrato: RETRATO_PROTAGONISTA_PENSA },
  ],
};

/**
 * Estágio 1 — após derrotar o slime e o diálogo de level-up.
 */
export const DIALOGO_AVISO_OUTRO_SLIME = {
  id: "aviso-outro-slime",
  falante: "Chaves",
  retrato: RETRATO_PROTAGONISTA,
  linhas: [
    {
      modo: "narracao",
      texto: "Um chiado molhado vem do outro lado da clareira. As folhas se mexem, uma a uma, em linha reta na direção dele.",
    },
    { texto: "Vish, parece que vem outro slime aí!", retrato: RETRATO_PROTAGONISTA_OH_SHIT },
  ],
};

/**
 * Estágio 2 — último slime fraco: força o uso de Capturar.
 */
export const DIALOGO_FORCAR_CAPTURA_SLIME = {
  id: "forcar-captura-slime",
  falante: "Chaves",
  retrato: RETRATO_PROTAGONISTA,
  linhas: [
    {
      modo: "narracao",
      texto: "O último slime treme no meio do campo, murcho, com a cor quase desbotada.",
    },
    { modo: "pensamento", texto: "Ele está bem fraco…", retrato: RETRATO_PROTAGONISTA_PERCEBE },
    {
      modo: "pensamento",
      texto: "Se eu atacar de novo, talvez mate. Mas… Capturar.",
      retrato: RETRATO_PROTAGONISTA_PENSA,
    },
    {
      modo: "narracao",
      texto: "No canto da visão de Chaves, o comando Capturar pisca, esperando.",
    },
    {
      modo: "pensamento",
      texto: "Sem mais golpes nesse slime. Só o comando Capturar.",
      retrato: RETRATO_PROTAGONISTA_LUTA,
    },
  ],
};

/**
 * Desbloqueio da habilidade Capturar (Nv.3).
 */
export const DIALOGO_DESBLOQUEIO_CAPTURA = {
  id: "desbloqueio-captura",
  falante: "Chaves",
  retrato: RETRATO_PROTAGONISTA,
  linhas: [
    {
      modo: "narracao",
      texto: "Uma luz fria pisca na borda do campo de visão de Chaves. Um ícone novo se acende entre os comandos.",
    },
    { modo: "pensamento", texto: "Hm…?", retrato: RETRATO_PROTAGONISTA_PERCEBE },
    { modo: "pensamento", texto: "Apareceu um comando novo.", retrato: RETRATO_PROTAGONISTA_PERCEBE },
    { modo: "pensamento", texto: "Capturar.", retrato: RETRATO_PROTAGONISTA_PERCEBE },
    {
      modo: "pensamento",
      texto: "Tipo… prender um inimigo e trazer ele pro meu lado?",
      retrato: RETRATO_PROTAGONISTA_CONFUSO,
    },
    {
      modo: "narracao",
      texto: "Dois quadradinhos vazios aparecem ao lado do ícone, como lugares reservados esperando alguém.",
    },
    { modo: "pensamento", texto: "Só tenho 2 slots por agora.", retrato: RETRATO_PROTAGONISTA_PENSA },
    {
      modo: "pensamento",
      texto: "Se estiver bem ferido… deve ser mais fácil.",
      retrato: RETRATO_PROTAGONISTA_PENSA,
    },
    {
      modo: "pensamento",
      texto: "Caramba, essa habilidade vai me ajudar muito quando tiver inimigo demais pra um só.",
      retrato: RETRATO_PROTAGONISTA_PENSA,
    },
    { texto: "Preciso testar essa!", retrato: RETRATO_PROTAGONISTA_LUTA },
  ],
};

/**
 * Fim do estágio 1 — Chaves processa a vitória e especula sobre o “jogo”.
 */
export const DIALOGO_FIM_ESTAGIO_1 = {
  id: "fim-estagio-1",
  falante: "Chaves",
  retrato: RETRATO_PROTAGONISTA,
  linhas: [
    {
      modo: "narracao",
      texto: "A clareira fica em silêncio. Só o vento mexe nas folhas, e uma poça de gosma seca devagar no chão.",
    },
    { modo: "pensamento", texto: "Ok… respira.", retrato: RETRATO_PROTAGONISTA_PENSA },
    {
      modo: "narracao",
      texto: "Chaves se apoia na espada e solta o ar devagar. As mãos ainda tremem um pouco.",
    },
    {
      modo: "pensamento",
      texto: "Caí de um portal. Peguei uma espada enferrujada. Matei os slimes. Subi de nível.",
      retrato: RETRATO_PROTAGONISTA_PENSA,
    },
    {
      modo: "pensamento",
      texto: "Isso… parece demais com um jogo. Tipo, de verdade.",
      retrato: RETRATO_PROTAGONISTA_CONFUSO,
    },
    {
      modo: "pensamento",
      texto: "Se for… então tem caminho, né? Estrada. Gente. Algum lugar que não seja só floresta.",
      retrato: RETRATO_PROTAGONISTA_PENSA,
    },
    {
      modo: "pensamento",
      texto: "Talvez uma vila. Alguém que explique o que eu tô vendo no ar.",
      retrato: RETRATO_PROTAGONISTA_PENSA,
    },
    {
      modo: "pensamento",
      texto: "E se eu continuar ficando mais forte… quem sabe até onde isso vai.",
      retrato: RETRATO_PROTAGONISTA_PENSA,
    },
    {
      modo: "pensamento",
      texto: "…Só não quero descobrir sozinho demais.",
      retrato: RETRATO_PROTAGONISTA_CONFUSO,
    },
    {
      modo: "pensamento",
      texto: "Tá, foco. Explorar. Sobreviver. Ficar mais forte.",
      retrato: RETRATO_PROTAGONISTA_PENSA,
    },
    {
      modo: "narracao",
      texto: "Ele endireita os ombros e olha para a trilha que se perde entre as árvores.",
    },
    {
      texto: "Não adianta ficar parado nesta clareira. Hora de seguir em frente.",
      retrato: RETRATO_PROTAGONISTA_LUTA,
    },
  ],
};

/**
 * Intro do estágio 2 — chega ao campo; sensação de ser observado.
 * Slimes só entram depois (dialogoPosRevelacao).
 */
export const DIALOGO_INTRO_ESTAGIO_2 = {
  id: "intro-estagio-2",
  falante: "Chaves",
  retrato: RETRATO_PROTAGONISTA,
  linhas: [
    {
      modo: "narracao",
      texto: "As árvores ficam para trás. À frente, um campo aberto de capim alto balança com o vento, cheirando a sol e poeira.",
    },
    {
      modo: "pensamento",
      texto: "Campo aberto… mais espaço. Mais perigo também.",
      retrato: RETRATO_PROTAGONISTA_PENSA,
    },
    {
      modo: "narracao",
      texto: "O vento para por um instante. Nenhum pássaro canta.",
    },
    {
      modo: "pensamento",
      texto: "…Espera. Essa sensação de novo. Alguém está me observando.",
      retrato: RETRATO_PROTAGONISTA_PERCEBE,
    },
    {
      modo: "narracao",
      texto: "Chaves vira o rosto devagar, varrendo o capim com os olhos. Nada se mexe — nada que ele consiga ver.",
    },
    {
      modo: "pensamento",
      texto: "Não consigo ver quem… mas o olhar está ali.",
      retrato: RETRATO_PROTAGONISTA_PERCEBE,
    },
  ],
};

/**
 * Estágio 2 — após os slimes entrarem em cena (todos de uma vez).
 */
export const DIALOGO_ESTAGIO_2_SLIMES = {
  id: "estagio-2-slimes",
  falante: "Chaves",
  retrato: RETRATO_PROTAGONISTA,
  linhas: [
    {
      modo: "narracao",
      texto: "O capim estremece em quatro pontos diferentes. Um a um, slimes azuis se erguem, brilhando como gelatina ao sol.",
    },
    { texto: "Uh oh… quatro de uma vez?!", camera: "i1", retrato: RETRATO_PROTAGONISTA_OH_SHIT },
    {
      modo: "pensamento",
      texto: "Da última vez eu enfrentei slime um a um. Dava pra respirar entre os golpes.",
      retrato: RETRATO_PROTAGONISTA_PENSA,
    },
    {
      modo: "narracao",
      texto: "Chaves recua meio passo, medindo a distância entre cada um deles.",
    },
    {
      modo: "pensamento",
      texto: "Agora, se eu avançar sem pensar… levo um monte de ataque no mesmo turno.",
      retrato: RETRATO_PROTAGONISTA_PENSA,
    },
    {
      modo: "pensamento",
      texto: "Preciso abordar com cuidado — posicionar, isolar, não ficar aberto pra todo mundo.",
      retrato: RETRATO_PROTAGONISTA_PENSA,
    },
    {
      modo: "pensamento",
      texto: "Ok. Planeja o passo. Sem pressa burra.",
      retrato: RETRATO_PROTAGONISTA_PENSA,
    },
  ],
};

export const RETRATO_BREKKA =
  "assets/fire-emblem/cat-womans/goblin-tribal-woman-1-torso_dialog.png";

export const RETRATO_BREKKA_FALA =
  "assets/fire-emblem/cat-womans/goblin-tribal-woman-1-torso_dialog-talking.png";

export const RETRATO_BREKKA_ACEITA =
  "assets/fire-emblem/cat-womans/goblin-tribal-woman-1-torso_dialog-more-or-less-accepting.png";

export const RETRATO_BREKKA_DESGOSTO =
  "assets/fire-emblem/cat-womans/goblin-tribal-woman-1-torso_dialog-disliking.png";

export const RETRATO_BREKKA_CONFUSA =
  "assets/fire-emblem/cat-womans/goblin-tribal-woman-1-torso_dialog-thinking-confused.png";

export const RETRATO_BREKKA_IRRITADA =
  "assets/fire-emblem/cat-womans/goblin-tribal-woman-1-torso_dialog-annoyed.png";

export const RETRATO_BREKKA_PLANEJANDO =
  "assets/fire-emblem/cat-womans/goblin-tribal-woman-1-torso_dialog-seriously-planning.png";

export const RETRATO_BREKKA_TENTANDO_ENTENDER =
  "assets/fire-emblem/cat-womans/goblin-tribal-woman-1-torso_dialog-trying-to-understand.png";

export const RETRATO_BREKKA_IRRITADA_SOBRANCELHA =
  "assets/fire-emblem/cat-womans/goblin-tribal-woman-1-torso_dialog-annoyed-eye-brown-raised.png";

/** Rito tribal — peito (contagem dos 7). */
export const RETRATO_BREKKA_PEITOS =
  "assets/fire-emblem/cat-womans/goblin-tribal-woman-1-torso_dialog-showing-breasts.png";

export const RETRATO_BRIKA =
  "assets/fire-emblem/cat-womans/goblin-tribal-woman-2-torso_dialog.png";

export const RETRATO_BRIKA_SURPRESA_FALSA =
  "assets/fire-emblem/cat-womans/goblin-tribal-woman-2-torso_dialog-faking-surprise.png";

export const RETRATO_BRIKA_RI_MAU_GOSTO =
  "assets/fire-emblem/cat-womans/goblin-tribal-woman-2-torso_dialog-laughing-bad-taste-joke.png";

export const RETRATO_BRIKA_PERCEBE_GRACA =
  "assets/fire-emblem/cat-womans/goblin-tribal-woman-2-torso_dialog-realizing-something-is-funny.png";

export const RETRATO_BRIKA_SERIA =
  "assets/fire-emblem/cat-womans/goblin-tribal-woman-2-torso_dialog-serious.png";

export const RETRATO_BRIKA_SUSSURRA =
  "assets/fire-emblem/cat-womans/goblin-tribal-woman-2-torso_dialog-whispering-something-funny.png";

/** Rito tribal — peito (contagem dos 7). */
export const RETRATO_BRIKA_PEITOS =
  "assets/fire-emblem/cat-womans/goblin-tribal-woman-2-torso_dialog-showing-breasts.png";

export const RETRATO_SLIME_GIRL =
  "assets/fire-emblem/cat-womans/slime-girl-1-torso-dialog.png";

export const RETRATO_SLIME_GIRL_ROSA =
  "assets/fire-emblem/cat-womans/pink-slime-girl-1-torso-dialog.png";

export const RETRATO_SLIME_GIRL_VERDE =
  "assets/fire-emblem/cat-womans/green-slime-girl-1-torso-dialog.png";

/** Sem torso de diálogo — usa a peça do mapa. */
export const RETRATO_SLIME_AZUL =
  "assets/fire-emblem/cat-womans/blue-slime-creature.png";

export const RETRATO_CHEFE =
  "assets/fire-emblem/cat-womans/goblin-female-chief-torso-dialog.png";

export const RETRATO_GOBLIN_RIVAL_1 =
  "assets/fire-emblem/cat-womans/rival-goblin-girl-1-torso-dialog.png";

export const RETRATO_GOBLIN_RIVAL_2 =
  "assets/fire-emblem/cat-womans/rival-goblin-girl-2-torso-dialog.png";

export const RETRATO_GOBLIN_RIVAL_3 =
  "assets/fire-emblem/cat-womans/rival-goblin-girl-3-torso-dialog.png";

export const RETRATO_CACADORA_1 =
  "assets/fire-emblem/cat-womans/goblin-tribal-hunter-woman-1-torso_dialog.png";
export const RETRATO_CACADORA_2 =
  "assets/fire-emblem/cat-womans/goblin-tribal-hunter-woman-2-torso_dialog.png";
export const RETRATO_CACADORA_3 =
  "assets/fire-emblem/cat-womans/goblin-tribal-hunter-woman-3-torso_dialog.png";
export const RETRATO_CACADORA_4 =
  "assets/fire-emblem/cat-womans/goblin-tribal-hunter-woman-4-torso_dialog.png";

/** Reconhecimento de guerreiro poderoso (costume tribal). */
export const RETRATO_CACADORA_1_PEITOS =
  "assets/fire-emblem/cat-womans/goblin-tribal-hunter-woman-1-torso_dialog-showing-tits.png";
export const RETRATO_CACADORA_2_PEITOS =
  "assets/fire-emblem/cat-womans/goblin-tribal-hunter-woman-2-torso_dialog-showing-tits.png";
export const RETRATO_CACADORA_3_PEITOS =
  "assets/fire-emblem/cat-womans/goblin-tribal-hunter-woman-3-torso_dialog-showing-tits.png";
export const RETRATO_CACADORA_4_PEITOS =
  "assets/fire-emblem/cat-womans/goblin-tribal-hunter-woman-4-torso_dialog-showing-tits.png";

/** Piece no mapa → torso do diálogo (hover / ficha). */
const RETRATO_POR_SPRITE = Object.freeze({
  "assets/fire-emblem/cat-womans/protagonist-young-man-piece.png":
    RETRATO_PROTAGONISTA,
  "assets/fire-emblem/cat-womans/goblin-tribal-woman-1-piece.png":
    RETRATO_BREKKA,
  "assets/fire-emblem/cat-womans/goblin-tribal-woman-2-piece.png":
    RETRATO_BRIKA,
  "assets/fire-emblem/cat-womans/slime-girl-1-piece.png": RETRATO_SLIME_GIRL,
  "assets/fire-emblem/cat-womans/pink-slime-girl-1-piece.png":
    RETRATO_SLIME_GIRL_ROSA,
  "assets/fire-emblem/cat-womans/green-slime-girl-1-piece.png":
    RETRATO_SLIME_GIRL_VERDE,
  "assets/fire-emblem/cat-womans/blue-slime-creature.png": RETRATO_SLIME_AZUL,
  "assets/fire-emblem/cat-womans/goblin-female-chief-piece.png": RETRATO_CHEFE,
  "assets/fire-emblem/cat-womans/rival-goblin-girl-1-piece.png":
    RETRATO_GOBLIN_RIVAL_1,
  "assets/fire-emblem/cat-womans/rival-goblin-girl-2-piece.png":
    RETRATO_GOBLIN_RIVAL_2,
  "assets/fire-emblem/cat-womans/rival-goblin-girl-3-piece.png":
    RETRATO_GOBLIN_RIVAL_3,
  "assets/fire-emblem/cat-womans/goblin-tribal-hunter-woman-1-piece.png":
    RETRATO_CACADORA_1,
  "assets/fire-emblem/cat-womans/goblin-tribal-hunter-woman-2-piece.png":
    RETRATO_CACADORA_2,
  "assets/fire-emblem/cat-womans/goblin-tribal-hunter-woman-3-piece.png":
    RETRATO_CACADORA_3,
  "assets/fire-emblem/cat-womans/goblin-tribal-hunter-woman-4-piece.png":
    RETRATO_CACADORA_4,
});

/**
 * @param {object | null | undefined} unidade
 * @returns {string | null}
 */
export function obterRetratoUnidade(unidade) {
  if (!unidade) return null;
  if (unidade.retrato) return unidade.retrato;
  if (unidade.sprite && RETRATO_POR_SPRITE[unidade.sprite]) {
    return RETRATO_POR_SPRITE[unidade.sprite];
  }
  return null;
}

/**
 * Pós-vitória estágio 2 — slime azul capturado (só blub).
 */
export const DIALOGO_CENA_SLIME_CAPTURADO = {
  id: "cena-slime-capturado",
  falante: "Chaves",
  retrato: RETRATO_PROTAGONISTA,
  linhas: [
    {
      modo: "narracao",
      texto: "A luz da captura se apaga. O slime azul pisca, encolhe um pouco e fica parado diante de Chaves, balançando feito gelatina.",
    },
    {
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_CONFUSO,
      texto: "Então… você é meu agora? Tipo… escravo mágico?",
    },
    {
      falante: "Slime",
      retrato: RETRATO_SLIME_AZUL,
      texto: "Blub.",
    },
    {
      modo: "narracao",
      texto: "Chaves inclina a cabeça. O slime faz o mesmo, um segundo depois, e quase tomba para o lado.",
    },
    {
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_PENSA,
      texto: "Você… entende o que eu disse?",
    },
    {
      falante: "Slime",
      retrato: RETRATO_SLIME_AZUL,
      texto: "Blub blub.",
    },
    {
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_CONFUSO,
      texto: "Isso foi um sim? Um não? Um “me joga no rio”?",
    },
    {
      falante: "Slime",
      retrato: RETRATO_SLIME_AZUL,
      texto: "…Bluuub.",
    },
    {
      modo: "pensamento",
      retrato: RETRATO_PROTAGONISTA_PENSA,
      texto: "Ele não parece ter raiva de mim. Só… confusão. Ou fome. É difícil dizer com um slime.",
    },
    {
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_PENSA,
      texto: "Ok. Eu não pedi isso de propósito, mas… vou cuidar de você. Combinado?",
    },
    {
      falante: "Slime",
      retrato: RETRATO_SLIME_AZUL,
      texto: "Blub!",
    },
    {
      modo: "narracao",
      texto: "O slime estica um pedaço de si até encostar na mão de Chaves. Morno. Meio viscoso.",
    },
    {
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA,
      texto: "…Vou fingir que isso foi um aperto de mão.",
    },
  ],
};

/**
 * Pós-vitória estágio 3 — Slime Girl capturada (cuida / explora os blobs).
 */
export const DIALOGO_CENA_SLIME_GIRL_CAPTURADA = {
  id: "cena-slime-girl-capturada",
  falante: "Slime Girl",
  retrato: RETRATO_SLIME_GIRL,
  linhas: [
    {
      modo: "narracao",
      texto: "A luz do vínculo se desfaz em fiapos azuis. A Slime Girl encara o próprio pulso, onde o brilho ainda teima em pulsar, e cruza os braços.",
    },
    {
      falante: "Slime Girl",
      retrato: RETRATO_SLIME_GIRL,
      texto: "Hmph. Então esse vínculo me amarrou em você. Que indelicado.",
    },
    {
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_CONFUSO,
      texto: "Eu… não sabia que ia ser assim. Desculpa.",
    },
    {
      modo: "narracao",
      texto: "Ela desvia o olhar. Atrás dela, blobs minúsculos se espremem uns contra os outros, curiosos.",
    },
    {
      falante: "Slime Girl",
      retrato: RETRATO_SLIME_GIRL,
      texto: "Não faça essa carinha. Meus bebês precisam de mim — eu cuido de cada um.",
    },
    {
      falante: "Slime Girl",
      retrato: RETRATO_SLIME_GIRL,
      texto: "Claro que, se o trabalho for sujo… eu mando eles. Sem dó. É o papel deles.",
    },
    {
      modo: "pensamento",
      retrato: RETRATO_PROTAGONISTA_PENSA,
      texto: "Ela fala com tanto carinho… e com tanta frieza ao mesmo tempo. Não sei qual das duas assusta mais.",
    },
    {
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_PENSA,
      texto: "Você ama eles… e manda eles se esfarelarem por você.",
    },
    {
      modo: "narracao",
      texto: "Os cantos da boca dela se curvam. Não chega a ser um sorriso.",
    },
    {
      falante: "Slime Girl",
      retrato: RETRATO_SLIME_GIRL,
      texto: "Hihi. Mãe carinhosa. Chefe cruel. Eu sou as duas.",
    },
    {
      falante: "Slime Girl",
      retrato: RETRATO_SLIME_GIRL,
      texto: "Agora o vínculo diz que eu obedeço você. Irritante… e um pouco interessante.",
    },
    {
      modo: "narracao",
      texto: "Chaves engole em seco, mas não desvia o olhar.",
    },
    {
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA,
      texto: "Eu não vou te tratar como ferramenta.",
    },
    {
      falante: "Slime Girl",
      retrato: RETRATO_SLIME_GIRL,
      texto: "Bonito. Só não espere que eu diga o mesmo dos meus blobs.",
    },
    {
      modo: "narracao",
      texto: "Um dos blobs se esfrega na perna dela, e a postura severa da Slime Girl vacila só por um instante.",
    },
    {
      falante: "Slime Girl",
      retrato: RETRATO_SLIME_GIRL,
      texto: "Ah — se sobrar slime bravo por perto… me deixa falar com ele. Eu acalmo. Sem esmagar.",
    },
  ],
};

/**
 * @param {"slime"|"slimeGirl"} classe
 * @returns {object | null}
 */
export function obterDialogoCenaCaptura(classe) {
  if (classe === "slime") return DIALOGO_CENA_SLIME_CAPTURADO;
  if (classe === "slimeGirl") return DIALOGO_CENA_SLIME_GIRL_CAPTURADA;
  return null;
}

/**
 * Estágio 2 — 1ª vez que um slime ataca a moita (Brekka/Brika ocultas).
 */
export const DIALOGO_SLIME_ATACA_MOITA = {
  id: "slime-ataca-moita",
  falante: "Chaves",
  retrato: RETRATO_PROTAGONISTA_PERCEBE,
  linhas: [
    {
      modo: "narracao",
      texto: "Do outro lado do campo, um slime investe contra uma moita baixa. O capim treme a cada pancada, mas nada sai de lá.",
    },
    {
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_PERCEBE,
      texto: "Ei… aquele slime tá batendo em alguma coisa naquela moita!",
    },
    {
      modo: "pensamento",
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_CONFUSO,
      texto: "Tem alguém ali...",
    },
    {
      modo: "narracao",
      texto: "Entre as folhas, algo se mexe — pequeno, rápido, como quem tenta não respirar.",
    },
    {
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_LUTA,
      texto: "Primeiro eu limpo esses slimes. Depois eu vou investigar.",
    },
  ],
};

/**
 * Estágio 2 — após limpar onda 1: revela Brekka/Brika (irmãs) e anuncia onda 2.
 */
export const DIALOGO_ESTAGIO_2_REVELAR_IRMAS = {
  id: "estagio-2-revelar-irmas",
  falante: "Chaves",
  retrato: RETRATO_PROTAGONISTA,
  linhas: [
    {
      modo: "narracao",
      texto: "O último slime desmancha numa poça brilhante. A moita continua parada. Parada demais.",
    },
    {
      modo: "pensamento",
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_PERCEBE,
      texto: "Pronto. Agora aquela moita… o slime tava atacando alguma coisa lá.",
    },
    {
      modo: "narracao",
      texto: "Chaves se aproxima com cuidado, pisando devagar no capim. Algo pisca entre os galhos.",
    },
    {
      modo: "pensamento",
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_PERCEBE,
      texto: "Espera… tem algo escrito ali no meio da moita.",
      camera: "a1",
    },
    {
      modo: "pensamento",
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_PERCEBE,
      texto: "Nome… nível… HP…?",
      camera: "a1",
      tooltip: "a1",
    },
    {
      modo: "pensamento",
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_CONFUSO,
      texto: "Uma goblin… o status dela apareceu sozinho quando olhei, igual ao do slime!",
      camera: false,
      tooltip: "a1",
    },
    {
      modo: "narracao",
      texto: "Os números pairam imóveis sobre a moita, como se a própria goblin prendesse a respiração junto com ele.",
    },
    {
      modo: "pensamento",
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_PERCEBE,
      texto: "Tomara que não sejam mais problemas…",
      camera: false,
      tooltip: "a1",
    },
    {
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_PERCEBE,
      texto: "Ei, você, goblin! Pode sair. Eu sei que você está aí.",
      camera: false,
      tooltip: "a1",
    },
    {
      modo: "narracao",
      texto: "Silêncio. Então a moita se abre num estalo de galhos.",
    },
    {
      falante: "Brekka",
      retrato: RETRATO_BREKKA_IRRITADA,
      texto: "…Tch. Como me viu? Eu não fiz barulho!",
      camera: "a1",
      revelarPeca: "a1",
      limparTooltip: true,
    },
    {
      modo: "narracao",
      texto: "Uma risadinha abafada vem de trás de outra moita, bem perto.",
    },
    {
      falante: "Brika",
      retrato: RETRATO_BRIKA_RI_MAU_GOSTO,
      texto: "Ele deve ter visto o brilho da sua careca.",
      camera: "a2",
      tooltip: "a2",
      revelarPeca: "a2",
      limparTooltip: true,
      ost: "assets/fire-emblem/cat-womans/Savannah Strategy - Brekka and Brika Goblin Sisters.mp3",
    },
    {
      falante: "Brekka",
      retrato: RETRATO_BREKKA_IRRITADA_SOBRANCELHA,
      texto: "...",
      camera: "a1",
    },
    {
      modo: "narracao",
      texto: "Brekka fecha os punhos e lança à irmã um olhar capaz de queimar capim. Brika só sorri, nada arrependida.",
    },
    {
      falante: "Brika",
      retrato: RETRATO_BRIKA_PERCEBE_GRACA,
      texto: "Oi, humano. Eu sou Brika. Irmã mais velha dessa aí.",
      camera: "a2",
    },
    {
      falante: "Brekka",
      retrato: RETRATO_BREKKA_IRRITADA,
      texto: "Tch. Não precisa contar isso.",
      camera: "a1",
    },
    {
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_PENSA,
      texto: "Oi...",
    },
    {
      falante: "Brika",
      retrato: RETRATO_BRIKA_SUSSURRA,
      texto: "Que cara é essa? Nunca viu uma goblin?",
      camera: "a2",
    },
    {
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_PENSA,
      texto: "Na verdade, não...",
    },
    {
      falante: "Brika",
      retrato: RETRATO_BRIKA_SERIA,
      texto: "Sério? Então de que guilda você é?",
      camera: "a2",
    },
    {
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_PENSA,
      texto: "Guilda? Nenhuma, acho…",
    },
    {
      modo: "narracao",
      texto: "Brekka examina Chaves de cima a baixo, como quem avalia uma peça de ferro antes de comprar.",
    },
    {
      falante: "Brekka",
      retrato: RETRATO_BREKKA_TENTANDO_ENTENDER,
      texto: "Ele não é de guilda nenhuma, Brika. É forte… mas desperdiça energia demais nos movimentos.",
      camera: "a1",
    },
    {
      modo: "narracao",
      texto: "Um tremor leve percorre o chão. Ao leste, o capim se abre em ondas.",
    },
    {
      falante: "Brika",
      retrato: RETRATO_BRIKA_SURPRESA_FALSA,
      texto: "Espera. Mais slime vindo do leste!",
      camera: "a2",
    },
    {
      falante: "Brekka",
      retrato: RETRATO_BREKKA_PLANEJANDO,
      texto: "Humano — a gente luta com você. Agora.",
      camera: "a1",
    },
    {
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_LUTA,
      texto: "Beleza. Então vamos.",
    },
  ],
};

/**
 * Fim do estágio 2 (após onda 2) — acordo / medo / caminho até a vila.
 */
export const DIALOGO_FIM_ESTAGIO_2_BREKKA = {
  id: "fim-estagio-2-brekka",
  falante: "Chaves",
  retrato: RETRATO_PROTAGONISTA,
  linhas: [
    {
      modo: "narracao",
      texto: "Os últimos slimes viram poças azuis. O campo volta a cheirar a capim e sol, e as duas goblins se aproximam, ainda ofegantes.",
    },
    {
      modo: "pensamento",
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_PENSA,
      texto: "É verdade que não sou um aventureiro profissional. Na verdade eu não sei bem como vim parar aqui. Nem que lugar é este…",
    },
    {
      falante: "Brika",
      retrato: RETRATO_BRIKA_SUSSURRA,
      texto: "Você está perdido? A gente veio da tribo. Ver a infestação.",
      camera: "a2",
    },
    {
      falante: "Brekka",
      retrato: RETRATO_BREKKA_PLANEJANDO,
      texto: "Brika. Você não pode contar nossa missão secreta para um estranho no mato!",
      camera: "a1",
    },
    {
      falante: "Brika",
      retrato: RETRATO_BRIKA_PERCEBE_GRACA,
      texto: "Ele é um estranho, Brekka. Mas olha o que ele fez com esses bichos!",
      camera: "a2",
    },
    {
      falante: "Brika",
      retrato: RETRATO_BRIKA_SURPRESA_FALSA,
      texto: "Imagina ele ajudando a proteger nossa tribo!",
      camera: "a2",
    },
    {
      modo: "narracao",
      texto: "Brekka cruza os braços e fica em silêncio. O queixo trava, mas os olhos vão de Chaves para a espada, e da espada de volta para ele.",
    },
    {
      falante: "Brekka",
      retrato: RETRATO_BREKKA_PLANEJANDO,
      texto: "…",
      camera: "a1",
    },
    {
      falante: "Brika",
      retrato: RETRATO_BRIKA_SERIA,
      texto: "Você é forte. De verdade. A gente ficou te observando a luta inteira.",
      camera: "a2",
    },
    {
      falante: "Brekka",
      retrato: RETRATO_BREKKA_TENTANDO_ENTENDER,
      texto: "Enquanto a gente te observava… eu senti algo. Como se… eu também estivesse ganhando força.",
      camera: "a1",
    },
    {
      falante: "Brekka",
      retrato: RETRATO_BREKKA_TENTANDO_ENTENDER,
      texto: "Sinto que se eu for com você, vou ficar mais forte.",
      camera: "a1",
    },
    {
      modo: "pensamento",
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_PENSA,
      texto: "Então… quem fica perto de mim também fica mais forte?",
    },
    {
      modo: "pensamento",
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_PENSA,
      texto: "Tipo uma mecânica de dividir experiência…",
    },
    {
      falante: "Brika",
      retrato: RETRATO_BRIKA_SERIA,
      texto: "Ninguém sobe de nível do nada. Ou você tem a marca da Rainha Demônio…",
      camera: "a2",
    },
    {
      falante: "Brika",
      retrato: RETRATO_BRIKA_SERIA,
      texto: "…ou fica perto de um Isekai Yuusha. Ou de algo pior que isso.",
      camera: "a2",
    },
    {
      modo: "narracao",
      texto: "O sorriso de Brika some de vez. Pela primeira vez desde que apareceu, ela fala sem fazer piada.",
    },
    {
      falante: "Brekka",
      retrato: RETRATO_BREKKA_FALA,
      texto: "A gente não tem a marca. Nunca quisemos. Então a tribo só fica forte com equipamento melhor.",
      camera: "a1",
    },
    {
      falante: "Brekka",
      retrato: RETRATO_BREKKA_TENTANDO_ENTENDER,
      texto: "Lança boa, faca boa, peito de metal… não número no ar. Até agora.",
      camera: "a1",
    },
    {
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_CONFUSO,
      texto: "Isekai Yuusha…? Então essa aura… seria eu?",
    },
    {
      falante: "Brika",
      retrato: RETRATO_BRIKA_PERCEBE_GRACA,
      texto: "Portal. Espada. Status. Ou você é um Yuusha, ou a lâmina tá fingindo bem.",
      camera: "a2",
    },
    {
      modo: "pensamento",
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_PENSA,
      texto: "…Será que vem de mim, ou da espada?",
    },
    {
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_CONFUSO,
      texto: "Vocês mencionaram uma tribo. Será que eu poderia ficar lá por um tempo?",
    },
    {
      falante: "Brekka",
      retrato: RETRATO_BREKKA_ACEITA,
      texto: "Só se a nossa chefe decidir que sim. Bem… Você limpou alguns slimes. Isso ajuda.",
      camera: "a1",
    },
    {
      modo: "narracao",
      texto: "Brika se inclina para frente, com um brilho travesso no olhar.",
    },
    {
      falante: "Brika",
      retrato: RETRATO_BRIKA_SUSSURRA,
      texto: "Sabe o que eu acho? A gente devia levar ele pra ver a chefe.",
      camera: "a2",
    },
    {
      falante: "Brekka",
      retrato: RETRATO_BREKKA_IRRITADA_SOBRANCELHA,
      texto: "Brika.",
      camera: "a1",
    },
    {
      modo: "narracao",
      texto: "Brekka suspira, o tipo de suspiro de quem já perdeu essa discussão muitas vezes.",
    },
    {
      falante: "Brekka",
      retrato: RETRATO_BREKKA_FALA,
      texto: "Limpa a infestação com a gente. Em troca… te levamos até a vila.",
      camera: "a1",
    },
    {
      falante: "Brekka",
      retrato: RETRATO_BREKKA_ACEITA,
      texto: "Vamos te obedecer no combate… Por enquanto.",
      camera: "a1",
    },
    {
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_PENSA,
      texto: "Ajuda mútua. Eu topo.",
    },
    {
      falante: "Brika",
      retrato: RETRATO_BRIKA_SURPRESA_FALSA,
      texto: "Ei. Se você não é de guilda, por que você está aqui matando slimes?",
      camera: "a2",
    },
    {
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_PENSA,
      texto: "Matei os slimes pra ficar mais forte. A tribo de vocês… não faz isso?",
    },
    {
      falante: "Brekka",
      retrato: RETRATO_BREKKA_DESGOSTO,
      texto: "Sem marca e sem Yuusha, matar só cansa. A gente forja, troca, rouba aço — não “sobe de nível”.",
      camera: "a1",
    },
    {
      modo: "narracao",
      texto: "Brekka desvia os olhos para o horizonte. A voz, que era dura, perde um pouco do fio.",
    },
    {
      falante: "Brekka",
      retrato: RETRATO_BREKKA_TENTANDO_ENTENDER,
      texto: "Temos poucos guerreiros. Eu… não sou uma, de verdade. Tenho medo de morrer tentando.",
      camera: "a1",
    },
    {
      modo: "pensamento",
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_CONFUSO,
      texto: "…",
    },
    {
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_ASSUSTADO,
      texto: "Espera. E se a minha vida chegar a zero… o que acontece comigo?",
    },
    {
      falante: "Brika",
      retrato: RETRATO_BRIKA_RI_MAU_GOSTO,
      texto: "Vira adubo. Haha.",
      camera: "a2",
    },
    {
      modo: "narracao",
      texto: "Ninguém ri junto com Brika. O vento passa pelo capim, e a palavra “adubo” fica pendurada no ar.",
    },
    {
      modo: "pensamento",
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_CONFUSO,
      texto: "Eu… nunca tinha parado pra pensar nisso de verdade.",
    },
  ],
};
/**
 * Estágio 3 — Chaves + duo caçadoras (antes da emboscada).
 */
export const DIALOGO_ESTAGIO_3_ENCONTRO = {
  id: "estagio-3-encontro",
  falante: "Chaves",
  retrato: RETRATO_PROTAGONISTA,
  linhas: [
    {
      modo: "narracao",
      texto: "A trilha se estreita entre árvores baixas. Um cheiro doce e azedo de gosma pesa no ar, e cada passo deixa uma marca brilhante no chão.",
    },
    {
      modo: "pensamento",
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_CONFUSO,
      texto: "...",
      camera: "j1",
    },
    {
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_PENSA,
      texto: "A tribo manda caçadoras pra cá com frequência?",
      camera: "j1",
    },
    {
      falante: "Brekka",
      retrato: RETRATO_BREKKA_ACEITA,
      texto: "Manda quem consegue.",
    },
    {
      falante: "Brekka",
      retrato: RETRATO_BREKKA_ACEITA,
      texto: "Nós duas tínhamos apenas que observar e matar slime que se separavam do grupo principal.",
    },
    {
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_PENSA,
      texto: "Sobre a vila — o que eu preciso saber antes de chegar?",
    },
    {
      falante: "Brekka",
      retrato: RETRATO_BREKKA_PLANEJANDO,
      texto: "A chefe provavelmente não vai te matar.",
    },
    {
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_PENSA,
      texto: "Isso é bom...",
    },
    {
      modo: "pensamento",
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_PENSA,
      texto: "“Provavelmente” não é a palavra que eu queria ouvir.",
    },
    {
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_PENSA,
      texto: "Mas será que vou poder ficar lá por um tempo?",
    },
    {
      falante: "Brekka",
      retrato: RETRATO_BREKKA_PLANEJANDO,
      texto: "Só se a nossa chefe decidir que sim. Mas como você é um homem... ela provavelmente vai ter que fazer valer a regra..",
    },
    {
      modo: "narracao",
      texto: "Brika solta uma risadinha baixa e olha para o lado, como se já soubesse de algo que Chaves não sabe.",
    },
    {
      falante: "Brika",
      retrato: RETRATO_BRIKA_SUSSURRA,
      texto: "Hihi, é mesmo.",
    },
    {
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_PENSA,
      texto: "...a regra?",
    },
    {
      falante: "Brika",
      retrato: RETRATO_BRIKA_SUSSURRA,
      texto: "Apenas guerreiros que alcançaram o peito de 7 goblins têm o respeito da tribo.",
    },
    {
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_CONFUSO,
      texto: "Alcançar o peito de 7 goblins? Tipo o coração?",
    },
    {
      falante: "Brika",
      retrato: RETRATO_BRIKA_RI_MAU_GOSTO,
      texto: "...digamos que sim.",
    },
    {
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA,
      texto: "Anotado. Quando a gente limpar isso aqui, vocês me levam.",
    },
    {
      modo: "narracao",
      texto: "A conversa morre. Passos abafados no mato úmido, galhos estalando de vez em quando. Chaves caminha com os olhos baixos.",
    },
    {
      modo: "pensamento",
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_PENSA,
      texto: "...",
    },
    {
      falante: "Brekka",
      retrato: RETRATO_BREKKA_TENTANDO_ENTENDER,
      texto: "…Você tá quieto desde ontem. Ainda no “HP zero”?",
    },
    {
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_PENSA,
      texto: "Um pouco. Se for um jogo… morrer pode ser “game over”. Se não for…",
    },
    {
      falante: "Brika",
      retrato: RETRATO_BRIKA_SERIA,
      texto: "Depois de morrer só volta se for fantasma ou zumbi.",
    },
    {
      falante: "Brekka",
      retrato: RETRATO_BREKKA_ACEITA,
      texto: "Como assim, “se for um jogo”?",
    },
    {
      falante: "Brekka",
      retrato: RETRATO_BREKKA_ACEITA,
      texto: "Deixa pra lá. Então não morre. Simples. Nenhuma de nós quer testar.",
    },
    {
      modo: "narracao",
      texto: "Brekka assente uma única vez, e é o mais perto de um carinho que ela sabe oferecer.",
    },
    {
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA,
      texto: "…Combinado.",
    },
    {
      falante: "Brekka",
      retrato: RETRATO_BREKKA_PLANEJANDO,
      texto: "A infestação está vindo do leste.",
      camera: "a1",
    },
    {
      falante: "Brekka",
      retrato: RETRATO_BREKKA_PLANEJANDO,
      texto: "Quanto mais a gente anda, mais slimes aparecem.",
      camera: "a1",
    },
    {
      modo: "narracao",
      texto: "Chaves funga o ar e sente um fedor...",
    },
    {
      modo: "pensamento",
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_CONFUSO,
      texto: "E esse fedor é do que?",
      camera: "j1",
    },
    {
      falante: "Brekka",
      retrato: RETRATO_BREKKA_PLANEJANDO,
      texto: "É o pantano do leste.",
      camera: "a1",
    },    
    {
      falante: "Brika",
      retrato: RETRATO_BRIKA_PERCEBE_GRACA,
      texto: "Achou que era o cheiro do cabelo da Brekka?",
      camera: "a2",
    },
    {
      falante: "Brekka",
      retrato: RETRATO_BREKKA_IRRITADA_SOBRANCELHA,
      texto: "...",
      camera: "a1",
    },
    {
      modo: "pensamento",
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_CONFUSO,
      texto: "Pantano? Não é de lá que os slimes estão vindo?",
      camera: "j1",
    },
    {
      falante: "Brekka",
      retrato: RETRATO_BREKKA_IRRITADA_SOBRANCELHA,
      texto: "É sim, mas é lá também é cheio de slime girls.",
      camera: "a1",
    },
    {
      modo: "narracao",
      texto: "Silêncio comprido. Brika assobia para o céu, fingindo inocência.",
    },
  ],
};

/**
 * Estágio 3 — emboscada da Slime Girl (após revelar inimigos).
 */
export const DIALOGO_ESTAGIO_3_EMBOSCADA = {
  id: "estagio-3-emboscada",
  falante: "Slime Girl",
  retrato: RETRATO_SLIME_GIRL,
  linhas: [
    {
      modo: "narracao",
      texto: "O chão à frente ondula. Poças azuis se erguem em silêncio dos dois lados da trilha, fechando o grupo num círculo de gosma.",
    },
    {
      falante: "Slime Girl",
      retrato: RETRATO_SLIME_GIRL,
      texto: "Hihi… forasteiro e duas goblins. No meu quintal.",
    },
    {
      modo: "narracao",
      texto: "Brekka puxa Brika para trás de si e crava os pés no chão.",
    },
    {
      falante: "Brekka",
      retrato: RETRATO_BREKKA_IRRITADA,
      texto: "Tch—! Chaves, esquece a conversa. Agora é luta!",
      camera: "a1",
    },
    {
      falante: "Brekka",
      retrato: RETRATO_BREKKA_PLANEJANDO,
      texto: "A gente limpa os slimes azuis. A rainha… fica pra você.",
    },
    {
      falante: "Brika",
      retrato: RETRATO_BRIKA_RI_MAU_GOSTO,
      texto: "Eu pego os blobs. Você a mamãe. Não erra o alvo.",
      camera: "a2",
    },
    {
      modo: "narracao",
      texto: "Chaves aperta o cabo da espada. A gosma ao redor borbulha, como se respirasse.",
    },
    {
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_LUTA,
      texto: "Ok… sem tempo pra diplomacia. Vamos!",
    },
  ],
};

/**
 * Duo após limpar os slimes azuis — deixa a Slime Girl pro Chaves.
 */
export const DIALOGO_BREKKA_SLIMES_LIMPOS = {
  id: "brekka-slimes-limpos",
  falante: "Brekka",
  retrato: RETRATO_BREKKA_ACEITA,
  linhas: [
    {
      modo: "narracao",
      texto: "Os últimos blobs estouram em respingos azuis. No silêncio que sobra, só se ouve a respiração pesada do grupo.",
    },
    {
      falante: "Brekka",
      retrato: RETRATO_BREKKA_ACEITA,
      texto: "Heh. Bom trabalho.",
    },
    {
      modo: "narracao",
      texto: "Mais adiante, a Slime Girl pulsa de raiva, e a gosma ao redor dela borbulha.",
    },
    {
      falante: "Brika",
      retrato: RETRATO_BRIKA_RI_MAU_GOSTO,
      texto: "Sobrou a rainha. E ela tá puta.",
    },
    {
      falante: "Brekka",
      retrato: RETRATO_BREKKA_PLANEJANDO,
      texto: "Agora derrota a Slime Girl — antes que ela invoque mais slimes!",
    },
  ],
};

/**
 * Reações da Slime Girl quando um slime azul dela cai.
 */
export const DIALOGOS_SLIME_GIRL_PERDE_SLIME = [
  {
    id: "slime-girl-perde-1",
    falante: "Slime Girl",
    retrato: RETRATO_SLIME_GIRL,
    linhas: [
      {
        modo: "narracao",
        texto: "Um dos slimes azuis se desmancha em respingos, e a Slime Girl leva a mão ao peito como se o golpe fosse nela.",
      },
      {
        falante: "Slime Girl",
        retrato: RETRATO_SLIME_GIRL,
        texto: "Não… meu slime…! Por que você fez isso?!",
      },
    ],
  },
  {
    id: "slime-girl-perde-2",
    falante: "Slime Girl",
    retrato: RETRATO_SLIME_GIRL,
    linhas: [
      {
        modo: "narracao",
        texto: "Outro blob estoura. A Slime Girl estende os braços, como se pudesse segurar a gosma antes que ela se espalhasse.",
      },
      {
        falante: "Slime Girl",
        retrato: RETRATO_SLIME_GIRL,
        texto: "Ai… ele era tão macio… eu odeio vocês!",
      },
    ],
  },
  {
    id: "slime-girl-perde-3",
    falante: "Slime Girl",
    retrato: RETRATO_SLIME_GIRL,
    linhas: [
      {
        modo: "narracao",
        texto: "O som úmido de mais um slime caindo ecoa pela clareira. Os olhos da Slime Girl tremem.",
      },
      {
        falante: "Slime Girl",
        retrato: RETRATO_SLIME_GIRL,
        texto: "Para! Para de esmagar meus bebês!",
      },
    ],
  },
  {
    id: "slime-girl-perde-4",
    falante: "Slime Girl",
    retrato: RETRATO_SLIME_GIRL,
    linhas: [
      {
        modo: "narracao",
        texto: "Mais um cai. A gosma aos pés da Slime Girl ferve, agitada, e o corpo dela brilha mais forte.",
      },
      {
        falante: "Slime Girl",
        retrato: RETRATO_SLIME_GIRL,
        texto: "Cada um que cai… eu fico mais irritada!",
      },
    ],
  },
];

/**
 * @param {number} indice
 */
export function obterDialogoSlimeGirlPerdeSlime(indice) {
  const lista = DIALOGOS_SLIME_GIRL_PERDE_SLIME;
  return lista[indice % lista.length];
}

/**
 * Estágio 4 — rio; caçadoras da tribo: duas cativas, duas lutando pelo resgate.
 */
export const DIALOGO_ESTAGIO_4_RIO = {
  id: "estagio-4-rio",
  falante: "Chaves",
  retrato: RETRATO_PROTAGONISTA,
  linhas: [
    {
      modo: "narracao",
      texto: "O som da água chega antes do rio. Entre as árvores, a correnteza brilha, e na outra margem gritos, metal e chiado de gosma se misturam.",
    },
    {
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_PERCEBE,
      texto: "Um rio… e do outro lado, luta. Goblins — e um monte de slime.",
      camera: "j1",
    },
    {
      falante: "Brekka",
      retrato: RETRATO_BREKKA_IRRITADA,
      texto: "Korba! Vexa! E… Rikka e Sarni estão presas no norte!",
      camera: "a-cacadora-4",
      tooltip: "a-cacadora-4",
    },
    {
      modo: "narracao",
      texto: "Brika estreita os olhos contra o reflexo da água, e a brincadeira some do rosto dela.",
    },
    {
      falante: "Brika",
      retrato: RETRATO_BRIKA_SERIA,
      texto: "Nossa tribo. As slime girls grudaram duas… e as outras estão abrindo caminho no sangue.",
      camera: "a-cacadora-1",
      tooltip: "a-cacadora-1",
    },
    {
      modo: "narracao",
      texto: "Do outro lado, uma voz rouca corta o barulho da luta.",
    },
    {
      falante: "Korba",
      retrato: RETRATO_CACADORA_4,
      texto: "Brekka! Brika! Empurrem com a gente — Rikka e Sarni não aguentam muito!",
      camera: "a-cacadora-4",
      limparTooltip: true,
    },
    {
      falante: "Vexa",
      retrato: RETRATO_CACADORA_3,
      texto: "Tem slime demais na ponte. A gente não chega sozinha.",
      camera: "a-cacadora-3",
    },
    {
      modo: "narracao",
      texto: "Brekka aperta os dentes. Ela olha para a margem, para Chaves, e depois de novo para a margem.",
    },
    {
      falante: "Brekka",
      retrato: RETRATO_BREKKA_PLANEJANDO,
      texto: "A infestação era o caminho até a vila. Mas isso… é da nossa tribo.",
      camera: "a1",
    },
    {
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_LUTA,
      texto: "Então a gente salva. Pontes, flanqueio, sem se separar.",
    },
    {
      falante: "Brekka",
      retrato: RETRATO_BREKKA_ACEITA,
      texto: "Você manda. Eu… fico. Com você.",
    },
    {
      modo: "narracao",
      texto: "Brika já está dois passos à frente, com a água batendo nos tornozelos.",
    },
    {
      falante: "Brika",
      retrato: RETRATO_BRIKA_SERIA,
      texto: "Então anda. Elas não têm o dia todo.",
      camera: "a2",
    },
  ],
};

/**
 * Estágio 4 — pós-revelação: as duas slime girls surgem (slimes já estavam no rio).
 */
export const DIALOGO_ESTAGIO_4_SLIME_GIRLS = {
  id: "estagio-4-slime-girls",
  falante: "Slime Girl Rosa",
  retrato: RETRATO_SLIME_GIRL_ROSA,
  linhas: [
    {
      modo: "narracao",
      texto: "Dois montes de gosma se erguem sobre a ponte e se desdobram em silhuetas de mulher, uma rosa, outra verde. Atrás delas, duas caçadoras se debatem presas em cordas de limo.",
    },
    {
      falante: "Slime Girl Rosa",
      retrato: RETRATO_SLIME_GIRL_ROSA,
      texto: "Essas duas goblins já são nossas!",
      camera: "i-rosa",
    },
    {
      falante: "Rikka",
      retrato: RETRATO_CACADORA_1,
      texto: "Solta… a gente…!",
      camera: "a-cacadora-1",
      tooltip: "a-cacadora-1",
    },
    {
      modo: "narracao",
      texto: "A slime verde dá um passo, e a madeira da ponte chia sob os pés dela.",
    },
    {
      falante: "Slime Girl Verde",
      retrato: RETRATO_SLIME_GIRL_VERDE,
      texto: "Cuidado com o chão. Meu toque dissolve armadura.",
      camera: "i-verde",
      limparTooltip: true,
    },
    {
      falante: "Sarni",
      retrato: RETRATO_CACADORA_2,
      texto: "Korba—! Não parem!",
      camera: "a-cacadora-2",
    },
    {
      falante: "Korba",
      retrato: RETRATO_CACADORA_4,
      texto: "Forasteiro. Se luta como Brekka diz… prove. Abra o caminho.",
      camera: "a-cacadora-4",
    },
    {
      modo: "narracao",
      texto: "Brekka e Brika trocam um olhar rápido. Já entenderam o plano sem precisar dizer nada.",
    },
    {
      falante: "Brekka",
      retrato: RETRATO_BREKKA_PLANEJANDO,
      texto: "Flanqueio pelas pontes. Sem ninguém molhado no meio do rio. Brika — agora.",
      camera: "a1",
    },
    {
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_LUTA,
      texto: "Vamos. Chegamos nelas.",
    },
  ],
};

/** @deprecated Use DIALOGO_ESTAGIO_4_SLIME_GIRLS */
export const DIALOGO_ESTAGIO_4_RIVAIS = DIALOGO_ESTAGIO_4_SLIME_GIRLS;

/**
 * Fim do estágio 4 — caçadoras reconhecem Chaves (gesto tribal: peito descoberto).
 */
export const DIALOGO_FIM_ESTAGIO_4_CACADORAS = {
  id: "fim-estagio-4-cacadoras",
  falante: "Korba",
  retrato: RETRATO_CACADORA_4,
  linhas: [
    {
      modo: "narracao",
      texto: "Os últimos slimes se dissolvem na correnteza. As cordas de limo se soltam, e as duas caçadoras desabam na margem, ofegantes.",
    },
    {
      falante: "Rikka",
      retrato: RETRATO_CACADORA_1,
      texto: "Livre… ainda acho que tenho slime no cabelo.",
      camera: "a-cacadora-1",
    },
    {
      falante: "Sarni",
      retrato: RETRATO_CACADORA_2,
      texto: "Obrigada. Sem vocês… a gente não saía daqui.",
      camera: "a-cacadora-2",
    },
    {
      modo: "narracao",
      texto: "Korba se endireita diante de Chaves. Com solenidade, ela descobre o peito, num gesto que parece mais cerimônia do que provocação.",
    },
    {
      falante: "Korba",
      retrato: RETRATO_CACADORA_4_PEITOS,
      texto: "Humano. Na nossa tribo, este gesto é respeito — não vergonha.",
      camera: "a-cacadora-4",
    },
    {
      falante: "Korba",
      retrato: RETRATO_CACADORA_4_PEITOS,
      texto: "Mostramos o peito a quem lutou por nós. Você lutou como um guerreiro.",
    },
    {
      modo: "pensamento",
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_VERGONHA,
      texto: "É um ritual. Respeito. Olha pro rosto dela. Só pro rosto. Não olha pra baixo…",
    },
    {
      falante: "Vexa",
      retrato: RETRATO_CACADORA_3_PEITOS,
      texto: "Brekka e Brika escolheram bem quem manda na frente. Hmph.",
      camera: "a-cacadora-3",
    },
    {
      falante: "Rikka",
      retrato: RETRATO_CACADORA_1_PEITOS,
      texto: "Se seguir pra aldeia… a Chefe vai querer ver isso com os próprios olhos.",
      camera: "a-cacadora-1",
    },
    {
      falante: "Sarni",
      retrato: RETRATO_CACADORA_2_PEITOS,
      texto: "A gente acompanha. Dívida de caçadora não some no rio.",
      camera: "a-cacadora-2",
    },
    {
      modo: "narracao",
      texto: "Brika solta uma risada baixa e dá uma cotovelada na irmã.",
    },
    {
      falante: "Brika",
      retrato: RETRATO_BRIKA_SUSSURRA,
      texto: "Heh. Ritual da tribo. Agora ele sabe que a gente não brinca com respeito.",
      camera: "a2",
    },
    {
      falante: "Brekka",
      retrato: RETRATO_BREKKA_IRRITADA_SOBRANCELHA,
      texto: "Brika—! …Mas ela tem razão. Vamos. A aldeia fica logo à frente.",
      camera: "a1",
    },
    {
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_PENSA,
      texto: "Entendi. Vamos à aldeia.",
    },
  ],
};

/**
 * Estágio 5 — aldeia: caçadoras vouch; rito dos 7 peitos (4 + Brekka + Brika = 6).
 * Cue `revelarInimigos` em "Seis…": emboscada + DIALOGO_ESTAGIO_5_ATAQUE no meio;
 * as linhas seguintes (sétimo peito / comando) só rodam depois.
 */
export const DIALOGO_ESTAGIO_5_ALDEIA = {
  id: "estagio-5-aldeia",
  falante: "Brekka",
  retrato: RETRATO_BREKKA_FALA,
  linhas: [
    {
      modo: "narracao",
      texto: "A trilha desemboca numa clareira cercada por paliçadas de madeira. Fumaça sobe de fogueiras baixas, e o cheiro de resina e carne assada vem do portão.",
    },
    {
      modo: "narracao",
      texto: "No centro da aldeia, as quatro caçadoras já conversam com uma goblin alta, de postura firme, que não precisa levantar a voz para ser ouvida.",
    },
    {
      falante: "Brekka",
      retrato: RETRATO_BREKKA_PLANEJANDO,
      texto: "Chegamos. Aldeia da nossa tribo — aquela é nossa chefe.",
      camera: "a1",
    },
    {
      falante: "Brekka",
      retrato: RETRATO_BREKKA_TENTANDO_ENTENDER,
      texto: "Parece que as outras 4 já estão falando com ela.",
      camera: "a1",
    },
    {
      falante: "Chefe",
      retrato: RETRATO_CHEFE,
      texto: "Brekka. Brika. E o forasteiro que limpou a infestação…",
      camera: "a-chefe",
    },
    {
      falante: "Chefe",
      retrato: RETRATO_CHEFE,
      texto: "Obrigado por limpar a infestação.",
    },
    {
      falante: "Chefe",
      retrato: RETRATO_CHEFE,
      texto: "Quem é você?",
    },
    {
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_PENSA,
      texto: "Eu sou o Chaves. Eu não sou desse mundo de video game.",
      camera: "j1",
    },
    {
      falante: "Chefe",
      retrato: RETRATO_CHEFE,
      texto: "Mundo de \"video game\"?",
    },
    {
      modo: "narracao",
      texto: "Brekka cruza os braços e suspira, cansada de uma história que já ouviu vezes demais.",
    },
    {
      falante: "Brekka",
      retrato: RETRATO_BREKKA_PLANEJANDO,
      texto: "Ele tem falado isso de \"video game\" todos os dias desde que encontramos ele.",
      camera: "a1",
    },
    {
      falante: "Chefe",
      retrato: RETRATO_CHEFE,
      texto: "Intrigante...",
    },
    {
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_PENSA,
      texto: "Eu vejo esses números sob todos nós. Dizendo o quão forte, resistentes ou rápidos somos.",
      camera: "j1",
    },
    {
      falante: "Chefe",
      retrato: RETRATO_CHEFE,
      texto: "Números… Você sobe de nível. Como os marcados da Rainha Demônio.",
    },
    {
      falante: "Brekka",
      retrato: RETRATO_BREKKA_FALA,
      texto: "A gente não tem a marca, Chefe. Por isso a tribo só engorda músculo com arma melhor.",
      camera: "a1",
    },
    {
      falante: "Brika",
      retrato: RETRATO_BRIKA_SERIA,
      texto: "Mas perto dele… a gente sente. Como se a regra mudasse. Tipo Isekai Yuusha.",
      camera: "a2",
    },
    {
      modo: "narracao",
      texto: "A Chefe fecha os olhos por um instante, como quem confere um livro antigo de cabeça.",
    },
    {
      falante: "Chefe",
      retrato: RETRATO_CHEFE,
      texto: "Sem marca e sem um Yuusha por perto, ninguém sobe. É a lei deste mundo — ou a da Rainha.",
    },
    {
      falante: "Chefe",
      retrato: RETRATO_CHEFE,
      texto: "...e de onde você veio?",
    },
    {
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_PENSA,
      texto: "Vim de um portal que se abriu quando peguei essa espada em um museu.",
      camera: "j1",
    },
    {
      falante: "Chefe",
      retrato: RETRATO_CHEFE,
      texto: "...um portal? Como as heróinas lendárias?",
    },
    {
      modo: "narracao",
      texto: "Antes que Chaves responda, as caçadoras dão um passo à frente, uma ao lado da outra.",
    },
    {
      falante: "Rikka",
      retrato: RETRATO_CACADORA_1,
      texto: "Chefe. Ele nos tirou do rio.",
      camera: "a-cacadora-1",
    },
    {
      falante: "Rikka",
      retrato: RETRATO_CACADORA_1_PEITOS,
      texto: "Eu vou por ele.",
      camera: "a-cacadora-1",
    },
    {
      falante: "Sarni",
      retrato: RETRATO_CACADORA_2,
      texto: "Dívida de caçadora.",
      camera: "a-cacadora-2",
    },
    {
      falante: "Sarni",
      retrato: RETRATO_CACADORA_2_PEITOS,
      texto: "Meu peito conta por ele.",
      camera: "a-cacadora-2",
    },
    {
      falante: "Vexa",
      retrato: RETRATO_CACADORA_3,
      texto: "Lutou na frente.",
      camera: "a-cacadora-3",
    },
    {
      falante: "Vexa",
      retrato: RETRATO_CACADORA_3_PEITOS,
      texto: "Ele também tem os meus.",
      camera: "a-cacadora-3",
    },
    {
      falante: "Korba",
      retrato: RETRATO_CACADORA_4,
      texto: "Quatro peitos.",
      camera: "a-cacadora-4",
    },
    {
      falante: "Korba",
      retrato: RETRATO_CACADORA_4_PEITOS,
      texto: "Ele não é forasteiro pra nós.",
      camera: "a-cacadora-4",
    },
    {
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_VERGONHA,
      texto: "Eu… só queria que vocês voltassem vivas.",
      camera: "j1",
    },
    {
      falante: "Chefe",
      retrato: RETRATO_CHEFE,
      texto: "A lei é antiga: só entra na tribo quem alcançou o peito de sete goblins.",
      camera: "a-chefe",
    },
    {
      falante: "Chefe",
      retrato: RETRATO_CHEFE,
      texto: "Quatro já se ofereceram. Quatro de sete.",
    },
    {
      falante: "Brekka",
      retrato: RETRATO_BREKKA_PEITOS,
      texto: "Então conta o meu. Cinco.",
      camera: "a1",
    },
    {
      falante: "Brika",
      retrato: RETRATO_BRIKA_PEITOS,
      texto: "E o meu. Seis. Falta um.",
      camera: "a2",
    },
    {
      modo: "narracao",
      texto: "O silêncio cai sobre a praça. Até as fogueiras parecem estalar mais baixo.",
    },
    {
      falante: "Chefe",
      retrato: RETRATO_CHEFE,
      texto: "Seis…",
      camera: "a-chefe",
      cue: "revelarInimigos",
    },
    {
      modo: "narracao",
      texto: "A Chefe mantém os olhos em Chaves, calma demais para quem acabou de ouvir uma ameaça de morte.",
    },
    {
      falante: "Chefe",
      retrato: RETRATO_CHEFE,
      texto: "Eu poderia ser o sétimo. Mas primeiro quero ver como você comanda goblins de verdade.",
    },
    {
      falante: "Chefe",
      retrato: RETRATO_CHEFE,
      texto: "Eu fico. Observo. Se você vencer… meu peito fecha a conta.",
    },
    {
      falante: "Brekka",
      retrato: RETRATO_BREKKA_TENTANDO_ENTENDER,
      texto: "Chefe… você sabe o que isso significa.",
      camera: "a1",
    },
    {
      falante: "Chefe",
      retrato: RETRATO_CHEFE,
      texto: "Sei. Por isso não dou de graça.",
      camera: "a-chefe",
    },
    {
      modo: "pensamento",
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_PENSA,
      texto: "…?",
      camera: "j1",
    },
    {
      modo: "pensamento",
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_PENSA,
      texto: "Então… a prova é o comando. Não a minha lâmina sozinha.",
      camera: "j1",
    },
  ],
};

/**
 * Brika nv. 2 — passiva: o Totem Ancestral passa a curar ela mesma.
 */
export const DIALOGO_BRIKA_CURA_PROPRIA = {
  id: "brika-cura-propria",
  falante: "Brika",
  retrato: RETRATO_BRIKA_PERCEBE_GRACA,
  linhas: [
    {
      modo: "narracao",
      texto: "Um brilho verde-pálido escorre do totem e envolve Brika por um instante. Os arranhões nos braços dela se fecham sozinhos.",
    },
    {
      falante: "Brika",
      retrato: RETRATO_BRIKA_PERCEBE_GRACA,
      texto: "Ih. O totem… respondeu em mim também.",
      camera: "a2",
    },
    {
      modo: "narracao",
      texto: "Ela abre e fecha a mão, testando, como quem experimenta um sapato novo.",
    },
    {
      falante: "Brika",
      retrato: RETRATO_BRIKA_RI_MAU_GOSTO,
      texto: "Então agora eu me curo. Sem pedir licença pra ninguém.",
    },
  ],
};

/**
 * Estágio 5 — uma rival sobrevive à morte da companheira e foge avisar.
 * Retrato/falante preenchidos em tempo de execução pela unidade que foge.
 */
export const DIALOGO_RIVAL_FUGE_AVISAR_CHEFE = {
  id: "rival-fuge-avisar-chefe",
  falante: "Rival",
  retrato: RETRATO_GOBLIN_RIVAL_1,
  linhas: [
    {
      modo: "narracao",
      texto: "A goblin rival recua, ofegante, com os olhos presos em Chaves. Ao lado dela, a companheira já não se levanta.",
    },
    {
      falante: "Rival",
      retrato: RETRATO_GOBLIN_RIVAL_1,
      texto: "Um humano macho comandando goblins?",
    },
    {
      modo: "narracao",
      texto: "Ela engole em seco e mede a distância até a mata.",
    },
    {
      falante: "Rival",
      retrato: RETRATO_GOBLIN_RIVAL_1,
      texto: "Preciso avisar a chefe.",
    },
  ],
};

/**
 * Estágio 5 — ataque: rivais + lobos miram a Chefe; ela só observa o comando.
 */
export const DIALOGO_ESTAGIO_5_ATAQUE = {
  id: "estagio-5-ataque",
  falante: "Chefe",
  retrato: RETRATO_CHEFE,
  linhas: [
    {
      modo: "narracao",
      texto: "Galhos estalam além da paliçada. Uivos longos respondem de três lados, e o cheiro de pelo molhado e metal toma a aldeia.",
    },
    {
      falante: "Rival",
      retrato: RETRATO_GOBLIN_RIVAL_1,
      texto: "Aldeia teimosa… A Rainha Demônio ofereceu proteção. Vocês cuspiram nela.",
    },
    {
      falante: "Rival",
      retrato: RETRATO_GOBLIN_RIVAL_2,
      texto: "Sem a marca dela, vocês apodrecem no mesmo nível — brincando de forjar aço.",
      camera: "a-chefe",
    },
    {
      falante: "Rival",
      retrato: RETRATO_GOBLIN_RIVAL_1,
      texto: "Nós temos a marca. Subimos. A matilha vem pela garganta da Chefe.",
    },
    {
      modo: "narracao",
      texto: "Os lobos arreganham os dentes, impacientes, esperando só a ordem.",
    },
    {
      falante: "Rival",
      retrato: RETRATO_GOBLIN_RIVAL_1,
      texto: "Lobos na frente. Nós atrás. A Chefe cai hoje — o resto ajoelha ou morre.",
    },
    {
      modo: "narracao",
      texto: "A Chefe nem pisca. Apenas ergue o queixo.",
    },
    {
      falante: "Chefe",
      retrato: RETRATO_CHEFE,
      texto: "Eles querem a minha cabeça. Eu não saio deste posto.",
      camera: "a-chefe",
    },
    {
      falante: "Chefe",
      retrato: RETRATO_CHEFE,
      texto: "Forasteiro — comande. Interceptem a matilha antes que cheguem em mim. Quero ver se essas seis escolheram certo.",
    },
    {
      falante: "Korba",
      retrato: RETRATO_CACADORA_4,
      texto: "Nós quatro ouvimos. Protege a Chefe. Manda.",
      camera: "a-cacadora-4",
    },
    {
      falante: "Brekka",
      retrato: RETRATO_BREKKA_IRRITADA,
      texto: "Chaves! Eles vão direto nela — segura o portão!",
      camera: "a1",
    },
    {
      modo: "narracao",
      texto: "Chaves sente o peso da espada na mão e o peso do olhar de todas sobre ele.",
    },
    {
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_LUTA,
      texto: "Entendido. Ninguém passa. A Chefe fica em segurança.",
      camera: "j1",
    },
  ],
};

/**
 * Pós-vitória estágio 5 — Chefe é o 7º peito; casamento = torna Chaves chefe.
 */
export const DIALOGO_FIM_ESTAGIO_5_CHEFE = {
  id: "fim-estagio-5-chefe",
  falante: "Chefe",
  retrato: RETRATO_CHEFE,
  linhas: [
    {
      modo: "narracao",
      texto: "O último lobo foge ganindo para a mata. A aldeia fica em silêncio, e a fumaça das fogueiras sobe reta, sem vento.",
    },
    {
      falante: "Chefe",
      retrato: RETRATO_CHEFE,
      texto: "Comandou. Defendeu. Não pediu que eu sujasse a lâmina.",
      camera: "a-chefe",
    },
    {
      falante: "Chefe",
      retrato: RETRATO_CHEFE,
      texto: "Sete. O meu peito fecha a lei.",
    },
    {
      modo: "narracao",
      texto: "Um silêncio estranho se espalha entre as caçadoras. Todas se entreolham.",
    },
    {
      falante: "Brika",
      retrato: RETRATO_BRIKA_SURPRESA_FALSA,
      texto: "Espera. Se a Chefe conta… isso não é só respeito.",
      camera: "a2",
    },
    {
      falante: "Rikka",
      retrato: RETRATO_CACADORA_1,
      texto: "Na nossa lei… peito da Chefe é voto de união.",
      camera: "a-cacadora-1",
    },
    {
      falante: "Sarni",
      retrato: RETRATO_CACADORA_2,
      texto: "Ela… vai casar com ele?",
      camera: "a-cacadora-2",
    },
    {
      falante: "Vexa",
      retrato: RETRATO_CACADORA_3,
      texto: "Casar com a Chefe. Isso faz dele…",
      camera: "a-cacadora-3",
    },
    {
      falante: "Korba",
      retrato: RETRATO_CACADORA_4,
      texto: "Chefe. Da tribo.",
      camera: "a-cacadora-4",
    },
    {
      modo: "narracao",
      texto: "Todos os olhares voltam para Chaves, que ainda tenta processar a palavra “casar”.",
    },
    {
      falante: "Brekka",
      retrato: RETRATO_BREKKA_IRRITADA_SOBRANCELHA,
      texto: "Chefe—! Você não avisou isso!",
      camera: "a1",
    },
    {
      falante: "Chefe",
      retrato: RETRATO_CHEFE,
      texto: "Avisar estragaria o teste. Ele precisava comandar sem saber o trono no fim.",
      camera: "a-chefe",
    },
    {
      falante: "Brika",
      retrato: RETRATO_BRIKA_RI_MAU_GOSTO,
      texto: "Hihi… do forasteiro ao marido da Chefe. Em um dia.",
      camera: "a2",
    },
    {
      modo: "pensamento",
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_VERGONHA,
      texto: "Casamento. Chefe. Marido. Nada disso estava na minha lista de sobrevivência.",
    },
    {
      falante: "Chaves",
      retrato: RETRATO_PROTAGONISTA_VERGONHA,
      texto: "Eu… só queria um lugar pra ficar.",
      camera: "j1",
    },
    {
      falante: "Chefe",
      retrato: RETRATO_CHEFE,
      texto: "Agora tem. A aldeia. E a responsabilidade dela.",
      camera: "a-chefe",
    },
    {
      modo: "narracao",
      texto: "Pela primeira vez, a Chefe sorri de canto. As caçadoras abrem passagem, e a aldeia inteira parece respirar de novo.",
    },
  ],
};
