/** Cards with STR + HP require a battle before they can be collected. */
export function ehCartaDeBatalha(carta) {
  return Boolean(carta) && carta.str != null && carta.hp != null;
}

/**
 * Turn-based duel: attacker strikes first, then defender, until one drops to 0 HP.
 * @returns {{
 *   vitoriaAtacante: boolean,
 *   log: string[],
 *   hpAtacanteFinal: number,
 *   hpDefensorFinal: number,
 * }}
 */
export function resolverBatalhaAutomatica({
  nomeAtacante = "Attacker",
  strAtacante,
  hpAtacante,
  nomeDefensor = "Defender",
  strDefensor,
  hpDefensor,
}) {
  let hpA = hpAtacante;
  let hpD = hpDefensor;
  const log = [];
  let rodada = 1;

  while (hpA > 0 && hpD > 0) {
    const danoA = Math.max(0, strAtacante);
    hpD = Math.max(0, hpD - danoA);
    log.push(
      `Round ${rodada}: ${nomeAtacante} hits for ${danoA}. ${nomeDefensor} HP ${hpD}.`
    );

    if (hpD <= 0) break;

    const danoD = Math.max(0, strDefensor);
    hpA = Math.max(0, hpA - danoD);
    log.push(
      `Round ${rodada}: ${nomeDefensor} hits for ${danoD}. ${nomeAtacante} HP ${hpA}.`
    );
    rodada += 1;
  }

  return {
    vitoriaAtacante: hpD <= 0 && hpA > 0,
    log,
    hpAtacanteFinal: hpA,
    hpDefensorFinal: hpD,
  };
}
