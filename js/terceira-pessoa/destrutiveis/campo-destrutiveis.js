import * as THREE from "three";
import { SO_CENARIO } from "../fisica-personagem.js";
import { criarAudioDestrutiveis } from "./audio-destrutiveis.js";
import { criarBarrisExplosivos } from "./barril-explosivo.js";
import { criarDestrocos } from "./destrocos.js";
import { criarFogo } from "./fogo.js";
import { criarFuros } from "./furos.js";
import { ESTILO_CAIXA, criarGeometriaCaixa, criarGeometriaTambor } from "./geometrias-destrutiveis.js";
import { criarLiquidos } from "./liquidos.js";
import { criarMateriaisDestrutiveis } from "./materiais-destrutiveis.js";
import { criarOpcoesParticula, criarParticulas } from "./particulas.js";
import {
  EXPLOSAO,
  TAMBOR,
  TIPOS_DESTRUTIVEL,
  danoDoAcerto,
  impulsoDoAcerto,
} from "./tipos-destrutiveis.js";

/** Lado do decalque de furo por nível de acerto (m): o furo em si é ~15% disso, o resto é fuligem e chapa rasgada. */
const TAMANHO_FURO = [0.14, 0.18, 0.27];
/** Batidas: intervalo mínimo por corpo (s) e força (em "g" do próprio peso) que dá volume cheio. */
const BATIDA = { intervalo: 0.12, gCheio: 22 };
/** Raio em que corpos são acordados quando um prop some (o que estava em cima cai). */
const RAIO_ACORDAR = 2.4;
const CORES_LASCA = [0x9c7448, 0xb88b57, 0x7a5532, 0xc9a06a].map((c) => new THREE.Color(c));
const COR_PO_MADEIRA = 0x7d6c58;
const CIMA = new THREE.Vector3(0, 1, 0);
const BAIXO = { x: 0, y: -1, z: 0 };
const UM = new THREE.Vector3(1, 1, 1);
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const TIPOS_PINTADOS = new Set(["caixaMetal", "tamborExplosivo", "tamborOleo", "tamborAgua"]);

/**
 * @typedef {{
 *   tipo: keyof typeof TIPOS_DESTRUTIVEL, x: number, z: number, base?: number, giro?: number, lado?: number,
 * }} DefinicaoProp
 *   base: altura do chão sob o prop (empilhar: base = topo do de baixo); giro: rotação em Y (rad);
 *   lado: aresta da caixa (padrão do tipo)
 */

/**
 * Campo de props destrutíveis de um mapa: caixas (madeira quebra; metal fura e é empurrada; aço
 * escuro é fixo e indestrutível) e tambores (vazio, explosivo, óleo, água), todos corpos Rapier.
 * Implementa a parte de impacto/explosão da interface de alvos (via `campo-combinado.js`): cada
 * arma existente já fura, empurra, quebra, acende e explode sem saber que os props existem.
 * Desenho: uma `InstancedMesh` por tipo, com a pose interpolada entre passos fixos e só os corpos
 * acordados reescritos.
 * @param {{
 *   fisica: Awaited<ReturnType<typeof import("../fisica-personagem.js").criarFisicaPersonagem>>,
 *   efeitos: ReturnType<typeof import("../efeitos-mundo.js").criarEfeitosMundo>,
 *   definicoes?: DefinicaoProp[],
 * }} opcoes
 */
export function criarCampoDestrutiveis({ fisica, efeitos, definicoes = [] }) {
  const grupo = new THREE.Group();
  grupo.name = "campo-destrutiveis";
  const materiais = criarMateriaisDestrutiveis();
  const fogo = criarFogo(grupo, efeitos);
  const furos = criarFuros(grupo, materiais);
  const destrocos = criarDestrocos({ fisica, pai: grupo, materiais });
  const audio = criarAudioDestrutiveis(efeitos.sintetizador, efeitos.camera);
  const lascas = criarParticulas(grupo, { capacidade: 900, suave: 0.15 });
  const liquidos = criarLiquidos({ fisica, pai: grupo, materiais, fogo, aoMudarMassa: atualizarMassa });
  const barris = criarBarrisExplosivos({ fogo, aoExplodir: explodirTambor });
  const lacoJorro = audio.criarLaco({ frequencia: 950, q: 0.55, modulacao: 0.18 });
  const lacoFogo = audio.criarLaco({ tipo: "lowpass", frequencia: 480, q: 0.4, modulacao: 0.35 });
  const lacoPavio = audio.criarLaco({ tipo: "highpass", frequencia: 3400, q: 0.6, modulacao: 0.1 });

  /** @type {object[]} */
  const props = [];
  /** handle do colisor → prop */
  const porColisor = new Map();
  /** tipo → { malha, mudou } (criadas em `montar`, quando todos os props já foram adicionados) */
  const malhas = new Map();
  const geometrias = [];
  let montado = false;
  let relogio = 0;
  let proximaChecagemFogo = 0;

  const pos = new THREE.Vector3();
  const rot = new THREE.Quaternion();
  const qa = new THREE.Quaternion();
  const qb = new THREE.Quaternion();
  const matriz = new THREE.Matrix4();
  const ponto = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const direcao = new THREE.Vector3();
  const impulso = new THREE.Vector3();
  const aplicar = new THREE.Vector3();
  const velBase = new THREE.Vector3();
  const local = new THREE.Vector3();
  const inversa = new THREE.Quaternion();
  const vLasca = new THREE.Vector3();
  const vPo = new THREE.Vector3();
  const centroExplosao = new THREE.Vector3();
  const origemExplosao = new THREE.Vector3();
  const pSup = new THREE.Vector3();
  const nSup = new THREE.Vector3();
  const ol = criarOpcoesParticula();

  /* ---------------- registro ---------------- */

  function massaDe(prop) {
    const def = prop.def;
    if (def.forma === "caixa") return def.densidade * prop.lado * prop.lado * prop.lado;
    return def.massa + (prop.liquido ? liquidos.massa(prop.liquido) : 0);
  }

  function formaDe(prop) {
    if (prop.def.forma === "caixa") {
      const m = prop.lado / 2;
      return { tipo: "caixa", meias: { x: m, y: m, z: m } };
    }
    return { tipo: "cilindro", meiaAltura: TAMBOR.altura / 2, raio: TAMBOR.raio, borda: 0.025 };
  }

  /** Corpo (ou colisor fixo) do prop na pose inicial. */
  function criarCorpo(prop) {
    const def = prop.def;
    const forma = formaDe(prop);
    if (def.corpo === "fixo") {
      prop.corpo = null;
      prop.colisor = fisica.criarColisorProp(forma, prop.posInicial, prop.rotInicial);
    } else {
      const massa = massaDe(prop);
      prop.corpo = fisica.criarCorpoDinamico({
        forma,
        posicao: prop.posInicial,
        rotacao: prop.rotInicial,
        massa,
        atrito: def.atrito,
        restituicao: def.restituicao,
        amortecimentoLinear: 0.08,
        amortecimentoAngular: def.forma === "tambor" ? 0.12 : 0.35,
        forcaEvento: massa * 9.81 * 3.5,
        dormindo: true,
      });
      prop.colisor = prop.corpo.colisor;
    }
    porColisor.set(prop.colisor.handle, prop);
  }

  function estadoInicial(prop) {
    const def = prop.def;
    prop.vida = def.vida;
    prop.liquido = def.liquido ? liquidos.criarEstado(def.liquido.tipo, def.liquido.nivel) : null;
    prop.explosivo = def.explosivo ? barris.criarEstado() : null;
    prop.furos.length = 0;
    prop.posicao.copy(prop.posInicial);
    prop.rotacao.copy(prop.rotInicial);
    prop.pose.compose(prop.posicao, prop.rotacao, UM);
    prop.dormia = false;
    prop.ultimaBatida = -1;
  }

  /**
   * Põe um prop no mapa (antes de `montar`).
   * @param {DefinicaoProp} definicao
   */
  function adicionar({ tipo, x, z, base = 0, giro = 0, lado }) {
    const def = TIPOS_DESTRUTIVEL[tipo];
    if (!def) throw new Error(`Tipo de prop desconhecido: ${tipo}`);
    if (montado) throw new Error("Props só podem ser adicionados antes de montar o campo.");
    const caixa = def.forma === "caixa";
    const aresta = caixa ? (lado ?? def.lado) : 1;
    const meiaAltura = caixa ? aresta / 2 : TAMBOR.altura / 2;
    const prop = {
      indice: props.length,
      tipo,
      def,
      lado: aresta,
      meiaAltura,
      raio: caixa ? aresta * 0.6 : 0.4,
      escala: caixa ? new THREE.Vector3(aresta, aresta, aresta) : new THREE.Vector3(1, 1, 1),
      posInicial: new THREE.Vector3(x, base + meiaAltura, z),
      rotInicial: new THREE.Quaternion().setFromAxisAngle(CIMA, giro),
      posicao: new THREE.Vector3(),
      rotacao: new THREE.Quaternion(),
      pose: new THREE.Matrix4(),
      corpo: null,
      colisor: null,
      ativo: true,
      vida: def.vida,
      dormia: false,
      furos: [],
      liquido: null,
      explosivo: null,
      malha: null,
      slot: 0,
      ultimaBatida: -1,
    };
    estadoInicial(prop);
    criarCorpo(prop);
    props.push(prop);
    return prop;
  }

  /** Cria as malhas instanciadas (uma por tipo) com todos os props já registrados. */
  function montar() {
    if (montado) return;
    montado = true;
    const porTipo = new Map();
    for (const prop of props) {
      if (!porTipo.has(prop.tipo)) porTipo.set(prop.tipo, []);
      porTipo.get(prop.tipo).push(prop);
    }
    let geoTambor = null;
    for (const [tipo, lista] of porTipo) {
      const def = TIPOS_DESTRUTIVEL[tipo];
      let geo;
      if (def.forma === "caixa") {
        geo = criarGeometriaCaixa(ESTILO_CAIXA[tipo]);
        geometrias.push(geo);
      } else {
        if (!geoTambor) {
          geoTambor = criarGeometriaTambor();
          geometrias.push(geoTambor);
        }
        geo = geoTambor;
      }
      const malha = new THREE.InstancedMesh(geo, materiais.porTipo[tipo], lista.length);
      malha.name = `props-${tipo}`;
      malha.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      malha.castShadow = true;
      malha.receiveShadow = true;
      malha.frustumCulled = false;
      grupo.add(malha);
      const registro = { malha, mudou: true };
      malhas.set(tipo, registro);
      lista.forEach((prop, i) => {
        prop.malha = registro;
        prop.slot = i;
        escrever(prop);
      });
    }
  }

  function escrever(prop) {
    matriz.compose(prop.posicao, prop.rotacao, prop.escala);
    prop.malha.malha.setMatrixAt(prop.slot, matriz);
    prop.malha.mudou = true;
  }

  function atualizarMassa(prop) {
    if (prop.corpo) fisica.definirMassa(prop.corpo, massaDe(prop));
  }

  function acordarVizinhos(centro) {
    for (const p of props) {
      if (!p.ativo || !p.corpo) continue;
      if (p.posicao.distanceToSquared(centro) < RAIO_ACORDAR * RAIO_ACORDAR) fisica.acordarCorpo(p.corpo);
    }
  }

  /** Tira o prop do jogo (quebrou, explodiu, caiu do mapa). */
  function desativar(prop) {
    if (!prop.ativo) return;
    prop.ativo = false;
    prop.malha.malha.setMatrixAt(prop.slot, ZERO);
    prop.malha.mudou = true;
    furos.removerDe(prop);
    porColisor.delete(prop.colisor.handle);
    if (prop.corpo) fisica.removerCorpo(prop.corpo);
    else fisica.removerColisor(prop.colisor);
    prop.corpo = null;
    prop.colisor = null;
    acordarVizinhos(prop.posicao);
  }

  function velocidadeDe(prop, saida) {
    if (!prop.corpo) return saida.set(0, 0, 0);
    const v = prop.corpo.corpo.linvel();
    return saida.set(v.x, v.y, v.z);
  }

  /**
   * Ponto na superfície do prop do lado voltado para `alvo` (estilhaço de explosão), com normal.
   * Caixa: a face dominante; tambor: o costado (ou a tampa, se o alvo está acima/abaixo).
   */
  function pontoNaSuperficie(prop, alvo, saida, saidaNormal) {
    inversa.copy(prop.rotacao).invert();
    local.subVectors(alvo, prop.posicao).applyQuaternion(inversa);
    const jitter = () => (Math.random() - 0.5) * 0.5;
    if (prop.def.forma === "caixa") {
      const m = prop.lado / 2;
      const ax = Math.abs(local.x);
      const ay = Math.abs(local.y);
      const az = Math.abs(local.z);
      saidaNormal.set(0, 0, 0);
      if (ax >= ay && ax >= az) {
        saidaNormal.x = Math.sign(local.x);
        local.set(saidaNormal.x * m, m * jitter() * 1.6, m * jitter() * 1.6);
      } else if (ay >= az) {
        saidaNormal.y = Math.sign(local.y);
        local.set(m * jitter() * 1.6, saidaNormal.y * m, m * jitter() * 1.6);
      } else {
        saidaNormal.z = Math.sign(local.z);
        local.set(m * jitter() * 1.6, m * jitter() * 1.6, saidaNormal.z * m);
      }
    } else {
      const h = TAMBOR.altura / 2;
      const horizontal = Math.hypot(local.x, local.z);
      if (Math.abs(local.y) > h && horizontal < TAMBOR.raio * 1.5) {
        saidaNormal.set(0, Math.sign(local.y), 0);
        local.set(TAMBOR.raio * jitter(), saidaNormal.y * h, TAMBOR.raio * jitter());
      } else {
        const ang = Math.atan2(local.x, local.z) + jitter() * 0.8;
        saidaNormal.set(Math.sin(ang), 0, Math.cos(ang));
        local.set(saidaNormal.x * TAMBOR.raio, THREE.MathUtils.clamp(local.y, -h + 0.06, h - 0.06) * 0.6 + jitter() * 0.3, saidaNormal.z * TAMBOR.raio);
      }
    }
    saida.copy(local).applyQuaternion(prop.rotacao).add(prop.posicao);
    saidaNormal.applyQuaternion(prop.rotacao);
  }

  /* ---------------- efeitos de acerto ---------------- */

  function soltarLascas(prop, origem, eixo, quantidade, forca) {
    const chao = prop.posicao.y - prop.meiaAltura - 0.02;
    ol.corFim = null;
    ol.alfa = 1;
    ol.alfaFim = 1;
    ol.gravidade = 1;
    ol.arrasto = 0.8;
    ol.chao = chao;
    for (let k = 0; k < quantidade; k += 1) {
      vLasca.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(1.4).add(eixo).normalize();
      vLasca.multiplyScalar(forca * (0.5 + Math.random()));
      vLasca.y += Math.random() * 1.5;
      ol.cor.copy(CORES_LASCA[Math.floor(Math.random() * CORES_LASCA.length)]);
      ol.tamanho = 0.022 + Math.random() * 0.03;
      ol.tamanhoFim = ol.tamanho;
      ol.vida = 1.5 + Math.random() * 2;
      lascas.emitir(origem, vLasca, ol);
    }
  }

  function poeira(origem, eixo, nuvens, tamanho) {
    for (let k = 0; k < nuvens; k += 1) {
      vPo.copy(eixo).multiplyScalar(0.4 + Math.random() * 0.6);
      vPo.x += (Math.random() - 0.5) * 0.8;
      vPo.y += Math.random() * 0.5;
      vPo.z += (Math.random() - 0.5) * 0.8;
      efeitos.fumaca.emitir(origem, {
        velocidade: vPo,
        tamanho: [tamanho * 0.4, tamanho * 1.6],
        vida: 0.9 + Math.random() * 0.8,
        cor: COR_PO_MADEIRA,
        alfa: 0.35,
        subida: 0.25,
      });
    }
  }

  function quebrarCaixa(prop, origem, forca) {
    velocidadeDe(prop, velBase);
    desativar(prop);
    destrocos.quebrarCaixa(prop.pose, prop.lado, velBase, origem, forca);
    audio.quebrarMadeira(prop.posicao);
    soltarLascas(prop, prop.posicao, CIMA, 40, 3.5);
    poeira(prop.posicao, CIMA, 7, prop.lado * 0.8);
  }

  /** Fim do pavio: o tambor estoura, joga chapas, explode (dano em área no campo todo) e queima o chão. */
  function explodirTambor(prop) {
    if (!prop.ativo) return;
    const ex = prop.def.explosivo;
    velocidadeDe(prop, velBase);
    centroExplosao.copy(prop.posicao);
    desativar(prop);
    destrocos.estourarTambor(prop.pose, velBase);
    efeitos.explosoes.explodir(centroExplosao, CIMA, { raio: ex.raio, cor: ex.cor, forca: ex.forca, fonte: prop });
    const chao = fisica.lancarRaio(centroExplosao, BAIXO, 2.5, SO_CENARIO);
    if (chao) furos.adicionar(null, ponto.set(chao.ponto.x, chao.ponto.y, chao.ponto.z), normal.set(chao.normal.x, chao.normal.y, chao.normal.z), "queimado", ex.raio * 0.8);
  }

  /** Dano: quebra madeira, acende explosivo. `curto`: golpe forte ou explosão (pavio curto). */
  function aplicarDano(prop, dano, origem, forca, curto, pontoFuro, normalFuro) {
    const def = prop.def;
    if (!Number.isFinite(prop.vida)) return;
    prop.vida -= dano;
    if (def.explosivo) {
      const forte = curto || dano >= def.explosivo.danoCurto;
      if (prop.vida <= 0 || forte) {
        const acendeu = barris.acender(prop, forte ? def.explosivo.pavioCurto : def.explosivo.pavio, pontoFuro, normalFuro, curto);
        if (acendeu) audio.acender(prop.posicao);
      }
    } else if (def.quebra && prop.vida <= 0) {
      quebrarCaixa(prop, origem, forca);
    }
  }

  /**
   * Impacto de projétil num prop (outros colisores são ignorados). Devolve sempre null: props
   * não contam no placar nem acendem o marcador de acerto.
   * @param {{ colisor: { handle: number } | null, ponto: {x,y,z}, normal: {x,y,z}, nivel?: number, direcao?: {x,y,z}, poder?: number }} acerto
   */
  function registrarImpacto(acerto) {
    const prop = acerto.colisor ? porColisor.get(acerto.colisor.handle) : null;
    if (!prop || !prop.ativo) return null;
    const def = prop.def;
    const nivel = acerto.nivel ?? 1;
    const poder = acerto.poder ?? 0;
    ponto.set(acerto.ponto.x, acerto.ponto.y, acerto.ponto.z);
    normal.set(acerto.normal.x, acerto.normal.y, acerto.normal.z);
    if (acerto.direcao) direcao.set(acerto.direcao.x, acerto.direcao.y, acerto.direcao.z).normalize();
    else direcao.copy(normal).negate();

    audio.impacto(def.som, nivel, ponto);
    if (def.faisca !== null) {
      efeitos.vfx.impacto(ponto, normal, def.faisca, { escala: 0.3 + nivel * 0.22, faiscas: 4 + nivel * 5, luz: nivel > 0 ? 0.6 : 0 });
    } else {
      soltarLascas(prop, ponto, normal, 5 + nivel * 6, 2.5 + nivel);
      poeira(ponto, normal, 1 + nivel, 0.25 + nivel * 0.1);
    }
    if (def.furo) {
      const variante = def.furo === "madeira" ? "madeira" : TIPOS_PINTADOS.has(prop.tipo) && Math.random() < 0.6 ? "metalTinta" : "metal";
      furos.adicionar(prop, ponto, normal, variante, TAMANHO_FURO[nivel] * (def.furo === "madeira" ? 1.15 : 1));
    }
    if (prop.corpo) {
      impulso.copy(direcao).multiplyScalar(impulsoDoAcerto(nivel, poder));
      fisica.aplicarImpulso(prop.corpo, impulso, ponto);
      prop.dormia = false;
    }
    if (prop.liquido) liquidos.furar(prop, ponto, normal);
    aplicarDano(prop, danoDoAcerto(nivel, poder), ponto, 2 + nivel * 1.5, false, ponto, normal);
    return null;
  }

  /**
   * Explosão (de arma ou de tambor): dano com queda linear, impulso radial com viés para cima,
   * estilhaços nos metais, furo nos tambores com líquido, pavio curto nos explosivos, poças de
   * óleo pegando fogo.
   * @param {{ ponto: {x,y,z}, raio: number, fonte?: object | null }} explosao
   */
  function registrarExplosao({ ponto: centro, raio, fonte = null }) {
    const origem = origemExplosao.set(centro.x, centro.y, centro.z);
    for (const prop of props) {
      if (!prop.ativo || prop === fonte) continue;
      const d = Math.max(0, prop.posicao.distanceTo(origem) - prop.raio);
      if (d >= raio) continue;
      const queda = 1 - d / raio;
      const def = prop.def;
      direcao.subVectors(prop.posicao, origem);
      if (direcao.lengthSq() < 1e-6) direcao.copy(CIMA);
      direcao.normalize();
      direcao.y += EXPLOSAO.vies;
      direcao.normalize();
      if (prop.corpo) {
        const massa = prop.corpo.corpo.mass();
        impulso.copy(direcao).multiplyScalar(Math.min(EXPLOSAO.impulso * queda, massa * EXPLOSAO.velocidadeMaxima));
        // Aplicado fora do centro, do lado da explosão: o prop gira além de voar.
        aplicar.copy(prop.posicao).addScaledVector(direcao, -prop.meiaAltura * 0.6);
        aplicar.y -= prop.meiaAltura * 0.3;
        fisica.aplicarImpulso(prop.corpo, impulso, aplicar);
        prop.dormia = false;
      }
      if (def.furo === "metal" && queda > 0.25) {
        const estilhacos = 1 + Math.floor(queda * 3);
        for (let k = 0; k < estilhacos; k += 1) {
          pontoNaSuperficie(prop, origem, pSup, nSup);
          furos.adicionar(prop, pSup, nSup, Math.random() < 0.5 ? "metalTinta" : "metal", TAMANHO_FURO[1]);
          if (prop.liquido) liquidos.furar(prop, pSup, nSup);
        }
      }
      if (prop.ativo) {
        pontoNaSuperficie(prop, origem, pSup, nSup);
        aplicarDano(prop, EXPLOSAO.dano * queda, origem, 3 + queda * 7, true, pSup, nSup);
      }
    }
    const acesas = liquidos.inflamar(origem, raio * 0.8);
    if (acesas > 0) audio.inflamar(origem);
    return null;
  }

  /* ---------------- quadro ---------------- */

  function ouvirImpacto(h1, h2, forca) {
    const prop = porColisor.get(h1) ?? porColisor.get(h2);
    if (prop) {
      if (!prop.ativo || !prop.corpo || relogio - prop.ultimaBatida < BATIDA.intervalo) return;
      prop.ultimaBatida = relogio;
      const intensidade = Math.min(1, forca / (prop.corpo.corpo.mass() * 9.81 * BATIDA.gCheio));
      audio.batida(prop.def.som, 0.25 + intensidade * 0.75, prop.posicao);
      return;
    }
    const pedaco = destrocos.doColisor(h1) ?? destrocos.doColisor(h2);
    if (!pedaco || !pedaco.corpo || relogio - pedaco.ultimaBatida < BATIDA.intervalo) return;
    pedaco.ultimaBatida = relogio;
    const p = pedaco.corpo.atual.p;
    audio.batida(pedaco.som, 0.6, ponto.set(p.x, p.y, p.z));
  }
  fisica.definirOuvinteImpacto(ouvirImpacto);

  /** Pose interpolada dos corpos acordados; caiu para fora do mapa = sai do jogo. */
  function desenharCorpos(alfa) {
    for (const prop of props) {
      if (!prop.ativo || !prop.corpo) continue;
      const parado = prop.corpo.corpo.isSleeping();
      if (parado && prop.dormia) continue;
      prop.dormia = parado;
      const { anterior: a, atual: b } = prop.corpo;
      prop.posicao.set(a.p.x + (b.p.x - a.p.x) * alfa, a.p.y + (b.p.y - a.p.y) * alfa, a.p.z + (b.p.z - a.p.z) * alfa);
      qa.set(a.q.x, a.q.y, a.q.z, a.q.w);
      qb.set(b.q.x, b.q.y, b.q.z, b.q.w);
      prop.rotacao.slerpQuaternions(qa, qb, alfa);
      prop.pose.compose(prop.posicao, prop.rotacao, UM);
      escrever(prop);
      furos.seguir(prop);
      if (prop.posicao.y < -30) desativar(prop);
    }
  }

  /** Tambor explosivo parado sobre poça em chamas acende sozinho. */
  function fogoAcendeTambores() {
    if (relogio < proximaChecagemFogo || liquidos.emChamas === 0) return;
    proximaChecagemFogo = relogio + 0.3;
    for (const prop of props) {
      if (!prop.ativo || !prop.explosivo || prop.explosivo.estado !== "inerte") continue;
      pos.copy(prop.posicao);
      pos.y -= prop.meiaAltura;
      if (liquidos.chamasEm(pos, TAMBOR.raio)) {
        if (barris.acender(prop, prop.def.explosivo.pavio * 0.6)) audio.acender(prop.posicao);
      }
    }
  }

  function sonsContinuos() {
    let jorro = 0;
    let pavio = 0;
    for (const prop of props) {
      if (!prop.ativo) continue;
      if (prop.liquido && prop.liquido.vazao > 0) jorro += prop.liquido.vazao * 140 * audio.atenuar(prop.posicao);
      if (prop.explosivo?.estado === "aceso") pavio = Math.max(pavio, audio.atenuar(prop.posicao));
    }
    lacoJorro.definir(Math.min(0.32, jorro));
    lacoPavio.definir(pavio * 0.16);
    lacoFogo.definir(fogo.forca > 0 ? Math.min(0.4, fogo.forca * 0.3) * audio.atenuar(fogo.posicao) : 0);
  }

  /**
   * @param {number} dt
   * @param {{ camera: THREE.Camera, foco: THREE.Vector3 }} [_quadro]
   */
  function atualizar(dt, _quadro) {
    if (!montado) montar();
    relogio += dt;
    const alfa = fisica.alfa;
    desenharCorpos(alfa);
    barris.atualizar(dt);
    liquidos.atualizar(dt);
    fogoAcendeTambores();
    destrocos.atualizar(dt, alfa);
    lascas.atualizar(dt);
    fogo.atualizar(dt);
    furos.finalizar();
    for (const registro of malhas.values()) {
      if (!registro.mudou) continue;
      registro.malha.instanceMatrix.needsUpdate = true;
      registro.mudou = false;
    }
    sonsContinuos();
  }

  /** Tudo de volta ao começo da rodada: props inteiros no lugar, sem furo, poça, fogo ou destroço. */
  function reiniciar() {
    barris.limpar();
    liquidos.limpar();
    destrocos.limpar();
    furos.limpar();
    lascas.limpar();
    fogo.limpar();
    for (const prop of props) {
      estadoInicial(prop);
      if (!prop.ativo) {
        prop.ativo = true;
        criarCorpo(prop);
      } else if (prop.corpo) {
        fisica.teleportarCorpo(prop.corpo, prop.posInicial, prop.rotInicial);
        fisica.definirMassa(prop.corpo, massaDe(prop));
      }
      if (montado) escrever(prop);
    }
  }

  function liberar() {
    fisica.definirOuvinteImpacto(null);
    for (const laco of [lacoJorro, lacoFogo, lacoPavio]) laco.parar();
    for (const prop of props) {
      if (!prop.ativo) continue;
      if (prop.corpo) fisica.removerCorpo(prop.corpo);
      else fisica.removerColisor(prop.colisor);
    }
    porColisor.clear();
    barris.limpar();
    liquidos.liberar();
    destrocos.liberar();
    furos.liberar();
    lascas.liberar();
    fogo.liberar();
    for (const registro of malhas.values()) registro.malha.dispose();
    for (const geo of geometrias) geo.dispose();
    materiais.liberar();
    grupo.removeFromParent();
  }

  for (const definicao of definicoes) adicionar(definicao);

  return {
    grupo,
    adicionar,
    montar,
    registrarImpacto,
    registrarExplosao,
    atualizar,
    reiniciar,
    liberar,
    /** Lista dos props (depuração e testes). */
    props,
    /**
     * Serviços que outros campos do mapa reaproveitam (texturas, decalques de furo, sons): as
     * instalações furam e soam como os props sem duplicar nada. Os furos são finalizados e
     * limpos aqui (a cada quadro e no `reiniciar`).
     */
    servicos: { materiais, furos, audio },
    /** Contagens para o HUD de depuração. */
    get depuracao() {
      let ativos = 0;
      for (const p of props) if (p.ativo) ativos += 1;
      return { props: props.length, ativos, destrocos: destrocos.total, acesos: barris.acesos, vazao: liquidos.vazao };
    },
  };
}
