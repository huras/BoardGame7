import * as THREE from "three";
import { criarCanion } from "./canion/canion.js";
import { criarEncontroNaya } from "./encontro/encontro-naya.js";
import { PONTO_INICIAL, RUMO_INICIAL, sobrePonte } from "./layout/layout-ponte.js";
import { criarMateriaisSelva } from "./materiais/materiais-selva.js";
import { criarPonte } from "./ponte/ponte.js";
import { criarAmbienteSelva } from "./sistemas/ambiente.js";
import { criarAudioSelva } from "./sistemas/audio.js";
import { criarCeuSelva } from "./sistemas/ceu.js";
import { criarDepuracaoPonte } from "./sistemas/depuracao.js";
import { criarEfeitosSelva } from "./sistemas/efeitos.js";
import { criarPlantaPonte } from "./sistemas/minimapa.js";
import { criarMusicaSelva } from "./sistemas/musica.js";
import { criarNevoaCanion } from "./sistemas/nevoa.js";
import { criarProgressoPonte } from "./sistemas/progresso.js";
import { criarVegetacao } from "./vegetacao/vegetacao.js";

/**
 * Ponte da Selva: a trilha na margem de cá, a ponte de cordas sobre o cânion guardada por Naya e
 * a mata da margem de lá.
 * @param {Awaited<ReturnType<typeof import("../../fisica-personagem.js").criarFisicaPersonagem>>} fisica
 * @param {import("../../cenario.js").ContextoCenario} contexto
 */
export function criarPonteSelva(fisica, { renderer, efeitos: efeitosMundo, jogador, animacao, opcoes = {}, obterCorpoJogador }) {
  const grupo = new THREE.Group();
  grupo.name = "ponte-selva";
  const sintetizador = efeitosMundo?.sintetizador ?? null;
  const recursos = criarMateriaisSelva();
  const { atmosfera } = recursos;

  const canion = criarCanion({ grupo, fisica, m: recursos.materiais });
  const ponte = criarPonte({ grupo, fisica, recursos });
  const vegetacao = criarVegetacao({ grupo, fisica, recursos });
  const ceu = criarCeuSelva({ grupo, renderer, atmosfera });
  const ambiente = criarAmbienteSelva({ grupo, reflexo: ceu.reflexo });
  const nevoa = criarNevoaCanion({ grupo, atmosfera });
  const efeitos = criarEfeitosSelva({ grupo, atmosfera });
  const audio = criarAudioSelva({ sintetizador });
  const musica = criarMusicaSelva({ sintetizador });
  const pai = renderer?.domElement?.parentElement ?? null;
  const encontro = pai && jogador && animacao && opcoes.inimigos !== false
    ? criarEncontroNaya({
        grupo,
        fisica,
        recursos,
        efeitos: efeitosMundo,
        jogador,
        animacao,
        balanco: ponte.balanco,
        audio,
        pai,
        dificuldade: opcoes.dificuldade,
        obterCorpoJogador,
        aoLutar(ligada) {
          musica.definirLuta(ligada);
          ambiente.definirTensao(ligada);
        },
      })
    : null;
  const progresso = criarProgressoPonte({ aoRetornar: () => encontro?.aoRetornar() });
  progresso.pontos.ouvir("checkpoint", () => {
    audio.checkpoint();
    encontro?.avisar("Ponto de retorno marcado", 2);
  });
  progresso.pontos.ouvir("chegada", () => {
    audio.chegada();
    encontro?.avisar("Você atravessou a Ponte da Selva", 4);
  });
  const depuracao = criarDepuracaoPonte({ grupo });

  const pontoInicial = new THREE.Vector3(...PONTO_INICIAL);
  ambiente.seguirSombra(pontoInicial);
  vegetacao.atualizar(pontoInicial);
  const quadroAudio = { ponte: false, velocidade: 0, luta: false };

  function atualizar(dt, quadro) {
    const foco = quadro.foco;
    progresso.atualizar(foco);
    atmosfera.atualizar(dt);
    ponte.atualizar(dt, foco);
    encontro?.atualizar(dt, quadro);
    ambiente.atualizar(dt);
    efeitos.atualizar(quadro.camera?.position ?? foco);
    quadroAudio.ponte = sobrePonte(foco.x, foco.z);
    const v = jogador?.velocidade;
    quadroAudio.velocidade = v ? Math.hypot(v.x, v.z) : 0;
    quadroAudio.luta = encontro?.maquina.estado === "luta";
    audio.atualizar(dt, quadroAudio);
  }

  return {
    grupo,
    ambiente: ambiente.configuracao,
    pontoInicial,
    rumoInicial: RUMO_INICIAL,
    pontos: progresso.pontos,
    pontoRenascer: { posicao: pontoInicial.clone(), rumo: RUMO_INICIAL },
    checkpoint: progresso.checkpoint,
    perigo: progresso.perigo,
    textoRenascer: "Voltando ao último ponto…",
    planta: criarPlantaPonte({ checkpointAtual: () => progresso.checkpointAtual, liberada: () => !encontro?.maquina.bloqueada }),
    inimigos: encontro?.luta ?? null,
    interacao: encontro?.interacao ?? null,
    encontro,
    corpoACorpo: true,
    capturarEntrada: encontro?.capturarEntrada ?? null,
    arrastoChao: encontro?.separar ?? null,
    balancoChao: ponte.balanco.noCorpo,
    permiteBorda: (labio) => !sobrePonte(labio.x, labio.z, 0.6),
    atualizar,
    sincronizarVista(quadro) {
      vegetacao.atualizar(quadro.camera?.position ?? quadro.foco);
    },
    definirDepuracao: depuracao.definir,
    seguirSombra: ambiente.seguirSombra,
    liberar() {
      grupo.removeFromParent();
      encontro?.liberar();
      for (const s of [musica, audio, depuracao, efeitos, nevoa, ambiente, ceu, vegetacao, ponte, canion]) s.liberar();
      recursos.liberar();
    },
  };
}
