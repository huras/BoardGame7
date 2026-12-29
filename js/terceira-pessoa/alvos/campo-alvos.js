import * as THREE from "three";
import { criarAudioAlvos } from "./audio-alvos.js";
import { criarEfeitosAlvos } from "./efeitos-alvos.js";
import { criarRecursosAlvos } from "./recursos-alvos.js";
import { TIPOS_ALVO, criarAleatorio } from "./tipos-alvos.js";

const CORES_TEXTO = { acerto: "#ffffff", critico: "#ffd23f", ricochete: "#9fb3c8" };
/** A cada tantos acertos seguidos o multiplicador sobe meio ponto, até o teto. */
const SEQUENCIA = { passo: 4, incremento: 0.5, teto: 3 };
/** Altura em que o número de pontos nasce acima do ponto atingido (m). */
const ACIMA_DO_ACERTO = 0.25;

/**
 * Campo de alvos de um mapa: monta os alvos das definições, mantém os colisores seguindo a pose
 * de cada parte (alvos móveis), traduz o colisor atingido de volta para o alvo, toca som, solta
 * estilhaços e números e conta o placar (pontos, precisão, sequência com multiplicador).
 * @param {{
 *   fisica: Awaited<ReturnType<typeof import("../fisica-personagem.js").criarFisicaPersonagem>>,
 *   definicoes: { tipo: keyof typeof TIPOS_ALVO }[],
 * }} opcoes
 */
export function criarCampoAlvos({ fisica, definicoes }) {
  const grupo = new THREE.Group();
  grupo.name = "campo-alvos";
  const rec = criarRecursosAlvos();
  const efeitos = criarEfeitosAlvos(grupo);
  const audio = criarAudioAlvos();

  const alvos = definicoes.map((def, i) => {
    const construir = TIPOS_ALVO[def.tipo];
    if (!construir) throw new Error(`Tipo de alvo desconhecido: ${def.tipo}`);
    return construir(def, { rec, efeitos, audio, aleatorio: criarAleatorio(1000 + i * 7919) });
  });

  /** handle do colisor → alvo e parte atingidos */
  const porColisor = new Map();
  const colisoresEstaticos = [];
  const partes = [];
  /** Partes em que os mísseis travam (drones), com o colisor para checar linha de visada. */
  const travaveis = [];
  const centro = new THREE.Vector3();
  const giroRaiz = new THREE.Quaternion();
  const posicao = new THREE.Vector3();
  const rotacao = new THREE.Quaternion();

  for (const alvo of alvos) {
    grupo.add(alvo.raiz);
    alvo.raiz.updateMatrixWorld(true);
    alvo.raiz.getWorldQuaternion(giroRaiz);
    for (const { centro: c, meias } of alvo.estruturas ?? []) {
      alvo.raiz.localToWorld(centro.fromArray(c));
      colisoresEstaticos.push(
        fisica.adicionarCaixa(
          { x: centro.x, y: centro.y, z: centro.z },
          { x: meias[0], y: meias[1], z: meias[2] },
          { x: giroRaiz.x, y: giroRaiz.y, z: giroRaiz.z, w: giroRaiz.w },
        ),
      );
    }
    for (const parte of alvo.partes) {
      const colisor = fisica.adicionarColisorAlvo(parte.forma);
      porColisor.set(colisor.handle, { alvo, parte });
      partes.push({ parte, colisor });
      if (parte.travavel) travaveis.push({ parte, colisor });
    }
  }

  /** Raio aproximado da parte, para a explosão pegar a borda e não só o centro. */
  const raioDaForma = (forma) =>
    forma.tipo === "bola" ? forma.raio
      : forma.tipo === "cilindro" ? Math.max(forma.raio, forma.meiaAltura)
        : Math.max(forma.meias.x, forma.meias.y, forma.meias.z);

  function sincronizarColisores() {
    for (const { parte, colisor } of partes) {
      parte.objeto.getWorldPosition(posicao);
      parte.objeto.getWorldQuaternion(rotacao);
      fisica.posicionarColisor(colisor, posicao, rotacao);
      fisica.ativarColisor(colisor, parte.atingivel);
    }
  }

  const placar = { pontos: 0, tiros: 0, acertos: 0, sequencia: 0, melhorSequencia: 0, multiplicador: 1, versao: 0 };
  const mudou = () => {
    placar.versao += 1;
  };
  function quebrarSequencia() {
    if (placar.sequencia === 0) return;
    placar.sequencia = 0;
    placar.multiplicador = 1;
    mudou();
  }

  const pontoTexto = new THREE.Vector3();
  const soma = { chave: null, valor: 0, prefixo: "", sufixo: "" };
  const centroParte = new THREE.Vector3();
  /** Acerto reaproveitado pela explosão (os alvos copiam o que guardam). */
  const acertoArea = { colisor: null, ponto: new THREE.Vector3(), normal: new THREE.Vector3(), direcao: new THREE.Vector3(), nivel: 2, poder: 0 };
  const PRIORIDADE = { ricochete: 0, acerto: 1, critico: 2 };
  let relogio = 0;

  /**
   * Som, estilhaços, número flutuante e placar de um resultado.
   * @param {import("./tipos-alvos.js").Resultado} resultado
   * @param {THREE.Vector3} ponto
   * @param {THREE.Vector3} normal
   * @param {{ poder?: number, contarAcerto?: boolean, chave?: object | null }} opcoes
   *   contarAcerto: falso nos alvos extras da mesma explosão (precisão conta o disparo uma vez)
   *   chave: alvo atingido; acertos em rajada no mesmo alvo somam num único número
   */
  function pontuar(resultado, ponto, normal, { poder = 0, contarAcerto = true, chave = null }) {
    audio[resultado.som.nome]?.(resultado.som.altura);
    if (resultado.estilhacos) efeitos.estilhacar(ponto, normal, resultado.estilhacos);
    pontoTexto.copy(ponto).y += ACIMA_DO_ACERTO;

    if (resultado.tipo === "ricochete") {
      efeitos.pontuar(pontoTexto, resultado.rotulo ?? "", CORES_TEXTO.ricochete);
      return;
    }
    if (contarAcerto) placar.acertos += 1;
    placar.sequencia += 1;
    placar.melhorSequencia = Math.max(placar.melhorSequencia, placar.sequencia);
    placar.multiplicador = Math.min(
      SEQUENCIA.teto,
      1 + Math.floor(placar.sequencia / SEQUENCIA.passo) * SEQUENCIA.incremento,
    );
    const pontos = Math.round(resultado.pontos * (1 + poder * 0.5) * placar.multiplicador);
    placar.pontos += pontos;
    mudou();
    soma.chave = chave;
    soma.valor = pontos;
    soma.prefixo = resultado.rotulo ? `${resultado.rotulo} ` : "";
    soma.sufixo = placar.multiplicador > 1 ? ` ×${placar.multiplicador}` : "";
    efeitos.pontuar(pontoTexto, `${soma.prefixo}+${pontos}${soma.sufixo}`, CORES_TEXTO[resultado.tipo], chave ? soma : null);
  }

  return {
    grupo,
    placar,
    /** Um disparo saiu (qualquer arma; o míssil e a granada contam no lançamento). */
    registrarTiro() {
      placar.tiros += 1;
      mudou();
    },
    /** Tiro que acabou sem bater em nada. */
    registrarErro() {
      quebrarSequencia();
    },
    /**
     * Impacto de um projétil (em qualquer coisa). Devolve o resultado se foi num alvo.
     * @param {import("./tipos-alvos.js").Acerto & { colisor: { handle: number } | null }} acerto
     * @param {{ quebrarSeErrar?: boolean, contarAcerto?: boolean }} [opcoes]
     *   quebrarSeErrar: falso para tiros que atravessam ou que ainda podem acertar outra coisa
     *   contarAcerto: falso a partir do segundo alvo do mesmo tiro (precisão conta o disparo uma vez)
     * @returns {import("./tipos-alvos.js").Resultado | null}
     */
    registrarImpacto(acerto, { quebrarSeErrar = true, contarAcerto = true } = {}) {
      const ref = acerto.colisor ? porColisor.get(acerto.colisor.handle) : null;
      const resultado = ref?.parte.atingivel ? ref.alvo.atingir(ref.parte, acerto) : null;
      if (!resultado) {
        if (quebrarSeErrar) quebrarSequencia();
        return null;
      }
      pontuar(resultado, acerto.ponto, acerto.normal, { poder: acerto.poder, contarAcerto, chave: ref.alvo });
      return resultado;
    },
    /**
     * Dano em área: cada alvo com alguma parte atingível dentro do raio leva um acerto na parte
     * mais próxima, empurrado para fora do centro. Devolve o melhor resultado (para o marcador).
     * @param {{ ponto: THREE.Vector3, raio: number, nivel?: number }} explosao
     * @returns {import("./tipos-alvos.js").Resultado | null}
     */
    registrarExplosao({ ponto, raio, nivel = 2 }) {
      let melhor = null;
      let contados = 0;
      for (const alvo of alvos) {
        let escolhida = null;
        let menor = Infinity;
        for (const parte of alvo.partes) {
          if (!parte.atingivel) continue;
          parte.objeto.getWorldPosition(centroParte);
          const d = centroParte.distanceTo(ponto) - raioDaForma(parte.forma);
          if (d < raio && d < menor) {
            menor = d;
            escolhida = parte;
          }
        }
        if (!escolhida) continue;
        escolhida.objeto.getWorldPosition(acertoArea.ponto);
        acertoArea.direcao.subVectors(acertoArea.ponto, ponto);
        if (acertoArea.direcao.lengthSq() < 1e-6) acertoArea.direcao.set(0, 1, 0);
        acertoArea.direcao.normalize();
        acertoArea.normal.copy(acertoArea.direcao).negate();
        acertoArea.nivel = nivel;
        const resultado = alvo.atingir(escolhida, acertoArea);
        if (!resultado) continue;
        pontuar(resultado, acertoArea.ponto, acertoArea.normal, { contarAcerto: contados === 0, chave: alvo });
        if (resultado.tipo !== "ricochete") contados += 1;
        if (!melhor || PRIORIDADE[resultado.tipo] > PRIORIDADE[melhor.tipo]) melhor = resultado;
      }
      if (!melhor || melhor.tipo === "ricochete") quebrarSequencia();
      return melhor;
    },
    /**
     * Parte de alvo dona do colisor (granada que gruda e acompanha o alvo), ou null se for cenário.
     * @param {{ handle: number } | null} colisor
     */
    parteDoColisor(colisor) {
      return colisor ? (porColisor.get(colisor.handle)?.parte ?? null) : null;
    },
    /** Partes travadas pelos mísseis: `{ parte, colisor }` (lista fixa; filtrar por `atingivel`). */
    travaveis,
    /**
     * Parte atingível mais próxima de `ponto` dentro de `raioMax` (ímã da granada).
     * @param {THREE.Vector3} ponto
     * @param {number} raioMax
     * @param {THREE.Vector3} saida recebe o centro da parte
     */
    maisProxima(ponto, raioMax, saida) {
      let melhor = null;
      let menor = raioMax * raioMax;
      for (const { parte } of partes) {
        if (!parte.atingivel) continue;
        parte.objeto.getWorldPosition(centroParte);
        const d2 = centroParte.distanceToSquared(ponto);
        if (d2 < menor) {
          menor = d2;
          melhor = parte;
          saida.copy(centroParte);
        }
      }
      return melhor;
    },
    zerar() {
      Object.assign(placar, { pontos: 0, tiros: 0, acertos: 0, sequencia: 0, melhorSequencia: 0, multiplicador: 1 });
      mudou();
    },
    /** Move os alvos, atualiza os colisores e os efeitos. */
    atualizar(dt) {
      relogio += dt;
      for (const alvo of alvos) alvo.atualizar(dt, relogio);
      grupo.updateMatrixWorld(true);
      sincronizarColisores();
      efeitos.atualizar(dt);
    },
    get quantidade() {
      return alvos.length;
    },
    liberar() {
      grupo.removeFromParent();
      for (const { colisor } of partes) fisica.removerColisor(colisor);
      for (const colisor of colisoresEstaticos) fisica.removerColisor(colisor);
      porColisor.clear();
      efeitos.liberar();
      audio.liberar();
      rec.liberar();
    },
  };
}
