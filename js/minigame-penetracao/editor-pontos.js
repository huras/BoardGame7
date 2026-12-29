import { pontoNaCapsula, pontoNoCirculo } from "./utilitarios.js";
import { pontoPertoDaMascara } from "./motor-mascara.js";
import {
  completarBuceta,
  completarPivoProfundidade,
  sincronizarEntradaDoPivoProfundidade,
} from "./motor-entrada-buceta.js";

const RAIO_PONTO_TELA = 14;
/** Hit generoso na base + meia-largura mínima do corpo do pau (px de tela). */
const RAIO_PENIS_TELA = 52;
const MEIA_LARGURA_PENIS_MIN_TELA = 40;

const PONTOS_ESQUELETO = [
  "pivo",
  "coluna",
  "pescoco",
  "cintura",
  "joelhoEsquerdo",
  "joelhoDireito",
  "peEsquerdo",
  "peDireito",
];

/** Pontos de sexo / jogo — não congelam a simulação. */
const PONTOS_JOGO = new Set(["buceta", "pivoProfundidade"]);

export function criarEditorPontos({
  canvas,
  obterEstado,
  aoMudar,
  aoSoltarEsqueleto,
  aoSelecionarPersonagem,
}) {
  function coordenadaNaTela(evento) {
    const estado = obterEstado();
    const ret = canvas.getBoundingClientRect();
    return {
      x: ((evento.clientX - ret.left) / ret.width) * estado.largura,
      y: ((evento.clientY - ret.top) / ret.height) * estado.altura,
    };
  }

  function coordenadaNoDesign(evento) {
    const estado = obterEstado();
    const tela = coordenadaNaTela(evento);
    const camera = estado.camera;
    if (!camera) return tela;
    return camera.paraDesignPonto(tela);
  }

  function raioHit(estado, raioTela) {
    return estado.camera?.raioHitDesign(raioTela) ?? raioTela;
  }

  function hitEsqueleto(ponto, mulher, estado) {
    const raio = raioHit(estado, RAIO_PONTO_TELA);
    completarBuceta(mulher);
    completarPivoProfundidade(mulher);

    // Sexo primeiro: profundidade → buceta → ossos.
    const prof = mulher.pivoProfundidade;
    if (prof && pontoNoCirculo(ponto.x, ponto.y, prof.x, prof.y, raio)) {
      return "pivoProfundidade";
    }
    const buceta = mulher.buceta;
    if (buceta && pontoNoCirculo(ponto.x, ponto.y, buceta.x, buceta.y, raio)) {
      return "buceta";
    }
    for (const chave of PONTOS_ESQUELETO) {
      const p = mulher[chave];
      if (!p) continue;
      if (pontoNoCirculo(ponto.x, ponto.y, p.x, p.y, raio)) {
        return chave;
      }
    }
    return null;
  }

  /** Hit no pau inteiro (base + haste), posição de repouso e/ou visual da estocada. */
  function hitPenis(ponto, estado) {
    const penis = estado.penis;
    if (!penis) return false;
    const angulo =
      ((Number.isFinite(penis.rotacaoGraus)
        ? penis.rotacaoGraus
        : penis.rotacaoManualGraus) ||
        0) *
      (Math.PI / 180);
    const dirX = Math.cos(angulo);
    const dirY = Math.sin(angulo);
    const comprimento = Math.max(24, penis.comprimento || 24);
    const meiaLargura = Math.max(
      raioHit(estado, MEIA_LARGURA_PENIS_MIN_TELA),
      (penis.largura || 40) * 0.75,
      raioHit(estado, RAIO_PENIS_TELA) * 0.55
    );
    const raioBase = Math.max(
      meiaLargura,
      raioHit(estado, RAIO_PENIS_TELA)
    );

    const bases = [{ x: penis.x, y: penis.y }];
    const visual = estado.basePenisVisual;
    if (
      visual &&
      Number.isFinite(visual.x) &&
      Number.isFinite(visual.y) &&
      (Math.abs(visual.x - penis.x) > 1 || Math.abs(visual.y - penis.y) > 1)
    ) {
      bases.push({ x: visual.x, y: visual.y });
    }

    for (const base of bases) {
      if (pontoNoCirculo(ponto.x, ponto.y, base.x, base.y, raioBase)) {
        return true;
      }
      const pontaX = base.x + dirX * comprimento;
      const pontaY = base.y + dirY * comprimento;
      if (
        pontoNaCapsula(
          ponto.x,
          ponto.y,
          base.x,
          base.y,
          pontaX,
          pontaY,
          meiaLargura
        )
      ) {
        return true;
      }
    }
    return false;
  }

  function pontoNoRet(ponto, ret) {
    return (
      ret &&
      ponto.x >= ret.x &&
      ponto.x <= ret.x + ret.largura &&
      ponto.y >= ret.y &&
      ponto.y <= ret.y + ret.altura
    );
  }

  /** Front-to-back: maior z primeiro. */
  function listarAlvosMulher(estado) {
    const lista = estado.alvosHitMulher;
    if (Array.isArray(lista) && lista.length > 0) {
      return [...lista].sort(
        (a, b) => (b.z ?? 0) - (a.z ?? 0) || 0
      );
    }
    if (estado.mulher) {
      return [
        {
          id: estado.personagemAtivoId || "ativo",
          mulher: estado.mulher,
          ret: estado.retMulher,
          z: estado.mulher.z ?? 0,
        },
      ];
    }
    return [];
  }

  function garantirPersonagemAtivo(id) {
    if (!id) return;
    aoSelecionarPersonagem?.(id);
  }

  function iniciarArrasteEsqueleto(estado, mulher, ponto, chaveEsqueleto) {
    completarBuceta(mulher);
    completarPivoProfundidade(mulher);
    let offsetProfundidade = null;
    if (chaveEsqueleto === "buceta") {
      offsetProfundidade = {
        x: mulher.pivoProfundidade.x - mulher.buceta.x,
        y: mulher.pivoProfundidade.y - mulher.buceta.y,
      };
    }
    estado.arrastando = {
      tipo: "esqueleto",
      chave: chaveEsqueleto,
      offsetProfundidade,
    };
    estado.deslocamentoArrasteX = ponto.x - mulher[chaveEsqueleto].x;
    estado.deslocamentoArrasteY = ponto.y - mulher[chaveEsqueleto].y;
    estado.editandoEsqueleto = !PONTOS_JOGO.has(chaveEsqueleto);
  }

  function iniciarArrasteMulher(estado, mulher, ponto) {
    completarBuceta(mulher);
    completarPivoProfundidade(mulher);
    estado.arrastando = { tipo: "mulher" };
    estado.editandoEsqueleto = true;
    estado.deslocamentoArrasteX = ponto.x - mulher.x;
    estado.deslocamentoArrasteY = ponto.y - mulher.y;
    estado.arrasteMulherOrigem = {
      x: mulher.x,
      y: mulher.y,
      pivo: { ...mulher.pivo },
      coluna: { ...mulher.coluna },
      pescoco: { ...mulher.pescoco },
      peEsquerdo: { ...mulher.peEsquerdo },
      peDireito: { ...mulher.peDireito },
      joelhoEsquerdo: { ...mulher.joelhoEsquerdo },
      joelhoDireito: { ...mulher.joelhoDireito },
      cintura: { ...mulher.cintura },
      buceta: { ...mulher.buceta },
      pivoProfundidade: { ...mulher.pivoProfundidade },
    };
  }

  function aoPonteiroBaixo(evento) {
    const estado = obterEstado();
    const ponto = coordenadaNoDesign(evento);
    const { mascara, penis } = estado;
    const alvos = listarAlvosMulher(estado);

    for (const alvo of alvos) {
      const chave = hitEsqueleto(ponto, alvo.mulher, estado);
      if (!chave) continue;
      garantirPersonagemAtivo(alvo.id);
      iniciarArrasteEsqueleto(estado, alvo.mulher, ponto, chave);
      canvas.classList.add("arrastando");
      canvas.setPointerCapture(evento.pointerId);
      return;
    }

    // Pau antes do corpo da mulher — fácil de pegar em cima das layers.
    if (hitPenis(ponto, estado)) {
      estado.arrastando = { tipo: "penis" };
      estado.deslocamentoArrasteX = ponto.x - penis.x;
      estado.deslocamentoArrasteY = ponto.y - penis.y;
      canvas.classList.add("arrastando");
      canvas.setPointerCapture(evento.pointerId);
      return;
    }

    if (pontoPertoDaMascara(ponto.x, ponto.y, mascara, raioHit(estado, 10))) {
      estado.arrastando = { tipo: "mascara" };
      estado.deslocamentoArrasteX = ponto.x - mascara.x;
      estado.deslocamentoArrasteY = ponto.y - mascara.y;
    } else {
      let pegouCorpo = false;
      for (const alvo of alvos) {
        if (!pontoNoRet(ponto, alvo.ret)) continue;
        garantirPersonagemAtivo(alvo.id);
        iniciarArrasteMulher(estado, alvo.mulher, ponto);
        pegouCorpo = true;
        break;
      }
      if (!pegouCorpo) return;
    }

    canvas.classList.add("arrastando");
    canvas.setPointerCapture(evento.pointerId);
  }

  function aoPonteiroMove(evento) {
    const estado = obterEstado();
    if (!estado.arrastando) return;
    const ponto = coordenadaNoDesign(evento);
    const { mascara, penis, mulher } = estado;
    const tipo = estado.arrastando.tipo;

    if (tipo === "esqueleto") {
      const chave = estado.arrastando.chave;
      mulher[chave].x = ponto.x - estado.deslocamentoArrasteX;
      mulher[chave].y = ponto.y - estado.deslocamentoArrasteY;
      if (chave === "buceta" && estado.arrastando.offsetProfundidade) {
        const o = estado.arrastando.offsetProfundidade;
        mulher.pivoProfundidade.x = mulher.buceta.x + o.x;
        mulher.pivoProfundidade.y = mulher.buceta.y + o.y;
        sincronizarEntradaDoPivoProfundidade(mulher, penis.comprimento);
      } else if (chave === "pivoProfundidade") {
        sincronizarEntradaDoPivoProfundidade(mulher, penis.comprimento);
      } else {
        estado.malhaSuja = true;
      }
    } else if (tipo === "mascara") {
      mascara.x = ponto.x - estado.deslocamentoArrasteX;
      mascara.y = ponto.y - estado.deslocamentoArrasteY;
    } else if (tipo === "penis") {
      penis.x = ponto.x - estado.deslocamentoArrasteX;
      penis.y = ponto.y - estado.deslocamentoArrasteY;
    } else if (tipo === "mulher") {
      const nx = ponto.x - estado.deslocamentoArrasteX;
      const ny = ponto.y - estado.deslocamentoArrasteY;
      const dx = nx - estado.arrasteMulherOrigem.x;
      const dy = ny - estado.arrasteMulherOrigem.y;
      const o = estado.arrasteMulherOrigem;
      mulher.x = nx;
      mulher.y = ny;
      mulher.pivo.x = o.pivo.x + dx;
      mulher.pivo.y = o.pivo.y + dy;
      if (o.coluna) {
        mulher.coluna.x = o.coluna.x + dx;
        mulher.coluna.y = o.coluna.y + dy;
      }
      if (o.pescoco) {
        mulher.pescoco.x = o.pescoco.x + dx;
        mulher.pescoco.y = o.pescoco.y + dy;
      }
      mulher.peEsquerdo.x = o.peEsquerdo.x + dx;
      mulher.peEsquerdo.y = o.peEsquerdo.y + dy;
      mulher.peDireito.x = o.peDireito.x + dx;
      mulher.peDireito.y = o.peDireito.y + dy;
      mulher.joelhoEsquerdo.x = o.joelhoEsquerdo.x + dx;
      mulher.joelhoEsquerdo.y = o.joelhoEsquerdo.y + dy;
      mulher.joelhoDireito.x = o.joelhoDireito.x + dx;
      mulher.joelhoDireito.y = o.joelhoDireito.y + dy;
      mulher.cintura.x = o.cintura.x + dx;
      mulher.cintura.y = o.cintura.y + dy;
      if (o.buceta) {
        mulher.buceta.x = o.buceta.x + dx;
        mulher.buceta.y = o.buceta.y + dy;
      }
      if (o.pivoProfundidade) {
        mulher.pivoProfundidade.x = o.pivoProfundidade.x + dx;
        mulher.pivoProfundidade.y = o.pivoProfundidade.y + dy;
      }
      estado.malhaSuja = true;
    }

    aoMudar();
  }

  function aoPonteiroCima(evento) {
    const estado = obterEstado();
    const chave = estado.arrastando?.chave;
    const eraEsqueleto =
      estado.arrastando?.tipo === "esqueleto" ||
      estado.arrastando?.tipo === "mulher";
    const soJogo =
      estado.arrastando?.tipo === "esqueleto" && PONTOS_JOGO.has(chave);
    estado.arrastando = null;
    if (eraEsqueleto) {
      estado.editandoEsqueleto = false;
      if (!soJogo) aoSoltarEsqueleto?.();
    }
    canvas.classList.remove("arrastando");
    try {
      canvas.releasePointerCapture(evento.pointerId);
    } catch {
      // captura já liberada
    }
  }

  canvas.addEventListener("pointerdown", aoPonteiroBaixo);
  canvas.addEventListener("pointermove", aoPonteiroMove);
  canvas.addEventListener("pointerup", aoPonteiroCima);
  canvas.addEventListener("pointercancel", aoPonteiroCima);
}
