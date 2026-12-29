import * as THREE from "three";
import { SO_CENARIO } from "../../fisica-personagem.js";
import { EXPLOSAO, danoDoAcerto, impulsoDoAcerto } from "../tipos-destrutiveis.js";
import { criarEstilhacos } from "./estilhacos.js";
import { criarCaixaUnitaria, criarCorpoPendente, criarDiscoPendente } from "./geometrias-instalacoes.js";
import { VARIANTES_TELA, criarMateriaisInstalacoes } from "./materiais-instalacoes.js";
import { APAGAR, COR_LED, CURTO, GLITCH, PENDULO, TIPOS_INSTALACAO, TIPOS_LUZ } from "./tipos-instalacoes.js";

/** Lado do decalque de furo por nível de acerto (m), igual aos props. */
const TAMANHO_FURO = [0.14, 0.18, 0.27];
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const BAIXO = new THREE.Vector3(0, -1, 0);
const CIMA = new THREE.Vector3(0, 1, 0);
const COR_FAISCA = 0xffc46a;
const COR_ARCO = 0xbfe0ff;
const G = 9.81;

/**
 * @typedef {{ posicao: number[], giro?: number[], medidas: number[] }} Caixa
 *   giro: Euler [x, y, z] (rad)
 * @typedef {{
 *   tipo: "luminaria", x: number, y: number, z: number, topo: number, fria?: boolean, poca?: number | null,
 * } | {
 *   tipo: "regua" | "holofote" | "farol" | "sinalizador", lente: Caixa, colisor?: Caixa, material: THREE.Material, poca?: number | null,
 * } | {
 *   tipo: "giroflex", colisor: Caixa, giroflex: number,
 * } | {
 *   tipo: "tela", lente: Caixa, material: THREE.Material, frente: number[],
 * } | {
 *   tipo: "console", colisor: Caixa, frente: number[], tela?: object | null,
 * } | {
 *   tipo: "rack", colisor: Caixa, frente: number[], leds: { posicao: number[], cor: keyof typeof COR_LED }[],
 * }} DefinicaoInstalacao
 *   lente: a parte que acende/quebra (tubo, lente, tela); colisor: o que recebe tiro (padrão: a
 *   própria lente engrossada); poca: índice da poça de luz falsa no chão que essa luz alimenta;
 *   frente: normal da face da frente (cacos, faíscas); tela do console: a instalação "tela" dele
 */

/**
 * Instalações quebráveis de um mapa: lâmpadas (pendente que balança, régua, holofote, farol,
 * giroflex), telas, consoles e racks de servidor. Fixas no mundo (colisor estático do grupo dos
 * props): o tiro e a explosão quebram, apagam, rasgam e põem em curto, sem física de corpo.
 * Desenho: cada peça é uma instância numa `InstancedMesh` por (geometria, material); acender ou
 * apagar troca a peça entre a camada viva e a morta reescrevendo duas matrizes. Só o que está
 * morrendo (piscando, balançando, em curto) é atualizado a cada quadro.
 * @param {{
 *   fisica: Awaited<ReturnType<typeof import("../../fisica-personagem.js").criarFisicaPersonagem>>,
 *   efeitos: ReturnType<typeof import("../../efeitos-mundo.js").criarEfeitosMundo>,
 *   servicos: ReturnType<typeof import("../campo-destrutiveis.js").criarCampoDestrutiveis>["servicos"],
 *   materiaisMapa: { casco: THREE.Material, lampada: THREE.Material, lampadaFria: THREE.Material },
 *   efeitosMapa?: {
 *     definirPoca?: (indice: number, fator: number) => void,
 *     definirGiroflex?: (indice: number, ligado: boolean) => void,
 *     reiniciarLuzes?: () => void,
 *   } | null,
 * }} opcoes
 */
export function criarCampoInstalacoes({ fisica, efeitos, servicos, materiaisMapa, efeitosMapa = null }) {
  const grupo = new THREE.Group();
  grupo.name = "campo-instalacoes";
  const { furos, audio } = servicos;
  const materiais = criarMateriaisInstalacoes();
  const cacos = criarEstilhacos(grupo);
  const lacoCurto = audio.criarLaco({ tipo: "bandpass", frequencia: 2600, q: 1.1, modulacao: 0.6 });

  const geos = {
    caixa: criarCaixaUnitaria(),
    corpoPendente: criarCorpoPendente(),
    discoPendente: criarDiscoPendente(),
  };

  /** (geometria, material) → camada de instâncias; as malhas nascem em `montar`. */
  const camadas = new Map();
  /** @type {object[]} */
  const instalacoes = [];
  /** handle do colisor → instalação */
  const porColisor = new Map();
  /** índice da poça de luz → { total, acesas } */
  const pocas = new Map();
  /** Instalações com algo animando (piscar, balanço, curto, LED de avaria). */
  const ativas = new Set();
  let montado = false;
  let relogio = 0;

  const mundo = new THREE.Matrix4();
  const tmpM = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const escala = new THREE.Vector3();
  const euler = new THREE.Euler();
  const ponto = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const direcao = new THREE.Vector3();
  const pSaida = new THREE.Vector3();
  const eixo = new THREE.Vector3();
  const origem = new THREE.Vector3();
  const origemRaio = new THREE.Vector3();
  const corLed = new THREE.Color();

  /* ---------------- camadas e peças ---------------- */

  function camada(nomeGeo, material, cores = false) {
    const chave = `${nomeGeo}|${material.uuid}`;
    let c = camadas.get(chave);
    if (!c) {
      c = { geo: geos[nomeGeo], material, cores, n: 0, malha: null, mudou: false, mudouCor: false };
      camadas.set(chave, c);
    }
    return c;
  }

  function reservar(c) {
    const slot = c.n;
    c.n += 1;
    return { c, slot };
  }

  function matrizCaixa({ posicao, giro = null, medidas }, saida) {
    pos.fromArray(posicao);
    if (giro) quat.setFromEuler(euler.set(giro[0], giro[1], giro[2]));
    else quat.identity();
    escala.fromArray(medidas);
    return saida.compose(pos, quat, escala);
  }

  /** Peça visual: camada viva (acesa/inteira) e, se troca ao quebrar, a morta. */
  function peca(viva, morta, local) {
    return { viva: reservar(viva), morta: morta ? reservar(morta) : null, local };
  }

  function escreverPecas(f) {
    for (const p of f.pecas) {
      mundo.multiplyMatrices(f.pose, p.local);
      if (!p.morta) {
        p.viva.c.malha.setMatrixAt(p.viva.slot, mundo);
        p.viva.c.mudou = true;
        continue;
      }
      p.viva.c.malha.setMatrixAt(p.viva.slot, f.aceso ? mundo : ZERO);
      p.morta.c.malha.setMatrixAt(p.morta.slot, f.aceso ? ZERO : mundo);
      p.viva.c.mudou = true;
      p.morta.c.mudou = true;
    }
  }

  function pintarLed(led, nome) {
    const [r, g, b] = COR_LED[nome];
    led.ref.c.malha.setColorAt(led.ref.slot, corLed.setRGB(r, g, b));
    led.ref.c.mudouCor = true;
  }

  /* ---------------- registro ---------------- */

  function colisorDe(caixa) {
    matrizCaixa(caixa, tmpM).decompose(pos, quat, escala);
    // Lente fina vira colisor de pelo menos 4 cm (o raio do tiro não passa raspando).
    const meias = { x: Math.max(0.02, escala.x / 2), y: Math.max(0.02, escala.y / 2), z: Math.max(0.02, escala.z / 2) };
    return fisica.criarColisorProp({ tipo: "caixa", meias }, { x: pos.x, y: pos.y, z: pos.z }, { x: quat.x, y: quat.y, z: quat.z, w: quat.w });
  }

  function novaInstalacao(tipoDef, definicao) {
    const def = TIPOS_INSTALACAO[tipoDef];
    return {
      indice: instalacoes.length,
      tipo: tipoDef,
      def,
      definicao,
      vida: def.vida,
      quebrada: false,
      aceso: true,
      pose: new THREE.Matrix4(),
      pecas: [],
      leds: [],
      colisor: null,
      centro: new THREE.Vector3(),
      frente: new THREE.Vector3(0, -1, 0),
      poca: definicao.poca ?? null,
      giroflex: definicao.giroflex ?? null,
      pendulo: null,
      tela: definicao.tela ?? null,
      piscar: 0,
      flash: 0,
      faiscando: 0,
      proximaFaisca: 0,
      glitch: 0,
      curto: 0,
      restoFumaca: 0,
      proximoLed: 0,
      chao: null,
    };
  }

  /**
   * Põe uma instalação no mapa (antes de `montar`). Devolve o registro (o console guarda a tela).
   * @param {DefinicaoInstalacao} definicao
   */
  function adicionar(definicao) {
    if (montado) throw new Error("Instalações só podem ser adicionadas antes de montar o campo.");
    const { tipo } = definicao;
    let f;
    if (tipo === "luminaria") {
      const { x, y, z, topo, fria = false } = definicao;
      f = novaInstalacao(fria ? "luminariaFria" : "luminaria", definicao);
      const L = topo - y;
      f.pose.makeTranslation(x, topo, z);
      const cabo = L - 0.3;
      f.pecas.push(peca(camada("caixa", materiaisMapa.casco), null, new THREE.Matrix4().compose(pos.set(0, -cabo / 2, 0), quat.identity(), escala.set(0.02, cabo, 0.02))));
      f.pecas.push(peca(camada("corpoPendente", materiaisMapa.casco), null, new THREE.Matrix4().makeTranslation(0, -L, 0)));
      f.pecas.push(
        peca(
          camada("discoPendente", fria ? materiaisMapa.lampadaFria : materiaisMapa.lampada),
          camada("discoPendente", materiais.lampadaMorta),
          new THREE.Matrix4().makeTranslation(0, -L, 0),
        ),
      );
      f.pendulo = { L, pivo: new THREE.Vector3(x, topo, z), fx: 0, fz: 0, vx: 0, vz: 0, movendo: false };
      f.centro.set(x, y + 0.18, z);
      f.colisor = colisorDe({ posicao: [x, y + 0.18, z], medidas: [0.84, 0.44, 0.84] });
    } else if (tipo === "regua" || tipo === "holofote" || tipo === "farol" || tipo === "sinalizador") {
      f = novaInstalacao(tipo, definicao);
      f.pecas.push(peca(camada("caixa", definicao.material), camada("caixa", materiais.lampadaMorta), matrizCaixa(definicao.lente, new THREE.Matrix4())));
      f.centro.fromArray((definicao.colisor ?? definicao.lente).posicao);
      // A luz sai pela face larga de baixo da lente (régua) ou pela frente dela (holofote, farol).
      matrizCaixa(definicao.lente, tmpM).decompose(pos, quat, escala);
      f.frente.set(0, tipo === "regua" ? -1 : 0, tipo === "regua" ? 0 : 1).applyQuaternion(quat);
      f.colisor = colisorDe(definicao.colisor ?? definicao.lente);
    } else if (tipo === "giroflex") {
      f = novaInstalacao(tipo, definicao);
      f.centro.fromArray(definicao.colisor.posicao);
      f.colisor = colisorDe(definicao.colisor);
    } else if (tipo === "tela") {
      f = novaInstalacao(tipo, definicao);
      const variante = instalacoes.length % VARIANTES_TELA;
      f.pecas.push(
        peca(camada("caixa", definicao.material), camada("caixa", materiais.telasRachadas[variante]), matrizCaixa(definicao.lente, new THREE.Matrix4())),
      );
      f.centro.fromArray(definicao.lente.posicao);
      f.frente.fromArray(definicao.frente);
      f.colisor = colisorDe(definicao.lente);
    } else if (tipo === "console" || tipo === "rack") {
      f = novaInstalacao(tipo, definicao);
      f.centro.fromArray(definicao.colisor.posicao);
      f.frente.fromArray(definicao.frente);
      f.colisor = colisorDe(definicao.colisor);
      for (const led of definicao.leds ?? []) {
        const ref = reservar(camada("caixa", materiais.led, true));
        const local = new THREE.Matrix4().compose(pos.fromArray(led.posicao), quat.identity(), escala.set(0.04, 0.02, 0.01));
        f.pecas.push({ viva: ref, morta: null, local });
        f.leds.push({ ref, cor: led.cor, fase: Math.random() * 10, piscaVermelho: Math.random() < 0.6 });
      }
    } else {
      throw new Error(`Tipo de instalação desconhecido: ${tipo}`);
    }
    if (f.poca !== null) {
      const p = pocas.get(f.poca) ?? { total: 0, acesas: 0 };
      p.total += 1;
      p.acesas += 1;
      pocas.set(f.poca, p);
    }
    porColisor.set(f.colisor.handle, f);
    instalacoes.push(f);
    return f;
  }

  /** Cria as malhas instanciadas com todas as instalações já registradas. */
  function montar() {
    if (montado) return;
    montado = true;
    for (const c of camadas.values()) {
      const malha = new THREE.InstancedMesh(c.geo, c.material, c.n);
      malha.name = `instalacoes-${c.material.name || c.material.type}`;
      malha.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      malha.frustumCulled = false;
      malha.castShadow = false;
      malha.receiveShadow = false;
      for (let i = 0; i < c.n; i += 1) malha.setMatrixAt(i, ZERO);
      if (c.cores) for (let i = 0; i < c.n; i += 1) malha.setColorAt(i, corLed.setRGB(0, 0, 0));
      c.malha = malha;
      c.mudou = true;
      c.mudouCor = c.cores;
      grupo.add(malha);
    }
    for (const f of instalacoes) {
      escreverPecas(f);
      for (const led of f.leds) pintarLed(led, led.cor);
    }
  }

  /* ---------------- estado ---------------- */

  function definirAceso(f, aceso) {
    if (f.aceso === aceso) return;
    f.aceso = aceso;
    if (f.pecas.length > 0 && montado) escreverPecas(f);
    if (f.poca !== null) {
      const p = pocas.get(f.poca);
      p.acesas += aceso ? 1 : -1;
      efeitosMapa?.definirPoca?.(f.poca, p.acesas / p.total);
    }
    if (f.giroflex !== null) efeitosMapa?.definirGiroflex?.(f.giroflex, aceso);
  }

  /** Altura do chão sob a instalação (onde os cacos pousam), medida uma vez. */
  function chaoDe(f) {
    if (f.chao !== null) return f.chao;
    origem.copy(f.centro);
    origem.y -= f.def.raio + 0.05;
    const hit = fisica.lancarRaio(origem, BAIXO, 40, SO_CENARIO, f.colisor);
    f.chao = hit ? hit.ponto.y : f.centro.y - 3;
    return f.chao;
  }

  /** Ponto do soquete/da lente agora (o pendente balança). */
  function pontoDaLuz(f, saida) {
    if (!f.pendulo) return saida.copy(f.centro);
    return saida.set(0, -f.pendulo.L, 0).applyMatrix4(f.pose);
  }

  function empurrarPendulo(f, dir, impulso) {
    const p = f.pendulo;
    if (!p) return;
    const ganho = (PENDULO.ganho * impulso) / Math.max(0.5, p.L);
    p.vx = THREE.MathUtils.clamp(p.vx + dir.x * ganho, -3, 3);
    p.vz = THREE.MathUtils.clamp(p.vz + dir.z * ganho, -3, 3);
    p.movendo = true;
    ativas.add(f);
  }

  function soltarCacos(f, de, eixoCacos, quantidade, forca) {
    if (quantidade <= 0) return;
    cacos.emitir(de, eixoCacos, f.def.vidro, quantidade, chaoDe(f), forca);
  }

  /** Lâmpada estoura: clarão, pop, cacos, zumbido morrendo; pisca, apaga e o soquete faísca. */
  function estourarLuz(f, pontoAcerto, normalAcerto) {
    const def = f.def;
    pontoDaLuz(f, pSaida);
    efeitos.vfx.impacto(pontoAcerto, normalAcerto, def.luz, { escala: 0.8, faiscas: 14, luz: 1.8 });
    audio.lampadaEstoura(pSaida);
    audio.vidro(pSaida, f.tipo === "farol" || f.tipo === "giroflex" ? 0.25 : 0.65);
    audio.zumbidoMorrendo(pSaida);
    eixo.copy(f.frente).multiplyScalar(0.6).add(normalAcerto).normalize();
    soltarCacos(f, pSaida, eixo, def.cacos, 2.4);
    f.piscar = APAGAR.piscar;
    f.faiscando = APAGAR.faiscando;
    f.proximaFaisca = 0.2 + Math.random() * 0.6;
    ativas.add(f);
  }

  /** Tela racha: vidro, faísca, chiado de imagem e apaga. */
  function racharTela(f, pontoAcerto, normalAcerto) {
    efeitos.vfx.impacto(pontoAcerto, normalAcerto, f.def.luz, { escala: 0.6, faiscas: 10, luz: 1.1 });
    audio.vidro(pontoAcerto, 0.85);
    audio.curto(pontoAcerto, 0.8);
    audio.zumbidoMorrendo(pontoAcerto);
    eixo.copy(f.frente).add(normalAcerto).normalize();
    soltarCacos(f, pontoAcerto, eixo, f.def.cacos, 2);
    f.glitch = GLITCH.duracao;
    ativas.add(f);
  }

  /** Rack/console morre: arco, LEDs apagam, faíscas e fumaça por um tempo; a tela do console vai junto. */
  function entrarEmCurto(f) {
    pSaida.copy(f.centro).addScaledVector(f.frente, f.def.raio * 0.6);
    efeitos.vfx.impacto(pSaida, f.frente, COR_ARCO, { escala: 1.1, faiscas: 26, luz: 2.2 });
    efeitos.vfx.faiscas(pSaida, CIMA, 1.2, 18, COR_FAISCA, 1.3);
    audio.curto(pSaida, 1.4);
    audio.zumbidoMorrendo(pSaida);
    for (const led of f.leds) pintarLed(led, "apagado");
    f.curto = CURTO.duracao;
    f.proximaFaisca = 0.1;
    if (f.tela && !f.tela.quebrada) quebrar(f.tela, f.tela.centro, f.tela.frente);
    ativas.add(f);
  }

  function quebrar(f, pontoAcerto, normalAcerto) {
    if (f.quebrada) return;
    f.quebrada = true;
    f.vida = 0;
    if (TIPOS_LUZ.has(f.tipo)) estourarLuz(f, pontoAcerto, normalAcerto);
    else if (f.tipo === "tela") racharTela(f, pontoAcerto, normalAcerto);
    else entrarEmCurto(f);
  }

  /** Dano em casco (rack, console): furo, faísca e, abaixo da avaria, LEDs piscando vermelho. */
  function danificarCasco(f, dano, pontoAcerto, normalAcerto, nivel) {
    furos.adicionar(null, pontoAcerto, normalAcerto, Math.random() < 0.5 ? "metalTinta" : "metal", TAMANHO_FURO[nivel]);
    if (f.quebrada) return;
    f.vida -= dano;
    if (f.vida <= 0) {
      quebrar(f, pontoAcerto, normalAcerto);
      return;
    }
    if (f.vida < f.def.vida * CURTO.avaria) {
      ativas.add(f);
      if (Math.random() < 0.5) {
        efeitos.vfx.faiscas(pontoAcerto, normalAcerto, 0.9, 6, COR_ARCO, 0.8);
        audio.curto(pontoAcerto, 0.5);
      }
    }
  }

  /**
   * Impacto de projétil numa instalação (outros colisores são ignorados). Devolve null: não conta
   * no placar.
   * @param {{ colisor: { handle: number } | null, ponto: {x,y,z}, normal: {x,y,z}, nivel?: number, direcao?: {x,y,z}, poder?: number }} acerto
   */
  function registrarImpacto(acerto) {
    const f = acerto.colisor ? porColisor.get(acerto.colisor.handle) : null;
    if (!f) return null;
    const nivel = acerto.nivel ?? 1;
    const poder = acerto.poder ?? 0;
    ponto.set(acerto.ponto.x, acerto.ponto.y, acerto.ponto.z);
    normal.set(acerto.normal.x, acerto.normal.y, acerto.normal.z);
    if (acerto.direcao) direcao.set(acerto.direcao.x, acerto.direcao.y, acerto.direcao.z).normalize();
    else direcao.copy(normal).negate();
    const dano = danoDoAcerto(nivel, poder);

    if (f.tipo === "console" || f.tipo === "rack") {
      audio.impacto(f.def.som, nivel, ponto);
      efeitos.vfx.impacto(ponto, normal, COR_FAISCA, { escala: 0.3 + nivel * 0.22, faiscas: 4 + nivel * 5, luz: nivel > 0 ? 0.6 : 0 });
      danificarCasco(f, dano, ponto, normal, nivel);
    } else if (!f.quebrada) {
      quebrar(f, ponto, normal);
    } else if (f.tipo === "tela") {
      // Tela já rachada: só tilinta e solta mais uns cacos.
      audio.vidro(ponto, 0.15);
      efeitos.vfx.faiscas(ponto, normal, 0.8, 3 + nivel * 2, COR_ARCO, 0.6);
      soltarCacos(f, ponto, normal, 4 + nivel * 3, 1.4);
    } else {
      // Luz já apagada: o tiro bate no casco.
      audio.impacto(f.def.som, nivel, ponto);
      efeitos.vfx.impacto(ponto, normal, COR_FAISCA, { escala: 0.25 + nivel * 0.2, faiscas: 3 + nivel * 4, luz: 0 });
    }
    empurrarPendulo(f, direcao, impulsoDoAcerto(nivel, poder));
    return null;
  }

  /**
   * Explosão: dano com queda linear até a borda do raio; quem está atrás de parede (o raio até a
   * instalação bate em outra coisa antes) leva só um quarto. Pendentes balançam com a onda.
   * @param {{ ponto: {x,y,z}, raio: number }} explosao
   */
  function registrarExplosao({ ponto: centro, raio }) {
    origem.set(centro.x, centro.y, centro.z);
    // A granada explode encostada no chão: o raio de oclusão sai um pouco acima dele.
    origemRaio.copy(origem).addScaledVector(CIMA, 0.15);
    for (const f of instalacoes) {
      const distancia = f.centro.distanceTo(origem);
      const d = Math.max(0, distancia - f.def.raio);
      if (d >= raio) continue;
      const queda = 1 - d / raio;
      direcao.subVectors(f.centro, origemRaio);
      const ate = direcao.length();
      if (ate < 1e-3) direcao.copy(CIMA);
      direcao.normalize();
      const hit = fisica.lancarRaio(origemRaio, direcao, ate + f.def.raio, SO_CENARIO);
      const exposta = !hit || hit.colisor.handle === f.colisor.handle;
      if (hit && exposta) {
        ponto.set(hit.ponto.x, hit.ponto.y, hit.ponto.z);
        normal.set(hit.normal.x, hit.normal.y, hit.normal.z);
      } else {
        ponto.copy(f.centro).addScaledVector(direcao, -f.def.raio * 0.5);
        normal.copy(direcao).negate();
      }
      const dano = EXPLOSAO.dano * queda * (exposta ? 1 : 0.25);
      if (f.tipo === "console" || f.tipo === "rack") {
        if (exposta && queda > 0.2) {
          const estilhacos = 1 + Math.floor(queda * 3);
          for (let k = 0; k < estilhacos; k += 1) {
            pSaida.copy(ponto);
            pSaida.x += (Math.random() - 0.5) * 0.4;
            pSaida.y += (Math.random() - 0.5) * 0.6;
            pSaida.z += (Math.random() - 0.5) * 0.4;
            furos.adicionar(null, pSaida, normal, Math.random() < 0.5 ? "metalTinta" : "metal", TAMANHO_FURO[1]);
          }
        }
        if (!f.quebrada) {
          f.vida -= dano;
          if (f.vida <= 0) quebrar(f, ponto, normal);
          else if (f.vida < f.def.vida * CURTO.avaria) ativas.add(f);
        }
      } else if (!f.quebrada && dano >= 8) {
        quebrar(f, ponto, normal);
      }
      empurrarPendulo(f, direcao, EXPLOSAO.impulso * queda * 0.06);
    }
    return null;
  }

  /* ---------------- quadro ---------------- */

  function atualizarPendulo(f, dt) {
    const p = f.pendulo;
    if (!p || !p.movendo) return false;
    const w2 = G / p.L;
    const c = PENDULO.amortecimento;
    // Semi-implícito em subpassos curtos: estável mesmo com cabo curto e quadro longo.
    const passos = Math.max(1, Math.ceil(dt / (1 / 120)));
    const h = dt / passos;
    for (let i = 0; i < passos; i += 1) {
      p.vx += (-w2 * p.fx - c * p.vx) * h;
      p.vz += (-w2 * p.fz - c * p.vz) * h;
      p.fx = THREE.MathUtils.clamp(p.fx + p.vx * h, -PENDULO.angMax, PENDULO.angMax);
      p.fz = THREE.MathUtils.clamp(p.fz + p.vz * h, -PENDULO.angMax, PENDULO.angMax);
    }
    const r = PENDULO.repouso;
    if (Math.abs(p.fx) < r && Math.abs(p.fz) < r && Math.abs(p.vx) < r * 4 && Math.abs(p.vz) < r * 4) {
      p.fx = p.fz = p.vx = p.vz = 0;
      p.movendo = false;
    }
    // Girar em Z por fx leva a lâmpada para +x; girar em X por −fz leva para +z.
    quat.setFromEuler(euler.set(-p.fz, 0, p.fx));
    f.pose.compose(p.pivo, quat, escala.set(1, 1, 1));
    escreverPecas(f);
    return p.movendo;
  }

  /** Luz morrendo: pisca cada vez menos, apaga; depois o soquete faísca de vez em quando. */
  function atualizarLuz(f, dt) {
    let ocupada = false;
    if (f.piscar > 0) {
      f.piscar -= dt;
      const vida = Math.max(0, f.piscar / APAGAR.piscar);
      definirAceso(f, f.piscar > 0 && Math.random() < 0.25 + vida * 0.55);
      ocupada = true;
    }
    if (f.flash > 0) {
      f.flash -= dt;
      if (f.flash <= 0) definirAceso(f, false);
      ocupada = true;
    }
    if (f.faiscando > 0 && f.piscar <= 0) {
      f.faiscando -= dt;
      f.proximaFaisca -= dt;
      if (f.proximaFaisca <= 0) {
        const [a, b] = APAGAR.intervaloFaisca;
        f.proximaFaisca = a + Math.random() * (b - a);
        pontoDaLuz(f, pSaida);
        efeitos.vfx.faiscas(pSaida, BAIXO, 0.7, 5 + Math.floor(Math.random() * 6), COR_FAISCA, 0.7);
        audio.curto(pSaida, 0.45);
        // Às vezes o filamento/reator ainda dá um último lampejo.
        if (Math.random() < 0.3) {
          definirAceso(f, true);
          f.flash = 0.04 + Math.random() * 0.05;
        }
      }
      ocupada = true;
    }
    return ocupada;
  }

  function atualizarTela(f, dt) {
    if (f.glitch <= 0) return false;
    f.glitch -= dt;
    const fase = Math.floor(relogio / GLITCH.periodo) % 2 === 0;
    definirAceso(f, f.glitch > 0 && fase && Math.random() < 0.85);
    return f.glitch > 0;
  }

  /** Rack/console: LEDs de avaria piscando; em curto, faíscas e fumaça fina saindo da frente. */
  function atualizarCasco(f, dt) {
    let ocupada = false;
    if (!f.quebrada && f.vida < f.def.vida * CURTO.avaria) {
      f.proximoLed -= dt;
      if (f.proximoLed <= 0) {
        f.proximoLed = 0.07;
        for (const led of f.leds) {
          if (!led.piscaVermelho) continue;
          pintarLed(led, Math.sin(relogio * 9 + led.fase) > 0.2 ? "vermelho" : "apagado");
        }
      }
      ocupada = true;
    }
    if (f.curto > 0) {
      f.curto -= dt;
      const forca = Math.min(1, f.curto / (CURTO.duracao * 0.5));
      const meiaLargura = f.def.raio * 0.8;
      f.proximaFaisca -= dt;
      if (f.proximaFaisca <= 0) {
        const [a, b] = CURTO.intervaloFaisca;
        f.proximaFaisca = (a + Math.random() * (b - a)) / Math.max(0.3, forca);
        pSaida.copy(f.centro).addScaledVector(f.frente, f.def.raio * 0.55);
        pSaida.x += (Math.random() - 0.5) * meiaLargura;
        pSaida.y += (Math.random() - 0.5) * meiaLargura * 2;
        pSaida.z += (Math.random() - 0.5) * meiaLargura;
        efeitos.vfx.impacto(pSaida, f.frente, COR_ARCO, { escala: 0.25, faiscas: 6 + Math.floor(Math.random() * 8), luz: 0.7 * forca });
        audio.curto(pSaida, 0.6 * forca + 0.2);
      }
      f.restoFumaca += CURTO.fumacaPorSegundo * forca * dt;
      while (f.restoFumaca >= 1) {
        f.restoFumaca -= 1;
        pSaida.copy(f.centro).addScaledVector(f.frente, f.def.raio * 0.5);
        pSaida.y += f.def.raio * 0.6;
        eixo.set((Math.random() - 0.5) * 0.3, 0.5 + Math.random() * 0.4, (Math.random() - 0.5) * 0.3).addScaledVector(f.frente, 0.2);
        efeitos.fumaca.emitir(pSaida, { velocidade: eixo, tamanho: [0.15, 0.9], vida: 2.4, cor: 0x2a2c30, alfa: 0.3, subida: 0.6 });
      }
      ocupada = true;
    }
    return ocupada;
  }

  function somDoCurto() {
    let volume = 0;
    for (const f of ativas) if (f.curto > 0) volume = Math.max(volume, audio.atenuar(f.centro) * Math.min(1, f.curto / 4));
    lacoCurto.definir(volume * 0.1);
  }

  /** @param {number} dt */
  function atualizar(dt) {
    if (!montado) montar();
    relogio += dt;
    for (const f of ativas) {
      let ocupada = atualizarPendulo(f, dt);
      if (TIPOS_LUZ.has(f.tipo)) ocupada = atualizarLuz(f, dt) || ocupada;
      else if (f.tipo === "tela") ocupada = atualizarTela(f, dt) || ocupada;
      else ocupada = atualizarCasco(f, dt) || ocupada;
      if (!ocupada) ativas.delete(f);
    }
    somDoCurto();
    cacos.atualizar(dt);
    for (const c of camadas.values()) {
      if (c.mudou) {
        c.malha.instanceMatrix.needsUpdate = true;
        c.mudou = false;
      }
      if (c.mudouCor && c.malha.instanceColor) {
        c.malha.instanceColor.needsUpdate = true;
        c.mudouCor = false;
      }
    }
  }

  /** Tudo aceso e inteiro de novo (os furos são limpos pelo campo de props, dono deles). */
  function reiniciar() {
    ativas.clear();
    cacos.limpar();
    lacoCurto.definir(0);
    for (const f of instalacoes) {
      f.vida = f.def.vida;
      f.quebrada = false;
      f.piscar = f.flash = f.faiscando = f.glitch = f.curto = 0;
      f.restoFumaca = 0;
      if (f.pendulo) {
        const p = f.pendulo;
        p.fx = p.fz = p.vx = p.vz = 0;
        p.movendo = false;
        f.pose.makeTranslation(p.pivo.x, p.pivo.y, p.pivo.z);
      }
      definirAceso(f, true);
      if (montado) {
        escreverPecas(f);
        for (const led of f.leds) pintarLed(led, led.cor);
      }
    }
    for (const p of pocas.values()) p.acesas = p.total;
    efeitosMapa?.reiniciarLuzes?.();
  }

  function liberar() {
    lacoCurto.parar();
    for (const f of instalacoes) fisica.removerColisor(f.colisor);
    porColisor.clear();
    ativas.clear();
    cacos.liberar();
    for (const c of camadas.values()) c.malha?.dispose();
    for (const geo of Object.values(geos)) geo.dispose();
    materiais.liberar();
    grupo.removeFromParent();
  }

  return {
    grupo,
    adicionar,
    montar,
    registrarImpacto,
    registrarExplosao,
    atualizar,
    reiniciar,
    liberar,
    /** Lista das instalações (depuração e testes). */
    instalacoes,
    get depuracao() {
      let quebradas = 0;
      for (const f of instalacoes) if (f.quebrada) quebradas += 1;
      return { instalacoes: instalacoes.length, quebradas, animando: ativas.size, cacos: cacos.total };
    },
  };
}
