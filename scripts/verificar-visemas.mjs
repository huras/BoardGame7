// Mostra a linha do tempo de visemas de algumas frases, para conferir as regras do PT-BR.
// Uso: node scripts/verificar-visemas.mjs ["frase opcional"]
import { textoParaVisemas } from "../js/manequim-lowpoly/expressao/texto-para-visemas.js";

const FRASES = process.argv.length > 2
  ? [process.argv.slice(2).join(" ")]
  : [
      "É, você mesmo. Terceira fileira.",
      "E quem estiver dormindo copia do colega — e eu finjo que não vi.",
      "Mamãe pediu bolo.",
      "Chega! Sentem.",
      "Coração, pães e limões no Brasil.",
      "Guerra, quilo, água, exame, xícara, filho, ninho.",
      "Você vem amanhã?",
    ];

for (const frase of FRASES) {
  const { itens, palavras, duracao } = textoParaVisemas(frase);
  console.log(`\n"${frase}"  (${duracao.toFixed(2)} s)`);
  for (const [indice, palavra] of palavras.entries()) {
    const da = itens.filter((item) => item.palavra === indice);
    const sequencia = da
      .map((item) => `${item.visema}${item.tonica ? "'" : ""}${item.pergunta ? "?" : ""}`)
      .join(" ");
    console.log(`  ${palavra.texto.padEnd(12)} ${sequencia}`);
  }
  const pausas = itens.filter((item) => item.pausa).map((item) => `${Math.round(item.duracao * 1000)}ms`);
  if (pausas.length) console.log(`  pausas: ${pausas.join(", ")}`);
}
