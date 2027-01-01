import * as THREE from "three";
import { criarModeloZebra } from "./corpo-zebra.js";
import { criarRebanho } from "./rebanho-zebras.js";

const VIDA = 1;

/**
 * Bandos de zebras no lugar das inimigas: a lança as enxerga e elas aparecem no minimapa,
 * sem ligar o HUD de combate.
 */
export function criarCampoZebras({ fisica, jogador, atmosfera, licao = false, pontoLicao = null }) {
  const grupo = new THREE.Group();
  grupo.name = "savana-cacada:zebras";
  const rebanho = criarRebanho(licao ? { licao: true, pontoLicao: pontoLicao ?? undefined } : {});
  const modelo = criarModeloZebra(atmosfera);
  const porHandle = new Map();
  const travaveis = [];
  const q = new THREE.Quaternion();
  const cacadora = { x: 0, z: 0, velocidade: 0, agachado: 0 };

  const corpos = rebanho.zebras.map((z, i) => {
    const corpo = modelo.clonar(0.92 + ((i * 0.37) % 1) * 0.14, i);
    grupo.add(corpo.raiz);
    const e = corpo.escala;
    const dona = { z, corpo, geracao: -1, vida: VIDA, partes: [] };
    const parte = (zona, objeto, forma) => {
      const colisor = fisica.adicionarHitbox(forma, "alvo");
      const p = { nome: "zebra", zona, dona, objeto, colisor, centro: new THREE.Vector3(), atingivel: true };
      /* Onde a lança fica cravada enquanto a zebra tomba. */
      p.ancora = { nome: "zebra", objeto, centro: p.centro, atingivel: true, parte: p };
      dona.partes.push(p);
      porHandle.set(colisor.handle, p.ancora);
      return p;
    };
    const tronco = parte("corpo", corpo.centro, { tipo: "caixa", meias: { x: 0.55 * e, y: 0.62 * e, z: 1.05 * e } });
    const cabeca = parte("cabeca", corpo.rosto, { tipo: "bola", raio: 0.34 * e });
    travaveis.push({ parte: tronco, colisor: tronco.colisor }, { parte: cabeca, colisor: cabeca.colisor });
    dona.marca = {
      capsula: { posicao: z.posicao },
      get vivo() {
        return z.estado !== "caida";
      },
      get emCombate() {
        return z.estado === "fugir" || z.estado === "alerta";
      },
    };
    return dona;
  });

  function ligar(dona, ligado) {
    for (const p of dona.partes) {
      p.atingivel = ligado;
      fisica.ativarColisor(p.colisor, ligado);
    }
  }

  function sincronizar(dona, dt) {
    const { z, corpo } = dona;
    if (dona.geracao !== z.geracao) {
      dona.geracao = z.geracao;
      dona.vida = VIDA;
      corpo.zerar();
      ligar(dona, true);
      /* Solta a lança que ainda estiver presa antes de levar a zebra para longe. */
      for (const p of dona.partes) {
        p.ancora.atingivel = false;
        p.ancora = { ...p.ancora, atingivel: true };
        porHandle.set(p.colisor.handle, p.ancora);
      }
    }
    corpo.raiz.position.set(z.posicao.x, z.posicao.y, z.posicao.z);
    corpo.raiz.rotation.y = z.rumo;
    corpo.animar(dt, z);
    corpo.raiz.updateMatrixWorld(true);
    if (z.estado === "caida") {
      for (const p of dona.partes) p.objeto.getWorldPosition(p.centro);
      return;
    }
    q.copy(corpo.raiz.quaternion);
    for (const p of dona.partes) {
      p.objeto.getWorldPosition(p.centro);
      fisica.posicionarColisor(p.colisor, p.centro, q);
    }
  }

  function ferir(dona, dano, direcao) {
    if (dona.z.estado === "caida") return null;
    dona.vida -= dano;
    if (dona.vida > 0) {
      rebanho.assustar(dona.z, jogador.posicao);
      return { tipo: "acerto" };
    }
    rebanho.abater(dona.z, direcao);
    ligar(dona, false);
    return { tipo: "abate" };
  }

  function registrarImpacto(acerto) {
    const ancora = acerto.colisor ? porHandle.get(acerto.colisor.handle) : null;
    if (!ancora) {
      if (acerto.ponto) rebanho.assustarEm(acerto.ponto);
      return null;
    }
    const p = ancora.parte;
    const dano = Math.max(0.34, acerto.nivel ?? 1) * (p.zona === "cabeca" ? 2 : 1);
    return ferir(p.dona, dano, acerto.direcao ?? null);
  }

  function registrarExplosao({ ponto, raio }) {
    let r = null;
    for (const dona of corpos) {
      const { x, y, z } = dona.z.posicao;
      if (Math.hypot(x - ponto.x, y + 1 - ponto.y, z - ponto.z) > raio + 0.5) continue;
      r = ferir(dona, VIDA) ?? r;
    }
    rebanho.assustarEm(ponto, raio + 20);
    return r;
  }

  function maisProxima(ponto, raioMax, saida) {
    let melhor = null;
    let menor = raioMax * raioMax;
    for (const { parte } of travaveis) {
      if (!parte.atingivel) continue;
      const d2 = parte.centro.distanceToSquared(ponto);
      if (d2 < menor) {
        menor = d2;
        melhor = parte;
        saida.copy(parte.centro);
      }
    }
    return melhor;
  }

  for (const dona of corpos) sincronizar(dona, 0);

  return {
    grupo,
    marcaAcerto: true,
    travaveis,
    inimigas: corpos.map((d) => d.marca),
    rebanho,
    registrarImpacto,
    registrarExplosao,
    registrarTiro() {},
    parteDoColisor: (c) => (c ? porHandle.get(c.handle) ?? null : null),
    maisProxima,
    eventosJogador() {},
    ativo: false,
    get cacadas() {
      return rebanho.cacadas;
    },
    atualizar(dt) {
      cacadora.x = jogador.posicao.x;
      cacadora.z = jogador.posicao.z;
      cacadora.velocidade = Math.hypot(jogador.velocidade.x, jogador.velocidade.z);
      cacadora.agachado = jogador.agachado ? 1 : 0;
      rebanho.atualizar(dt, cacadora);
      for (const dona of corpos) sincronizar(dona, dt);
    },
    reiniciar() {
      rebanho.reiniciar();
      for (const dona of corpos) sincronizar(dona, 0);
    },
    liberar() {
      for (const dona of corpos) for (const p of dona.partes) fisica.removerColisor(p.colisor);
      grupo.removeFromParent();
      modelo.liberar();
    },
  };
}
