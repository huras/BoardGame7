/**
 * Fachada do rosto: motor (lógica pura) + renderizador (decalques na cabeça).
 * Uso: adicionar `grupo` no nó interno da cabeça e chamar `atualizar(dt)` a cada quadro;
 * a rotação aditiva sugerida para pescoço/cabeça sai em `estado.cabeca`.
 */
import { EMOCAO_REPOUSO } from "./emocoes.js";
import { criarMotorRosto } from "./motor-rosto.js";
import { criarRenderizadorRosto } from "./renderizador-rosto.js";

export { NOMES_EMOCOES, EMOCOES, expressaoDe } from "./emocoes.js";

export function criarRostoExpressivo(geoCabeca, opcoes = {}) {
  const motor = criarMotorRosto({ emocaoInicial: EMOCAO_REPOUSO, ...opcoes });
  const renderizador = criarRenderizadorRosto(geoCabeca, { cores: opcoes.cores, traco: opcoes.traco });
  renderizador.desenhar(motor.atualizar(0).pose);

  return {
    grupo: renderizador.grupo,
    disposaveis: renderizador.disposaveis,
    contagem: renderizador.contagem,
    atualizar(dt) {
      const estado = motor.atualizar(dt);
      renderizador.desenhar(estado.pose);
      return estado;
    },
    definirEmocao: motor.definirEmocao,
    falar: motor.falar,
    parar: motor.parar,
    definirAlvoOlhar: motor.definirAlvoOlhar,
    definirSeguirCursor: motor.definirSeguirCursor,
    definirCabecaAcompanha: motor.definirCabecaAcompanha,
    piscar: motor.piscar,
    get estado() {
      return motor.estado;
    },
    get emocao() {
      return motor.emocao;
    },
  };
}
