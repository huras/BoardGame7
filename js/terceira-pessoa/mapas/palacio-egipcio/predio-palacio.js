import * as THREE from "three";
import { criarInterior, dentroDaCaixa, plantaNoMundo, validarPredio } from "../universidade/comum/contrato-predio.js";
import { criarKit, pertoDeGrade } from "../universidade/comum/kit/kit.js";
import { criarFeixes } from "../universidade/comum/luz/feixes.js";
import { criarLuzInterior } from "../universidade/comum/luz/luz-interior.js";
import { criarPosicionamento } from "../universidade/comum/posicionamento.js";
import {
  AREA,
  DIRECAO_SOL,
  GRADES,
  PALACIO,
  PODIO,
  PONTO_INICIAL,
  PONTOS,
  PORTAS,
  RUMO_INICIAL,
  TERRACO_Y,
  VOLUME_INTERNO,
  salaEm,
  superficieEm,
} from "./layout/layout-palacio.js";
import { criarMateriaisPalacio, criarRecursosPalacio } from "./materiais/materiais.js";
import { montarPalacio } from "./secoes/montar-palacio.js";
import { SONDA, assarLuzPalacio } from "./sistemas/iluminacao.js";
import { criarPlantaPalacio } from "./sistemas/minimapa.js";

const LIMITES = { min: [PALACIO.x0 - 2, -1.8, PALACIO.z0 - 2], max: [PALACIO.x1 + 2, 38, PALACIO.z1 + 22] };

export function montarPredioPalacio({ fisica = null, origem = [0, 0, 0], giro = 0, recursos = null, sol = DIRECAO_SOL } = {}) {
  const pos = criarPosicionamento(origem, giro);
  const rec = recursos ?? criarRecursosPalacio();
  const grupo = new THREE.Group();
  grupo.name = "predio-palacio";
  grupo.position.fromArray(pos.origem);
  grupo.rotation.y = giro;
  grupo.updateMatrixWorld(true);

  const luz = criarLuzInterior({ posicionamento: pos, grade: assarLuzPalacio(sol), ruido: rec.ruido, sonda: SONDA, ganho: 1.25 });
  const mats = criarMateriaisPalacio(rec, luz);
  const kit = criarKit({ nome: "palacio", materiais: mats.m, posicionamento: pos, fisica });
  const portas = montarPalacio(kit);
  grupo.add(kit.finalizar());

  if (fisica) {
    kit.colisor(AREA.x0, -0.45, AREA.z0, AREA.x1, 0, AREA.z1, "piso");
  }

  const feixes = criarFeixes({
    aberturas: [
      { centro: [0, PODIO + 7.0, -5.5], u: [3.0, 0, 0], v: [0, 0, 5.2], alcance: 7.2, forca: 1 },
      { centro: [0, PODIO + 3.4, 1.0], u: [2.2, 0, 0], v: [0, 1.8, 0], alcance: 8, forca: 0.7 },
    ],
    direcao: [-sol[0], -sol[1], -sol[2]],
    ruido: rec.ruido,
    cor: 0xffc888,
    intensidade: 0.06,
    poeira: 700,
  });
  grupo.add(feixes.grupo);

  const tmp = { x: 0, y: 0, z: 0 };
  const pontos = Object.fromEntries(
    Object.entries({ inicio: { posicao: { x: PONTO_INICIAL[0], y: PONTO_INICIAL[1], z: PONTO_INICIAL[2] }, rumo: RUMO_INICIAL }, ...PONTOS }).map(([id, p]) => [
      id,
      { posicao: pos.paraMundo(p.posicao), rumo: pos.rumoParaMundo(p.rumo) },
    ]),
  );

  const predio = {
    id: "palacio-egipcio",
    nome: "Palácio Egípcio",
    posicionamento: pos,
    grupo,
    colisores: kit.colisores,
    limites: pos.envolver(LIMITES),
    interior: criarInterior(pos, VOLUME_INTERNO),
    conexoes: [],
    conexao: () => null,
    planta: null,
    pontos,
    portas,
    luz,
    permiteBorda: (labio) => !pertoDeGrade(kit.grades, pos.paraLocal(labio, tmp), 0.8) && !dentroDaCaixa({ min: [-13, TERRACO_MIN, -22.4], max: [13, TERRACO_Y + 1, 1.4] }, tmp, 0.2),
    superficieEm: (p) => superficieEm(pos.paraLocal(p, tmp)),
    salaEm: (p) => salaEm(pos.paraLocal(p, tmp).x, tmp.z, tmp.y),
    capturarSonda: (renderer, cena) => luz.capturar(renderer, cena, { ocultar: [feixes.grupo] }),
    atualizar(dt) {
      feixes.atualizar(dt);
      for (const p of portas.values()) p.atualizar(dt);
    },
    definirDepuracao() {},
    liberar() {
      grupo.removeFromParent();
      for (const x of [feixes, kit, mats, luz]) x.liberar();
      if (!recursos) rec.liberar();
    },
  };

  predio.planta = criarPlantaPalacio({
    posicionamento: pos,
    ocultar: () => [kit.grupoDaZona("terraco"), kit.grupoDaZona("casca"), feixes.grupo],
    preparar: () => {
      luz.uniformes.uUniAjuste.value.w = 0.3;
      return () => {
        luz.uniformes.uUniAjuste.value.w = 1;
      };
    },
    estadoPorta: (id) => {
      const porta = portas.get(id);
      const def = PORTAS.find((p) => p.id === id);
      if (!def?.folhas) return "livre";
      if (porta?.aberta) return "livre";
      return def.tranca ? "trancada" : "livre";
    },
  });

  return validarPredio(predio);
}

const TERRACO_MIN = TERRACO_Y - 0.65;

export { GRADES, plantaNoMundo };
