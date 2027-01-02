import { alturaTerreno } from "../layout-cacada.js";
import { DICAS_CACA, FALA_EPILOGO, MARCAS_LICAO, ROTEIRO_LICAO, RUMO_ENCONTRO, RUMO_ZEBRA } from "./roteiro-licao.js";

const diferenca = (de, para) => Math.atan2(Math.sin(para - de), Math.cos(para - de));

/** Converte uma direção no mundo para o eixo da câmera orbital. */
export function moverRelativo(wx, wz, guinada, saida = { x: 0, y: 0 }) {
  const sg = Math.sin(guinada);
  const cg = Math.cos(guinada);
  saida.x = cg * wx - sg * wz;
  saida.y = -sg * wx - cg * wz;
  return saida;
}

/**
 * Máquina da lição: caminhada, encontro, avistar, caça e epílogo.
 * O diretor não desenha; ele pede fala, câmera, rumo e o movimento roteirizado.
 */
export function criarDiretorLicao() {
  let estado = "caminhada";
  let bloco = 0;
  let fala = 0;
  let fase = "andar";
  let destino = MARCAS_LICAO.pausa1;
  let dica = "";
  let epilogoFeito = false;
  let cacadasAntes = 0;
  let cameraAndar = "abre";
  let correAndar = true;
  let esperaRevelar = 0;
  const mover = { x: 0, y: 0 };

  function blocoAtual() {
    return ROTEIRO_LICAO[bloco] ?? null;
  }

  function falaAtual() {
    if (estado === "epilogo") return FALA_EPILOGO[fala] ?? null;
    return blocoAtual()?.falas[fala] ?? null;
  }

  function irParaEstado(proximo) {
    estado = proximo;
    fala = 0;
    const i = ROTEIRO_LICAO.findIndex((b) => b.estado === proximo);
    if (i >= 0) bloco = i;
  }

  function comecarBloco() {
    const atual = blocoAtual();
    if (!atual) {
      estado = "caca";
      fase = "livre";
      dica = DICAS_CACA.inicio;
      return;
    }
    estado = atual.estado;
    fala = 0;
    if (atual.falas[0]?.anda) {
      fase = "andar";
      destino = MARCAS_LICAO[atual.falas[0].anda];
      cameraAndar = atual.cameraAndar ?? atual.camera ?? "vista";
      correAndar = !!(atual.falas[0].corre || atual.correAndar);
    } else if (atual.anda) {
      fase = "andar";
      destino = MARCAS_LICAO[atual.anda];
      cameraAndar = atual.cameraAndar ?? "vista";
      correAndar = !!atual.correAndar;
    } else {
      fase = atual.aproximar ? "aproximar" : "falar";
    }
  }

  function avancarFala() {
    const atual = estado === "epilogo" ? { falas: FALA_EPILOGO } : blocoAtual();
    fala += 1;
    if (atual && fala < atual.falas.length) {
      const prox = atual.falas[fala];
      if (prox.anda) {
        fase = "andar";
        destino = MARCAS_LICAO[prox.anda];
        cameraAndar = blocoAtual()?.cameraAndar === "abre" ? "vista" : (blocoAtual()?.cameraAndar ?? "vista");
        correAndar = !!(prox.corre || blocoAtual()?.correAndar);
      } else fase = "falar";
      return falaAtual();
    }
    if (estado === "epilogo") {
      estado = "pratica";
      fase = "livre";
      dica = "The lesson is done. Hunt again if you want the practice.";
      return null;
    }
    bloco += 1;
    if (bloco >= ROTEIRO_LICAO.length) {
      estado = "caca";
      fase = "livre";
      dica = DICAS_CACA.inicio;
      return null;
    }
    comecarBloco();
    return fase === "falar" ? falaAtual() : null;
  }

  comecarBloco();

  return {
    get estado() {
      return estado;
    },
    get fase() {
      return fase;
    },
    get camera() {
      if (estado === "caca" || estado === "pratica") return null;
      if (fase === "andar") return cameraAndar;
      if (fase === "segurar") return "revelar";
      if (fase === "aproximar") return "encontrar";
      return falaAtual()?.camera ?? blocoAtual()?.camera ?? "seguir";
    },
    get brekkaVisivel() {
      return estado !== "caminhada";
    },
    get correndo() {
      return fase === "andar" && correAndar;
    },
    get destinoBrekka() {
      const marca = blocoAtual()?.aproximar;
      return marca ? MARCAS_LICAO[marca] : null;
    },
    get cinematografica() {
      return estado !== "caca" && estado !== "pratica";
    },
    get dica() {
      return dica;
    },
    get destino() {
      return destino;
    },
    marcarBrekkaNoPosto() {
      if (fase === "aproximar") fase = "falar";
    },
    passoSegurar(dt) {
      if (fase !== "segurar") return;
      esperaRevelar -= dt;
      if (esperaRevelar <= 0) fase = blocoAtual()?.aproximar ? "aproximar" : "falar";
    },
    falaAtual,
    /**
     * @param {number} dt
     * @param {{ x: number, z: number }} brika
     * @param {number} guinada
     */
    passoAndar(dt, brika, guinada) {
      if (fase !== "andar" || !destino) {
        mover.x = 0;
        mover.y = 0;
        return mover;
      }
      const dx = destino.x - brika.x;
      const dz = destino.z - brika.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.55) {
        if (blocoAtual()?.aproximar) {
          fase = "segurar";
          esperaRevelar = 2.4;
        } else fase = "falar";
        mover.x = 0;
        mover.y = 0;
        return mover;
      }
      moverRelativo(dx / d, dz / d, guinada, mover);
      const passo = correAndar ? 0.96 : 0.42;
      mover.x *= passo;
      mover.y *= passo;
      return mover;
    },
    chegouNaFala() {
      return fase === "falar" && !!falaAtual();
    },
    avancarFala,
    reiniciar() {
      estado = "caminhada";
      bloco = 0;
      fala = 0;
      fase = "andar";
      destino = MARCAS_LICAO.pausa1;
      dica = "";
      epilogoFeito = false;
      cacadasAntes = 0;
      cameraAndar = "abre";
      correAndar = true;
      esperaRevelar = 0;
      comecarBloco();
    },
    pular() {
      estado = "caca";
      fase = "livre";
      bloco = ROTEIRO_LICAO.length;
      fala = 0;
      dica = DICAS_CACA.inicio;
      destino = MARCAS_LICAO.caca;
    },
    observarCaca({ zebra, cacadas, agachado }) {
      if (estado !== "caca" && estado !== "pratica") return;
      if (cacadas > cacadasAntes && !epilogoFeito) {
        cacadasAntes = cacadas;
        epilogoFeito = true;
        estado = "epilogo";
        fase = "falar";
        fala = 0;
        dica = "";
        return;
      }
      cacadasAntes = cacadas;
      if (!zebra) return;
      if (zebra.estado === "fugir") dica = DICAS_CACA.fuga;
      else if (zebra.estado === "alerta") dica = DICAS_CACA.alerta;
      else if (agachado) dica = DICAS_CACA.perto;
      else dica = DICAS_CACA.inicio;
    },
    postoCaca() {
      return {
        brika: { ...MARCAS_LICAO.caca, y: alturaTerreno(MARCAS_LICAO.caca.x, MARCAS_LICAO.caca.z) },
        rumo: RUMO_ZEBRA,
        brekka: MARCAS_LICAO.brekka,
      };
    },
    rumoEncontro: RUMO_ENCONTRO,
    rumoZebra: RUMO_ZEBRA,
    diferenca,
  };
}

export { MARCAS_LICAO };
