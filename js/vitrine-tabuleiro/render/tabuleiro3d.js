import * as THREE from "three";
import { PARAMETROS as P } from "../dados/parametros.js";
import { posicaoDaCasa } from "../nucleo/grade.js";

const COR_DESTAQUE = new THREE.Color(0x5eb8e8);
const COR_BRANCA = new THREE.Color(0xffffff);

/** Centro da casa no mundo: a casa central fica na origem. */
export function posicaoMundoDaCasa(casa) {
  const { linha, coluna } = posicaoDaCasa(casa);
  return { x: coluna - 2, z: linha - 2 };
}

function montarPlaca(cena) {
  const lado = 3 + P.larguraMoldura * 2;
  const metal = new THREE.MeshStandardMaterial({
    color: 0x2c4a60,
    metalness: 0.65,
    roughness: 0.38,
  });

  const placa = new THREE.Mesh(
    new THREE.BoxGeometry(lado, P.espessuraPlaca, lado),
    new THREE.MeshStandardMaterial({ color: 0x0a141c, metalness: 0.5, roughness: 0.5 })
  );
  placa.position.y = -P.espessuraPlaca / 2;
  placa.receiveShadow = true;
  placa.castShadow = true;
  cena.add(placa);

  const moldura = new THREE.Group();
  const lados = [
    [lado, P.larguraMoldura, 0, lado / 2 - P.larguraMoldura / 2],
    [lado, P.larguraMoldura, 0, -lado / 2 + P.larguraMoldura / 2],
    [P.larguraMoldura, 3, lado / 2 - P.larguraMoldura / 2, 0],
    [P.larguraMoldura, 3, -lado / 2 + P.larguraMoldura / 2, 0],
  ];
  for (const [largura, profundidade, x, z] of lados) {
    const barra = new THREE.Mesh(
      new THREE.BoxGeometry(largura, P.alturaMoldura, profundidade),
      metal
    );
    barra.position.set(x, P.alturaMoldura / 2, z);
    barra.castShadow = true;
    barra.receiveShadow = true;
    moldura.add(barra);
  }
  cena.add(moldura);

  // Chão que recebe a sombra do tabuleiro, para ele não parecer flutuar no vazio
  const chao = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 16).rotateX(-Math.PI / 2),
    new THREE.ShadowMaterial({ opacity: 0.55 })
  );
  chao.position.y = -P.espessuraPlaca - 0.01;
  chao.receiveShadow = true;
  cena.add(chao);
}

function montarPocoCentral(cena) {
  const anel = new THREE.Mesh(
    new THREE.RingGeometry(0.26, 0.31, 64).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: COR_DESTAQUE, toneMapped: false })
  );
  anel.position.y = 0.004;

  const disco = new THREE.Mesh(
    new THREE.CircleGeometry(0.26, 64).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: COR_DESTAQUE,
      transparent: true,
      opacity: 0.1,
      toneMapped: false,
    })
  );
  disco.position.y = 0.003;

  const luz = new THREE.PointLight(COR_DESTAQUE, 1.6, 2.4, 2);
  luz.position.set(0, 0.12, 0);

  cena.add(anel, disco, luz);
}

function criarMaterialTopo(resultado) {
  const material = new THREE.MeshStandardMaterial({
    map: resultado.textura,
    color: resultado.ok ? COR_BRANCA : new THREE.Color(0x1b2a38),
    roughness: 0.55,
    metalness: 0.02,
    emissive: resultado.ok ? COR_BRANCA : COR_DESTAQUE,
    emissiveMap: resultado.textura,
    emissiveIntensity: 0,
  });
  return material;
}

function criarPeca(cenario, resultado, geometrias) {
  const grupo = new THREE.Group();

  const materialBase = new THREE.MeshStandardMaterial({
    color: 0x3b5a70,
    metalness: 0.6,
    roughness: 0.35,
    emissive: COR_DESTAQUE,
    emissiveIntensity: 0,
  });
  const base = new THREE.Mesh(geometrias.base, materialBase);
  base.position.y = P.alturaPeca / 2;
  base.castShadow = true;
  base.receiveShadow = true;

  const materialTopo = criarMaterialTopo(resultado);
  const topo = new THREE.Mesh(geometrias.topo, materialTopo);
  topo.position.y = P.alturaPeca + 0.002;
  topo.receiveShadow = true;

  base.userData.id = cenario.id;
  topo.userData.id = cenario.id;
  grupo.add(base, topo);

  return {
    id: cenario.id,
    cenario,
    grupo,
    malhas: [base, topo],
    materialBase,
    materialTopo,
    /** Posição animável (entrada, embaralhar). A elevação de destaque soma por cima. */
    pos: { x: 0, y: 0, z: 0, giro: 0 },
    dinamica: { elevacao: 0, escurecer: 1, brilho: 0 },
    alvo: { elevacao: 0, escurecer: 1, brilho: 0 },
  };
}

function aplicarTransformacao(peca) {
  const { pos, dinamica } = peca;
  peca.grupo.position.set(pos.x, pos.y + dinamica.elevacao, pos.z);
  peca.grupo.rotation.z = pos.giro;
  peca.materialTopo.color.setScalar(dinamica.escurecer);
  peca.materialTopo.emissiveIntensity = dinamica.brilho * 0.3;
  peca.materialBase.emissiveIntensity = dinamica.brilho * 0.22;
}

/**
 * Monta placa, moldura, poço central e as 8 peças encostadas umas nas outras.
 * Geometrias são compartilhadas; cada peça tem os próprios materiais (para o
 * destaque individual) e é movida só por transformações, sem recriar nada.
 */
export function montarTabuleiro3d(cena, estado, texturas) {
  montarPlaca(cena);
  montarPocoCentral(cena);

  const geometrias = {
    base: new THREE.BoxGeometry(1, P.alturaPeca, 1),
    topo: new THREE.PlaneGeometry(P.margemImagem, P.margemImagem).rotateX(-Math.PI / 2),
  };

  const pecas = new Map();
  const malhas = [];
  for (const cenario of estado.cenarios) {
    const peca = criarPeca(cenario, texturas.get(cenario.id), geometrias);
    const { x, z } = posicaoMundoDaCasa(estado.casas[cenario.id]);
    peca.pos.x = x;
    peca.pos.z = z;
    aplicarTransformacao(peca);
    cena.add(peca.grupo);
    pecas.set(cenario.id, peca);
    malhas.push(...peca.malhas);
  }

  /** Define os alvos visuais (a mola em `atualizar` leva cada peça até eles). */
  function definirAlvos({ destaqueId = null, focoId = null, selecionadoId = null }) {
    for (const peca of pecas.values()) {
      const selecionada = peca.id === selecionadoId;
      const destacada = peca.id === destaqueId || peca.id === focoId;
      peca.alvo.elevacao = selecionada
        ? P.elevacaoSelecionada
        : destacada
          ? P.elevacaoDestaque
          : 0;
      peca.alvo.escurecer = selecionadoId && !selecionada ? P.escurecerDemais : 1;
      peca.alvo.brilho = selecionada ? 1 : destacada ? 0.35 : 0;
    }
  }

  /** Avança as molas e aplica as transformações. Retorna true enquanto houver movimento. */
  function atualizar(dt) {
    const fator = 1 - Math.exp(-dt * P.rigidezMola);
    let movendo = false;
    for (const peca of pecas.values()) {
      for (const chave of ["elevacao", "escurecer", "brilho"]) {
        const diferenca = peca.alvo[chave] - peca.dinamica[chave];
        if (Math.abs(diferenca) > 0.002) {
          peca.dinamica[chave] += diferenca * fator;
          movendo = true;
        } else {
          peca.dinamica[chave] = peca.alvo[chave];
        }
      }
      aplicarTransformacao(peca);
    }
    return movendo;
  }

  /** Coloca cada peça direto na casa do estado, sem animação (movimento reduzido). */
  function posicionar(novoEstado) {
    for (const peca of pecas.values()) {
      const { x, z } = posicaoMundoDaCasa(novoEstado.casas[peca.id]);
      Object.assign(peca.pos, { x, y: 0, z, giro: 0 });
      peca.grupo.visible = true;
    }
  }

  return { pecas, malhas, definirAlvos, atualizar, posicionar };
}
