/** Balanço da ponte: vento e peso de quem pisa. Mesma conta no shader e na CPU. */
import { COMPRIMENTO_PONTE, PONTE, alturaPonte, sobrePonte } from "../layout/layout-ponte.js";

export const BALANCO = { vento: 0.06, peso: 0.09, alcance: 3.2 };

export function criarBalanco() {
  const estado = { tempo: 0, pesoZ: 0, peso: 0, alvo: 0 };
  const uniformes = {
    uPesoPonte: { value: 0 },
    uPesoZ: { value: 0 },
  };

  function deslocamento(z, saida) {
    const t = Math.min(1, Math.max(0, (PONTE.z0 - z) / COMPRIMENTO_PONTE));
    const meio = Math.sin(t * Math.PI);
    const tempo = estado.tempo;
    saida.x = Math.sin(tempo * 0.9 + t * 2.0) * BALANCO.vento * meio + Math.sin(tempo * 1.7 + t * 5.0) * BALANCO.vento * 0.25 * meio;
    const d = (z - estado.pesoZ) / BALANCO.alcance;
    saida.y = Math.sin(tempo * 1.3 + t * 3.0) * BALANCO.vento * 0.3 * meio - Math.exp(-d * d) * estado.peso * BALANCO.peso * meio;
    return saida;
  }

  /** Deslocamento de quem está sobre a ponte, sumindo aos poucos quando pula. */
  function noCorpo(pes, saida) {
    saida.x = 0;
    saida.y = 0;
    saida.z = 0;
    if (!sobrePonte(pes.x, pes.z, 0.2)) return false;
    const altura = pes.y - alturaPonte(pes.z);
    const k = 1 - Math.min(1, Math.max(0, (altura - 0.1) / 0.8));
    if (k <= 0 || altura < -1) return false;
    deslocamento(pes.z, saida);
    saida.x *= k;
    saida.y *= k;
    return true;
  }

  return {
    uniformes,
    deslocamento,
    noCorpo,
    atualizar(dt, tempo, foco) {
      estado.tempo = tempo;
      const sobre = Math.abs(foco.x - PONTE.x) < PONTE.largura / 2 + 0.2 && foco.z < PONTE.z0 && foco.z > PONTE.z1;
      estado.alvo = sobre ? 1 : 0;
      estado.peso += (estado.alvo - estado.peso) * (1 - Math.exp(-dt * 4));
      if (sobre) estado.pesoZ = foco.z;
      uniformes.uPesoPonte.value = estado.peso;
      uniformes.uPesoZ.value = estado.pesoZ;
    },
  };
}

export const BALANCO_CABECA = "uniform float uPesoPonte;\nuniform float uPesoZ;";

export const BALANCO_MUNDO = /* glsl */ `
  float tP = clamp((${PONTE.z0.toFixed(3)} - mundoAtm.z) / ${COMPRIMENTO_PONTE.toFixed(3)}, 0.0, 1.0);
  float meioP = sin(tP * 3.14159265);
  float dP = (mundoAtm.z - uPesoZ) / ${BALANCO.alcance.toFixed(3)};
  mundoAtm.x += (sin(uTempo * 0.9 + tP * 2.0) + sin(uTempo * 1.7 + tP * 5.0) * 0.25) * ${BALANCO.vento.toFixed(3)} * meioP;
  mundoAtm.y += sin(uTempo * 1.3 + tP * 3.0) * ${(BALANCO.vento * 0.3).toFixed(4)} * meioP - exp(-dP * dP) * uPesoPonte * ${BALANCO.peso.toFixed(3)} * meioP;
`;
