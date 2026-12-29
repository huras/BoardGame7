import * as THREE from "three";
import { criarCabanas } from "./cabanas/cabanas.js";
import {
  ALTURA_QUEDA, CABANAS, PONTO_INICIAL, RUMO_INICIAL, cabanaEm, permiteBordaNaAldeia,
} from "./layout/layout-aldeia.js";
import { criarMateriaisAldeia } from "./materiais/materiais-aldeia.js";
import { criarAmbienteAldeia } from "./sistemas/ambiente.js";
import { criarAudioAldeia } from "./sistemas/audio.js";
import { criarCeuAldeia } from "./sistemas/ceu.js";
import { criarDepuracaoAldeia } from "./sistemas/depuracao.js";
import { criarEfeitosAldeia } from "./sistemas/efeitos.js";
import { criarPlantaAldeia } from "./sistemas/minimapa.js";
import { criarTerreno } from "./terreno/terreno.js";
import { criarVegetacaoAldeia } from "./vegetacao/vegetacao.js";

const QUEDA = { dano: 10, motivo: "queda" };

/**
 * Aldeia da Savana: cabanas redondas de palha, exploração livre.
 * @param {Awaited<ReturnType<typeof import("../../fisica-personagem.js").criarFisicaPersonagem>>} fisica
 * @param {import("../../cenario.js").ContextoCenario} contexto
 */
export function criarAldeiaSavana(fisica, { renderer, efeitos: efeitosMundo, jogador }) {
  const grupo = new THREE.Group();
  grupo.name = "aldeia-savana";
  const recursos = criarMateriaisAldeia();

  const terreno = criarTerreno({ grupo, fisica, materiais: recursos.materiais });
  const cabanas = criarCabanas({ grupo, fisica, recursos });
  const vegetacao = criarVegetacaoAldeia({ grupo, fisica, recursos });
  const ceu = criarCeuAldeia({ grupo, renderer });
  const ambiente = criarAmbienteAldeia({ grupo, renderer, reflexo: ceu.reflexo });
  const efeitos = criarEfeitosAldeia({ grupo });
  const audio = criarAudioAldeia({ sintetizador: efeitosMundo?.sintetizador ?? null });
  const depuracao = criarDepuracaoAldeia({ grupo, colisores: [...terreno.marcas, ...cabanas.marcas, ...vegetacao.marcas] });
  const planta = criarPlantaAldeia({
    ocultar: () => [...vegetacao.copas, efeitos.grupo, depuracao.grupo],
    preparar: () => vegetacao.semCapim(),
  });

  const pontoInicial = new THREE.Vector3(...PONTO_INICIAL);
  ambiente.seguirSombra(pontoInicial);
  const ver = (olho) => {
    vegetacao.atualizar(olho);
    cabanas.atualizar(olho);
  };
  ver(pontoInicial);
  const quadroAudio = { madeira: false, velocidade: 0, dentro: 0 };

  function atualizar(dt, quadro) {
    const foco = quadro.foco;
    const cabana = cabanaEm(foco);
    if (cabana) planta.visitar(cabana.id);
    ambiente.atualizar(dt, foco, !!cabana);
    efeitos.atualizar(quadro.camera?.position ?? foco);
    const v = jogador?.velocidade;
    quadroAudio.madeira = !!cabana || CABANAS.some((c) => Math.hypot(foco.x - c.x, foco.z - c.z) < c.planta.raio + 0.6 && Math.abs(foco.y - c.y) < 0.4);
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
    textoRenascer: "Voltando à entrada da aldeia…",
    planta,
    permiteBorda: permiteBordaNaAldeia,
    atualizar,
    sincronizarVista(quadro) {
      ver(quadro.camera?.position ?? quadro.foco);
    },
    definirDepuracao: depuracao.definir,
    seguirSombra: ambiente.seguirSombra,
    liberar() {
      grupo.removeFromParent();
      for (const s of [audio, depuracao, efeitos, ambiente, ceu, vegetacao, cabanas, terreno, recursos]) s.liberar();
    },
  };
}
