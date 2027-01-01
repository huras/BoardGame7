/**
 * Atalhos para os mapas da terceira pessoa. `mapa` é a chave em MAPAS
 * (js/terceira-pessoa/mapas.js), que fica de fora daqui para o índice não carregar o jogo.
 */
const MAPAS_DEMOS = [
  ["fuga-palacio", "Fuga para o Palácio", "Corra com a Princesa pelos telhados da cidade, pela escadaria em obras e pelos andaimes até a antessala do trono.", ["plataforma"]],
  ["ponte-selva", "Ponte da Selva", "Ponte de cordas sobre um cânion, guardada por Naya. Junte 10 moedas para o pedágio ou lute com ela.", ["exploração", "combate"]],
  ["vila-selva", "Vila da Selva", "Cabanas de palha sobre palafitas num vale, com riacho e cachoeira ao fundo.", ["exploração"]],
  ["aldeia-savana", "Aldeia da Savana", "Aldeia de cabanas redondas de palha aberta para exploração livre.", ["exploração"]],
  ["ginasio", "Ginásio da Universidade", "Ginásio poliesportivo banhado de sol, com quadra de madeira envernizada, arquibancadas e galerias para explorar.", ["exploração"]],
  ["savana-cacada", "Caçada de Zebras", "Savana aberta ao amanhecer para explorar e caçar zebras com a Guerreira da Savana.", ["caça"]],
  ["palacio-egipcio", "Palácio Egípcio", "Cidadela de adobe ao pôr do sol, com pátios, salas mobiliadas e um mistério leve para a Princesa Egípcia.", ["exploração"]],
  ["fabrica", "Fábrica de Androides Pratas", "Linha de montagem, fundição e laboratório subterrâneo num mapa feito para combate.", ["combate"]],
  ["caverna", "Caverna de Magma", "Câmaras de lava, escotilhas e plataformas móveis no estilo Metroid. Feita para a Androide Foguete.", ["plataforma", "combate"]],
  ["prisao", "Prisão de Segurança Máxima", "Fuja com Glacia da cela de contenção térmica até o pátio externo.", ["fuga"]],
  ["espaco", "Espaço", "Plataforma entre estrelas com as nove personagens dos planetas e o astro de cada uma.", ["vitrine"]],
  ["aldeia-goblin", "Aldeia Goblin", "Clareira de terra ao entardecer com as sete goblins reunidas.", ["vitrine"]],
  ["parque", "Parque de Tiro", "Estande com alvos fixos, móveis, drones e um blindado para testar as armas.", ["teste"]],
  ["patio", "Pátio de Testes", "Rampas, escadas, caixas e uma torre para experimentar a locomoção.", ["teste"]],
  ["arena", "Arena Murada", "Chão liso cercado por muros para testar movimento e combate.", ["teste"]],
];

export const demosMapas = [
  ...MAPAS_DEMOS.map(([mapa, titulo, descricao, tags]) => ({
    mapa,
    arquivo: `terceira-pessoa.html?mapa=${mapa}`,
    capa: `assets/demos/mapas/${mapa}.webp`,
    titulo,
    descricao,
    categoria: "mapas",
    tags: ["mapa", ...tags],
  })),
  {
    mapa: "savana-cacada",
    arquivo: "terceira-pessoa.html?mapa=savana-cacada&cena=licao&corpo=brika",
    capa: "assets/demos/mapas/savana-cacada.webp",
    titulo: "Lição de Caça · Brika e Brekka",
    descricao: "Cena na savana: Brika procura a irmã, as duas conversam e a jogadora caça uma zebra com a lição da lança.",
    categoria: "mapas",
    tags: ["mapa", "caça", "cena"],
  },
];
