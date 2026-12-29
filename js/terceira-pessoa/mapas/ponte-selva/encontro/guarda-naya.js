import * as THREE from "three";
import { clone as clonarEsqueleto } from "three/examples/jsm/utils/SkeletonUtils.js";
import { criarOlharCabeca } from "../../../../manequim-lowpoly/expressao/olhar-cabeca.js";
import { criarNaya } from "../../../../manequim-lowpoly/malha-naya.js";
import { capturarPose, criarRetargetMixamo, lerFonteMixamo } from "../../../../manequim-lowpoly/retarget-mixamo.js";
import { criarGrafoLocomocao } from "../../../animacao/grafo-locomocao.js";
import { escalarClipes } from "../../../animacao/preparar-clipes.js";
import { criarPoseCorpoACorpo } from "../../../combate/corpo-a-corpo/pose-corpo-a-corpo.js";
import { girarNoMundo } from "../../../extras/ik-dois-ossos.js";
import { criarHitboxesInimigo } from "../../../inimigos/corpo/hitboxes-inimigo.js";
import { GUARDA, NORTE, PONTE, alturaPonte } from "../layout/layout-ponte.js";

const Y = new THREE.Vector3(0, 1, 0);
const REACAO = { rigidez: 160, amortecimento: 15, maximo: 0.5, coluna: [["Spine", 0.3], ["Spine1", 0.4], ["Spine2", 0.3]] };
/** Meia largura útil do tabuleiro para a guardiã. */
export const LIMITE_X = PONTE.largura / 2 - 0.4;

export const diferencaRumo = (de, para) => Math.atan2(Math.sin(para - de), Math.cos(para - de));

/**
 * Corpo da Naya como NPC: grafo de locomoção compartilhado, pose de luta, reação ao golpe,
 * hitboxes e a barreira do pedágio.
 */
export function criarGuardaNaya({ grupo, fisica, animacao, balanco, dona }) {
  const naya = criarNaya();
  const { grupo: corpo, articulacoes, rosto } = naya;
  rosto.definirSeguirCursor?.(false);
  corpo.name = "naya-guarda";
  corpo.traverse((o) => {
    if (o.isMesh) o.castShadow = !o.userData.semSombra;
  });
  corpo.position.set(0, 0, 0);
  corpo.rotation.set(0, 0, 0);
  corpo.updateMatrixWorld(true);
  const poseRepouso = capturarPose(articulacoes);
  const olhar = criarOlharCabeca(articulacoes);
  const raizFonte = clonarEsqueleto(animacao.molde);
  const retarget = criarRetargetMixamo({ grupo: corpo, articulacoes }, lerFonteMixamo(raizFonte), { poseRepouso });
  const grafo = criarGrafoLocomocao(raizFonte, escalarClipes(animacao.analise, retarget.escala));
  const pose = criarPoseCorpoACorpo({ grupo: corpo, articulacoes });
  const hitboxes = criarHitboxesInimigo({ fisica, articulacoes, dona });
  grupo.add(corpo);

  const posicao = new THREE.Vector3(GUARDA.x, alturaPonte(GUARDA.z), GUARDA.z);
  const velocidade = new THREE.Vector3();
  let rumo = NORTE;
  const local = { x: 0, z: 0 };
  const entradaGrafo = { velocidadeLocal: local, modoMira: false, apoiado: true, velocidadeVertical: 0, agachado: false };
  const reacao = { angulo: 0, vel: 0, eixo: new THREE.Vector3(1, 0, 0) };
  const coluna = REACAO.coluna.map(([n, f]) => ({ no: articulacoes[n], f })).filter((c) => c.no);
  const giro = new THREE.Quaternion();
  const desloc = { x: 0, y: 0 };
  const cabeca = new THREE.Vector3();
  const estadoPose = { guarda: 0, golpe: null, preparo: 0, impacto: 0, curvada: 0 };

  /* Barreira invisível que fecha a passagem. */
  const barreira = fisica.adicionarCaixa({ x: PONTE.x, y: alturaPonte(GUARDA.barreira) + 3, z: GUARDA.barreira }, { x: PONTE.largura / 2 + 0.3, y: 4, z: 0.15 });
  const centroBarreira = { x: PONTE.x, y: 0, z: GUARDA.barreira };
  const rotacaoNula = { x: 0, y: 0, z: 0, w: 1 };

  /* Atenção na espera: de costas, olha por cima do ombro e depois se vira. */
  let atencao = "costas";
  let tempoAtencao = 0;
  let acumulado = 0;

  function virar(alvo, dt, taxa = 6) {
    rumo += diferencaRumo(rumo, alvo) * (1 - Math.exp(-taxa * dt));
    rumo = Math.atan2(Math.sin(rumo), Math.cos(rumo));
  }

  /** Anda no plano do tabuleiro com a velocidade pedida (mundo). */
  function mover(dt, vx, vz, limites = GUARDA.arena) {
    const k = 1 - Math.exp(-10 * dt);
    velocidade.x += (vx - velocidade.x) * k;
    velocidade.z += (vz - velocidade.z) * k;
    posicao.x = THREE.MathUtils.clamp(posicao.x + velocidade.x * dt, -LIMITE_X, LIMITE_X);
    posicao.z = THREE.MathUtils.clamp(posicao.z + velocidade.z * dt, limites[0], limites[1]);
    posicao.y = alturaPonte(posicao.z);
  }

  function irPara(dt, x, z, rapidez) {
    const dx = x - posicao.x;
    const dz = z - posicao.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.05) {
      mover(dt, 0, 0);
      return true;
    }
    const v = Math.min(rapidez, d * 3);
    mover(dt, (dx / d) * v, (dz / d) * v);
    return false;
  }

  return {
    corpo,
    articulacoes,
    hitboxes,
    machadinha: naya.machadinha,
    posicao,
    velocidade,
    estadoPose,
    velocidades: grafo.velocidades,
    get rumo() {
      return rumo;
    },
    get atencao() {
      return atencao;
    },
    virar,
    mover,
    irPara,
    rumoPara(p) {
      return Math.atan2(p.x - posicao.x, p.z - posicao.z);
    },
    /** Comportamento de espera. Devolve se ela já está de frente para o jogador. */
    vigiar(dt, jogador, distancia) {
      irPara(dt, GUARDA.x, GUARDA.z, grafo.velocidades.andar);
      tempoAtencao += dt;
      const para = this.rumoPara(jogador);
      if (atencao === "costas") {
        virar(NORTE, dt, 3);
        if (distancia < GUARDA.percepcao) {
          atencao = "ombro";
          tempoAtencao = 0;
        }
      } else if (atencao === "ombro") {
        virar(NORTE + 0.35, dt, 2.5);
        if (tempoAtencao > 0.9 || distancia < GUARDA.conversa + 1.5) {
          atencao = "frente";
          tempoAtencao = 0;
        }
      } else {
        /* Gira pela esquerda, como na cena original. */
        const falta = diferencaRumo(rumo, para);
        if (Math.abs(falta) > 2.6) rumo += 2.5 * dt;
        else virar(para, dt, 4);
        if (distancia > GUARDA.percepcao + 4) {
          atencao = "costas";
          tempoAtencao = 0;
        }
      }
      return atencao === "frente" && Math.abs(diferencaRumo(rumo, para)) < 0.5;
    },
    encarar(dt, jogador) {
      atencao = "frente";
      mover(dt, 0, 0);
      virar(this.rumoPara(jogador), dt, 6);
    },
    /** Abre caminho e fica de lado no tabuleiro. */
    afastar(dt, jogador) {
      const chegou = irPara(dt, GUARDA.lado.x, GUARDA.lado.z, grafo.velocidades.andar);
      const d = Math.hypot(jogador.x - posicao.x, jogador.z - posicao.z);
      virar(d < 10 ? this.rumoPara(jogador) : -Math.PI / 2, dt, 3);
      return chegou;
    },
    golpear(direcao, forca) {
      reacao.eixo.crossVectors(Y, direcao);
      if (reacao.eixo.lengthSq() < 1e-6) reacao.eixo.set(1, 0, 0);
      reacao.eixo.normalize();
      reacao.vel += 6 + forca * 9;
    },
    /** Move a barreira ao longo da ponte ou a desliga. */
    definirBarreira(z) {
      fisica.ativarColisor(barreira, z !== null);
      if (z === null || z === centroBarreira.z) return;
      centroBarreira.z = z;
      centroBarreira.y = alturaPonte(z) + 3;
      fisica.posicionarColisor(barreira, centroBarreira, rotacaoNula);
    },
    cabeca(saida = cabeca) {
      return articulacoes.Head.getWorldPosition(saida);
    },
    /**
     * @param {number} dt
     * @param {{ olharPara: THREE.Vector3 | null, distanciaCamera: number, emLuta?: boolean }} q
     */
    animar(dt, { olharPara, distanciaCamera, emLuta = false }) {
      balanco.deslocamento(posicao.z, desloc);
      corpo.position.set(posicao.x + desloc.x, posicao.y + desloc.y, posicao.z);
      corpo.rotation.set(0, rumo, 0);
      reacao.vel += (-REACAO.rigidez * reacao.angulo - REACAO.amortecimento * reacao.vel) * dt;
      reacao.angulo = THREE.MathUtils.clamp(reacao.angulo + reacao.vel * dt, -REACAO.maximo, REACAO.maximo);

      acumulado += dt;
      const intervalo = distanciaCamera < 14 ? 0 : distanciaCamera < 30 ? 1 / 30 : 1 / 12;
      if (acumulado < intervalo) return;
      const passo = acumulado;
      acumulado = 0;

      const c = Math.cos(rumo);
      const s = Math.sin(rumo);
      local.x = velocidade.x * c - velocidade.z * s;
      local.z = velocidade.x * s + velocidade.z * c;
      entradaGrafo.modoMira = emLuta;
      grafo.atualizar(passo, entradaGrafo);

      corpo.updateMatrixWorld(true);
      olhar.desfazer();
      retarget.aplicar(false);
      corpo.updateMatrixWorld(true);
      pose.aplicar(estadoPose);
      if (Math.abs(reacao.angulo) > 1e-3) {
        for (const { no, f } of coluna) girarNoMundo(no, giro.setFromAxisAngle(reacao.eixo, reacao.angulo * f));
      }
      if (distanciaCamera < 30) {
        for (const f of naya.fisicas) f.atualizar(passo);
        rosto.definirAlvoOlhar(olharPara ? olhar.medirAlvo(olharPara) : null);
        olhar.aplicar(rosto.atualizar(passo).cabeca);
      }
      hitboxes.sincronizar();
    },
    reiniciar() {
      posicao.set(GUARDA.x, alturaPonte(GUARDA.z), GUARDA.z);
      velocidade.set(0, 0, 0);
      rumo = NORTE;
      atencao = "costas";
      tempoAtencao = 0;
      reacao.angulo = reacao.vel = 0;
      Object.assign(estadoPose, { guarda: 0, golpe: null, preparo: 0, impacto: 0, curvada: 0 });
      pose.zerar();
      naya.machadinha.guardar();
      acumulado = 1;
    },
    liberar() {
      grafo.liberar();
      hitboxes.liberar();
      fisica.removerColisor(barreira);
      corpo.removeFromParent();
      for (const d of naya.disposaveis) d.dispose();
    },
  };
}
