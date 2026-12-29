import * as THREE from "three";
import { criarCameraMenu } from "../comum/camera-menu.js";
import { criarCeu } from "./fundo/ceu.js";
import { criarRio } from "./fundo/rio.js";
import { criarTerreno } from "./fundo/terreno.js";
import { ENQUADRAMENTO, QUADRO } from "./layout/enquadramento.js";
import { DIRECAO_SOL } from "./layout/layout-amanhecer.js";
import { criarAtmosfera } from "./materiais/atmosfera.js";
import { criarMateriais } from "./materiais/materiais.js";
import { criarLaje } from "./primeiro-plano/laje.js";
import { criarVegetacaoFrente } from "./primeiro-plano/vegetacao-frente.js";
import { criarEfeitos } from "./sistemas/efeitos.js";
import { criarIluminacao } from "./sistemas/iluminacao.js";
import { criarVegetacao } from "./vegetacao/vegetacao.js";

/**
 * Savana ao amanhecer vista de um mirante gramado, com o rio serpenteando na bruma.
 * @param {import("../registro-menus.js").ContextoMenu} contexto
 * @returns {Promise<import("../registro-menus.js").CenaMenu>}
 */
export async function criarSavanaAmanhecer({ renderer, qualidade, progresso }) {
  const cena = new THREE.Scene();
  cena.name = "savana-amanhecer";
  const cam = criarCameraMenu(QUADRO, { amplitude: 0.4, avanco: [1.5, 1.2, -12], perto: 0.2, longe: 3000 });
  const atmosfera = criarAtmosfera();

  await progresso(0.08, "Tecendo materiais…");
  const materiais = criarMateriais(atmosfera, qualidade);
  const { texturas } = materiais;

  await progresso(0.25, "Clareando o céu…");
  const ceu = criarCeu({ cena, renderer, atmosfera, texturas });
  const luz = criarIluminacao({ cena, qualidade, reflexo: ceu.reflexo });

  await progresso(0.35, "Abrindo o rio…");
  const terreno = criarTerreno({ cena, atmosfera, texturas, qualidade });
  const rio = criarRio({ cena, atmosfera, ceu, texturas, terreno: terreno.malha.geometry });

  await progresso(0.55, "Plantando a savana…");
  const vegetacao = criarVegetacao({ cena, atmosfera, materiais, qualidade });

  await progresso(0.8, "Erguendo o mirante…");
  const frente = new THREE.Group();
  frente.name = "savana-amanhecer:primeiro-plano";
  cena.add(frente);
  const moldura = new THREE.Group();
  frente.add(moldura);
  const laje = criarLaje({ grupo: moldura, materiais, qualidade });
  const touceiras = criarVegetacaoFrente({ grupo: frente, moldura, atmosfera, materiais, laje, qualidade });

  await progresso(0.9, "Espalhando a bruma…");
  const efeitos = criarEfeitos({ cena, atmosfera, texturas, qualidade });
  const tamanho = new THREE.Vector2();

  const partes = [efeitos, touceiras, laje, vegetacao, rio, terreno, luz, ceu, materiais];

  return {
    cena,
    camera: cam.camera,
    exposicao: 0.95,
    posProcesso: {
      sol: new THREE.Vector3(...DIRECAO_SOL),
      raios: { forca: 0.15, cor: 0xffc090, limiar: 1.8, alcance: 0.3 },
      bloom: { forca: 0.4, limiar: 1.5 },
      foco: { inicio: 300, fim: 1500, forca: 0.4 },
      grading: { vinheta: 0.3, saturacao: 1.12, contraste: 1.08, sombras: 0x84788a, luzes: 0x8a8078, grao: 0.012 },
    },
    redimensionar(aspecto) {
      cam.redimensionar(aspecto);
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
