import * as THREE from "three";
import { criarCampoInteracao } from "../../interacao/campo-interacao.js";
import { obterQualidade } from "../../menus/render/qualidade.js";
import { criarCeu } from "../../menus/savana-amanhecer/fundo/ceu.js";
import { criarTerreno } from "../../menus/savana-amanhecer/fundo/terreno.js";
import { criarAtmosfera } from "../../menus/savana-amanhecer/materiais/atmosfera.js";
import { criarMateriais } from "../../menus/savana-amanhecer/materiais/materiais.js";
import { criarEfeitos } from "../../menus/savana-amanhecer/sistemas/efeitos.js";
import { criarPoeiraPalacio, criarVegetacaoPalacio, geometriaSavanaPalacio } from "./fundo/savana-palacio.js";
import {
  AREA,
  DIRECAO_SOL,
  PODIO,
  PONTO_INICIAL,
  PORTAS,
  RUMO_INICIAL,
  centroPorta,
  dentroDaArea,
} from "./layout/layout-palacio.js";
import { montarPredioPalacio } from "./predio-palacio.js";
import { criarAudioPalacio } from "./sistemas/audio.js";
import { criarHudPalacio } from "./sistemas/hud-palacio.js";
import { criarMisterio } from "./sistemas/misterio.js";

const SOMBRA = { distancia: 110, meia: 42, mapa: 2048 };
const PALETA_POR = {
  ceuTopo: 0xc46a38,
  ceuMeio: 0xe09048,
  ceuHorizonte: 0xf0b45a,
  sol: 0xffc070,
  nuvemSombra: 0xa06038,
  nuvemLuz: 0xffc080,
  nevoaPerto: 0xb07848,
  nevoaMeio: 0xd09050,
  nevoaLonge: 0xe0a060,
};

function pintarPorDoSol(atmosfera, ceu) {
  atmosfera.uniformes.uDirSol.value.set(...DIRECAO_SOL).normalize();
  atmosfera.uniformes.uCorSol.value.set(PALETA_POR.sol);
  atmosfera.uniformes.uNevoaPerto.value.set(PALETA_POR.nevoaPerto);
  atmosfera.uniformes.uNevoaMeio.value.set(PALETA_POR.nevoaMeio);
  atmosfera.uniformes.uNevoaLonge.value.set(PALETA_POR.nevoaLonge);
  atmosfera.uniformes.uDensidade.value = 0.0021;
  if (!ceu) return;
  ceu.uniformes.uCeuTopo.value.set(PALETA_POR.ceuTopo);
  ceu.uniformes.uCeuMeio.value.set(PALETA_POR.ceuMeio);
  ceu.uniformes.uCeuHorizonte.value.set(PALETA_POR.ceuHorizonte);
  ceu.uniformes.uNuvemSombra.value.set(PALETA_POR.nuvemSombra);
  ceu.uniformes.uNuvemLuz.value.set(PALETA_POR.nuvemLuz);
}

function seguirSombraFabrica(sol, dirLuz) {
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
  return (alvo) => {
    p.copy(alvo).applyMatrix4(inversa);
    p.x = Math.round(p.x / texel) * texel;
    p.y = Math.round(p.y / texel) * texel;
    p.applyMatrix4(base);
    sol.target.position.copy(p);
    sol.position.copy(p).addScaledVector(dirLuz, SOMBRA.distancia);
  };
}

/**
 * Palácio egípcio na savana ao pôr do sol, com salas, mobiliário e um mistério leve.
 * @param {Awaited<ReturnType<typeof import("../../fisica-personagem.js").criarFisicaPersonagem>>} fisica
 * @param {import("../../cenario.js").ContextoCenario} contexto
 */
export function criarPalacioEgipcio(fisica, { renderer, efeitos, jogador }) {
  const grupo = new THREE.Group();
  grupo.name = "palacio-egipcio";
  const qualidade = { ...obterQualidade("media"), sombra: SOMBRA.mapa };
  const atmosfera = criarAtmosfera();
  pintarPorDoSol(atmosfera);
  const materiaisSavana = criarMateriais(atmosfera, qualidade);
  const ceu = criarCeu({ cena: grupo, renderer, atmosfera, texturas: materiaisSavana.texturas, semCostura: true });
  pintarPorDoSol(atmosfera, ceu);

  const dirLuz = new THREE.Vector3(...DIRECAO_SOL).normalize();
  const sol = new THREE.DirectionalLight(0xffd2a0, 2.7);
  sol.castShadow = true;
  sol.shadow.mapSize.set(SOMBRA.mapa, SOMBRA.mapa);
  const hemi = new THREE.HemisphereLight(0xffd0a0, 0x6a4428, 1.45);
  const fill = new THREE.DirectionalLight(0xffb070, 0.72);
  fill.position.set(-0.4, 0.5, -0.6);
  const lampadas = [
    [0, PODIO + 3.2, -39.4],
    [0, PODIO + 3.4, -29.2],
    [-14.2, PODIO + 3.0, -36.2],
    [-14.2, PODIO + 3.0, -26.8],
    [16.2, PODIO + 3.0, -15.0],
  ].map(([x, y, z]) => {
    const luz = new THREE.PointLight(0xffc078, 8, 14, 1.6);
    luz.position.set(x, y, z);
    return luz;
  });
  grupo.add(sol, sol.target, hemi, fill, ...lampadas);

  const terreno = criarTerreno({ cena: grupo, atmosfera, texturas: materiaisSavana.texturas, qualidade, geometria: geometriaSavanaPalacio() });
  terreno.malha.frustumCulled = false;
  const vegetacao = criarVegetacaoPalacio({ grupo, atmosfera, materiais: materiaisSavana });
  const efeitosSavana = criarEfeitos({ cena: grupo, atmosfera, texturas: materiaisSavana.texturas, qualidade });
  const poeira = criarPoeiraPalacio(grupo);

  const predio = montarPredioPalacio({ fisica, sol: DIRECAO_SOL });
  grupo.add(predio.grupo);

  const colisores = [];
  const borda = [
    [AREA.x0, AREA.z0, AREA.x1, AREA.z0],
    [AREA.x1, AREA.z0, AREA.x1, AREA.z1],
    [AREA.x1, AREA.z1, AREA.x0, AREA.z1],
    [AREA.x0, AREA.z1, AREA.x0, AREA.z0],
  ];
  for (const [x0, z0, x1, z1] of borda) {
    const mx = (x0 + x1) / 2;
    const mz = (z0 + z1) / 2;
    const dx = x1 - x0;
    const dz = z1 - z0;
    const d = Math.hypot(dx, dz);
    const q = new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP, Math.atan2(-dz, dx));
    colisores.push(fisica.adicionarCaixa({ x: mx, y: 3, z: mz }, { x: d / 2 + 1, y: 6, z: 1.2 }, { x: q.x, y: q.y, z: q.z, w: q.w }, { invisivel: true }));
  }
  for (const t of vegetacao.troncos) {
    if (!dentroDaArea(t.x, t.z, 1)) continue;
    colisores.push(fisica.adicionarCaixa({ x: t.x, y: 1.5, z: t.z }, { x: t.raio, y: 2.5, z: t.raio }));
  }

  const misterio = criarMisterio();
  const pai = renderer?.domElement?.parentElement ?? null;
  const hud = pai ? criarHudPalacio(pai) : null;
  hud?.definir(misterio.passo, misterio.total, misterio.objetivo);

  const portaDe = (id) => predio.portas.get(id);
  const abrirTranca = (chave, portaId) => {
    if (!misterio.trancaLivre(chave)) {
      hud?.avisar("A porta permanece selada.");
      return;
    }
    portaDe(portaId)?.abrir();
  };

  const itens = [
    {
      id: "mesa-trono",
      posicao: { x: 0, y: PODIO + 1, z: -16.4 },
      raio: 2.2,
      rotulo: "Ler a mesa de oferendas",
      interagir: () => {
        if (misterio.lerMesa()) hud?.avisar("A inscrição pede o selo real, guardado nos depósitos.");
        else hud?.avisar(misterio.aviso);
      },
    },
    {
      id: "selo-real",
      posicao: { x: 14.6, y: PODIO + 1, z: -18.8 },
      raio: 2.1,
      rotulo: "Pegar o selo real",
      disponivel: () => !misterio.feito.has("selo"),
      interagir: () => {
        if (misterio.pegarSelo()) hud?.avisar("O selo de ouro cabe na fechadura dos aposentos.");
        else hud?.avisar(misterio.aviso);
      },
    },
    {
      id: "estela-banho",
      posicao: { x: -14.2, y: PODIO + 1.1, z: -39.4 },
      raio: 2.2,
      rotulo: "Ler a estela",
      interagir: () => {
        if (misterio.lerEstela()) hud?.avisar("A estela manda acender a oferenda da capela.");
        else hud?.avisar(misterio.aviso);
      },
    },
    {
      id: "oferenda-capela",
      posicao: { x: 0, y: PODIO + 1, z: -30.6 },
      raio: 2.2,
      rotulo: "Fazer a oferenda",
      interagir: () => {
        if (misterio.ofertarCapela()) hud?.avisar("O santuário cede. O tesouro e o jardim se abrem.");
        else hud?.avisar(misterio.aviso);
      },
    },
    {
      id: "tesouro",
      posicao: { x: 0, y: PODIO + 1, z: -40.4 },
      raio: 2.4,
      rotulo: "Contemplar o tesouro",
      interagir: () => {
        if (misterio.entrarTesouro()) hud?.avisar("O ouro do palácio dorme em silêncio.");
        else hud?.avisar(misterio.aviso);
      },
    },
  ];

  for (const p of PORTAS.filter((d) => d.folhas)) {
    const c = centroPorta(p);
    itens.push({
      id: `porta-${p.id}`,
      posicao: { x: c.x, y: c.y + 1.1, z: c.z },
      raio: 2.3,
      rotulo: p.tranca ? "Abrir porta" : "Porta",
      disponivel: () => !portaDe(p.id)?.aberta,
      estado: () => (p.tranca && !misterio.trancaLivre(p.tranca) ? "trancada" : "livre"),
      interagir: () => {
        if (p.tranca && !misterio.trancaLivre(p.tranca)) {
          hud?.avisar("A porta permanece selada.");
          return;
        }
        if (p.id === "trono-antessala") misterio.abrirApartamentos();
        portaDe(p.id)?.abrir();
        hud?.avisar("A porta de madeira se abre.");
      },
    });
  }

  const interacao = criarCampoInteracao(itens);
  const audio = criarAudioPalacio({ sintetizador: efeitos?.sintetizador ?? null, predio });
  const seguirSombra = seguirSombraFabrica(sol, dirLuz);
  const pontoInicial = new THREE.Vector3(...PONTO_INICIAL);
  seguirSombra(pontoInicial);
  vegetacao.seguir(pontoInicial);
  terreno.referencia.copy(pontoInicial);

  if (renderer) {
    const cena = new THREE.Scene();
    cena.add(grupo);
    predio.capturarSonda(renderer, cena);
    cena.remove(grupo);
  }

  const tamanho = new THREE.Vector2();
  return {
    grupo,
    ambiente: {
      fundo: new THREE.Color(PALETA_POR.nevoaLonge),
      neblina: { tipo: "exponencial", cor: PALETA_POR.nevoaMeio, densidade: 0.0007 },
      exposicao: 0.98,
      reflexo: ceu.reflexo,
      intensidadeReflexo: 0.42,
      visao: { perto: 0.1, longe: 2200 },
      posProcesso: {
        bloom: { forca: 0.42, raio: 0.52, limiar: 1.45 },
        grading: { vinheta: 0.26, saturacao: 1.06, contraste: 1.04, sombras: 0x7a5a40, luzes: 0xe0b878, grao: 0.012 },
      },
    },
    pontoInicial,
    rumoInicial: RUMO_INICIAL,
    pontoRenascer: { posicao: pontoInicial.clone(), rumo: RUMO_INICIAL },
    perigo: (pes) => (pes.y < -4 || !dentroDaArea(pes.x, pes.z, -6) ? { dano: 0, motivo: "queda" } : null),
    textoRenascer: "Voltando ao dromos…",
    planta: predio.planta,
    interacao,
    permiteBorda: predio.permiteBorda,
    atualizar(dt, quadro) {
      atmosfera.atualizar(dt, false);
      renderer?.getDrawingBufferSize(tamanho);
      efeitosSavana.atualizar(dt, false, tamanho.y || 720);
      poeira.atualizar(dt, tamanho.y || 720);
      predio.atualizar(dt, quadro);
      audio.atualizar(dt, quadro.foco, jogador?.velocidade);
      hud?.definir(Math.min(misterio.passo, misterio.total), misterio.total, misterio.objetivo);
      hud?.atualizar(dt);
      if (misterio.trancaLivre("jardim")) {
        portaDe("patio-jardim")?.abrir();
        portaDe("passagem-jardim")?.abrir();
      }
      if (misterio.trancaLivre("capela")) portaDe("trono-capela")?.abrir();
      if (misterio.trancaLivre("tesouro")) portaDe("capela-tesouro")?.abrir();
    },
    sincronizarVista({ camera, foco }) {
      terreno.referencia.copy(camera.position);
      vegetacao.seguir(foco);
    },
    seguirSombra,
    liberar() {
      hud?.liberar();
      audio.liberar();
      poeira.liberar();
      vegetacao.liberar();
      efeitosSavana.liberar();
      terreno.liberar();
      materiaisSavana.liberar();
      ceu.liberar();
      predio.liberar();
      grupo.removeFromParent();
      for (const c of colisores) fisica.removerColisor(c);
    },
  };
}
