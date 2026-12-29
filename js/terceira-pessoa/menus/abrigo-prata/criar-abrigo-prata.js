import * as THREE from "three";
import { criarAbrigo } from "./abrigo/abrigo.js";
import { criarCeu } from "./fundo/ceu.js";
import { criarTerreno } from "./fundo/terreno.js";
import { DISTANCIA_FOCO } from "./layout/enquadramento.js";
import { criarAtmosfera } from "./materiais/atmosfera.js";
import { criarMateriais } from "./materiais/materiais.js";
import { carregarElenco } from "./personagens/criar-personagem.js";
import { criarCameraAbrigo } from "./sistemas/camera-abrigo.js";
import { criarEfeitos } from "./sistemas/efeitos.js";
import { criarElenco } from "./sistemas/elenco.js";
import { criarIluminacao } from "./sistemas/iluminacao.js";
import { perfilPara } from "./sistemas/perfil.js";
import { capturarSonda } from "./sistemas/sonda.js";
import { criarVegetacao } from "./vegetacao/vegetacao.js";

/**
 * Duas exploradoras de traje prateado na entrada de um abrigo de palha, ao lado da lavoura.
 * @param {import("../registro-menus.js").ContextoMenu} contexto
 * @returns {Promise<import("../registro-menus.js").CenaMenu>}
 */
export async function criarAbrigoPrata({ renderer, qualidade, progresso }) {
  const cena = new THREE.Scene();
  cena.name = "abrigo-prata";
  const perfil = perfilPara(qualidade);
  const cam = criarCameraAbrigo();
  const atmosfera = criarAtmosfera();

  // A escultura corre em paralelo enquanto o cenário é montado.
  const escultura = carregarElenco(perfil);
  escultura.catch(() => {});

  await progresso(0.1, "Erguendo o sol…");
  const ceu = criarCeu({ cena, renderer, atmosfera });
  const luz = criarIluminacao({ cena, qualidade, reflexo: ceu.reflexo });
  const materiais = criarMateriais(atmosfera, qualidade);

  await progresso(0.3, "Batendo o chão…");
  const terreno = criarTerreno({ cena, materiais, perfil });

  await progresso(0.4, "Trançando a palha…");
  const abrigo = criarAbrigo({ cena, materiais, perfil });

  await progresso(0.55, "Plantando a lavoura…");
  const vegetacao = criarVegetacao({ cena, materiais, qualidade, perfil });

  await progresso(0.65, "Polindo a prata…");
  const sonda = capturarSonda({ cena, renderer, perfil });
  const efeitos = criarEfeitos({ cena, atmosfera, perfil });

  await progresso(0.75, "Chamando as exploradoras…");
  const dados = await escultura;
  const elenco = criarElenco({ cena, dados, atmosfera, ruido: materiais.texturas.ruido, sonda: sonda.textura });

  const tamanho = new THREE.Vector2();
  const lente = { foco: DISTANCIA_FOCO, abertura: 0.004, maximo: 0.004, zona: 0.8 };
  const partes = [elenco, efeitos, sonda, vegetacao, abrigo, terreno, materiais, luz, ceu];

  return {
    cena,
    camera: cam.camera,
    exposicao: 1.0,
    posProcesso: {
      bloom: { forca: 0.18, limiar: 1.6 },
      lente,
      oclusao: { raio: 0.3, forca: 1.1 },
      grading: { vinheta: 0.3, saturacao: 0.95, contraste: 1.05, sombras: 0x7a7e86, luzes: 0x86827a, grao: 0.01 },
    },
    redimensionar: cam.redimensionar,
    atualizar(dt, quadro) {
      atmosfera.atualizar(dt, quadro.reduzido);
      cam.atualizar(dt, quadro);
      lente.foco = cam.foco;
      elenco.atualizar(dt, quadro);
      renderer.getDrawingBufferSize(tamanho);
      efeitos.atualizar(tamanho.y);
    },
    aoSelecionar(indice, tela) {
      cam.selecionar(indice, tela);
      elenco.selecionar(indice);
    },
    aoOcultar: cam.ocultar,
    aoIniciar() {
      elenco.iniciar();
      return cam.iniciar();
    },
    liberar() {
      for (const p of partes) p.liberar();
      cena.clear();
    },
  };
}
