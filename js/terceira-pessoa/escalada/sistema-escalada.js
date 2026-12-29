import * as THREE from "three";
import { TRANSICOES_ESCALADA } from "../animacao/grafo-locomocao.js";
import { criarMaquinaEscalada } from "./maquina-escalada.js";
import { DEGRAUS_POR_CICLO, FOLGA_PUNHO, alturaDegrau, paraLocal, pegadasDoCorpo, rumoDaEscada } from "./metrica-escada.js";

const COS_45 = Math.cos(Math.PI / 4);

const CONFIG = {
  /** Pé da escada: faixa à frente do plano dos degraus, altura dos pés e comando para ela por `espera` s. */
  chao: { frenteMin: 0.2, frenteMax: 0.8, altura: 0.35, cos: COS_45, espera: 0.1 },
  /** Topo: em pé no piso de cima, atrás do plano, andando para a borda. */
  topo: { frenteMin: -1.3, frenteMax: -0.05, altura: 0.35, cos: COS_45, espera: 0.15 },
  /** No ar: caindo ou subindo devagar, perto do plano e indo para ele. */
  ar: { frenteMin: 0.1, frenteMax: 0.75, vyMax: 3, folgaLado: 0.1, folgaU: 0.3, cos: Math.cos(Math.PI / 3), aproximando: 0.5 },
  /** Depois de largar, não agarra de novo por este tempo (s). */
  bloqueio: 0.4,
  /** Pulo para trás: para longe dos degraus e para cima (m/s). */
  pulo: { tras: 3, cima: 3.5 },
  /** Distância mínima da cápsula ao plano dos degraus ao largar (m): raio + meia placa + folga. */
  afastar: 0.36,
  /** Raio dos avisos "Subir/Descer a escada" (E). */
  raioAviso: 1.4,
  /** Cilindro que confere se cabe ficar de pé no fim da saída por cima. */
  saida: { meiaAltura: 0.75, raio: 0.25, folgaChao: 0.1 },
};

/**
 * Escadas de marinheiro do mapa: decide quando ela agarra (pé da escada andando para ela, no ar ou
 * pelo piso de cima, e o E dos avisos), roda a máquina de escalada e diz onde o corpo fica.
 *
 * O corpo é ancorado pela mão esquerda: no quadro 0 dos clipes ela está num degrau, então a raiz
 * fica onde essa pegada cai no degrau certo (`alvo`). O jogo mistura a pose de locomoção (cápsula,
 * ou `origem` capturada ao agarrar) com o alvo no mesmo peso do crossfade do grafo; a cápsula só
 * acompanha o quadril (câmera, interação, inimigas) e volta a mandar quando ela larga.
 *
 * @param {{ fisica: any, capsula: any }} p
 */
export function criarSistemaEscalada({ fisica, capsula }) {
  const maquina = criarMaquinaEscalada(TRANSICOES_ESCALADA);
  /** @type {import("./metrica-escada.js").DescritorEscada[]} */
  let escadas = [];
  let campo = null;
  const idsAvisos = [];
  /** Medidas dos clipes no corpo atual (null sem os clipes de escada). */
  let subida = null;
  let topo = null;

  /** @type {import("./metrica-escada.js").DescritorEscada | null} */
  let escada = null;
  let pegada = { montar: 0, topo: 0, ciclos: 0 };
  let rumoEscada = 0;
  const esquerda = { x: 0, z: 0 };
  /** Pedido do E: agarra no próximo quadro. */
  let pedido = null;
  let bloqueio = 0;
  const espera = new Map();
  const local = { frente: 0, lado: 0, altura: 0 };

  const alvo = { posicao: new THREE.Vector3(), rumo: 0 };
  const origem = { posicao: new THREE.Vector3(), rumo: 0 };
  /** Onde ela fica depois de largar (o jogo teleporta ou impulsiona o controlador). */
  const destino = { posicao: new THREE.Vector3(), rumo: 0, velocidade: new THREE.Vector3() };
  const centroSaida = new THREE.Vector3();

  /** Ponto no plano a partir do centro do plano dos degraus: `frente` ao longo da normal, `lado` à esquerda de quem sobe. */
  function pontoNaEscada(frente, lado, y, saida) {
    const { base, normal } = escada;
    return saida.set(base.x + normal.x * frente + esquerda.x * lado, y, base.z + normal.z * frente + esquerda.z * lado);
  }

  /** Raiz do corpo com a mão esquerda do quadro 0 no degrau `k` (medidas do clipe `m`). */
  function raizNoDegrau(m, k, saida) {
    const y = alturaDegrau(escada, k) + FOLGA_PUNHO.altura - m.maoRef;
    return pontoNaEscada(m.maosFrente + FOLGA_PUNHO.frente, -m.maosLado, y, saida);
  }

  function escolherEscada(e) {
    escada = e;
    rumoEscada = rumoDaEscada(e);
    // Esquerda de quem olha para os degraus (+x local do corpo).
    esquerda.x = Math.cos(rumoEscada);
    esquerda.z = -Math.sin(rumoEscada);
    pegada = pegadasDoCorpo(e, { maoMontar: subida.metros.maoMontar, maoTopo: topo.metros.maoTopo });
  }

  function saidaLivre() {
    if (!escada.saidaTopo) return false;
    raizNoDegrau(topo.metros, pegada.topo, centroSaida);
    centroSaida.x += esquerda.x * topo.metros.fimLado - escada.normal.x * topo.metros.fimFrente;
    centroSaida.z += esquerda.z * topo.metros.fimLado - escada.normal.z * topo.metros.fimFrente;
    centroSaida.y = escada.topo + CONFIG.saida.folgaChao + CONFIG.saida.meiaAltura;
    return fisica.cilindroLivre(centroSaida, CONFIG.saida.meiaAltura, CONFIG.saida.raio);
  }

  function parametros(u = 0) {
    return {
      ciclos: pegada.ciclos,
      duracaoCiclo: subida.duracao,
      fasesDescanso: subida.fasesDescanso,
      duracaoTopo: topo.duracao,
      inicioReversoTopo: topo.inicioReverso,
      metrosCiclo: DEGRAUS_POR_CICLO * escada.passo,
      saidaLivre: saidaLivre(),
      u,
    };
  }

  /** Começa a escalada; `corpo` é a pose de locomoção de onde o corpo sai na mistura. */
  function comecar(e, modo, corpo, u = 0) {
    escolherEscada(e);
    if (pegada.ciclos < 1 && modo !== "ar") return false;
    if (!maquina.agarrar(modo, parametros(u))) return false;
    origem.posicao.copy(corpo.posicao);
    origem.rumo = corpo.rumo;
    pedido = null;
    espera.clear();
    atualizarAlvo();
    return true;
  }

  /** Larga sem evento (renascer, troca de mapa ou de corpo). */
  function soltar() {
    maquina.soltar();
    pedido = null;
    espera.clear();
  }

  /** Comando segurado por `tempo` s seguidos para a mesma escada e ponta. */
  function segurou(chave, ok, dt, tempo) {
    if (!ok) {
      espera.delete(chave);
      return false;
    }
    const t = (espera.get(chave) ?? 0) + dt;
    espera.set(chave, t);
    return t >= tempo;
  }

  /**
   * Vê se ela agarra uma escada neste quadro (antes do movimento). Devolve se começou.
   * @param {number} dt
   * @param {{
   *   e: { mover: { x: number, y: number } },
   *   guinadaCamera: number,
   *   apoiado: boolean,
   *   velocidade: { x: number, y: number, z: number },
   *   corpo: { posicao: THREE.Vector3, rumo: number },
   * }} q
   */
  function tentarAgarrar(dt, { e, guinadaCamera, apoiado, velocidade, corpo }) {
    bloqueio = Math.max(0, bloqueio - dt);
    if (maquina.ativa || !subida || !topo || !escadas.length) {
      pedido = null;
      return false;
    }
    if (pedido) {
      const { escada: alvoPedido, ponta } = pedido;
      pedido = null;
      if (comecar(alvoPedido, ponta === "topo" ? "topo" : "chao", corpo)) return true;
    }
    if (bloqueio > 0) return false;

    // Direção pedida no mundo, relativa à câmera (como no controlador).
    const sg = Math.sin(guinadaCamera);
    const cg = Math.cos(guinadaCamera);
    const mx = e.mover.x;
    const my = e.mover.y;
    const intensidade = Math.hypot(mx, my);
    const dx = intensidade > 0.2 ? (cg * mx - sg * my) / intensidade : 0;
    const dz = intensidade > 0.2 ? (-sg * mx - cg * my) / intensidade : 0;
    const p = capsula.posicao;

    for (const candidata of escadas) {
      paraLocal(candidata, p, local);
      const meia = candidata.largura / 2;
      const { x: nx, z: nz } = candidata.normal;
      const paraEscada = -(dx * nx + dz * nz);
      if (apoiado) {
        const c = CONFIG.chao;
        const naBase =
          local.frente >= c.frenteMin && local.frente <= c.frenteMax && Math.abs(local.lado) < meia && Math.abs(local.altura) < c.altura;
        if (segurou(`${candidata.id}:chao`, naBase && paraEscada >= c.cos, dt, c.espera)) {
          if (comecar(candidata, "chao", corpo)) return true;
        }
        const t = CONFIG.topo;
        const noTopo =
          candidata.saidaTopo &&
          local.frente >= t.frenteMin &&
          local.frente <= t.frenteMax &&
          Math.abs(local.lado) < meia &&
          Math.abs(p.y - candidata.topo) < t.altura;
        if (segurou(`${candidata.id}:topo`, noTopo && -paraEscada >= t.cos, dt, t.espera)) {
          if (comecar(candidata, "topo", corpo)) return true;
        }
        continue;
      }
      const a = CONFIG.ar;
      if (velocidade.y > a.vyMax) continue;
      if (local.frente < a.frenteMin || local.frente > a.frenteMax || Math.abs(local.lado) > meia + a.folgaLado) continue;
      const aproximando = -(velocidade.x * nx + velocidade.z * nz);
      if (paraEscada < a.cos && aproximando < a.aproximando) continue;
      escolherEscada(candidata);
      const m = subida.metros;
      const k = (p.y + m.quadrilEmPe - m.quadril0 + m.maoRef - FOLGA_PUNHO.altura - candidata.primeiro) / candidata.passo;
      const u = (k - pegada.montar) / DEGRAUS_POR_CICLO;
      if (u < -a.folgaU || u > pegada.ciclos + a.folgaU) continue;
      if (comecar(candidata, "ar", corpo, u)) return true;
    }
    return false;
  }

  /** Raiz do corpo para o estado atual da máquina. */
  function atualizarAlvo() {
    const s = maquina.saida;
    if (s.clipe === "topo") raizNoDegrau(topo.metros, pegada.topo, alvo.posicao);
    else raizNoDegrau(subida.metros, pegada.montar + DEGRAUS_POR_CICLO * s.u, alvo.posicao);
    alvo.rumo = rumoEscada;
  }

  /** Cápsula no plano, afastada dos degraus o bastante para não nascer dentro da placa. */
  function afastarDoPlano(ponto) {
    paraLocal(escada, ponto, local);
    const falta = CONFIG.afastar - Math.abs(local.frente);
    if (falta > 0) {
      const lado = local.frente >= 0 ? 1 : -1;
      ponto.x += escada.normal.x * falta * lado;
      ponto.z += escada.normal.z * falta * lado;
    }
    return ponto;
  }

  function prepararDestino(eventos) {
    destino.velocidade.set(0, 0, 0);
    if (eventos.saiuTopo) {
      raizNoDegrau(topo.metros, pegada.topo, destino.posicao);
      destino.posicao.x += esquerda.x * topo.metros.fimLado - escada.normal.x * topo.metros.fimFrente;
      destino.posicao.z += esquerda.z * topo.metros.fimLado - escada.normal.z * topo.metros.fimFrente;
      destino.posicao.y = escada.topo;
      destino.rumo = rumoEscada;
    } else if (eventos.saiuBase) {
      destino.posicao.set(alvo.posicao.x, escada.chao, alvo.posicao.z);
      afastarDoPlano(destino.posicao);
      destino.rumo = rumoEscada;
    } else if (eventos.pulou) {
      destino.posicao.copy(capsula.posicao);
      afastarDoPlano(destino.posicao);
      destino.rumo = Math.atan2(escada.normal.x, escada.normal.z);
      destino.velocidade.set(escada.normal.x * CONFIG.pulo.tras, CONFIG.pulo.cima, escada.normal.z * CONFIG.pulo.tras);
    }
    bloqueio = CONFIG.bloqueio;
  }

  /**
   * Um quadro na escada. Depois de um evento de saída, `destino` diz onde ela fica.
   * @param {number} dt
   * @param {{ mover: { y: number }, pular: boolean, descer: boolean, correr: boolean }} e
   */
  function passo(dt, e) {
    const s = maquina.passo(dt, { subir: e.mover.y, pular: e.pular, deslizar: e.descer, rapido: e.correr });
    if (s.eventos.saiuTopo || s.eventos.saiuBase || s.eventos.pulou) prepararDestino(s.eventos);
    else atualizarAlvo();
    return s;
  }

  /** A cápsula segue o quadril (câmera, avisos e inimigas enxergam onde ela está). */
  function acompanharQuadril(quadril) {
    if (!maquina.ativa || !subida) return;
    capsula.teleportar(quadril.x, quadril.y - subida.metros.quadrilEmPe, quadril.z);
  }

  /** Avisos E no pé e no topo de cada escada. */
  function registrarAvisos() {
    for (const e of escadas) {
      const { base, normal } = e;
      const avisos = [
        {
          id: `escada:${e.id}:chao`,
          posicao: { x: base.x + normal.x * 0.6, y: e.chao, z: base.z + normal.z * 0.6 },
          normal: { x: normal.x, z: normal.z },
          rotulo: "Subir a escada",
          ponta: "chao",
        },
      ];
      if (e.saidaTopo) {
        avisos.push({
          id: `escada:${e.id}:topo`,
          posicao: { x: base.x - normal.x * 0.6, y: e.topo, z: base.z - normal.z * 0.6 },
          normal: { x: -normal.x, z: -normal.z },
          rotulo: "Descer a escada",
          ponta: "topo",
        });
      }
      for (const { ponta, ...aviso } of avisos) {
        campo.adicionar({
          ...aviso,
          raio: CONFIG.raioAviso,
          tipo: "escada",
          disponivel: () => !!subida && !!topo && !maquina.ativa,
          interagir: (contexto) => contexto.escalar?.(e, ponta),
        });
        idsAvisos.push(aviso.id);
      }
    }
  }

  return {
    /**
     * Escadas e campo de interação do mapa novo (larga a escada atual).
     * @param {{ escadas?: import("./metrica-escada.js").DescritorEscada[], interacao: ReturnType<typeof import("../interacao/campo-interacao.js").criarCampoInteracao> | null }} cenario
     */
    definirCenario(cenario) {
      soltar();
      for (const id of idsAvisos) campo?.remover(id);
      idsAvisos.length = 0;
      escadas = cenario.escadas ?? [];
      campo = cenario.interacao;
      if (campo) registrarAvisos();
    },
    /** Medidas dos clipes de escada no corpo atual (`escalarClipes`). */
    definirCorpo(info) {
      soltar();
      const s = info["subir-escada"];
      const t = info["sair-escada-topo"];
      subida = s?.metros ? s : null;
      topo = t?.metros ? t : null;
    },
    /** Pedido do E num aviso: agarra no próximo quadro. */
    pedir(alvoPedido, ponta) {
      pedido = { escada: alvoPedido, ponta };
    },
    tentarAgarrar,
    passo,
    acompanharQuadril,
    soltar,
    alvo,
    origem,
    destino,
    saida: maquina.saida,
    get ativa() {
      return maquina.ativa;
    },
    get escada() {
      return escada;
    },
    get estado() {
      return maquina.estado;
    },
  };
}
