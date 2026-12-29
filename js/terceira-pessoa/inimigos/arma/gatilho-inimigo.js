/**
 * Gatilho das inimigas (sem Three.js): rajadas de tiros rápidos com pausa entre elas e, às vezes,
 * um tiro carregado com aviso (o canhão brilha e zumbe antes; o jogador tem tempo de se proteger).
 * Estados: pronta → rajada | carregando → pausa → pronta.
 * Eventos do quadro: { tipo: "disparou", nivel } | { tipo: "iniciouCarga" } | { tipo: "cancelouCarga" }.
 */
export const GATILHO_INIMIGO = {
  cadencia: 0.17,
  tirosPorRajada: [3, 5],
  pausa: [0.9, 1.7],
  /** Aviso do carregado (s) e pausa extra depois dele. */
  carga: 1.15,
  pausaCarregado: 0.6,
  /** Nível do carregado (índice em NIVEIS). */
  nivelCarregado: 2,
};

/**
 * @param {{ sorteio: () => number, chanceCarregado: number, multiplicadorPausa: number }} opcoes
 */
export function criarGatilhoInimigo({ sorteio, chanceCarregado, multiplicadorPausa }, c = GATILHO_INIMIGO) {
  let estado = "pronta";
  let tempo = 0;
  let restantes = 0;
  const eventos = [];

  const entre = ([a, b]) => a + (b - a) * sorteio();

  function entrarEmPausa(extra = 0) {
    estado = "pausa";
    tempo = entre(c.pausa) * multiplicadorPausa + extra;
  }

  /**
   * @param {number} dt
   * @param {boolean} liberado ela quer e pode atirar agora (alvo à vista, ficha de ataque, cano alinhado)
   */
  function atualizar(dt, liberado) {
    eventos.length = 0;
    tempo -= dt;
    switch (estado) {
      case "pronta":
        if (!liberado) break;
        if (sorteio() < chanceCarregado) {
          estado = "carregando";
          tempo = c.carga;
          eventos.push({ tipo: "iniciouCarga" });
        } else {
          estado = "rajada";
          restantes = Math.round(entre(c.tirosPorRajada));
          tempo = 0;
        }
        break;
      case "rajada":
        if (!liberado) {
          entrarEmPausa();
          break;
        }
        if (tempo <= 0) {
          eventos.push({ tipo: "disparou", nivel: 0 });
          restantes -= 1;
          tempo = c.cadencia;
          if (restantes <= 0) entrarEmPausa();
        }
        break;
      case "carregando":
        if (!liberado) {
          eventos.push({ tipo: "cancelouCarga" });
          entrarEmPausa();
          break;
        }
        if (tempo <= 0) {
          eventos.push({ tipo: "disparou", nivel: c.nivelCarregado });
          entrarEmPausa(c.pausaCarregado);
        }
        break;
      case "pausa":
        if (tempo <= 0) estado = "pronta";
        break;
    }
    return eventos;
  }

  return {
    atualizar,
    get estado() {
      return estado;
    },
    /** 0..1 do aviso do carregado (0 fora da carga). */
    get fracaoCarga() {
      return estado === "carregando" ? 1 - Math.max(0, tempo) / c.carga : 0;
    },
    /** Encerra rajada/carga (morreu, perdeu o alvo). Devolve se havia carga a cancelar. */
    cancelar() {
      const tinhaCarga = estado === "carregando";
      estado = "pausa";
      tempo = 0.4;
      return tinhaCarga;
    },
    reiniciar() {
      estado = "pronta";
      tempo = 0;
      restantes = 0;
    },
  };
}
