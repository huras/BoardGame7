/**
 * Grupo de ossos de mola de uma região do corpo (seios, glúteos...), com presets trocáveis em tempo real.
 *
 * Cada lado é uma cadeia de elos, da raiz para a ponta. Elos filhos recebem uma mola mais rápida e
 * leve, dando o "segundo balanço" da ponta. Os lados têm frequências levemente diferentes: dois
 * lados idênticos balançando em fase parecem um bloco só.
 */
import { MOLA_PADRAO, criarOssoMola } from "./osso-mola.js";

const ASSIMETRIA = [0.97, 1.03];
const FILHO = { frequencia: 1.6, intensidade: 0.6 };

/**
 * @typedef {{
 *   osso: import("three").Object3D,
 *   centroLocal: import("three").Vector3,
 *   seguidores?: import("three").Object3D[],
 *   modo?: "giro" | "translacao",
 *   tamanho?: number,
 * }} Elo
 */

/**
 * @param {{
 *   lados: Elo[][],
 *   presets: Record<string, { rotulo: string } & Partial<typeof MOLA_PADRAO>>,
 *   preset?: string | null,
 * }} opcoes
 */
export function criarTecidoMole({ lados, presets, preset = null }) {
  const molas = lados.flatMap((elos, lado) =>
    elos.map(({ osso, centroLocal, seguidores, ...fixas }, i) => ({
      mola: criarOssoMola(osso, { centroLocal, seguidores, ...fixas }),
      fixas,
      lado,
      filho: i > 0,
    })),
  );
  let ativo = null;

  function definirPreset(id) {
    if (!id || !presets[id]) {
      ativo = null;
      for (const { mola } of molas) mola.restaurar();
      return;
    }
    const { rotulo, ...parametros } = presets[id];
    for (const { mola, fixas, lado, filho } of molas) {
      const escalaFilho = filho ? FILHO : { frequencia: 1, intensidade: 1 };
      mola.configurar({
        ...MOLA_PADRAO,
        ...parametros,
        ...fixas,
        frequencia: parametros.frequencia * escalaFilho.frequencia * ASSIMETRIA[lado % 2],
        intensidade: (parametros.intensidade ?? 1) * escalaFilho.intensidade,
      });
    }
    if (!ativo) for (const { mola } of molas) mola.reiniciar();
    ativo = id;
  }

  /** Depois da animação do quadro; as cadeias já estão na ordem pai → filho. */
  function atualizar(dt) {
    if (!ativo) return;
    for (const { mola } of molas) mola.atualizar(dt);
  }

  /** Mesma velocidade (m/s, mundo) para as raízes; os filhos herdam pelo movimento do pai. */
  function empurrar(deltaVelocidade) {
    if (!ativo) return;
    for (const { mola, filho } of molas) if (!filho) mola.empurrar(deltaVelocidade);
  }

  function reiniciar() {
    if (ativo) for (const { mola } of molas) mola.reiniciar();
  }

  definirPreset(preset);
  return { atualizar, definirPreset, empurrar, reiniciar, molas, presetAtivo: () => ativo };
}
