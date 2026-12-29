/** Etapas da fuga da prisão, sem Three.js. */

export const ETAPAS = [
  { id: "aquecimento", acao: "sabotar", objetivo: "Sabote o aquecimento da cela pela grade de manutenção", alvo: "grade" },
  { id: "trava", acao: "quebrar", objetivo: "Congele e quebre a trava da porta da cela", alvo: "trava" },
  { id: "corredor", acao: "atravessar", objetivo: "Atravesse o corredor de contenção", alvo: "pertences" },
  { id: "pertences", acao: "recuperar", objetivo: "Recupere seus pertences no armário", alvo: "pertences" },
  { id: "console", acao: "congelar", objetivo: "Congele o console da sala de controle para abrir a eclusa", alvo: "console" },
  { id: "saida", acao: "escapar", objetivo: "Atravesse o pátio e chegue à saída", alvo: "saida" },
  { id: "livre", acao: null, objetivo: "Você escapou da prisão", alvo: null },
];

export const TEMPERATURA = { quente: 48, fria: -18, queda: 14 };

export function criarMaquinaFuga() {
  let indice = 0;
  let temperatura = TEMPERATURA.quente;
  const ouvintes = [];

  const indiceDe = (id) => ETAPAS.findIndex((e) => e.id === id);

  return {
    get etapa() {
      return ETAPAS[indice].id;
    },
    get indice() {
      return indice;
    },
    get atual() {
      return ETAPAS[indice];
    },
    get temperatura() {
      return temperatura;
    },
    /** 0 com a cela quente, 1 com a cela congelada. */
    get frio() {
      return (TEMPERATURA.quente - temperatura) / (TEMPERATURA.quente - TEMPERATURA.fria);
    },
    get aquecida() {
      return indice === 0;
    },
    get vestida() {
      return indice > indiceDe("pertences");
    },
    get alarme() {
      return indice >= indiceDe("corredor") && indice < ETAPAS.length - 1;
    },
    /** Se a fuga já chegou a esta etapa. */
    chegou(id) {
      return indice >= indiceDe(id);
    },
    /** Executa a ação da etapa atual. Ações fora de hora são ignoradas. */
    executar(acao) {
      if (!acao || ETAPAS[indice].acao !== acao) return false;
      const anterior = ETAPAS[indice].id;
      indice += 1;
      for (const f of ouvintes) f(ETAPAS[indice].id, anterior);
      return true;
    },
    atualizar(dt) {
      if (indice > 0) temperatura = Math.max(TEMPERATURA.fria, temperatura - TEMPERATURA.queda * dt);
    },
    ouvir(f) {
      ouvintes.push(f);
    },
  };
}
