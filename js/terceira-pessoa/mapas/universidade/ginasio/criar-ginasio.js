import * as THREE from "three";
import { DIRECAO_SOL } from "./layout/layout-ginasio.js";
import { montarGinasio } from "./predio-ginasio.js";
import { criarAmbienteGinasio } from "./sistemas/ambiente.js";
import { criarAudioGinasio } from "./sistemas/audio.js";
import { criarExteriorGinasio } from "./sistemas/exterior.js";

const QUEDA = { dano: 10, motivo: "queda" };

/**
 * Ginásio da Universidade como mapa avulso: hospeda o prédio e acrescenta céu, sol e paisagem.
 * @param {Awaited<ReturnType<typeof import("../../../fisica-personagem.js").criarFisicaPersonagem>>} fisica
 * @param {import("../../../cenario.js").ContextoCenario} contexto
 */
export function criarGinasio(fisica, { renderer, efeitos, jogador }) {
  const grupo = new THREE.Group();
  grupo.name = "ginasio";
  const sol = new THREE.Vector3(...DIRECAO_SOL);
  const predio = montarGinasio({ fisica, sol: DIRECAO_SOL });
  grupo.add(predio.grupo);
  const exterior = criarExteriorGinasio({ grupo, sol });
  const ambiente = criarAmbienteGinasio({ grupo, renderer, sol, limites: predio.limites });
  const audio = criarAudioGinasio({ sintetizador: efeitos?.sintetizador ?? null, predio });

  /* A sonda é capturada antes do primeiro quadro e também ilumina o personagem. */
  if (renderer) {
    const cena = new THREE.Scene();
    cena.add(grupo);
    ambiente.configuracao.reflexo = predio.capturarSonda(renderer, cena);
    cena.remove(grupo);
  }

  const { posicao, rumo } = predio.pontos.inicio;
  const pontoInicial = new THREE.Vector3(posicao.x, posicao.y, posicao.z);
  const captura = predio.planta.captura;

  return {
    grupo,
    predio,
    ambiente: ambiente.configuracao,
    pontoInicial,
    rumoInicial: rumo,
    pontoRenascer: { posicao: pontoInicial.clone(), rumo },
    pontos: predio.pontos,
    perigo: (pes) => (pes.y < -10 ? QUEDA : null),
    textoRenascer: "Voltando à arquibancada…",
    planta: { ...predio.planta, captura: { ...captura, ocultar: () => [...captura.ocultar(), exterior.grupo] } },
    permiteBorda: predio.permiteBorda,
    atualizar(dt, quadro) {
      predio.atualizar(dt, quadro);
      exterior.atualizar(dt);
      audio.atualizar(dt, quadro.foco, jogador?.velocidade);
    },
    definirDepuracao: predio.definirDepuracao,
    seguirSombra() {},
    liberar() {
      grupo.removeFromParent();
      for (const s of [audio, ambiente, exterior, predio]) s.liberar();
    },
  };
}
