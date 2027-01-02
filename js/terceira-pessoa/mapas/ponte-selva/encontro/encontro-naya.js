import { criarCampoInteracao } from "../../../interacao/campo-interacao.js";
import { GUARDA, sobrePonte } from "../layout/layout-ponte.js";
import { criarDialogoNaya, neutralizarEntrada } from "./dialogo-naya.js";
import { FALAS_NAYA, escolhasPedagio } from "./falas-naya.js";
import { criarHudEncontro } from "./hud-encontro.js";
import { criarLutaNaya } from "./luta-naya.js";
import { criarMaquinaPedagio } from "./maquina-pedagio.js";
import { criarContadorMoedas, criarMoedas } from "./moedas.js";

/** Distância mínima entre o jogador e a Naya enquanto a ponte está fechada. */
const SEPARACAO = 0.75;
const diferencaRumo = (de, para) => Math.atan2(Math.sin(para - de), Math.cos(para - de));

/** Liga o pedágio: moedas, conversa, luta e o HUD do encontro. */
export function criarEncontroNaya({ grupo, fisica, recursos, efeitos, jogador, animacao, balanco, audio, pai, dificuldade, aoLutar, obterCorpoJogador }) {
  let perguntou = false;
  let falaPendente = null;
  let esperaFala = 0;
  let perdeu = false;
  let soltando = false;
  let luta = null;

  const dialogo = criarDialogoNaya(pai);
  const contador = criarContadorMoedas(pai);
  const hud = criarHudEncontro(pai);

  function falar(falas, aoTerminar) {
    dialogo.abrir({ falas, aoTerminar });
  }

  function conversar(falas) {
    dialogo.abrir({
      falas,
      escolhas: escolhasPedagio({ moedas: maquina.moedas, preco: maquina.preco, perguntou }),
      aoEscolher(id) {
        if (id === "quanto") {
          perguntou = true;
          conversar(FALAS_NAYA.quanto);
        } else if (id === "pagar") {
          audio.pagar();
          falar(FALAS_NAYA.pagar, () => maquina.pagar());
        } else if (id === "atacar") {
          falar(FALAS_NAYA.atacar, () => maquina.atacar());
        } else {
          falar(FALAS_NAYA.sair, () => maquina.sair());
        }
      },
    });
  }

  function aoMudar(novo, anterior, motivo) {
    luta?.aoMudar(novo, anterior, motivo);
    if ((novo === "luta") !== (anterior === "luta")) aoLutar?.(novo === "luta");
    if (novo === "conversa") {
      perguntou = false;
      conversar(maquina.encontros > 1 ? FALAS_NAYA.volta : FALAS_NAYA.chegada);
    } else if (motivo === "venceu") {
      falaPendente = FALAS_NAYA.vitoria;
      esperaFala = 1.1;
    } else if (motivo === "perdeu") {
      perdeu = true;
    } else if (motivo === "golpeada") {
      hud.avisar("Naya saca a machadinha!");
    } else if (motivo === "pagou") {
      hud.avisar("Passagem liberada");
    }
  }

  const maquina = criarMaquinaPedagio({ aoMudar });
  const moedas = criarMoedas({
    grupo,
    recursos,
    aoColetar() {
      const quantas = maquina.coletar();
      audio.moeda();
      if (quantas === maquina.preco && maquina.bloqueada) hud.avisar("Moedas suficientes para o pedágio");
    },
  });

  function reiniciar() {
    dialogo.fechar();
    hud.limpar();
    falaPendente = null;
    perdeu = false;
    moedas.reiniciar();
    maquina.reiniciar();
  }

  luta = criarLutaNaya({ fisica, efeitos, jogador, animacao, balanco, maquina, audio, dificuldade, aoReiniciar: reiniciar });
  grupo.add(luta.grupo);
  const naya = luta.inimigas[0];
  const posNaya = luta.guarda.posicao;
  luta.guarda.animar(1 / 60, { olharPara: null, distanciaCamera: 0 });

  const pontoConversa = { x: posNaya.x, y: posNaya.y + 1.2, z: posNaya.z };

  /** Durante a conversa a jogadora vira o corpo para a Naya. */
  function encararNaya(dt) {
    const controlador = obterCorpoJogador?.()?.controlador;
    if (!controlador?.definirRumo) return;
    const p = jogador.posicao;
    const desejado = Math.atan2(posNaya.x - p.x, posNaya.z - p.z);
    const rumo = controlador.rumo + diferencaRumo(controlador.rumo, desejado) * (1 - Math.exp(-7 * dt));
    controlador.definirRumo(rumo);
  }
  const interacao = criarCampoInteracao([
    {
      id: "naya",
      posicao: pontoConversa,
      raio: GUARDA.conversa + 0.8,
      rotulo: "Falar com Naya",
      disponivel: () => maquina.estado === "espera" && !dialogo.aberto && jogador.vivo,
      interagir: () => maquina.chamar(),
    },
  ]);
  contador.definir(0);

  return {
    maquina,
    moedas,
    dialogo,
    luta,
    interacao,
    avisar: hud.avisar,
    atualizar(dt, quadro) {
      const p = jogador.posicao;
      moedas.atualizar(dt, p);
      luta.atualizar(dt, quadro);
      pontoConversa.x = posNaya.x;
      pontoConversa.y = posNaya.y + 1.2;
      pontoConversa.z = posNaya.z;
      if (dialogo.aberto) encararNaya(dt);

      if (falaPendente && (esperaFala -= dt) <= 0) {
        falar(falaPendente, () => hud.avisar("Passagem liberada"));
        falaPendente = null;
      }
      if (maquina.estado === "espera" && jogador.vivo && !dialogo.aberto) {
        const d = Math.hypot(p.x - posNaya.x, p.z - posNaya.z);
        const perto = d < GUARDA.conversa && Math.abs(p.y - posNaya.y) < 2 && sobrePonte(p.x, p.z, 0.5) && luta.deFrente;
        maquina.presenca(perto, d > GUARDA.conversa + 3);
      }
      contador.definir(maquina.moedas, maquina.estado === "espera" || maquina.estado === "conversa");
      hud.atualizar(dt, maquina.estado === "luta" ? naya.vida / naya.vidaMaxima : null);
    },
    capturarEntrada(dt, e) {
      if (dialogo.capturar(dt, e)) {
        soltando = true;
        return true;
      }
      /* O botão que fechou a conversa não vira pulo nem golpe. */
      if (soltando) {
        if (e.pularSegurando || e.atirar) {
          neutralizarEntrada(e);
          return false;
        }
        soltando = false;
      }
      return false;
    },
    /** Empurra o jogador para fora do corpo da Naya. */
    separar(pes, saida) {
      if (!maquina.bloqueada || Math.abs(pes.y - posNaya.y) > 1.5) return false;
      const dx = pes.x - posNaya.x;
      const dz = pes.z - posNaya.z;
      const d = Math.hypot(dx, dz);
      /* Na espera ela fecha o tabuleiro inteiro. */
      if (maquina.estado === "espera" && dz < SEPARACAO && dz > -2 && sobrePonte(pes.x, pes.z, 0.5)) {
        saida.x = 0;
        saida.y = 0;
        saida.z = Math.min(SEPARACAO - dz, 0.1);
        return true;
      }
      if (d >= SEPARACAO) return false;
      const ux = d > 1e-3 ? dx / d : 0;
      const uz = d > 1e-3 ? dz / d : 1;
      const falta = Math.min(SEPARACAO - d, 0.08);
      saida.x = ux * falta;
      saida.y = 0;
      saida.z = uz * falta;
      return true;
    },
    aoRetornar() {
      if (maquina.estado === "luta") maquina.perder();
      if (maquina.estado === "conversa") {
        dialogo.fechar();
        maquina.sair();
      }
      luta.voltarAoPosto();
      if (perdeu) {
        perdeu = false;
        hud.avisar(`Naya: “${FALAS_NAYA.derrota[0]}”`, 3.5);
      }
    },
    liberar() {
      luta.liberar();
      moedas.liberar();
      dialogo.liberar();
      contador.liberar();
      hud.liberar();
    },
  };
}
