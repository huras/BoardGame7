import {
  criarPersonagemAndroide,
  criarPersonagemAndroidePrata,
  criarPersonagemAndroideFoguete,
  criarPersonagemAndroideHacker,
  criarPersonagemAndroideEscarlate,
  criarPersonagemAndroideRosa,
  criarPersonagemManequim,
  criarPersonagemManequimHomem,
  criarPersonagemChaves,
  criarPersonagemPrincesa,
  criarPersonagemBrekka,
  criarPersonagemBrika,
  criarPersonagemChefeGoblin,
  criarPersonagemCacadora,
  criarPersonagemGuerreira,
  criarPersonagemDamaVeu,
  criarPersonagemDemoniaAmarela,
  criarPersonagemDemoniaVerde,
  criarPersonagemDemoniaRoxa,
  criarPersonagemPrincesaLilas,
  criarPersonagemPlaneta,
  criarPersonagemNaya,
  criarPersonagemAyla,
  criarPersonagemSera,
  criarPersonagemLira,
  criarPersonagemGlacia,
  criarPersonagemPrincesaEgipcia,
  criarPersonagemAnime,
  criarPersonagemAnimeBase,
} from "./personagem-jogavel.js";

import { PLANETAS } from "../manequim-lowpoly/malha-planetas.js";

/** Grupos do seletor de corpos, na ordem em que aparecem. */
export const GRUPOS_CORPOS = {
  protagonista: "Protagonista",
  manequins: "Manequins",
  princesas: "Princesas",
  savana: "Savana e Selva",
  outras: "Outras personagens",
  goblins: "Goblins",
  demonias: "Demônias",
  anime: "Anime",
  androides: "Androides",
  planetas: "Planetas",
};

/**
 * Corpos disponíveis na terceira pessoa, na ordem da vitrine do pátio.
 * `grupo`: chave de `GRUPOS_CORPOS` onde o corpo aparece no seletor.
 * `foraDoPatio`: não entra na vitrine do pátio de testes.
 */
export const CORPOS = {
  chaves: { rotulo: "Chaves", grupo: "protagonista", criar: criarPersonagemChaves },
  manequim: { rotulo: "Manequim", grupo: "manequins", criar: criarPersonagemManequim },
  "manequim-homem": { rotulo: "Manequim Homem", grupo: "manequins", criar: criarPersonagemManequimHomem },
  princesa: { rotulo: "Princesa", grupo: "princesas", criar: criarPersonagemPrincesa },
  brekka: { rotulo: "Brekka", grupo: "goblins", criar: criarPersonagemBrekka },
  brika: { rotulo: "Brika", grupo: "goblins", criar: criarPersonagemBrika },
  "chefe-goblin": { rotulo: "Chefe Goblin", grupo: "goblins", criar: criarPersonagemChefeGoblin },
  rikka: { rotulo: "Rikka", grupo: "goblins", criar: () => criarPersonagemCacadora("rikka"), foraDoPatio: true },
  sarni: { rotulo: "Sarni", grupo: "goblins", criar: () => criarPersonagemCacadora("sarni"), foraDoPatio: true },
  vexa: { rotulo: "Vexa", grupo: "goblins", criar: () => criarPersonagemCacadora("vexa"), foraDoPatio: true },
  korba: { rotulo: "Korba", grupo: "goblins", criar: () => criarPersonagemCacadora("korba"), foraDoPatio: true },
  "guerreira-savana": { rotulo: "Guerreira da Savana", grupo: "savana", criar: criarPersonagemGuerreira },
  "dama-veu": { rotulo: "Dama de Véu", grupo: "outras", criar: criarPersonagemDamaVeu },
  "demonia-amarela": { rotulo: "Demônia Amarela", grupo: "demonias", criar: criarPersonagemDemoniaAmarela },
  "demonia-verde": { rotulo: "Demônia Verde", grupo: "demonias", criar: criarPersonagemDemoniaVerde },
  "demonia-roxa": { rotulo: "Demônia Roxa", grupo: "demonias", criar: criarPersonagemDemoniaRoxa },
  "princesa-lilas": { rotulo: "Princesa Lilás", grupo: "princesas", criar: criarPersonagemPrincesaLilas },
  naya: { rotulo: "Naya", grupo: "savana", criar: criarPersonagemNaya },
  ayla: { rotulo: "Ayla", grupo: "savana", criar: criarPersonagemAyla },
  sera: { rotulo: "Sera", grupo: "savana", criar: criarPersonagemSera },
  lira: { rotulo: "Lira", grupo: "savana", criar: criarPersonagemLira },
  glacia: { rotulo: "Glacia", grupo: "outras", criar: criarPersonagemGlacia },
  "princesa-egipcia": { rotulo: "Princesa Egípcia", grupo: "princesas", criar: criarPersonagemPrincesaEgipcia },
  anime: { rotulo: "Anime", grupo: "anime", criar: criarPersonagemAnime },
  "anime-base": { rotulo: "Anime Base", grupo: "anime", criar: criarPersonagemAnimeBase },
  androide: { rotulo: "Androide", grupo: "androides", criar: criarPersonagemAndroide },
  prata: { rotulo: "Androide Prata", grupo: "androides", criar: criarPersonagemAndroidePrata },
  rosa: { rotulo: "Androide Rosa", grupo: "androides", criar: criarPersonagemAndroideRosa },
  foguete: { rotulo: "Androide Foguete", grupo: "androides", criar: criarPersonagemAndroideFoguete },
  hacker: { rotulo: "Androide Hacker", grupo: "androides", criar: criarPersonagemAndroideHacker },
  escarlate: { rotulo: "Androide Escarlate", grupo: "androides", criar: criarPersonagemAndroideEscarlate },
  ...Object.fromEntries(Object.entries(PLANETAS).map(([id, { nome }]) => [
    `planeta-${id}`,
    { rotulo: nome, grupo: "planetas", criar: () => criarPersonagemPlaneta(id), foraDoPatio: true },
  ])),
};

/** Corpos separados por grupo para o seletor. Um corpo sem grupo conhecido vai para "outras". */
export function corposPorGrupo() {
  const grupos = new Map(Object.entries(GRUPOS_CORPOS).map(([id, rotulo]) => [id, { id, rotulo, corpos: [] }]));
  for (const [id, { rotulo, grupo }] of Object.entries(CORPOS)) {
    (grupos.get(grupo) ?? grupos.get("outras")).corpos.push({ id, rotulo });
  }
  return [...grupos.values()].filter((grupo) => grupo.corpos.length);
}
