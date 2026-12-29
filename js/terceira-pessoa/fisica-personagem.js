import RAPIER from "@dimforge/rapier3d-compat";

const BIT = { CENARIO: 0x0001, PERSONAGEM: 0x0002, ALVO: 0x0004, PROP: 0x0008, DESTROCO: 0x0010, JOGADOR: 0x0020, RAGDOLL: 0x0040, SENTINELA: 0x0080 };
const grupos = (membro, filtro) => ((membro & 0xffff) << 16) | (filtro & 0xffff);
const GRUPOS_CENARIO = grupos(BIT.CENARIO, 0xffff);
/**
 * Props (caixas, tambores): contam como cenário para a cápsula, a câmera, o IK e os tiros, que
 * já filtram por CENARIO; o bit PROP só os identifica.
 */
const GRUPOS_PROP = grupos(BIT.CENARIO | BIT.PROP, 0xffff);
/** Destroços: batem no cenário e entre si; cápsula, câmera e tiros passam direto. */
const GRUPOS_DESTROCO = grupos(BIT.DESTROCO, BIT.CENARIO | BIT.DESTROCO);
/** Partes de ragdoll: batem no cenário e nos props, não entre si (as juntas já as prendem). */
const GRUPOS_RAGDOLL = grupos(BIT.RAGDOLL, BIT.CENARIO);
/** Passo fixo da simulação de corpos e limite de subpassos por quadro. */
const PASSO_FISICA = 1 / 60;
const SUBPASSOS_MAX = 4;
const GRAVIDADE = -9.81;
/** Massa da cápsula ao empurrar corpos dinâmicos (kg). */
const MASSA_PERSONAGEM = 70;
/** A cápsula não gera pares de contato: só serve de forma para o controlador. */
const GRUPOS_PERSONAGEM = grupos(BIT.PERSONAGEM, 0);
/** Alvos de tiro: só os tiros e a mira enxergam (a cápsula, a câmera e o IK passam direto). */
const GRUPOS_ALVO = grupos(BIT.ALVO, 0xffff);
/** Consultas que enxergam apenas o cenário. */
export const SO_CENARIO = grupos(0xffff, BIT.CENARIO);
/** Consultas de tiro: cenário e alvos. */
export const COM_ALVOS = grupos(0xffff, BIT.CENARIO | BIT.ALVO);
/** Tiros das inimigas: cenário (props e lâmpadas inclusos) e o corpo do jogador; uma não acerta a outra. */
export const TIROS_INIMIGOS = grupos(0xffff, BIT.CENARIO | BIT.JOGADOR);
/**
 * Colisores só de consulta (hitboxes): o filtro é o próprio bit, então nenhum corpo dinâmico (prop,
 * destroço, ragdoll) gera contato com eles; só raios e varreduras com o bit no filtro os enxergam.
 */
const GRUPOS_HITBOX_ALVO = grupos(BIT.ALVO, BIT.ALVO);
const GRUPOS_HITBOX_JOGADOR = grupos(BIT.JOGADOR, BIT.JOGADOR);
const ROTACAO_NULA = { x: 0, y: 0, z: 0, w: 1 };
/**
 * Caixa fixa longe de tudo, só para conferir as consultas: o Rapier 0.21 às vezes (uns 1 em 32
 * passos) sai de um `step` com a árvore de consultas vazia, e todo raio erra até o passo seguinte
 * (o chão some por um quadro: pés tremendo, cápsula desapoiada).
 */
const SENTINELA = { centro: { x: 0, y: -10000, z: 0 }, grupos: grupos(BIT.SENTINELA, BIT.SENTINELA) };
const FILTRO_SENTINELA = grupos(0xffff, BIT.SENTINELA);
/** Quanto a cápsula apoiada pode ser puxada de volta para cima do piso num quadro (m). */
const DESAFUNDAR_MAXIMO = 0.25;

/** Parâmetros da cápsula no padrão da torre (autostep, colar no chão, limite de rampa). */
export const CAPSULA_PADRAO = {
  raio: 0.28,
  altura: 1.7,
  folga: 0.02,
  subidaMaxima: 0.35,
  colarNoChao: 0.4,
  inclinacaoMaxima: (45 * Math.PI) / 180,
  inclinacaoDesliza: (50 * Math.PI) / 180,
};

/**
 * @typedef {{ x: number, y: number, z: number }} Vetor
 * @typedef {{ x: number, y: number, z: number, w: number }} Rotacao
 * @typedef {{ tipo: "caixa", meias: Vetor } | { tipo: "cilindro", meiaAltura: number, raio: number, borda?: number } | { tipo: "bola", raio: number }} Forma
 * @typedef {{
 *   corpo: RAPIER.RigidBody,
 *   colisor: RAPIER.Collider,
 *   anterior: { p: Vetor, q: Rotacao },
 *   atual: { p: Vetor, q: Rotacao },
 * }} CorpoDinamico
 *   anterior/atual: poses nos dois últimos passos fixos (o desenho interpola com `alfa`)
 */

/**
 * Mundo Rapier da página: colisores do cenário, colisores de alvos (movidos à mão), corpos
 * dinâmicos (props e destroços) e uma cápsula cinemática por personagem.
 * `simular(dt)` avança os corpos em passo fixo; `sincronizar()` só atualiza as consultas depois
 * de criar, mover ou desligar colisores (passo de duração zero, não integra nada).
 */
export async function criarFisicaPersonagem() {
  await RAPIER.init();
  const mundo = new RAPIER.World({ x: 0, y: GRAVIDADE, z: 0 });
  mundo.timestep = PASSO_FISICA;
  const eventos = new RAPIER.EventQueue(true);
  const raio = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
  const tmp = { x: 0, y: 0, z: 0 };
  const tmpVel = { x: 0, y: 0, z: 0 };
  const bolas = new Map();
  let pendente = false;
  /** @type {Set<CorpoDinamico>} */
  const corpos = new Set();
  let acumulado = 0;
  /** Fração do passo fixo já decorrida desde o último passo (para interpolar o desenho). */
  let alfa = 1;
  /** @type {((handle1: number, handle2: number, forca: number) => void) | null} */
  let ouvinteImpacto = null;

  mundo.createCollider(
    RAPIER.ColliderDesc.cuboid(1, 1, 1)
      .setTranslation(SENTINELA.centro.x, SENTINELA.centro.y, SENTINELA.centro.z)
      .setCollisionGroups(SENTINELA.grupos),
  );
  const raioSentinela = new RAPIER.Ray({ x: SENTINELA.centro.x, y: SENTINELA.centro.y + 5, z: SENTINELA.centro.z }, { x: 0, y: -1, z: 0 });

  function passoVazio() {
    mundo.timestep = 0;
    mundo.step();
    mundo.timestep = PASSO_FISICA;
  }

  /** Se o passo deixou as consultas cegas (a sentinela some), outro passo vazio refaz a árvore. */
  function conferirConsultas() {
    for (let tentativa = 0; tentativa < 2; tentativa += 1) {
      if (mundo.castRay(raioSentinela, 10, true, undefined, FILTRO_SENTINELA)) return;
      passoVazio();
    }
  }

  function sincronizar() {
    if (!pendente) return;
    passoVazio();
    conferirConsultas();
    pendente = false;
  }

  function guardarPose(destino, corpo) {
    const t = corpo.translation();
    const r = corpo.rotation();
    destino.p.x = t.x;
    destino.p.y = t.y;
    destino.p.z = t.z;
    destino.q.x = r.x;
    destino.q.y = r.y;
    destino.q.z = r.z;
    destino.q.w = r.w;
  }

  function copiarPose(destino, origem) {
    Object.assign(destino.p, origem.p);
    Object.assign(destino.q, origem.q);
  }

  /**
   * Avança os corpos dinâmicos em passos fixos (com teto de subpassos) e entrega os impactos
   * fortes ao ouvinte. Sem corpos, só atualiza as consultas.
   */
  function simular(dt) {
    if (corpos.size === 0) {
      acumulado = 0;
      alfa = 1;
      sincronizar();
      return;
    }
    acumulado = Math.min(acumulado + dt, PASSO_FISICA * SUBPASSOS_MAX);
    const vaiPassar = acumulado >= PASSO_FISICA;
    while (acumulado >= PASSO_FISICA) {
      for (const c of corpos) {
        if (c.corpo.isSleeping()) continue;
        copiarPose(c.anterior, c.atual);
      }
      mundo.step(eventos);
      for (const c of corpos) {
        if (c.corpo.isSleeping()) {
          copiarPose(c.anterior, c.atual);
          continue;
        }
        guardarPose(c.atual, c.corpo);
      }
      eventos.drainContactForceEvents((ev) => {
        ouvinteImpacto?.(ev.collider1(), ev.collider2(), ev.totalForceMagnitude());
      });
      acumulado -= PASSO_FISICA;
      pendente = false;
    }
    alfa = acumulado / PASSO_FISICA;
    if (vaiPassar) conferirConsultas();
    sincronizar();
  }

  function descForma(forma) {
    if (forma.tipo === "bola") return RAPIER.ColliderDesc.ball(forma.raio);
    if (forma.tipo === "capsula") return RAPIER.ColliderDesc.capsule(forma.meiaAltura, forma.raio);
    if (forma.tipo === "cilindro") {
      return forma.borda
        ? RAPIER.ColliderDesc.roundCylinder(forma.meiaAltura - forma.borda, forma.raio - forma.borda, forma.borda)
        : RAPIER.ColliderDesc.cylinder(forma.meiaAltura, forma.raio);
    }
    return RAPIER.ColliderDesc.cuboid(forma.meias.x, forma.meias.y, forma.meias.z);
  }

  /**
   * Corpo dinâmico com um colisor. `grupo`: "prop" (bloqueia a cápsula e recebe tiros) ou
   * "destroco" (só cenário e outros destroços). `forcaEvento`: força mínima que gera impacto.
   * @param {{
   *   forma: Forma, posicao: Vetor, rotacao?: Rotacao, massa: number, atrito?: number,
   *   restituicao?: number, amortecimentoLinear?: number, amortecimentoAngular?: number,
   *   ccd?: boolean, grupo?: "prop" | "destroco" | "ragdoll", forcaEvento?: number, dormindo?: boolean,
   * }} opcoes
   * @returns {CorpoDinamico}
   */
  function criarCorpoDinamico({
    forma,
    posicao,
    rotacao = ROTACAO_NULA,
    massa,
    atrito = 0.7,
    restituicao = 0.1,
    amortecimentoLinear = 0.05,
    amortecimentoAngular = 0.3,
    ccd = false,
    grupo = "prop",
    forcaEvento = 0,
    dormindo = true,
  }) {
    const corpo = mundo.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(posicao.x, posicao.y, posicao.z)
        .setRotation(rotacao)
        .setLinearDamping(amortecimentoLinear)
        .setAngularDamping(amortecimentoAngular)
        .setCcdEnabled(ccd)
        .setSleeping(dormindo),
    );
    const desc = descForma(forma)
      .setMass(massa)
      .setFriction(atrito)
      .setRestitution(restituicao)
      .setCollisionGroups(grupo === "destroco" ? GRUPOS_DESTROCO : grupo === "ragdoll" ? GRUPOS_RAGDOLL : GRUPOS_PROP);
    if (forcaEvento > 0) {
      desc.setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(forcaEvento);
    }
    const colisor = mundo.createCollider(desc, corpo);
    const p = { x: posicao.x, y: posicao.y, z: posicao.z };
    const q = { x: rotacao.x, y: rotacao.y, z: rotacao.z, w: rotacao.w };
    const c = { corpo, colisor, anterior: { p: { ...p }, q: { ...q } }, atual: { p, q } };
    corpos.add(c);
    pendente = true;
    return c;
  }

  /** Colisor fixo de prop (indestrutível e imóvel), com rotação opcional. */
  function criarColisorProp(forma, posicao, rotacao = ROTACAO_NULA) {
    pendente = true;
    return mundo.createCollider(
      descForma(forma)
        .setTranslation(posicao.x, posicao.y, posicao.z)
        .setRotation(rotacao)
        .setCollisionGroups(GRUPOS_PROP),
    );
  }

  /**
   * Junta esférica entre dois corpos (ragdoll): âncoras no espaço local de cada um. Some junto com
   * qualquer um dos corpos em `removerCorpo`.
   * @param {CorpoDinamico} a
   * @param {CorpoDinamico} b
   * @param {Vetor} ancoraA
   * @param {Vetor} ancoraB
   */
  function unirCorpos(a, b, ancoraA, ancoraB) {
    const junta = mundo.createImpulseJoint(RAPIER.JointData.spherical(ancoraA, ancoraB), a.corpo, b.corpo, true);
    junta.setContactsEnabled(false);
    return junta;
  }

  /** @param {CorpoDinamico} c */
  function removerCorpo(c) {
    if (!corpos.delete(c)) return;
    mundo.removeRigidBody(c.corpo);
    pendente = true;
  }

  /** Impulso (N·s) aplicado num ponto do mundo; acorda o corpo. */
  function aplicarImpulso(c, impulso, ponto) {
    c.corpo.applyImpulseAtPoint(impulso, ponto, true);
  }

  /** Acorda o corpo (o apoio dele sumiu: caixa de baixo quebrou, tambor explodiu). */
  function acordarCorpo(c) {
    c.corpo.wakeUp();
  }

  /** Velocidade linear (m/s) e angular (rad/s) de lançamento; acorda o corpo. */
  function definirVelocidade(c, linear, angular) {
    c.corpo.setLinvel(linear, true);
    c.corpo.setAngvel(angular, true);
  }

  /** Troca a massa do corpo (tambor esvaziando). */
  function definirMassa(c, massa) {
    c.colisor.setMass(massa);
  }

  /** Põe o corpo parado numa pose (reinício de rodada), sem interpolar a partir da pose antiga. */
  function teleportarCorpo(c, posicao, rotacao = ROTACAO_NULA) {
    c.corpo.setTranslation(posicao, false);
    c.corpo.setRotation(rotacao, false);
    c.corpo.setLinvel({ x: 0, y: 0, z: 0 }, false);
    c.corpo.setAngvel({ x: 0, y: 0, z: 0 }, false);
    c.corpo.sleep();
    guardarPose(c.atual, c.corpo);
    copiarPose(c.anterior, c.atual);
    pendente = true;
  }

  function registrar(desc) {
    pendente = true;
    return mundo.createCollider(desc.setCollisionGroups(GRUPOS_CENARIO));
  }

  /** Caixa com centro, meias medidas e rotação opcional (quaternion {x,y,z,w}). */
  function adicionarCaixa(centro, meias, rotacao = ROTACAO_NULA) {
    return registrar(
      RAPIER.ColliderDesc.cuboid(meias.x, meias.y, meias.z)
        .setTranslation(centro.x, centro.y, centro.z)
        .setRotation(rotacao),
    );
  }

  /** Tira um colisor do cenário (troca de mapa). */
  function removerColisor(colisor) {
    pendente = true;
    mundo.removeCollider(colisor, false);
  }

  /**
   * Colisor de alvo (pode se mover): caixa `{ tipo: "caixa", meias }`, bola `{ tipo: "bola", raio }`
   * ou cilindro em pé `{ tipo: "cilindro", meiaAltura, raio }`.
   */
  function adicionarColisorAlvo(forma) {
    const desc =
      forma.tipo === "bola"
        ? RAPIER.ColliderDesc.ball(forma.raio)
        : forma.tipo === "cilindro"
          ? RAPIER.ColliderDesc.cylinder(forma.meiaAltura, forma.raio)
          : RAPIER.ColliderDesc.cuboid(forma.meias.x, forma.meias.y, forma.meias.z);
    pendente = true;
    return mundo.createCollider(desc.setCollisionGroups(GRUPOS_ALVO));
  }

  /**
   * Hitbox só de consulta (presa a osso ou ao corpo do jogador): `{ tipo: "capsula", meiaAltura, raio }`
   * (em pé no eixo Y local), bola ou caixa. `dono`: "alvo" (tiros do jogador) ou "jogador" (tiros
   * das inimigas).
   * @param {Forma | { tipo: "capsula", meiaAltura: number, raio: number }} forma
   * @param {"alvo" | "jogador"} dono
   */
  function adicionarHitbox(forma, dono) {
    const desc = forma.tipo === "capsula" ? RAPIER.ColliderDesc.capsule(forma.meiaAltura, forma.raio) : descForma(forma);
    pendente = true;
    return mundo.createCollider(desc.setCollisionGroups(dono === "jogador" ? GRUPOS_HITBOX_JOGADOR : GRUPOS_HITBOX_ALVO));
  }

  /** Move um colisor sem corpo (alvo móvel); as consultas enxergam a pose nova na próxima chamada. */
  function posicionarColisor(colisor, posicao, rotacao) {
    colisor.setTranslation(posicao);
    colisor.setRotation(rotacao);
    pendente = true;
  }

  /** Translação atual de um colisor do cenário (plataforma móvel, bloco que cai). */
  function translacaoColisor(colisor) {
    const t = colisor.translation();
    return { x: t.x, y: t.y, z: t.z };
  }

  function colisorAtivo(colisor) {
    return !!colisor && colisor.isEnabled();
  }

  function ativarColisor(colisor, ligado) {
    if (colisor.isEnabled() === ligado) return;
    colisor.setEnabled(ligado);
    pendente = true;
  }

  /**
   * Casco convexo dos pontos (relativos a `centro`): coluna, prisma, plataforma que se move com
   * `posicionarColisor`. Devolve null se os pontos não formam um volume.
   * @param {Float32Array} pontos x, y, z em sequência
   */
  function adicionarConvexo(pontos, centro, rotacao = ROTACAO_NULA) {
    const desc = RAPIER.ColliderDesc.convexHull(pontos);
    if (!desc) return null;
    return registrar(desc.setTranslation(centro.x, centro.y, centro.z).setRotation(rotacao));
  }

  /** Malha de triângulos já no espaço do mundo. */
  function adicionarTrimesh(vertices, indices) {
    return registrar(RAPIER.ColliderDesc.trimesh(vertices, indices));
  }

  function bola(r) {
    if (!bolas.has(r)) bolas.set(r, new RAPIER.Ball(r));
    return bolas.get(r);
  }

  /**
   * Primeira superfície ao longo de `direcao` (unitária) a partir de `origem`.
   * @param {number} [filtro] grupos da consulta (padrão: só o cenário; `COM_ALVOS` para tiros)
   * @param {RAPIER.Collider | null} [excluir] colisor ignorado (feixe que atravessa um alvo)
   * @returns {{ distancia: number, ponto: {x,y,z}, normal: {x,y,z}, colisor: RAPIER.Collider } | null}
   */
  function lancarRaio(origem, direcao, alcance, filtro = SO_CENARIO, excluir = null) {
    sincronizar();
    raio.origin.x = origem.x;
    raio.origin.y = origem.y;
    raio.origin.z = origem.z;
    raio.dir.x = direcao.x;
    raio.dir.y = direcao.y;
    raio.dir.z = direcao.z;
    const hit = mundo.castRayAndGetNormal(raio, alcance, true, undefined, filtro, excluir ?? undefined);
    if (!hit) return null;
    const t = hit.timeOfImpact;
    return {
      distancia: t,
      ponto: { x: origem.x + direcao.x * t, y: origem.y + direcao.y * t, z: origem.z + direcao.z * t },
      normal: { x: hit.normal.x, y: hit.normal.y, z: hit.normal.z },
      colisor: hit.collider,
    };
  }

  const acertoEsfera = { fracao: 1, colisor: null, normal: { x: 0, y: 0, z: 0 } };
  /**
   * Como `lancarEsfera`, mas diz o que foi atingido (normal no mundo, na superfície atingida).
   * O objeto devolvido é reaproveitado entre chamadas.
   * @param {RAPIER.Collider | null} [excluir] colisor ignorado (tiro que atravessa um alvo)
   * @returns {{ fracao: number, colisor: RAPIER.Collider, normal: {x,y,z} } | null}
   */
  function varrerEsfera(origem, destino, r, filtro = SO_CENARIO, excluir = null) {
    sincronizar();
    tmp.x = origem.x;
    tmp.y = origem.y;
    tmp.z = origem.z;
    tmpVel.x = destino.x - origem.x;
    tmpVel.y = destino.y - origem.y;
    tmpVel.z = destino.z - origem.z;
    const hit = mundo.castShape(tmp, ROTACAO_NULA, tmpVel, bola(r), 0, 1, false, undefined, filtro, excluir ?? undefined);
    if (!hit) return null;
    acertoEsfera.fracao = hit.time_of_impact;
    acertoEsfera.colisor = hit.collider;
    acertoEsfera.normal.x = hit.normal1.x;
    acertoEsfera.normal.y = hit.normal1.y;
    acertoEsfera.normal.z = hit.normal1.z;
    return acertoEsfera;
  }

  const cilindros = new Map();
  /**
   * Um cilindro em pé com centro em `centro` cabe sem encostar em nada do filtro? (Assar a grade
   * de navegação: o corpo inteiro da inimiga numa célula.)
   */
  function cilindroLivre(centro, meiaAltura, r, filtro = SO_CENARIO) {
    sincronizar();
    const chave = `${meiaAltura}:${r}`;
    if (!cilindros.has(chave)) cilindros.set(chave, new RAPIER.Cylinder(meiaAltura, r));
    tmp.x = centro.x;
    tmp.y = centro.y;
    tmp.z = centro.z;
    return mundo.intersectionWithShape(tmp, ROTACAO_NULA, cilindros.get(chave), undefined, filtro) === null;
  }

  /** Predicado de consulta por conjunto de colisores ignorados (um por conjunto, sem alocar por quadro). */
  const predicadosIgnorar = new WeakMap();
  /**
   * Lança uma esfera de `origem` até `destino` e devolve a fração livre do caminho (1 = livre).
   * Contato já no início é ignorado enquanto o caminho se afasta dele.
   * @param {Set<RAPIER.Collider> | null} [ignorar] colisores que não contam (a câmera da nave e a própria nave)
   */
  function lancarEsfera(origem, destino, r, ignorar = null) {
    sincronizar();
    tmp.x = origem.x;
    tmp.y = origem.y;
    tmp.z = origem.z;
    tmpVel.x = destino.x - origem.x;
    tmpVel.y = destino.y - origem.y;
    tmpVel.z = destino.z - origem.z;
    let predicado;
    if (ignorar?.size) {
      predicado = predicadosIgnorar.get(ignorar);
      if (!predicado) predicadosIgnorar.set(ignorar, (predicado = (c) => !ignorar.has(c)));
    }
    const hit = mundo.castShape(tmp, ROTACAO_NULA, tmpVel, bola(r), 0, 1, false, undefined, SO_CENARIO, undefined, undefined, predicado);
    return hit ? hit.time_of_impact : 1;
  }

  /**
   * Cápsula cinemática com o controlador de personagem do Rapier.
   * `posicao` é a dos pés (base da cápsula).
   * @param {Partial<typeof CAPSULA_PADRAO>} [opcoes]
   */
  function criarCapsula(opcoes = {}) {
    const cfg = { ...CAPSULA_PADRAO, ...opcoes };
    let altura = cfg.altura;
    let meioSegmento = altura / 2 - cfg.raio;
    let centroAcimaDosPes = altura / 2 + cfg.folga;
    const colisor = mundo.createCollider(
      RAPIER.ColliderDesc.capsule(meioSegmento, cfg.raio).setCollisionGroups(GRUPOS_PERSONAGEM),
    );
    // O autostep do Rapier não sobe caixas com esta cápsula; o degrau é feito à mão em `subirDegrau`.
    const controlador = mundo.createCharacterController(cfg.folga);
    controlador.setUp({ x: 0, y: 1, z: 0 });
    controlador.setSlideEnabled(true);
    controlador.enableSnapToGround(cfg.colarNoChao);
    controlador.setMaxSlopeClimbAngle(cfg.inclinacaoMaxima);
    controlador.setMinSlopeSlideAngle(cfg.inclinacaoDesliza);
    controlador.setCharacterMass(MASSA_PERSONAGEM);

    const posicao = { x: 0, y: 0, z: 0 };
    const centro = { x: 0, y: 0, z: 0 };
    const desejo = { x: 0, y: 0, z: 0 };
    const formaCapsula = new RAPIER.Capsule(meioSegmento, cfg.raio);
    const origemDegrau = { x: 0, y: 0, z: 0 };
    const velDegrau = { x: 0, y: 0, z: 0 };

    /**
     * Movimento possível da cápsula com os pés em (x, y, z); não muda `posicao`.
     * `empurrar`: aplica impulso nos corpos dinâmicos tocados (só no movimento que vale, uma vez).
     */
    function calcular(x, y, z, dx, dy, dz, empurrar = false) {
      controlador.setApplyImpulsesToDynamicBodies(empurrar);
      centro.x = x;
      centro.y = y + centroAcimaDosPes;
      centro.z = z;
      colisor.setTranslation(centro);
      desejo.x = dx;
      desejo.y = dy;
      desejo.z = dz;
      controlador.computeColliderMovement(colisor, desejo, undefined, SO_CENARIO);
      return controlador.computedMovement();
    }

    /**
     * Degrau: sobe a altura máxima, anda o horizontal pedido e desce de volta.
     * Vale se avançou mais que o movimento normal e pousou em chão andável até um degrau acima.
     * @returns {{x,y,z} | null} deslocamento total
     */
    function subirDegrau(dx, dz, avancoNormal) {
      controlador.disableSnapToGround();
      const cima = calcular(posicao.x, posicao.y, posicao.z, 0, cfg.subidaMaxima, 0);
      const ay = posicao.y + cima.y;
      const frente = calcular(posicao.x, ay, posicao.z, dx, 0, dz);
      controlador.enableSnapToGround(cfg.colarNoChao);
      const pedido = Math.hypot(dx, dz);
      const avanco = (frente.x * dx + frente.z * dz) / pedido;
      if (avanco < avancoNormal + pedido * 0.25) return null;

      // Descida reta (sem deslizar): pode pousar na quina do degrau, e a cápsula redonda
      // passa por cima dela no quadro seguinte.
      const queda = cima.y + 0.05;
      origemDegrau.x = posicao.x + frente.x;
      origemDegrau.y = ay + centroAcimaDosPes;
      origemDegrau.z = posicao.z + frente.z;
      velDegrau.y = -queda;
      const hit = mundo.castShape(origemDegrau, ROTACAO_NULA, velDegrau, formaCapsula, cfg.folga, 1, true, undefined, SO_CENARIO);
      if (!hit || hit.normal1.y < 0.2) return null;
      const subida = cima.y - hit.time_of_impact * queda;
      if (subida < 0.01 || subida > cfg.subidaMaxima + 0.01) return null;
      // Logo depois do ponto de contato tem que haver chão andável (topo de degrau, não rampa íngreme).
      const w = hit.witness1;
      const topo = lancarRaio(
        { x: w.x + (dx / pedido) * 0.04, y: w.y + 0.05, z: w.z + (dz / pedido) * 0.04 },
        { x: 0, y: -1, z: 0 },
        0.12,
      );
      if (!topo || topo.normal.y < cosRampa) return null;
      // A altura que conta é a do topo do degrau: pousada na quina, a cápsula termina de subir rolando.
      const altura = topo.ponto.y - posicao.y;
      if (altura > cfg.subidaMaxima) return null;
      return { x: frente.x, y: subida, z: frente.z };
    }
    /** Normais horizontais (unitárias) do que barrou a cápsula: paredes e rampas íngremes demais. */
    const paredes = [];
    const resultado = {
      x: 0,
      y: 0,
      z: 0,
      apoiado: false,
      bateuTeto: false,
      normalChao: { x: 0, y: 1, z: 0 },
      paredes,
    };
    const cosRampa = Math.cos(cfg.inclinacaoMaxima);
    let colando = true;

    /** Liga/desliga degrau e colar no chão (desliga na subida do pulo). */
    function definirColar(ligado) {
      if (ligado === colando) return;
      colando = ligado;
      if (ligado) controlador.enableSnapToGround(cfg.colarNoChao);
      else controlador.disableSnapToGround();
    }

    /**
     * Desloca pelos metros pedidos deslizando no cenário e subindo degraus. Atualiza `posicao`
     * e devolve o deslocamento feito, se terminou apoiado, se bateu a cabeça, a normal do chão
     * e as paredes que barraram.
     */
    /**
     * O piso às vezes devolve normal lateral tocando a ponta de baixo da cápsula; parede ou rampa
     * de verdade encosta nela a ~raio·(1 − n.y) acima dos pés.
     */
    function contatoFalso(c) {
      const n = c?.normal1;
      if (!n || !c.witness1 || n.y >= cosRampa) return false;
      return c.witness1.y - posicao.y <= cfg.folga + cfg.raio * (1 - Math.max(n.y, 0)) * 0.5;
    }

    function temContatoFalso() {
      for (let i = 0; i < controlador.numComputedCollisions(); i += 1) {
        if (contatoFalso(controlador.computedCollision(i))) return true;
      }
      return false;
    }

    /** Todos os contatos do último movimento foram com chão andável. */
    function soContatoDeChao() {
      const total = controlador.numComputedCollisions();
      for (let i = 0; i < total; i += 1) {
        const n = controlador.computedCollision(i)?.normal1;
        if (!n || n.y < cosRampa) return false;
      }
      return total > 0;
    }

    function mover(dx, dy, dz) {
      sincronizar();
      let m = calcular(posicao.x, posicao.y, posicao.z, dx, dy, dz, true);
      resultado.apoiado = controlador.computedGrounded();
      const pedido = Math.hypot(dx, dz);
      let avanco = pedido > 1e-5 ? (m.x * dx + m.z * dz) / pedido : 0;
      // O piso às vezes barra o passo, com normal lateral falsa ou engolindo o resto do movimento
      // no próprio contato com o chão: refaz o passo um pouco acima dele, andando na horizontal
      // antes de descer de volta.
      if (pedido > 1e-4 && avanco < pedido * 0.98 && (temContatoFalso() || soContatoDeChao())) {
        const apoiadoAntes = resultado.apoiado;
        const ergue = cfg.folga;
        const r = calcular(posicao.x, posicao.y + ergue, posicao.z, dx, Math.max(dy, 0), dz);
        const avancoErguido = (r.x * dx + r.z * dz) / pedido;
        if (avancoErguido >= pedido * 0.98) {
          const alto = posicao.y + ergue + r.y;
          const desce = calcular(posicao.x + r.x, alto, posicao.z + r.z, 0, Math.min(dy, 0) - ergue, 0);
          m = { x: r.x + desce.x, y: ergue + r.y + desce.y, z: r.z + desce.z };
          avanco = avancoErguido;
          resultado.apoiado = controlador.computedGrounded() || apoiadoAntes;
        } else {
          // Algo barrou também acima do piso: o passo inteiro guarda esse contato.
          const junto = calcular(posicao.x, posicao.y + ergue, posicao.z, dx, dy - ergue, dz);
          const avancoJunto = (junto.x * dx + junto.z * dz) / pedido;
          if (avancoJunto > avanco) {
            m = { x: junto.x, y: junto.y + ergue, z: junto.z };
            avanco = avancoJunto;
            resultado.apoiado = controlador.computedGrounded() || apoiadoAntes;
          } else {
            m = calcular(posicao.x, posicao.y, posicao.z, dx, dy, dz);
          }
        }
      }
      if (colando && pedido > 1e-4 && avanco < pedido * 0.6) {
        const degrau = subirDegrau(dx, dz, avanco);
        if (degrau) {
          m = degrau;
          resultado.apoiado = true;
        } else {
          // Refaz o movimento normal para as colisões abaixo serem as dele.
          m = calcular(posicao.x, posicao.y, posicao.z, dx, dy, dz);
        }
      }
      resultado.x = m.x;
      resultado.y = m.y;
      resultado.z = m.z;
      resultado.bateuTeto = false;
      resultado.normalChao.x = 0;
      resultado.normalChao.y = 1;
      resultado.normalChao.z = 0;
      paredes.length = 0;
      // Se subiu mais que o pedido, passou por cima (degrau): o contato não barrou.
      const subiu = m.y > Math.max(dy, 0) + 0.008;
      let melhorY = -1;
      for (let i = 0; i < controlador.numComputedCollisions(); i += 1) {
        const colisao = controlador.computedCollision(i);
        const n = colisao?.normal1;
        if (!n) continue;
        if (n.y < -0.7 && dy > 0) resultado.bateuTeto = true;
        const horizontal = Math.hypot(n.x, n.z);
        if (!subiu && !contatoFalso(colisao) && n.y < cosRampa && n.y > -0.7 && horizontal > 1e-3) {
          paredes.push({ x: n.x / horizontal, z: n.z / horizontal });
        }
        if (n.y > melhorY) {
          melhorY = n.y;
          resultado.normalChao.x = n.x;
          resultado.normalChao.y = n.y;
          resultado.normalChao.z = n.z;
        }
      }
      if (melhorY < 0.2) {
        resultado.normalChao.x = 0;
        resultado.normalChao.y = 1;
        resultado.normalChao.z = 0;
      }
      posicao.x += m.x;
      posicao.y += m.y;
      posicao.z += m.z;
      if (resultado.apoiado && m.y <= 1e-3) desafundar();
      centro.y = posicao.y + centroAcimaDosPes;
      colisor.setTranslation({ x: posicao.x, y: centro.y, z: posicao.z });
      return resultado;
    }

    const origemPiso = { x: 0, y: 0, z: 0 };
    const BAIXO = { x: 0, y: -1, z: 0 };
    /**
     * O controlador do Rapier não desfaz penetração: num quadro longo a cápsula termina um pouco
     * dentro do piso e vai afundando. Apoiada, os pés voltam para o chão andável logo abaixo do
     * centro (em rampa os pés ficam acima da superfície sob o centro, então não sobe à toa).
     */
    function desafundar() {
      origemPiso.x = posicao.x;
      origemPiso.y = posicao.y + DESAFUNDAR_MAXIMO;
      origemPiso.z = posicao.z;
      const piso = lancarRaio(origemPiso, BAIXO, DESAFUNDAR_MAXIMO + 0.01, SO_CENARIO);
      if (!piso || piso.normal.y < cosRampa) return;
      const fundo = piso.ponto.y - posicao.y;
      if (fundo > 1e-3) posicao.y = piso.ponto.y;
    }

    function teleportar(x, y, z) {
      posicao.x = x;
      posicao.y = y;
      posicao.z = z;
      colisor.setTranslation({ x, y: y + centroAcimaDosPes, z });
    }

    /**
     * Muda a altura da cápsula (agachar) com os pés no mesmo lugar.
     * Não testa o teto: para crescer, confira antes com `cabeEmPe`.
     */
    function definirAltura(novaAltura) {
      const nova = Math.max(cfg.raio * 2 + 0.02, novaAltura);
      if (Math.abs(nova - altura) < 1e-4) return;
      altura = nova;
      meioSegmento = altura / 2 - cfg.raio;
      centroAcimaDosPes = altura / 2 + cfg.folga;
      colisor.setHalfHeight(meioSegmento);
      formaCapsula.halfHeight = meioSegmento;
      colisor.setTranslation({ x: posicao.x, y: posicao.y + centroAcimaDosPes, z: posicao.z });
      pendente = true;
    }

    const formasTeto = new Map();
    const centroTeto = { x: 0, y: 0, z: 0 };
    /** Uma cápsula de `alturaAlvo` cabe nos pés atuais sem encostar no cenário (sob passarela, duto...)? */
    function cabeEmPe(alturaAlvo = cfg.altura) {
      sincronizar();
      // Um pouco acima do chão: só o que está sobre a cabeça conta, não o piso ou a rampa.
      const elevacao = 0.08;
      const meio = Math.max(0.01, (alturaAlvo - elevacao) / 2 - cfg.raio);
      if (!formasTeto.has(meio)) formasTeto.set(meio, new RAPIER.Capsule(meio, cfg.raio - 0.01));
      centroTeto.x = posicao.x;
      centroTeto.y = posicao.y + elevacao + (alturaAlvo - elevacao) / 2 + cfg.folga;
      centroTeto.z = posicao.z;
      return mundo.intersectionWithShape(centroTeto, ROTACAO_NULA, formasTeto.get(meio), undefined, SO_CENARIO) === null;
    }

    /** Tira a cápsula e o controlador do mundo (inimiga removida, troca de mapa). */
    function liberar() {
      mundo.removeCharacterController(controlador);
      mundo.removeCollider(colisor, false);
      pendente = true;
    }

    return {
      posicao,
      mover,
      teleportar,
      definirColar,
      definirAltura,
      cabeEmPe,
      liberar,
      raio: cfg.raio,
      alturaEmPe: cfg.altura,
      get altura() {
        return altura;
      },
    };
  }

  return {
    RAPIER,
    mundo,
    sincronizar,
    adicionarCaixa,
    removerColisor,
    adicionarConvexo,
    adicionarTrimesh,
    adicionarColisorAlvo,
    adicionarHitbox,
    posicionarColisor,
    ativarColisor,
    translacaoColisor,
    colisorAtivo,
    lancarRaio,
    lancarEsfera,
    varrerEsfera,
    cilindroLivre,
    criarCapsula,
    simular,
    criarCorpoDinamico,
    criarColisorProp,
    unirCorpos,
    removerCorpo,
    aplicarImpulso,
    acordarCorpo,
    definirVelocidade,
    definirMassa,
    teleportarCorpo,
    /** Fração (0..1) do passo fixo decorrida: interpola a pose desenhada entre `anterior` e `atual`. */
    get alfa() {
      return alfa;
    },
    /** Recebe (handle1, handle2, força) de cada contato forte de corpo com evento ligado. */
    definirOuvinteImpacto(ouvinte) {
      ouvinteImpacto = ouvinte;
    },
  };
}
