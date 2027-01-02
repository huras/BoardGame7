import * as THREE from "three";
import { criarCampoAlvos } from "./alvos/campo-alvos.js";
import { combinarCampos } from "./destrutiveis/campo-combinado.js";
import { criarCampoDestrutiveis } from "./destrutiveis/campo-destrutiveis.js";
import { plantaDeCaixas } from "./hud/minimapa/geometria-minimapa.js";
import { criarCampoInteracao } from "./interacao/campo-interacao.js";
import { criarLote, escadaMarinheiro } from "./mapas/fabrica/kit-modular.js";
import { MAPAS, MAPA_PADRAO } from "./mapas.js";
import { criarVitrineCorpos } from "./vitrine-corpos.js";

const COR_FUNDO = 0xdfe6ee;
const CORES = {
  piso: 0xe9ebee,
  rampa: 0xc9d6e8,
  escada: 0xe2d4c3,
  caixa: 0xd9c7a8,
  mureta: 0xcfd3d8,
  parede: 0xd5dbe3,
  aviso: 0xe8b4a8,
  balcao: 0xa98a68,
  faixa: 0xf2c14e,
};
/** Lado de cada quadrado da grade, em metros: dá escala ao movimento. */
const LADO_GRADE = 0.5;

function criarTexturaGrade() {
  const lado = 256;
  const canvas = document.createElement("canvas");
  canvas.width = lado;
  canvas.height = lado;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, lado, lado);
  ctx.strokeStyle = "#d9dde2";
  ctx.lineWidth = 6;
  ctx.strokeRect(0, 0, lado, lado);
  const textura = new THREE.CanvasTexture(canvas);
  textura.colorSpace = THREE.SRGBColorSpace;
  textura.wrapS = THREE.RepeatWrapping;
  textura.wrapT = THREE.RepeatWrapping;
  textura.anisotropy = 8;
  return textura;
}

/** UV por face proporcional ao tamanho, para a grade ter o mesmo passo em qualquer caixa. */
function uvEmMetros(geo) {
  const pos = geo.attributes.position;
  const normal = geo.attributes.normal;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i += 1) {
    const nx = Math.abs(normal.getX(i));
    const ny = Math.abs(normal.getY(i));
    const [u, v] =
      ny > 0.5 ? [pos.getX(i), pos.getZ(i)] : nx > 0.5 ? [pos.getZ(i), pos.getY(i)] : [pos.getX(i), pos.getY(i)];
    uv.setXY(i, u / LADO_GRADE, v / LADO_GRADE);
  }
  uv.needsUpdate = true;
}

/**
 * @typedef {{
 *   fundo: THREE.Color | THREE.Texture,
 *   neblina: { tipo: "linear", cor: THREE.ColorRepresentation, perto: number, longe: number }
 *     | { tipo: "exponencial", cor: THREE.ColorRepresentation, densidade: number },
 *   exposicao: number,
 *   reflexo?: THREE.Texture | null,
 *   intensidadeReflexo?: number,
 *   posProcesso?: import("./pos-processo.js").OpcoesPosProcesso | null,
 *   visao?: { perto: number, longe: number },
 * }} AmbienteCenario
 *   reflexo: mapa de ambiente da cena (metal refletindo); posProcesso: bloom e grading, só no mapa que pedir;
 *   visao: planos perto/longe da câmera (padrão 0,05 a 200 m)
 */

/**
 * @typedef {{
 *   id: string,
 *   grupo: THREE.Group,
 *   ambiente: AmbienteCenario,
 *   pontoInicial: THREE.Vector3,
 *   rumoInicial: number | null,
 *   pontos: Record<string, unknown> | null,
 *   alvos: ReturnType<typeof combinarCampos> | null,
 *   destrutiveis: ReturnType<typeof criarCampoDestrutiveis> | null,
 *   instalacoes: ReturnType<typeof import("./destrutiveis/instalacoes/campo-instalacoes.js").criarCampoInstalacoes> | null,
 *   inimigos: ReturnType<typeof import("./inimigos/campo-inimigos.js").criarCampoInimigos> | null,
 *   pontoRenascer: { posicao: THREE.Vector3, rumo: number | null },
 *   interacao: ReturnType<typeof import("./interacao/campo-interacao.js").criarCampoInteracao> | null,
 *   veiculo: ReturnType<typeof import("./mapas/caverna/galeria/criar-galeria.js").criarGaleria>["veiculo"] | null,
 *   escadas: import("./escalada/metrica-escada.js").DescritorEscada[],
 *   escuridaoEm: ((posicao: THREE.Vector3) => number) | null,
 *   arrastoChao: ((pes: { x: number, y: number, z: number }, saida: { x: number, y: number, z: number }) => boolean) | null,
 *   balancoChao?: ((pes: { x: number, y: number, z: number }, saida: { x: number, y: number, z: number }) => boolean) | null,
 *     deslocamento só visual do corpo sobre um chão que balança no shader
 *   perigo: ((pes: { x: number, y: number, z: number }) => { dano: number, motivo: string } | null) | null,
 *   textoRenascer: string | null,
 *   checkpoint: CheckpointCenario,
 *   planta: PlantaMinimapa | null,
 *   atualizar: (dt: number, quadro: { camera: THREE.Camera, foco: THREE.Vector3 }) => void,
 *   sincronizarVista?: (quadro: { camera: THREE.Camera, foco: THREE.Vector3 }) => void,
 *     depois da câmera: LOD da galeria no observador (a câmera), não no corpo
 *   poderesBloqueados?: () => boolean,
 *     enquanto verdadeiro, quem tem poderes luta no corpo a corpo
 *   seguirSombra: (alvo: THREE.Vector3) => void,
 *   liberar: () => void,
 * }} Cenario
 *   pontos: marcos do mapa para os modos de jogo (spawns, bombsites, arena de luta)
 *   alvos: o que as armas enxergam (alvos do parque de tiro + caixas e tambores destrutíveis +
 *   lâmpadas, telas, consoles e servidores quebráveis + inimigas)
 *   rumoInicial: para onde o corpo e a câmera olham no começo (nulo: o padrão do jogo)
 *   pontoRenascer: onde o jogador volta depois de abatido (rumo nulo: mantém o atual)
 *   interacao: painéis e terminais do mapa (null sem nenhum)
 *   veiculo: nave pilotável do mapa (null sem nenhuma)
 *   escadas: escadas de marinheiro escaláveis (com elas o mapa sempre tem campo de interação)
 *   escuridaoEm: 0 (claro) a 1 (breu) no ponto, para a lanterna do drone acender sozinha
 *   arrastoChao: plataforma móvel sob os pés; escreve em `saida` quanto ela andou neste quadro
 *   perigo: lava, jato, queda: dano e volta ao ponto de renascer (null: nada machuca)
 *   textoRenascer: frase da tela de abatido (null: a padrão)
 *   checkpoint: para onde voltar depois de perigo ou abate (o mapa pode decidir pelo contexto; o
 *   padrão é sempre `pontoRenascer`)
 *   planta: salas e portas para o minimapa (null: sem minimapa)
 */

/**
 * @typedef {{
 *   salas: { id: string, nome: string, x: [number, number], z: [number, number], contorno?: [number, number][] }[],
 *   portas: { id: string, a: string, b: string, eixo: "x" | "z", plano: number, faixa: [number, number], largura?: number }[],
 *   salaEm: (x: number, z: number) => string | null,
 *   estadoPorta?: (id: string) => "livre" | "trancada" | "liberando",
 *   marcos?: () => { tipo: "estacao" | "nave", x: number, z: number, ativo: boolean }[],
 *   captura?: import("./hud/mapa/captura-mapa.js").CapturaMapa,
 *   rotuloInimigas?: string,
 * }} PlantaMinimapa
 *   portas: vão na parede entre `a` e `b` (plano do eixo, faixa comum; `largura` quando a porta é
 *   menor que a faixa) · salaEm: id da sala no ponto · marcos: lista reaproveitada a cada quadro
 *   captura: como fotografar o cenário para o fundo do mapa aberto · rotuloInimigas: nome na legenda
 */

/**
 * @typedef {{
 *   marcarQueda: (motivo: "perigo" | "batalha") => { texto: string | null },
 *   retornar: () => { posicao: { x: number, y: number, z: number }, rumo: number | null },
 * }} CheckpointCenario
 *   marcarQueda: congela o destino no instante da queda (texto para a tela de abatido);
 *   retornar: aplica o destino (o mapa pode restaurar o que precisar) e diz onde reaparecer
 */

/** Checkpoint de quem não decide pelo contexto: sempre o ponto de renascer do mapa. */
function checkpointFixo(pontoRenascer, textoRenascer) {
  return {
    marcarQueda: () => ({ texto: textoRenascer }),
    retornar: () => pontoRenascer,
  };
}

/**
 * @typedef {{
 *   renderer: THREE.WebGLRenderer,
 *   efeitos: ReturnType<typeof import("./efeitos-mundo.js").criarEfeitosMundo>,
 *   jogador: ReturnType<typeof import("./jogador/jogador-combate.js").criarJogadorCombate>,
 *   animacao: import("./inimigos/corpo/corpo-inimigo.js").AnimacaoCompartilhada,
 *   opcoes: { inimigos: boolean, dificuldade: string, cena?: string },
 *   obterGuinada?: () => number,
 *   obterCorpoJogador?: () => { grafo: { tocarEspecial: Function, soltarEspecial: Function }, personagem: object, controlador: { rumo: number, definirRumo?: (rumo: number) => void } } | null,
 *   levarJogador?: (posicao: { x: number, y: number, z: number }, rumo: number | null) => void,
 *   botasColetadas?: () => boolean,
 *   aoGanharFoguete?: () => void,
 *   vestir?: (id: string) => boolean,
 * }} ContextoCenario
 *   botasColetadas / aoGanharFoguete: a caverna consulta e avisa a coleta das botas de foguete
 *   vestir: equipa um item do corpo atual (falso se o corpo não o tem)
 *   jogador: o alvo das inimigas; animacao: esqueleto em repouso e clipes para os corpos delas
 */

const AMBIENTE_PADRAO = {
  fundo: new THREE.Color(COR_FUNDO),
  neblina: { tipo: "linear", cor: COR_FUNDO, perto: 30, longe: 70 },
  exposicao: 0.98,
  reflexo: null,
  intensidadeReflexo: 1,
  posProcesso: null,
};

/**
 * Cenário do mapa pedido: os de teste são listas de caixas (`montar`); um mapa autoral traz o
 * próprio `criar(fisica, contexto)` com malhas, colisores, luz e ambiente.
 * @param {Awaited<ReturnType<typeof import("./fisica-personagem.js").criarFisicaPersonagem>>} fisica
 * @param {keyof typeof MAPAS} [idMapa]
 * @param {ContextoCenario} contexto
 * @returns {Cenario}
 */
export function criarCenario(fisica, idMapa = MAPA_PADRAO, contexto) {
  const id = MAPAS[idMapa] ? idMapa : MAPA_PADRAO;
  const mapa = MAPAS[id];
  const cenario = mapa.criar ? comVitrine(mapa.criar(fisica, contexto), mapa, contexto) : criarCenarioDeCaixas(fisica, mapa, contexto);
  const pontoInicial = cenario.pontoInicial ?? new THREE.Vector3(...mapa.pontoInicial);
  const pontoRenascer = cenario.pontoRenascer ?? { posicao: pontoInicial, rumo: null };
  const escadas = cenario.escadas ?? [];
  return {
    pontos: null,
    ...cenario,
    pontoInicial,
    rumoInicial: cenario.rumoInicial ?? null,
    pontoRenascer,
    checkpoint: cenario.checkpoint ?? checkpointFixo(pontoRenascer, cenario.textoRenascer ?? null),
    id,
    ambiente: { ...AMBIENTE_PADRAO, ...cenario.ambiente },
    alvos: combinarCampos(cenario.alvos ?? null, [cenario.destrutiveis, cenario.instalacoes, cenario.inimigos]),
    destrutiveis: cenario.destrutiveis ?? null,
    instalacoes: cenario.instalacoes ?? null,
    inimigos: cenario.inimigos ?? null,
    interacao: cenario.interacao ?? (escadas.length ? criarCampoInteracao() : null),
    veiculo: cenario.veiculo ?? null,
    escadas,
    escuridaoEm: cenario.escuridaoEm ?? null,
    arrastoChao: cenario.arrastoChao ?? null,
    perigo: cenario.perigo ?? null,
    textoRenascer: cenario.textoRenascer ?? null,
    planta: cenario.planta ?? null,
  };
}

/** Acrescenta a vitrine de corpos a um mapa autoral que a declare. */
function comVitrine(cenario, mapa, contexto) {
  if (!mapa.vitrine || !contexto?.animacao) return cenario;
  const vitrine = criarVitrineCorpos({ ...mapa.vitrine, animacao: contexto.animacao });
  cenario.grupo.add(vitrine.grupo);
  return {
    ...cenario,
    atualizar(dt, quadro) {
      cenario.atualizar(dt, quadro);
      vitrine.atualizar(dt, quadro);
    },
    liberar() {
      vitrine.liberar();
      cenario.liberar();
    },
  };
}

/**
 * Cenário low-poly de teste montado a partir de uma lista de caixas: malhas, colisores e luz.
 * `liberar()` tira as malhas da cena e os colisores do mundo, para trocar de mapa em tempo real.
 */
function criarCenarioDeCaixas(fisica, mapa, contexto) {
  const grupo = new THREE.Group();
  const disposaveis = [];
  const colisores = [];
  const textura = criarTexturaGrade();
  disposaveis.push(textura);
  const materiais = Object.fromEntries(
    Object.entries(CORES).map(([tipo, cor]) => {
      const m = new THREE.MeshStandardMaterial({ color: cor, map: textura, roughness: 0.92, metalness: 0 });
      disposaveis.push(m);
      return [tipo, m];
    }),
  );

  const quat = new THREE.Quaternion();
  const eixoX = new THREE.Vector3(1, 0, 0);
  const caixas = mapa.montar();
  for (const caixa of caixas) {
    const [sx, sy, sz] = caixa.medidas;
    const geo = new THREE.BoxGeometry(sx, sy, sz);
    uvEmMetros(geo);
    disposaveis.push(geo);
    const malha = new THREE.Mesh(geo, materiais[caixa.tipo]);
    malha.position.fromArray(caixa.centro);
    quat.setFromAxisAngle(eixoX, caixa.giroX ?? 0);
    malha.quaternion.copy(quat);
    malha.castShadow = caixa.tipo !== "piso";
    malha.receiveShadow = true;
    grupo.add(malha);
    colisores.push(
      fisica.adicionarCaixa(
        { x: caixa.centro[0], y: caixa.centro[1], z: caixa.centro[2] },
        { x: sx / 2, y: sy / 2, z: sz / 2 },
        { x: quat.x, y: quat.y, z: quat.z, w: quat.w },
      ),
    );
  }

  // Escadas de marinheiro do kit (mesma peça da caverna), com materiais próprios do mapa de teste.
  const escadas = [];
  if (mapa.escadas) {
    const lote = criarLote("escadas");
    const m = {
      amarelo: new THREE.MeshStandardMaterial({ color: 0xf2c14e, roughness: 0.6, metalness: 0.2 }),
      grade: new THREE.MeshStandardMaterial({ color: 0x8d949c, roughness: 0.7, metalness: 0.4 }),
    };
    disposaveis.push(m.amarelo, m.grade);
    const col = [];
    for (const definicao of mapa.escadas()) escadas.push(escadaMarinheiro(lote, m, col, definicao));
    disposaveis.push(...lote.finalizar(grupo, { sombra: true }));
    for (const { centro, medidas, quat: q } of col) {
      colisores.push(
        fisica.adicionarCaixa(
          { x: centro[0], y: centro[1], z: centro[2] },
          { x: medidas[0] / 2, y: medidas[1] / 2, z: medidas[2] / 2 },
          q ? { x: q.x, y: q.y, z: q.z, w: q.w } : undefined,
        ),
      );
    }
  }

  const sol = new THREE.DirectionalLight(0xfffaf5, 2.4);
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  sol.shadow.camera.near = 0.5;
  sol.shadow.camera.far = 40;
  for (const lado of ["left", "bottom"]) sol.shadow.camera[lado] = -12;
  for (const lado of ["right", "top"]) sol.shadow.camera[lado] = 12;
  sol.shadow.bias = -0.0004;
  sol.shadow.normalBias = 0.02;
  const desvioSol = new THREE.Vector3(6, 14, 8);
  grupo.add(sol, sol.target, new THREE.HemisphereLight(0xffffff, 0xbfb3aa, 1.3));
  disposaveis.push(sol);

  const alvos = mapa.alvos ? criarCampoAlvos({ fisica, definicoes: mapa.alvos() }) : null;
  if (alvos) grupo.add(alvos.grupo);
  const destrutiveis = mapa.aderecos
    ? criarCampoDestrutiveis({ fisica, efeitos: contexto.efeitos, definicoes: mapa.aderecos() })
    : null;
  if (destrutiveis) grupo.add(destrutiveis.grupo);
  const vitrine = mapa.vitrine && contexto?.animacao ? criarVitrineCorpos({ ...mapa.vitrine, animacao: contexto.animacao }) : null;
  if (vitrine) grupo.add(vitrine.grupo);

  /** A sombra acompanha o personagem para manter a resolução onde importa. */
  function seguirSombra(alvo) {
    sol.target.position.copy(alvo);
    sol.position.copy(alvo).add(desvioSol);
  }

  function liberar() {
    alvos?.liberar();
    destrutiveis?.liberar();
    vitrine?.liberar();
    grupo.removeFromParent();
    for (const colisor of colisores) fisica.removerColisor(colisor);
    for (const d of disposaveis) d.dispose();
  }

  return {
    grupo,
    ambiente: {},
    /** Campo de alvos do mapa (parque de tiro) ou `null`. */
    alvos,
    /** Caixas e tambores destrutíveis do mapa ou `null`. */
    destrutiveis,
    escadas,
    planta: plantaDeCaixas(caixas, mapa.rotulo),
    /** Partes animadas do mapa (alvos, props). */
    atualizar(dt, quadro) {
      alvos?.atualizar(dt);
      destrutiveis?.atualizar(dt, quadro);
      vitrine?.atualizar(dt, quadro);
    },
    seguirSombra,
    liberar,
  };
}
