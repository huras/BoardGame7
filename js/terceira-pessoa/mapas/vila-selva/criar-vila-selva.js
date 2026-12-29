import * as THREE from "three";
import { criarAgua } from "./agua/agua.js";
import { criarCabanas } from "./cabanas/cabanas.js";
import { ALTURA_QUEDA, PONTO_INICIAL, RUMO_INICIAL, cabanaEm, dequeEm, permiteBordaNaVila } from "./layout/layout-vila.js";
import { criarMateriaisVila } from "./materiais/materiais-vila.js";
import { criarAmbienteVila } from "./sistemas/ambiente.js";
import { criarAudioVila } from "./sistemas/audio.js";
import { criarCeuVila } from "./sistemas/ceu.js";
import { criarDepuracaoVila } from "./sistemas/depuracao.js";
import { criarEfeitosVila } from "./sistemas/efeitos.js";
import { criarPlantaVila } from "./sistemas/minimapa.js";
import { criarTerreno } from "./terreno/terreno.js";
import { criarVegetacaoVila } from "./vegetacao/vegetacao.js";

const QUEDA = { dano: 10, motivo: "queda" };

/**
 * Vila da Selva: cabanas de palha sobre palafitas num vale, com riacho e cachoeira ao fundo.
 * Mapa de exploração livre.
 * @param {Awaited<ReturnType<typeof import("../../fisica-personagem.js").criarFisicaPersonagem>>} fisica
 * @param {import("../../cenario.js").ContextoCenario} contexto
 */
export function criarVilaSelva(fisica, { renderer, efeitos: efeitosMundo, jogador }) {
  const grupo = new THREE.Group();
  grupo.name = "vila-selva";
  const recursos = criarMateriaisVila();
  const { atmosfera } = recursos;

  const terreno = criarTerreno({ grupo, fisica, m: recursos.materiais });
  const cabanas = criarCabanas({ grupo, fisica, recursos });
  const vegetacao = criarVegetacaoVila({ grupo, fisica, recursos });
  const agua = criarAgua({ grupo, recursos });
  const ceu = criarCeuVila({ grupo, renderer, atmosfera });
  const ambiente = criarAmbienteVila({ grupo, renderer, reflexo: ceu.reflexo });
  const efeitos = criarEfeitosVila({ grupo, atmosfera });
  const audio = criarAudioVila({ sintetizador: efeitosMundo?.sintetizador ?? null });
  const depuracao = criarDepuracaoVila({ grupo, colisores: [...terreno.marcas, ...cabanas.marcas, ...vegetacao.marcas] });
  const planta = criarPlantaVila({
    ocultar: () => [...vegetacao.copas, efeitos.grupo, depuracao.grupo],
    preparar: () => {
      const voltar = vegetacao.semCapim();
      for (const k of cabanas.lista) k.atualizar(0);
      return voltar;
    },
  });

  const pontoInicial = new THREE.Vector3(...PONTO_INICIAL);
  ambiente.seguirSombra(pontoInicial);
  const ver = (olho) => {
    vegetacao.atualizar(olho);
    cabanas.atualizar(olho);
  };
  ver(pontoInicial);
  const quadroAudio = { posicao: pontoInicial, madeira: false, velocidade: 0, dentro: 0 };

  function atualizar(dt, quadro) {
    const foco = quadro.foco;
    atmosfera.atualizar(dt);
    const cabana = cabanaEm(foco);
    if (cabana) planta.visitar(cabana.id);
    ambiente.atualizar(dt, foco, !!cabana);
    efeitos.atualizar(quadro.camera?.position ?? foco, ambiente.dentro);
    const v = jogador?.velocidade;
    quadroAudio.posicao = foco;
    quadroAudio.madeira = !!dequeEm(foco);
    quadroAudio.velocidade = v ? Math.hypot(v.x, v.z) : 0;
    quadroAudio.dentro = ambiente.dentro;
    audio.atualizar(dt, quadroAudio);
  }

  return {
    grupo,
    ambiente: ambiente.configuracao,
    pontoInicial,
    rumoInicial: RUMO_INICIAL,
    pontoRenascer: { posicao: pontoInicial.clone(), rumo: RUMO_INICIAL },
    perigo: (pes) => (pes.y < ALTURA_QUEDA ? QUEDA : null),
    textoRenascer: "Voltando à entrada da vila…",
    planta,
    permiteBorda: permiteBordaNaVila,
    atualizar,
    sincronizarVista(quadro) {
      ver(quadro.camera?.position ?? quadro.foco);
    },
    definirDepuracao: depuracao.definir,
    seguirSombra: ambiente.seguirSombra,
    liberar() {
      grupo.removeFromParent();
      for (const s of [audio, depuracao, efeitos, ambiente, ceu, agua, vegetacao, cabanas, terreno, recursos]) s.liberar();
    },
  };
}
