import { criarManequimLowPoly } from "../manequim-lowpoly/malha-manequim.js";
import { criarManequimMasculino } from "../manequim-lowpoly/malha-manequim-homem.js";
import { criarChaves } from "../manequim-lowpoly/malha-chaves.js";
import { criarPrincesa } from "../manequim-lowpoly/malha-princesa.js";
import { criarBrekka, criarBrika, criarChefeGoblin } from "../manequim-lowpoly/malha-goblins.js";
import { criarCacadora } from "../manequim-lowpoly/malha-cacadoras.js";
import { criarGuerreira } from "../manequim-lowpoly/malha-guerreira.js";
import { criarLanca } from "../manequim-lowpoly/lanca.js";
import { criarDamaVeu } from "../manequim-lowpoly/malha-dama-veu.js";
import { criarDemoniaAmarela, criarDemoniaRoxa, criarDemoniaVerde } from "../manequim-lowpoly/malha-demonias.js";
import { criarPrincesaLilas } from "../manequim-lowpoly/malha-princesa-lilas.js";
import { criarPlaneta } from "../manequim-lowpoly/malha-planetas.js";
import { criarNaya } from "../manequim-lowpoly/malha-naya.js";
import { criarAyla, criarLira, criarSera } from "../manequim-lowpoly/malha-aldeia.js";
import { criarGlacia } from "../manequim-lowpoly/malha-glacia.js";
import { criarPrincesaEgipcia } from "../manequim-lowpoly/malha-princesa-egipcia.js";
import { criarAndroideLowPoly } from "../manequim-lowpoly/malha-androide.js";
import { criarAndroidePrata } from "../manequim-lowpoly/malha-androide-prata.js";
import { criarAndroideRosa } from "../manequim-lowpoly/malha-androide-rosa.js";
import { criarAndroideFoguete } from "../manequim-lowpoly/malha-androide-foguete.js";
import { criarAndroideHacker } from "../manequim-lowpoly/malha-androide-hacker.js";
import { criarAndroideEscarlate } from "../manequim-lowpoly/malha-androide-escarlate.js";
import { criarOlharCabeca } from "../manequim-lowpoly/expressao/olhar-cabeca.js";
import { criarFisicaSeios } from "../manequim-lowpoly/fisica-seios.js";
import { criarFisicaGluteos } from "../manequim-lowpoly/fisica-gluteos.js";
import { carregarCorpoAnime } from "./corpo-anime.js";
import { carregarCorpoAnimeBase } from "./corpo-anime-base.js";
import { DASH_FOGUETE } from "./dash/perfis-dash.js";
import { PULO_FOGUETE } from "./pulo/perfis-pulo.js";

/**
 * Interface comum dos corpos controláveis:
 * - androide: corpo mecânico; só ele ganha velocidade extra no ar;
 * - grupo: posto nos pés da cápsula e girado pelo rumo (o corpo olha para +Z local);
 * - articulacoes: nomes do Mixamo, usados pelo retarget, IK e inclinação;
 * - opcoesRetarget: repassadas a criarRetargetMixamo (ex.: manterRepouso dos pés de salto);
 * - antesDaPose(): desfaz rotações aditivas antes do retarget;
 * - depoisDaPose(dt, { olharPara }): física secundária, rosto e olhar, depois da pose final;
 * - braco (opcional): braço armado; com ele o jogo liga o combate (mirar/atirar/trocar arma);
 * - movimento (opcional): troca o perfil de pulo (sem ele vale o PULO_PADRAO) e liga o dash;
 * - propulsores (opcional): bocais onde o jogo acende os jatos (-Y local de cada âncora): botas
 *   no pulo e costas no dash;
 * - drone (opcional): acompanha um drone que invade painéis, ilumina, escaneia e atira;
 * - cauda (opcional): cauda mecânica com emissor na ponta; com ela o jogo liga o combate da cauda
 *   (mirar arqueia a cauda, toque dispara rajada, segurar carrega o feixe);
 * - lanca (opcional): lança levada na mão direita; com ela o jogo liga o combate corpo a corpo;
 * - machadinha (opcional): machadinha guardada no quadril e sacada nos golpes corpo a corpo;
 * - poderGelo (opcional): luta com poderes de gelo;
 * - pecas (opcional): itens do inventário que o corpo veste; cada função mostra ou esconde um.
 * @typedef {{
 *   nome: string,
 *   androide: boolean,
 *   grupo: import("three").Object3D,
 *   articulacoes: Record<string, import("three").Object3D>,
 *   opcoesRetarget: { manterRepouso?: string[] },
 *   antesDaPose: () => void,
 *   depoisDaPose: (dt: number, contexto: { olharPara: import("three").Vector3 | null }) => void,
 *   rosto?: ReturnType<typeof import("../manequim-lowpoly/expressao/rosto-expressivo.js").criarRostoExpressivo>,
 *   empurrar?: (deltaV: import("three").Vector3) => void,
 *   braco?: ReturnType<typeof import("../manequim-lowpoly/braco-armas.js").criarBracoArmas>,
 *   movimento?: { pulo: import("./pulo/perfis-pulo.js").PerfilPulo, dash?: import("./dash/perfis-dash.js").PerfilDash },
 *   propulsores?: { botas: import("three").Object3D[], costas?: import("three").Object3D[] },
 *   drone?: boolean,
 *   cauda?: ReturnType<typeof import("../manequim-lowpoly/malha-androide-escarlate.js").criarAndroideEscarlate>["cauda"],
 *   lanca?: ReturnType<typeof criarGuerreira>["lanca"],
 *   machadinha?: ReturnType<typeof criarNaya>["machadinha"],
 *   poderGelo?: boolean,
 *   pecas?: Record<string, (vestida: boolean) => void>,
 *   disposaveis: { dispose: () => void }[],
 * }} PersonagemJogavel
 */

/**
 * Corpo do manequim (ou derivado dele) com rosto expressivo, olhar e físicas secundárias.
 * @param {string} nome
 * @param {ReturnType<typeof criarManequimLowPoly>} corpo
 * @param {{ atualizar: (dt: number) => void, empurrar: (deltaV: import("three").Vector3) => void }[]} fisicas
 * @returns {PersonagemJogavel}
 */
function montarPersonagem(nome, corpo, fisicas) {
  const olhar = criarOlharCabeca(corpo.articulacoes);
  corpo.rosto.definirSeguirCursor?.(true);
  corpo.grupo.traverse((obj) => {
    if (obj.isMesh) obj.castShadow = !obj.userData.semSombra;
  });
  return {
    nome,
    androide: nome.startsWith("androide"),
    grupo: corpo.grupo,
    articulacoes: corpo.articulacoes,
    rosto: corpo.rosto,
    opcoesRetarget: {},
    antesDaPose: () => olhar.desfazer(),
    depoisDaPose(dt, { olharPara }) {
      for (const fisica of fisicas) fisica.atualizar(dt);
      corpo.rosto.definirAlvoOlhar(olharPara ? olhar.medirAlvo(olharPara) : null);
      const estado = corpo.rosto.atualizar(dt);
      olhar.aplicar(estado.cabeca);
    },
    empurrar(deltaV) {
      for (const fisica of fisicas) fisica.empurrar(deltaV);
    },
    disposaveis: corpo.disposaveis,
  };
}

/** Manequim low-poly com rosto expressivo e física de seios e glúteos. */
export function criarPersonagemManequim() {
  const manequim = criarManequimLowPoly();
  return montarPersonagem("manequim", manequim, [
    criarFisicaSeios(manequim.seios),
    criarFisicaGluteos(manequim.gluteos),
  ]);
}

/** Manequim masculino: mesmo esqueleto, sem física de tecido mole. */
export function criarPersonagemManequimHomem() {
  const manequim = criarManequimMasculino();
  return montarPersonagem("manequim-homem", manequim, []);
}

/** Chaves, o protagonista, com camiseta, jeans, tênis e o cabelo das artes. */
export function criarPersonagemChaves() {
  const chaves = criarChaves();
  return { ...montarPersonagem("chaves", chaves, []), pecas: chaves.pecas };
}

/** Princesa com armadura leve e cabelo longo com física, sem braço armado. */
export function criarPersonagemPrincesa() {
  const princesa = criarPrincesa();
  return { ...montarPersonagem("princesa", princesa, [princesa.cabelo]), pecas: princesa.pecas };
}

/** Brekka, a goblin careca de traje de ossos. */
export function criarPersonagemBrekka() {
  const brekka = criarBrekka();
  return { ...montarPersonagem("brekka", brekka, []), pecas: brekka.pecas };
}

/** Brika, a goblin de dreads com física e traje de ossos. */
export function criarPersonagemBrika() {
  const brika = criarBrika();
  return { ...montarPersonagem("brika", brika, [brika.cabelo]), pecas: brika.pecas };
}

/** Coloca a lança de caça na Brika da lição, sem mudar a vitrine da aldeia. */
export function anexarLancaCaca(personagem) {
  if (!personagem || personagem.lanca) return personagem;
  const lanca = criarLanca();
  personagem.grupo.add(lanca.grupo);
  personagem.lanca = { ...lanca, tronco: personagem.articulacoes.Spine2 };
  personagem.disposaveis.push(...lanca.disposaveis);
  personagem.pecas = {
    ...(personagem.pecas ?? {}),
    "lanca-savana": (vestida) => {
      lanca.grupo.visible = vestida;
    },
  };
  return personagem;
}

/** Chefe goblin, de cabelo cacheado com física e traje de contas. */
export function criarPersonagemChefeGoblin() {
  const chefe = criarChefeGoblin();
  return { ...montarPersonagem("chefe-goblin", chefe, [chefe.cabelo]), pecas: chefe.pecas };
}

/** Caçadora goblin com arma de osso na mão, sem combate. */
export function criarPersonagemCacadora(id) {
  const cacadora = criarCacadora(id);
  const personagem = { ...montarPersonagem(id, cacadora, cacadora.fisicas), pecas: cacadora.pecas, pega: cacadora.pega };
  const depois = personagem.depoisDaPose;
  personagem.depoisDaPose = (dt, contexto) => {
    depois(dt, contexto);
    cacadora.pega.aplicar();
  };
  return personagem;
}

/** Guerreira da savana, de dreads com física, traje de couro e lança. */
export function criarPersonagemGuerreira() {
  const guerreira = criarGuerreira();
  return { ...montarPersonagem("guerreira-savana", guerreira, [guerreira.cabelo]), pecas: guerreira.pecas, lanca: guerreira.lanca };
}

/** Dama de Véu, de vestido branco longo com a saia acompanhando as pernas, hijab e véu no rosto. */
export function criarPersonagemDamaVeu() {
  const dama = criarDamaVeu();
  return { ...montarPersonagem("dama-veu", dama, [dama.saia, dama.cabelo]), pecas: dama.pecas };
}

function montarDemonia(demonia) {
  return { ...montarPersonagem(demonia.grupo.name, demonia, demonia.fisicas), pecas: demonia.pecas };
}

/** Demônia amarela de cabelo curto espetado, com asas e cauda que balançam. */
export function criarPersonagemDemoniaAmarela() {
  return montarDemonia(criarDemoniaAmarela());
}

/** Demônia verde de cabelo longo ondulado, com asas e cauda que balançam. */
export function criarPersonagemDemoniaVerde() {
  return montarDemonia(criarDemoniaVerde());
}

/** Demônia roxa de chanel e ombreiras, com asas e cauda que balançam. */
export function criarPersonagemDemoniaRoxa() {
  return montarDemonia(criarDemoniaRoxa());
}

/** Princesa lilás, de cabelo loiro longo com física e armadura branca e lilás. */
export function criarPersonagemPrincesaLilas() {
  const princesa = criarPrincesaLilas();
  return { ...montarPersonagem("princesa-lilas", princesa, [princesa.cabelo]), pecas: princesa.pecas };
}

/** Personagem de um planeta do sistema solar, com tranças com física e saia que acompanha as pernas. */
export function criarPersonagemPlaneta(id) {
  const planeta = criarPlaneta(id);
  return { ...montarPersonagem(planeta.grupo.name, planeta, planeta.fisicas), pecas: planeta.pecas };
}

/** Naya, a Guardiã da Ponte, com tranças nagô, traje de juta e machadinha no quadril. */
export function criarPersonagemNaya() {
  const naya = criarNaya();
  return { ...montarPersonagem("naya", naya, naya.fisicas), pecas: naya.pecas, machadinha: naya.machadinha };
}

function montarAldeia(mulher) {
  return { ...montarPersonagem(mulher.grupo.name, mulher, mulher.fisicas), pecas: mulher.pecas };
}

/** Ayla, da Aldeia da Savana, de ondas longas e traje de pelo. */
export function criarPersonagemAyla() {
  return montarAldeia(criarAyla());
}

/** Sera, da Aldeia da Savana, de cabelo cheio e traje de pelo. */
export function criarPersonagemSera() {
  return montarAldeia(criarSera());
}

/** Lira, da Aldeia da Savana, de cachos longos e traje de pelo. */
export function criarPersonagemLira() {
  return montarAldeia(criarLira());
}

/** Glacia, a prisioneira com poderes de gelo, com o macacão da prisão e o traje de quando se liberta. */
export function criarPersonagemGlacia() {
  const glacia = criarGlacia();
  return { ...montarPersonagem("glacia", glacia, []), pecas: glacia.pecas, poderGelo: true };
}

/** Princesa egípcia de pele azul, com tranças e véu longo que balançam e saia que acompanha as pernas. */
export function criarPersonagemPrincesaEgipcia() {
  const princesa = criarPrincesaEgipcia();
  return { ...montarPersonagem("princesa-egipcia", princesa, princesa.fisicas), pecas: princesa.pecas };
}

/** Corpo anime carregado de um FBX, com o peitoral dourado, a calça branca e sem braço armado. */
export async function criarPersonagemAnime() {
  const corpo = await carregarCorpoAnime();
  return { ...montarPersonagem("anime", corpo, []), pecas: corpo.pecas };
}

/** Corpo anime base com cabelo, carregado de um FBX, com o peitoral dourado e a calça branca. */
export async function criarPersonagemAnimeBase() {
  const corpo = await carregarCorpoAnimeBase();
  return {
    ...montarPersonagem("anime-base", corpo, []),
    opcoesRetarget: { manterRepouso: corpo.manterRepouso },
    pecas: corpo.pecas,
  };
}

/** Androide de armadura rígida com braço armado: sem física de tecido mole. */
export function criarPersonagemAndroide() {
  const androide = criarAndroideLowPoly();
  return { ...montarPersonagem("androide", androide, []), braco: androide.braco };
}

/** Androide prateada com braço armado e cabelo longo com física. */
export function criarPersonagemAndroidePrata() {
  const androide = criarAndroidePrata();
  return { ...montarPersonagem("androide-prata", androide, [androide.cabelo]), braco: androide.braco };
}

/** Androide rosa com braço armado e maria-chiquinhas com física. */
export function criarPersonagemAndroideRosa() {
  const androide = criarAndroideRosa();
  return { ...montarPersonagem("androide-rosa", androide, [androide.cabelo]), braco: androide.braco };
}

/** Androide laranja com braço armado, rabo de cavalo com física, pulo de foguete, flutuar e dash. */
export function criarPersonagemAndroideFoguete() {
  const androide = criarAndroideFoguete();
  return {
    ...montarPersonagem("androide-foguete", androide, [androide.cabelo]),
    braco: androide.braco,
    movimento: { pulo: PULO_FOGUETE, dash: DASH_FOGUETE },
    propulsores: androide.propulsores,
  };
}

/** Androide branca e lima sem arma no braço: o drone companheiro luta e invade painéis. */
export function criarPersonagemAndroideHacker() {
  const androide = criarAndroideHacker();
  return { ...montarPersonagem("androide-hacker", androide, [androide.cabelo]), drone: true };
}

/** Androide vermelha de lâminas nos antebraços (só visual) que atira laser verde da ponta da cauda. */
export function criarPersonagemAndroideEscarlate() {
  const androide = criarAndroideEscarlate();
  return { ...montarPersonagem("androide-escarlate", androide, []), cauda: androide.cauda };
}
