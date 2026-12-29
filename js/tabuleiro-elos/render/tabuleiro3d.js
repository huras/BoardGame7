import * as THREE from "three";
import { PARAMETROS as P } from "../dados/parametros.js";
import { criarTexturaProvisoria } from "../../tabuleiro-aneis/render/textura-provisoria.js";

const COR_DESTAQUE = new THREE.Color(0x5eb8e8);
const COR_MOVIMENTO = new THREE.Color(0xe8c878);
const COR_BRANCA = new THREE.Color(0xffffff);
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

/**
 * @param {number} extensao lado da grade em casas (ex.: 21)
 */
export function enquadramentoDoTabuleiro(extensao) {
  const meio = extensao / 2;
  return {
    raio: meio * P.folgaEnquadramento,
    limiteSombra: meio * P.folgaSombra + 0.6,
  };
}

function montarPlaca(raiz, extensao, descartaveis) {
  const lado = extensao + P.larguraMoldura * 2;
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
    [P.larguraMoldura, extensao, lado / 2 - P.larguraMoldura / 2, 0],
    [P.larguraMoldura, extensao, -lado / 2 + P.larguraMoldura / 2, 0],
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

  const geometriaChao = new THREE.PlaneGeometry(extensao + 16, extensao + 16).rotateX(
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

function criarPeca(id, area, textura, geometrias, ordemEntrada) {
  const grupo = new THREE.Group();
  const corBase = new THREE.Color(area.cor).multiplyScalar(0.55);

  const materialBase = new THREE.MeshStandardMaterial({
    color: corBase.clone(),
    metalness: area.id === "caminho" ? 0.55 : 0.35,
    roughness: area.id === "caminho" ? 0.55 : 0.45,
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

  base.userData.id = id;
  topo.userData.id = id;
  grupo.add(base, topo);

  return {
    id,
    area,
    ordemEntrada,
    grupo,
    malhas: [base, topo],
    materialBase,
    materialTopo,
    corBase,
    metalnessBase: materialBase.metalness,
    roughnessBase: materialBase.roughness,
    pos: { x: 0, y: 0, z: 0, giro: 0 },
    dinamica: estadoVisualZerado(),
    alvo: estadoVisualZerado(),
  };
}

function aplicarTransformacao(peca) {
  const { pos, dinamica } = peca;
  const cinza = dinamica.cinza;
  const escurecer = dinamica.escurecer;

  peca.grupo.position.set(pos.x, pos.y + dinamica.elevacao, pos.z);
  peca.grupo.rotation.z = pos.giro;

  _corTopo.setScalar(escurecer).lerp(COR_CINZA_TOPO, cinza * 0.92);
  peca.materialTopo.color.copy(_corTopo);
  peca.materialTopo.roughness = 0.55 + cinza * 0.28;
  peca.materialTopo.metalness = 0.02 * (1 - cinza);

  _corBase.copy(peca.corBase).multiplyScalar(escurecer);
  _corBase.lerp(COR_CINZA_BASE, cinza * 0.88);
  peca.materialBase.color.copy(_corBase);
  peca.materialBase.roughness = peca.roughnessBase + cinza * 0.32;
  peca.materialBase.metalness = peca.metalnessBase * (1 - cinza * 0.75);

  _emissivoTopo.copy(COR_BRANCA).lerp(COR_MOVIMENTO, dinamica.tomMovimento);
  _emissivoBase.copy(COR_DESTAQUE).lerp(COR_MOVIMENTO, dinamica.tomMovimento);
  peca.materialTopo.emissive.copy(_emissivoTopo);
  peca.materialBase.emissive.copy(_emissivoBase);

  const atenuacaoBrilho = 1 - cinza * 0.85;
  peca.materialTopo.emissiveIntensity = dinamica.brilho * 0.32 * atenuacaoBrilho;
  peca.materialBase.emissiveIntensity = dinamica.brilho * 0.24 * atenuacaoBrilho;
}

/**
 * Tampão do buraco: um único plano rebaixado com a arte do anel.
 * Sem base alta, sem raycast — não parece casa andável.
 */
function criarTampao(buraco, area, textura, geometriaPlano) {
  const grupo = new THREE.Group();
  grupo.position.set(buraco.mundo.x, 0, buraco.mundo.z);

  // Poço escuro sob a imagem: “afunda” o centro em relação ao anel
  const materialPoco = new THREE.MeshStandardMaterial({
    color: new THREE.Color(area.cor).multiplyScalar(0.18),
    metalness: 0.15,
    roughness: 0.95,
  });
  const poco = new THREE.Mesh(
    new THREE.BoxGeometry(buraco.lado - P.tampaoFolgaBorda * 0.35, P.tampaoAltura, buraco.lado - P.tampaoFolgaBorda * 0.35),
    materialPoco,
  );
  poco.position.y = P.tampaoAltura / 2;
  poco.receiveShadow = true;
  poco.raycast = () => {};

  const ladoImagem = buraco.lado - P.tampaoFolgaBorda * 2;
  // Geometria já rotacionada no XZ: escala X e Z (Y é a normal).
  const mapaTampao = texturaParaTampaoQuadrado(textura);
  const materialImagem = new THREE.MeshStandardMaterial({
    map: mapaTampao,
    color: new THREE.Color().setScalar(P.tampaoEscurecer),
    roughness: P.tampaoRoughness,
    metalness: 0,
    emissive: new THREE.Color(0x000000),
    emissiveIntensity: 0,
  });
  const imagem = new THREE.Mesh(geometriaPlano, materialImagem);
  imagem.scale.set(ladoImagem, 1, ladoImagem);
  imagem.position.y = P.tampaoAltura + 0.001;
  imagem.receiveShadow = true;
  imagem.raycast = () => {};

  grupo.add(poco, imagem);

  return {
    anel: buraco.anel,
    grupo,
    materialImagem,
    materialPoco,
    geometriaPoco: poco.geometry,
    escurecerAlvo: P.tampaoEscurecer,
    escurecerAtual: P.tampaoEscurecer,
  };
}

/**
 * Clone com crop central “cover” — a arte fica quadrada no tampão
 * sem alterar a textura compartilhada das casas andáveis.
 * @param {THREE.Texture} textura
 */
function texturaParaTampaoQuadrado(textura) {
  const clone = textura.clone();
  clone.colorSpace = textura.colorSpace;
  clone.needsUpdate = true;

  const img = textura.image;
  const w = img?.width ?? img?.videoWidth ?? 0;
  const h = img?.height ?? img?.videoHeight ?? 0;
  if (w > 0 && h > 0 && w !== h) {
    if (w > h) {
      const r = h / w;
      clone.repeat.set(r, 1);
      clone.offset.set((1 - r) / 2, 0);
    } else {
      const r = w / h;
      clone.repeat.set(1, r);
      clone.offset.set(0, (1 - r) / 2);
    }
  } else {
    clone.repeat.set(1, 1);
    clone.offset.set(0, 0);
  }
  return clone;
}

/**
 * @param {THREE.Scene} cena
 * @param {*} mapa
 * @param {*} estado
 * @param {{ aneis: object[], caminho: object }} areas
 * @param {Map} texturas
 */
export function montarTabuleiro3d(cena, mapa, estado, areas, texturas) {
  const raiz = new THREE.Group();
  const descartaveis = [];
  const provisorias = new Map();
  montarPlaca(raiz, mapa.extensao, descartaveis);

  const geometrias = {
    base: new THREE.BoxGeometry(1, P.alturaPeca, 1),
    topo: new THREE.PlaneGeometry(P.margemImagem, P.margemImagem).rotateX(-Math.PI / 2),
    tampao: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
  };
  descartaveis.push(geometrias.base, geometrias.topo, geometrias.tampao);

  function texturaDaCasa(casa, area, imagem) {
    const resultado = imagem ? texturas.get(imagem.id) : null;
    if (resultado?.ok) return resultado.textura;
    if (!provisorias.has(area.id)) provisorias.set(area.id, criarTexturaProvisoria(area));
    return provisorias.get(area.id);
  }

  function areaDaCasa(casa) {
    if (casa.tipo === "ponte") return areas.caminho;
    return areas.aneis[casa.anel];
  }

  function ordemEntradaDaCasa(casa) {
    if (casa.tipo === "ponte") return 100 + Math.min(...casa.aneisLigados);
    // Anéis do centro para fora
    const linha = Math.floor(casa.anel / P.gradeAneis);
    const coluna = casa.anel % P.gradeAneis;
    const centro = (P.gradeAneis - 1) / 2;
    return Math.hypot(linha - centro, coluna - centro) * 10 + casa.anel;
  }

  /** Uma imagem representativa do anel (mesma arte das casas) para o tampão. */
  function imagemDoAnel(anel, estadoAtual) {
    const ids = mapa.casasPorAnel[anel];
    for (const id of ids) {
      const img = estadoAtual.imagens[id];
      if (img) return img;
    }
    return null;
  }

  function texturaDoAnel(anel, estadoAtual) {
    const area = areas.aneis[anel];
    return texturaDaCasa(null, area, imagemDoAnel(anel, estadoAtual));
  }

  const pecas = new Map();
  const malhas = [];
  for (const casa of mapa.casas) {
    const area = areaDaCasa(casa);
    const imagem = estado.imagens[casa.id];
    const peca = criarPeca(
      casa.id,
      area,
      texturaDaCasa(casa, area, imagem),
      geometrias,
      ordemEntradaDaCasa(casa),
    );
    peca.pos.x = casa.mundo.x;
    peca.pos.z = casa.mundo.z;
    aplicarTransformacao(peca);
    raiz.add(peca.grupo);
    pecas.set(casa.id, peca);
    malhas.push(...peca.malhas);
  }

  /** Tampões decorativos — nunca entram em `malhas` (sem hover/clique). */
  const tampoes = mapa.buracos.map((buraco) => {
    const area = areas.aneis[buraco.anel];
    const tampao = criarTampao(buraco, area, texturaDoAnel(buraco.anel, estado), geometrias.tampao);
    raiz.add(tampao.grupo);
    return tampao;
  });

  cena.add(raiz);

  let molaBloqueioAtiva = false;

  function definirAlvos({
    destaqueId = null,
    focoId = null,
    selecionadoId = null,
    idsDestino = null,
  } = {}) {
    const temDestinos = idsDestino instanceof Set && idsDestino.size > 0;
    molaBloqueioAtiva = temDestinos;

    for (const tampao of tampoes) {
      tampao.escurecerAlvo = temDestinos
        ? P.tampaoEscurecer * P.escurecerBloqueada
        : P.tampaoEscurecer;
    }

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
        peca.alvo.escurecer = P.escurecerDemais;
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

    for (const tampao of tampoes) {
      const d = tampao.escurecerAlvo - tampao.escurecerAtual;
      if (Math.abs(d) > 0.0015) {
        tampao.escurecerAtual += d * fator;
        movendo = true;
      } else {
        tampao.escurecerAtual = tampao.escurecerAlvo;
      }
      tampao.materialImagem.color.setScalar(tampao.escurecerAtual);
      if (tampao.escurecerAtual < P.tampaoEscurecer - 0.01) aindaBloqueando = true;
    }

    molaBloqueioAtiva = aindaBloqueando;
    return movendo;
  }

  function aplicarTexturas(novoEstado) {
    for (const casa of mapa.casas) {
      const peca = pecas.get(casa.id);
      if (!peca || casa.tipo === "ponte") continue;
      const area = areas.aneis[casa.anel];
      const imagem = novoEstado.imagens[casa.id];
      const textura = texturaDaCasa(casa, area, imagem);
      peca.materialTopo.map = textura;
      peca.materialTopo.emissiveMap = textura;
      peca.materialTopo.needsUpdate = true;
    }
    for (const tampao of tampoes) {
      const anterior = tampao.materialImagem.map;
      tampao.materialImagem.map = texturaParaTampaoQuadrado(
        texturaDoAnel(tampao.anel, novoEstado),
      );
      tampao.materialImagem.needsUpdate = true;
      anterior?.dispose();
    }
  }

  function aplicarAlvosImediato() {
    for (const peca of pecas.values()) {
      Object.assign(peca.dinamica, peca.alvo);
      aplicarTransformacao(peca);
    }
    for (const tampao of tampoes) {
      tampao.escurecerAtual = tampao.escurecerAlvo;
      tampao.materialImagem.color.setScalar(tampao.escurecerAtual);
    }
  }

  function destruir() {
    cena.remove(raiz);
    for (const item of descartaveis) item.dispose();
    for (const peca of pecas.values()) {
      peca.materialBase.dispose();
      peca.materialTopo.dispose();
    }
    for (const tampao of tampoes) {
      tampao.materialImagem.map?.dispose();
      tampao.materialImagem.dispose();
      tampao.materialPoco.dispose();
      tampao.geometriaPoco.dispose();
    }
    for (const textura of provisorias.values()) textura.dispose();
  }

  return {
    pecas,
    malhas,
    definirAlvos,
    atualizar,
    aplicarTexturas,
    aplicarAlvosImediato,
    destruir,
  };
}
