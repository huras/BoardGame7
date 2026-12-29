const GRAU = Math.PI / 180;

export const CONFIG_AUTO_MIRA = {
  /** Alcance para adquirir um alvo novo e para manter o atual (m). */
  alcance: 14,
  alcanceManter: 17,
  /** Meio cone horizontal em volta da frente da câmera: adquirir e manter (rad). */
  cone: 55 * GRAU,
  coneManter: 75 * GRAU,
  /** Alvo muito acima ou abaixo do peito não entra (rad). */
  arfagemMax: 45 * GRAU,
  /** Pesos da pontuação: ângulo manda, distância desempata, o direcional puxa de leve. */
  pesoAngulo: 1,
  pesoDistancia: 0.4,
  pesoComando: 0.3,
  /** Bônus do alvo atual: um vizinho só toma o posto se for claramente melhor. */
  aderencia: 0.35,
  /** Tempo mínimo com o mesmo alvo antes de trocar por outro ainda válido (s). */
  trocaMinima: 0.25,
  /** Quantos candidatos, do melhor para o pior, podem pedir a linha de visada por quadro. */
  tentativas: 3,
};

/**
 * Candidato a alvo: `chave` identifica o alvo entre quadros e `x/y/z` é o ponto mirado (peito).
 * `pontuacao` é escrita aqui; `-Infinity` = fora dos filtros.
 * @typedef {{ chave: unknown, x: number, y: number, z: number, pontuacao: number, visto: boolean }} Candidato
 */

/**
 * Contexto do quadro: `origem` é o peito do jogador, `frente` a frente horizontal da câmera
 * (unitária) e `comando` o direcional no mundo (zero ou unitário).
 * @typedef {{ origem: { x: number, y: number, z: number }, frente: { x: number, z: number }, comando: { x: number, z: number } }} ContextoSelecao
 */

/**
 * Pontua um candidato (maior = melhor). O alvo atual usa os limites de manter e ganha aderência.
 * @param {Candidato} c
 * @param {ContextoSelecao} ctx
 * @param {boolean} atual
 * @param {typeof CONFIG_AUTO_MIRA} [cfg]
 */
export function pontuarCandidato(c, ctx, atual, cfg = CONFIG_AUTO_MIRA) {
  const dx = c.x - ctx.origem.x;
  const dy = c.y - ctx.origem.y;
  const dz = c.z - ctx.origem.z;
  const horizontal = Math.hypot(dx, dz);
  const distancia = Math.hypot(horizontal, dy);
  const alcance = atual ? cfg.alcanceManter : cfg.alcance;
  if (distancia > alcance || horizontal < 1e-3) return -Infinity;
  if (Math.abs(Math.atan2(dy, horizontal)) > cfg.arfagemMax) return -Infinity;

  const hx = dx / horizontal;
  const hz = dz / horizontal;
  const cosAngulo = Math.min(1, Math.max(-1, hx * ctx.frente.x + hz * ctx.frente.z));
  const angulo = Math.acos(cosAngulo);
  const cone = atual ? cfg.coneManter : cfg.cone;
  if (angulo > cone) return -Infinity;

  const comando = Math.max(0, hx * ctx.comando.x + hz * ctx.comando.z);
  return (
    1 -
    cfg.pesoAngulo * (angulo / cfg.cone) -
    cfg.pesoDistancia * (distancia / cfg.alcance) +
    cfg.pesoComando * comando +
    (atual ? cfg.aderencia : 0)
  );
}

/** Estado da seleção entre quadros. */
export function criarEstadoSelecao() {
  return { atual: null, tempoComAtual: 0 };
}

/**
 * Escolhe o alvo do quadro: pontua todos, testa a visada só dos melhores (na ordem) e respeita
 * o tempo mínimo de troca enquanto o atual continuar válido. Não aloca.
 * @param {ReturnType<typeof criarEstadoSelecao>} estado
 * @param {Candidato[]} candidatos
 * @param {ContextoSelecao} ctx
 * @param {number} dt
 * @param {(c: Candidato) => boolean} visivel linha de visada (quem chama controla o custo)
 * @param {typeof CONFIG_AUTO_MIRA} [cfg]
 * @returns {Candidato | null}
 */
export function escolherAlvo(estado, candidatos, ctx, dt, visivel, cfg = CONFIG_AUTO_MIRA) {
  let atual = null;
  for (const c of candidatos) {
    const eAtual = c.chave === estado.atual;
    c.pontuacao = pontuarCandidato(c, ctx, eAtual, cfg);
    c.visto = false;
    if (eAtual && c.pontuacao > -Infinity) atual = c;
  }

  // O atual só vale se ainda estiver à vista.
  if (atual) {
    atual.visto = true;
    if (!visivel(atual)) {
      atual.pontuacao = -Infinity;
      atual = null;
    }
  }

  // Melhor candidato visível: seleção parcial sem ordenar o vetor.
  let melhor = null;
  for (let t = 0; t < cfg.tentativas; t += 1) {
    let topo = null;
    for (const c of candidatos) {
      if (c.visto || c.pontuacao === -Infinity) continue;
      if (!topo || c.pontuacao > topo.pontuacao) topo = c;
    }
    if (!topo) break;
    if (atual && atual.pontuacao >= topo.pontuacao) break;
    topo.visto = true;
    if (visivel(topo)) {
      melhor = topo;
      break;
    }
  }

  let escolhido = atual;
  if (melhor && (!atual || melhor.pontuacao > atual.pontuacao)) {
    escolhido = atual && estado.tempoComAtual < cfg.trocaMinima ? atual : melhor;
  }

  if (escolhido && escolhido.chave === estado.atual) estado.tempoComAtual += dt;
  else estado.tempoComAtual = 0;
  estado.atual = escolhido?.chave ?? null;
  return escolhido;
}
