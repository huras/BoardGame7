/**
 * Kit de espada e escudo de aço: malhas low-poly, anexo nas mãos e guarda nas costas.
 * A origem da espada fica na pega; a lâmina sobe em +Y. O escudo olha para +Z.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export const ITEM_ESPADA = "espada-aco";
export const ITEM_ESCUDO = "escudo-aco";

export const MEDIDAS_ESPADA = {
  cabo: -0.09,
  guarda: 0.02,
  ponta: 0.72,
  largura: 0.028,
};

const PEGA_ESPADA = new THREE.Vector3(0.022, -0.06, 0.01);
const PEGA_ESCUDO = new THREE.Vector3(0.02, 0.04, 0.06);

function juntar(geos) {
  const lista = geos.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    if (n !== g) g.dispose();
    n.deleteAttribute("uv");
    return n;
  });
  const geo = mergeGeometries(lista);
  for (const g of lista) g.dispose();
  return geo;
}

function materialAco() {
  return new THREE.MeshStandardMaterial({ color: 0xb7c0c8, roughness: 0.32, metalness: 0.78 });
}
function materialCouro() {
  return new THREE.MeshStandardMaterial({ color: 0x3d2a1c, roughness: 0.86 });
}
function materialGuarda() {
  return new THREE.MeshStandardMaterial({ color: 0x8a7340, roughness: 0.4, metalness: 0.7 });
}

function geometriaLamina() {
  const { guarda, ponta, largura } = MEDIDAS_ESPADA;
  const forma = new THREE.Shape();
  forma.moveTo(-largura, guarda);
  forma.lineTo(-largura * 0.72, ponta - 0.08);
  forma.lineTo(0, ponta);
  forma.lineTo(largura * 0.72, ponta - 0.08);
  forma.lineTo(largura, guarda);
  forma.closePath();
  const geo = new THREE.ExtrudeGeometry(forma, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 1 });
  geo.translate(0, 0, -0.004);
  return geo;
}

function geometriaCabo() {
  const { cabo, guarda } = MEDIDAS_ESPADA;
  return juntar([
    new THREE.CylinderGeometry(0.013, 0.015, guarda - cabo, 8).translate(0, (guarda + cabo) / 2, 0),
    new THREE.SphereGeometry(0.018, 8, 6).translate(0, cabo, 0),
  ]);
}

function geometriaGuarda() {
  return juntar([
    new THREE.BoxGeometry(0.16, 0.018, 0.028),
    new THREE.BoxGeometry(0.028, 0.018, 0.05),
  ]);
}

function geometriaEscudo() {
  const disco = new THREE.CylinderGeometry(0.28, 0.28, 0.028, 16);
  disco.rotateX(Math.PI / 2);
  const borda = new THREE.TorusGeometry(0.275, 0.016, 6, 18);
  const umbo = new THREE.SphereGeometry(0.055, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  umbo.rotateX(-Math.PI / 2);
  umbo.translate(0, 0, 0.02);
  return juntar([disco, borda, umbo]);
}

function malha(nome, geo, mat) {
  const m = new THREE.Mesh(geo, mat);
  m.name = nome;
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export function criarEspadaAco() {
  const aco = materialAco();
  const couro = materialCouro();
  const guarda = materialGuarda();
  const geos = [geometriaLamina(), geometriaCabo(), geometriaGuarda()];
  const grupo = new THREE.Group();
  grupo.name = "espada-aco";
  grupo.add(malha("espada-lamina", geos[0], aco), malha("espada-cabo", geos[1], couro), malha("espada-guarda", geos[2], guarda));
  const ponta = new THREE.Object3D();
  ponta.name = "espada-ponta";
  ponta.position.set(0, MEDIDAS_ESPADA.ponta, 0);
  grupo.add(ponta);
  return { grupo, ponta, disposaveis: [aco, couro, guarda, ...geos] };
}

export function criarEscudoAco() {
  const aco = materialAco();
  const couro = materialCouro();
  const geo = geometriaEscudo();
  const grupo = new THREE.Group();
  grupo.name = "escudo-aco";
  grupo.add(malha("escudo-disco", geo, aco));
  const correia = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.012, 5, 10), couro);
  correia.rotation.x = Math.PI / 2;
  correia.position.z = -0.04;
  grupo.add(correia);
  return { grupo, disposaveis: [aco, couro, geo, correia.geometry] };
}

const DEDOS = ["Index", "Middle", "Ring", "Pinky"];
const DOBRA = [1.35, 1.5, 1.1];

function criarPegaEspada(articulacoes) {
  const juntas = [];
  for (const d of DEDOS) {
    for (let i = 1; i <= 3; i += 1) {
      const no = articulacoes[`RightHand${d}${i}`];
      if (no) juntas.push({ no, giro: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, DOBRA[i - 1])) });
    }
  }
  const polegar = [
    [articulacoes.RightHandThumb1, new THREE.Euler(-0.25, 0, 0.65)],
    [articulacoes.RightHandThumb2, new THREE.Euler(0, 0, 0.35)],
    [articulacoes.RightHandThumb3, new THREE.Euler(0, 0, 0.3)],
  ];
  for (const [no, e] of polegar) if (no) juntas.push({ no, giro: new THREE.Quaternion().setFromEuler(e) });
  return {
    aplicar() {
      for (const j of juntas) j.no.quaternion.multiply(j.giro);
    },
  };
}

function orientarNaMao(grupo, mao, desloc) {
  grupo.position.copy(desloc);
  grupo.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(
    new THREE.Vector3(1, 0, 0),
    new THREE.Vector3(0, 0, 1),
    new THREE.Vector3(0, -1, 0),
  ));
  mao.add(grupo);
}

/**
 * @param {import("../terceira-pessoa/personagem-jogavel.js").PersonagemJogavel} personagem
 */
export function corpoCompativelEspada(personagem) {
  return !!(personagem?.articulacoes?.LeftHand && personagem?.articulacoes?.RightHand && !personagem.braco);
}

/**
 * Anexa o kit ao corpo: itens na mochila, malhas e pega. Sem mãos Mixamo ou com canhão, não faz nada.
 * @param {import("../terceira-pessoa/personagem-jogavel.js").PersonagemJogavel} personagem
 */
export function anexarKitEspadaEscudo(personagem) {
  if (!corpoCompativelEspada(personagem) || personagem.kitEspada) return personagem.kitEspada ?? null;

  const espada = criarEspadaAco();
  const escudo = criarEscudoAco();
  personagem.disposaveis.push(...espada.disposaveis, ...escudo.disposaveis);
  const juntas = personagem.articulacoes;
  const peito = juntas.Spine2 ?? juntas.Spine ?? juntas.Hips;
  const quadril = juntas.Hips;
  let espadaVestida = false;
  let escudoVestido = false;
  let naMao = false;
  const pega = criarPegaEspada(juntas);

  function esconderArmasAntigas(esconder) {
    if (personagem.lanca?.grupo) personagem.lanca.grupo.visible = !esconder;
    if (personagem.machadinha?.grupo) {
      if (esconder) personagem.machadinha.guardar?.();
      personagem.machadinha.grupo.visible = !esconder;
    }
    personagem.grupo.traverse((obj) => {
      if (obj.name === "espada-osso" || obj.name === "faca-osso" || obj.name === "clava-osso" || obj.name?.startsWith("adaga-osso")) {
        if (esconder) obj.userData.ocultoPeloKit = obj.visible;
        if (esconder) obj.visible = false;
        else if (obj.userData.ocultoPeloKit != null) {
          obj.visible = obj.userData.ocultoPeloKit;
          delete obj.userData.ocultoPeloKit;
        }
      }
    });
  }

  function guardarEspada() {
    naMao = false;
    peito.add(espada.grupo);
    espada.grupo.position.set(0.12, 0.08, -0.16);
    espada.grupo.rotation.set(0.15, 0.4, 2.4);
  }

  function sacarEspada() {
    naMao = true;
    orientarNaMao(espada.grupo, juntas.RightHand, PEGA_ESPADA);
  }

  function guardarEscudo() {
    quadril.add(escudo.grupo);
    escudo.grupo.position.set(0.22, -0.02, -0.08);
    escudo.grupo.rotation.set(1.2, 0.3, 0.4);
  }

  function sacarEscudo() {
    const ante = juntas.LeftForeArm ?? juntas.LeftHand;
    ante.add(escudo.grupo);
    escudo.grupo.position.copy(PEGA_ESCUDO);
    escudo.grupo.rotation.set(-0.2, Math.PI / 2, 0.15);
  }

  function atualizarVisibilidade() {
    const kit = espadaVestida && escudoVestido;
    espada.grupo.visible = espadaVestida;
    escudo.grupo.visible = escudoVestido;
    esconderArmasAntigas(kit);
    if (!espadaVestida) guardarEspada();
    else if (!naMao) guardarEspada();
    if (!escudoVestido) guardarEscudo();
    else if (!naMao) guardarEscudo();
    else sacarEscudo();
  }

  guardarEspada();
  guardarEscudo();
  espada.grupo.visible = false;
  escudo.grupo.visible = false;

  personagem.pecas = personagem.pecas ?? {};
  personagem.pecas[ITEM_ESPADA] = (vestida) => {
    espadaVestida = vestida;
    atualizarVisibilidade();
  };
  personagem.pecas[ITEM_ESCUDO] = (vestida) => {
    escudoVestido = vestida;
    atualizarVisibilidade();
  };
  personagem.mochilaInicial = [...new Set([...(personagem.mochilaInicial ?? []), ITEM_ESPADA, ITEM_ESCUDO])];

  const depois = personagem.depoisDaPose.bind(personagem);
  personagem.depoisDaPose = (dt, contexto) => {
    depois(dt, contexto);
    if (naMao && espadaVestida) pega.aplicar();
  };

  const kit = {
    espada,
    escudo,
    sacar() {
      if (!espadaVestida || !escudoVestido) return;
      sacarEspada();
      sacarEscudo();
    },
    guardar() {
      guardarEspada();
      if (escudoVestido) guardarEscudo();
    },
    get vestido() {
      return espadaVestida && escudoVestido;
    },
    get naMao() {
      return naMao;
    },
    get ponta() {
      return espada.ponta;
    },
  };
  personagem.kitEspada = kit;
  return kit;
}
