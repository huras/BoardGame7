import * as THREE from "three";
import { MACACAO_PRISAO, TRAJE_GLACIA } from "../../../manequim-lowpoly/traje-glacia.js";
import { criarCampoInteracao } from "../../interacao/campo-interacao.js";
import { criarPortaSeguranca } from "../fabrica/laboratorio/porta-seguranca.js";
import { criarMateriaisFabrica } from "../fabrica/materiais-fabrica.js";
import { criarEfeitosGelo } from "./efeitos-gelo.js";
import { criarDetentasPrisao } from "./detentas-prisao.js";
import { montarPrisao } from "./estrutura-prisao.js";
import { criarGuardasPrisao } from "./guardas-prisao.js";
import { criarHudPrisao } from "./hud-prisao.js";
import { criarMateriaisPrisao, criarObra } from "./kit-prisao.js";
import { ALVOS, ESPESSURA, FIM_CORREDOR, PONTO_INICIAL, PORTA, PORTAS, RAIO_SAIDA, RETORNOS, RUMO_INICIAL, SALA, SALAS, salaEm } from "./layout-prisao.js";
import { ETAPAS, criarMaquinaFuga } from "./maquina-fuga.js";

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
    [0, 3.6, -8, 0xcfe4ff, 14],
    [0, 3.6, -22, 0xcfe4ff, 14],
    [0, 3.6, -36, 0xffe8c8, 16],
    [0, 3.6, -49, 0xa8d0ff, 16],
    [-8, 3.4, -8.5, 0x9ad0ff, 10],
    [8, 3.8, -8.5, 0xffe0a0, 10],
    [-8, 3.0, -21.5, 0xffc0b0, 8],
    [8, 3.8, -21.5, 0xc0a0ff, 10],
    [0, 6, -76, 0xffe8c0, 30],
    [0, 6, -94, 0xffe8c0, 30],
  ].map(([x, y, z, cor, i]) => {
    const l = new THREE.PointLight(cor, i, y > 5 ? 28 : 16, 1.6);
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

/**
 * Prisão de segurança máxima: Glacia foge da cela de contenção térmica até o pátio externo.
 * @param {Awaited<ReturnType<typeof import("../../fisica-personagem.js").criarFisicaPersonagem>>} fisica
 * @param {import("../../cenario.js").ContextoCenario} contexto
 */
export function criarPrisao(fisica, { renderer, efeitos: efeitosMundo, jogador, animacao, opcoes = {}, vestir = () => false }) {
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
    porta: criarPortaSeguranca({ grupo, fisica, m, centro: [0, 0, d.z], largura: PORTA.largura, altura: PORTA.altura, liberada: !d.etapa, sintetizador }),
  }));
  const luz = criarLuz(grupo);
  const gelo = criarEfeitosGelo(grupo, sintetizador);
  const fuga = criarMaquinaFuga();
  const pai = renderer?.domElement?.parentElement ?? null;
  const hud = pai ? criarHudPrisao(pai) : null;
  const total = ETAPAS.length - 1;
  hud?.definir(0, total, fuga.atual.objetivo);

  /* Marcador do objetivo atual. */
  const geoMarca = new THREE.OctahedronGeometry(0.12, 0);
  const matMarca = new THREE.MeshBasicMaterial({ color: 0x8fd8ff, toneMapped: false, transparent: true, opacity: 0.9 });
  const marca = new THREE.Mesh(geoMarca, matMarca);
  marca.scale.y = 1.5;
  grupo.add(marca);

  let traje = null;
  const vestirAgora = () => {
    const id = fuga.vestida ? TRAJE_GLACIA : MACACAO_PRISAO;
    if (traje !== id && vestir(id)) traje = id;
  };

  const foco = V(...PONTO_INICIAL);
  fuga.ouvir((etapa) => {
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
    hud?.definir(fuga.indice, total, fuga.atual.objetivo);
    hud?.avisar(AVISOS[etapa], etapa === "livre" ? 6 : 3);
  });

  const acao = (id, alvo, etapa, nome, rotulo, normal) => ({
    id,
    posicao: ALVOS[alvo],
    raio: 2.2,
    rotulo,
    normal,
    disponivel: () => fuga.etapa === etapa,
    estado: () => "gelo",
    cor: () => 0x8fd8ff,
    interagir: () => fuga.executar(nome),
  });
  const interacao = criarCampoInteracao([
    acao("grade", "grade", "aquecimento", "sabotar", "Sabotar o aquecimento", { x: -1, z: 0 }),
    acao("trava", "trava", "trava", "quebrar", "Congelar e quebrar a trava", { x: 0, z: 1 }),
    acao("pertences", "pertences", "pertences", "recuperar", "Recuperar pertences", { x: 1, z: 0 }),
    acao("console", "console", "console", "congelar", "Congelar o console", { x: -1, z: 0 }),
  ]);

  const listaPortas = portas.map((p) => p.porta);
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
  pecas.gelo.leitura(fuga.temperatura);

  function atualizar(dt, quadro) {
    tempo += dt;
    foco.copy(quadro.foco);
    vestirAgora();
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

    const alvo = fuga.atual.alvo && ALVOS[fuga.atual.alvo];
    marca.visible = !!alvo;
    if (alvo) {
      const [x, z] = fuga.etapa === "corredor" ? [0, FIM_CORREDOR - 1] : [alvo.x, alvo.z];
      marca.position.set(x, (fuga.etapa === "corredor" ? 1 : alvo.y) + 0.9 + Math.sin(tempo * 3) * 0.08, z);
      marca.rotation.y = tempo * 2;
    }

    const pisca = fuga.alarme ? 0.5 + 0.5 * Math.sin(tempo * 6) : 0;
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

  const pontoInicial = V(...PONTO_INICIAL);
  luz.seguirSombra(pontoInicial);
  const retorno = { posicao: V(0, 0, 0), rumo: RUMO_INICIAL };
  const checkpoint = {
    marcarQueda: () => ({ texto: "Voltando ao último ponto da fuga…" }),
    retornar() {
      const r = RETORNOS[fuga.etapa];
      retorno.posicao.set(r.x, 0, r.z);
      return retorno;
    },
  };

  const porId = new Map(portas.map((p) => [p.def.id, p.porta]));
  const planta = {
    salas: SALAS,
    portas: PORTAS.map((d) => ({ id: d.id, a: d.a, b: d.b, eixo: "z", plano: d.z, faixa: [-PORTA.largura / 2, PORTA.largura / 2], largura: PORTA.largura })),
    salaEm,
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
    rumoInicial: RUMO_INICIAL,
    pontos: { fuga, alvos: ALVOS, portas: porId, salaEm },
    pontoRenascer: { posicao: pontoInicial.clone(), rumo: RUMO_INICIAL },
    checkpoint,
    perigo: (pes) => (pes.y < -5 ? { dano: 0, motivo: "queda" } : null),
    textoRenascer: "Voltando ao último ponto da fuga…",
    planta,
    inimigos,
    interacao,
    corpoACorpo: true,
    poderesBloqueados: () => fuga.aquecida,
    atualizar,
    seguirSombra: luz.seguirSombra,
    liberar() {
      inimigos?.liberar();
      detentas.liberar();
      hud?.liberar();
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
