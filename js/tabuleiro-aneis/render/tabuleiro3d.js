import * as THREE from "three";
import { PARAMETROS as P } from "../dados/parametros.js";
import { posicaoMundoDaCasa } from "../nucleo/grade.js";
import { criarTexturaProvisoria } from "./textura-provisoria.js";

const COR_DESTAQUE = new THREE.Color(0x5eb8e8);
const COR_MOVIMENTO = new THREE.Color(0xe8c878);
const COR_BRANCA = new THREE.Color(0xffffff);
/** Cinza frio para casas fora do alcance — multiplica o mapa sem “lavar” o contraste. */
const COR_CINZA_TOPO = new THREE.Color(0x6a727a);
const COR_CINZA_BASE = new THREE.Color(0x3a424a);

const _corTopo = new THREE.Color();
const _corBase = new THREE.Color();
const _emissivoTopo = new THREE.Color();
const _emissivoBase = new THREE.Color();

const CANAIS_MOLA = Object.freeze([
  "elevacao",
  "escurecer",
  "brilho",
  "cinza",
  "tomMovimento",
]);

/** Enquadramento (câmera e sombra) adequado a um tabuleiro de `tamanho` casas. */
export function enquadramentoDoTabuleiro(tamanho) {
  const meio = tamanho / 2;
  return {
    raio: meio * P.folgaEnquadramento,
    limiteSombra: meio * P.folgaSombra + 0.6,
  };
}

function montarPlaca(raiz, tamanho, descartaveis) {
  const lado = tamanho + P.larguraMoldura * 2;
  const metal = new THREE.MeshStandardMaterial({
    color: 0x2c4a60,
    metalness: 0.65,
    roughness: 0.38,
  });
  const materialPlaca = new THREE.MeshStandardMaterial({
    color: 0x0a141c,
    metalness: 0.5,
    roughness: 0.5,
  });
  const geometriaPlaca = new THREE.BoxGeometry(lado, P.espessuraPlaca, lado);

  const placa = new THREE.Mesh(geometriaPlaca, materialPlaca);
  placa.position.y = -P.espessuraPlaca / 2;
  placa.receiveShadow = true;
  placa.castShadow = true;
  raiz.add(placa);
  descartaveis.push(metal, materialPlaca, geometriaPlaca);

  const lados = [
    [lado, P.larguraMoldura, 0, lado / 2 - P.larguraMoldura / 2],
    [lado, P.larguraMoldura, 0, -lado / 2 + P.larguraMoldura / 2],
    [P.larguraMoldura, tamanho, lado / 2 - P.larguraMoldura / 2, 0],
    [P.larguraMoldura, tamanho, -lado / 2 + P.larguraMoldura / 2, 0],
  ];
  for (const [largura, profundidade, x, z] of lados) {
    const geometria = new THREE.BoxGeometry(largura, P.alturaMoldura, profundidade);
    const barra = new THREE.Mesh(geometria, metal);
    barra.position.set(x, P.alturaMoldura / 2, z);
    barra.castShadow = true;
    barra.receiveShadow = true;
    raiz.add(barra);
    descartaveis.push(geometria);
  }

  // Chão que recebe a sombra do tabuleiro, para ele não parecer flutuar no vazio
  const geometriaChao = new THREE.PlaneGeometry(tamanho + 13, tamanho + 13).rotateX(
    -Math.PI / 2,
  );
  const materialChao = new THREE.ShadowMaterial({ opacity: 0.55 });
  const chao = new THREE.Mesh(geometriaChao, materialChao);
  chao.position.y = -P.espessuraPlaca - 0.01;
  chao.receiveShadow = true;
  raiz.add(chao);
  descartaveis.push(geometriaChao, materialChao);
}

function criarMaterialTopo(textura) {
  return new THREE.MeshStandardMaterial({
    map: textura,
    color: COR_BRANCA.clone(),
    roughness: 0.55,
    metalness: 0.02,
    emissive: COR_BRANCA.clone(),
    emissiveMap: textura,
    emissiveIntensity: 0,
  });
}

function estadoVisualZerado() {
  return {
    elevacao: 0,
    escurecer: 1,
    brilho: 0,
    cinza: 0,
    tomMovimento: 0,
  };
}

function criarPeca(dados, area, textura, geometrias) {
  const grupo = new THREE.Group();
  const corBase = new THREE.Color(area.cor).multiplyScalar(0.55);

  // A borda da base herda a cor da área: os anéis ficam legíveis mesmo de longe
  const materialBase = new THREE.MeshStandardMaterial({
    color: corBase.clone(),
    metalness: 0.35,
    roughness: 0.45,
    emissive: COR_DESTAQUE.clone(),
    emissiveIntensity: 0,
  });
  const base = new THREE.Mesh(geometrias.base, materialBase);
  base.position.y = P.alturaPeca / 2;
  base.castShadow = true;
  base.receiveShadow = true;

  const materialTopo = criarMaterialTopo(textura);
  const topo = new THREE.Mesh(geometrias.topo, materialTopo);
  topo.position.y = P.alturaPeca + 0.002;
  topo.receiveShadow = true;

  base.userData.id = dados.id;
  topo.userData.id = dados.id;
  grupo.add(base, topo);

  return {
    id: dados.id,
    anel: dados.anel,
    area,
    grupo,
    malhas: [base, topo],
    materialBase,
    materialTopo,
    corBase,
    /** Posição animável (entrada, embaralhar). A elevação de destaque soma por cima. */
    pos: { x: 0, y: 0, z: 0, giro: 0 },
    dinamica: estadoVisualZerado(),
    alvo: estadoVisualZerado(),
  };
}

/**
 * Aplica posição + aparência a partir dos canais amortecidos.
 * Cores reutilizam buffers de módulo (zero alloc no hot path).
 */
function aplicarTransformacao(peca) {
  const { pos, dinamica } = peca;
  const cinza = dinamica.cinza;
  const escurecer = dinamica.escurecer;

  peca.grupo.position.set(pos.x, pos.y + dinamica.elevacao, pos.z);
  peca.grupo.rotation.z = pos.giro;

  // Topo: escurece e puxa para cinza frio — o mapa continua, a saturação some
  _corTopo.setScalar(escurecer).lerp(COR_CINZA_TOPO, cinza * 0.92);
  peca.materialTopo.color.copy(_corTopo);
  peca.materialTopo.roughness = 0.55 + cinza * 0.28;
  peca.materialTopo.metalness = 0.02 * (1 - cinza);

  // Base: cor do anel → cinza morto, metalidade cai
  _corBase.copy(peca.corBase).multiplyScalar(escurecer);
  _corBase.lerp(COR_CINZA_BASE, cinza * 0.88);
  peca.materialBase.color.copy(_corBase);
  peca.materialBase.roughness = 0.45 + cinza * 0.32;
  peca.materialBase.metalness = 0.35 * (1 - cinza * 0.75);

  // Emissivo: azul de hover ↔ dourado de destino, sempre interpolado
  _emissivoTopo.copy(COR_BRANCA).lerp(COR_MOVIMENTO, dinamica.tomMovimento);
  _emissivoBase.copy(COR_DESTAQUE).lerp(COR_MOVIMENTO, dinamica.tomMovimento);
  peca.materialTopo.emissive.copy(_emissivoTopo);
  peca.materialBase.emissive.copy(_emissivoBase);

  const atenuacaoBrilho = 1 - cinza * 0.85;
  peca.materialTopo.emissiveIntensity = dinamica.brilho * 0.32 * atenuacaoBrilho;
  peca.materialBase.emissiveIntensity = dinamica.brilho * 0.24 * atenuacaoBrilho;
}

/**
 * Monta placa, moldura e as peças do tabuleiro (todas encostadas, em anéis).
 * Geometrias são compartilhadas; cada peça tem os próprios materiais (para o
 * destaque individual) e é movida só por transformações. `texturas` mapeia
 * id da imagem -> { ok, textura }; texturas carregadas pertencem a quem chama.
 * `destruir` remove tudo o que foi criado aqui.
 */
export function montarTabuleiro3d(cena, estado, areas, texturas) {
  const raiz = new THREE.Group();
  const descartaveis = [];
  const provisorias = new Map();
  montarPlaca(raiz, estado.tamanho, descartaveis);

  const geometrias = {
    base: new THREE.BoxGeometry(1, P.alturaPeca, 1),
    topo: new THREE.PlaneGeometry(P.margemImagem, P.margemImagem).rotateX(-Math.PI / 2),
  };
  descartaveis.push(geometrias.base, geometrias.topo);

  function texturaDaPeca(dados, area) {
    const resultado = dados.imagem ? texturas.get(dados.imagem.id) : null;
    if (resultado?.ok) return resultado.textura;
    if (!provisorias.has(area.id)) provisorias.set(area.id, criarTexturaProvisoria(area));
    return provisorias.get(area.id);
  }

  const pecas = new Map();
  const malhas = [];
  for (const dados of estado.pecas) {
    const area = areas[dados.anel];
    const peca = criarPeca(dados, area, texturaDaPeca(dados, area), geometrias);
    const { x, z } = posicaoMundoDaCasa(estado.casas[dados.id], estado.tamanho);
    peca.pos.x = x;
    peca.pos.z = z;
    aplicarTransformacao(peca);
    raiz.add(peca.grupo);
    pecas.set(dados.id, peca);
    malhas.push(...peca.malhas);
  }
  cena.add(raiz);

  /** true enquanto há fade de bloqueio (entrada ou saída) — escolhe a mola mais sedosa */
  let molaBloqueioAtiva = false;

  /**
   * Define os alvos visuais (a mola em `atualizar` leva cada peça até eles).
   * `idsDestino` = casas alcançáveis após o 1d3 (brilho dourado); as demais cinzam.
   */
  function definirAlvos({
    destaqueId = null,
    focoId = null,
    selecionadoId = null,
    idsDestino = null,
  } = {}) {
    const temDestinos = idsDestino instanceof Set && idsDestino.size > 0;
    const escurecerSel = P.escurecerDemais;
    molaBloqueioAtiva = temDestinos;

    for (const peca of pecas.values()) {
      const selecionada = peca.id === selecionadoId;
      const destacada = peca.id === destaqueId || peca.id === focoId;
      const destino = temDestinos && idsDestino.has(peca.id);
      const bloqueada = temDestinos && !destino;

      if (peca.dinamica.cinza > 0.001) molaBloqueioAtiva = true;

      peca.alvo.elevacao = selecionada
        ? P.elevacaoSelecionada
        : destino
          ? P.elevacaoDestaque * 1.2
          : destacada && !bloqueada
            ? P.elevacaoDestaque
            : 0;

      if (bloqueada) {
        peca.alvo.escurecer = P.escurecerBloqueada;
        peca.alvo.cinza = P.cinzaBloqueada;
        peca.alvo.brilho = 0;
        peca.alvo.tomMovimento = 0;
      } else if (selecionadoId && !selecionada && !destino) {
        peca.alvo.escurecer = escurecerSel;
        peca.alvo.cinza = 0.35;
        peca.alvo.brilho = 0;
        peca.alvo.tomMovimento = 0;
      } else {
        peca.alvo.escurecer = 1;
        peca.alvo.cinza = 0;
        peca.alvo.brilho = selecionada ? 1 : destino ? 0.9 : destacada ? 0.35 : 0;
        peca.alvo.tomMovimento = destino ? 1 : 0;
      }
    }
  }

  /** Avança as molas e aplica as transformações. Retorna true enquanto houver movimento. */
  function atualizar(dt) {
    const rigidez = molaBloqueioAtiva ? P.rigidezMolaBloqueio : P.rigidezMola;
    const fator = 1 - Math.exp(-dt * rigidez);
    let movendo = false;
    let aindaBloqueando = false;

    for (const peca of pecas.values()) {
      for (const chave of CANAIS_MOLA) {
        const diferenca = peca.alvo[chave] - peca.dinamica[chave];
        if (Math.abs(diferenca) > 0.0015) {
          peca.dinamica[chave] += diferenca * fator;
          movendo = true;
        } else {
          peca.dinamica[chave] = peca.alvo[chave];
        }
      }
      if (peca.dinamica.cinza > 0.001 || peca.alvo.cinza > 0.001) aindaBloqueando = true;
      aplicarTransformacao(peca);
    }
    molaBloqueioAtiva = aindaBloqueando;
    return movendo;
  }

  /** Coloca cada peça direto na casa do estado, sem animação (movimento reduzido). */
  function posicionar(novoEstado) {
    for (const peca of pecas.values()) {
      const { x, z } = posicaoMundoDaCasa(novoEstado.casas[peca.id], novoEstado.tamanho);
      Object.assign(peca.pos, { x, y: 0, z, giro: 0 });
      peca.grupo.visible = true;
    }
  }

  /** Força o visual atual = alvo (prefers-reduced-motion / rebuild). */
  function aplicarAlvosImediato() {
    for (const peca of pecas.values()) {
      Object.assign(peca.dinamica, peca.alvo);
      aplicarTransformacao(peca);
    }
  }

  function destruir() {
    cena.remove(raiz);
    for (const item of descartaveis) item.dispose();
    for (const peca of pecas.values()) {
      peca.materialBase.dispose();
      peca.materialTopo.dispose();
    }
    for (const textura of provisorias.values()) textura.dispose();
  }

  return {
    pecas,
    malhas,
    definirAlvos,
    atualizar,
    posicionar,
    aplicarAlvosImediato,
    destruir,
  };
}
