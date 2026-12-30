import * as THREE from "three";
import { MACACAO_PRISAO, TRAJE_GLACIA } from "../../../manequim-lowpoly/traje-glacia.js";
import { criarCampoInteracao } from "../../interacao/campo-interacao.js";
import { criarPortaSeguranca } from "../fabrica/laboratorio/porta-seguranca.js";
import { criarMateriaisFabrica } from "../fabrica/materiais-fabrica.js";
import { criarAparelhosPrisao } from "./aparelhos-prisao.js";
import { criarEfeitosGelo } from "./efeitos-gelo.js";
import { criarDetentasPrisao } from "./detentas-prisao.js";
import { criarDialogoAssalto, criarHudDialogoAssalto } from "./dialogo-assalto.js";
import { criarEquipeAssalto } from "./equipe-assalto.js";
import { montarPrisao } from "./estrutura-prisao.js";
import { criarGuardasPrisao } from "./guardas-prisao.js";
import { criarHudPrisao } from "./hud-prisao.js";
import { criarMateriaisPrisao, criarObra } from "./kit-prisao.js";
import {
  ALVOS, BLOCOS, ESPESSURA, EXTRACOES, FIM_CORREDOR, PONTO_ASSALTO, PONTO_INICIAL, PORTA, PORTAS, PORTAS_CELA,
  RAIO_SAIDA, RETORNOS, RUMO_ASSALTO, RUMO_INICIAL, SABOTAGENS, SALA, SALAS, salaEm,
} from "./layout-prisao.js";
import { ETAPAS_ASSALTO, criarMaquinaAssalto } from "./maquina-assalto.js";
import { ETAPAS, criarMaquinaFuga } from "./maquina-fuga.js";
import { criarPlanejamentoAssalto } from "./planejamento-assalto.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const COR_FUNDO = 0x0b1018;

const AVISOS = {
  trava: "O aquecimento caiu. Seus poderes de gelo voltaram!",
  corredor: "A trava se partiu. O alarme disparou!",
  pertences: "Seus pertences estão guardados aqui.",
  console: "Você recuperou seu traje.",
  saida: "Console congelado. A eclusa foi liberada.",
  livre: "Glacia está livre!",
};

const AVISOS_ASSALTO = {
  infiltracao: "Plano fechado. Vá até a manutenção do alvo.",
  sabotagem: "Sabote o aparelho na casa de máquinas.",
  extracao: "A cela abriu. Extraia a detenta.",
  fuga: "Leve a detenta até a saída do pátio.",
  livre: "Assalto concluído.",
};

function modoAssalto(opcoes) {
  if (opcoes.modo === "assalto") return true;
  if (typeof location === "undefined") return false;
  return new URLSearchParams(location.search).get("modo") === "assalto";
}

function criarLuz(grupo) {
  const lua = new THREE.DirectionalLight(0xc8d8f0, 1.6);
  lua.castShadow = true;
  lua.shadow.mapSize.set(2048, 2048);
  lua.shadow.camera.near = 1;
  lua.shadow.camera.far = 60;
  for (const lado of ["left", "bottom"]) lua.shadow.camera[lado] = -14;
  for (const lado of ["right", "top"]) lua.shadow.camera[lado] = 14;
  lua.shadow.bias = -0.0005;
  lua.shadow.normalBias = 0.03;
  const desvio = V(-0.3, 1, 0.25).normalize().multiplyScalar(24);
  const hemisferio = new THREE.HemisphereLight(0x9fb2cc, 0x2a2a30, 1.5);
  grupo.add(lua, lua.target, hemisferio);

  const pontos = [
    [0, 3.6, -12, 0xcfe4ff, 14],
    [0, 3.6, -40, 0xcfe4ff, 14],
    [0, 3.6, -72, 0xcfe4ff, 14],
    [0, 3.6, -104, 0xcfe4ff, 14],
    [0, 3.6, -136, 0xffe8c8, 16],
    [-31, 7.4, -24, 0xd8e6f4, 16],
    [31, 7.4, -56, 0xd8e6f4, 16],
    [-31, 7.4, -88, 0xd8e6f4, 16],
    [31, 7.4, -120, 0xd8e6f4, 16],
    [-33.5, -1.4, -24, 0xd0d8e0, 12],
    [-28.5, -1.4, -24, 0xd0d8e0, 12],
    [33.5, -1.4, -56, 0xd0d8e0, 12],
    [28.5, -1.4, -56, 0xd0d8e0, 12],
    [-33.5, -1.4, -88, 0xd0d8e0, 12],
    [-28.5, -1.4, -88, 0xd0d8e0, 12],
    [33.5, -1.4, -120, 0xd0d8e0, 12],
    [28.5, -1.4, -120, 0xd0d8e0, 12],
    [0, 3.6, -163, 0xa8d0ff, 16],
    [0, 3.6, -178, 0xa8d0ff, 16],
    [0, 6, -214, 0xffe8c0, 30],
  ].map(([x, y, z, cor, i]) => {
    const l = new THREE.PointLight(cor, i, y > 5 || y < 0 ? 16 : 16, 1.4);
    l.position.set(x, y, z);
    grupo.add(l);
    return l;
  });
  const cela = new THREE.PointLight(0xff7a3a, 18, 14, 1.5);
  cela.position.set(0, 3.4, 4);
  grupo.add(cela);
  const alarme = new THREE.PointLight(0xff2010, 0, 18, 1.5);
  grupo.add(alarme);
  return {
    cela,
    alarme,
    seguirSombra(alvo) {
      lua.target.position.set(alvo.x, 0, alvo.z);
      lua.position.set(alvo.x, 0, alvo.z).add(desvio);
    },
    liberar() {
      for (const l of [lua, hemisferio, cela, alarme, ...pontos]) l.dispose();
    },
  };
}

/** Pontos da cela de gelo onde a geada se espalha, a partir da grade. */
function pontosDeGeada() {
  const s = SALA["cela-gelo"];
  const e = ESPESSURA / 2 + 0.03;
  const x0 = s.x[0] + e;
  const x1 = s.x[1] - e;
  const z0 = s.z[0] + e;
  const z1 = s.z[1] - e;
  const lista = [];
  const g = ALVOS.grade;
  const add = (posicao, normal, tamanho) => lista.push({ posicao, normal, tamanho, atraso: posicao.distanceTo(g) * 0.35 });
  for (let x = -4; x <= 4; x += 2) for (let z = 1; z <= 7; z += 2) add(V(x, 0.03, z), V(0, 1, 0), 3.2);
  for (let x = -3.5; x <= 3.5; x += 2.3) add(V(x, 1.4, z1 - 0.1), V(0, 0, -1), 2.6);
  for (const z of [1.5, 4, 6.5]) {
    add(V(x0 + 0.1, 1.5, z), V(1, 0, 0), 2.6);
    add(V(x1 - 0.1, 1.5, z), V(-1, 0, 0), 2.6);
  }
  for (const x of [-2.7, 2.7]) add(V(x, 1.9, z0 - 0.12), V(0, 0, 1), 2.2);
  return lista;
}

function plantaPortas() {
  return [
    ...PORTAS.map((d) => ({ id: d.id, a: d.a, b: d.b, eixo: "z", plano: d.z, faixa: [-PORTA.largura / 2, PORTA.largura / 2], largura: PORTA.largura })),
    ...PORTAS_CELA.map((d) => ({ id: d.id, a: d.a, b: d.b, eixo: "x", plano: d.plano, faixa: [d.z - PORTA.largura / 2, d.z + PORTA.largura / 2], largura: PORTA.largura })),
  ];
}

/**
 * Prisão de segurança máxima: fuga da cela de gelo ou assalto a uma das outras detentas.
 * @param {Awaited<ReturnType<typeof import("../../fisica-personagem.js").criarFisicaPersonagem>>} fisica
 * @param {import("../../cenario.js").ContextoCenario} contexto
 */
export function criarPrisao(fisica, { renderer, efeitos: efeitosMundo, jogador, animacao, opcoes = {}, vestir = () => false }) {
  const assalto = modoAssalto(opcoes);
  const grupo = new THREE.Group();
  grupo.name = "prisao";
  const sintetizador = efeitosMundo?.sintetizador ?? null;
  const recursos = criarMateriaisFabrica(renderer);
  const m = criarMateriaisPrisao(recursos.materiais, recursos.texturas);
  const obra = criarObra({ grupo, m });
  const pecas = montarPrisao(obra);
  obra.finalizar();
  const colisores = obra.col.map(({ centro, medidas, quat }) =>
    fisica.adicionarCaixa(
      { x: centro[0], y: centro[1], z: centro[2] },
      { x: medidas[0] / 2, y: medidas[1] / 2, z: medidas[2] / 2 },
      quat ? { x: quat.x, y: quat.y, z: quat.z, w: quat.w } : undefined,
    ),
  );

  const portas = PORTAS.map((d) => ({
    def: d,
    porta: criarPortaSeguranca({ grupo, fisica, m, centro: [0, 0, d.z], largura: PORTA.largura, altura: PORTA.altura, liberada: assalto ? d.etapa !== "corredor" && d.id !== "porta-cela" : !d.etapa, sintetizador }),
  }));
  const portasCela = PORTAS_CELA.map((d) => ({
    def: d,
    porta: criarPortaSeguranca({
      grupo,
      fisica,
      m,
      centro: [d.plano, 0, d.z],
      giro: d.plano < 0 ? Math.PI / 2 : -Math.PI / 2,
      largura: PORTA.largura,
      altura: PORTA.altura,
      liberada: false,
      sintetizador,
    }),
  }));
  const luz = criarLuz(grupo);
  const gelo = criarEfeitosGelo(grupo, sintetizador);
  const fuga = criarMaquinaFuga();
  const maquina = criarMaquinaAssalto();
  const aparelhos = criarAparelhosPrisao();
  const pai = renderer?.domElement?.parentElement ?? null;
  const hud = pai ? criarHudPrisao(pai) : null;
  const dialogo = assalto ? criarDialogoAssalto(maquina) : null;
  const hudDialogo = assalto && pai ? criarHudDialogoAssalto(pai, dialogo) : null;
  const cinema = assalto && pai ? criarPlanejamentoAssalto(null, pai) : null;
  const equipe = assalto ? criarEquipeAssalto() : null;
  if (equipe) grupo.add(equipe.grupo);

  const totalFuga = ETAPAS.length - 1;
  const totalAssalto = ETAPAS_ASSALTO.length - 1;
  if (assalto) hud?.definir(0, totalAssalto, "Assista ao planejamento e escolha um alvo", "assalto");
  else hud?.definir(0, totalFuga, fuga.atual.objetivo);

  const geoMarca = new THREE.OctahedronGeometry(0.12, 0);
  const matMarca = new THREE.MeshBasicMaterial({ color: 0x8fd8ff, toneMapped: false, transparent: true, opacity: 0.9 });
  const marca = new THREE.Mesh(geoMarca, matMarca);
  marca.scale.y = 1.5;
  grupo.add(marca);

  let traje = null;
  const vestirAgora = () => {
    const id = assalto || fuga.vestida ? TRAJE_GLACIA : MACACAO_PRISAO;
    if (traje !== id && vestir(id)) traje = id;
  };

  const foco = V(...(assalto ? PONTO_ASSALTO : PONTO_INICIAL));
  fuga.ouvir((etapa) => {
    if (assalto) return;
    for (const { def, porta } of portas) if (def.etapa === etapa) porta.liberar(foco);
    if (etapa === "trava") {
      gelo.espalhar(pontosDeGeada());
      gelo.congelar(V(4.7, ALVOS.grade.y, ALVOS.grade.z), V(-1, 0, 0), 1.4);
      sintetizador?.tom({ tipo: "sawtooth", de: 160, para: 40, duracao: 1.2, volume: 0.1, filtro: { tipo: "lowpass", de: 600 } });
    } else if (etapa === "corredor") {
      pecas.gelo.trava.visible = false;
      gelo.estilhacar(V(0, ALVOS.trava.y, 0.25), 24);
    } else if (etapa === "console") {
      pecas.pertences.roupa.visible = false;
      pecas.pertences.brilhoRoupa.visible = false;
      gelo.estilhacar(V(foco.x, 1, foco.z), 16);
    } else if (etapa === "saida") {
      pecas.controle.matTela.emissive.setHex(0x8fd8ff);
      gelo.congelar(V(ALVOS.console.x + 1.26, 1.7, ALVOS.console.z), V(-1, 0, 0), 2.2);
      gelo.congelar(V(ALVOS.console.x + 0.9, 1.15, ALVOS.console.z), V(0, 1, 0), 1.6);
    }
    vestirAgora();
    hud?.definir(fuga.indice, totalFuga, fuga.atual.objetivo);
    hud?.avisar(AVISOS[etapa], etapa === "livre" ? 6 : 3);
  });

  maquina.ouvir((etapa) => {
    const i = ETAPAS_ASSALTO.indexOf(etapa);
    const atual = maquina.atual;
    const objetivo = etapa === "infiltracao" || etapa === "sabotagem"
      ? atual?.sabotagem
      : etapa === "extracao"
        ? atual?.extracao
        : etapa === "fuga"
          ? atual?.fuga
          : "A detenta saiu da prisão";
    hud?.definir(i, totalAssalto, objetivo, "assalto");
    hud?.avisar(AVISOS_ASSALTO[etapa], etapa === "livre" ? 6 : 3);
    if (etapa === "extracao") {
      const porta = portasCela.find((p) => p.def.bloco === maquina.missao);
      porta?.porta.liberar(foco);
    }
  });

  if (assalto) {
    for (const { def, porta } of portas) {
      if (def.id !== "porta-cela") porta.liberar();
    }
    cinema?.iniciar();
  }

  const acao = (id, alvo, etapa, nome, rotulo, normal) => ({
    id,
    posicao: ALVOS[alvo],
    raio: 2.2,
    rotulo,
    normal,
    disponivel: () => !assalto && fuga.etapa === etapa,
    estado: () => "gelo",
    cor: () => 0x8fd8ff,
    interagir: () => fuga.executar(nome),
  });
  const acoesAssalto = BLOCOS.flatMap((b) => {
    const sab = SABOTAGENS[b.id];
    const ext = EXTRACOES[b.id];
    return [
      {
        id: `sabotar-${b.id}`,
        posicao: { x: sab.x, y: sab.y, z: sab.z },
        raio: 2.4,
        rotulo: `Sabotar aparelho de ${b.id}`,
        normal: { x: 0, z: 1 },
        disponivel: () => assalto && maquina.etapa === "sabotagem" && maquina.missao === b.id,
        estado: () => "gelo",
        cor: () => 0xffcc55,
        interagir: () => {
          if (!aparelhos.sabotar(b.id)) return;
          maquina.avancar("sabotar", b.id);
        },
      },
      {
        id: `extrair-${b.id}`,
        posicao: { x: ext.x, y: ext.y + 1, z: ext.z },
        raio: 2.4,
        rotulo: `Extrair ${b.detenta}`,
        normal: { x: b.lado, z: 0 },
        disponivel: () => assalto && maquina.etapa === "extracao" && maquina.missao === b.id,
        estado: () => "gelo",
        cor: () => 0x8fd8ff,
        interagir: () => {
          detentas.libertar(b.detenta);
          maquina.avancar("extrair", b.id);
        },
      },
    ];
  });
  const interacao = criarCampoInteracao([
    acao("grade", "grade", "aquecimento", "sabotar", "Sabotar o aquecimento", { x: -1, z: 0 }),
    acao("trava", "trava", "trava", "quebrar", "Congelar e quebrar a trava", { x: 0, z: 1 }),
    acao("pertences", "pertences", "pertences", "recuperar", "Recuperar pertences", { x: 1, z: 0 }),
    acao("console", "console", "console", "congelar", "Congelar o console", { x: -1, z: 0 }),
    ...acoesAssalto,
  ]);

  const listaPortas = [...portas, ...portasCela].map((p) => p.porta);
  const guardas = opcoes.inimigos !== false && jogador && animacao && efeitosMundo
    ? criarGuardasPrisao({ fisica, efeitos: efeitosMundo, jogador, animacao, portas: listaPortas, dificuldade: opcoes.dificuldade })
    : null;
  const inimigos = guardas?.campo ?? null;
  if (inimigos) grupo.add(inimigos.grupo);
  const detentas = criarDetentasPrisao(animacao);
  grupo.add(detentas.grupo);

  const quente = new THREE.Color(0xff7a3a);
  const frio = new THREE.Color(0x6ac8ff);
  const corpos = [];
  let tempo = 0;
  let gradeAberta = 0;
  let dialogoAberto = false;
  pecas.gelo.leitura(fuga.temperatura);

  function aoTeclaCinema(ev) {
    if (!assalto || !cinema?.ativa) return;
    if (ev.code === "KeyE" || ev.code === "KeyY") cinema.pular();
  }
  if (assalto) window.addEventListener("keydown", aoTeclaCinema);

  function atualizar(dt, quadro) {
    tempo += dt;
    foco.copy(quadro.foco);
    vestirAgora();

    if (assalto) {
      if (cinema?.ativa) {
        cinema.atualizar(dt);
        cinema.atualizarHud();
      } else if (dialogo && !dialogo.acabou) {
        if (!dialogoAberto) {
          dialogoAberto = true;
          hudDialogo?.mostrar();
        }
      }
      if (maquina.etapa === "infiltracao" && maquina.missao) {
        const sab = SABOTAGENS[maquina.missao];
        if (Math.hypot(foco.x - sab.x, foco.z - sab.z) < 8 && foco.y < -2) maquina.avancar("chegar");
      }
      if (maquina.etapa === "fuga" && Math.hypot(foco.x - ALVOS.saida.x, foco.z - ALVOS.saida.z) < RAIO_SAIDA) {
        maquina.avancar("escapar");
      }
    } else {
      fuga.atualizar(dt);
      if (fuga.etapa === "corredor" && foco.z < FIM_CORREDOR) fuga.executar("atravessar");
      if (fuga.etapa === "saida" && Math.hypot(foco.x - ALVOS.saida.x, foco.z - ALVOS.saida.z) < RAIO_SAIDA) fuga.executar("escapar");
      const k = fuga.frio;
      m.calor.emissiveIntensity = 5 * (1 - k) ** 2;
      m.calorFraco.emissiveIntensity = 1.6 * (1 - k) ** 2;
      luz.cela.color.lerpColors(quente, frio, k);
      pecas.gelo.leitura(fuga.temperatura);
      if (!fuga.aquecida && gradeAberta < 1) {
        gradeAberta = Math.min(1, gradeAberta + dt * 2);
        pecas.gelo.grade.rotation.z = -gradeAberta * 1.3;
      }
    }

    const alvoFuga = !assalto && fuga.atual.alvo && ALVOS[fuga.atual.alvo];
    const alvoAssalto = assalto && maquina.missao
      ? (maquina.etapa === "sabotagem" || maquina.etapa === "infiltracao"
        ? SABOTAGENS[maquina.missao]
        : maquina.etapa === "extracao"
          ? EXTRACOES[maquina.missao]
          : maquina.etapa === "fuga"
            ? ALVOS.saida
            : null)
      : null;
    const alvo = alvoFuga || alvoAssalto;
    marca.visible = !!alvo && !(cinema?.ativa);
    if (alvo) {
      const [x, z] = !assalto && fuga.etapa === "corredor" ? [0, FIM_CORREDOR - 1] : [alvo.x, alvo.z];
      marca.position.set(x, ((!assalto && fuga.etapa === "corredor") ? 1 : (alvo.y ?? 0)) + 0.9 + Math.sin(tempo * 3) * 0.08, z);
      marca.rotation.y = tempo * 2;
    }

    const alarme = assalto ? maquina.etapa !== "planejamento" && maquina.etapa !== "livre" : fuga.alarme;
    const pisca = alarme ? 0.5 + 0.5 * Math.sin(tempo * 6) : 0;
    obra.matAlarme.emissiveIntensity = 0.2 + pisca * 6;
    luz.alarme.intensity = pisca * 10;
    luz.alarme.position.set(foco.x, 4, foco.z - 4);
    for (const a of obra.animados) a(tempo);

    corpos.length = 0;
    corpos.push(foco);
    if (guardas) for (const c of guardas.corposQueAbrem()) corpos.push(c);
    for (const p of listaPortas) p.atualizar(dt, corpos);
    guardas?.sincronizarPortas();
    gelo.atualizar(dt);
    hud?.atualizar(dt);
    inimigos?.atualizar(dt, quadro);
    detentas.atualizar(dt, foco);
  }

  const pontoInicial = V(...(assalto ? PONTO_ASSALTO : PONTO_INICIAL));
  luz.seguirSombra(pontoInicial);
  const retorno = { posicao: V(0, 0, 0), rumo: assalto ? RUMO_ASSALTO : RUMO_INICIAL };
  const checkpoint = {
    marcarQueda: () => ({ texto: assalto ? "Voltando ao último ponto do assalto…" : "Voltando ao último ponto da fuga…" }),
    retornar() {
      if (assalto) {
        const sab = maquina.missao ? SABOTAGENS[maquina.missao] : null;
        if (maquina.etapa === "sabotagem" && sab) retorno.posicao.set(sab.x, sab.y - 1.15, sab.z);
        else retorno.posicao.set(PONTO_ASSALTO[0], 0, PONTO_ASSALTO[2]);
        return retorno;
      }
      const r = RETORNOS[fuga.etapa];
      retorno.posicao.set(r.x, 0, r.z);
      return retorno;
    },
  };

  const porId = new Map([...portas, ...portasCela].map((p) => [p.def.id, p.porta]));
  const planta = {
    salas: SALAS,
    portas: plantaPortas(),
    salaEm: (x, z, y = 0) => salaEm(x, z, y),
    estadoPorta(id) {
      const estado = porId.get(id)?.estado;
      return estado === "trancada" || estado === "liberando" ? estado : "livre";
    },
  };

  return {
    grupo,
    ambiente: {
      fundo: new THREE.Color(COR_FUNDO),
      neblina: { tipo: "exponencial", cor: COR_FUNDO, densidade: 0.012 },
      exposicao: 1.1,
      reflexo: recursos.reflexo,
      intensidadeReflexo: 0.6,
      posProcesso: {
        bloom: { forca: 0.7, raio: 0.5, limiar: 1.4 },
        grading: { vinheta: 0.4, saturacao: 1.05, contraste: 1.06, sombras: 0x6a7e96, luzes: 0x9a8a78, grao: 0.02 },
      },
    },
    pontoInicial,
    rumoInicial: assalto ? RUMO_ASSALTO : RUMO_INICIAL,
    pontos: { fuga, assalto: maquina, alvos: ALVOS, portas: porId, salaEm },
    pontoRenascer: { posicao: pontoInicial.clone(), rumo: assalto ? RUMO_ASSALTO : RUMO_INICIAL },
    checkpoint,
    perigo: (pes) => (pes.y < -8 ? { dano: 0, motivo: "queda" } : null),
    textoRenascer: assalto ? "Voltando ao último ponto do assalto…" : "Voltando ao último ponto da fuga…",
    planta,
    inimigos,
    interacao,
    corpoACorpo: true,
    poderesBloqueados: () => (assalto ? maquina.etapa === "planejamento" : fuga.aquecida),
    atualizar,
    sincronizarVista({ camera: cam }) {
      if (!assalto || !cinema?.ativa || !cam) return;
      cinema.ligar(cam);
      cinema.atualizar(0);
    },
    seguirSombra: luz.seguirSombra,
    liberar() {
      if (assalto) window.removeEventListener("keydown", aoTeclaCinema);
      inimigos?.liberar();
      detentas.liberar();
      equipe?.liberar();
      hud?.liberar();
      hudDialogo?.liberar();
      cinema?.liberar();
      for (const p of listaPortas) p.liberarRecursos();
      gelo.liberar();
      luz.liberar();
      grupo.removeFromParent();
      for (const c of colisores) fisica.removerColisor(c);
      geoMarca.dispose();
      matMarca.dispose();
      obra.liberar();
      m.liberarPrisao();
      recursos.liberar();
    },
  };
}
