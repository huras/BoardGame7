import { PARAMS_RELOGIO } from "./params.js";

/**
 * Avalia vitória: trem rodando sem emperrar + razões + requisitos do nível.
 */
export function criarValidacao(params = PARAMS_RELOGIO) {
  let tempoBom = 0;
  let venceu = false;
  let falhou = false;
  let mensagem = "";

  function resetar() {
    tempoBom = 0;
    venceu = false;
    falhou = false;
    mensagem = "";
  }

  /**
   * @param {object} ctx
   * @param {import('./niveis.js').DefNivel} ctx.nivel
   * @param {object} ctx.estadoTrem
   * @param {Map} ctx.eixos
   * @param {(idA: string, idB: string) => number | null} ctx.razaoEntreEixos
   * @param {number} ctx.dt
   */
  function avaliar(ctx) {
    if (venceu || falhou) {
      return { venceu, falhou, mensagem, tempoBom, progresso: tempoBom / params.tempoVitoria };
    }

    const { nivel, estadoTrem, eixos, razaoEntreEixos, dt } = ctx;

    if (!estadoTrem.rodando) {
      tempoBom = 0;
      return { venceu, falhou, mensagem, tempoBom, progresso: 0 };
    }

    if (estadoTrem.emperrado) {
      falhou = true;
      mensagem = "Emperrou — razões conflitantes no trem.";
      return { venceu, falhou, mensagem, tempoBom, progresso: 0 };
    }

    if (estadoTrem.arestas < 1) {
      tempoBom = 0;
      mensagem = "Sem malha — engrenagens não se tocam.";
      return { venceu, falhou, mensagem, tempoBom, progresso: 0 };
    }

    // peças mínimas encaixadas
    let total = 0;
    for (const e of eixos.values()) total += e.pecas.length;
    if (total < 2) {
      tempoBom = 0;
      return { venceu, falhou, mensagem: "Encaixe mais peças.", tempoBom, progresso: 0 };
    }

    if (nivel.requerPonteiros) {
      let temH = false;
      let temM = false;
      for (const e of eixos.values()) {
        for (const p of e.pecas) {
          if (p.userData.ehPonteiroHora) temH = true;
          if (p.userData.ehPonteiroMinuto) temM = true;
        }
      }
      if (!temH || !temM) {
        tempoBom = 0;
        mensagem = "Faltam ponteiros no eixo central.";
        return { venceu, falhou, mensagem, tempoBom, progresso: 0 };
      }
    }

    if (nivel.requerEscape) {
      let temEsc = false;
      let temAnc = false;
      for (const e of eixos.values()) {
        for (const p of e.pecas) {
          if (p.userData.ehEscape) temEsc = true;
          if (p.userData.ehAncora) temAnc = true;
        }
      }
      if (!temEsc || !temAnc) {
        tempoBom = 0;
        mensagem = "Monte a roda de escape e a âncora.";
        return { venceu, falhou, mensagem, tempoBom, progresso: 0 };
      }
      if (estadoTrem.ticksEscape < 2) {
        tempoBom = Math.max(0, tempoBom - dt * 0.5);
        mensagem = "Escape ainda não tiquetaqueia…";
        return {
          venceu,
          falhou,
          mensagem,
          tempoBom,
          progresso: tempoBom / params.tempoVitoria,
        };
      }
    }

    if (nivel.razaoAlvo) {
      const { eixoA, eixoB, razao } = nivel.razaoAlvo;
      const medida = razaoEntreEixos(eixoA, eixoB);
      if (medida == null) {
        tempoBom = 0;
        mensagem = "Trem incompleto — conecte o drive ao alvo.";
        return { venceu, falhou, mensagem, tempoBom, progresso: 0 };
      }
      const erro = Math.abs(medida - razao) / Math.max(0.15, Math.abs(razao));
      if (erro > 0.28) {
        tempoBom = 0;
        mensagem = `Razão errada (${medida.toFixed(2)} ≠ ${razao}).`;
        return { venceu, falhou, mensagem, tempoBom, progresso: 0 };
      }
    }

    if (estadoTrem.precisaoMedia < 0.35) {
      tempoBom = 0;
      mensagem = "Malha frouxa demais.";
      return { venceu, falhou, mensagem, tempoBom, progresso: 0 };
    }

    tempoBom += dt;
    mensagem = "Trem estável…";
    if (tempoBom >= params.tempoVitoria) {
      venceu = true;
      mensagem = "Máquina aprovada — conhecimento comprovado.";
    }

    return {
      venceu,
      falhou,
      mensagem,
      tempoBom,
      progresso: Math.min(1, tempoBom / params.tempoVitoria),
    };
  }

  return {
    resetar,
    avaliar,
    get venceu() {
      return venceu;
    },
    get falhou() {
      return falhou;
    },
  };
}
