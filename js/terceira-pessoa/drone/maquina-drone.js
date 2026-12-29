/**
 * Movimento e estados do drone companheiro, sem Three.js: orbitar a dona, voar até um painel,
 * ficar parado invadindo e voltar. O voo é uma mola de chegada com velocidade e aceleração
 * limitadas (não teleporta nem faz curva impossível).
 *
 * Estados: "orbitar" → mandarHackear → "voarAte" → (chegou) → "hackear" → encerrarHack → "voltar" → "orbitar".
 */

export const CONFIG_DRONE = Object.freeze({
  orbita: Object.freeze({ raio: 0.95, altura: 1.95, velocidadeAngular: 0.55, balanco: 0.08, frequenciaBalanco: 1.7 }),
  /** ganho: 1/s da mola (velocidade desejada = distância × ganho) · freio: 1/s para casar velocidades. */
  voo: Object.freeze({ ganho: 3.4, freio: 7, velocidadeMax: 7.5, velocidadeHack: 5.5, aceleracaoMax: 22 }),
  chegada: Object.freeze({ distancia: 0.1, velocidade: 0.5 }),
  retorno: Object.freeze({ distancia: 0.35 }),
  /** Longe demais da dona (renascer, teleporte): reaparece junto dela. */
  distanciaMax: 28,
});

function vetor(x = 0, y = 0, z = 0) {
  return { x, y, z };
}

function limitar(v, max) {
  const m = Math.hypot(v.x, v.y, v.z);
  if (m > max && m > 0) {
    const k = max / m;
    v.x *= k;
    v.y *= k;
    v.z *= k;
  }
  return v;
}

/**
 * Contexto por quadro.
 * @typedef {{
 *   dono: { x: number, y: number, z: number },
 *   fixo?: { x: number, y: number, z: number } | null,
 * }} ContextoDrone
 *   dono: pés da dona · fixo: ponto onde o drone deve pairar em vez de orbitar (mirando, por exemplo)
 */

/**
 * @param {{ x: number, y: number, z: number }} inicio
 * @param {typeof CONFIG_DRONE} [config]
 */
export function criarMaquinaDrone(inicio, config = CONFIG_DRONE) {
  const posicao = vetor(inicio.x, inicio.y, inicio.z);
  const velocidade = vetor();
  const aceleracao = vetor();
  const destino = vetor();
  let estado = "orbitar";
  let angulo = 0;
  let tempo = 0;
  /** @type {{ x: number, y: number, z: number } | null} */
  let alvo = null;

  function pontoDeOrbita(ctx) {
    if (ctx.fixo) return vetor(ctx.fixo.x, ctx.fixo.y, ctx.fixo.z);
    const o = config.orbita;
    return vetor(
      ctx.dono.x + Math.cos(angulo) * o.raio,
      ctx.dono.y + o.altura + Math.sin(tempo * o.frequenciaBalanco) * o.balanco,
      ctx.dono.z + Math.sin(angulo) * o.raio,
    );
  }

  function voar(dt, velocidadeMax) {
    const { ganho, freio, aceleracaoMax } = config.voo;
    const desejada = limitar(
      vetor((destino.x - posicao.x) * ganho, (destino.y - posicao.y) * ganho, (destino.z - posicao.z) * ganho),
      velocidadeMax,
    );
    aceleracao.x = (desejada.x - velocidade.x) * freio;
    aceleracao.y = (desejada.y - velocidade.y) * freio;
    aceleracao.z = (desejada.z - velocidade.z) * freio;
    limitar(aceleracao, aceleracaoMax);
    velocidade.x += aceleracao.x * dt;
    velocidade.y += aceleracao.y * dt;
    velocidade.z += aceleracao.z * dt;
    limitar(velocidade, velocidadeMax);
    posicao.x += velocidade.x * dt;
    posicao.y += velocidade.y * dt;
    posicao.z += velocidade.z * dt;
  }

  const distanciaAoDestino = () => Math.hypot(destino.x - posicao.x, destino.y - posicao.y, destino.z - posicao.z);
  const rapidez = () => Math.hypot(velocidade.x, velocidade.y, velocidade.z);

  return {
    posicao,
    velocidade,
    aceleracao,
    destino,
    get estado() {
      return estado;
    },
    get alvo() {
      return alvo;
    },
    /** Manda o drone pairar em `ponto` (na frente do painel). Ignorado se já está ocupado. */
    mandarHackear(ponto) {
      if (estado === "voarAte" || estado === "hackear") return false;
      alvo = vetor(ponto.x, ponto.y, ponto.z);
      estado = "voarAte";
      return true;
    },
    /** Fim da invasão (sucesso, falha ou cancelada): volta para a dona. */
    encerrarHack() {
      if (estado !== "voarAte" && estado !== "hackear") return;
      alvo = null;
      estado = "voltar";
    },
    /** Coloca o drone num ponto sem voar (renascer, troca de personagem). */
    teleportar(ponto) {
      posicao.x = ponto.x;
      posicao.y = ponto.y;
      posicao.z = ponto.z;
      velocidade.x = velocidade.y = velocidade.z = 0;
    },
    /**
     * @param {number} dt
     * @param {ContextoDrone} ctx
     * @returns {"chegou" | "voltou" | null} evento do quadro
     */
    atualizar(dt, ctx) {
      tempo += dt;
      angulo += config.orbita.velocidadeAngular * dt;
      const distDona = Math.hypot(posicao.x - ctx.dono.x, posicao.y - ctx.dono.y, posicao.z - ctx.dono.z);
      if (distDona > config.distanciaMax && estado !== "hackear" && estado !== "voarAte") {
        const p = pontoDeOrbita(ctx);
        this.teleportar(p);
      }

      if (estado === "voarAte" || estado === "hackear") Object.assign(destino, alvo);
      else Object.assign(destino, pontoDeOrbita(ctx));

      voar(dt, estado === "voarAte" ? config.voo.velocidadeHack : config.voo.velocidadeMax);

      if (estado === "voarAte" && distanciaAoDestino() < config.chegada.distancia && rapidez() < config.chegada.velocidade) {
        estado = "hackear";
        return "chegou";
      }
      if (estado === "voltar" && distanciaAoDestino() < config.retorno.distancia) {
        estado = "orbitar";
        return "voltou";
      }
      return null;
    },
  };
}