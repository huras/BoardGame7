import * as THREE from "three";
import { plantaDeCaixas } from "../../hud/minimapa/geometria-minimapa.js";
import { criarSorteio } from "../../menus/comum/ruido.js";
import { obterQualidade } from "../../menus/render/qualidade.js";
import { criarCeu } from "../../menus/savana-amanhecer/fundo/ceu.js";
import { criarRio } from "../../menus/savana-amanhecer/fundo/rio.js";
import { criarTerreno } from "../../menus/savana-amanhecer/fundo/terreno.js";
import { ALCANCE } from "../../menus/savana-amanhecer/layout/layout-amanhecer.js";
import { criarAtmosfera } from "../../menus/savana-amanhecer/materiais/atmosfera.js";
import { criarMateriais } from "../../menus/savana-amanhecer/materiais/materiais.js";
import { PALETA } from "../../menus/savana-amanhecer/materiais/paleta.js";
import { criarEfeitos } from "../../menus/savana-amanhecer/sistemas/efeitos.js";
import { criarIluminacao } from "../../menus/savana-amanhecer/sistemas/iluminacao.js";
import { criarCampoZebras } from "./campo-zebras.js";
import { criarHudCacada } from "./hud-cacada.js";
import { AREA, PONTO_INICIAL, RUMO_INICIAL, bordaLeste, dentroDaArea } from "./layout-cacada.js";
import { colidirSavana, geometriaSavana } from "./terreno-cacada.js";
import { criarVegetacaoCacada } from "./vegetacao-cacada.js";

const SOMBRA = { distancia: 100, meia: 36, mapa: 2048 };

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
export function criarSavanaCacada(fisica, { renderer, jogador }) {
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

  const zebras = criarCampoZebras({ fisica, jogador, atmosfera });
  grupo.add(zebras.grupo);
  const pai = renderer?.domElement?.parentElement ?? null;
  const hud = pai ? criarHudCacada(pai) : null;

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

  const pontoInicial = new THREE.Vector3(...PONTO_INICIAL);
  const tamanho = new THREE.Vector2();
  const vista = new THREE.Vector3();
  const sincronizarVista = ({ camera, foco }) => {
    camera.getWorldPosition(vista);
    terreno.referencia.copy(vista);
    vegetacao.seguir(foco);
  };
  terreno.referencia.copy(pontoInicial);
  vegetacao.seguir(pontoInicial);
  seguirSombra(pontoInicial);

  return {
    grupo,
    ambiente: {
      fundo: new THREE.Color(PALETA.nevoaLonge),
      /* A savana e as zebras têm névoa própria; esta vale para a jogadora. */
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
    atualizar(dt, quadro) {
      atmosfera.atualizar(dt, false);
      renderer.getDrawingBufferSize(tamanho);
      efeitos.atualizar(dt, false, tamanho.y);
      seguirPolen(quadro.foco);
      zebras.atualizar(dt);
      hud?.definir(zebras.cacadas);
    },
    sincronizarVista,
    seguirSombra,
    liberar() {
      hud?.liberar();
      zebras.liberar();
      for (const parte of [efeitos, vegetacao, rio, terreno, luz, ceu, materiais]) parte.liberar();
      grupo.removeFromParent();
      for (const c of colisores) fisica.removerColisor(c);
    },
  };
}
