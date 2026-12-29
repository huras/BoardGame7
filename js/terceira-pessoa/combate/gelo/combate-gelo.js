import * as THREE from "three";
import { COM_ALVOS, SO_CENARIO } from "../../fisica-personagem.js";
import { centroDaParte } from "../armas/misseis.js";
import { criarAutoMira } from "../auto-mira/auto-mira.js";
import { criarHudAutoMira } from "../hud-auto-mira.js";
import { criarHudMira } from "../hud-mira.js";
import { criarEfeitosCombateGelo } from "./efeitos-combate-gelo.js";
import { criarPoseGelo } from "./pose-gelo.js";

export const GELO = {
  cor: 0x8fd8ff,
  alcance: 60,
  manter: 1.1,
  /** Segurando mais que isto (s), começa a carga da erupção. */
  toque: 0.3,
  lanca: { preparo: 0.07, avanco: 0.06, pausa: 0.06, volta: 0.18, intervalo: 0.26, velocidade: 30, nivel: 1, poder: 0, congelar: 0, ima: 0.45 },
  erupcao: { carga: 0.7, minimo: 0.5, recarga: 3, alcance: 16, velocidade: 22, largura: 1.3, raio: 3.2, nivel: 1, poder: 1, congelar: 2.2, duracao: 0.5 },
};

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const CIMA = V(0, 1, 0);
const BAIXO = V(0, -1, 0);
const FRENTE = V(0, 0, 1);
const suave = (t) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};
const DURACAO_LANCA = GELO.lanca.preparo + GELO.lanca.avanco + GELO.lanca.pausa + GELO.lanca.volta;
const SOLTURA = GELO.lanca.preparo + GELO.lanca.avanco;

/**
 * Poderes de gelo da Glacia: o clique lança uma lança de gelo, alternando as mãos; segurar junta
 * carga e soltar ergue uma onda de espinhos que congela quem estiver no caminho. Sem mirar, a
 * auto-mira escolhe o alvo.
 * @param {{
 *   cena: THREE.Scene,
 *   fisica: any,
 *   camera: THREE.Camera,
 *   personagem: import("../../personagem-jogavel.js").PersonagemJogavel,
 *   efeitosMundo: ReturnType<typeof import("../../efeitos-mundo.js").criarEfeitosMundo>,
 *   alvos: () => any,
 *   elementos?: { mira?: HTMLElement | null, acerto?: HTMLElement | null, autoMira?: HTMLElement | null },
 *   tremer?: (forca: number) => void,
 * }} p
 */
export function criarCombateGelo({ cena, fisica, camera, personagem, efeitosMundo, alvos, elementos = {}, tremer = () => {} }) {
  const { vfx, fumaca, sintetizador } = efeitosMundo;
  const pose = criarPoseGelo(personagem);
  const efeitos = criarEfeitosCombateGelo(cena);
  const hud = criarHudMira(elementos.mira ?? null, elementos.acerto ?? null);
  const marcarAcerto = (tipo) => hud.marcarAcerto(tipo);
  efeitosMundo.definirMarcador(marcarAcerto);
  const autoMira = criarAutoMira({ fisica, articulacoes: personagem.articulacoes, alvos });
  const hudAutoMira = criarHudAutoMira(elementos.autoMira ?? null);
  const peito = personagem.articulacoes.Spine2 ?? personagem.articulacoes.Hips ?? personagem.grupo;

  const lancas = Array.from({ length: 8 }, () => ({ malha: efeitos.criarLanca(), ativa: false, pos: V(), dir: V(), restante: 0, alvo: null, rastro: 0 }));
  const onda = { ativa: false, origem: V(), dir: V(), andado: 0, comprimento: 0, proximo: 0, forca: 1, atingidos: new Set() };

  const decisao = { forcarMira: false, rumoMira: null };
  const estadoPose = { peso: 0, lado: "Right", preparo: 0, lance: 0, carga: 0, erupcao: 0, arfagem: 0 };
  const comando = { x: 0, z: 0 };
  const mover = { x: 0, y: 0 };
  const origemCamera = V();
  const frenteCamera = V();
  const alvoCamera = V();
  const centroPeito = V();
  const centroMaos = V();
  const origem = V();
  const dir = V();
  const fim = V();
  const normal = V();
  const tmp = V();
  const chao = V();
  const velFumaca = V();

  let mirando = false;
  let apertado = false;
  let tempoApertado = 0;
  let carregando = false;
  let carga = 0;
  let lancaPendente = false;
  let erupcaoPendente = 0;
  let tempoLance = -1;
  let tempoErupcao = -1;
  let lado = "Left";
  let espera = 0;
  let esperaGiro = 0;
  let alvoLance = null;
  let recarga = 0;
  let manter = 0;
  let peso = 0;
  let pesoCarga = 0;
  let faisca = 0;
  let disparos = 0;
  let acertos = 0;

  const som = {
    lance() {
      sintetizador?.chiado({ duracao: 0.22, volume: 0.08, filtro: { tipo: "bandpass", de: 2500, para: 6000, q: 1.5 } });
      sintetizador?.tom({ tipo: "sine", de: 1400, para: 2400, duracao: 0.15, volume: 0.04 });
    },
    impacto() {
      sintetizador?.chiado({ duracao: 0.25, volume: 0.12, filtro: { tipo: "highpass", de: 4000, para: 1800 } });
      sintetizador?.tom({ tipo: "triangle", de: 2600, para: 1100, duracao: 0.14, volume: 0.05 });
    },
    carga(k) {
      sintetizador?.tom({ tipo: "sine", de: 900 + k * 1500, para: 1100 + k * 1700, duracao: 0.12, volume: 0.025 });
    },
    erupcao() {
      sintetizador?.chiado({ duracao: 0.9, volume: 0.2, filtro: { tipo: "highpass", de: 1500, para: 5000 } });
      sintetizador?.tom({ tipo: "triangle", de: 180, para: 50, duracao: 0.6, volume: 0.12 });
      sintetizador?.tom({ tipo: "sine", de: 1600, para: 3200, duracao: 0.5, volume: 0.05 });
    },
  };

  function medirAlvo() {
    camera.getWorldPosition(origemCamera);
    camera.getWorldDirection(frenteCamera);
    const hit = fisica.lancarRaio(origemCamera, frenteCamera, GELO.alcance, COM_ALVOS);
    if (hit) alvoCamera.set(hit.ponto.x, hit.ponto.y, hit.ponto.z);
    else alvoCamera.copy(origemCamera).addScaledVector(frenteCamera, GELO.alcance);
  }

  function medirComando() {
    const n = Math.hypot(frenteCamera.x, frenteCamera.z);
    const intensidade = Math.hypot(mover.x, mover.y);
    if (n < 1e-4 || intensidade < 0.2) {
      comando.x = 0;
      comando.z = 0;
      return comando;
    }
    const fx = frenteCamera.x / n;
    const fz = frenteCamera.z / n;
    comando.x = (-fz * mover.x + fx * mover.y) / intensidade;
    comando.z = (fx * mover.x + fz * mover.y) / intensidade;
    return comando;
  }

  function ferir(campo, colisor, ponto, n, d, cfg, poder) {
    const resultado = campo.registrarImpacto({ colisor, ponto, normal: n, nivel: cfg.nivel, poder, direcao: d, congelar: cfg.congelar }, { quebrarSeErrar: false });
    if (resultado) {
      acertos += 1;
      marcarAcerto(resultado.tipo);
      const parte = campo.parteDoColisor?.(colisor);
      if (parte?.dona) {
        const travada = campo.travaveis?.find((t) => t.parte.dona === parte.dona);
        if (travada) efeitos.envolver(travada.parte);
      }
    }
    return resultado;
  }

  function lancar() {
    const l = lancas.find((x) => !x.ativa) ?? lancas[0];
    peito.getWorldPosition(centroPeito);
    origem.copy(pose.palmas[lado]);
    /* Mão dentro da parede: a lança sai do peito. */
    dir.subVectors(origem, centroPeito);
    const d = dir.length();
    if (d > 1e-3 && fisica.lancarRaio(centroPeito, dir.divideScalar(d), d, SO_CENARIO)) origem.copy(centroPeito);
    if (!autoMira.alvo && !mirando && alvoLance?.parte.atingivel) centroDaParte(alvoLance.parte, alvoCamera);
    dir.subVectors(alvoCamera, origem);
    if (dir.lengthSq() < 0.25) dir.copy(frenteCamera);
    dir.normalize();
    l.ativa = true;
    l.pos.copy(origem);
    l.dir.copy(dir);
    l.restante = GELO.alcance;
    l.alvo = autoMira.alvo ?? (alvoLance?.parte.atingivel ? alvoLance : null);
    l.rastro = 0;
    l.malha.position.copy(origem);
    l.malha.quaternion.setFromUnitVectors(FRENTE, dir);
    l.malha.visible = true;
    alvos()?.registrarTiro?.();
    vfx.clarao(origem, dir, GELO.cor, { escala: 0.7, faiscas: 5, luz: 0.6 });
    som.lance();
    tremer(0.03);
    disparos += 1;
  }

  function quebrarLanca(l, colisor) {
    l.ativa = false;
    l.malha.visible = false;
    const campo = alvos();
    const parte = campo?.parteDoColisor?.(colisor) ?? null;
    const resultado = campo ? ferir(campo, colisor, fim, normal, l.dir, GELO.lanca, GELO.lanca.poder) : null;
    if (!resultado) campo?.registrarErro?.();
    vfx.impacto(fim, normal, GELO.cor, { escala: 0.9, faiscas: 10, luz: 0.8 });
    efeitos.estilhacar(fim, normal, 10);
    fumaca.emitir(fim, { velocidade: normal, tamanho: [0.15, 0.6], vida: 0.8, cor: 0xd8f0ff, alfa: 0.35, subida: 0.2 });
    if (!parte) {
      efeitos.geada(fim, normal, 1.1);
      for (let i = 0; i < 3; i += 1) efeitos.espinho(fim, normal, 0.25 + Math.random() * 0.2, 0.35, 0, 1.4, 1.2);
    }
    som.impacto();
  }

  function voar(dt) {
    for (const l of lancas) {
      if (!l.ativa) continue;
      const passo = Math.min(l.restante, GELO.lanca.velocidade * dt);
      if (l.alvo?.parte.atingivel) {
        /* Correção leve rumo ao alvo travado. */
        centroDaParte(l.alvo.parte, tmp).sub(l.pos);
        const d = tmp.length();
        if (d > 1e-3 && tmp.divideScalar(d).dot(l.dir) > 0.8) l.dir.lerp(tmp, 1 - Math.exp(-12 * dt)).normalize();
      }
      const hit = fisica.lancarRaio(l.pos, l.dir, passo, COM_ALVOS);
      if (hit) {
        fim.set(hit.ponto.x, hit.ponto.y, hit.ponto.z);
        normal.set(hit.normal.x, hit.normal.y, hit.normal.z);
        quebrarLanca(l, hit.colisor);
        continue;
      }
      if (l.alvo?.parte.atingivel) {
        tmp.subVectors(centroDaParte(l.alvo.parte, fim), l.pos);
        const ao = THREE.MathUtils.clamp(tmp.dot(l.dir), 0, passo);
        if (tmp.addScaledVector(l.dir, -ao).length() < GELO.lanca.ima) {
          normal.copy(l.dir).negate();
          quebrarLanca(l, l.alvo.colisor);
          continue;
        }
      }
      l.pos.addScaledVector(l.dir, passo);
      l.restante -= passo;
      if (l.restante <= 0) {
        l.ativa = false;
        l.malha.visible = false;
        alvos()?.registrarErro?.();
        continue;
      }
      l.malha.position.copy(l.pos);
      l.malha.quaternion.setFromUnitVectors(FRENTE, l.dir);
      l.rastro += passo;
      if (l.rastro > 0.8) {
        l.rastro = 0;
        velFumaca.set(Math.random() - 0.5, Math.random() * 0.3, Math.random() - 0.5).multiplyScalar(0.3);
        fumaca.emitir(l.pos, { velocidade: velFumaca, tamanho: [0.05, 0.25], vida: 0.4, cor: 0xd0ecff, alfa: 0.25, subida: 0.1 });
      }
    }
  }

  function noChao(p) {
    tmp.set(p.x, p.y + 1, p.z);
    const hit = fisica.lancarRaio(tmp, BAIXO, 4, SO_CENARIO);
    return chao.set(p.x, hit ? hit.ponto.y : personagem.grupo.position.y, p.z);
  }

  function erguerOnda(forca) {
    const E = GELO.erupcao;
    const pes = personagem.grupo.position;
    onda.dir.subVectors(alvoCamera, pes).setY(0);
    let comprimento = onda.dir.length();
    if (comprimento < 1e-3) onda.dir.copy(frenteCamera).setY(0);
    onda.dir.normalize();
    comprimento = THREE.MathUtils.clamp(comprimento, 3, E.alcance);
    /* A onda para na parede. */
    tmp.set(pes.x, pes.y + 0.6, pes.z);
    const parede = fisica.lancarRaio(tmp, onda.dir, comprimento, SO_CENARIO);
    if (parede) comprimento = Math.max(1, parede.distancia - 0.3);
    onda.ativa = true;
    onda.origem.copy(pes);
    onda.andado = 1;
    onda.proximo = 1;
    onda.comprimento = comprimento;
    onda.forca = forca;
    onda.atingidos.clear();
    alvos()?.registrarTiro?.();
    vfx.clarao(centroMaos, onda.dir, GELO.cor, { escala: 1.6, faiscas: 12, luz: 2 });
    som.erupcao();
    tremer(0.25);
    disparos += 1;
  }

  function atingirOnda(campo, ponto, raio) {
    if (!campo) return;
    const E = GELO.erupcao;
    for (const entrada of campo.travaveis ?? []) {
      const { parte } = entrada;
      if (!parte.atingivel || onda.atingidos.has(entrada)) continue;
      centroDaParte(parte, fim);
      if (Math.hypot(fim.x - ponto.x, fim.z - ponto.z) > raio || Math.abs(fim.y - ponto.y) > 3) continue;
      origem.set(ponto.x, ponto.y + 1, ponto.z);
      dir.subVectors(fim, origem);
      const d = dir.length();
      if (d > 1e-3 && fisica.lancarRaio(origem, dir.divideScalar(d), d, SO_CENARIO)) continue;
      onda.atingidos.add(entrada);
      normal.copy(onda.dir).negate();
      ferir(campo, entrada.colisor ?? parte.colisor, fim, normal, onda.dir, E, E.poder * onda.forca);
      vfx.impacto(fim, normal, GELO.cor, { escala: 1.3, faiscas: 12, luz: 1.2 });
      efeitos.estilhacar(fim, CIMA, 12, 1.3);
    }
  }

  function avancarOnda(dt) {
    if (!onda.ativa) return;
    const E = GELO.erupcao;
    const campo = alvos();
    onda.andado = Math.min(onda.comprimento, onda.andado + E.velocidade * dt);
    while (onda.proximo <= onda.andado) {
      origem.copy(onda.origem).addScaledVector(onda.dir, onda.proximo);
      noChao(origem);
      const k = onda.proximo / onda.comprimento;
      for (const s of [-1, 1]) {
        tmp.copy(chao);
        const desvio = s * (0.15 + Math.random() * 0.4);
        tmp.x += -onda.dir.z * desvio;
        tmp.z += onda.dir.x * desvio;
        efeitos.espinho(tmp, CIMA, (0.45 + k * 0.7 + Math.random() * 0.5) * (0.7 + 0.3 * onda.forca), 0.7 + k * 0.5 + Math.random() * 0.4, 0, 1.5, 0.8);
      }
      if (Math.round(onda.proximo / 0.7) % 3 === 0) {
        efeitos.geada(chao, CIMA, 1.8, 2.2);
        fumaca.emitir(chao, { tamanho: [0.3, 1.1], vida: 1, cor: 0xd8f0ff, alfa: 0.3, subida: 0.3 });
      }
      atingirOnda(campo, chao, E.largura);
      onda.proximo += 0.7;
    }
    if (onda.andado < onda.comprimento) return;
    onda.ativa = false;
    origem.copy(onda.origem).addScaledVector(onda.dir, onda.comprimento);
    noChao(origem);
    const raio = E.raio * (0.7 + 0.3 * onda.forca);
    for (let i = 0; i < 14; i += 1) {
      const a = (i / 14) * Math.PI * 2;
      const r = raio * (0.2 + Math.random() * 0.6);
      tmp.set(chao.x + Math.cos(a) * r, chao.y, chao.z + Math.sin(a) * r);
      efeitos.espinho(tmp, CIMA, 1 + Math.random() * 0.9, 1.2, r * 0.05, 1.8, 0.8);
    }
    efeitos.geada(chao, CIMA, raio * 2.4, 3);
    tmp.copy(chao).y += 0.5;
    vfx.impacto(tmp, CIMA, GELO.cor, { escala: 2.2, faiscas: 20, luz: 2.5 });
    efeitos.estilhacar(tmp, CIMA, 16, 1.5);
    fumaca.emitir(tmp, { tamanho: [0.8, 2.6], vida: 1.3, cor: 0xd8f0ff, alfa: 0.35, subida: 0.4 });
    atingirOnda(campo, chao, raio);
    if (!onda.atingidos.size) campo?.registrarErro?.();
  }

  function cancelar() {
    lancaPendente = false;
    erupcaoPendente = 0;
    carregando = false;
    carga = 0;
    tempoLance = -1;
    tempoErupcao = -1;
    manter = 0;
    apertado = false;
    for (const l of lancas) {
      l.ativa = false;
      l.malha.visible = false;
    }
    onda.ativa = false;
    autoMira.zerar();
    vfx.definirCarga(0, GELO.cor, false);
    efeitosMundo.boca = null;
  }

  return {
    decidir(dt, e) {
      mirando = e.mirar;
      mover.x = e.mover?.x ?? 0;
      mover.y = e.mover?.y ?? 0;
      if (e.atirar && !apertado) {
        apertado = true;
        tempoApertado = 0;
        lancaPendente = true;
      } else if (e.atirar) {
        tempoApertado += dt;
        if (!carregando && tempoApertado >= GELO.toque && recarga <= 0) carregando = true;
      } else if (apertado) {
        apertado = false;
        if (carregando && carga >= GELO.erupcao.minimo) erupcaoPendente = carga;
        carregando = false;
        carga = 0;
      }
      if (carregando) carga = Math.min(1, carga + dt / GELO.erupcao.carga);
      if (lancaPendente || erupcaoPendente || carregando || tempoLance >= 0 || tempoErupcao >= 0) manter = GELO.manter;
      else manter = Math.max(0, manter - dt);
      const ativo = mirando || apertado || manter > 0;
      peso += ((ativo ? 1 : 0) - peso) * (1 - Math.exp(-(ativo ? 14 : 5) * dt));
      if (!ativo && peso < 0.01) peso = 0;
      decisao.forcarMira = apertado || manter > 0;
      decisao.rumoMira = decisao.forcarMira && !mirando ? autoMira.rumo : null;
      return decisao;
    },
    posAnimacao() {},
    atualizar(dt, { rumo = 0 } = {}) {
      medirAlvo();
      const quadril = !mirando && (apertado || manter > 0);
      autoMira.atualizar(dt, { ativo: quadril, frenteCamera, comando: medirComando(), velocidadeProjetil: GELO.lanca.velocidade });
      if (autoMira.alvo) alvoCamera.copy(autoMira.ponto);

      espera = Math.max(0, espera - dt);
      recarga = Math.max(0, recarga - dt);
      let pronto = peso > 0.6 && (mirando || !autoMira.alvo || autoMira.assentado);
      if (lancaPendente || erupcaoPendente) {
        const pes = personagem.grupo.position;
        const desejado = Math.atan2(alvoCamera.x - pes.x, alvoCamera.z - pes.z);
        const desalinho = Math.abs(Math.atan2(Math.sin(desejado - rumo), Math.cos(desejado - rumo)));
        esperaGiro += dt;
        if (desalinho > 0.5 && esperaGiro < 0.3) pronto = false;
      } else esperaGiro = 0;
      let soltar = false;
      if (lancaPendente && pronto && espera <= 0 && tempoErupcao < 0) {
        lancaPendente = false;
        esperaGiro = 0;
        espera = GELO.lanca.intervalo;
        lado = lado === "Right" ? "Left" : "Right";
        tempoLance = 0;
        alvoLance = mirando ? null : autoMira.alvo;
      } else if (tempoLance >= 0) {
        const antes = tempoLance;
        tempoLance += dt;
        if (antes < SOLTURA && tempoLance >= SOLTURA) soltar = true;
        if (tempoLance >= DURACAO_LANCA) tempoLance = -1;
      }
      let erguer = 0;
      if (erupcaoPendente && pronto && (tempoLance < 0 || tempoLance > SOLTURA)) {
        erguer = erupcaoPendente;
        erupcaoPendente = 0;
        esperaGiro = 0;
        recarga = GELO.erupcao.recarga;
        tempoErupcao = 0;
        tempoLance = -1;
      } else if (tempoErupcao >= 0) {
        tempoErupcao += dt;
        if (tempoErupcao >= GELO.erupcao.duracao) tempoErupcao = -1;
      }

      const L = GELO.lanca;
      estadoPose.peso = peso;
      estadoPose.lado = lado;
      estadoPose.preparo = 0;
      estadoPose.lance = 0;
      if (tempoLance >= 0) {
        if (tempoLance < L.preparo) estadoPose.preparo = suave(tempoLance / L.preparo);
        else if (tempoLance < SOLTURA) {
          const u = (tempoLance - L.preparo) / L.avanco;
          estadoPose.preparo = 1 - u;
          estadoPose.lance = u;
        } else estadoPose.lance = 1 - suave((tempoLance - SOLTURA - L.pausa) / L.volta);
      }
      pesoCarga += ((carregando ? 1 : 0) - pesoCarga) * (1 - Math.exp(-12 * dt));
      estadoPose.carga = pesoCarga;
      estadoPose.erupcao = tempoErupcao >= 0 ? 1 - suave((tempoErupcao - 0.2) / (GELO.erupcao.duracao - 0.2)) : 0;
      peito.getWorldPosition(centroPeito);
      tmp.subVectors(alvoCamera, centroPeito).normalize();
      estadoPose.arfagem = THREE.MathUtils.clamp(tmp.y, -0.6, 0.6);
      pose.aplicar(estadoPose);
      centroMaos.lerpVectors(pose.palmas.Right, pose.palmas.Left, 0.5);

      if (soltar) lancar();
      if (erguer) erguerOnda(erguer);
      voar(dt);
      avancarOnda(dt);

      if (carregando) {
        faisca -= dt;
        if (faisca <= 0) {
          faisca = 0.1 - carga * 0.05;
          vfx.faiscas(centroMaos, CIMA, 1.5, 1 + Math.floor(carga * 2), GELO.cor, 0.3 + carga * 0.3);
          som.carga(carga);
        }
      }
      vfx.definirCarga(carregando ? carga * 0.6 : 0, GELO.cor, carga >= 1);
      efeitosMundo.boca = carregando ? centroMaos : null;
      efeitos.orbitar(pose.palmas, peso, carregando ? Math.max(0.05, carga) : 0, centroMaos);
      efeitos.atualizar(dt);

      hud.atualizarAcerto(dt);
      hudAutoMira.atualizar({ alvo: autoMira.alvo, ponto: autoMira.ponto, camera, disparando: quadril });
      hud.atualizar({
        visivel: true,
        repouso: peso < 0.5 || autoMira.alvo !== null,
        anel: carregando ? carga : recarga / GELO.erupcao.recarga,
        cor: GELO.cor,
        pulsando: carga >= 1,
        arma: carregando ? "laser" : "canhao",
        giro: 0,
      });
    },
    guardar() {
      cancelar();
      peso = 0;
      pesoCarga = 0;
      pose.zerar();
      efeitos.limpar();
      hud.esconder();
      hudAutoMira.esconder();
    },
    recolher: cancelar,
    get alvoAuto() {
      return autoMira.alvo ? autoMira.ponto : null;
    },
    get depuracao() {
      return {
        arma: "Poderes de gelo",
        montada: "mãos",
        fase: carregando ? "carregando" : tempoErupcao >= 0 ? "erupcao" : tempoLance >= 0 ? "lance" : "pronta",
        progresso: carregando ? carga : tempoLance >= 0 ? tempoLance / DURACAO_LANCA : 0,
        peso,
        alinhamento: 0,
        detalhe: `disparos ${disparos} · acertos ${acertos}`,
        fumaca: fumaca.total,
        slots: [],
        cobertura: 0,
        autoMira: autoMira.depuracao,
      };
    },
    liberar() {
      cancelar();
      peso = 0;
      pose.zerar();
      efeitosMundo.definirMarcador(null);
      efeitos.liberar();
      hud.esconder();
      hudAutoMira.esconder();
    },
  };
}
