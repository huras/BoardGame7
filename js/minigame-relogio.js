import * as THREE from "three";
import { criarCena } from "./minigame-relogio/cena.js";
import { criarMateriais } from "./minigame-relogio/materiais.js";
import { CATALOGO, criarMalhaPeca } from "./minigame-relogio/catalogo-pecas.js";
import { criarMotorEncaixe } from "./minigame-relogio/motor-encaixe.js";
import { criarMotorTrem } from "./minigame-relogio/motor-trem.js";
import { criarEntrada } from "./minigame-relogio/entrada.js";
import { criarValidacao } from "./minigame-relogio/validacao.js";
import { criarHud } from "./minigame-relogio/hud.js";
import { NIVEIS, obterNivel } from "./minigame-relogio/niveis.js";
import { PARAMS_RELOGIO } from "./minigame-relogio/params.js";
import { criarPool, lerpar } from "./minigame-relogio/utilitarios.js";

const canvas = document.querySelector("[data-canvas-relogio]");
if (!canvas) throw new Error("Canvas [data-canvas-relogio] não encontrado");

const reduzirMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const params = {
  ...PARAMS_RELOGIO,
  reduzirMotion: reduzirMotion.matches,
};

const cena = criarCena(canvas);
const materiais = criarMateriais();
const encaixe = criarMotorEncaixe({ cena, materiais, params });
const trem = criarMotorTrem(params);
const validacao = criarValidacao(params);
const hud = criarHud(document);

/** @type {THREE.Object3D[]} */
let pecas = [];
/** @type {{ x: number, z: number }[]} */
let slotsBandeja = [];
let indiceNivel = 0;
let tempoJogo = 0;
let acumulador = 0;
let ultimoTs = 0;
let raf = 0;
let removidoEntrada = null;
let snapAtual = null;
let shake = 0;

const poolFaíscas = criarPool(
  () => {
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(0.012, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0xe8c98a })
    );
    m.visible = false;
    cena.grupoEfeitos.add(m);
    return {
      mesh: m,
      vx: 0,
      vy: 0,
      vz: 0,
      vida: 0,
    };
  },
  (p) => {
    p.mesh.visible = false;
    p.vida = 0;
  },
  48
);

function montarBancada() {
  while (cena.grupoBancada.children.length) {
    cena.grupoBancada.remove(cena.grupoBancada.children[0]);
  }

  const tampo = new THREE.Mesh(
    new THREE.BoxGeometry(3.6, 0.12, 2.2),
    materiais.madeira
  );
  tampo.position.set(0, 0, 0.1);
  tampo.receiveShadow = true;
  tampo.castShadow = true;
  cena.grupoBancada.add(tampo);

  const pernaGeo = new THREE.BoxGeometry(0.12, 0.7, 0.12);
  const offsets = [
    [-1.5, -0.41, 0.85],
    [1.5, -0.41, 0.85],
    [-1.5, -0.41, -0.65],
    [1.5, -0.41, -0.65],
  ];
  for (const [x, y, z] of offsets) {
    const p = new THREE.Mesh(pernaGeo, materiais.madeiraClara);
    p.position.set(x, y, z);
    p.castShadow = true;
    cena.grupoBancada.add(p);
  }

  const placa = new THREE.Mesh(
    new THREE.BoxGeometry(1.55, 0.08, 1.05),
    materiais.placa
  );
  placa.position.set(0, 0.1, 0);
  placa.receiveShadow = true;
  placa.castShadow = true;
  cena.grupoBancada.add(placa);

  const bandejaBase = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 0.04, 0.55),
    materiais.madeiraClara
  );
  bandejaBase.position.set(0, 0.09, 1.15);
  bandejaBase.receiveShadow = true;
  cena.grupoBancada.add(bandejaBase);
}

function limparPecas() {
  for (const p of pecas) {
    cena.grupoPecas.remove(p);
    cena.grupoBandeja.remove(p);
  }
  pecas = [];
  poolFaíscas.limpar();
}

function posicionarBandeja(listaDefs) {
  slotsBandeja = [];
  const n = listaDefs.length;
  const espaco = Math.min(0.42, 2.8 / Math.max(1, n));
  const inicio = -((n - 1) * espaco) / 2;
  listaDefs.forEach((defId, i) => {
    const def = CATALOGO[defId];
    if (!def) return;
    const peca = criarMalhaPeca(def, materiais);
    const x = inicio + i * espaco;
    const z = 1.15;
    peca.position.set(x, 0.55, z);
    cena.grupoBandeja.add(peca);
    pecas.push(peca);
    slotsBandeja.push({ x, z, instanciaId: peca.userData.instanciaId });
  });
}

function slotLivrePara(peca) {
  const slot = slotsBandeja.find((s) => s.instanciaId === peca.userData.instanciaId);
  if (slot) return new THREE.Vector3(slot.x, 0.55, slot.z);
  return new THREE.Vector3(0, 0.55, 1.15);
}

function carregarNivel(indice) {
  indiceNivel = ((indice % NIVEIS.length) + NIVEIS.length) % NIVEIS.length;
  const nivel = obterNivel(indiceNivel);

  trem.parar();
  validacao.resetar();
  encaixe.limparFantasma();
  limparPecas();
  encaixe.montarEixos(nivel.eixos);
  posicionarBandeja(nivel.pecas);

  // marca eixos drive nas defs
  for (const eixoDef of nivel.eixos) {
    if (!eixoDef.drive) continue;
    // usado se cilindro não estiver — fallback no motor
  }

  tempoJogo = 0;
  acumulador = 0;
  shake = 0;
  trem.marcarSujo();

  hud.popularNiveis(indiceNivel);
  hud.definirInstrucao(nivel.instrucao);
  hud.ocultarFeedback();
  hud.atualizar({
    tempo: 0,
    precisaoMedia: 0,
    torqueResidual: 0,
    rodando: false,
    venceu: false,
    falhou: false,
  });
}

function emitirFaíscas(pos, qtd = 10) {
  if (params.reduzirMotion) return;
  for (let i = 0; i < qtd; i += 1) {
    const p = poolFaíscas.obter();
    p.mesh.visible = true;
    p.mesh.position.copy(pos);
    p.mesh.position.y += 0.05;
    p.vx = (Math.random() - 0.5) * 1.4;
    p.vy = 0.8 + Math.random() * 1.2;
    p.vz = (Math.random() - 0.5) * 1.4;
    p.vida = 0.35 + Math.random() * 0.25;
  }
}

function atualizarFaíscas(dt) {
  for (const p of [...poolFaíscas.ativos]) {
    p.vida -= dt;
    if (p.vida <= 0) {
      poolFaíscas.liberar(p);
      continue;
    }
    p.vy -= 4.5 * dt;
    p.mesh.position.x += p.vx * dt;
    p.mesh.position.y += p.vy * dt;
    p.mesh.position.z += p.vz * dt;
    const s = clamparVida(p.vida);
    p.mesh.scale.setScalar(s);
  }
}

function clamparVida(v) {
  return Math.max(0.15, Math.min(1, v * 2.5));
}

function listarTodasPecas() {
  return pecas;
}

function aoInicioArraste(peca) {
  cena.definirOrbitAtivo(false);
  if (peca.userData.encaixada) {
    encaixe.removerDoEixo(peca);
    cena.grupoPecas.remove(peca);
    cena.grupoBandeja.add(peca);
    trem.marcarSujo();
  }
  peca.position.y = 0.72;
  snapAtual = null;
}

function aoMoverArraste(peca, pos) {
  peca.position.x = pos.x;
  peca.position.z = pos.z;
  peca.position.y = lerpar(peca.position.y, 0.72, 0.35);
  snapAtual = encaixe.atualizarGhost(peca, peca.position);
}

function aoFimArraste(peca, pos, opts = {}) {
  cena.definirOrbitAtivo(true);
  encaixe.limparFantasma();

  if (opts.cancelado) {
    const slot = slotLivrePara(peca);
    encaixe.desencaixarParaBandeja(peca, slot);
    trem.marcarSujo();
    return;
  }

  const snap = encaixe.avaliarSnap(peca, peca.position);
  if (snap?.ok) {
    const ok = encaixe.encaixar(peca, snap);
    if (ok) {
      // marca drive
      const eixo = encaixe.obterEixos().get(snap.eixoId);
      if (eixo?.def.drive) peca.userData.eixoDrive = true;
      else peca.userData.eixoDrive = false;

      emitirFaíscas(snap.posicao, 14);
      if (!params.reduzirMotion) shake = 0.12;
      trem.marcarSujo();
      hud.mostrarFeedback(`Encaixe: ${peca.userData.def.nome}`, "sucesso");
      setTimeout(() => hud.ocultarFeedback(), 700);
    }
  } else {
    if (snap && !snap.ok) {
      hud.mostrarFeedback(
        snap.aceita ? "Folga incompatível com o eixo" : "Peça não cabe neste eixo",
        "erro"
      );
      if (!params.reduzirMotion) shake = 0.2;
      setTimeout(() => hud.ocultarFeedback(), 900);
    }
    const slot = slotLivrePara(peca);
    encaixe.desencaixarParaBandeja(peca, slot);
    trem.marcarSujo();
  }
  snapAtual = null;
}

function aoResetPeca() {
  // devolve a última peça encaixada à bandeja
  const encaixadas = encaixe.listarPecasEncaixadas();
  const ultima = encaixadas[encaixadas.length - 1];
  if (!ultima) return;
  encaixe.desencaixarParaBandeja(ultima, slotLivrePara(ultima));
  trem.marcarSujo();
}

const entrada = criarEntrada({
  canvas,
  camera: cena.camera,
  cena,
  aoInicioArraste,
  aoMoverArraste,
  aoFimArraste,
  aoResetPeca,
});

function alternarCorda() {
  const estado = trem.obterEstado();
  if (estado.rodando) {
    trem.parar();
    validacao.resetar();
    hud.ocultarFeedback();
    return;
  }

  // garante grafo atualizado
  trem.reconstruirGrafo(listarTodasPecas(), encaixe.obterEixos());
  const st = trem.obterEstado();
  if (st.arestas < 1 && obterNivel(indiceNivel).pecas.length > 1) {
    hud.mostrarFeedback("Monte a malha antes de dar corda.", "erro");
    return;
  }

  // drives: cilindros encaixados
  for (const p of pecas) {
    if (p.userData.ehDrive && p.userData.encaixada) {
      p.userData.eixoDrive = true;
    }
  }

  trem.iniciarCorda(params.omegaCorda);
  validacao.resetar();
  hud.mostrarFeedback("Corda dada — observe o trem.", "info");
  setTimeout(() => {
    if (!validacao.venceu && !validacao.falhou) hud.ocultarFeedback();
  }, 800);
}

function passoFixo(dt) {
  encaixe.atualizarPulse(dt);
  atualizarFaíscas(dt);

  if (shake > 0) {
    shake = Math.max(0, shake - dt * 1.8);
    const amp = shake * 0.04;
    cena.raiz.position.x = (Math.random() - 0.5) * amp;
    cena.raiz.position.z = (Math.random() - 0.5) * amp;
  } else {
    cena.raiz.position.x = 0;
    cena.raiz.position.z = 0;
  }

  const estadoTrem = trem.passo(dt, listarTodasPecas(), encaixe.obterEixos());

  if (estadoTrem.rodando && !validacao.venceu) {
    tempoJogo += dt;
  }

  const nivel = obterNivel(indiceNivel);
  const resultado = validacao.avaliar({
    nivel,
    estadoTrem,
    eixos: encaixe.obterEixos(),
    razaoEntreEixos: (a, b) => trem.razaoEntreEixos(encaixe.obterEixos(), a, b),
    dt,
  });

  if (resultado.venceu) {
    trem.parar();
    hud.mostrarFeedback(resultado.mensagem, "sucesso");
    emitirFaíscas(new THREE.Vector3(0, 0.7, 0), 28);
  } else if (resultado.falhou) {
    trem.parar();
    hud.mostrarFeedback(resultado.mensagem, "erro");
    if (!params.reduzirMotion) shake = 0.35;
  }

  hud.atualizar({
    tempo: tempoJogo,
    precisaoMedia: estadoTrem.precisaoMedia,
    torqueResidual: estadoTrem.torqueResidual,
    rodando: estadoTrem.rodando,
    venceu: resultado.venceu,
    falhou: resultado.falhou,
  });
}

function frame(ts) {
  raf = requestAnimationFrame(frame);
  const dtFrame = Math.min(0.05, (ts - (ultimoTs || ts)) / 1000);
  ultimoTs = ts;

  acumulador += dtFrame;
  let passos = 0;
  while (acumulador >= params.passoFixo && passos < params.passosMaxPorFrame) {
    passoFixo(params.passoFixo);
    acumulador -= params.passoFixo;
    passos += 1;
  }
  if (passos === params.passosMaxPorFrame) acumulador = 0;

  if (entrada.arrastando && snapAtual == null && entrada.pecaAtiva) {
    // ghost já atualizado no move
  }

  cena.atualizarOrbit();
  cena.renderizar();
}

function iniciar() {
  montarBancada();
  carregarNivel(0);
  removidoEntrada = entrada.anexar();
  window.addEventListener("resize", cena.redimensionar);
  cena.redimensionar();

  hud.onCorda(() => alternarCorda());
  hud.onReiniciar(() => carregarNivel(indiceNivel));
  hud.onProximo(() => carregarNivel(indiceNivel + 1));
  hud.onNivel((i) => carregarNivel(i));

  ultimoTs = performance.now();
  raf = requestAnimationFrame(frame);
}

iniciar();

/** API de diagnóstico para testes manuais/automáticos */
window.__oficinaRelogio = {
  carregarNivel,
  alternarCorda,
  listarPecas: () =>
    pecas.map((p) => ({
      id: p.userData.defId,
      encaixada: p.userData.encaixada,
      eixoId: p.userData.eixoId,
      dentes: p.userData.dentes,
      pos: p.position.toArray(),
    })),
  encaixarPorId(defId, eixoId) {
    const peca = pecas.find((p) => p.userData.defId === defId && !p.userData.encaixada)
      || pecas.find((p) => p.userData.defId === defId);
    const eixo = encaixe.obterEixos().get(eixoId);
    if (!peca || !eixo) return false;
    const snap = {
      eixoId,
      ok: true,
      aceita: true,
      folga: 0.01,
      dist: 0,
      posicao: new THREE.Vector3(
        eixo.mesh.position.x,
        eixo.mesh.position.y + eixo.def.altura * 0.35,
        eixo.mesh.position.z
      ),
      precisao: 1,
    };
    return encaixe.encaixar(peca, snap);
  },
  estadoTrem: () => trem.obterEstado(),
  forcarGrafo() {
    trem.marcarSujo();
    trem.reconstruirGrafo(listarTodasPecas(), encaixe.obterEixos());
    return trem.obterEstado();
  },
};
