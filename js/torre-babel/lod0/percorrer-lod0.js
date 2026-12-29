/**
 * Percorre os módulos curvos do nível descrito por `layout` (fachada,
 * galeria, teto, paredes internas, pisos, fundo, divisórias, escadas e
 * chegadas), chamando `aoModulo(nome, theta, luzesA, luzesB, luzesC, unico)`.
 * `global(i)` converte o índice local de uma lâmpada no índice do buffer de
 * luzes. `unico` vem só nos módulos montados para este nível (a chegada de um
 * lance, com o furo no lugar exato) e traz o que `criarModuloChegada` precisa.
 * É a única lista de módulos: o render instancia e a colisão monta malhas.
 */
export function percorrerModulos(layout, global, aoModulo) {
  const { baias, salasInf, salasSup, n } = layout;
  const luzesDaBaia = (baia) => {
    const anterior = baias[(baia.k - 1 + n) % n];
    const proxima = baias[(baia.k + 1) % n];
    const inf = salasInf[baia.salaInf];
    const sup = salasSup[baia.salaSup];
    return [
      [global(anterior.luzGalInf), global(baia.luzGalInf), global(proxima.luzGalInf), global(inf.luzes[0] ?? -1)],
      [global(inf.luzes[1] ?? -1), global(anterior.luzGalSup), global(baia.luzGalSup), global(proxima.luzGalSup)],
      [global(sup.luzes[0] ?? -1), global(sup.luzes[1] ?? -1)],
    ];
  };

  for (const baia of baias) {
    const [luzesA, luzesB, luzesC] = luzesDaBaia(baia);
    const adicionar = (nome) => aoModulo(nome, baia.theta, luzesA, luzesB, luzesC);
    adicionar(baia.cega ? "fachadaCega" : "fachadaArcada");
    adicionar("fachadaSuperior");
    adicionar(baia.chegadaGaleria ? "galeriaSemPiso" : "galeria");
    if (!baia.subida) adicionar("teto");
    else adicionar(baia.subida.variante.anel === "galeria" ? "tetoSemGaleria" : "tetoSemSalas");
    adicionar(baia.portaInf ? "internaInferiorPorta" : "internaInferiorLisa");
    adicionar(baia.portaSup ? "internaSuperiorPorta" : "internaSuperiorLisa");
    if (baia.chegadaSala) adicionar("pisoSalaSemChao");
    else adicionar(baia.furo === 0 ? "pisoSala" : baia.furo === 1 ? "pisoSalaFuro" : "pisoSalaFuroParcial");
    adicionar("fundo");
  }

  for (let i = 0; i < salasInf.length; i++) {
    const inf = salasInf[i];
    const sup = salasSup[i];
    const infAnterior = salasInf[(i - 1 + salasInf.length) % salasInf.length];
    const supAnterior = salasSup[(i - 1 + salasSup.length) % salasSup.length];
    const theta = layout.giro + inf.k0 * layout.passo;
    const luzesA = [global(-1), global(-1), global(-1), global(infAnterior.luzes[0] ?? -1)];
    const luzesB = [global(inf.luzes[0] ?? -1), global(-1), global(-1), global(-1)];
    const luzesC = [global(supAnterior.luzes[0] ?? -1), global(sup.luzes[0] ?? -1)];
    aoModulo(inf.portaDivisoria ? "divisoriaInferiorPorta" : "divisoriaInferiorLisa", theta, luzesA, luzesB, luzesC);
    aoModulo(sup.portaDivisoria ? "divisoriaSuperiorPorta" : "divisoriaSuperiorLisa", theta, luzesA, luzesB, luzesC);
  }

  for (const escada of layout.escadas) {
    const inf = salasInf[escada.sala];
    const sup = salasSup[escada.sala];
    const luzesA = [global(-1), global(-1), global(-1), global(inf.luzes[0] ?? -1)];
    const luzesB = [global(inf.luzes[1] ?? -1), global(-1), global(-1), global(-1)];
    const luzesC = [global(sup.luzes[0] ?? -1), global(sup.luzes[1] ?? -1)];
    aoModulo("escada", escada.theta, luzesA, luzesB, luzesC);
    if (!escada.variante) continue;
    if (escada.variante.anel === "galeria") {
      const [, galeria] = luzesDaBaia(baias[(escada.k0 + 1) % n]);
      aoModulo(`escadaSuperior${escada.variante.nome}`, escada.theta, luzesA, galeria, luzesC);
    } else {
      aoModulo(`escadaSuperior${escada.variante.nome}`, escada.theta, luzesA, luzesB, luzesC);
    }
  }

  for (const chegada of layout.chegadas) {
    const [luzesA, luzesB, luzesC] = luzesDaBaia(baias[chegada.ks[Math.floor(chegada.ks.length / 2)]]);
    aoModulo(chegada.nome, chegada.theta, luzesA, luzesB, luzesC, chegada);
  }
}
