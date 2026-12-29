import * as THREE from "three";
import { clone as clonarEsqueleto } from "three/examples/jsm/utils/SkeletonUtils.js";
import { criarRetargetMixamo, lerFonteMixamo } from "../manequim-lowpoly/retarget-mixamo.js";
import { agruparMalhas } from "./agrupar-malhas.js";
import { criarPoseCauda } from "./combate/cauda/pose-cauda.js";
import { criarPoseLanca } from "./combate/lanca/pose-lanca.js";
import { CORPOS } from "./corpos.js";
import { criarInventario } from "./inventario/inventario.js";

/** Além desta distância da câmera a vitrine para de animar. */
const ALCANCE = 40;
/** Amostras por segundo da espera gravada em cada corpo. */
const TAXA = 10;
/** Amostras gravadas por quadro enquanto a espera de um corpo é preparada. */
const AMOSTRAS_POR_QUADRO = 6;

function criarEtiqueta(texto, disposaveis) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext("2d");
  ctx.font = "700 56px 'Nunito Sans', sans-serif";
  const largura = Math.min(504, ctx.measureText(texto).width + 40);
  ctx.fillStyle = "rgba(20, 24, 32, 0.78)";
  ctx.beginPath();
  ctx.roundRect((512 - largura) / 2, 10, largura, 92, 20);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(texto, 256, 58, 470);
  const textura = new THREE.CanvasTexture(canvas);
  textura.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({ map: textura, depthWrite: false, toneMapped: false });
  disposaveis.push(textura, material);
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(1.1, (1.1 * 112) / 512, 1);
  return sprite;
}

/**
 * Um exemplar de cada corpo lado a lado, na animação de espera.
 * Os corpos são montados um por quadro para não travar a abertura do mapa. A espera é gravada
 * uma vez nas articulações de cada corpo e depois só reproduzida, sem refazer o retarget.
 * @param {{
 *   animacao: import("./inimigos/corpo/corpo-inimigo.js").AnimacaoCompartilhada,
 *   centro: [number, number, number],
 *   espaco: number,
 *   rumo: number,
 *   corpos?: string[],
 *   alturaEtiqueta?: number,
 * }} opcoes corpos: ids mostrados; sem eles, todos os do pátio de testes
 */
export function criarVitrineCorpos({ animacao, centro, espaco, rumo, corpos = null, alturaEtiqueta = 2.1 }) {
  const grupo = new THREE.Group();
  grupo.name = "vitrine-corpos";
  const disposaveis = [];
  const raizFonte = clonarEsqueleto(animacao.molde);
  const fonte = lerFonteMixamo(raizFonte);
  const mixer = new THREE.AnimationMixer(raizFonte);
  const clipe = animacao.analise.parada.clipe;
  const acao = mixer.clipAction(clipe);
  acao.play();
  const amostras = Math.max(2, Math.round(clipe.duration * TAXA));

  function fonteEm(i) {
    acao.time = (i / amostras) * clipe.duration;
    mixer.update(0);
    raizFonte.updateMatrixWorld(true);
  }

  const fila = corpos ? corpos.map((id) => CORPOS[id]) : Object.values(CORPOS).filter((c) => !c.foraDoPatio);
  const total = fila.length;
  const expostos = [];
  const meio = new THREE.Vector3(...centro);
  const lateral = new THREE.Vector3(Math.cos(rumo), 0, -Math.sin(rumo));
  const contexto = { olharPara: null };
  const poseCauda = { peso: 0, alvo: null, rumo, recuo: 0 };
  const qA = new THREE.Quaternion();
  const qB = new THREE.Quaternion();
  let proximo = 0;
  let tempo = 0;
  let liberada = false;

  const descartar = (personagem) => {
    for (const d of personagem.disposaveis) d.dispose();
  };

  function gravar(exposto) {
    const { retarget, juntas, quadril, giros, posicoes, gravadas } = exposto;
    fonteEm(gravadas);
    retarget.aplicar(false);
    juntas.forEach((no, k) => no.quaternion.toArray(giros, (gravadas * juntas.length + k) * 4));
    quadril.position.toArray(posicoes, gravadas * 3);
    exposto.gravadas += 1;
  }

  function primeiraPose({ juntas, quadril, giros, posicoes }) {
    juntas.forEach((no, k) => no.quaternion.fromArray(giros, k * 4));
    quadril.position.fromArray(posicoes, 0);
  }

  function reproduzir(exposto, fase) {
    const { juntas, quadril, giros, posicoes } = exposto;
    const x = fase * amostras;
    const a = Math.floor(x) % amostras;
    const b = (a + 1) % amostras;
    const t = x - Math.floor(x);
    const n = juntas.length;
    for (let k = 0; k < n; k += 1) {
      qA.fromArray(giros, (a * n + k) * 4);
      qB.fromArray(giros, (b * n + k) * 4);
      juntas[k].quaternion.slerpQuaternions(qA, qB, t);
    }
    const p = quadril.position;
    p.set(
      THREE.MathUtils.lerp(posicoes[a * 3], posicoes[b * 3], t),
      THREE.MathUtils.lerp(posicoes[a * 3 + 1], posicoes[b * 3 + 1], t),
      THREE.MathUtils.lerp(posicoes[a * 3 + 2], posicoes[b * 3 + 2], t),
    );
  }

  function expor(personagem, rotulo, indice) {
    if (liberada) {
      descartar(personagem);
      return;
    }
    const corpo = personagem.grupo;
    corpo.position.set(0, 0, 0);
    corpo.rotation.set(0, 0, 0);
    corpo.updateMatrixWorld(true);
    const retarget = criarRetargetMixamo(personagem, fonte, personagem.opcoesRetarget);
    const cauda = personagem.cauda ? criarPoseCauda(personagem.cauda, corpo) : null;
    const lanca = personagem.lanca ? criarPoseLanca(personagem.lanca, personagem) : null;
    personagem.braco?.definirForma("canhao", 0);
    criarInventario(personagem.pecas);
    corpo.position.copy(meio).addScaledVector(lateral, (indice - (total - 1) / 2) * espaco);
    corpo.rotation.y = rumo;
    grupo.add(corpo);
    corpo.updateMatrixWorld(true);

    const etiqueta = criarEtiqueta(rotulo, disposaveis);
    etiqueta.position.copy(corpo.position);
    etiqueta.position.y += alturaEtiqueta;
    grupo.add(etiqueta);

    const juntas = Object.entries(personagem.articulacoes)
      .filter(([nome]) => fonte.ossos.has(nome))
      .map(([, no]) => no);
    const exposto = {
      personagem,
      retarget,
      cauda,
      lanca,
      juntas,
      quadril: personagem.articulacoes.Hips,
      giros: new Float32Array(amostras * juntas.length * 4),
      posicoes: new Float32Array(amostras * 3),
      gravadas: 0,
      desvio: (indice * 0.37) % 1,
    };
    gravar(exposto);
    corpo.updateMatrixWorld(true);
    cauda?.atualizar(1 / 60, poseCauda);
    lanca?.atualizar(1 / 60);
    // Cabelo e rosto assentam na primeira pose e seguem o corpo a partir dela.
    for (let i = 0; i < 30; i += 1) {
      personagem.antesDaPose();
      personagem.depoisDaPose(1 / 30, contexto);
    }
    personagem.antesDaPose();
    primeiraPose(exposto);
    personagem.pega?.aplicar();
    lanca?.atualizar(1 / 60);
    agruparMalhas(corpo, disposaveis);
    expostos.push(exposto);
  }

  function montarProximo() {
    if (proximo >= total) return;
    const indice = proximo;
    proximo += 1;
    const { rotulo, criar } = fila[indice];
    Promise.resolve()
      .then(criar)
      .then((personagem) => expor(personagem, rotulo, indice))
      .catch((erro) => console.error(erro));
  }

  return {
    grupo,
    atualizar(dt, { camera }) {
      montarProximo();
      const pendente = expostos.find((e) => e.gravadas < amostras);
      if (pendente) {
        for (let i = 0; i < AMOSTRAS_POR_QUADRO && pendente.gravadas < amostras; i += 1) gravar(pendente);
        if (pendente.gravadas < amostras) primeiraPose(pendente);
        pendente.personagem.pega?.aplicar();
        pendente.lanca?.atualizar(0);
      }
      if (camera.position.distanceTo(meio) > ALCANCE) return;
      tempo += dt;
      const fase = tempo / clipe.duration;
      for (const exposto of expostos) {
        if (exposto.gravadas === amostras) reproduzir(exposto, (fase + exposto.desvio) % 1);
        exposto.personagem.pega?.aplicar();
        exposto.cauda?.atualizar(dt, poseCauda);
        exposto.lanca?.atualizar(dt);
      }
    },
    liberar() {
      liberada = true;
      mixer.stopAllAction();
      mixer.uncacheRoot(raizFonte);
      for (const { personagem } of expostos) descartar(personagem);
      for (const d of disposaveis) d.dispose();
      grupo.removeFromParent();
    },
  };
}
