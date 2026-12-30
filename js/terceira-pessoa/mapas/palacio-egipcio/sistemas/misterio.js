/**
 * Mistério leve do palácio: pistas, selo e portas. Sem Three.js, para os testes.
 */

export const PASSOS = Object.freeze([
  { id: "mesa", objetivo: "Leia a mesa de oferendas na sala do trono." },
  { id: "selo", objetivo: "Procure o selo real nos depósitos." },
  { id: "apartamentos", objetivo: "Abra a porta dos aposentos reais." },
  { id: "estela", objetivo: "Leia a estela na casa de banho." },
  { id: "capela", objetivo: "Faça a oferenda na capela." },
  { id: "tesouro", objetivo: "Entre no tesouro atrás do santuário." },
]);

export function criarMisterio() {
  const feito = new Set();
  let aviso = "";

  const etapa = () => PASSOS.findIndex((p) => !feito.has(p.id));
  const atual = () => {
    const i = etapa();
    return i < 0 ? { id: "fim", objetivo: "O palácio revelou o tesouro." } : PASSOS[i];
  };

  function exigir(id, anterior) {
    if (feito.has(id)) {
      aviso = "Isso já foi feito.";
      return false;
    }
    if (anterior && !feito.has(anterior)) {
      aviso = "Ainda falta compreender o palácio.";
      return false;
    }
    feito.add(id);
    aviso = atual().objetivo;
    return true;
  }

  return {
    feito,
    get passo() {
      const i = etapa();
      return i < 0 ? PASSOS.length : i;
    },
    get total() {
      return PASSOS.length;
    },
    get objetivo() {
      return atual().objetivo;
    },
    get aviso() {
      return aviso;
    },
    trancaLivre(chave) {
      if (chave === "apartamentos") return feito.has("selo");
      if (chave === "capela" || chave === "jardim") return feito.has("estela");
      if (chave === "tesouro") return feito.has("capela");
      return true;
    },
    lerMesa() {
      return exigir("mesa", null);
    },
    pegarSelo() {
      return exigir("selo", "mesa");
    },
    abrirApartamentos() {
      return exigir("apartamentos", "selo");
    },
    lerEstela() {
      return exigir("estela", "apartamentos");
    },
    ofertarCapela() {
      return exigir("capela", "estela");
    },
    entrarTesouro() {
      return exigir("tesouro", "capela");
    },
    reiniciar() {
      feito.clear();
      aviso = "";
    },
  };
}
