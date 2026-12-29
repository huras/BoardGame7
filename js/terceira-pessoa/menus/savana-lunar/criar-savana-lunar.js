import * as THREE from "three";
import { criarCameraMenu } from "../comum/camera-menu.js";
import { criarFauna } from "./fauna/fauna.js";
import { criarCeu } from "./fundo/ceu.js";
import { criarTerreno } from "./fundo/terreno.js";
import { ENQUADRAMENTO, QUADRO } from "./layout/enquadramento.js";
import { DIRECAO_LUA } from "./layout/layout-savana.js";
import { criarAtmosfera } from "./materiais/atmosfera.js";
import { criarMateriais } from "./materiais/materiais.js";
import { criarRochas } from "./primeiro-plano/rochas.js";
import { criarVegetacaoFrente } from "./primeiro-plano/vegetacao-frente.js";
import { criarEfeitos } from "./sistemas/efeitos.js";
import { criarIluminacao } from "./sistemas/iluminacao.js";
import { criarVegetacao } from "./vegetacao/vegetacao.js";

/**
 * Savana sob a lua cheia, vista rente ao capim entre duas rochas.
 * @param {import("../registro-menus.js").ContextoMenu} contexto
 * @returns {Promise<import("../registro-menus.js").CenaMenu>}
 */
export async function criarSavanaLunar({ renderer, qualidade, progresso }) {
  const cena = new THREE.Scene();
  cena.name = "savana-lunar";
  const cam = criarCameraMenu(QUADRO, { amplitude: 0.35, avanco: [0.6, 0.5, -8], perto: 0.2, longe: 2500 });
  const atmosfera = criarAtmosfera();

  await progresso(0.08, "Tecendo materiais…");
  const materiais = criarMateriais(atmosfera, qualidade);
  const { texturas } = materiais;

  await progresso(0.25, "Erguendo a lua…");
  const ceu = criarCeu({ cena, renderer, atmosfera, texturas });
  const luz = criarIluminacao({ cena, qualidade, reflexo: ceu.reflexo });

  await progresso(0.35, "Abrindo a planície…");
  const terreno = criarTerreno({ cena, atmosfera, texturas, qualidade });

  await progresso(0.5, "Plantando as acácias…");
  const vegetacao = criarVegetacao({ cena, atmosfera, materiais, qualidade });

  await progresso(0.7, "Acordando os animais…");
  const fauna = criarFauna({ cena, materiais });

  await progresso(0.8, "Espalhando as pedras…");
  const frente = new THREE.Group();
  frente.name = "savana-lunar:primeiro-plano";
  cena.add(frente);
  const moldura = new THREE.Group();
  frente.add(moldura);
  const rochas = criarRochas({ grupo: frente, moldura, materiais, qualidade });
  const moitas = criarVegetacaoFrente({ grupo: frente, moldura, materiais, qualidade });

  await progresso(0.9, "Soprando a brisa noturna…");
  const efeitos = criarEfeitos({ cena, atmosfera, texturas, qualidade });
  const tamanho = new THREE.Vector2();

  const partes = [efeitos, moitas, rochas, fauna, vegetacao, terreno, luz, ceu, materiais];

  return {
    cena,
    camera: cam.camera,
    exposicao: 1.2,
    posProcesso: {
      sol: new THREE.Vector3(...DIRECAO_LUA),
      raios: { forca: 0.12, cor: 0x9aa0ff, limiar: 1.2, alcance: 0.25 },
      bloom: { forca: 0.5, limiar: 1.1 },
      foco: { inicio: 150, fim: 900, forca: 0.35 },
      grading: { vinheta: 0.4, saturacao: 1.1, contraste: 1.08, sombras: 0x7a78a0, luzes: 0x808090, grao: 0.014 },
    },
    redimensionar(aspecto) {
      cam.redimensionar(aspecto);
      moldura.scale.x = Math.max(1, aspecto / ENQUADRAMENTO.aspecto);
    },
    atualizar(dt, quadro) {
      atmosfera.atualizar(dt, quadro.reduzido);
      cam.atualizar(dt, quadro);
      fauna.atualizar(dt, atmosfera.uniformes.uTempo.value);
      renderer.getDrawingBufferSize(tamanho);
      efeitos.atualizar(tamanho.y);
    },
    aoSelecionar: cam.selecionar,
    aoIniciar: cam.iniciar,
    liberar() {
      for (const p of partes) p.liberar();
      cena.clear();
    },
  };
}
