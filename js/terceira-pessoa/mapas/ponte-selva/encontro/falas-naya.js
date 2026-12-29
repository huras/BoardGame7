/** Falas do pedágio, tiradas do encontro da Naya em sagas/jungle-bridge.js. */
export const FALAS_NAYA = {
  chegada: [
    "Para.",
    "Essa ponte não é atalho de graça.",
    "Quer cruzar o abismo? Paga o pedágio.",
    "Sem moeda, sem passagem — e eu não puxo quem cai.",
  ],
  volta: ["De novo você? O pedágio continua o mesmo."],
  quanto: [
    "Dez moedas. De prata, se tiver. De cobre, eu cobro o dobro — e ainda ri da sua cara.",
    "Se não tiver, pode dar meia volta e atravessar do seu jeito. A ponte não é caridade.",
  ],
  pagar: ["Prata de verdade. Passa.", "E não se acostuma: na volta eu cobro de novo."],
  sair: ["Então some. A chuva lava pegada de quem não paga."],
  atacar: ["Ah. Então é na porrada. Bom. A ponte cobra de um jeito ou de outro."],
  vitoria: ["…Tudo bem. Você não paga com moeda.", "Passa. Mas a selva ainda vai te cobrar o resto."],
  derrota: ["Você caiu. A ponte continua minha."],
};

/** Escolhas da conversa conforme as moedas do jogador. */
export function escolhasPedagio({ moedas, preco, perguntou }) {
  const lista = [
    { id: "pagar", titulo: `Pagar ${preco} moedas`, detalhe: `${moedas}/${preco}`, desativada: moedas < preco },
  ];
  if (!perguntou) lista.push({ id: "quanto", titulo: "Quanto custa?" });
  lista.push({ id: "atacar", titulo: "Atacar", detalhe: "Luta", perigo: true });
  lista.push({ id: "sair", titulo: "Sair" });
  return lista;
}
