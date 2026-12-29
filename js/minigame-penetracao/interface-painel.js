import { PRESETS_ESTOCADA } from "./dados-presets-estocada.js";
import { CENARIOS_PENETRACAO } from "./dados-cenarios.js";
import { MODOS_POSE_MULHER } from "./dados-modos-pose.js";
import {
  PRESETS_MASCARA,
  normalizarMascara,
} from "./dados-presets-mascara.js";

function arredondarPonto(p) {
  return { x: Math.round(p.x), y: Math.round(p.y) };
}

export function criarInterfacePainel({
  obterSnapshot,
  aplicarDoPainel,
  aoMudarCenario,
  aoMudarPreset,
  aoMudarModoPose,
  aoMudarPersonagemAtivo,
  aoAlternarEstocada,
  aoAlternarGuias,
}) {
  const elConfig = document.querySelector("[data-config]");
  const selecaoCenario = document.querySelector("[data-cenario]");
  const selecaoPreset = document.querySelector("[data-preset-estocada]");
  const selecaoModoPose = document.querySelector("[data-modo-pose]");
  const selecaoPersonagem = document.querySelector("[data-personagem-mulher]");
  const selecaoAlvoPenetracao = document.querySelector("[data-alvo-penetracao]");
  const selecaoMascaraPreset = document.querySelector("[data-mascara-preset]");

  const refs = {
    mascaraAtiva: document.querySelector("[data-mascara-ativa]"),
    mascaraX: document.querySelector("[data-mascara-x]"),
    mascaraY: document.querySelector("[data-mascara-y]"),
    mascaraRaio: document.querySelector("[data-mascara-raio]"),
    mascaraRaioValor: document.querySelector("[data-mascara-raio-valor]"),
    mascaraRaioA: document.querySelector("[data-mascara-raio-a]"),
    mascaraRaioAValor: document.querySelector("[data-mascara-raio-a-valor]"),
    mascaraRaioB: document.querySelector("[data-mascara-raio-b]"),
    mascaraRaioBValor: document.querySelector("[data-mascara-raio-b-valor]"),
    mascaraDistancia: document.querySelector("[data-mascara-distancia]"),
    mascaraDistanciaValor: document.querySelector(
      "[data-mascara-distancia-valor]"
    ),
    mascaraRotacao: document.querySelector("[data-mascara-rotacao]"),
    mascaraRotacaoValor: document.querySelector("[data-mascara-rotacao-valor]"),
    penisX: document.querySelector("[data-penis-x]"),
    penisY: document.querySelector("[data-penis-y]"),
    penisLargura: document.querySelector("[data-penis-largura]"),
    penisLarguraValor: document.querySelector("[data-penis-largura-valor]"),
    penisComprimento: document.querySelector("[data-penis-comprimento]"),
    penisComprimentoValor: document.querySelector(
      "[data-penis-comprimento-valor]"
    ),
    penisRotacao: document.querySelector("[data-penis-rotacao]"),
    penisRotacaoValor: document.querySelector("[data-penis-rotacao-valor]"),
    penisAvancoMax: document.querySelector("[data-penis-avanco-max]"),
    penisAvancoMaxValor: document.querySelector("[data-penis-avanco-max-valor]"),
    penisVelocidade: document.querySelector("[data-penis-velocidade]"),
    penisVelocidadeValor: document.querySelector(
      "[data-penis-velocidade-valor]"
    ),
    mulherX: document.querySelector("[data-mulher-x]"),
    mulherY: document.querySelector("[data-mulher-y]"),
    mulherEscala: document.querySelector("[data-mulher-escala]"),
    mulherEscalaValor: document.querySelector("[data-mulher-escala-valor]"),
    paddingInferiorPct: document.querySelector("[data-padding-inferior-pct]"),
    paddingInferiorPctValor: document.querySelector(
      "[data-padding-inferior-pct-valor]"
    ),
    pivoX: document.querySelector("[data-pivo-x]"),
    pivoY: document.querySelector("[data-pivo-y]"),
    colunaX: document.querySelector("[data-coluna-x]"),
    colunaY: document.querySelector("[data-coluna-y]"),
    pescocoX: document.querySelector("[data-pescoco-x]"),
    pescocoY: document.querySelector("[data-pescoco-y]"),
    cinturaX: document.querySelector("[data-cintura-x]"),
    cinturaY: document.querySelector("[data-cintura-y]"),
    bucetaX: document.querySelector("[data-buceta-x]"),
    bucetaY: document.querySelector("[data-buceta-y]"),
    raioBuceta: document.querySelector("[data-raio-buceta]"),
    raioBucetaValor: document.querySelector("[data-raio-buceta-valor]"),
    pivoProfundidadeX: document.querySelector("[data-pivo-profundidade-x]"),
    pivoProfundidadeY: document.querySelector("[data-pivo-profundidade-y]"),
    profundidadePct: document.querySelector("[data-profundidade-pct]"),
    profundidadePctValor: document.querySelector(
      "[data-profundidade-pct-valor]"
    ),
    entradaGraus: document.querySelector("[data-entrada-graus]"),
    entradaGrausValor: document.querySelector("[data-entrada-graus-valor]"),
    aceitacaoGraus: document.querySelector("[data-aceitacao-graus]"),
    aceitacaoGrausValor: document.querySelector("[data-aceitacao-graus-valor]"),
    peEX: document.querySelector("[data-pe-e-x]"),
    peEY: document.querySelector("[data-pe-e-y]"),
    peDX: document.querySelector("[data-pe-d-x]"),
    peDY: document.querySelector("[data-pe-d-y]"),
    joelhoEX: document.querySelector("[data-joelho-e-x]"),
    joelhoEY: document.querySelector("[data-joelho-e-y]"),
    joelhoDX: document.querySelector("[data-joelho-d-x]"),
    joelhoDY: document.querySelector("[data-joelho-d-y]"),
    botaoEstocada: document.querySelector("[data-alternar-estocada]"),
    botaoGuias: document.querySelector("[data-alternar-guias]"),
    botaoCopiar: document.querySelector("[data-copiar-config]"),
  };

  function popularListas() {
    selecaoCenario.innerHTML = "";
    for (const cenario of CENARIOS_PENETRACAO) {
      const opcao = document.createElement("option");
      opcao.value = cenario.id;
      opcao.textContent = cenario.nome;
      selecaoCenario.appendChild(opcao);
    }

    selecaoPreset.innerHTML = "";
    for (const preset of PRESETS_ESTOCADA) {
      const opcao = document.createElement("option");
      opcao.value = preset.id;
      opcao.textContent = preset.nome;
      selecaoPreset.appendChild(opcao);
    }

    if (selecaoModoPose) {
      selecaoModoPose.innerHTML = "";
      for (const modo of MODOS_POSE_MULHER) {
        const opcao = document.createElement("option");
        opcao.value = modo.id;
        opcao.textContent = modo.nome;
        opcao.title = modo.descricao || "";
        selecaoModoPose.appendChild(opcao);
      }
    }

    if (selecaoMascaraPreset) {
      selecaoMascaraPreset.innerHTML = "";
      for (const preset of PRESETS_MASCARA) {
        const opcao = document.createElement("option");
        opcao.value = preset.id;
        opcao.textContent = preset.nome;
        opcao.title = preset.descricao || "";
        selecaoMascaraPreset.appendChild(opcao);
      }
    }
  }

  function popularSelectPersonagens(selectEl, lista, valorAtual) {
    if (!selectEl) return;
    const ids = lista.map((m) => m.id).join("|");
    if (selectEl.dataset.idsCache === ids) {
      selectEl.value = valorAtual || "";
      return;
    }
    selectEl.dataset.idsCache = ids;
    selectEl.innerHTML = "";
    for (const m of lista) {
      const opcao = document.createElement("option");
      opcao.value = m.id;
      opcao.textContent = m.nome || m.id;
      selectEl.appendChild(opcao);
    }
    selectEl.value = valorAtual || lista[0]?.id || "";
  }

  function atualizarVisibilidadeCamposMascara(presetId) {
    const id = presetId || "circulo";
    for (const el of document.querySelectorAll("[data-mascara-campo]")) {
      const para = el.getAttribute("data-mascara-campo");
      el.hidden = para !== id;
    }
  }

  function serializarMulher(def, comprimentoPenis = 8) {
    if (!def) return null;
    const L = Math.max(8, comprimentoPenis || 8);
    return {
      id: def.id,
      nome: def.nome,
      caminhoLayer: def.caminhoLayer,
      caminhoLayerIdle: def.caminhoLayerIdle,
      z: def.z,
      alvoPenetracao: Boolean(def.alvoPenetracao),
      modoPoseId: def.modoPoseId || "idle",
      x: Math.round(def.x),
      y: Math.round(def.y),
      escala: Number((def.escala ?? 1).toFixed(3)),
      pivo: arredondarPonto(def.pivo),
      coluna: arredondarPonto(def.coluna),
      pescoco: arredondarPonto(def.pescoco),
      peEsquerdo: arredondarPonto(def.peEsquerdo),
      peDireito: arredondarPonto(def.peDireito),
      joelhoEsquerdo: arredondarPonto(def.joelhoEsquerdo),
      joelhoDireito: arredondarPonto(def.joelhoDireito),
      cintura: arredondarPonto(def.cintura),
      buceta: arredondarPonto(def.buceta || def.cintura),
      pivoProfundidade: arredondarPonto(
        def.pivoProfundidade || def.buceta || def.cintura
      ),
      profundidadePct: Math.round(
        def.profundidadePct ??
          Math.min(100, ((def.deslizeLivre ?? 48) / L) * 100)
      ),
      raioBuceta: Math.round(def.raioBuceta ?? 40),
      deslizeLivre: Math.round(def.deslizeLivre ?? 48),
      entradaGraus: Math.round(def.entradaGraus ?? -90),
      aceitacaoGraus: Math.round(def.aceitacaoGraus ?? 28),
    };
  }

  function montarConfig(snapshot) {
    const m = normalizarMascara(snapshot.mascara);
    const L = snapshot.penis?.comprimento || 8;
    const mulheres = (snapshot.mulheres || [])
      .map((def) => serializarMulher(def, L))
      .filter(Boolean);
    const mulherAtiva =
      serializarMulher(snapshot.mulher, L) || mulheres[0] || null;
    return {
      id: snapshot.cenarioId,
      presetId: snapshot.presetId,
      modoPoseId: snapshot.modoPoseId,
      personagemAtivoId: snapshot.personagemAtivoId,
      alvoPenetracaoId: snapshot.alvoPenetracaoId,
      paddingInferiorPct: Number(
        (snapshot.paddingInferiorPct ?? 0.05).toFixed(2)
      ),
      espacoLayout: "cena",
      designLargura: snapshot.designLargura,
      designAltura: snapshot.designAltura,
      mascara: {
        ativa: m.ativa,
        presetId: m.presetId,
        x: Math.round(m.x),
        y: Math.round(m.y),
        raio: Math.round(m.raio),
        rotacaoGraus: Math.round(m.rotacaoGraus),
        raioA: Math.round(m.raioA),
        raioB: Math.round(m.raioB),
        distancia: Math.round(m.distancia),
      },
      penis: {
        x: Math.round(snapshot.penis.x),
        y: Math.round(snapshot.penis.y),
        largura: Math.round(snapshot.penis.largura),
        comprimento: Math.round(snapshot.penis.comprimento),
        rotacaoGraus: Math.round(snapshot.penis.rotacaoGraus),
        avancoMax: Math.round(snapshot.penis.avancoMax),
        velocidade: Number(snapshot.penis.velocidade.toFixed(2)),
      },
      mulheres,
      /** Compat: espelho da mulher ativa. */
      mulher: mulherAtiva,
    };
  }

  function atualizarPainel() {
    const s = obterSnapshot();
    selecaoCenario.value = s.cenarioId || "";
    selecaoPreset.value = s.presetId || "medio";
    if (selecaoModoPose) selecaoModoPose.value = s.modoPoseId || "idle";

    const padPct = Math.round((s.paddingInferiorPct ?? 0.05) * 100);
    if (refs.paddingInferiorPct) {
      refs.paddingInferiorPct.value = String(padPct);
    }
    if (refs.paddingInferiorPctValor) {
      refs.paddingInferiorPctValor.textContent = `${padPct}%`;
    }

    const listaMulheres = (s.mulheres || []).map((m) => ({
      id: m.id,
      nome: m.nome || m.id,
    }));
    popularSelectPersonagens(
      selecaoPersonagem,
      listaMulheres,
      s.personagemAtivoId
    );
    popularSelectPersonagens(
      selecaoAlvoPenetracao,
      listaMulheres,
      s.alvoPenetracaoId
    );

    if (!s.mulher) {
      elConfig.textContent = JSON.stringify(montarConfig(s), null, 2);
      return;
    }

    const m = normalizarMascara(s.mascara);
    if (selecaoMascaraPreset) selecaoMascaraPreset.value = m.presetId;
    atualizarVisibilidadeCamposMascara(m.presetId);
    if (refs.mascaraAtiva) refs.mascaraAtiva.checked = m.ativa;
    refs.mascaraX.value = String(Math.round(m.x));
    refs.mascaraY.value = String(Math.round(m.y));
    refs.mascaraRaio.value = String(Math.round(m.raio));
    refs.mascaraRaioValor.textContent = String(Math.round(m.raio));
    if (refs.mascaraRaioA) {
      refs.mascaraRaioA.value = String(Math.round(m.raioA));
      refs.mascaraRaioAValor.textContent = String(Math.round(m.raioA));
    }
    if (refs.mascaraRaioB) {
      refs.mascaraRaioB.value = String(Math.round(m.raioB));
      refs.mascaraRaioBValor.textContent = String(Math.round(m.raioB));
    }
    if (refs.mascaraDistancia) {
      refs.mascaraDistancia.value = String(Math.round(m.distancia));
      refs.mascaraDistanciaValor.textContent = String(Math.round(m.distancia));
    }
    if (refs.mascaraRotacao) {
      refs.mascaraRotacao.value = String(Math.round(m.rotacaoGraus));
      refs.mascaraRotacaoValor.textContent = String(Math.round(m.rotacaoGraus));
    }

    refs.penisX.value = String(Math.round(s.penis.x));
    refs.penisY.value = String(Math.round(s.penis.y));
    refs.penisLargura.value = String(Math.round(s.penis.largura));
    refs.penisLarguraValor.textContent = String(Math.round(s.penis.largura));
    refs.penisComprimento.value = String(Math.round(s.penis.comprimento));
    refs.penisComprimentoValor.textContent = String(
      Math.round(s.penis.comprimento)
    );
    refs.penisRotacao.value = String(Math.round(s.penis.rotacaoGraus));
    refs.penisRotacaoValor.textContent = s.penis.mirandoBuceta
      ? `${Math.round(s.penis.rotacaoEfetivaGraus ?? s.penis.rotacaoGraus)} (mira)`
      : String(Math.round(s.penis.rotacaoGraus));
    refs.penisRotacao.disabled = Boolean(s.penis.mirandoBuceta);
    refs.penisAvancoMax.value = String(Math.round(s.penis.avancoMax));
    refs.penisAvancoMaxValor.textContent = String(Math.round(s.penis.avancoMax));
    refs.penisVelocidade.value = String(s.penis.velocidade);
    refs.penisVelocidadeValor.textContent = s.penis.velocidade.toFixed(1);

    refs.mulherX.value = String(Math.round(s.mulher.x));
    refs.mulherY.value = String(Math.round(s.mulher.y));
    const escalaPct = Math.round((s.mulher.escala ?? 1) * 100);
    if (refs.mulherEscala) {
      refs.mulherEscala.value = String(escalaPct);
      refs.mulherEscalaValor.textContent = `${escalaPct}% nat.`;
    }
    refs.pivoX.value = String(Math.round(s.mulher.pivo.x));
    refs.pivoY.value = String(Math.round(s.mulher.pivo.y));
    refs.colunaX.value = String(Math.round(s.mulher.coluna.x));
    refs.colunaY.value = String(Math.round(s.mulher.coluna.y));
    refs.pescocoX.value = String(Math.round(s.mulher.pescoco.x));
    refs.pescocoY.value = String(Math.round(s.mulher.pescoco.y));
    refs.cinturaX.value = String(Math.round(s.mulher.cintura.x));
    refs.cinturaY.value = String(Math.round(s.mulher.cintura.y));
    const buc = s.mulher.buceta || s.mulher.cintura;
    if (refs.bucetaX) {
      refs.bucetaX.value = String(Math.round(buc.x));
      refs.bucetaY.value = String(Math.round(buc.y));
    }
    refs.raioBuceta.value = String(Math.round(s.mulher.raioBuceta ?? 40));
    refs.raioBucetaValor.textContent = String(
      Math.round(s.mulher.raioBuceta ?? 40)
    );
    const prof = s.mulher.pivoProfundidade || buc;
    const L = Math.max(8, s.penis.comprimento || 8);
    const pct =
      s.mulher.profundidadePct != null
        ? s.mulher.profundidadePct
        : Math.min(
            100,
            (Math.hypot((prof.x || 0) - buc.x, (prof.y || 0) - buc.y) / L) * 100
          );
    if (refs.profundidadePct) {
      refs.profundidadePct.value = String(Math.round(pct));
      refs.profundidadePctValor.textContent = `${Math.round(pct)}%`;
    }
    refs.entradaGraus.value = String(Math.round(s.mulher.entradaGraus ?? -90));
    refs.entradaGrausValor.textContent = String(
      Math.round(s.mulher.entradaGraus ?? -90)
    );
    refs.aceitacaoGraus.value = String(
      Math.round(s.mulher.aceitacaoGraus ?? 28)
    );
    refs.aceitacaoGrausValor.textContent = String(
      Math.round(s.mulher.aceitacaoGraus ?? 28)
    );
    refs.peEX.value = String(Math.round(s.mulher.peEsquerdo.x));
    refs.peEY.value = String(Math.round(s.mulher.peEsquerdo.y));
    refs.peDX.value = String(Math.round(s.mulher.peDireito.x));
    refs.peDY.value = String(Math.round(s.mulher.peDireito.y));
    refs.joelhoEX.value = String(Math.round(s.mulher.joelhoEsquerdo.x));
    refs.joelhoEY.value = String(Math.round(s.mulher.joelhoEsquerdo.y));
    refs.joelhoDX.value = String(Math.round(s.mulher.joelhoDireito.x));
    refs.joelhoDY.value = String(Math.round(s.mulher.joelhoDireito.y));

    refs.botaoEstocada.textContent = s.estocadaAtiva
      ? "Pausar estocada"
      : "Retomar estocada";
    refs.botaoGuias.textContent = s.mostrarGuias
      ? "Ocultar guias"
      : "Mostrar guias";

    elConfig.textContent = JSON.stringify(montarConfig(s), null, 2);
  }

  function lerPainel() {
    aplicarDoPainel({
      paddingInferiorPct: (Number(refs.paddingInferiorPct?.value) || 0) / 100,
      mascara: normalizarMascara({
        ativa: refs.mascaraAtiva ? refs.mascaraAtiva.checked : true,
        presetId: selecaoMascaraPreset?.value || "circulo",
        x: Number(refs.mascaraX.value) || 0,
        y: Number(refs.mascaraY.value) || 0,
        raio: Number(refs.mascaraRaio.value) || 8,
        raioA: Number(refs.mascaraRaioA?.value) || 8,
        raioB: Number(refs.mascaraRaioB?.value) || 8,
        distancia: Number(refs.mascaraDistancia?.value) || 0,
        rotacaoGraus: Number(refs.mascaraRotacao?.value) || 0,
      }),
      penis: {
        x: Number(refs.penisX.value) || 0,
        y: Number(refs.penisY.value) || 0,
        largura: Number(refs.penisLargura.value) || 8,
        comprimento: Number(refs.penisComprimento.value) || 20,
        rotacaoGraus: Number(refs.penisRotacao.value) || 0,
        avancoMax: Number(refs.penisAvancoMax.value) || 0,
        velocidade: Number(refs.penisVelocidade.value) || 1,
      },
      mulher: {
        x: Number(refs.mulherX.value) || 0,
        y: Number(refs.mulherY.value) || 0,
        escala: (Number(refs.mulherEscala?.value) || 100) / 100,
        pivo: {
          x: Number(refs.pivoX.value) || 0,
          y: Number(refs.pivoY.value) || 0,
        },
        coluna: {
          x: Number(refs.colunaX.value) || 0,
          y: Number(refs.colunaY.value) || 0,
        },
        pescoco: {
          x: Number(refs.pescocoX.value) || 0,
          y: Number(refs.pescocoY.value) || 0,
        },
        peEsquerdo: {
          x: Number(refs.peEX.value) || 0,
          y: Number(refs.peEY.value) || 0,
        },
        peDireito: {
          x: Number(refs.peDX.value) || 0,
          y: Number(refs.peDY.value) || 0,
        },
        joelhoEsquerdo: {
          x: Number(refs.joelhoEX.value) || 0,
          y: Number(refs.joelhoEY.value) || 0,
        },
        joelhoDireito: {
          x: Number(refs.joelhoDX.value) || 0,
          y: Number(refs.joelhoDY.value) || 0,
        },
        cintura: {
          x: Number(refs.cinturaX.value) || 0,
          y: Number(refs.cinturaY.value) || 0,
        },
        buceta: {
          x: Number(refs.bucetaX?.value) || 0,
          y: Number(refs.bucetaY?.value) || 0,
        },
        profundidadePct: Number(refs.profundidadePct?.value) || 0,
        raioBuceta: Number(refs.raioBuceta.value) || 40,
        entradaGraus: Number(refs.entradaGraus.value) || 0,
        aceitacaoGraus: Number(refs.aceitacaoGraus.value) || 28,
      },
    });
    atualizarPainel();
  }

  const entradas = [
    refs.mascaraAtiva,
    refs.mascaraX,
    refs.mascaraY,
    refs.mascaraRaio,
    refs.mascaraRaioA,
    refs.mascaraRaioB,
    refs.mascaraDistancia,
    refs.mascaraRotacao,
    refs.penisX,
    refs.penisY,
    refs.penisLargura,
    refs.penisComprimento,
    refs.penisRotacao,
    refs.penisAvancoMax,
    refs.penisVelocidade,
    refs.paddingInferiorPct,
    refs.mulherX,
    refs.mulherY,
    refs.mulherEscala,
    refs.pivoX,
    refs.pivoY,
    refs.colunaX,
    refs.colunaY,
    refs.pescocoX,
    refs.pescocoY,
    refs.cinturaX,
    refs.cinturaY,
    refs.bucetaX,
    refs.bucetaY,
    refs.raioBuceta,
    refs.profundidadePct,
    refs.entradaGraus,
    refs.aceitacaoGraus,
    refs.peEX,
    refs.peEY,
    refs.peDX,
    refs.peDY,
    refs.joelhoEX,
    refs.joelhoEY,
    refs.joelhoDX,
    refs.joelhoDY,
  ].filter(Boolean);

  for (const entrada of entradas) {
    entrada.addEventListener("input", lerPainel);
    entrada.addEventListener("change", lerPainel);
  }

  selecaoCenario.addEventListener("change", () => {
    aoMudarCenario(selecaoCenario.value);
  });

  selecaoPreset.addEventListener("change", () => {
    aoMudarPreset(selecaoPreset.value);
  });

  if (selecaoMascaraPreset) {
    selecaoMascaraPreset.addEventListener("change", () => {
      atualizarVisibilidadeCamposMascara(selecaoMascaraPreset.value);
      lerPainel();
    });
  }

  if (selecaoModoPose) {
    selecaoModoPose.addEventListener("change", () => {
      aoMudarModoPose?.(selecaoModoPose.value);
      atualizarPainel();
    });
  }

  if (selecaoPersonagem) {
    selecaoPersonagem.addEventListener("change", () => {
      aoMudarPersonagemAtivo?.(selecaoPersonagem.value);
      atualizarPainel();
    });
  }

  refs.botaoEstocada.addEventListener("click", () => {
    aoAlternarEstocada();
    atualizarPainel();
  });

  refs.botaoGuias.addEventListener("click", () => {
    aoAlternarGuias();
    atualizarPainel();
  });

  refs.botaoCopiar.addEventListener("click", async () => {
    const texto = JSON.stringify(montarConfig(obterSnapshot()), null, 2);
    try {
      await navigator.clipboard.writeText(texto);
      refs.botaoCopiar.textContent = "Copiado!";
      setTimeout(() => {
        refs.botaoCopiar.textContent = "Copiar posição";
      }, 1200);
    } catch {
      refs.botaoCopiar.textContent = "Falha ao copiar";
      setTimeout(() => {
        refs.botaoCopiar.textContent = "Copiar posição";
      }, 1200);
    }
  });

  popularListas();

  return {
    atualizarPainel,
    montarConfig,
  };
}
