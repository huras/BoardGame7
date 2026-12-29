import * as THREE from "three";
import { criarCampoDestrutiveis } from "../../destrutiveis/campo-destrutiveis.js";
import { criarCampoInstalacoes } from "../../destrutiveis/instalacoes/campo-instalacoes.js";
import { criarAmbienteFabrica } from "./ambiente-fabrica.js";
import { montarBlockout } from "./blockout-fabrica.js";
import { criarDefensorasFabrica } from "./defensores-fabrica.js";
import { criarEfeitosFabrica } from "./efeitos-fabrica.js";
import { criarLote } from "./kit-modular.js";
import { PONTO_INICIAL, PONTOS } from "./layout-fabrica.js";
import { criarLinhaMontagem } from "./linha-montagem.js";
import { criarMateriaisFabrica } from "./materiais-fabrica.js";
import { criarPlantaFabrica } from "./minimapa-fabrica.js";
import { montarZonas } from "./zonas-fabrica.js";
import { criarCampoInteracao } from "../../interacao/campo-interacao.js";
import { montarLaboratorio } from "./laboratorio/montar-laboratorio.js";

/**
 * Fábrica de Androides Pratas: mapa autoral (CS e arena de luta) montado por módulos.
 * Contrato de cenário (ver cenario.js): grupo, ambiente, pontos, destrutiveis, atualizar,
 * seguirSombra, liberar.
 *
 * Ordem: materiais → planta (blockout) → decoração (zonas, que também põem os props
 * destrutíveis) → efeitos e linha animada; a geometria estática de tudo vai para três lotes
 * (com sombra, sem sombra e telhado).
 * @param {Awaited<ReturnType<typeof import("../../fisica-personagem.js").criarFisicaPersonagem>>} fisica
 * @param {import("../../cenario.js").ContextoCenario} contexto
 */
export function criarFabrica(fisica, { renderer, efeitos: efeitosMundo, jogador, animacao, opcoes }) {
  const grupo = new THREE.Group();
  grupo.name = "fabrica-androides-pratas";
  const disposaveis = [];
  const colisoes = [];

  const recursos = criarMateriaisFabrica(renderer);
  const m = recursos.materiais;

  const estrutura = criarLote("estrutura");
  const semSombra = criarLote("sem-sombra");
  const telhado = criarLote("telhado");
  const planta = montarBlockout(estrutura, telhado, m, colisoes);

  const ambiente = criarAmbienteFabrica({ grupo, materiais: m, reflexo: recursos.reflexo });
  const efeitos = criarEfeitosFabrica({ grupo, materiais: m });
  const destrutiveis = criarCampoDestrutiveis({ fisica, efeitos: efeitosMundo });
  const instalacoes = criarCampoInstalacoes({
    fisica,
    efeitos: efeitosMundo,
    servicos: destrutiveis.servicos,
    materiaisMapa: { casco: m.aco, lampada: m.lampada, lampadaFria: m.lampadaFria },
    efeitosMapa: efeitos,
  });
  const ancoras = montarZonas({
    lote: estrutura,
    loteSemSombra: semSombra,
    m,
    col: colisoes,
    grupo,
    disposaveis,
    telas: efeitos.telas,
    aderecos: destrutiveis,
    instalacoes,
  });
  destrutiveis.montar();
  instalacoes.montar();
  grupo.add(destrutiveis.grupo, instalacoes.grupo);
  efeitos.configurar(ancoras);
  const linha = criarLinhaMontagem({ grupo, lote: estrutura, loteSemSombra: semSombra, materiais: m, efeitos, ancoras });
  const laboratorio = montarLaboratorio({
    lote: estrutura,
    loteSemSombra: semSombra,
    m,
    col: colisoes,
    grupo,
    fisica,
    disposaveis,
    sintetizador: efeitosMundo?.sintetizador ?? null,
  });
  const interacao = criarCampoInteracao(laboratorio.interagiveis);

  disposaveis.push(...estrutura.finalizar(grupo));
  disposaveis.push(...semSombra.finalizar(grupo, { sombra: false }));
  disposaveis.push(...telhado.finalizar(grupo, { sombra: false }));

  const colisores = colisoes.map(({ centro, medidas, quat }) =>
    fisica.adicionarCaixa(
      { x: centro[0], y: centro[1], z: centro[2] },
      { x: medidas[0] / 2, y: medidas[1] / 2, z: medidas[2] / 2 },
      quat ? { x: quat.x, y: quat.y, z: quat.z, w: quat.w } : undefined,
    ),
  );

  // As defensoras assam a navegação com todos os colisores e props já no mundo.
  const defesa =
    opcoes?.inimigos !== false && jogador && animacao
      ? criarDefensorasFabrica({
          fisica,
          efeitos: efeitosMundo,
          jogador,
          animacao,
          salaEm: planta.salaEm,
          portas: laboratorio.portas,
          impactarCenario(acerto) {
            destrutiveis.registrarImpacto(acerto);
            instalacoes.registrarImpacto(acerto);
          },
          dificuldade: opcoes?.dificuldade,
        })
      : null;
  const inimigos = defesa?.campo ?? null;
  if (inimigos) grupo.add(inimigos.grupo);
  const entrada = defesa?.entradaJogador;
  const pontoEntrada = entrada ? new THREE.Vector3(entrada.x, 0, entrada.z) : new THREE.Vector3(...PONTO_INICIAL);

  function atualizar(dt, quadro) {
    const zona = laboratorio.fatorZona(quadro.foco);
    ambiente.definirZona(zona, renderer);
    laboratorio.atualizar(dt, quadro, zona, defesa?.corposQueAbrem() ?? null);
    defesa?.sincronizarPortas();
    ambiente.atualizar(dt, quadro);
    const estadoLinha = linha.atualizar(dt);
    efeitos.atualizar(dt, quadro, estadoLinha);
    destrutiveis.atualizar(dt, quadro);
    instalacoes.atualizar(dt);
    inimigos?.atualizar(dt, quadro);
  }

  function liberar() {
    inimigos?.liberar();
    laboratorio.liberar();
    instalacoes.liberar();
    destrutiveis.liberar();
    linha.liberar();
    efeitos.liberar();
    ambiente.liberar();
    grupo.removeFromParent();
    for (const colisor of colisores) fisica.removerColisor(colisor);
    for (const d of disposaveis) d.dispose();
    recursos.liberar();
  }

  return {
    grupo,
    ambiente: ambiente.configuracao,
    pontos: { ...PONTOS, salaEm: planta.salaEm },
    // Com defensoras, começa e renasce no pátio, longe da vista delas; sem elas, na beira da arena.
    pontoInicial: pontoEntrada,
    pontoRenascer: { posicao: pontoEntrada.clone(), rumo: entrada ? entrada.rumo : null },
    /** Esquadrão de Androides Pratas que defende a fábrica (null com ?inimigos=0). */
    inimigos,
    /** Caixas e tambores (o cenário junta com os alvos para as armas). */
    destrutiveis,
    /** Lâmpadas, telas, consoles e racks quebráveis (também vão para as armas). */
    instalacoes,
    /** Painéis de acesso do laboratório subterrâneo (o drone da Androide Hacker invade). */
    interacao,
    escuridaoEm: laboratorio.escuridaoEm,
    planta: criarPlantaFabrica({ salaEm: planta.salaEm, portas: laboratorio.portas }),
    atualizar,
    seguirSombra: ambiente.seguirSombra,
    liberar,
  };
}
