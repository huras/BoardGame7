import * as THREE from "three";
import { criarTexturaProvisoria } from "../../tabuleiro-aneis/render/textura-provisoria.js";
import { limitesDoMundo, posicaoMundoDaCasa } from "../nucleo/grade-deslocada.js";

const ALTURA_BASE = 0.22;
const MARGEM_IMAGEM = 0.98;
/** No hover a imagem encolhe um pouco e a moldura sólida da base fica visível. */
const MARGEM_IMAGEM_DESTAQUE = 0.78;
const ELEVACAO_SELECIONADA = 0.3;
const RIGIDEZ_MOLA = 14;
const PROFUNDIDADE_ENTRADA = 3;
const ENTRADA_DURACAO_S = 0.9;
const ENTRADA_ATRASO_TOTAL_S = 1.1;
/** Pisca da cor sólida no hover: ciclos por segundo e faixa de brilho. */
const PISCA_HZ = 2.2;
const PISCA_MIN = 0.75;
const PISCA_MAX = 1.55;
const COR_BASE_REPOUSO = 0.55;

const BRANCO = new THREE.Color(0xffffff);

function suavizarSaida(t) {
  return 1 - (1 - t) ** 3;
}

/**
 * Monta o mapa 3D com instâncias: uma malha instanciada por imagem (as faces
 * superiores) e uma única para as bases. 1024 casas viram cerca de 40 draw calls.
 *
 * `texturas` mapeia id da imagem -> { ok, textura }; as texturas carregadas
 * pertencem a quem chama. `destruir` remove tudo o que foi criado aqui.
 */
export function montarMapa3d(cena, { grade, catalogo, biomaPorCasa, variante, texturas }) {
  const raiz = new THREE.Group();
  const descartaveis = [];
  const { total } = grade;

  const geometriaBase = new THREE.BoxGeometry(1, 1, 1);
  const geometriaTopo = new THREE.PlaneGeometry(MARGEM_IMAGEM, MARGEM_IMAGEM).rotateX(
    -Math.PI / 2
  );
  descartaveis.push(geometriaBase, geometriaTopo);

  // Dados por casa
  const posicoes = new Float32Array(total * 2);
  const alturaBase = new Float32Array(total);
  const elevacao = new Float32Array(total);
  const elevacaoAlvo = new Float32Array(total);
  const grupoDoTopo = new Array(total);
  const indiceNoTopo = new Int32Array(total);
  /** Cor sólida do bioma (RGB 0–1), usada no piscar do hover. */
  const corSolida = new Float32Array(total * 3);

  const materialBase = new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0.1 });
  const bases = new THREE.InstancedMesh(geometriaBase, materialBase, total);
  descartaveis.push(materialBase, bases);

  // Agrupa as casas pela imagem do topo (ou pela textura provisória do bioma)
  const grupos = new Map();
  const provisorias = new Map();
  for (let casa = 0; casa < total; casa += 1) {
    const bioma = catalogo.get(biomaPorCasa[casa]);
    const { x, z } = posicaoMundoDaCasa(grade, casa);
    posicoes[casa * 2] = x;
    posicoes[casa * 2 + 1] = z;
    alturaBase[casa] = ALTURA_BASE + bioma.relevo;

    const imagem = variante[casa] >= 0 ? bioma.imagens[variante[casa]] : null;
    const resultado = imagem ? texturas.get(imagem.id) : null;
    let chave;
    let textura;
    if (resultado?.ok) {
      chave = imagem.id;
      textura = resultado.textura;
    } else {
      chave = `provisorio:${bioma.id}`;
      if (!provisorias.has(chave)) provisorias.set(chave, criarTexturaProvisoria(bioma));
      textura = provisorias.get(chave);
    }
    if (!grupos.has(chave)) grupos.set(chave, { textura, casas: [] });
    grupos.get(chave).casas.push(casa);
  }

  const malhasTopo = [];
  for (const { textura, casas } of grupos.values()) {
    const material = new THREE.MeshStandardMaterial({
      map: textura,
      roughness: 0.6,
      metalness: 0.02,
    });
    const malha = new THREE.InstancedMesh(geometriaTopo, material, casas.length);
    casas.forEach((casa, indice) => {
      grupoDoTopo[casa] = malha;
      indiceNoTopo[casa] = indice;
      malha.setColorAt(indice, BRANCO);
    });
    malha.frustumCulled = false;
    raiz.add(malha);
    malhasTopo.push(malha);
    descartaveis.push(material, malha);
  }

  const cor = new THREE.Color();
  for (let casa = 0; casa < total; casa += 1) {
    const bioma = catalogo.get(biomaPorCasa[casa]);
    cor.set(bioma.cor);
    corSolida[casa * 3] = cor.r;
    corSolida[casa * 3 + 1] = cor.g;
    corSolida[casa * 3 + 2] = cor.b;
    bases.setColorAt(casa, cor.multiplyScalar(COR_BASE_REPOUSO));
  }
  bases.frustumCulled = false;
  raiz.add(bases);

  // Placa escura sob o mapa: esconde o fundo nos recortes da borda deslocada
  const { metadeX, metadeZ } = limitesDoMundo(grade);
  const geometriaPlaca = new THREE.BoxGeometry(metadeX * 2 + 0.4, 0.2, metadeZ * 2 + 0.4);
  const materialPlaca = new THREE.MeshStandardMaterial({ color: 0x0a141c, roughness: 0.9 });
  const placa = new THREE.Mesh(geometriaPlaca, materialPlaca);
  placa.position.y = -0.1 - 0.01;
  raiz.add(placa);
  descartaveis.push(geometriaPlaca, materialPlaca);

  cena.add(raiz);

  // Reaproveitados em todas as atualizações de matriz (sem alocar por casa)
  const matriz = new THREE.Matrix4();
  const posicao = new THREE.Vector3();
  const escala = new THREE.Vector3();
  const rotacaoNula = new THREE.Quaternion();

  /**
   * `desnivel` soma à elevação (entrada e seleção).
   * Com `moldura`, a imagem encolhe e a cor sólida da base aparece em volta.
   */
  function aplicarCasa(casa, desnivel, moldura = false) {
    const x = posicoes[casa * 2];
    const z = posicoes[casa * 2 + 1];
    const altura = Math.max(0.02, alturaBase[casa] + desnivel);
    const margem = moldura ? MARGEM_IMAGEM_DESTAQUE / MARGEM_IMAGEM : 1;

    escala.set(1, altura, 1);
    posicao.set(x, altura / 2, z);
    bases.setMatrixAt(casa, matriz.compose(posicao, rotacaoNula, escala));

    escala.set(margem, 1, margem);
    posicao.set(x, altura + 0.002, z);
    grupoDoTopo[casa].setMatrixAt(
      indiceNoTopo[casa],
      matriz.compose(posicao, rotacaoNula, escala)
    );
  }

  function marcarMatrizes() {
    bases.instanceMatrix.needsUpdate = true;
    for (const malha of malhasTopo) malha.instanceMatrix.needsUpdate = true;
  }

  function pintarBase(casa, fator) {
    cor.setRGB(corSolida[casa * 3], corSolida[casa * 3 + 1], corSolida[casa * 3 + 2]);
    bases.setColorAt(casa, cor.multiplyScalar(fator));
    bases.instanceColor.needsUpdate = true;
  }

  // Estado da entrada: onda de subida do centro para as bordas
  const atrasoEntrada = new Float32Array(total);
  let entrada = null;
  {
    let maiorDistancia = 0;
    for (let casa = 0; casa < total; casa += 1) {
      atrasoEntrada[casa] = Math.hypot(posicoes[casa * 2], posicoes[casa * 2 + 1]);
      maiorDistancia = Math.max(maiorDistancia, atrasoEntrada[casa]);
    }
    for (let casa = 0; casa < total; casa += 1) {
      atrasoEntrada[casa] = (atrasoEntrada[casa] / maiorDistancia) * ENTRADA_ATRASO_TOTAL_S;
    }
  }

  function desnivelDaEntrada(casa) {
    if (!entrada) return 0;
    const t = Math.min(1, Math.max(0, (entrada.tempo - atrasoEntrada[casa]) / ENTRADA_DURACAO_S));
    return -PROFUNDIDADE_ENTRADA * (1 - suavizarSaida(t));
  }

  for (let casa = 0; casa < total; casa += 1) aplicarCasa(casa, 0);
  marcarMatrizes();

  // Destaque, foco e seleção: no máximo algumas casas mudam por vez
  let destaque = -1;
  let foco = -1;
  let selecionada = -1;
  let tempoPisca = 0;
  const emMovimento = new Set();

  function estaPiscando(casa) {
    return casa === destaque || casa === foco;
  }

  function pintar(casa) {
    const marcada = casa === selecionada;
    const piscando = estaPiscando(casa);
    // Hover/foco: moldura sólida piscando, imagem permanece; seleção ergue a casa
    elevacaoAlvo[casa] = marcada && !piscando ? ELEVACAO_SELECIONADA : 0;
    if (!piscando) pintarBase(casa, COR_BASE_REPOUSO);
    aplicarCasa(casa, elevacao[casa] + desnivelDaEntrada(casa), piscando);
    marcarMatrizes();
    emMovimento.add(casa);
  }

  function trocar(atual, novo, definir) {
    if (atual === novo) return;
    definir(novo);
    if (atual >= 0) pintar(atual);
    if (novo >= 0) pintar(novo);
  }

  function definirDestaque(casa) {
    trocar(destaque, casa, (valor) => {
      destaque = valor;
    });
  }

  function definirFoco(casa) {
    trocar(foco, casa, (valor) => {
      foco = valor;
    });
  }

  function definirSelecionada(casa) {
    trocar(selecionada, casa, (valor) => {
      selecionada = valor;
    });
  }

  /** Avança entrada, molas e o piscar do hover. Retorna true enquanto houver movimento. */
  function atualizar(dt) {
    let continuar = false;
    tempoPisca += dt;

    if (entrada) {
      entrada.tempo += dt;
      for (let casa = 0; casa < total; casa += 1) {
        aplicarCasa(
          casa,
          elevacao[casa] + desnivelDaEntrada(casa),
          estaPiscando(casa)
        );
      }
      marcarMatrizes();
      if (entrada.tempo >= ENTRADA_ATRASO_TOTAL_S + ENTRADA_DURACAO_S) {
        const { resolver } = entrada;
        entrada = null;
        resolver();
      }
      continuar = true;
    }

    if (emMovimento.size > 0) {
      const fator = 1 - Math.exp(-dt * RIGIDEZ_MOLA);
      for (const casa of emMovimento) {
        const diferenca = elevacaoAlvo[casa] - elevacao[casa];
        if (Math.abs(diferenca) > 0.002) {
          elevacao[casa] += diferenca * fator;
        } else {
          elevacao[casa] = elevacaoAlvo[casa];
          if (!estaPiscando(casa)) emMovimento.delete(casa);
        }
        if (!entrada) aplicarCasa(casa, elevacao[casa], estaPiscando(casa));
      }
      marcarMatrizes();
      continuar = true;
    }

    // Hover/foco: a moldura sólida do bioma pisca em volta da imagem
    for (const casa of [destaque, foco]) {
      if (casa < 0) continue;
      const onda = 0.5 + 0.5 * Math.sin(tempoPisca * Math.PI * 2 * PISCA_HZ);
      pintarBase(casa, PISCA_MIN + (PISCA_MAX - PISCA_MIN) * onda);
      continuar = true;
    }

    return continuar;
  }

  /** Inicia a onda de subida; a promessa resolve quando ela termina. */
  function iniciarEntrada() {
    return new Promise((resolver) => {
      entrada = { tempo: 0, resolver };
      for (let casa = 0; casa < total; casa += 1) {
        aplicarCasa(
          casa,
          elevacao[casa] + desnivelDaEntrada(casa),
          estaPiscando(casa)
        );
      }
      marcarMatrizes();
    });
  }

  function destruir() {
    entrada?.resolver();
    entrada = null;
    cena.remove(raiz);
    for (const item of descartaveis) item.dispose();
    for (const textura of provisorias.values()) textura.dispose();
  }

  return {
    definirDestaque,
    definirFoco,
    definirSelecionada,
    atualizar,
    iniciarEntrada,
    destruir,
    /** Altura média das faces superiores, usada como plano de seleção. */
    alturaDeSelecao: ALTURA_BASE + 0.04,
  };
}
