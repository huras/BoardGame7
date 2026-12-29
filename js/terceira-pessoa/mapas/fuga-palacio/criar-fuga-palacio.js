import * as THREE from "three";
import { PULO_PRINCESA } from "../../pulo/perfis-pulo.js";
import { criarCeu } from "./fundo/ceu.js";
import { criarCidadeFundo } from "./fundo/cidade.js";
import { criarColisoes } from "./kit/lote.js";
import { ANTESSALA, PONTO_INICIAL, RUMO_INICIAL, permiteBorda, secaoEm } from "./layout/layout-fuga.js";
import { criarMateriaisFuga } from "./materiais/materiais-fuga.js";
import { montarAndaimes } from "./secoes/andaimes.js";
import { montarAntessala } from "./secoes/antessala.js";
import { criarContexto, finalizarContexto } from "./secoes/contexto.js";
import { montarEscadaria } from "./secoes/escadaria.js";
import { montarTelhados } from "./secoes/telhados.js";
import { criarAmbienteFuga } from "./sistemas/ambiente.js";
import { criarAudioFuga } from "./sistemas/audio.js";
import { criarDepuracaoFuga } from "./sistemas/depuracao.js";
import { criarEfeitosFuga } from "./sistemas/efeitos.js";
import { criarPoolLuzes } from "./sistemas/luzes.js";
import { criarPlantaFuga } from "./sistemas/minimapa.js";
import { criarPlataformasFuga } from "./sistemas/plataformas.js";
import { criarProgressoFuga } from "./sistemas/progresso.js";

/** Sombra de contato sob a jogadora, para julgar o pouso. */
function criarSombraContato(fisica, grupo) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d");
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(0,0,0,1)");
  g.addColorStop(0.55, "rgba(0,0,0,0.55)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const textura = new THREE.CanvasTexture(canvas);
  const material = new THREE.MeshBasicMaterial({ map: textura, color: 0x000000, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: false });
  const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const malha = new THREE.Mesh(geo, material);
  malha.renderOrder = 4;
  grupo.add(malha);
  const origem = { x: 0, y: 0, z: 0 };
  const baixo = { x: 0, y: -1, z: 0 };
  return {
    malha,
    atualizar(foco) {
      origem.x = foco.x;
      origem.y = foco.y + 0.3;
      origem.z = foco.z;
      const hit = fisica.lancarRaio(origem, baixo, 20);
      malha.visible = !!hit;
      if (!hit) return;
      const altura = Math.max(0, foco.y - hit.ponto.y);
      malha.position.set(hit.ponto.x, hit.ponto.y + 0.04, hit.ponto.z);
      const t = 0.8 + Math.min(altura, 10) * 0.05;
      malha.scale.set(t, 1, t);
      material.opacity = altura < 0.05 ? 0.35 : 0.6 * (1 - Math.min(1, altura / 18)) + 0.12;
    },
    liberar() {
      textura.dispose();
      material.dispose();
      geo.dispose();
    },
  };
}

/** Captura o interior da antessala para o reflexo do mármore. */
function capturarSonda(renderer, cena, posicao) {
  const alvo = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType });
  const cubo = new THREE.CubeCamera(0.2, 1600, alvo);
  cubo.position.copy(posicao);
  cena.add(cubo);
  cubo.update(renderer, cena);
  cena.remove(cubo);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const sonda = pmrem.fromCubemap(alvo.texture);
  pmrem.dispose();
  alvo.dispose();
  return sonda;
}

/**
 * Fuga para o Palácio: telhados da cidade, escadaria em obras, andaimes da fachada e a antessala
 * do trono. `pontos` expõe a rota e as âncoras para a perseguição dos guardas.
 * @param {Awaited<ReturnType<typeof import("../../fisica-personagem.js").criarFisicaPersonagem>>} fisica
 * @param {import("../../cenario.js").ContextoCenario} contexto
 */
export function criarFugaPalacio(fisica, { renderer, efeitos: efeitosMundo }) {
  const grupo = new THREE.Group();
  grupo.name = "fuga-palacio";
  const disposaveis = [];
  const sintetizador = efeitosMundo?.sintetizador ?? null;
  const recursos = criarMateriaisFuga();
  const m = recursos.materiais;
  const col = criarColisoes();

  const secoes = [];
  const montar = (id, semente, fn, chao = 0) => {
    const g = new THREE.Group();
    g.name = `fuga:${id}`;
    grupo.add(g);
    const c = criarContexto({ id, m, col, grupo: g, semente, chao });
    const resultado = fn(c, disposaveis);
    finalizarContexto(c, disposaveis);
    secoes.push(c);
    return resultado;
  };
  montar("telhados", 11, montarTelhados);
  montar("escadaria", 22, montarEscadaria);
  montar("andaimes", 33, montarAndaimes);
  const sala = montar("antessala", 44, montarAntessala, ANTESSALA.piso);
  const colisores = col.registrar(fisica);

  const ceu = criarCeu({ grupo, renderer });
  const cidade = criarCidadeFundo({ grupo, m });
  const ambiente = criarAmbienteFuga({ grupo, reflexo: ceu.reflexo });
  const chamas = secoes.flatMap((c) => c.chamas);
  const efeitos = criarEfeitosFuga({ grupo, panos: secoes.flatMap((c) => c.panos), chamas, feixes: secoes.flatMap((c) => c.feixes) });

  const luzes = criarPoolLuzes({ grupo });
  const corFogo = new THREE.Color(0xffa050);
  for (const [x, y, z] of chamas) luzes.adicionar({ posicao: new THREE.Vector3(x, y + 0.5, z), cor: corFogo, intensidade: 8, alcance: 9, tremula: 0.2 });

  const plataformas = criarPlataformasFuga({ fisica, m, grupo, sintetizador });
  const progresso = criarProgressoFuga({ aoRetornar: () => plataformas.reiniciar() });
  const audio = criarAudioFuga({ sintetizador });
  progresso.pontos.ouvir("checkpoint", () => audio.checkpoint());
  progresso.pontos.ouvir("chegada", () => audio.chegada());
  progresso.pontos.estadosPlataformas = plataformas.estados;
  const depuracao = criarDepuracaoFuga({ grupo });
  const sombra = criarSombraContato(fisica, grupo);

  const pontoInicial = new THREE.Vector3(...PONTO_INICIAL);
  ambiente.seguirSombra(pontoInicial);
  cidade.sincronizarVista(pontoInicial);
  let sonda = null;
  const quadroAudio = { altura: 0, sala: 0, fogo: 0 };

  function atualizar(dt, quadro) {
    const foco = quadro.foco;
    const observador = quadro.camera?.position ?? foco;
    progresso.atualizar(foco);
    plataformas.atualizar(dt, foco);
    ceu.atualizar(dt);
    ambiente.definirZona(secaoEm(foco.x, foco.z).zona);
    ambiente.atualizar(dt, renderer);
    const pesoSala = ambiente.pesoSala;
    efeitos.atualizar(dt, observador, pesoSala);
    luzes.atualizar(dt, observador);
    sombra.atualizar(foco);

    if (!sonda && grupo.parent && foco.z < ANTESSALA.centro[1] + ANTESSALA.raio + 20) {
      sala.piso.malha.visible = false;
      sombra.malha.visible = false;
      efeitos.definirVisivel(false);
      ambiente.seguirSombra(sala.sonda);
      sonda = capturarSonda(renderer, grupo.parent, sala.sonda);
      sala.piso.definirReflexo(sonda.texture);
      sala.piso.malha.visible = true;
      efeitos.definirVisivel(true);
      ambiente.seguirSombra(foco);
    }

    let perto = Infinity;
    for (const c of chamas) perto = Math.min(perto, Math.hypot(c[0] - foco.x, c[1] - foco.y, c[2] - foco.z));
    quadroAudio.altura = foco.y;
    quadroAudio.sala = pesoSala;
    quadroAudio.fogo = Math.max(0, 1 - perto / 10);
    audio.atualizar(dt, quadroAudio);
  }

  function liberar() {
    grupo.removeFromParent();
    for (const c of colisores) fisica.removerColisor(c);
    for (const s of [plataformas, efeitos, luzes, audio, depuracao, sombra, ambiente, cidade, ceu]) s.liberar();
    sonda?.dispose();
    for (const d of disposaveis) d.dispose();
    recursos.liberar();
  }

  return {
    grupo,
    ambiente: ambiente.configuracao,
    pontoInicial,
    rumoInicial: RUMO_INICIAL,
    pontos: progresso.pontos,
    pulo: PULO_PRINCESA,
    permiteBorda,
    pontoRenascer: { posicao: pontoInicial.clone(), rumo: RUMO_INICIAL },
    checkpoint: progresso.checkpoint,
    arrastoChao: plataformas.arrastoChao,
    perigo: progresso.perigo,
    textoRenascer: "Voltando ao último ponto…",
    planta: criarPlantaFuga({ checkpointAtual: () => progresso.checkpointAtual }),
    atualizar,
    sincronizarVista(quadro) {
      cidade.sincronizarVista(quadro.camera?.position ?? quadro.foco);
    },
    definirDepuracao: depuracao.definir,
    seguirSombra: ambiente.seguirSombra,
    liberar,
  };
}
