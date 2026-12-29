import * as THREE from "three";
import { criarConexao, criarInterior, dentroDaCaixa, validarPredio } from "../comum/contrato-predio.js";
import { criarDepuracaoPredio } from "../comum/depuracao.js";
import { criarKit, pertoDeGrade } from "../comum/kit/kit.js";
import { criarLuzInterior } from "../comum/luz/luz-interior.js";
import { criarMateriaisPredio, criarRecursosUniversidade } from "../comum/materiais/materiais.js";
import { criarPosicionamento } from "../comum/posicionamento.js";
import { DIRECAO_SOL, ENTRADAS, PONTO_INICIAL, PONTOS, ROTA, RUMO_INICIAL, SALAO, superficieEm } from "./layout/layout-ginasio.js";
import { montarAderecos } from "./secoes/aderecos.js";
import { montarArquibancadas, montarColisoes } from "./secoes/arquibancadas.js";
import { montarCasca } from "./secoes/casca.js";
import { montarCobertura } from "./secoes/cobertura.js";
import { montarEquipamentos, registrarMateriaisEquipamentos } from "./secoes/equipamentos.js";
import { criarAtmosferaGinasio } from "./sistemas/atmosfera.js";
import { SONDA, VOLUME_INTERNO, assarLuzGinasio } from "./sistemas/iluminacao.js";
import { criarPlantaGinasio } from "./sistemas/minimapa.js";
import { criarPisoGinasio } from "./sistemas/piso.js";

const LIMITES = { min: [-SALAO.x - 1.5, -0.3, -SALAO.z - 2.8], max: [SALAO.x + 1.5, SALAO.cumeeira + 0.5, SALAO.z + 2.8] };

/**
 * Monta o prédio do ginásio no lugar pedido. Não cria céu nem sol: quem hospeda cuida disso e
 * chama `capturarSonda` depois de pôr o prédio na cena.
 * @param {{ fisica?: object | null, origem?: [number,number,number], giro?: number,
 *   recursos?: ReturnType<typeof criarRecursosUniversidade>, sol?: [number,number,number] }} o
 *   sol: direção para o sol no mundo (opcional; orienta o rebatimento e os feixes)
 * @returns {import("../comum/contrato-predio.js").Predio}
 */
export function montarGinasio({ fisica = null, origem = [0, 0, 0], giro = 0, recursos = null, sol = null } = {}) {
  const pos = criarPosicionamento(origem, giro);
  const rec = recursos ?? criarRecursosUniversidade();
  const s = sol ? pos.direcaoParaLocal(sol) : null;
  const solLocal = s ? [s.x, s.y, s.z] : DIRECAO_SOL;

  const grupo = new THREE.Group();
  grupo.name = "predio-ginasio";
  grupo.position.fromArray(pos.origem);
  grupo.rotation.y = giro;
  grupo.updateMatrixWorld(true);

  const luz = criarLuzInterior({ posicionamento: pos, grade: assarLuzGinasio(solLocal), ruido: rec.ruido, sonda: SONDA });
  const mats = criarMateriaisPredio(rec, luz);
  registrarMateriaisEquipamentos(mats);

  const kit = criarKit({ nome: "ginasio", materiais: mats.m, posicionamento: pos, fisica });
  montarCasca(kit);
  montarCobertura(kit);
  montarColisoes(kit);
  montarArquibancadas(kit);
  const portas = montarEquipamentos(kit);
  montarAderecos(kit);
  grupo.add(kit.finalizar());

  const atmosfera = criarAtmosferaGinasio({ sol: solLocal, ruido: rec.ruido });
  grupo.add(atmosfera.grupo);
  const depuracao = criarDepuracaoPredio({ grupo, marcas: kit.marcas, interior: VOLUME_INTERNO, conexoes: ENTRADAS, rotas: [ROTA] });
  const piso = criarPisoGinasio({ grupo, recursos: rec, mats, posicionamento: pos, ocultar: () => [atmosfera.grupo, depuracao.grupo] });

  const conexoes = ENTRADAS.map((e) => criarConexao(pos, e, portas.get(e.id)));
  const pontos = Object.fromEntries(Object.entries({ inicio: { posicao: PONTO_INICIAL, rumo: RUMO_INICIAL }, ...PONTOS }).map(([id, p]) => [id, { posicao: pos.paraMundo(p.posicao), rumo: pos.rumoParaMundo(p.rumo) }]));
  const ajuste = luz.uniformes.uUniAjuste.value;
  const planta = criarPlantaGinasio({
    posicionamento: pos,
    ocultar: () => [kit.grupoDaZona("cobertura"), kit.grupoDaZona("cestas-teto"), atmosfera.grupo, depuracao.grupo],
    preparar: () => {
      ajuste.w = 0.25;
      return () => {
        ajuste.w = 1;
      };
    },
  });
  const tmp = { x: 0, y: 0, z: 0 };

  return validarPredio({
    id: "ginasio",
    nome: "Ginásio da Universidade",
    posicionamento: pos,
    grupo,
    colisores: kit.colisores,
    limites: pos.envolver(LIMITES),
    interior: criarInterior(pos, VOLUME_INTERNO),
    conexoes,
    conexao: (id) => conexoes.find((c) => c.id === id) ?? null,
    planta,
    pontos,
    luz,
    /* Sem escalada nos guarda-corpos nem dentro do salão, onde as bordas são grades e móveis. */
    permiteBorda: (labio) => !pertoDeGrade(kit.grades, pos.paraLocal(labio, tmp), 0.8) && !dentroDaCaixa(VOLUME_INTERNO, tmp, 0.5),
    superficieEm: (p) => superficieEm(pos.paraLocal(p, tmp)),
    capturarSonda: (renderer, cena) => luz.capturar(renderer, cena, { ocultar: [atmosfera.grupo, depuracao.grupo] }),
    atualizar(dt) {
      atmosfera.atualizar(dt);
      for (const p of portas.values()) p.atualizar(dt);
    },
    definirDepuracao: depuracao.definir,
    liberar() {
      grupo.removeFromParent();
      for (const x of [piso, atmosfera, depuracao, kit, mats, luz]) x.liberar();
      if (!recursos) rec.liberar();
    },
  });
}
