import * as THREE from "three";
import { NIVEIS, criarGatilhoCanhao } from "./gatilho-canhao.js";
import { criarProjeteisCanhao } from "./projeteis-canhao.js";

/** Cores do reforço: o tiro reforçado solta faíscas brancas e rosa. */
const COR_REFORCO = 0xffe1f6;

/**
 * Arma 1 — canhão de carga. Toque: tiro rápido; segurar: carga em dois níveis.
 * Um tiro rápido que alcança o carregado cheio é absorvido e o reforça
 * (mais rápido, maior, mais forte e atravessa um alvo por reforço).
 * @param {import("./registro-armas.js").ServicosArma} s
 * @param {ReturnType<typeof import("../../../manequim-lowpoly/canhao-braco.js").criarCanhaoBraco>} morfo
 */
export function criarArmaCanhao(s, morfo) {
  const gatilho = criarGatilhoCanhao();
  const pBoca = new THREE.Vector3();
  const dirTiro = new THREE.Vector3();
  let disparoPendente = -1;
  let reforcos = 0;

  const projeteis = criarProjeteisCanhao({
    cena: s.cena,
    fisica: s.fisica,
    aoImpactar(ponto, normal, nivel, colisor, direcao, poder) {
      const reforcado = poder > 0;
      s.vfx.impacto(ponto, normal, reforcado ? COR_REFORCO : NIVEIS[nivel].cor, {
        escala: 1 + nivel * 0.8 + poder * 0.4,
        faiscas: NIVEIS[nivel].faiscas + poder * 8,
        luz: 1 + nivel * 0.7,
      });
      s.audioCanhao.impacto(nivel);
      const resultado = s.alvos()?.registrarImpacto(
        { colisor, ponto, normal, nivel, direcao, poder },
        { quebrarSeErrar: !reforcado },
      );
      if (resultado) s.marcarAcerto(resultado.tipo);
      if (reforcado && resultado && resultado.tipo !== "ricochete") {
        s.tremer(0.12);
        return true;
      }
      return false;
    },
    aoExpirar() {
      s.alvos()?.registrarErro();
    },
    aoReforcar(ponto, direcao, poder) {
      reforcos += 1;
      s.vfx.impacto(ponto, direcao, COR_REFORCO, { escala: 1.4 + poder * 0.3, faiscas: 14, luz: 2 });
      s.vfx.faiscas(ponto, direcao, 0.5, 18, NIVEIS[2].cor, 1.6);
      s.audioCanhao.reforco(poder);
      s.tremer(0.08 + poder * 0.04);
    },
  });

  function disparar(nivel, quadro) {
    quadro.direcaoDaBoca(morfo.boca, pBoca, dirTiro);
    if (projeteis.disparar(nivel, pBoca, dirTiro)) s.alvos()?.registrarTiro();
    s.vfx.clarao(pBoca, dirTiro, NIVEIS[nivel].cor, { escala: 1 + nivel * 0.7, faiscas: 3 + nivel * 4, luz: 1 + nivel * 0.6 });
    morfo.dispararFlash(1 + nivel * 0.6);
    s.coice(NIVEIS[nivel].recuo, dirTiro);
    s.reprodutor?.tocarUmaVez(nivel > 0 ? "disparo-carregado" : "disparo");
    if (nivel > 0) {
      s.audioCanhao.pararCarga();
      s.audioCanhao.tiroCarregado(nivel);
    } else {
      s.audioCanhao.tiroRapido();
    }
  }

  return {
    id: "canhao",
    nome: "Canhão",
    cor: NIVEIS[0].cor,
    morfo,
    /** @param {import("./registro-armas.js").EntradaGatilho} e */
    gatilho(dt, e) {
      const eventos = gatilho.atualizar(dt, {
        atirar: e.atirar,
        armado: e.armado,
        podeDisparar: e.pronto,
        rapidosNaTela: projeteis.ativos(0),
        manterArmado: e.manterArmado,
      });
      for (const ev of eventos) {
        if (ev.tipo === "iniciouCarga") s.audioCanhao.iniciarCarga();
        else if (ev.tipo === "cancelouCarga") s.audioCanhao.pararCarga();
        else if (ev.tipo === "disparou") disparoPendente = ev.nivel;
      }
    },
    /** @param {import("./registro-armas.js").QuadroArma} quadro */
    atualizar(dt, quadro) {
      const nivel = gatilho.nivelCarga;
      const fracao = quadro.selecionada ? gatilho.fracaoCarga : 0;
      morfo.definirCarga(fracao, NIVEIS[nivel].cor, nivel > 0);
      if (disparoPendente >= 0) {
        disparar(disparoPendente, quadro);
        disparoPendente = -1;
      }
      if (quadro.selecionada) {
        s.audioCanhao.definirCarga(fracao, nivel);
        s.vfx.definirCarga(fracao, NIVEIS[nivel].cor, nivel > 0);
      }
      projeteis.atualizar(dt);
    },
    get ocupada() {
      return gatilho.ocupado;
    },
    /** Velocidade do próximo tiro (m/s): a auto-mira antecipa o alvo em movimento. */
    get velocidadeProjetil() {
      return NIVEIS[gatilho.nivelCarga].velocidade;
    },
    get carregando() {
      return gatilho.fracaoCarga > 0;
    },
    /** A carga junta energia na boca. */
    get bocaCarga() {
      return morfo.boca;
    },
    hud() {
      const nivel = gatilho.nivelCarga;
      return { anel: gatilho.fracaoCarga, cor: NIVEIS[nivel].cor, pulsando: nivel >= 2, status: "" };
    },
    aoDesequipar() {
      if (gatilho.cancelar()) s.audioCanhao.pararCarga();
      disparoPendente = -1;
      s.vfx.definirCarga(0, NIVEIS[0].cor, false);
    },
    get depuracao() {
      return `carga nível ${gatilho.nivelCarga} ${(gatilho.fracaoCarga * 100).toFixed(0)}% · projéteis ${projeteis.total} · reforços ${reforcos} (poder ${projeteis.poderMaximo})`;
    },
    /** Para testes: projéteis em voo. */
    projeteis,
    limpar() {
      gatilho.reiniciar();
      projeteis.limpar();
      disparoPendente = -1;
    },
    liberar() {
      s.audioCanhao.pararCarga();
      projeteis.liberar();
    },
  };
}
