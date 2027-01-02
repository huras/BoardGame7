import * as THREE from "three";
import { textoParaVisemas } from "../../../manequim-lowpoly/expressao/texto-para-visemas.js";
import { plantaDeCaixas } from "../../hud/minimapa/geometria-minimapa.js";
import { criarSorteio } from "../../menus/comum/ruido.js";
import { obterQualidade } from "../../menus/render/qualidade.js";
import { criarCeu } from "../../menus/savana-amanhecer/fundo/ceu.js";
import { criarRio } from "../../menus/savana-amanhecer/fundo/rio.js";
import { criarTerreno } from "../../menus/savana-amanhecer/fundo/terreno.js";
import { ALCANCE, NIVEL_AGUA } from "../../menus/savana-amanhecer/layout/layout-amanhecer.js";
import { criarAtmosfera } from "../../menus/savana-amanhecer/materiais/atmosfera.js";
import { criarMateriais } from "../../menus/savana-amanhecer/materiais/materiais.js";
import { PALETA } from "../../menus/savana-amanhecer/materiais/paleta.js";
import { criarEfeitos } from "../../menus/savana-amanhecer/sistemas/efeitos.js";
import { criarIluminacao } from "../../menus/savana-amanhecer/sistemas/iluminacao.js";
import { criarCampoZebras } from "./campo-zebras.js";
import { criarHudCacada } from "./hud-cacada.js";
import { AREA, PONTO_INICIAL, RUMO_INICIAL, bordaLeste, dentroDaArea } from "./layout-cacada.js";
import { criarAudioLicao } from "./licao/audio-licao.js";
import { criarCacadoraNpc } from "./licao/cacadora-npc.js";
import { criarCameraLicao } from "./licao/camera-licao.js";
import { criarDialogoLicao, neutralizarEntradaLicao } from "./licao/dialogo-licao.js";
import { criarDiretorLicao } from "./licao/diretor-licao.js";
import { criarHudLicao } from "./licao/hud-licao.js";
import { MARCAS_LICAO } from "./licao/roteiro-licao.js";
import { colidirSavana, geometriaSavana } from "./terreno-cacada.js";
import { criarVegetacaoCacada } from "./vegetacao-cacada.js";

const SOMBRA = { distancia: 100, meia: 36, mapa: 2048 };
/** Altura mínima da câmera sobre o rio, já que ela atravessa o limite invisível da margem. */
const FOLGA_CAMERA_AGUA = 0.3;
const REPOUSO_ROSTO = { Brika: "moleca", Brekka: "seria" };
const LETRAS_FALA = 48;
const diferencaRumo = (de, para) => Math.atan2(Math.sin(para - de), Math.cos(para - de));

/** Ajusta o ritmo dos visemas para a boca acompanhar a máquina de escrever. */
function ritmoDaFala(texto) {
  const duracao = textoParaVisemas(texto).duracao;
  const alvo = Math.max(0.7, texto.length / LETRAS_FALA);
  return Math.min(1.8, Math.max(0.35, duracao / alvo));
}

function modoLicao(contexto) {
  if (contexto?.opcoes?.cena === "licao") return true;
  if (typeof location === "undefined") return false;
  const url = new URLSearchParams(location.search);
  return url.get("mapa") === "savana-cacada" && url.get("cena") === "licao";
}

/** Pólen que envolve a jogadora, sem sair do lugar no mundo. */
function envolverPolen(polen) {
  const LADO = 28;
  const pos = polen.geometry.attributes.position;
  const s = criarSorteio(2203);
  const base = Array.from({ length: pos.count }, () => [s() * LADO, 0.3 + s() * 3.5, s() * LADO]);
  const volta = (v, c) => c + ((((v - c + LADO / 2) % LADO) + LADO) % LADO) - LADO / 2;
  return (foco) => {
    for (let i = 0; i < base.length; i += 1) {
      const b = base[i];
      pos.setXYZ(i, volta(b[0], foco.x), foco.y + b[1], volta(b[2], foco.z));
    }
    pos.needsUpdate = true;
  };
}

/** Bruma do rio num tamanho que funciona de perto. */
function ajustarBruma(bruma) {
  const m = new THREE.Matrix4();
  const p = new THREE.Vector3();
  for (let i = 0; i < bruma.count; i += 1) {
    bruma.getMatrixAt(i, m);
    p.setFromMatrixPosition(m);
    const naArea = dentroDaArea(p.x, p.z, -20);
    bruma.setMatrixAt(i, m.makeScale(naArea ? 0.001 : 90, naArea ? 0.001 : 9, 1).setPosition(p.x, 2.5, p.z));
  }
  bruma.instanceMatrix.needsUpdate = true;
}

/** Planta do mapa com o contorno real da margem. */
function plantaDaSavana() {
  const { x0, x1, z0, z1 } = AREA;
  const planta = plantaDeCaixas([{ tipo: "piso", centro: [(x0 + x1) / 2, 0, (z0 + z1) / 2], medidas: [x1 - x0, 1, z1 - z0] }], "Caçada de Zebras");
  planta.salas[0].contorno = [[x0, z1], ...bordaLeste(), [x0, z0]];
  return planta;
}

/**
 * Savana ao amanhecer aberta para explorar e caçar zebras.
 * @param {Awaited<ReturnType<typeof import("../../fisica-personagem.js").criarFisicaPersonagem>>} fisica
 * @param {import("../../cenario.js").ContextoCenario} contexto
 */
export function criarSavanaCacada(fisica, contexto) {
  const { renderer, jogador } = contexto;
  const licao = modoLicao(contexto);
  const grupo = new THREE.Group();
  grupo.name = "savana-cacada";
  const qualidade = { ...obterQualidade("media"), sombra: SOMBRA.mapa };
  const atmosfera = criarAtmosfera();
  const materiais = criarMateriais(atmosfera, qualidade);
  const { texturas } = materiais;
  const ceu = criarCeu({ cena: grupo, renderer, atmosfera, texturas, semCostura: true });
  const luz = criarIluminacao({ cena: grupo, qualidade, reflexo: ceu.reflexo });
  const terreno = criarTerreno({ cena: grupo, atmosfera, texturas, qualidade, geometria: geometriaSavana() });
  terreno.malha.frustumCulled = false;
  const rio = criarRio({ cena: grupo, atmosfera, ceu, texturas, terreno: terreno.malha.geometry });
  const vegetacao = criarVegetacaoCacada({ grupo, atmosfera, materiais });
  const efeitos = criarEfeitos({ cena: grupo, atmosfera, texturas, qualidade });
  ajustarBruma(efeitos.bruma);
  const seguirPolen = envolverPolen(efeitos.polen);
  const colisores = colidirSavana(fisica);

  const { sol, dirLuz } = luz;
  const cam = sol.shadow.camera;
  cam.left = cam.bottom = -SOMBRA.meia;
  cam.right = cam.top = SOMBRA.meia;
  cam.near = 1;
  cam.far = SOMBRA.distancia * 2;
  cam.updateProjectionMatrix();
  sol.shadow.normalBias = 0.03;
  const texel = (SOMBRA.meia * 2) / SOMBRA.mapa;
  const base = new THREE.Matrix4().lookAt(dirLuz, new THREE.Vector3(), new THREE.Vector3(0, 1, 0));
  const inversa = base.clone().invert();
  const p = new THREE.Vector3();
  function seguirSombra(alvo) {
    p.copy(alvo).applyMatrix4(inversa);
    p.x = Math.round(p.x / texel) * texel;
    p.y = Math.round(p.y / texel) * texel;
    p.applyMatrix4(base);
    sol.target.position.copy(p);
    sol.position.copy(p).addScaledVector(dirLuz, SOMBRA.distancia);
  }

  const zebras = criarCampoZebras({
    fisica,
    jogador,
    atmosfera,
    licao,
    pontoLicao: licao ? MARCAS_LICAO.zebra : null,
  });
  grupo.add(zebras.grupo);
  const pai = renderer?.domElement?.parentElement ?? null;
  const hud = pai ? criarHudCacada(pai, { licao }) : null;
  hud?.mostrar(!licao);

  const pontoInicial = new THREE.Vector3(...PONTO_INICIAL);
  const tamanho = new THREE.Vector2();
  const vista = new THREE.Vector3();

  let licaoCena = null;
  if (licao && pai && contexto.animacao) {
    zebras.rebanho.definirIgnorarCacadora(true);
    licaoCena = montarLicao({ grupo, pai, contexto, zebras, hud, jogador });
  }

  const sincronizarVista = ({ camera, foco }) => {
    licaoCena?.aplicarCamera(camera);
    camera.getWorldPosition(vista);
    if (vista.y < NIVEL_AGUA + FOLGA_CAMERA_AGUA) {
      camera.position.y += NIVEL_AGUA + FOLGA_CAMERA_AGUA - vista.y;
      camera.updateMatrixWorld();
      camera.getWorldPosition(vista);
    }
    terreno.referencia.copy(vista);
    vegetacao.seguir(foco);
  };
  terreno.referencia.copy(pontoInicial);
  vegetacao.seguir(pontoInicial);
  seguirSombra(pontoInicial);

  /** Sem névoa e com o detalhe do chão uniforme na foto do mapa. */
  function fotografarSavana() {
    const densidade = atmosfera.uniformes.uDensidade;
    const antes = densidade.value;
    const referencia = terreno.referencia.clone();
    const desfazer = vegetacao.semCapim();
    densidade.value = 0;
    terreno.referencia.set((AREA.x0 + AREA.x1) / 2, -30, (AREA.z0 + AREA.z1) / 2);
    return () => {
      densidade.value = antes;
      terreno.referencia.copy(referencia);
      desfazer();
    };
  }

  return {
    grupo,
    ambiente: {
      fundo: new THREE.Color(PALETA.nevoaLonge),
      neblina: { tipo: "exponencial", cor: PALETA.nevoaMeio, densidade: 0.0006 },
      exposicao: 0.95,
      reflexo: ceu.reflexo,
      intensidadeReflexo: 0.4,
      visao: { perto: 0.1, longe: ALCANCE },
      posProcesso: {
        bloom: { forca: 0.4, raio: 0.5, limiar: 1.5 },
        grading: { vinheta: 0.3, saturacao: 1.12, contraste: 1.08, sombras: 0x84788a, luzes: 0x8a8078, grao: 0.012 },
      },
    },
    pontoInicial,
    rumoInicial: RUMO_INICIAL,
    pontoRenascer: { posicao: pontoInicial.clone(), rumo: RUMO_INICIAL },
    perigo: (pes) => (pes.y < -4 || !dentroDaArea(pes.x, pes.z, -8) ? { dano: 0, motivo: "queda" } : null),
    textoRenascer: "Voltando à encosta…",
    planta: {
      ...plantaDaSavana(),
      captura: { modo: "aberto", ocultar: () => [efeitos.grupo], preparar: fotografarSavana },
      rotuloInimigas: "Zebras",
    },
    inimigos: zebras,
    capturarEntrada: licaoCena ? (dt, e) => licaoCena.capturarEntrada(dt, e) : null,
    atualizar(dt, quadro) {
      atmosfera.atualizar(dt, false);
      renderer.getDrawingBufferSize(tamanho);
      efeitos.atualizar(dt, false, tamanho.y);
      seguirPolen(quadro.foco);
      zebras.atualizar(dt);
      hud?.definir(zebras.cacadas);
      licaoCena?.atualizar(dt, quadro);
    },
    sincronizarVista,
    seguirSombra,
    liberar() {
      licaoCena?.liberar();
      hud?.liberar();
      zebras.liberar();
      for (const parte of [efeitos, vegetacao, rio, terreno, luz, ceu, materiais]) parte.liberar();
      grupo.removeFromParent();
      for (const c of colisores) fisica.removerColisor(c);
    },
  };
}

function montarLicao({ grupo, pai, contexto, zebras, hud, jogador }) {
  const diretor = criarDiretorLicao();
  const dialogo = criarDialogoLicao(pai);
  const cameraLicao = criarCameraLicao();
  const audio = criarAudioLicao({ sintetizador: contexto.efeitos?.sintetizador ?? null });
  const brekka = criarCacadoraNpc({
    grupo,
    animacao: contexto.animacao,
    posto: MARCAS_LICAO.vigia,
    rumo: diretor.rumoEncontro + Math.PI,
  });
  brekka.mostrar(false);
  let pulou = false;
  let dtCamera = 1 / 60;
  let jaCacou = false;
  let dicaCoach = "";
  let tempoCoach = 0;
  let olharCena = null;
  const olharNpc = new THREE.Vector3();
  const cabecaBrika = new THREE.Vector3();
  const cabecaBrekka = new THREE.Vector3();

  function corpoJogador() {
    return contexto.obterCorpoJogador?.() ?? null;
  }

  function rostoBrika() {
    return corpoJogador()?.personagem?.rosto ?? null;
  }

  function prepararRostoBrika() {
    const personagem = corpoJogador()?.personagem;
    if (!personagem?.rosto || personagem.rostoLicao) return;
    personagem.rostoLicao = true;
    personagem.rosto.definirSeguirCursor(false);
    const depois = personagem.depoisDaPose;
    personagem.depoisDaPose = (dt, contextoPose) => {
      depois(dt, { olharPara: olharCena ?? contextoPose.olharPara });
    };
  }

  /** Vira a Brika no lugar para o ponto, sem teleportar a cápsula. */
  function virarJogadorPara(alvo, dt, taxa = 7) {
    const controlador = corpoJogador()?.controlador;
    if (!controlador?.definirRumo) return;
    const p = jogador.posicao;
    const desejado = Math.atan2(alvo.x - p.x, alvo.z - p.z);
    const rumo = controlador.rumo + diferencaRumo(controlador.rumo, desejado) * (1 - Math.exp(-taxa * dt));
    controlador.definirRumo(rumo);
  }

  function pousarRostos() {
    const rosto = rostoBrika();
    rosto?.parar();
    rosto?.definirEmocao(REPOUSO_ROSTO.Brika);
    brekka.calar();
  }

  function dizerFala(fala) {
    const ritmo = ritmoDaFala(fala.texto);
    if (fala.quem === "Brika") {
      const rosto = rostoBrika();
      brekka.calar();
      rosto?.definirEmocao(fala.emocao ?? REPOUSO_ROSTO.Brika);
      rosto?.falar(fala.texto, { velocidade: ritmo });
    } else {
      const rosto = rostoBrika();
      rosto?.parar();
      rosto?.definirEmocao(REPOUSO_ROSTO.Brika);
      brekka.dizer(fala.texto, fala.emocao ?? REPOUSO_ROSTO.Brekka, ritmo);
    }
  }

  function manterBoca() {
    const fala = dialogo.fala;
    if (!fala) return;
    if (fala.quem === "Brika") {
      const rosto = rostoBrika();
      if (rosto && !rosto.estado?.fala?.falando) rosto.falar(fala.texto, { velocidade: ritmoDaFala(fala.texto) });
    } else if (!brekka.falando) {
      brekka.dizer(fala.texto, fala.emocao ?? REPOUSO_ROSTO.Brekka, ritmoDaFala(fala.texto));
    }
  }

  function soltarFalas() {
    corpoJogador()?.grafo.soltarEspecial();
    brekka.falar(null);
    pousarRostos();
  }

  function abrirFala() {
    const fala = diretor.falaAtual();
    if (!fala || dialogo.aberto) return;
    dialogo.abrir(fala, () => {
      soltarFalas();
      const proxima = diretor.avancarFala();
      if (!proxima && !diretor.cinematografica) entrarNaCaca({ teleportar: !jaCacou });
    });
    dizerFala(fala);
    if (fala.quem === "Brika") corpoJogador()?.grafo.tocarEspecial(fala.clipe, { repetir: true });
    else {
      corpoJogador()?.grafo.soltarEspecial();
      brekka.falar(fala.clipe);
    }
  }

  function entrarNaCaca({ teleportar = true } = {}) {
    soltarFalas();
    dialogo.fechar();
    cameraLicao.soltar();
    olharCena = null;
    rostoBrika()?.definirSeguirCursor(true);
    zebras.rebanho.definirIgnorarCacadora(false);
    hud?.mostrar(true);
    hudLicao.definirCena(false);
    if (teleportar) {
      const posto = diretor.postoCaca();
      contexto.levarJogador?.(posto.brika, posto.rumo);
      brekka.definirPosto(MARCAS_LICAO.brekka, diretor.rumoZebra);
    }
    jaCacou = true;
  }

  function pularCena() {
    if (!diretor.cinematografica) return;
    pulou = true;
    diretor.pular();
    entrarNaCaca();
  }

  function reiniciarCena() {
    dialogo.fechar();
    soltarFalas();
    diretor.reiniciar();
    cameraLicao.soltar();
    cameraLicao.definir(diretor.camera);
    olharCena = null;
    tempoCoach = 0;
    dicaCoach = "";
    jaCacou = false;
    pulou = false;
    zebras.rebanho.definirIgnorarCacadora(true);
    hud?.mostrar(false);
    hudLicao.definirCena(true);
    hudLicao.definirDica("");
    contexto.levarJogador?.(MARCAS_LICAO.inicio, RUMO_INICIAL);
    brekka.definirPosto(MARCAS_LICAO.vigia, diretor.rumoEncontro + Math.PI);
    brekka.mostrar(false);
    rostoBrika()?.definirSeguirCursor(false);
  }

  const hudLicao = criarHudLicao(pai, { aoPular: pularCena, aoReiniciar: reiniciarCena });
  hudLicao.definirCena(true);
  cameraLicao.definir(diretor.camera);

  return {
    capturarEntrada(dt, e) {
      if (!diretor.cinematografica) return false;
      if (dialogo.aberto) {
        dialogo.capturar(dt, e);
        neutralizarEntradaLicao(e);
        return true;
      }
      const mover = diretor.passoAndar(dt, jogador.posicao, contexto.obterGuinada?.() ?? 0);
      neutralizarEntradaLicao(e);
      if (diretor.fase === "andar") {
        e.mover.x = mover.x;
        e.mover.y = mover.y;
      }
      return true;
    },
    atualizar(dt, quadro) {
      dtCamera = dt;
      prepararRostoBrika();
      audio.atualizar(dt);
      diretor.passoSegurar(dt);
      cameraLicao.definir(diretor.camera);
      brekka.mostrar(diretor.brekkaVisivel || jaCacou);
      hudLicao.definirCena(diretor.cinematografica);
      hudLicao.definirDica(diretor.cinematografica ? "" : diretor.dica);

      const brika = jogador.posicao;
      olharNpc.set(brika.x, brika.y + 1.4, brika.z);
      brekka.pontoCabeca(cabecaBrekka);
      olharCena = diretor.cinematografica && diretor.brekkaVisivel ? cabecaBrekka : null;
      /* Na conversa as duas se encaram: a Brekka já vira o corpo, a Brika também. */
      if (diretor.cinematografica && diretor.brekkaVisivel && diretor.fase !== "andar") {
        virarJogadorPara(brekka.posicao, dt);
      } else if (diretor.estado === "epilogo") {
        virarJogadorPara(brekka.posicao, dt);
      }
      if (dialogo.aberto) manterBoca();
      if (tempoCoach > 0) {
        tempoCoach -= dt;
        if (tempoCoach <= 0) {
          brekka.falar(null);
          brekka.calar();
        }
      }
      if (diretor.estado === "caca" || diretor.estado === "pratica") {
        const zebra = zebras.rebanho.zebras[0];
        brekka.encarar(dt, zebra?.estado === "caida" ? brika : (zebra?.posicao ?? brika));
        diretor.observarCaca({ zebra, cacadas: zebras.cacadas, agachado: jogador.agachado });
        if (diretor.estado === "epilogo") {
          tempoCoach = 0;
          abrirFala();
        } else if (diretor.dica && diretor.dica !== dicaCoach) {
          dicaCoach = diretor.dica;
          const clipe = zebra?.estado === "fugir" ? "gritando" : "falando";
          brekka.falar(clipe);
          brekka.dizer(diretor.dica, clipe === "gritando" ? "surpresa" : "determinada", ritmoDaFala(diretor.dica));
          tempoCoach = clipe === "gritando" ? 1.6 : 2.4;
        }
      } else if (diretor.estado === "epilogo") {
        brekka.encarar(dt, brika);
        abrirFala();
      } else {
        if (diretor.fase === "falar") abrirFala();
        else soltarFalas();
        if (diretor.fase === "aproximar" && diretor.destinoBrekka) {
          if (brekka.irPara(dt, diretor.destinoBrekka, brekka.velocidadeCorrer)) diretor.marcarBrekkaNoPosto();
        } else if (diretor.estado === "caminhada") brekka.encarar(dt, brika);
        else brekka.encarar(dt, brika);
      }

      brekka.animar(dt, { olharPara: diretor.estado === "caminhada" ? null : olharNpc });
      if (pulou) pulou = false;
    },
    aplicarCamera(camera) {
      if (!cameraLicao.ativa) return;
      const zebra = zebras.rebanho.zebras[0]?.posicao ?? MARCAS_LICAO.zebra;
      const cabecaJogador = corpoJogador()?.personagem?.articulacoes?.Head;
      if (cabecaJogador) cabecaJogador.getWorldPosition(cabecaBrika);
      else cabecaBrika.set(jogador.posicao.x, jogador.posicao.y + 1.32, jogador.posicao.z);
      brekka.pontoCabeca(cabecaBrekka);
      cameraLicao.aplicar(dtCamera, camera, {
        brika: jogador.posicao,
        brekka: brekka.posicao,
        zebra,
        rumoBrika: corpoJogador()?.controlador?.rumo ?? RUMO_INICIAL,
        rumoBrekka: brekka.rumo,
        quem: dialogo.fala?.quem ?? diretor.falaAtual()?.quem ?? "Brika",
        cabecaBrika,
        cabecaBrekka,
      });
    },
    liberar() {
      dialogo.liberar();
      hudLicao.liberar();
      audio.liberar();
      brekka.liberar();
    },
  };
}
