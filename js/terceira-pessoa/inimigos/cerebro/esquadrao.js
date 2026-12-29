/**
 * Coordenação do esquadrão (sem Three.js):
 * - rádio: quem vê o jogador avisa as outras (com atraso e alcance); quem levou tiro também;
 * - fichas de ataque: só `dificuldade.fichas` atiram ao mesmo tempo (as outras se reposicionam,
 *   espiam e pressionam), revezando por tempo — o jogador nunca leva fogo de todas de uma vez;
 * - papéis: "frente" (padrão), um "flanco" de tempos em tempos quando há gente bastante em combate
 *   (a que está mais fora da vista do jogador), e "pressao" para a mais perto quando ninguém
 *   o vê há um tempo (vai desentocar).
 *
 * @typedef {{
 *   id: number, vivo: boolean, emCombate: boolean, x: number, z: number,
 *   percepcao: ReturnType<typeof import("./percepcao.js").criarPercepcao>,
 *   esquadrao: { temFicha: boolean, papel: "frente" | "flanco" | "pressao", flancoNovo: boolean, prioridade?: boolean },
 * }} Membro
 *   prioridade: pega ficha antes das outras (emboscada recém-armada)
 */
export const ESQUADRAO = {
  /** Quanto uma ficha dura (s) e o descanso de quem devolveu antes de pegar outra. */
  duracaoFicha: 3.4,
  descansoFicha: 1,
  /** Devolve a ficha se ficar sem ver (e sem supressão) por isso (s). */
  semVerDevolve: 1.6,
  /** Rádio: atraso (s) e alcance (m). */
  atrasoRadio: 0.6,
  alcanceRadio: 45,
  /** Repetição do aviso enquanto alguém vê (s). */
  intervaloRadio: 1,
  /** Flanco: de quanto em quanto tempo, quantas em combate no mínimo e duração máxima do papel. */
  flanco: { intervalo: 9, minimo: 3, duracao: 12 },
  /** Ninguém vê o jogador há isso (s): a mais perto vira "pressao". */
  pressaoApos: 4,
};

/** @param {import("../dificuldade-inimigos.js").Dificuldade} dificuldade */
export function criarEsquadrao(dificuldade, c = ESQUADRAO) {
  /** Por membro: tempo com a ficha, descanso e tempo sem ver. */
  const fichas = new Map();
  /** Avisos de rádio a entregar: { de, x, y, z, falta }. */
  const radio = [];
  let tempoFlanco = 0;
  let flanqueadora = null;
  let tempoPapelFlanco = 0;
  let ninguemVe = 0;
  let ultimoAviso = Infinity;
  const candidatas = [];

  function dadosFicha(m) {
    let d = fichas.get(m.id);
    if (!d) {
      d = { com: 0, descanso: 0, semVer: 0 };
      fichas.set(m.id, d);
    }
    return d;
  }

  /** Aviso de rádio: posição do jogador para todas em alcance, depois do atraso. */
  function avisar(de, x, y, z) {
    radio.push({ de, x, y, z, falta: c.atrasoRadio });
  }

  function entregarRadio(dt, membros) {
    for (let i = radio.length - 1; i >= 0; i -= 1) {
      const a = radio[i];
      a.falta -= dt;
      if (a.falta > 0) continue;
      for (const m of membros) {
        if (!m.vivo || m === a.de) continue;
        if ((m.x - a.de.x) ** 2 + (m.z - a.de.z) ** 2 > c.alcanceRadio ** 2) continue;
        m.percepcao.informar(a.x, a.y, a.z, c.atrasoRadio);
      }
      radio.splice(i, 1);
    }
  }

  function distribuirFichas(dt, membros, jogador) {
    let comFicha = 0;
    for (const m of membros) {
      const d = dadosFicha(m);
      d.descanso = Math.max(0, d.descanso - dt);
      d.semVer = m.percepcao.vendo ? 0 : d.semVer + dt;
      if (!m.esquadrao.temFicha) continue;
      d.com += dt;
      if (!m.vivo || !m.emCombate || d.com > c.duracaoFicha || d.semVer > c.semVerDevolve) {
        m.esquadrao.temFicha = false;
        d.com = 0;
        d.descanso = c.descansoFicha;
      } else comFicha += 1;
    }
    if (comFicha >= dificuldade.fichas) return;
    candidatas.length = 0;
    for (const m of membros) {
      if (!m.vivo || !m.emCombate || m.esquadrao.temFicha || dadosFicha(m).descanso > 0) continue;
      if (!m.percepcao.vendo && m.percepcao.conhecida.idade > 1.2) continue;
      candidatas.push(m);
    }
    // Prioridade: quem acabou de emboscar (desligada que levantou), quem vê, depois a mais perto do jogador.
    candidatas.sort((a, b) => {
      const pa = a.esquadrao.prioridade ? 0 : 1;
      const pb = b.esquadrao.prioridade ? 0 : 1;
      if (pa !== pb) return pa - pb;
      const va = a.percepcao.vendo ? 0 : 1;
      const vb = b.percepcao.vendo ? 0 : 1;
      if (va !== vb) return va - vb;
      return (a.x - jogador.x) ** 2 + (a.z - jogador.z) ** 2 - ((b.x - jogador.x) ** 2 + (b.z - jogador.z) ** 2);
    });
    for (const m of candidatas) {
      if (comFicha >= dificuldade.fichas) break;
      m.esquadrao.temFicha = true;
      dadosFicha(m).com = 0;
      comFicha += 1;
    }
  }

  function distribuirPapeis(dt, membros, jogador) {
    let emCombate = 0;
    let alguemVe = false;
    for (const m of membros) {
      m.esquadrao.flancoNovo = false;
      if (!m.vivo || !m.emCombate) continue;
      emCombate += 1;
      if (m.percepcao.vendo) alguemVe = true;
    }
    ninguemVe = alguemVe ? 0 : ninguemVe + dt;

    // Flanco: escolhe a que está mais longe da frente do jogador (fora do campo de visão dele).
    tempoFlanco += dt;
    if (flanqueadora) {
      tempoPapelFlanco += dt;
      if (!flanqueadora.vivo || !flanqueadora.emCombate || tempoPapelFlanco > c.flanco.duracao) {
        flanqueadora.esquadrao.papel = "frente";
        flanqueadora = null;
      }
    }
    if (!flanqueadora && emCombate >= c.flanco.minimo && tempoFlanco > c.flanco.intervalo) {
      let melhor = null;
      let menorCos = Infinity;
      for (const m of membros) {
        if (!m.vivo || !m.emCombate || m.esquadrao.temFicha) continue;
        const dx = m.x - jogador.x;
        const dz = m.z - jogador.z;
        const n = Math.hypot(dx, dz) || 1;
        const cos = (dx * jogador.frenteX + dz * jogador.frenteZ) / n;
        if (cos < menorCos) {
          menorCos = cos;
          melhor = m;
        }
      }
      if (melhor) {
        flanqueadora = melhor;
        melhor.esquadrao.papel = "flanco";
        melhor.esquadrao.flancoNovo = true;
        tempoFlanco = 0;
        tempoPapelFlanco = 0;
      }
    }

    // Pressão: ninguém vê há um tempo → a mais perto vai desentocar; quando alguém vê, volta à frente.
    for (const m of membros) {
      if (m.esquadrao.papel === "pressao" && (alguemVe || !m.vivo || !m.emCombate)) m.esquadrao.papel = "frente";
    }
    if (ninguemVe > c.pressaoApos) {
      let maisPerto = null;
      let menor = Infinity;
      for (const m of membros) {
        if (!m.vivo || !m.emCombate || m === flanqueadora) continue;
        const d = (m.x - jogador.x) ** 2 + (m.z - jogador.z) ** 2;
        if (d < menor) {
          menor = d;
          maisPerto = m;
        }
      }
      if (maisPerto && maisPerto.esquadrao.papel !== "pressao") {
        maisPerto.esquadrao.papel = "pressao";
        ninguemVe = 0;
      }
    }
  }

  /**
   * @param {number} dt
   * @param {Membro[]} membros
   * @param {{ x: number, y: number, z: number, frenteX: number, frenteZ: number }} jogador
   */
  function atualizar(dt, membros, jogador) {
    ultimoAviso += dt;
    for (const m of membros) {
      if (!m.vivo) continue;
      const p = m.percepcao;
      // Avistou agora, ou continua vendo: repete o aviso de tempos em tempos.
      if (p.eventos.avistou || (p.vendo && ultimoAviso > c.intervaloRadio)) {
        avisar(m, p.conhecida.x, p.conhecida.y, p.conhecida.z);
        ultimoAviso = 0;
      }
    }
    entregarRadio(dt, membros);
    distribuirFichas(dt, membros, jogador);
    distribuirPapeis(dt, membros, jogador);
  }

  return {
    atualizar,
    avisar,
    /** Quantas fichas estão em uso (depuração). */
    fichasEmUso(membros) {
      return membros.reduce((n, m) => n + (m.esquadrao.temFicha ? 1 : 0), 0);
    },
    get flanqueadora() {
      return flanqueadora;
    },
    reiniciar() {
      fichas.clear();
      radio.length = 0;
      tempoFlanco = 0;
      flanqueadora = null;
      tempoPapelFlanco = 0;
      ninguemVe = 0;
      ultimoAviso = Infinity;
    },
  };
}
