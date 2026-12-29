import * as THREE from "three";
import { criarCameraMenu } from "../comum/camera-menu.js";
import { criarCeu } from "./fundo/ceu.js";
import { criarPico } from "./fundo/pico.js";
import { criarRio } from "./fundo/rio.js";
import { criarTerreno } from "./fundo/terreno.js";
import { ENQUADRAMENTO, QUADRO } from "./layout/enquadramento.js";
import { DIRECAO_SOL } from "./layout/layout-vale.js";
import { ARVORE_SOLITARIA } from "./layout/primeiro-plano.js";
import { criarAtmosfera } from "./materiais/atmosfera.js";
import { criarMateriais } from "./materiais/materiais.js";
import { criarCapim } from "./primeiro-plano/capim.js";
import { criarPenhasco } from "./primeiro-plano/penhasco.js";
import { criarTroncos } from "./primeiro-plano/tronco.js";
import { criarVegetacaoFrente } from "./primeiro-plano/vegetacao-frente.js";
import { criarEfeitos } from "./sistemas/efeitos.js";
import { criarIluminacao } from "./sistemas/iluminacao.js";
import { criarFloresta } from "./vegetacao/floresta.js";

/**
 * Vale ao pôr do sol visto de um mirante, montado em etapas para a tela de carga respirar.
 * @param {import("../registro-menus.js").ContextoMenu} contexto
 * @returns {Promise<import("../registro-menus.js").CenaMenu>}
 */
export async function criarPorDoSol({ renderer, qualidade, progresso }) {
  const cena = new THREE.Scene();
  cena.name = "por-do-sol";
  const cam = criarCameraMenu(QUADRO);
  const atmosfera = criarAtmosfera();

  await progresso(0.08, "Tecendo materiais…");
  const materiais = criarMateriais(atmosfera, qualidade);
  const { texturas } = materiais;

  await progresso(0.25, "Acendendo o céu…");
  const ceu = criarCeu({ cena, renderer, atmosfera, ruido: texturas.ruido });
  const luz = criarIluminacao({ cena, qualidade, reflexo: ceu.reflexo });

  await progresso(0.35, "Escavando o vale…");
  const terreno = criarTerreno({ cena, atmosfera, texturas, qualidade });
  const rio = criarRio({ cena, atmosfera, ceu, texturas, terreno: terreno.malha.geometry });
  const pico = criarPico({ cena, materiais });

  await progresso(0.55, "Plantando a floresta…");
  const floresta = criarFloresta({
    cena,
    atmosfera,
    materiais,
    qualidade,
    dirLuz: luz.dirLuz,
    evitar: [{ x: ARVORE_SOLITARIA.x, z: ARVORE_SOLITARIA.z, raio: ARVORE_SOLITARIA.altura * 0.35, visao: 0.14 }],
  });

  await progresso(0.75, "Erguendo o mirante…");
  const frente = new THREE.Group();
  frente.name = "por-do-sol:primeiro-plano";
  cena.add(frente);
  const moldura = new THREE.Group();
  frente.add(moldura);
  const penhasco = criarPenhasco({ grupo: moldura, materiais, qualidade });
  const troncos = criarTroncos({ grupo: moldura, materiais, floresta });
  const capim = criarCapim({ grupo: frente, atmosfera, materiais, qualidade, dirLuz: luz.dirLuz });
  const vegetacao = criarVegetacaoFrente({ grupo: frente, moldura, atmosfera, floresta, qualidade, dirLuz: luz.dirLuz });

  await progresso(0.9, "Soprando o vento…");
  const efeitos = criarEfeitos({ cena, atmosfera, texturas, qualidade });
  const tamanho = new THREE.Vector2();

  const partes = [efeitos, vegetacao, capim, troncos, penhasco, floresta, pico, rio, terreno, luz, ceu, materiais];

  return {
    cena,
    camera: cam.camera,
    exposicao: 1.0,
    posProcesso: {
      sol: new THREE.Vector3(...DIRECAO_SOL),
      raios: { forca: 0.22, cor: 0xffa060, limiar: 1.4, alcance: 0.35 },
      bloom: { forca: 0.45, limiar: 1.5 },
      foco: { inicio: 500, fim: 2500, forca: 0.45 },
      grading: { vinheta: 0.35, saturacao: 1.08, contraste: 1.05, sombras: 0x8a6a78, luzes: 0x8a8070, grao: 0.012 },
    },
    redimensionar(aspecto) {
      cam.redimensionar(aspecto);
      // Em telas mais largas a moldura acompanha as bordas.
      moldura.scale.x = Math.max(1, aspecto / ENQUADRAMENTO.aspecto);
    },
    atualizar(dt, quadro) {
      atmosfera.atualizar(dt, quadro.reduzido);
      cam.atualizar(dt, quadro);
      renderer.getDrawingBufferSize(tamanho);
      efeitos.atualizar(dt, quadro.reduzido, tamanho.y);
    },
    aoSelecionar: cam.selecionar,
    aoIniciar: cam.iniciar,
    liberar() {
      for (const p of partes) p.liberar();
      cena.clear();
    },
  };
}
