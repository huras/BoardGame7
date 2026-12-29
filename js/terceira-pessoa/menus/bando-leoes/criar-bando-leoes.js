import * as THREE from "three";
import { criarCeu } from "./fundo/ceu.js";
import { criarTerreno } from "./fundo/terreno.js";
import { DISTANCIA_FOCO } from "./layout/enquadramento.js";
import { BANDO } from "./layout/layout-bando.js";
import { carregarVariantes } from "./leoes/criar-leao.js";
import { criarAtmosfera } from "./materiais/atmosfera.js";
import { criarMateriais } from "./materiais/materiais.js";
import { criarHastes } from "./primeiro-plano/hastes.js";
import { criarBando } from "./sistemas/bando.js";
import { criarCameraBando } from "./sistemas/camera-bando.js";
import { criarEfeitos } from "./sistemas/efeitos.js";
import { criarIluminacao } from "./sistemas/iluminacao.js";
import { perfilPara } from "./sistemas/perfil.js";
import { criarVegetacao } from "./vegetacao/vegetacao.js";

/**
 * Um leão entre duas leoas no capim dourado, fotografado com teleobjetiva em contraluz.
 * @param {import("../registro-menus.js").ContextoMenu} contexto
 * @returns {Promise<import("../registro-menus.js").CenaMenu>}
 */
export async function criarBandoLeoes({ renderer, qualidade, progresso }) {
  const cena = new THREE.Scene();
  cena.name = "bando-leoes";
  const perfil = perfilPara(qualidade);
  const cam = criarCameraBando(BANDO[0].olhos);
  const atmosfera = criarAtmosfera();

  // A escultura corre em paralelo enquanto o cenário é montado.
  const escultura = carregarVariantes(perfil);
  escultura.catch(() => {});

  await progresso(0.1, "Baixando o sol…");
  const ceu = criarCeu({ cena, renderer, atmosfera });
  const luz = criarIluminacao({ cena, qualidade, reflexo: ceu.reflexo });
  const materiais = criarMateriais(atmosfera, qualidade, luz.uniformes);

  await progresso(0.25, "Abrindo o campo…");
  const terreno = criarTerreno({ cena, materiais });

  await progresso(0.35, "Secando o capim…");
  const vegetacao = criarVegetacao({ cena, materiais, qualidade, perfil });
  const hastes = criarHastes({ cena, materiais, qualidade, perfil });
  const efeitos = criarEfeitos({ cena, atmosfera, perfil });

  await progresso(0.5, "Esculpindo os leões…");
  const dados = await escultura;
  await progresso(0.85, "Penteando a juba…");
  const bando = criarBando({ cena, dados, atmosfera, perfil, ruido: materiais.texturas.ruido, luz: luz.uniformes });

  const tamanho = new THREE.Vector2();
  const lente = { foco: DISTANCIA_FOCO, abertura: 0.018, maximo: 0.012, zona: 0.4 };
  const partes = [bando, efeitos, hastes, vegetacao, terreno, materiais, luz, ceu];

  return {
    cena,
    camera: cam.camera,
    exposicao: 1.0,
    posProcesso: {
      bloom: { forca: 0.25, limiar: 1.3 },
      lente,
      oclusao: { raio: 0.25, forca: 1.2 },
      grading: { vinheta: 0.35, saturacao: 1.0, contraste: 1.06, sombras: 0x7c7a80, luzes: 0x8a8278, grao: 0.012 },
    },
    redimensionar(aspecto) {
      cam.redimensionar(aspecto);
      hastes.redimensionar(aspecto);
    },
    atualizar(dt, quadro) {
      atmosfera.atualizar(dt, quadro.reduzido);
      cam.atualizar(dt, quadro);
      lente.foco = cam.foco;
      bando.atualizar(dt, quadro);
      renderer.getDrawingBufferSize(tamanho);
      efeitos.atualizar(tamanho.y);
    },
    aoSelecionar(indice, tela) {
      cam.selecionar(indice, tela);
      bando.selecionar(indice);
    },
    aoOcultar: cam.ocultar,
    aoIniciar() {
      bando.iniciar();
      return cam.iniciar();
    },
    liberar() {
      for (const p of partes) p.liberar();
      cena.clear();
    },
  };
}
