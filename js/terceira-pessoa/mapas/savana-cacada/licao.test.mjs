import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import * as THREE from "three";
import { expressaoDe } from "../../../manequim-lowpoly/expressao/emocoes.js";
import { criarCameraLicao } from "./licao/camera-licao.js";
import { criarDiretorLicao, moverRelativo } from "./licao/diretor-licao.js";
import { FALA_EPILOGO, MARCAS_LICAO, ROTEIRO_LICAO } from "./licao/roteiro-licao.js";
import { BANDOS, chaoLivre } from "./layout-cacada.js";
import { ZEBRA, criarRebanho } from "./rebanho-zebras.js";

const SLOTS_FALA = ["falando", "falando-2", "falando-3", "discutindo", "discutindo-2", "gritando"];
const raiz = new URL("../../../../", import.meta.url);
const LONGE = { x: 1000, z: 1000, velocidade: 0, agachado: 0 };
const correr = (r, s, c = LONGE) => {
  for (let t = 0; t < s; t += 0.05) r.atualizar(0.05, c);
};

function avancarAteCaca(diretor) {
  let guarda = 0;
  while (diretor.cinematografica && guarda++ < 40) {
    if (diretor.fase === "andar") {
      diretor.passoAndar(0.016, diretor.destino, 0);
      continue;
    }
    if (diretor.fase === "segurar") {
      diretor.passoSegurar(3);
      continue;
    }
    if (diretor.fase === "aproximar") {
      diretor.marcarBrekkaNoPosto();
      continue;
    }
    diretor.avancarFala();
  }
}

test("marcas da lição ficam em chão livre", () => {
  for (const [nome, p] of Object.entries(MARCAS_LICAO)) {
    assert.ok(chaoLivre(p.x, p.z, 1.2), `${nome} bloqueada em ${p.x}, ${p.z}`);
  }
});

test("cada fala da lição pede emoção e texto para a boca", () => {
  for (const fala of [...ROTEIRO_LICAO.flatMap((bloco) => bloco.falas), ...FALA_EPILOGO]) {
    assert.ok(fala.texto.length > 8, fala.texto);
    assert.ok(expressaoDe(fala.emocao), fala.emocao);
  }
});

test("o roteiro usa só os clipes de fala carregados", () => {
  const clipes = new Set(SLOTS_FALA);
  for (const bloco of ROTEIRO_LICAO) {
    for (const fala of bloco.falas) assert.ok(clipes.has(fala.clipe), fala.clipe);
  }
  for (const fala of FALA_EPILOGO) assert.ok(clipes.has(fala.clipe), fala.clipe);
  for (const slot of SLOTS_FALA) {
    assert.ok(fs.existsSync(new URL(`assets/mixamo/fala-feminina/${slot}.fbx`, raiz)), slot);
  }
  const fonte = fs.readFileSync(new URL("js/terceira-pessoa/animacao/preparar-clipes.js", raiz), "utf8");
  for (const slot of SLOTS_FALA) assert.match(fonte, new RegExp(`"${slot}"`));
});

test("o diretor caminha, encontra, avista e libera a caça", () => {
  const diretor = criarDiretorLicao();
  assert.equal(diretor.estado, "caminhada");
  assert.equal(diretor.fase, "andar");
  assert.equal(diretor.camera, "abre");
  assert.equal(diretor.correndo, true);
  assert.equal(diretor.brekkaVisivel, false);
  avancarAteCaca(diretor);
  assert.equal(diretor.estado, "caca");
  assert.equal(diretor.cinematografica, false);
  assert.equal(diretor.camera, null);
  assert.match(diretor.dica, /Crouch/);
});

test("reiniciar a cena volta a caminhada e o plano de abertura", () => {
  const diretor = criarDiretorLicao();
  diretor.passoAndar(0.016, diretor.destino, 0);
  diretor.avancarFala();
  diretor.reiniciar();
  assert.equal(diretor.estado, "caminhada");
  assert.equal(diretor.fase, "andar");
  assert.equal(diretor.camera, "abre");
  assert.equal(diretor.brekkaVisivel, false);
  assert.equal(diretor.cinematografica, true);
});

test("pular a cena cai na caçada com as irmãs no posto", () => {
  const diretor = criarDiretorLicao();
  diretor.pular();
  assert.equal(diretor.estado, "caca");
  assert.equal(diretor.fase, "livre");
  const posto = diretor.postoCaca();
  assert.equal(posto.brika.x, MARCAS_LICAO.caca.x);
  assert.equal(posto.brekka.x, MARCAS_LICAO.brekka.x);
});

test("o abate abre o epílogo e depois a prática", () => {
  const diretor = criarDiretorLicao();
  diretor.pular();
  diretor.observarCaca({ zebra: { estado: "pastar", posicao: MARCAS_LICAO.zebra }, cacadas: 0, agachado: false });
  diretor.observarCaca({ zebra: { estado: "caida", posicao: MARCAS_LICAO.zebra }, cacadas: 1, agachado: false });
  assert.equal(diretor.estado, "epilogo");
  assert.equal(diretor.falaAtual().quem, "Brekka");
  diretor.avancarFala();
  assert.equal(diretor.estado, "pratica");
  assert.equal(diretor.cinematografica, false);
});

test("o roteiro alterna planos de corpo, rosto, ombro e lente longa", () => {
  const diretor = criarDiretorLicao();
  const planos = new Set();
  let guarda = 0;
  while (diretor.cinematografica && guarda++ < 40) {
    if (diretor.camera) planos.add(diretor.camera);
    if (diretor.fase === "andar") {
      diretor.passoAndar(0.016, diretor.destino, 0);
      continue;
    }
    if (diretor.fase === "segurar") {
      diretor.passoSegurar(3);
      continue;
    }
    if (diretor.fase === "aproximar") {
      diretor.marcarBrekkaNoPosto();
      continue;
    }
    diretor.avancarFala();
  }
  for (const plano of ["abre", "vista", "rosto", "corpo", "dois", "ombro", "ombro-inverso", "revelar", "encontrar", "longe"]) {
    assert.ok(planos.has(plano), plano);
  }
});

test("a abertura filma o horizonte, desce e só depois olha a Brika", () => {
  const cameraLicao = criarCameraLicao();
  const camera = new THREE.PerspectiveCamera(58, 1.6, 0.1, 240);
  const frente = new THREE.Vector3();
  const paraBrika = new THREE.Vector3();
  camera.position.set(-55, 3.2, -44);
  cameraLicao.definir("abre");
  const quadro = {
    brika: { x: -55, y: 1.1, z: -48 },
    brekka: { x: -72, y: 1.1, z: -112 },
    zebra: { x: -40, y: 1.1, z: -115 },
    rumoBrika: 0.4,
    rumoBrekka: 0,
  };
  const miraBrika = () => {
    camera.getWorldDirection(frente);
    paraBrika.set(quadro.brika.x - camera.position.x, quadro.brika.y + 1.1 - camera.position.y, quadro.brika.z - camera.position.z).normalize();
    return frente.dot(paraBrika);
  };
  cameraLicao.aplicar(0.016, camera, quadro);
  const alto = camera.position.y;
  const olharInicial = miraBrika();
  const anterior = camera.position.clone();
  const giroAnterior = camera.quaternion.clone();
  let salto = 0;
  let giro = 0;
  const passoSuave = () => {
    cameraLicao.aplicar(0.016, camera, quadro);
    salto = Math.max(salto, camera.position.distanceTo(anterior));
    giro = Math.max(giro, camera.quaternion.angleTo(giroAnterior));
    anterior.copy(camera.position);
    giroAnterior.copy(camera.quaternion);
  };
  for (let i = 0; i < 100; i += 1) passoSuave();
  const aindaAlta = camera.position.y;
  const olharHorizonte = miraBrika();
  for (let i = 0; i < 180; i += 1) passoSuave();
  const depoisDescida = camera.position.y;
  for (let i = 0; i < 180; i += 1) passoSuave();
  const baixo = camera.position.y;
  const olharFinal = miraBrika();
  assert.ok(alto > quadro.brika.y + 12, `altura inicial ${alto}`);
  assert.ok(olharInicial < 0.35, `abertura ainda mira a Brika: ${olharInicial}`);
  assert.ok(aindaAlta > quadro.brika.y + 12, `horizonte baixou cedo: ${aindaAlta}`);
  assert.ok(olharHorizonte < 0.45, `horizonte já olha a Brika: ${olharHorizonte}`);
  assert.ok(depoisDescida < aindaAlta - 5, `descida ${aindaAlta} -> ${depoisDescida}`);
  assert.ok(baixo < quadro.brika.y + 4.6, `altura final ${baixo}`);
  assert.ok(olharFinal > 0.78, `final não olha a Brika: ${olharFinal}`);
  assert.ok(salto < 0.22, `salto de posição ${salto}`);
  assert.ok(giro < 0.045, `salto de giro ${giro}`);
});

test("a corrida esconde a Brekka e a revelação mostra o plano baixo", () => {
  const diretor = criarDiretorLicao();
  diretor.passoAndar(0.016, diretor.destino, 0);
  assert.equal(diretor.fase, "falar");
  assert.equal(diretor.camera, "rosto");
  diretor.avancarFala();
  assert.equal(diretor.fase, "andar");
  assert.equal(diretor.camera, "vista");
  assert.equal(diretor.correndo, true);
  diretor.passoAndar(0.016, diretor.destino, 0);
  diretor.avancarFala();
  assert.equal(diretor.estado, "encontro");
  assert.equal(diretor.brekkaVisivel, true);
  assert.equal(diretor.camera, "revelar");
  diretor.passoAndar(0.016, diretor.destino, 0);
  assert.equal(diretor.fase, "segurar");
  assert.equal(diretor.camera, "revelar");
  diretor.passoSegurar(3);
  assert.equal(diretor.fase, "aproximar");
  assert.equal(diretor.camera, "encontrar");
  diretor.marcarBrekkaNoPosto();
  assert.equal(diretor.fase, "falar");
  assert.equal(diretor.falaAtual().quem, "Brekka");
});

test("o movimento roteirizado inverte o eixo da câmera orbital", () => {
  const saida = moverRelativo(0, 1, 0);
  assert.ok(Math.abs(saida.x) < 1e-6);
  assert.ok(saida.y < -0.9);
});

test("a caçada livre continua com os cinco bandos", () => {
  const r = criarRebanho();
  assert.equal(r.zebras.length, BANDOS.length * ZEBRA.porBando);
  assert.equal(r.bandos.length, BANDOS.length);
  assert.equal(r.ignorandoCacadora, false);
});

test("a lição tem uma zebra, ignora a caçadora na cena e renasce longe se fugir", () => {
  const r = criarRebanho({ licao: true, pontoLicao: MARCAS_LICAO.zebra });
  assert.equal(r.zebras.length, 1);
  assert.equal(r.bandos.length, 1);
  r.definirIgnorarCacadora(true);
  const z = r.zebras[0];
  correr(r, 1.2, { x: z.posicao.x + 4, z: z.posicao.z, velocidade: 4, agachado: 0 });
  assert.equal(z.estado, "pastar");
  r.definirIgnorarCacadora(false);
  const cacadora = { x: z.posicao.x + 3, z: z.posicao.z, velocidade: 4, agachado: 0 };
  correr(r, ZEBRA.tempoFuga + 0.4, cacadora);
  assert.notEqual(z.estado, "caida");
  assert.ok(Math.hypot(z.posicao.x - cacadora.x, z.posicao.z - cacadora.z) > 20);
});
