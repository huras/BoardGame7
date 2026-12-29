const NENHUM = Object.freeze([]);

/**
 * @typedef {{
 *   registrarImpacto: (acerto: object) => unknown,
 *   registrarExplosao: (explosao: object) => unknown,
 *   reiniciar: () => void,
 *   marcaAcerto?: boolean,
 *   registrarTiro?: () => void,
 *   parteDoColisor?: (colisor: object) => unknown,
 *   maisProxima?: (ponto: object, raioMax: number, saida: object) => unknown,
 *   travaveis?: unknown[],
 * }} CampoExtra
 *   campo que só reage ao que é dele (props, instalações, inimigas): nunca conta no placar
 *   marcaAcerto: impacto/explosão devolvem um Resultado (`{ tipo }`) que acende o marcador da mira
 *   registrarTiro: o jogador atirou (as inimigas ouvem)
 *   parteDoColisor/maisProxima/travaveis: o laser, a granada e a trava de míssil também enxergam o campo
 */

const PRIORIDADE = { ricochete: 0, acerto: 1, critico: 2, abate: 3 };

function melhorResultado(a, b) {
  if (!a) return b ?? null;
  if (!b) return a;
  return (PRIORIDADE[b.tipo] ?? 0) > (PRIORIDADE[a.tipo] ?? 0) ? b : a;
}

/**
 * Junta o campo de alvos (placar, trava de míssil, ímã de granada) e os campos extras do mapa
 * (props destrutíveis, instalações quebráveis, inimigas) numa só interface para as armas. Impacto:
 * cada campo só reage aos próprios colisores (o de alvos ainda quebra a sequência ao errar).
 * Explosão: vai para todos. `zerar()` (tecla R) zera o placar e devolve o mapa ao começo.
 * @param {ReturnType<typeof import("../alvos/campo-alvos.js").criarCampoAlvos> | null} alvos
 * @param {(CampoExtra | null | undefined)[]} extras
 */
export function combinarCampos(alvos, extras) {
  const campos = extras.filter(Boolean);
  if (campos.length === 0) return alvos;
  const comTiro = campos.filter((c) => typeof c.registrarTiro === "function");
  const comPartes = campos.filter((c) => typeof c.parteDoColisor === "function");
  const comIma = campos.filter((c) => typeof c.maisProxima === "function");
  // As listas de travaveis são fixas por contrato: juntar uma vez basta.
  const travaveis = [...(alvos?.travaveis ?? NENHUM), ...campos.flatMap((c) => c.travaveis ?? NENHUM)];
  return {
    get placar() {
      return alvos?.placar ?? null;
    },
    registrarTiro() {
      alvos?.registrarTiro();
      for (const campo of comTiro) campo.registrarTiro();
    },
    registrarErro() {
      alvos?.registrarErro();
    },
    registrarImpacto(acerto, opcoes) {
      let extra = null;
      for (const campo of campos) {
        const r = campo.registrarImpacto(acerto);
        if (campo.marcaAcerto) extra = melhorResultado(extra, r);
      }
      // Tiro numa inimiga não é erro: o placar de alvos não quebra a sequência.
      const doAlvo = alvos?.registrarImpacto(acerto, extra ? { ...opcoes, quebrarSeErrar: false } : opcoes) ?? null;
      return melhorResultado(doAlvo, extra);
    },
    registrarExplosao(explosao) {
      let extra = null;
      for (const campo of campos) {
        const r = campo.registrarExplosao(explosao);
        if (campo.marcaAcerto) extra = melhorResultado(extra, r);
      }
      return melhorResultado(alvos?.registrarExplosao(explosao) ?? null, extra);
    },
    parteDoColisor(colisor) {
      const doAlvo = alvos?.parteDoColisor(colisor) ?? null;
      if (doAlvo) return doAlvo;
      for (const campo of comPartes) {
        const parte = campo.parteDoColisor(colisor);
        if (parte) return parte;
      }
      return null;
    },
    travaveis,
    maisProxima(ponto, raioMax, saida) {
      const doAlvo = alvos?.maisProxima(ponto, raioMax, saida) ?? null;
      if (doAlvo) return doAlvo;
      for (const campo of comIma) {
        const parte = campo.maisProxima(ponto, raioMax, saida);
        if (parte) return parte;
      }
      return null;
    },
    zerar() {
      alvos?.zerar();
      for (const campo of campos) campo.reiniciar();
    },
  };
}
