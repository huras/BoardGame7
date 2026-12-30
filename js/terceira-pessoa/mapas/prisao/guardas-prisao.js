import { criarCampoInimigos } from "../../inimigos/campo-inimigos.js";
import { assarNavegacao } from "../../inimigos/navegacao/assar-navegacao.js";
import { GUARDAS, LIMITES, REFORCOS, pisoEm } from "./layout-prisao.js";

/** Androides de segurança que guardam as salas finais e o pátio. */
export function criarGuardasPrisao({ fisica, efeitos, jogador, animacao, portas, dificuldade }) {
  for (const p of portas) p.definirFantasma(true);
  const navegacao = assarNavegacao(fisica, {
    limites: LIMITES,
    pisoEm: (x, z) => pisoEm(x, z),
  });
  for (const p of portas) p.definirFantasma(false);
  const { grade } = navegacao;

  const vaos = portas.map((porta) => {
    const [cx, , cz] = porta.centro;
    const meia = porta.largura / 2 + 0.3;
    const deLado = Math.abs(Math.sin(porta.giro ?? 0)) > 0.5;
    const celulas = deLado
      ? grade.celulasDaCaixa(cx - 0.55, cx + 0.55, cz - meia, cz + meia)
      : grade.celulasDaCaixa(cx - meia, cx + meia, cz - 0.55, cz + 0.55);
    return { porta, celulas: celulas.filter((i) => grade.livre(i)), fechado: null };
  });
  function sincronizarPortas() {
    for (const v of vaos) {
      if (v.fechado === v.porta.trancada) continue;
      v.fechado = v.porta.trancada;
      grade.definirBloqueio(v.celulas, v.fechado);
    }
  }
  sincronizarPortas();

  const c = { x: 0, z: 0 };
  const encaixar = (p) => {
    const i = grade.celulaLivreMaisProxima(p.x, p.z, 4);
    if (i < 0) return { ...p, y: 0 };
    grade.centro(i, c);
    return { ...p, x: c.x, y: grade.pisoDe(i), z: c.z };
  };
  const campo = criarCampoInimigos({
    fisica,
    efeitos,
    jogador,
    animacao,
    navegacao,
    definicoes: {
      defensoras: GUARDAS.map((g) => ({ posto: encaixar(g.posto), rota: g.rota ? g.rota.map(encaixar) : null })),
      renascer: REFORCOS.map(encaixar),
    },
    impactarCenario: () => {},
    /* A fuga contra androides armadas fica mais leve. */
    dificuldade: dificuldade === "dificil" ? "normal" : "facil",
  });

  const corpos = [];
  function corposQueAbrem() {
    corpos.length = 0;
    for (const i of campo.inimigas) if (i.vivo && !i.adormecida) corpos.push(i.capsula.posicao);
    return corpos;
  }
  return { campo, sincronizarPortas, corposQueAbrem };
}
