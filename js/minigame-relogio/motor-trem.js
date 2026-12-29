import { PARAMS_RELOGIO } from "./params.js";
import { distanciaXZ, clampar } from "./utilitarios.js";

function dentesEfetivos(peca) {
  if (peca.userData.dentes > 0) return peca.userData.dentes;
  if (peca.userData.ehDrive) {
    const modulo = 0.018;
    return Math.max(8, Math.round((2 * (peca.userData.raioPasso ?? 0.14)) / modulo));
  }
  return 0;
}

function raioMalha(peca) {
  return peca.userData.raioPasso ?? 0;
}

/**
 * Grafo de malha cinemático: propaga ω por razão de dentes.
 */
export function criarMotorTrem(params = PARAMS_RELOGIO) {
  /** @type {object[]} */
  let arestas = [];
  let sujo = true;
  let emperrado = false;
  let precisaoMedia = 0;
  let torqueResidual = 0;
  let ticksEscape = 0;
  let faseEscape = 0;
  let rodando = false;
  let omegaDrive = 0;

  function marcarSujo() {
    sujo = true;
  }

  /**
   * @param {import('three').Object3D[]} pecas
   * @param {Map<string, { def: object, mesh: import('three').Object3D, pecas: import('three').Object3D[] }>} eixos
   */
  function reconstruirGrafo(pecas, eixos) {
    arestas = [];
    const malhaveis = pecas.filter(
      (p) =>
        p.userData.encaixada &&
        (p.userData.dentes > 0 || p.userData.ehDrive)
    );

    for (let i = 0; i < malhaveis.length; i += 1) {
      for (let j = i + 1; j < malhaveis.length; j += 1) {
        const a = malhaveis[i];
        const b = malhaveis[j];
        if (a.userData.eixoId === b.userData.eixoId) continue;

        const ra = raioMalha(a);
        const rb = raioMalha(b);
        const dist = distanciaXZ(a.position.x, a.position.z, b.position.x, b.position.z);
        const ideal = ra + rb;
        const erro = Math.abs(dist - ideal);
        const tol =
          a.userData.ehDrive || b.userData.ehDrive
            ? params.toleranciaMalha * 1.8
            : params.toleranciaMalha;
        if (erro > tol) continue;

        const na = dentesEfetivos(a);
        const nb = dentesEfetivos(b);
        if (na <= 0 || nb <= 0) continue;

        const precisao = clampar(1 - erro / tol, 0, 1);
        // ω_b = ω_a * (-na/nb)
        const razaoBa = -na / nb;
        arestas.push({ a, b, razaoBa, precisao });
      }
    }

    for (const { pecas: noEixo } of eixos.values()) {
      const uteis = noEixo.filter((p) => p.userData.encaixada);
      for (let i = 1; i < uteis.length; i += 1) {
        arestas.push({
          a: uteis[0],
          b: uteis[i],
          razaoBa: 1,
          precisao: 1,
          coaxial: true,
        });
      }
    }

    const escape = pecas.find((p) => p.userData.ehEscape && p.userData.encaixada);
    const ancora = pecas.find((p) => p.userData.ehAncora && p.userData.encaixada);
    if (escape && ancora) {
      const dist = distanciaXZ(
        escape.position.x,
        escape.position.z,
        ancora.position.x,
        ancora.position.z
      );
      const ideal =
        (escape.userData.raioPasso ?? 0.15) + (ancora.userData.raioPasso ?? 0.13) * 0.9;
      if (Math.abs(dist - ideal) < params.toleranciaMalha * 2.5) {
        arestas.push({
          a: escape,
          b: ancora,
          razaoBa: -0.4,
          precisao: 0.9,
          escape: true,
        });
      }
    }

    precisaoMedia =
      arestas.length === 0
        ? 0
        : arestas.reduce((s, e) => s + e.precisao, 0) / arestas.length;

    sujo = false;
  }

  /**
   * @param {import('three').Object3D[]} pecas
   * @param {Map} eixos
   */
  function propagarOmega(pecas, eixos) {
    emperrado = false;
    torqueResidual = 0;

    for (const p of pecas) {
      p.userData.omegaAlvo = null;
      p.userData.omega = 0;
    }

    if (!rodando) return;

    /** @type {Map<object, number>} */
    const visitado = new Map();
    const fila = [];

    // fontes: peças em eixos drive, ou peças ehDrive
    for (const [id, eixo] of eixos.entries()) {
      if (!eixo.def.drive) continue;
      for (const p of eixo.pecas) {
        if (!p.userData.encaixada) continue;
        visitado.set(p, omegaDrive);
        p.userData.omegaAlvo = omegaDrive;
        fila.push(p);
      }
    }

    for (const p of pecas) {
      if (!p.userData.ehDrive || !p.userData.encaixada) continue;
      if (visitado.has(p)) continue;
      visitado.set(p, omegaDrive);
      p.userData.omegaAlvo = omegaDrive;
      fila.push(p);
    }

    while (fila.length) {
      const atual = fila.shift();
      const omegaAtual = visitado.get(atual);

      for (const aresta of arestas) {
        let vizinho = null;
        let omegaNovo = 0;

        if (aresta.a === atual) {
          vizinho = aresta.b;
          omegaNovo = omegaAtual * aresta.razaoBa;
        } else if (aresta.b === atual) {
          vizinho = aresta.a;
          // ω_b = ω_a * razaoBa ⇒ ω_a = ω_b / razaoBa
          omegaNovo =
            Math.abs(aresta.razaoBa) < 1e-8 ? 0 : omegaAtual / aresta.razaoBa;
        }
        if (!vizinho) continue;

        if (visitado.has(vizinho)) {
          const prev = visitado.get(vizinho);
          if (Math.abs(prev - omegaNovo) > 0.12) {
            emperrado = true;
            torqueResidual = Math.max(
              torqueResidual,
              Math.abs(prev - omegaNovo)
            );
          }
          continue;
        }
        visitado.set(vizinho, omegaNovo);
        vizinho.userData.omegaAlvo = omegaNovo;
        fila.push(vizinho);
      }
    }

    for (const p of pecas) {
      p.userData.omega = emperrado ? 0 : p.userData.omegaAlvo ?? 0;
    }
  }

  /**
   * @param {number} dt
   * @param {import('three').Object3D[]} pecas
   * @param {Map} eixos
   */
  function passo(dt, pecas, eixos) {
    if (sujo) reconstruirGrafo(pecas, eixos);
    propagarOmega(pecas, eixos);

    if (emperrado || !rodando) {
      for (const p of pecas) p.userData.omega = 0;
      return obterEstado();
    }

    for (const p of pecas) {
      if (!p.userData.encaixada) continue;
      const w = p.userData.omega ?? 0;
      p.userData.angulo = (p.userData.angulo ?? 0) + w * dt;
      p.rotation.y = p.userData.angulo;

      if (p.userData.ehAncora && Math.abs(w) > 0.01) {
        faseEscape += dt * 8;
        p.rotation.z = Math.sin(faseEscape) * 0.22;
      } else if (p.userData.ehAncora) {
        p.rotation.z = 0;
      }
    }

    const escape = pecas.find((p) => p.userData.ehEscape && p.userData.encaixada);
    if (escape && Math.abs(escape.userData.omega) > 0.05) {
      ticksEscape += Math.abs(escape.userData.omega) * dt * 2.2;
    }

    return obterEstado();
  }

  function iniciarCorda(omega = params.omegaCorda) {
    rodando = true;
    omegaDrive = omega;
    emperrado = false;
    ticksEscape = 0;
    faseEscape = 0;
    sujo = true;
  }

  function parar() {
    rodando = false;
    omegaDrive = 0;
  }

  function obterEstado() {
    return {
      arestas: arestas.length,
      precisaoMedia,
      emperrado,
      torqueResidual,
      ticksEscape,
      rodando,
      omegaDrive,
    };
  }

  function razaoEntreEixos(eixos, idA, idB) {
    const ea = eixos.get(idA);
    const eb = eixos.get(idB);
    if (!ea || !eb) return null;

    const escolher = (lista) =>
      lista.find((p) => p.userData.dentes > 0) ||
      lista.find((p) => p.userData.ehDrive) ||
      lista[0];

    const pa = escolher(ea.pecas);
    const pb = escolher(eb.pecas);
    if (!pa || !pb) return null;
    const wa = pa.userData.omegaAlvo;
    const wb = pb.userData.omegaAlvo;
    if (wa == null || wb == null || Math.abs(wa) < 1e-6) return null;
    return wb / wa;
  }

  return {
    marcarSujo,
    reconstruirGrafo,
    passo,
    iniciarCorda,
    parar,
    obterEstado,
    razaoEntreEixos,
    get arestas() {
      return arestas;
    },
  };
}
