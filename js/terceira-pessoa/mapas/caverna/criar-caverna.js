import * as THREE from "three";
import { criarCampoInteracao } from "../../interacao/campo-interacao.js";
import { criarLote } from "../fabrica/kit-modular.js";
import { criarMateriaisFabrica } from "../fabrica/materiais-fabrica.js";
import { criarAmbienteCaverna } from "./ambiente-caverna.js";
import { criarAudioCaverna } from "./audio-caverna.js";
import { criarMusicaGaleria } from "./musica-galeria.js";
import { criarPedestalBotas } from "./botas/pedestal-botas.js";
import { montarBlockout } from "./blockout-caverna.js";
import { geometriaCupula } from "./cupula-caverna.js";
import { criarDefensorasCaverna } from "./defensoras-caverna.js";
import { criarEscotilhas } from "./escotilha.js";
import { criarEstacoes } from "./estacoes-caverna.js";
import { criarGaleria } from "./galeria/criar-galeria.js";
import { criarLava } from "./lava.js";
import { CHECKPOINTS, GEISERES, LIGACOES, PEDESTAL_BOTAS, PONTO_INICIAL, RUMO_INICIAL, SALAS, salaPorId } from "./layout-caverna.js";
import { criarLuzesCaverna } from "./luzes-caverna.js";
import { criarPlantaCaverna } from "./minimapa-caverna.js";
import { criarMateriaisCaverna } from "./materiais-caverna.js";
import { criarEtiquetasCaverna } from "./etiquetas-caverna.js";
import { criarPlataformasMundo } from "./mundo-plataformas.js";
import { criarParticulas } from "./particulas-caverna.js";
import { CONFIG_PERIGOS, criarPerigos } from "./perigos-caverna.js";
import { criarCheckpointCaverna } from "./retorno/checkpoint-caverna.js";
import { criarPontosRetorno, salaVizinha } from "./retorno/pontos-retorno.js";
import { criarRastreadorSalas } from "./retorno/rastreador-salas.js";
import { criarLoteRocha, criarRuidoCaverna, montarRochaSala } from "./rocha-caverna.js";
import { montarFabricaLava } from "./fabrica-lava.js";
import { montarPartesMetalicas } from "./tubo-metalico.js";

/** Salas visíveis: a atual e as vizinhas até esta profundidade no grafo das ligações. */
const PROFUNDIDADE_VISIVEL = 2;
/** Escuridão para a lanterna do drone: câmaras de rocha meia-luz, tubos claros, galeria pelo céu. */
const ESCURIDAO = { rocha: 0.5, metal: 0.2, galeria: 0.7 };

const COR_LAVA = new THREE.Color(0xff5a1e);
const COR_CASCATA = new THREE.Color(0xff7a2a);
const COR_FRIA = new THREE.Color(0xcfe0ff);

/** Vizinhos de cada sala pelas ligações. */
function grafoSalas() {
  const vizinhos = new Map(SALAS.map((s) => [s.id, []]));
  for (const l of LIGACOES) {
    vizinhos.get(l.a).push(l.b);
    vizinhos.get(l.b).push(l.a);
  }
  return vizinhos;
}

/** Salas até `profundidade` passos de `origem` (busca em largura). */
function salasAte(vizinhos, origem, profundidade, saida) {
  saida.clear();
  saida.add(origem);
  let borda = [origem];
  for (let d = 0; d < profundidade; d += 1) {
    const proxima = [];
    for (const id of borda) {
      for (const v of vizinhos.get(id)) {
        if (saida.has(v)) continue;
        saida.add(v);
        proxima.push(v);
      }
    }
    borda = proxima;
  }
  return saida;
}

/** Disco de sombra de contato: mostra onde a jogadora vai pousar (vale ouro no platforming). */
function criarSombraContato() {
  const tamanho = 128;
  const canvas = document.createElement("canvas");
  canvas.width = tamanho;
  canvas.height = tamanho;
  const ctx = canvas.getContext("2d");
  const g = ctx.createRadialGradient(tamanho / 2, tamanho / 2, 0, tamanho / 2, tamanho / 2, tamanho / 2);
  g.addColorStop(0, "rgba(0,0,0,1)");
  g.addColorStop(0.55, "rgba(0,0,0,0.55)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, tamanho, tamanho);
  const textura = new THREE.CanvasTexture(canvas);
  const material = new THREE.MeshBasicMaterial({
    map: textura,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    color: 0x000000,
    fog: false,
  });
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.rotateX(-Math.PI / 2);
  const malha = new THREE.Mesh(geo, material);
  malha.renderOrder = 4;
  return { malha, liberar: () => (textura.dispose(), material.dispose(), geo.dispose()) };
}

/**
 * Caverna de Magma: tubos de serviço metálicos ligando câmaras de rocha com lava, escotilhas no
 * estilo Metroid (abrem por proximidade, trancam nas arenas em combate), platforming calibrado
 * para a Androide Foguete, gêiseres, plataformas móveis e estações de salvamento.
 *
 * Ordem: materiais → planta (blockout, só colisão) → rocha e metal por sala (lotes por sala, para
 * o culling) → escotilhas, estações, lava, plataformas → colisores → defensoras (assam a
 * navegação com tudo no mundo).
 * @param {Awaited<ReturnType<typeof import("../../fisica-personagem.js").criarFisicaPersonagem>>} fisica
 * @param {import("../../cenario.js").ContextoCenario} contexto
 */
export function criarCaverna(fisica, { renderer, efeitos: efeitosMundo, jogador, animacao, opcoes, botasColetadas, aoGanharFoguete }) {
  const grupo = new THREE.Group();
  grupo.name = "caverna-de-magma";
  const disposaveis = [];
  const colisoes = [];
  const sintetizador = efeitosMundo?.sintetizador ?? null;

  const recursos = criarMateriaisFabrica(renderer);
  const m = recursos.materiais;
  const rochas = criarMateriaisCaverna();
  const mc = rochas.materiais;

  // Um grupo e quatro lotes por sala: a sala inteira some quando fica fora de vista.
  const salas = new Map(
    SALAS.map((s) => {
      const g = new THREE.Group();
      g.name = `sala:${s.id}`;
      grupo.add(g);
      return [
        s.id,
        {
          sala: s,
          grupo: g,
          estrutura: criarLote(`${s.id}:estrutura`),
          semSombra: criarLote(`${s.id}:sem-sombra`),
          casca: criarLoteRocha(`${s.id}:casca`),
          apoios: criarLoteRocha(`${s.id}:apoios`),
        },
      ];
    }),
  );
  const grupoDe = (id) => salas.get(id).grupo;
  const loteDe = (id) => salas.get(id);

  const planta = montarBlockout(colisoes);
  const ruido = criarRuidoCaverna();
  for (const s of salas.values()) {
    montarRochaSala({ sala: s.sala, m: mc, loteCasca: s.casca, loteApoios: s.apoios, grupo: s.grupo, disposaveis, ruido });
  }
  const cupulas = [];
  for (const s of SALAS) {
    if (!s.cupula) continue;
    const cupula = geometriaCupula(s, mc.rocha);
    grupoDe(s.id).add(cupula.malha, cupula.anel, cupula.olho, cupula.fuste);
    cupulas.push(cupula);
  }
  const pedestal = criarPedestalBotas({
    grupo: grupoDe("travessiaBotas"),
    materiais: m,
    jaColetado: !!botasColetadas?.(),
  });
  const metal = montarPartesMetalicas({ pecas: planta.pecas, m, loteDe });
  const fabricaLava = montarFabricaLava({ m, loteDe });
  /** Quanto céu a jogadora enxerga (0..1): escala a luz da cena; os materiais da galeria compensam. */
  const fatorCeu = { value: 1 };
  const galeria = criarGaleria({ fisica, renderer, m, texturas: rochas.texturas, grupoSala: grupoDe("galeria"), colisoes, fatorCeu, sala: "galeria" });
  // Embarque na Estrela de Fogo: o aviso fica no pé da escada e acompanha a nave onde ela pousar.
  const veiculo = galeria.veiculo;
  const embarque = {
    id: "embarque-estrela",
    posicao: veiculo.paraMundo(veiculo.pontos.escada),
    raio: 2.6,
    rotulo: "Embarcar na Estrela de Fogo",
    tipo: "nave",
    disponivel: () => veiculo.disponivel,
    estado: () => (veiculo.disponivel ? "pronta" : "chegando"),
    interagir: (contexto) => contexto.embarcar?.(),
  };
  const interacao = criarCampoInteracao([embarque]);
  const escotilhas = criarEscotilhas({ fisica, m, grupoDe, loteDe, sintetizador });
  const estacoes = criarEstacoes({ m, grupoDe, loteDe, sintetizador });
  const lava = criarLava({ grupoDaSala: grupoDe, salas: SALAS });
  const plataformas = criarPlataformasMundo({ fisica, m, mc, grupoDe, sintetizador, acoLava: fabricaLava.materiais.piso });

  for (const s of salas.values()) {
    // Tubos são cascas fechadas: por fora, a sombra deles apagaria a borda das câmaras vizinhas.
    const fechada = s.sala.tipo === "tubo";
    disposaveis.push(...s.estrutura.finalizar(s.grupo, { sombra: !fechada }));
    disposaveis.push(...s.semSombra.finalizar(s.grupo, { sombra: false }));
    // A casca não projeta sombra: o teto taparia a luz-chave.
    disposaveis.push(...s.casca.finalizar(s.grupo, { sombra: false }));
    disposaveis.push(...s.apoios.finalizar(s.grupo, { sombra: true }));
  }

  const colisores = colisoes.map(({ centro, medidas, quat }) =>
    fisica.adicionarCaixa(
      { x: centro[0], y: centro[1], z: centro[2] },
      { x: medidas[0] / 2, y: medidas[1] / 2, z: medidas[2] / 2 },
      quat ? { x: quat.x, y: quat.y, z: quat.z, w: quat.w } : undefined,
    ),
  );
  for (const c of planta.convexos) {
    const colisor = fisica.adicionarConvexo(c.pontos, { x: c.centro[0], y: c.centro[1], z: c.centro[2] });
    if (colisor) colisores.push(colisor);
  }

  // Partículas: brasas subindo da lava, cinza caindo nas câmaras, fagulhas da forja e o jato dos gêiseres.
  const tempoParticulas = { value: 0 };
  const particulas = [];
  const jatos = [];
  const adicionarParticulas = (sala, opcoes) => {
    const p = criarParticulas({ ...opcoes, tempo: tempoParticulas });
    grupoDe(sala).add(p.pontos);
    particulas.push(p);
    return p;
  };
  for (const s of SALAS) {
    const area = (s.x[1] - s.x[0]) * (s.z[1] - s.z[0]);
    if (s.lava !== undefined) {
      adicionarParticulas(s.id, {
        minimo: [s.x[0], s.lava, s.z[0]],
        maximo: [s.x[1], s.lava + 10, s.z[1]],
        quantidade: Math.min(520, Math.round(area / 5)),
        cor: 0xff7a2a,
        brilho: 4,
        tamanho: 0.07,
        velocidade: 1.1,
        balanco: 0.5,
        semente: s.id.length * 31,
      });
    }
    if (s.tipo === "caverna" || s.tipo === "arena") {
      adicionarParticulas(s.id, {
        minimo: [s.x[0], s.lava ?? s.piso, s.z[0]],
        maximo: [s.x[1], s.teto - 1, s.z[1]],
        quantidade: Math.min(320, Math.round(area / 9)),
        cor: 0x6a625c,
        brilho: 0.8,
        tamanho: 0.05,
        velocidade: -0.35,
        balanco: 0.9,
        aditivo: false,
        semente: s.id.length * 57,
      });
    }
  }
  adicionarParticulas("forja", {
    minimo: [-21.5, 19, -68.5],
    maximo: [-16.5, 29, -63.5],
    quantidade: 160,
    cor: 0xffa040,
    brilho: 5,
    tamanho: 0.06,
    velocidade: 2.2,
    balanco: 0.6,
    semente: 99,
  });
  for (const g of GEISERES) {
    const s = salaPorId(g.sala);
    const p = adicionarParticulas(g.sala, {
      minimo: [g.x - g.raio, s.lava, g.z - g.raio],
      maximo: [g.x + g.raio, s.lava + g.altura + 1, g.z + g.raio],
      quantidade: 180,
      cor: 0xffa040,
      brilho: 5,
      tamanho: 0.12,
      velocidade: 11,
      balanco: 0.3,
      semente: Math.round(g.x * 13),
    });
    p.definirIntensidade(0);
    jatos.push({ g, p });
  }

  // Luzes: todas viram âncoras do pool (só as mais relevantes perto da jogadora acendem).
  const luzes = criarLuzesCaverna({ grupo });
  for (const s of SALAS) {
    if (s.lava !== undefined) {
      const passo = 12;
      for (let x = s.x[0] + passo / 2; x < s.x[1]; x += passo) {
        for (let z = s.z[0] + passo / 2; z < s.z[1]; z += passo) {
          luzes.adicionar({ sala: s.id, posicao: new THREE.Vector3(x, s.lava + 1.2, z), cor: COR_LAVA, intensidade: 2.2, alcance: 13, tremula: 0.15 });
        }
      }
    }
    if (s.tipo === "tubo") {
      const centro = new THREE.Vector3((s.x[0] + s.x[1]) / 2, s.teto - 0.7, (s.z[0] + s.z[1]) / 2);
      luzes.adicionar({ sala: s.id, posicao: centro, cor: COR_FRIA, intensidade: 1.1, alcance: 7 });
    }
    // As luzes da lava ficam baixas: sem este preenchimento a parede alta e o teto somem no breu.
    // Intensidade alta porque a luz pontual cai com o quadrado da distância até a rocha.
    if (s.tipo === "caverna" || s.tipo === "arena") {
      const sx = s.x[1] - s.x[0];
      const sz = s.z[1] - s.z[0];
      const alturaSala = s.teto - s.piso;
      const alcance = Math.max(28, alturaSala + 16);
      const aoLongoX = sx >= sz;
      const comprimento = aoLongoX ? sx : sz;
      const passos = Math.max(1, Math.round(comprimento / 22));
      const alturas = alturaSala > 16 ? [s.piso + alturaSala * 0.42, s.teto - 2.6] : [s.teto - 2.6];
      for (let i = 0; i < passos; i += 1) {
        const t = (i + 0.5) / passos;
        const x = aoLongoX ? s.x[0] + sx * t : (s.x[0] + s.x[1]) / 2;
        const z = aoLongoX ? (s.z[0] + s.z[1]) / 2 : s.z[0] + sz * t;
        for (const y of alturas) {
          luzes.adicionar({
            sala: s.id,
            posicao: new THREE.Vector3(x, y, z),
            cor: COR_CASCATA,
            intensidade: s.lava !== undefined ? 58 : 32,
            alcance,
            tremula: 0.04,
            preenchimento: true,
          });
        }
      }
    }
  }
  luzes.adicionar(galeria.ancoras);
  for (const c of lava.ancorasCascatas) {
    luzes.adicionar({ sala: c.sala, posicao: c.posicao, cor: COR_CASCATA, intensidade: 1.6 + c.largura * 0.4, alcance: 11, tremula: 0.1 });
  }
  // Rachaduras acesas no chão da câmara de basalto e a boca da fornalha.
  for (const [x, z] of [[80, 0], [92, 10], [92, -10]]) {
    luzes.adicionar({ sala: "arena1", posicao: new THREE.Vector3(x, 0.5, z), cor: COR_LAVA, intensidade: 1.8, alcance: 11, tremula: 0.2 });
  }
  luzes.adicionar({ sala: "forja", posicao: new THREE.Vector3(-19, 19.6, -66), cor: COR_CASCATA, intensidade: 3, alcance: 13, tremula: 0.25 });
  luzes.adicionar({ sala: "forja", posicao: new THREE.Vector3(-9, 22, -66), cor: COR_LAVA, intensidade: 0.9, alcance: 10 });
  for (const cupula of cupulas) {
    luzes.adicionar({ sala: "cupulaBotas", posicao: cupula.centro, cor: COR_CASCATA, intensidade: 2.8, alcance: 18, tremula: 0.08 });
  }
  luzes.adicionar({ sala: "cupulaBotas", posicao: new THREE.Vector3(115, 9.4, -61), cor: COR_LAVA, intensidade: 2.2, alcance: 15, tremula: 0.16 });
  luzes.adicionar({ sala: "cupulaBotas", posicao: new THREE.Vector3(106, 9.6, -55), cor: COR_CASCATA, intensidade: 1.7, alcance: 12, tremula: 0.1 });
  luzes.adicionar({ sala: "cupulaBotas", posicao: new THREE.Vector3(124.5, 9.6, -60), cor: COR_CASCATA, intensidade: 1.7, alcance: 12, tremula: 0.1 });
  luzes.adicionar({ sala: "travessiaBotas", posicao: new THREE.Vector3(PEDESTAL_BOTAS.posicao[0], PEDESTAL_BOTAS.posicao[1] + 1.4, PEDESTAL_BOTAS.posicao[2]), cor: COR_CASCATA, intensidade: 1.6, alcance: 9, tremula: 0.1 });
  luzes.adicionar({ sala: "poco", posicao: new THREE.Vector3(93.1, 9.4, -47.2), cor: COR_CASCATA, intensidade: 1.5, alcance: 8, tremula: 0.1 });
  luzes.adicionar(pedestal.ancora);
  const luzesGeiser = GEISERES.map((g) => {
    const a = { sala: g.sala, posicao: new THREE.Vector3(g.x, salaPorId(g.sala).lava + 2, g.z), cor: COR_CASCATA, intensidade: 0, alcance: 12, tremula: 0.2 };
    luzes.adicionar(a);
    return a;
  });
  luzes.adicionar(escotilhas.lista.map((e) => e.ancoraLuz));
  luzes.adicionar(estacoes.ancoras);
  luzes.adicionar(plataformas.ancoras);
  luzes.adicionar(fabricaLava.ancoras);

  const ambiente = criarAmbienteCaverna({ grupo, reflexo: recursos.reflexo, fatorCeu });
  const audio = criarAudioCaverna({ sintetizador });
  const musica = criarMusicaGaleria({ sintetizador });
  /** Quanto a chegada espera a trilha poder tocar (s); controle não conta como gesto para o navegador. */
  const ESPERA_TRILHA = 8;
  let esperandoTrilha = 0;
  const perigos = criarPerigos({ salas: SALAS, geiseres: GEISERES, checkpoints: CHECKPOINTS });
  const etiquetas = criarEtiquetasCaverna({
    pai: renderer.domElement.parentElement ?? document.body,
    plataformas,
    perigos,
    salaVisivel: (id) => visiveis.size === 0 || visiveis.has(id),
  });
  const sombraContato = criarSombraContato();
  grupo.add(sombraContato.malha);

  // As defensoras assam a navegação com todos os colisores já no mundo.
  const defesa =
    opcoes?.inimigos !== false && jogador && animacao
      ? criarDefensorasCaverna({ fisica, efeitos: efeitosMundo, jogador, animacao, escotilhas, dificuldade: opcoes?.dificuldade })
      : null;
  const inimigos = defesa?.campo ?? null;
  if (inimigos) grupo.add(inimigos.grupo);

  const pontoInicial = new THREE.Vector3(...PONTO_INICIAL);
  /** Mutável: o cenário copia este objeto uma vez; a estação ativa reescreve posição e rumo. */
  const pontoRenascer = { posicao: pontoInicial.clone(), rumo: RUMO_INICIAL };
  let salaEstacao = "galeria";
  /** Estação acesa por último (minimapa); null até tocar a primeira. */
  let estacaoAtiva = null;

  const pontosRetorno = criarPontosRetorno(salaPorId);
  const entradasSeguras = medirEntradas();
  const checkpoint = criarCheckpointCaverna({
    rastreador: criarRastreadorSalas(LIGACOES),
    pontos: pontosRetorno,
    ligacoes: LIGACOES,
    salaPorId,
    entradaSegura: (ligacao, sala) => entradasSeguras.get(`${ligacao.id}|${sala}`),
    defesa: defesa && { arenaEmCombate: defesa.arenaEmCombate, reiniciarArena: (id) => defesa.reiniciarArena(id) },
    estacao: () => ({ posicao: pontoRenascer.posicao, rumo: pontoRenascer.rumo, sala: salaEstacao }),
  });
  checkpoint.reiniciar("galeria");

  /**
   * Onde reaparecer depois de cada porta, medido uma vez: o ponto logo dentro da sala vale se tem
   * chão firme na altura da porta (e acima da lava); senão fica a soleira do lado de fora.
   */
  function medirEntradas() {
    const mapa = new Map();
    const origem = { x: 0, y: 0, z: 0 };
    const desce = { x: 0, y: -1, z: 0 };
    for (const l of LIGACOES) {
      for (const id of [l.a, l.b]) {
        const p = pontosRetorno.entrada(l, id);
        const sala = salaPorId(id);
        origem.x = p.posicao[0];
        origem.y = l.piso + 1.5;
        origem.z = p.posicao[2];
        const hit = fisica.lancarRaio(origem, desce, 3);
        const firme =
          hit && Math.abs(hit.ponto.y - l.piso) <= 0.6 && (sala.lava === undefined || hit.ponto.y > sala.lava + CONFIG_PERIGOS.margemLava);
        mapa.set(
          `${l.id}|${id}`,
          firme
            ? { posicao: [p.posicao[0], hit.ponto.y, p.posicao[2]], rumo: p.rumo, sala: id }
            : { ...pontosRetorno.soleira(l, id), sala: salaVizinha(l, id) },
        );
      }
    }
    return mapa;
  }

  const vizinhos = grafoSalas();
  const visiveis = new Set();
  let salaAtual = salaPorId("galeria");
  let idVisiveis = "";
  const corpos = [];
  const estadoGeiseresAudio = GEISERES.map((g) => ({ id: g.id, x: g.x, y: salaPorId(g.sala).lava, z: g.z, fase: "repouso" }));
  const quadroAudio = {
    foco: null,
    distanciaLava: Infinity,
    fria: 0,
    externa: 0,
    lampada: 0,
    estouros: lava.estouros,
    geiseres: estadoGeiseresAudio,
    nave: galeria.quadroNave,
  };
  const baixo = { x: 0, y: -1, z: 0 };
  const origemRaio = { x: 0, y: 0, z: 0 };
  let alturaTela = 0;

  function atualizarVisiveis(foco) {
    const s = planta.salaEm(foco.x, foco.z);
    checkpoint.observar(s?.id ?? null);
    if (s) salaAtual = s;
    if (salaAtual.id === idVisiveis) return;
    idVisiveis = salaAtual.id;
    salasAte(vizinhos, salaAtual.id, PROFUNDIDADE_VISIVEL, visiveis);
    for (const [sid, s2] of salas) s2.grupo.visible = visiveis.has(sid);
  }

  function atualizarSombraContato(foco) {
    origemRaio.x = foco.x;
    origemRaio.y = foco.y + 0.3;
    origemRaio.z = foco.z;
    const hit = fisica.lancarRaio(origemRaio, baixo, 30);
    const malha = sombraContato.malha;
    if (!hit) {
      malha.visible = false;
      return;
    }
    const altura = Math.max(0, foco.y - hit.ponto.y);
    malha.visible = true;
    malha.position.set(hit.ponto.x, hit.ponto.y + 0.02, hit.ponto.z);
    const tamanho = 0.75 + Math.min(altura, 12) * 0.04;
    malha.scale.set(tamanho, 1, tamanho);
    malha.material.opacity = altura < 0.05 ? 0.38 : 0.6 * (1 - Math.min(1, altura / 22)) + 0.12;
  }

  function atualizar(dt, quadro) {
    const foco = quadro.foco;
    atualizarVisiveis(foco);
    rochas.atualizar(dt);
    tempoParticulas.value = (tempoParticulas.value + dt) % 1000;
    const altura = renderer.domElement.height;
    if (altura !== alturaTela) {
      alturaTela = altura;
      for (const p of particulas) p.definirEscalaTela(altura);
    }

    const estados = perigos.atualizar(dt);
    const estacao = perigos.tocarEstacao(foco);
    if (estacao) {
      estacoes.ativar(estacao.id);
      pontoRenascer.posicao.set(...estacao.renascer);
      pontoRenascer.rumo = estacao.rumo;
      salaEstacao = estacao.sala;
      estacaoAtiva = estacao.id;
    }
    plataformas.atualizar(dt, foco);
    if (pedestal.atualizar(dt, foco)) aoGanharFoguete?.();
    lava.atualizar(dt, estados, visiveis);
    for (let i = 0; i < GEISERES.length; i += 1) {
      const e = estados.get(GEISERES[i].id);
      const luz = luzesGeiser[i];
      luz.intensidade = e.fase === "erupcao" ? 4 * (e.altura / GEISERES[i].altura) + 0.5 : e.fase === "aviso" ? 0.8 + e.progresso * 1.2 : 0;
      jatos[i].p.definirIntensidade(e.fase === "erupcao" ? Math.min(1, e.altura / (GEISERES[i].altura * 0.5)) : 0);
      estadoGeiseresAudio[i].fase = e.fase;
    }

    corpos.length = 0;
    corpos.push(foco);
    if (defesa) for (const p of defesa.corposQueAbrem()) corpos.push(p);
    escotilhas.atualizar(dt, corpos, visiveis);
    defesa?.atualizarArenas(dt, foco, foco);
    estacoes.atualizar(dt, visiveis);
    const metalica = salaAtual.tipo === "tubo";
    ambiente.definirZona(salaAtual.tipo === "galeria" ? "externa" : metalica ? "fria" : "quente");
    const externa = ambiente.pesoExterna;
    fatorCeu.value = THREE.MathUtils.lerp(1, galeria.ceuEm(foco), externa);
    ambiente.atualizar(dt, renderer);
    // Reflexo da cena (corpo da jogadora, nave): o céu na galeria, a lava na caverna.
    const cena = grupo.parent;
    if (cena) cena.environment = externa > 0.5 ? galeria.reflexo : recursos.reflexo;
    const segurarChegada = !musica.tocando && !musica.indisponivel && esperandoTrilha < ESPERA_TRILHA;
    if (segurarChegada) esperandoTrilha += dt;
    // LOD e pool de luzes seguem a câmera: na chegada ela está no chão e a jogadora, na nave longe.
    const observador = quadro.camera?.position ?? foco;
    const somGaleria = galeria.atualizar(dt, {
      segurarChegada,
      visivel: visiveis.has("galeria"),
      camera: observador,
      presenca: externa,
      densidadeNeblina: ambiente.densidade,
      alturaTela: altura,
    });
    veiculo.paraMundo(veiculo.pontos.escada, embarque.posicao);
    luzes.atualizar(dt, observador, visiveis);

    quadroAudio.foco = foco;
    quadroAudio.distanciaLava = salaAtual.lava !== undefined ? Math.max(0, foco.y - salaAtual.lava) : Infinity;
    quadroAudio.fria = metalica ? 1 : 0;
    quadroAudio.externa = externa;
    quadroAudio.lampada = somGaleria.lampada;
    audio.atualizar(dt, quadroAudio);
    musica.atualizar(dt, quadroAudio);

    atualizarSombraContato(foco);
    inimigos?.atualizar(dt, quadro);
  }

  function liberar() {
    etiquetas.liberar();
    inimigos?.liberar();
    audio.liberar();
    musica.liberar();
    luzes.liberar();
    plataformas.liberar();
    estacoes.liberar();
    galeria.liberar();
    escotilhas.liberarRecursos();
    lava.liberar();
    metal.liberar();
    fabricaLava.liberar();
    ambiente.liberar();
    sombraContato.liberar();
    pedestal.liberar();
    for (const cupula of cupulas) cupula.liberar();
    for (const p of particulas) p.liberar();
    grupo.removeFromParent();
    for (const colisor of colisores) fisica.removerColisor(colisor);
    for (const d of disposaveis) d.dispose();
    rochas.liberar();
    recursos.liberar();
  }

  return {
    grupo,
    ambiente: ambiente.configuracao,
    pontos: { salaEm: planta.salaEm },
    pontoInicial,
    rumoInicial: RUMO_INICIAL,
    pontoRenascer,
    inimigos,
    destrutiveis: null,
    instalacoes: null,
    interacao,
    escadas: galeria.escadas,
    veiculo,
    escuridaoEm(posicao) {
      const s = planta.salaEm(posicao.x, posicao.z);
      if (s?.tipo === "galeria") return ESCURIDAO.galeria * (1 - galeria.ceuEm(posicao));
      return s && s.tipo === "tubo" ? ESCURIDAO.metal : ESCURIDAO.rocha;
    },
    arrastoChao: plataformas.arrastoChao,
    perigo: (pes) => perigos.perigo(pes),
    textoRenascer: "Voltando à estação de salvamento…",
    checkpoint,
    planta: criarPlantaCaverna({ salaEm: planta.salaEm, escotilhas, posicaoNave: embarque.posicao, estacaoAtiva: () => estacaoAtiva }),
    atualizar,
    /** Liga as etiquetas de plataformas e perigos junto com o depurador (F1). */
    definirDepuracao(ligada) {
      etiquetas.definir(ligada);
    },
    /**
     * Religa o LOD da galeria depois que a câmera deste quadro já está no lugar.
     * As etiquetas usam a mesma câmera, já posicionada.
     * @param {{ camera: THREE.Camera, foco: THREE.Vector3 }} quadro
     */
    sincronizarVista(quadro) {
      if (quadro.camera) etiquetas.atualizar(quadro.camera);
      if (!visiveis.has("galeria")) return;
      galeria.sincronizarVista(quadro.camera?.position ?? quadro.foco);
    },
    seguirSombra: ambiente.seguirSombra,
    liberar,
  };
}
