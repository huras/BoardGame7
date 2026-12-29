/**
 * Regras do dash, sem física nem malha: quando começa (buffer, recarga, cargas no ar),
 * direção travada na partida, curva de velocidade e fim. O controlador chama `passo` antes de
 * mover a cápsula e `contato` com o resultado do movimento; pular no chão durante o dash
 * chama `cancelar` (o embalo segue no pulo).
 * @param {import("./perfis-dash.js").PerfilDash} perfil
 */
export function criarMaquinaDash(perfil) {
  let ativo = false;
  let t = 0;
  let recarga = 0;
  let buffer = Infinity;
  let apoiado = true;
  let cargas = perfil.cargasAr;

  const eventos = { comecou: false, terminou: false };
  const saida = {
    ativo: false,
    /** Direção horizontal travada na partida (unitária). */
    dir: { x: 0, z: 1 },
    /** Velocidade horizontal do quadro (m/s). */
    velocidade: 0,
    /** Força do propulsor (0..1): máxima na partida, apaga até o fim. */
    empuxo: 0,
    /** Começou no ar (a gravidade fica suspensa enquanto durar). */
    noAr: false,
    cargasAr: cargas,
    eventos,
  };

  function terminar() {
    ativo = false;
    recarga = perfil.recarga;
    eventos.terminou = true;
  }

  /**
   * @param {number} dt
   * @param {{ apertou: boolean, dirX: number, dirZ: number }} pedido
   *   dirX/dirZ: direção desejada no mundo (não precisa ser unitária; zero mantém a última)
   */
  function passo(dt, { apertou, dirX, dirZ }) {
    eventos.comecou = false;
    eventos.terminou = false;
    buffer = apertou ? 0 : buffer + dt;
    if (ativo) {
      t += dt;
      if (t >= perfil.duracao) terminar();
    } else {
      recarga = Math.max(0, recarga - dt);
    }

    if (!ativo && buffer <= perfil.buffer && recarga <= 0 && (apoiado || cargas > 0)) {
      const modulo = Math.hypot(dirX, dirZ);
      if (modulo > 1e-6) {
        saida.dir.x = dirX / modulo;
        saida.dir.z = dirZ / modulo;
      }
      if (!apoiado) cargas -= 1;
      saida.noAr = !apoiado;
      ativo = true;
      t = 0;
      buffer = Infinity;
      eventos.comecou = true;
    }

    const u = ativo ? Math.min(1, t / perfil.duracao) : 1;
    saida.ativo = ativo;
    saida.velocidade = ativo
      ? perfil.velocidadeFinal + (perfil.velocidadeInicial - perfil.velocidadeFinal) * (1 - u) ** 2
      : 0;
    saida.empuxo = ativo ? Math.sqrt(1 - u) : 0;
    saida.cargasAr = cargas;
    return saida;
  }

  /** @param {boolean} apoiadoNovo */
  function contato(apoiadoNovo) {
    apoiado = apoiadoNovo;
    if (apoiado) {
      cargas = perfil.cargasAr;
      saida.cargasAr = cargas;
    }
  }

  function cancelar() {
    if (!ativo) return;
    terminar();
    saida.ativo = false;
    saida.velocidade = 0;
    saida.empuxo = 0;
  }

  function reiniciar() {
    ativo = false;
    t = 0;
    recarga = 0;
    buffer = Infinity;
    apoiado = true;
    cargas = perfil.cargasAr;
    Object.assign(saida, { ativo: false, velocidade: 0, empuxo: 0, noAr: false, cargasAr: cargas });
    eventos.comecou = false;
    eventos.terminou = false;
  }

  return {
    passo,
    contato,
    cancelar,
    reiniciar,
    saida,
    get ativo() {
      return ativo;
    },
  };
}
