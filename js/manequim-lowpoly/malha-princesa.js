import * as THREE from "three";
import { criarSorteio } from "./geometria.js";
import { criarMontador, malhaDeLinhas } from "./armadura-comum.js";
import { criarArmaduraPrincesa } from "./armadura-princesa.js";
import { criarCalcaPrincesa } from "./calca-princesa.js";
import { criarCorpoPrincesa, definirFormaCorpo } from "./corpo-princesa.js";
import { arcoTiara } from "./acessorios-cabeca.js";
import { esconderPenteado, tingirCabelo, tingirPele } from "./aparencia.js";
import { COR_CABELO, criarCalota, criarFranja, criarMecha, foraDoCorpo, larguraPontuda, pontoNoCranio } from "./cabelo.js";
import { criarCabeloFisico } from "./cabelo-mechas.js";
import { SECOES_CORPO, criarManequimLowPoly } from "./malha-manequim.js";

/** Paleta: pele quente, bronze, ouro, tecido branco e gema azul. */
const CORES = {
  pele: 0xc9845a,
  bronze: 0xc98f4e,
  ouro: 0xd4a24a,
  tecido: 0xf3efe6,
  gema: 0x2f7fe0,
  cabelo: 0x1a1210,
};

/** Olhos e sobrancelhas escuros no rosto expressivo. */
const CORES_ROSTO = {
  irisEscura: "#1a100c",
  irisMedia: "#3d2418",
  irisClara: "#6a4030",
  contornoIris: "#120a08",
  sobrancelha: "#1c100c",
  labio: "#8a3d38",
  contornoBoca: "#5c2422",
};

const VOLUME_CALOTA = 1.08;

const ALTURA_SOLTA = 1.46;

/** Caminho de uma mecha longa: sai do crânio e desce até a cintura. */
function caminhoMecha(az, controles, sorteio) {
  const cabeca = [1.64, 1.56, 1.47].map((y, i) => pontoNoCranio(az, y, 0.01 + i * 0.008));
  const curva = new THREE.CatmullRomCurve3([...cabeca, ...controles.map(([x, y, z]) => new THREE.Vector3(x, y, z))]);
  const pontos = curva.getPoints(20);
  return pontos.map((p, i) => {
    const t = i / (pontos.length - 1);
    const fora = foraDoCorpo(p).normalize();
    const lado = new THREE.Vector3(-fora.z, 0, fora.x);
    return p.clone().addScaledVector(lado, Math.sin(t * Math.PI * 2.6 + sorteio() * 0.4) * 0.01 * t);
  });
}

/** Cabelo preto cheio: cortina larga nas costas e mechas laterais até a cintura. */
function mechasPrincesa(sorteio) {
  const lista = [];
  const adicionar = (pontos, meia) => {
    lista.push({
      pontos,
      geo: criarMecha(pontos, larguraPontuda(meia, 0.28, 0.9), 0.016, sorteio, COR_CABELO, foraDoCorpo),
      soltaDesde: Math.max(1, pontos.findIndex((p) => p.y < ALTURA_SOLTA)),
      folgaColisao: 0.02,
    });
  };
  for (let i = 0; i < 14; i += 1) {
    const az = THREE.MathUtils.lerp(1.72, Math.PI * 2 - 1.72, i / 13);
    const x = Math.sin(az) * 0.12;
    const fim = 0.94 + sorteio() * 0.05;
    adicionar(
      caminhoMecha(
        az,
        [
          [x * 1.08, 1.36, -0.12],
          [x * 1.2, 1.18, -0.125],
          [x * 1.15, fim, -0.11],
        ],
        sorteio,
      ),
      0.038,
    );
  }
  for (const lado of [1, -1]) {
    /* Do lado da ombreira a mecha da frente cai por trás do ombro. */
    const zFrente = lado > 0 ? -0.1 : 0.04;
    adicionar(
      caminhoMecha(
        1.05 * lado,
        [
          [0.13 * lado, 1.38, zFrente - 0.01],
          [0.15 * lado, 1.22, zFrente + 0.01],
          [0.145 * lado, 1.02, zFrente],
        ],
        sorteio,
      ),
      0.03,
    );
    adicionar(
      caminhoMecha(
        1.55 * lado,
        [
          [0.125 * lado, 1.36, -0.06],
          [0.14 * lado, 1.16, -0.08],
          [0.13 * lado, 0.98, -0.07],
        ],
        sorteio,
      ),
      0.032,
    );
  }
  return lista;
}

function criarMateriais() {
  const padrao = (cor, extra = {}) =>
    new THREE.MeshStandardMaterial({ color: cor, roughness: 0.42, metalness: 0.08, ...extra });
  return {
    bronze: padrao(CORES.bronze, { roughness: 0.32, metalness: 0.35 }),
    ouro: padrao(CORES.ouro, { roughness: 0.28, metalness: 0.72 }),
    tecido: padrao(CORES.tecido, { roughness: 0.82, metalness: 0, side: THREE.DoubleSide }),
    gema: padrao(0x163a78, { emissive: CORES.gema, emissiveIntensity: 0.35, roughness: 0.18, metalness: 0.2 }),
  };
}

/**
 * Pano solto no quadril direito, da cintura até abaixo do joelho.
 * `lado` -1 é a direita do corpo.
 */
export function geometriaPano(lado) {
  const linhas = [];
  const faixas = 17;
  const colunas = 5;
  for (let j = 0; j < faixas; j += 1) {
    const t = j / (faixas - 1);
    const y = 0.972 - t * 0.45;
    const linha = [];
    for (let i = 0; i < colunas; i += 1) {
      const u = i / (colunas - 1);
      const abre = 0.012 + u * 0.055 + t * 0.018;
      linha.push(
        new THREE.Vector3(
          lado * (0.12 + 0.064 * Math.sqrt(Math.min(1, t * 5)) + abre * 0.35),
          y - u * 0.012,
          0.03 - u * 0.05 - Math.sin(t * Math.PI) * 0.025,
        ),
      );
    }
    linhas.push(linha);
  }
  return malhaDeLinhas(linhas);
}

/**
 * Princesa low-poly: o mesmo esqueleto do manequim feminino, com pele quente,
 * cabelo preto longo, joias e armadura leve de bronze sobre a calça branca.
 * @returns {ReturnType<typeof criarManequimLowPoly> & {
 *   cabelo: ReturnType<typeof criarCabeloFisico>,
 *   pecas: Record<string, (vestida: boolean) => void>,
 * }}
 */
export function criarPrincesa() {
  const base = criarManequimLowPoly({ coresRosto: CORES_ROSTO, expressao: "serena" });
  const { articulacoes, modelo, disposaveis } = base;
  const mat = criarMateriais();
  disposaveis.push(...Object.values(mat));
  const sorteio = criarSorteio(73);
  const { adicionar, adicionarPrimitiva, faixa } = criarMontador(disposaveis, sorteio);

  tingirPele(base, CORES.pele);
  esconderPenteado(base);
  tingirCabelo(base, CORES.cabelo, {
    raiz: 0.28,
    tinta: 0.12,
    brilho: 0.28,
    corBrilho: [0.22, 0.2, 0.2],
  });

  const { PESCOCO, TORAX, CANELA } = SECOES_CORPO;
  const cabeca = modelo.Head;

  /* ---------- cabeça ---------- */
  const faixaCabeca = arcoTiara({ inclinacao: 0.22, folga: 0.012, volume: VOLUME_CALOTA + 0.02, passos: 28 });
  const tiara = adicionarPrimitiva(
    cabeca,
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(faixaCabeca), 40, 0.0065, 8),
    mat.ouro,
    [0, 0, 0],
  );
  tiara.name = "tiara";
  const gemaTesta = faixaCabeca[Math.floor(faixaCabeca.length / 2)];
  const gemaTiara = adicionarPrimitiva(cabeca, new THREE.OctahedronGeometry(0.012, 0), mat.gema, [gemaTesta.x, gemaTesta.y - 0.004, gemaTesta.z + 0.006]);
  gemaTiara.name = "gema-tiara";

  for (const lado of [1, -1]) {
    adicionarPrimitiva(
      cabeca,
      new THREE.TorusGeometry(0.016, 0.0026, 8, 18),
      mat.ouro,
      [0.09 * lado, 1.468, -0.012],
      [0, Math.PI / 2, 0],
    );
  }

  faixa(modelo.Neck, PESCOCO, 1.392, 1.384, 0.005, mat.ouro, 14);

  /* ---------- armadura e pulsos ---------- */
  criarArmaduraPrincesa(base, TORAX, mat);

  for (const l of ["Left", "Right"]) {
    const antebraco = articulacoes[`${l}ForeArm`];
    const pulseira = adicionarPrimitiva(
      antebraco,
      new THREE.TorusGeometry(0.024, 0.0045, 8, 16),
      mat.ouro,
      [0, -0.168, 0],
      [Math.PI / 2, 0, 0],
    );
    pulseira.name = "pulseira";
  }

  /* ---------- quadril e calça ---------- */
  criarCalcaPrincesa(base, CANELA, { tecido: mat.tecido, cinto: mat.bronze, friso: mat.ouro });
  const corpo = criarCorpoPrincesa(base, TORAX, CANELA);

  const pano = adicionar(modelo.Hips, geometriaPano(-1), mat.tecido);
  pano.name = "pano-lateral";

  /** Peças que saem do corpo: as malhas de cada uma e a forma do corpo por baixo. */
  const peca = (nomes, forma) => {
    const malhas = nomes.map((nome) => base.grupo.getObjectByName(nome));
    return (vestida) => {
      for (const m of malhas) m.visible = vestida;
      if (forma) definirFormaCorpo(corpo, forma, !vestida);
    };
  };
  const pecas = {
    "tiara-dourada": peca(["tiara", "gema-tiara"]),
    "armadura-bronze": peca(["top-bronze", "frisos-top", "gema-top", "ombreira", "frisos-ombreira"], "semTop"),
    "calca-branca": peca(["calca", "cinto-v", "frisos-cinto", "pano-lateral"], "semCalca"),
  };

  /* ---------- cabelo ---------- */
  const marcador = (pai, x, y, z) => {
    const no = new THREE.Object3D();
    no.position.set(x, y, z);
    pai.add(no);
    return no;
  };
  const colisores = [];
  for (const x of [-0.045, 0.045]) {
    colisores.push({ a: marcador(modelo.Spine2, x, 1.3, 0), b: marcador(modelo.Spine, x, 1.02, 0), raio: 0.085 });
    colisores.push({ a: marcador(modelo.Hips, x * 1.3, 0.95, -0.012), b: marcador(modelo.Hips, x * 1.3, 0.84, -0.022), raio: 0.1 });
  }
  for (const l of ["Left", "Right"]) {
    colisores.push({ a: articulacoes[`${l}Arm`], b: articulacoes[`${l}ForeArm`], raio: l === "Left" ? 0.09 : 0.06 });
    colisores.push({ a: articulacoes[`${l}UpLeg`], b: articulacoes[`${l}Leg`], raio: 0.08 });
  }
  const cabelo = criarCabeloFisico({
    cabeca,
    material: base.materialCabelo,
    sorteio,
    colisores,
    partesFixas: [criarCalota(sorteio, VOLUME_CALOTA), ...criarFranja(sorteio, { encurtar: 0.012 })],
    mechas: mechasPrincesa(sorteio),
  });
  disposaveis.push(...cabelo.disposaveis);
  for (const malha of cabelo.malhas) malha.name = "cabelo-princesa";

  base.grupo.updateMatrixWorld(true);
  cabelo.ligar();
  base.grupo.name = "princesa";
  base.cabeloPadrao = "longo";
  return {
    ...base,
    cabelo,
    pecas,
    seios: { lados: [], malhas: [] },
    gluteos: { lados: [] },
  };
}
