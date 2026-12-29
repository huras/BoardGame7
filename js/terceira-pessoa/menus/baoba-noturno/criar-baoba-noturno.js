import * as THREE from "three";
import { criarCameraMenu } from "../comum/camera-menu.js";
import { criarAldeia } from "./aldeia/aldeia.js";
import { criarFogo } from "./aldeia/fogo.js";
import { criarCeu } from "./fundo/ceu.js";
import { criarTerreno } from "./fundo/terreno.js";
import { QUADRO } from "./layout/enquadramento.js";
import { DIRECAO_LUA } from "./layout/layout-baoba.js";
import { criarAtmosfera } from "./materiais/atmosfera.js";
import { criarMateriais } from "./materiais/materiais.js";
import { criarRochas } from "./primeiro-plano/rochas.js";
import { criarEfeitos } from "./sistemas/efeitos.js";
import { criarIluminacao } from "./sistemas/iluminacao.js";
import { criarVegetacao } from "./vegetacao/vegetacao.js";

/**
 * Baobá sob a lua cheia e a Via Láctea, com uma aldeia primitiva acesa ao fundo.
 * @param {import("../registro-menus.js").ContextoMenu} contexto
 * @returns {Promise<import("../registro-menus.js").CenaMenu>}
 */
export async function criarBaobaNoturno({ renderer, qualidade, progresso }) {
  const cena = new THREE.Scene();
  cena.name = "baoba-noturno";
  const cam = criarCameraMenu(QUADRO, { amplitude: 0.5, avanco: [1.5, 0.8, -14], perto: 0.3, longe: 6000 });
  const atmosfera = criarAtmosfera();

  await progresso(0.08, "Tecendo materiais…");
  const materiais = criarMateriais(atmosfera, qualidade);
  const { texturas } = materiais;

  await progresso(0.25, "Acendendo as estrelas…");
  const ceu = criarCeu({ cena, renderer, atmosfera, texturas });
  const luz = criarIluminacao({ cena, qualidade, reflexo: ceu.reflexo });

  await progresso(0.35, "Abrindo a planície…");
  const terreno = criarTerreno({ cena, atmosfera, texturas, qualidade });

  await progresso(0.5, "Erguendo o baobá…");
  const vegetacao = criarVegetacao({ cena, atmosfera, materiais, qualidade });

  await progresso(0.7, "Construindo a aldeia…");
  const aldeia = criarAldeia({ cena, atmosfera, materiais, qualidade });
  const fogo = criarFogo({ cena, atmosfera, texturas, tochas: aldeia.tochas });

  await progresso(0.85, "Espalhando as pedras…");
  const rochas = criarRochas({ cena, materiais, qualidade });

  await progresso(0.92, "Soprando a brisa noturna…");
  const efeitos = criarEfeitos({ cena, atmosfera, texturas, qualidade });
  const tamanho = new THREE.Vector2();

  const partes = [efeitos, rochas, fogo, aldeia, vegetacao, terreno, luz, ceu, materiais];

  return {
    cena,
    camera: cam.camera,
    exposicao: 1.2,
    posProcesso: {
      sol: new THREE.Vector3(...DIRECAO_LUA),
      raios: { forca: 0.1, cor: 0xa0b0ff, limiar: 1.2, alcance: 0.25 },
      bloom: { forca: 0.55, limiar: 1.0 },
      foco: { inicio: 600, fim: 3000, forca: 0.3 },
      grading: { vinheta: 0.4, saturacao: 1.1, contraste: 1.08, sombras: 0x7880a0, luzes: 0x848088, grao: 0.014 },
    },
    redimensionar: cam.redimensionar,
    atualizar(dt, quadro) {
      atmosfera.atualizar(dt, quadro.reduzido);
      cam.atualizar(dt, quadro);
      renderer.getDrawingBufferSize(tamanho);
      efeitos.atualizar(tamanho.y);
      fogo.atualizar(tamanho.y);
    },
    aoSelecionar: cam.selecionar,
    aoIniciar: cam.iniciar,
    liberar() {
      for (const p of partes) p.liberar();
      cena.clear();
    },
  };
}
