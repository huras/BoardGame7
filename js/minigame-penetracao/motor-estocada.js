import {
  DURACAO_BLEND_PRESET,
  clonarParamsPreset,
  obterPresetPadrao,
  obterPresetPorId,
} from "./dados-presets-estocada.js";
import { grausParaRadianos, lerp, smoothstep } from "./utilitarios.js";

/**
 * Controla fase da estocada e blend suave entre presets.
 * Avanço do pênis e reação da mulher compartilham a mesma fase.
 */
export function criarMotorEstocada() {
  const padrao = obterPresetPadrao();
  const estado = {
    presetId: padrao.id,
    ativo: true,
    tempo: 0,
    faseCongelada: 0,
    paramsAtivos: clonarParamsPreset(padrao),
    paramsInicio: clonarParamsPreset(padrao),
    paramsAlvo: clonarParamsPreset(padrao),
    progressoBlend: 1,
  };

  function selecionarPreset(id) {
    const preset = obterPresetPorId(id);
    if (estado.presetId === preset.id && estado.progressoBlend >= 1) {
      Object.assign(estado.paramsAtivos, clonarParamsPreset(preset));
      Object.assign(estado.paramsAlvo, estado.paramsAtivos);
      Object.assign(estado.paramsInicio, estado.paramsAtivos);
      return;
    }
    estado.presetId = preset.id;
    Object.assign(estado.paramsInicio, estado.paramsAtivos);
    Object.assign(estado.paramsAlvo, clonarParamsPreset(preset));
    estado.progressoBlend = 0;
  }

  function atualizar(dt, velocidadeBase) {
    if (estado.progressoBlend < 1) {
      estado.progressoBlend = Math.min(
        1,
        estado.progressoBlend + dt / DURACAO_BLEND_PRESET
      );
      const t = smoothstep(estado.progressoBlend);
      const a = estado.paramsInicio;
      const b = estado.paramsAlvo;
      estado.paramsAtivos.multVelocidade = lerp(
        a.multVelocidade,
        b.multVelocidade,
        t
      );
      estado.paramsAtivos.multAvanco = lerp(a.multAvanco, b.multAvanco, t);
      estado.paramsAtivos.reacao = lerp(a.reacao, b.reacao, t);
      estado.paramsAtivos.tiltMaxGraus = lerp(a.tiltMaxGraus, b.tiltMaxGraus, t);
    }

    if (estado.ativo) {
      estado.tempo += dt;
      const vel = velocidadeBase * estado.paramsAtivos.multVelocidade;
      estado.faseCongelada = (Math.sin(estado.tempo * vel) + 1) / 2;
    }
  }

  function obterFase() {
    return estado.faseCongelada;
  }

  function obterAvanco(avancoMaxBase) {
    return obterFase() * avancoMaxBase * estado.paramsAtivos.multAvanco;
  }

  function obterParams() {
    return estado.paramsAtivos;
  }

  function obterDirecaoPenis(rotacaoGraus) {
    const angulo = grausParaRadianos(rotacaoGraus);
    return { x: Math.cos(angulo), y: Math.sin(angulo), angulo };
  }

  function alternarAtivo() {
    estado.ativo = !estado.ativo;
    return estado.ativo;
  }

  function estaAtivo() {
    return estado.ativo;
  }

  function obterPresetId() {
    return estado.presetId;
  }

  return {
    selecionarPreset,
    atualizar,
    obterFase,
    obterAvanco,
    obterParams,
    obterDirecaoPenis,
    alternarAtivo,
    estaAtivo,
    obterPresetId,
  };
}
