export const TIPOS_EVENTO = Object.freeze({
  PARTIDA_INICIADA: "partidaIniciada",
  UNIDADE_MOVIDA: "unidadeMovida",
  ITEM_COLETADO: "itemColetado",
  ITEM_USADO: "itemUsado",
  /** Troca a arma equipada a partir de um slot da mochila (não consome). */
  ITEM_EQUIPADO: "itemEquipado",
  /** Item já no estado deixa de ficar ocultoCena (abertura cinemática). */
  ITEM_REVELADO_CENA: "itemReveladoCena",
  /** Unidade já no estado deixa de ficar ocultaAteCena (abertura / revelarPeca). */
  UNIDADE_REVELADA_CENA: "unidadeReveladaCena",
  DANO_APLICADO: "danoAplicado",
  UNIDADE_DERROTADA: "unidadeDerrotada",
  /** Célula de mapa muda de terreno (ex.: paliçada destruída → plano). */
  TERRENO_ALTERADO: "terrenoAlterado",
  EXPERIENCIA_GANHA: "experienciaGanha",
  NIVEL_SUBIU: "nivelSubiu",
  CAPTURA_RESOLVIDA: "capturaResolvida",
  /** Slime Girl (aliada) acalma um slime inimigo adjacente. */
  UNIDADE_PACIFICADA: "unidadePacificada",
  UNIDADES_REVELADAS: "unidadesReveladas",
  UNIDADE_AGIDA: "unidadeAgida",
  /** Define ehLiderGrupo no stack do tile (um líder). */
  GRUPO_LIDER_DEFINIDO: "grupoLiderDefinido",
  STATUS_APLICADO: "statusAplicado",
  STATUS_TICK: "statusTick",
  FASE_MUDOU: "faseMudou",
  TURNO_AVANCOU: "turnoAvancou",
  PARTIDA_ENCERRADA: "partidaEncerrada",
});
