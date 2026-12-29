/**
 * UI de resolução do combate (após a carta já ter sido comprada no tabuleiro).
 */

import {
  CARTA_BUFALO,
  aplicarNivel,
  custoExpParaSubir,
  podeSubirNivel,
  resolverCombate,
} from "../dados/combate.js";
import { bonusStrDosObjetos, strEfetiva } from "../dados/objetos.js";
import { formatarComida } from "../dados/sobrevivencia.js";
import { preencherComIconeComida } from "./icone-comida.js";
import { montarBolinhasStr, preencherBarraHp } from "./status-visuais.js";

/** Turno de rival: espera antes de rolar e antes de continuar sozinho. */
const ESPERA_AUTO_ROLAR_MS = 600;
const ESPERA_AUTO_CONTINUAR_MS = 1400;

const TEXTO_RESULTADO = Object.freeze({
  vitoria: "Vitória",
  derrota: "Derrota",
  empate: "Empate",
});

/**
 * @param {ParentNode} raiz
 */
export function criarCombateHud(raiz) {
  const el = document.createElement("div");
  el.className = "combate";
  el.hidden = true;
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-modal", "true");
  el.setAttribute("aria-labelledby", "combate-titulo");
  el.innerHTML = `
    <div class="combate__fundo" data-combate-fundo></div>
    <div class="combate__painel">
      <div class="combate__fase" data-fase="luta">
        <header class="combate__cabeca">
          <p class="combate__eyebrow">Enfrentamento</p>
          <h2 class="combate__titulo" id="combate-titulo" data-combate-titulo>Búfalo-do-cabo</h2>
          <p class="combate__subtitulo" data-combate-casa></p>
        </header>

        <div class="combate__arena combate__arena--resolucao">
          <article class="combate__lado" data-lado="jogador">
            <p class="combate__papel">Você</p>
            <p class="combate__nome" data-nome-jogador>Jogador</p>
            <p class="combate__meta" data-meta-jogador></p>
            <div class="hp-barra hp-barra--combate" role="meter" aria-label="HP" data-hp-meter-jogador>
              <span class="hp-barra__rotulo">HP</span>
              <div class="hp-barra__trilho">
                <div class="hp-barra__preenchimento" data-hp-barra-jogador></div>
              </div>
              <span class="hp-barra__nums">
                <strong data-hp-jogador>—</strong>/<span data-hp-max-jogador>—</span>
              </span>
            </div>
            <div class="str-bolinhas-bloco str-bolinhas-bloco--combate">
              <span class="str-bolinhas-bloco__rotulo">STR</span>
              <span class="str-bolinhas" data-str-bolinhas-jogador></span>
            </div>
            <p class="combate__dado" data-dado-jogador aria-live="polite">—</p>
            <p class="combate__total" data-total-jogador></p>
          </article>

          <p class="combate__vs" aria-hidden="true">×</p>

          <article class="combate__lado" data-lado="inimigo">
            <p class="combate__papel">Carta</p>
            <p class="combate__nome" data-nome-inimigo>${CARTA_BUFALO.nome}</p>
            <p class="combate__cientifico" data-cientifico>${CARTA_BUFALO.nomeCientifico}</p>
            <div class="str-bolinhas-bloco str-bolinhas-bloco--combate">
              <span class="str-bolinhas-bloco__rotulo">STR</span>
              <span class="str-bolinhas" data-str-bolinhas-inimigo></span>
            </div>
            <p class="combate__dado" data-dado-inimigo aria-live="polite">—</p>
            <p class="combate__total" data-total-inimigo></p>
          </article>
        </div>

        <p class="combate__formula">Desempenho = 1d6 + STR</p>
        <p class="combate__resultado" data-combate-resultado hidden></p>
        <p class="combate__efeito" data-combate-efeito hidden></p>

        <div class="combate__acoes">
          <button type="button" class="combate__botao combate__botao--primario" data-combate-rolar>
            Rolar enfrentamento
          </button>
          <button type="button" class="combate__botao" data-combate-fechar hidden>
            Continuar
          </button>
        </div>
      </div>

      <div class="combate__fase" data-fase="nivel" hidden>
        <p class="combate__eyebrow">Level up</p>
        <h2 class="combate__titulo" data-nivel-titulo>Nível 2</h2>
        <p class="combate__subtitulo" data-nivel-custo></p>
        <p class="combate__formula">Escolha um atributo (+1)</p>
        <div class="combate__acoes combate__acoes--nivel">
          <button type="button" class="combate__botao combate__botao--primario" data-nivel-hp>+1 HP</button>
          <button type="button" class="combate__botao combate__botao--primario" data-nivel-str>+1 STR</button>
        </div>
      </div>
    </div>
  `;

  raiz.appendChild(el);

  const elFaseLuta = el.querySelector('[data-fase="luta"]');
  const elFaseNivel = el.querySelector('[data-fase="nivel"]');
  const elTitulo = el.querySelector("[data-combate-titulo]");
  const elCasa = el.querySelector("[data-combate-casa]");
  const elPapelJog = el.querySelector('[data-lado="jogador"] .combate__papel');
  const elNomeJog = el.querySelector("[data-nome-jogador]");
  const elMetaJog = el.querySelector("[data-meta-jogador]");
  const elHpJog = el.querySelector("[data-hp-jogador]");
  const elHpMaxJog = el.querySelector("[data-hp-max-jogador]");
  const elHpBarraJog = el.querySelector("[data-hp-barra-jogador]");
  const elHpMeterJog = el.querySelector("[data-hp-meter-jogador]");
  const elStrBolinhasJog = el.querySelector("[data-str-bolinhas-jogador]");
  const elStrBolinhasIni = el.querySelector("[data-str-bolinhas-inimigo]");
  const elNomeIni = el.querySelector("[data-nome-inimigo]");
  const elCientifico = el.querySelector("[data-cientifico]");
  const elDadoJog = el.querySelector("[data-dado-jogador]");
  const elDadoIni = el.querySelector("[data-dado-inimigo]");
  const elTotalJog = el.querySelector("[data-total-jogador]");
  const elTotalIni = el.querySelector("[data-total-inimigo]");
  const elResultado = el.querySelector("[data-combate-resultado]");
  const elEfeito = el.querySelector("[data-combate-efeito]");
  const elRolar = el.querySelector("[data-combate-rolar]");
  const elFechar = el.querySelector("[data-combate-fechar]");
  const elFundo = el.querySelector("[data-combate-fundo]");
  const elNivelTitulo = el.querySelector("[data-nivel-titulo]");
  const elNivelCusto = el.querySelector("[data-nivel-custo]");
  const elNivelHp = el.querySelector("[data-nivel-hp]");
  const elNivelStr = el.querySelector("[data-nivel-str]");

  function mostrarFase(fase) {
    if (elFaseLuta) elFaseLuta.hidden = fase !== "luta";
    if (elFaseNivel) elFaseNivel.hidden = fase !== "nivel";
  }

  /**
   * Resolve o combate (carta já vista no tabuleiro).
   * `automatico`: rola e continua sozinho (turno de rival); clique adianta.
   * @param {object} [casa]
   * @param {object} jogador
   * @param {object} [carta]
   * @param {{ automatico?: boolean, papel?: string }} [opcoes]
   */
  function enfrentar(casa, jogador, carta = CARTA_BUFALO, opcoes = {}) {
    const automatico = Boolean(opcoes.automatico);
    return new Promise((resolve) => {
      el.hidden = false;
      mostrarFase("luta");
      el.classList.remove("combate--resolvido");
      if (elPapelJog) elPapelJog.textContent = opcoes.papel ?? "Você";

      if (elTitulo) elTitulo.textContent = carta.nome ?? "Enfrentamento";
      if (elCasa) {
        elCasa.textContent =
          casa?.savannahIndice != null
            ? `Casa savannah ${casa.savannahIndice}`
            : "Savannah";
      }
      if (elNomeJog) elNomeJog.textContent = jogador.nome ?? "Jogador";
      if (elMetaJog) elMetaJog.textContent = `Lv.${jogador.nivel}`;
      if (elHpJog) elHpJog.textContent = String(jogador.hp);
      if (elHpMaxJog) elHpMaxJog.textContent = String(jogador.hpMax);
      preencherBarraHp(elHpBarraJog, jogador.hp, jogador.hpMax);
      if (elHpMeterJog) {
        elHpMeterJog.setAttribute("aria-valuenow", String(jogador.hp));
        elHpMeterJog.setAttribute("aria-valuemax", String(jogador.hpMax));
      }
      montarBolinhasStr(elStrBolinhasJog, jogador.str, bonusStrDosObjetos(jogador));
      montarBolinhasStr(elStrBolinhasIni, carta.str);
      if (elNomeIni) elNomeIni.textContent = carta.nome ?? "Inimigo";
      if (elCientifico) {
        elCientifico.textContent = carta.nomeCientifico ?? "";
        elCientifico.hidden = !carta.nomeCientifico;
      }

      if (elDadoJog) elDadoJog.textContent = "—";
      if (elDadoIni) elDadoIni.textContent = "—";
      if (elTotalJog) elTotalJog.textContent = "";
      if (elTotalIni) elTotalIni.textContent = "";
      if (elResultado) {
        elResultado.hidden = true;
        elResultado.textContent = "";
        elResultado.className = "combate__resultado";
      }
      if (elEfeito) {
        elEfeito.hidden = true;
        elEfeito.textContent = "";
      }
      if (elRolar) {
        elRolar.hidden = automatico;
        elRolar.disabled = false;
      }
      if (elFechar) elFechar.hidden = true;

      /** @type {object | null} */
      let ultimo = null;
      /** @type {ReturnType<typeof setTimeout> | null} */
      let temporizador = null;

      const limpar = () => {
        if (temporizador) clearTimeout(temporizador);
        temporizador = null;
        elRolar?.removeEventListener("click", aoRolar);
        elFechar?.removeEventListener("click", aoFechar);
        elFundo?.removeEventListener("click", aoFechar);
        document.removeEventListener("keydown", aoTecla);
      };

      const aoRolar = () => {
        if (ultimo) return;
        if (temporizador) clearTimeout(temporizador);
        temporizador = null;
        ultimo = resolverCombate({ ...jogador, str: strEfetiva(jogador) }, carta);
        if (elDadoJog) elDadoJog.textContent = `1d6 → ${ultimo.jogador.dado}`;
        if (elDadoIni) elDadoIni.textContent = `1d6 → ${ultimo.inimigo.dado}`;
        if (elTotalJog) elTotalJog.textContent = `Desempenho ${ultimo.jogador.total}`;
        if (elTotalIni) elTotalIni.textContent = `Desempenho ${ultimo.inimigo.total}`;
        if (elResultado) {
          elResultado.hidden = false;
          elResultado.textContent =
            TEXTO_RESULTADO[ultimo.resultado] ?? ultimo.resultado;
          elResultado.className = `combate__resultado combate__resultado--${ultimo.resultado}`;
        }
        if (elEfeito) {
          if (ultimo.resultado === "vitoria") {
            elEfeito.hidden = false;
            const comida = carta.comida ?? 0;
            preencherComIconeComida(
              elEfeito,
              comida > 0
                ? `+${carta.str} EXP · +${formatarComida(comida)} comida · carta descartada`
                : `+${carta.str} EXP · carta descartada`,
            );
          } else if (ultimo.resultado === "derrota") {
            elEfeito.hidden = false;
            elEfeito.textContent = `−${carta.str} HP`;
          } else elEfeito.hidden = true;
        }
        el.classList.add("combate--resolvido");
        if (elRolar) elRolar.hidden = true;
        if (elFechar) {
          elFechar.hidden = false;
          elFechar.focus();
        }
        if (automatico) {
          temporizador = setTimeout(aoFechar, ESPERA_AUTO_CONTINUAR_MS);
        }
      };

      const aoFechar = () => {
        if (!ultimo) {
          // Automático: o clique adianta a rolagem
          if (automatico) {
            if (temporizador) clearTimeout(temporizador);
            aoRolar();
          }
          return;
        }
        limpar();
        el.hidden = true;
        resolve(ultimo);
      };

      const aoTecla = (ev) => {
        if (ev.key === "Escape" && ultimo) aoFechar();
        if (ev.key === "Enter" && !ultimo) aoRolar();
      };

      elRolar?.addEventListener("click", aoRolar);
      elFechar?.addEventListener("click", aoFechar);
      elFundo?.addEventListener("click", aoFechar);
      document.addEventListener("keydown", aoTecla);
      if (automatico) {
        temporizador = setTimeout(aoRolar, ESPERA_AUTO_ROLAR_MS);
      } else {
        elRolar?.focus();
      }
    });
  }

  /**
   * @param {object} jogador
   * @returns {Promise<"hp"|"str">}
   */
  function escolherAtributoNivel(jogador) {
    return new Promise((resolve) => {
      el.hidden = false;
      mostrarFase("nivel");
      const custo = custoExpParaSubir(jogador.nivel);
      if (elNivelTitulo) elNivelTitulo.textContent = `Nível ${jogador.nivel + 1}`;
      if (elNivelCusto) {
        elNivelCusto.textContent = `Custo ${custo} EXP · você tem ${jogador.exp}`;
      }

      const limpar = () => {
        elNivelHp?.removeEventListener("click", aoHp);
        elNivelStr?.removeEventListener("click", aoStr);
        document.removeEventListener("keydown", aoTecla);
      };

      const concluir = (escolha) => {
        if (!podeSubirNivel(jogador)) return;
        aplicarNivel(jogador, escolha);
        limpar();
        el.hidden = true;
        resolve(escolha);
      };

      const aoHp = () => concluir("hp");
      const aoStr = () => concluir("str");
      const aoTecla = (ev) => {
        if (ev.key === "1" || ev.key.toLowerCase() === "h") aoHp();
        if (ev.key === "2" || ev.key.toLowerCase() === "s") aoStr();
      };

      elNivelHp?.addEventListener("click", aoHp);
      elNivelStr?.addEventListener("click", aoStr);
      document.addEventListener("keydown", aoTecla);
      elNivelHp?.focus();
    });
  }

  return Object.freeze({ enfrentar, escolherAtributoNivel, elemento: el });
}
