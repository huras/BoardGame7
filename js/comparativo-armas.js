import {
  ANALISE,
  ARMADURAS,
  CRIATURAS,
  PROTAGONISTA,
  construirAnaliseCompleta,
  danoPorGolpe,
  turnosParaDerrotar,
} from "./comparativo-armas/motor-analise.js";

/** Estado ao vivo — começa copiado da fonte de verdade e pode ser editado na UI. */
const protagonistaAoVivo = { ...PROTAGONISTA };
const armadurasAtivas = new Set();

let series = [];

const canvas = document.querySelector("[data-grafico-armas]");
const ctx = canvas.getContext("2d");
const legendaEl = document.querySelector("[data-legenda-armas]");
const tabelaEl = document.querySelector("[data-tabela-armas]");
const criaturasResumoEl = document.querySelector("[data-criaturas-resumo]");
const tabelaTurnosEl = document.querySelector("[data-tabela-turnos]");
const statsEl = document.querySelector("[data-stats-protagonista]");
const armadurasEl = document.querySelector("[data-armaduras-protagonista]");
const tituloGraficoEl = document.querySelector("[data-titulo-grafico]");
const subtituloEl = document.querySelector("[data-subtitulo-analise]");
const textoTurnosEl = document.querySelector("[data-texto-turnos]");
const tituloRankingEl = document.querySelector("[data-titulo-ranking]");

function formatarNumero(valor, casas = 2) {
  return Number(valor).toLocaleString("en-US", {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  });
}

function formatarCusto(custo) {
  return Object.entries(custo)
    .map(([item, qtd]) => `${qtd} ${item}`)
    .join(", ");
}

function bonusDefArmadura() {
  return ARMADURAS.reduce((total, armadura) => {
    if (!armadurasAtivas.has(armadura.id)) return total;
    return total + armadura.bonusDef;
  }, 0);
}

/** DEF base do input + bônus das armaduras ativas. */
function defEfetiva() {
  return protagonistaAoVivo.def + bonusDefArmadura();
}

function protagonistaEfetivo() {
  return {
    ...protagonistaAoVivo,
    def: defEfetiva(),
  };
}

function classeCelulaMatriz(valor, melhores, piores) {
  if (melhores.has(valor)) return "comparativo-armas__celula-melhor";
  if (piores.has(valor)) return "comparativo-armas__celula-pior";
  return "";
}

function reconstruirSeries() {
  const ativosPorNome = new Map(series.map((s) => [s.nome, s.ativo]));
  const analise = construirAnaliseCompleta(protagonistaEfetivo());
  series = analise.series.map((serie) => ({
    ...serie,
    ativo: ativosPorNome.has(serie.nome) ? ativosPorNome.get(serie.nome) : true,
  }));
}

function renderizarCabecalhoEstatico() {
  const duracao = ANALISE.duracaoSegundos;

  if (tituloGraficoEl) {
    tituloGraficoEl.textContent = `Weapon damage over ${duracao}s`;
  }

  if (subtituloEl) {
    subtituloEl.innerHTML = `
      Final Fantasy–style ATB: each hit deals total ATK damage. Speed is
      attacks per second. Cumulative damage uses
      <code>floor(time × spd) × atk</code>. Edit player stats and armor below
      to update every chart and table live.
    `;
  }

  if (textoTurnosEl) {
    textoTurnosEl.innerHTML = `
      Weapon hits use <code>max(1, weapon ATK − creature DEF)</code>.
      Creature hits on you use
      <code>max(1, creature ATK − your effective DEF)</code>
      (base DEF + equipped armor). One turn = one attack.
    `;
  }

  if (tituloRankingEl) {
    tituloRankingEl.textContent = `${duracao}s ranking`;
  }
}

function renderizarInputsProtagonista() {
  if (!statsEl) return;

  const campos = [
    { chave: "nivel", rotulo: "Lv", min: 1, step: 1 },
    { chave: "atk", rotulo: "ATK", min: 0, step: 1 },
    { chave: "hp", rotulo: "HP", min: 1, step: 1 },
    { chave: "def", rotulo: "DEF", min: 0, step: 1 },
    { chave: "spd", rotulo: "SPD", min: 0, step: 0.05 },
  ];

  statsEl.innerHTML = campos
    .map(
      (campo) => `
      <label class="comparativo-armas__campo">
        <span class="comparativo-armas__campo-rotulo">${campo.rotulo}</span>
        <input
          class="comparativo-armas__campo-input"
          type="number"
          data-stat="${campo.chave}"
          min="${campo.min}"
          step="${campo.step}"
          value="${protagonistaAoVivo[campo.chave]}"
        />
      </label>
    `,
    )
    .join("");
}

function renderizarArmaduras() {
  if (!armadurasEl) return;

  const defTotal = defEfetiva();
  const bonus = bonusDefArmadura();

  armadurasEl.innerHTML = `
    ${ARMADURAS.map(
      (armadura) => `
        <label class="comparativo-armas__toggle">
          <input
            type="checkbox"
            data-armadura="${armadura.id}"
            ${armadurasAtivas.has(armadura.id) ? "checked" : ""}
          />
          <span class="comparativo-armas__toggle-corpo">
            <span class="comparativo-armas__toggle-nome">${armadura.nome}</span>
            <span class="comparativo-armas__toggle-meta">
              ${formatarCusto(armadura.custo)} · +${armadura.bonusDef} DEF
            </span>
          </span>
        </label>
      `,
    ).join("")}
    <div class="comparativo-armas__def-efetiva" data-def-efetiva>
      Effective DEF <b>${defTotal}</b>
      ${bonus > 0 ? `<span>(base ${protagonistaAoVivo.def} + armor ${bonus})</span>` : ""}
    </div>
  `;
}

function atualizarDefEfetivaUI() {
  const el = armadurasEl?.querySelector("[data-def-efetiva]");
  if (!el) return;
  const defTotal = defEfetiva();
  const bonus = bonusDefArmadura();
  el.innerHTML = `
    Effective DEF <b>${defTotal}</b>
    ${bonus > 0 ? `<span>(base ${protagonistaAoVivo.def} + armor ${bonus})</span>` : ""}
  `;
}

function lerStatsDosInputs() {
  const inputs = statsEl?.querySelectorAll("[data-stat]") ?? [];
  for (const input of inputs) {
    const chave = input.dataset.stat;
    const bruto = Number(input.value);
    if (!Number.isFinite(bruto)) continue;

    const minimo = Number(input.min);
    const valor = Math.max(minimo, bruto);
    protagonistaAoVivo[chave] = chave === "spd" ? valor : Math.round(valor);
    if (chave !== "spd") input.value = String(protagonistaAoVivo[chave]);
  }
}

function lerArmadurasDosToggles() {
  armadurasAtivas.clear();
  const checks = armadurasEl?.querySelectorAll("[data-armadura]") ?? [];
  for (const check of checks) {
    if (check.checked) armadurasAtivas.add(check.dataset.armadura);
  }
}

function desenharGrafico() {
  const duracao = ANALISE.duracaoSegundos;
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  const largura = Math.max(1, Math.floor(rect.width * dpr));
  const altura = Math.max(1, Math.floor(rect.height * dpr));

  if (canvas.width !== largura || canvas.height !== altura) {
    canvas.width = largura;
    canvas.height = altura;
  }

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, largura, altura);

  const margem = {
    top: 28 * dpr,
    right: 24 * dpr,
    bottom: 42 * dpr,
    left: 58 * dpr,
  };
  const plotW = largura - margem.left - margem.right;
  const plotH = altura - margem.top - margem.bottom;

  const ativas = series.filter((s) => s.ativo);
  const maxDano = Math.max(1, ...ativas.map((s) => s.danoDuracao), 1);
  const maxY = Math.ceil(maxDano / 50) * 50 || 50;

  const xDe = (t) => margem.left + (t / duracao) * plotW;
  const yDe = (dano) => margem.top + plotH - (dano / maxY) * plotH;

  ctx.fillStyle = "rgba(2, 8, 15, 0.35)";
  ctx.fillRect(margem.left, margem.top, plotW, plotH);

  ctx.strokeStyle = "rgba(94, 184, 232, 0.18)";
  ctx.lineWidth = 1 * dpr;
  ctx.font = `${11 * dpr}px "Nunito Sans", sans-serif`;
  ctx.fillStyle = "rgba(155, 184, 204, 0.95)";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";

  const passosY = 5;
  for (let i = 0; i <= passosY; i += 1) {
    const valor = (maxY / passosY) * i;
    const y = yDe(valor);
    ctx.beginPath();
    ctx.moveTo(margem.left, y);
    ctx.lineTo(margem.left + plotW, y);
    ctx.stroke();
    ctx.fillText(String(Math.round(valor)), margem.left - 8 * dpr, y);
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  const passoEixo = duracao <= 30 ? 5 : 10;
  for (let t = 0; t <= duracao; t += passoEixo) {
    const x = xDe(t);
    ctx.beginPath();
    ctx.moveTo(x, margem.top);
    ctx.lineTo(x, margem.top + plotH);
    ctx.stroke();
    ctx.fillText(`${t}s`, x, margem.top + plotH + 10 * dpr);
  }

  ctx.strokeStyle = "rgba(168, 224, 255, 0.45)";
  ctx.lineWidth = 1.5 * dpr;
  ctx.strokeRect(margem.left, margem.top, plotW, plotH);

  for (const serie of ativas) {
    ctx.beginPath();
    ctx.strokeStyle = serie.cor;
    ctx.lineWidth = 2.2 * dpr;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    serie.pontos.forEach((ponto, indice) => {
      const x = xDe(ponto.t);
      const y = yDe(ponto.dano);
      if (indice === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }

  ctx.fillStyle = "rgba(232, 244, 252, 0.9)";
  ctx.font = `${12 * dpr}px "Nunito Sans", sans-serif`;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillText("Cumulative damage", margem.left, 16 * dpr);

  ctx.textAlign = "right";
  ctx.fillText("Time (seconds)", margem.left + plotW, 16 * dpr);
}

function renderizarLegenda() {
  legendaEl.innerHTML = series
    .map(
      (serie, indice) => `
      <button
        type="button"
        class="comparativo-armas__item-legenda"
        data-indice="${indice}"
        aria-pressed="${serie.ativo}"
      >
        <span class="comparativo-armas__swatch" style="background:${serie.cor}"></span>
        <span class="comparativo-armas__nome-arma">${serie.nome}</span>
        <span class="comparativo-armas__meta">${formatarNumero(serie.danoDuracao, 0)} dmg</span>
      </button>
    `,
    )
    .join("");
}

function renderizarTabela() {
  const duracao = ANALISE.duracaoSegundos;
  const ordenadas = [...series].sort((a, b) => b.danoDuracao - a.danoDuracao);
  tabelaEl.innerHTML = `
    <thead>
      <tr>
        <th>#</th>
        <th>Weapon</th>
        <th class="num">ATK</th>
        <th class="num">SPD</th>
        <th class="num">DPS</th>
        <th class="num">Hits / ${duracao}s</th>
        <th class="num">Damage @ ${duracao}s</th>
      </tr>
    </thead>
    <tbody>
      ${ordenadas
        .map(
          (serie, indice) => `
        <tr>
          <td>${indice + 1}</td>
          <td>
            <span class="comparativo-armas__cor-celula" style="background:${serie.cor}"></span>
            ${serie.nome}
          </td>
          <td class="num">${serie.atk}</td>
          <td class="num">${formatarNumero(serie.spd)}</td>
          <td class="num">${formatarNumero(serie.dps)}</td>
          <td class="num">${serie.ataquesDuracao}</td>
          <td class="num"><b>${formatarNumero(serie.danoDuracao, 0)}</b></td>
        </tr>
      `,
        )
        .join("")}
    </tbody>
  `;
}

function renderizarCriaturasResumo() {
  const def = defEfetiva();
  criaturasResumoEl.innerHTML = CRIATURAS.map((criatura) => {
    const danoNoJogador = danoPorGolpe(criatura.atk, def);
    return `
      <article class="comparativo-armas__criatura">
        <span class="comparativo-armas__criatura-nome">${criatura.nome}</span>
        <span class="comparativo-armas__criatura-meta">${criatura.drops}</span>
        <span class="comparativo-armas__criatura-meta">
          ATK ${criatura.atk} · HP ${criatura.hp} · DEF ${criatura.def} · SPD ${formatarNumero(criatura.spd)}
        </span>
        <span class="comparativo-armas__criatura-meta comparativo-armas__criatura-meta--destaque">
          Dmg → player: ${danoNoJogador}
        </span>
      </article>
    `;
  }).join("");
}

function renderizarMatrizTurnos() {
  const def = defEfetiva();
  const valoresPorCriatura = CRIATURAS.map((criatura) =>
    series.map((serie) => turnosParaDerrotar(serie.atk, criatura)),
  );
  const danosNoJogador = CRIATURAS.map((criatura) =>
    danoPorGolpe(criatura.atk, def),
  );

  tabelaTurnosEl.innerHTML = `
    <thead>
      <tr>
        <th>Weapon</th>
        ${CRIATURAS.map(
          (criatura, indice) => `
            <th class="num">
              <span class="comparativo-armas__th-nome">${criatura.nome}</span>
              <span class="comparativo-armas__th-sub">→ you ${danosNoJogador[indice]} dmg</span>
            </th>
          `,
        ).join("")}
      </tr>
    </thead>
    <tbody>
      <tr class="comparativo-armas__linha-dano-jogador">
        <td>Dmg to player / hit</td>
        ${danosNoJogador
          .map(
            (dano) => `
              <td class="num">
                <b>${dano}</b>
              </td>
            `,
          )
          .join("")}
      </tr>
      ${series
        .map((serie, indiceArma) => {
          const celulas = CRIATURAS.map((criatura, indiceCriatura) => {
            const turnos = valoresPorCriatura[indiceCriatura][indiceArma];
            const coluna = valoresPorCriatura[indiceCriatura];
            const melhor = Math.min(...coluna);
            const pior = Math.max(...coluna);
            const classe = classeCelulaMatriz(
              turnos,
              new Set([melhor]),
              new Set([pior]),
            );
            const dano = danoPorGolpe(serie.atk, criatura.def);
            return `
              <td class="num ${classe}" title="${dano} dmg/hit">
                ${turnos}
              </td>
            `;
          }).join("");

          return `
            <tr>
              <td>
                <span class="comparativo-armas__cor-celula" style="background:${serie.cor}"></span>
                ${serie.nome}
                <span class="comparativo-armas__meta">ATK ${serie.atk}</span>
              </td>
              ${celulas}
            </tr>
          `;
        })
        .join("")}
    </tbody>
  `;
}

function atualizarTudo() {
  reconstruirSeries();
  atualizarDefEfetivaUI();
  renderizarLegenda();
  renderizarCriaturasResumo();
  renderizarMatrizTurnos();
  renderizarTabela();
  desenharGrafico();
}

statsEl?.addEventListener("input", () => {
  lerStatsDosInputs();
  atualizarTudo();
});

armadurasEl?.addEventListener("change", () => {
  lerArmadurasDosToggles();
  atualizarTudo();
});

legendaEl.addEventListener("click", (evento) => {
  const botao = evento.target.closest("[data-indice]");
  if (!botao) return;
  const indice = Number(botao.dataset.indice);
  series[indice].ativo = !series[indice].ativo;
  botao.setAttribute("aria-pressed", String(series[indice].ativo));
  desenharGrafico();
});

window.addEventListener("resize", () => {
  desenharGrafico();
});

renderizarCabecalhoEstatico();
renderizarInputsProtagonista();
renderizarArmaduras();
atualizarTudo();
