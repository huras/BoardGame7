import * as THREE from "three";
import { COM_ALVOS } from "../fisica-personagem.js";
import { criarHudMira } from "../combate/hud-mira.js";
import { criarTracadores } from "../combate/efeitos/tracadores.js";
import { direcaoNoCone } from "../combate/efeitos/vfx-armas.js";

const CONFIG = {
  /** Raio da câmera que acha o ponto mirado (m). */
  alcance: 70,
  /** Tiros por segundo. */
  cadencia: 7,
  espalhamento: [THREE.MathUtils.degToRad(0.25), THREE.MathUtils.degToRad(1.4)],
  calor: { porTiro: 0.085, limite: 1.5, esfriar: 0.65, esperaEsfriar: 0.3, travamento: 1.3 },
  /** Empurrão do coice no drone (m/s, para trás). */
  coice: 0.9,
  /**
   * Onde o drone paira mirando, no espaço da câmera: acima do ombro esquerdo e um pouco à frente.
   * A câmera de mira fica no ombro direito; do lado dela o drone tampa a retícula.
   */
  pairar: { lado: -0.55, altura: 1.95, atras: -0.65 },
  cor: 0x5ff6ff,
};

/**
 * Combate da Androide Hacker: ela não tem arma no braço, quem atira é o drone. Botão direito
 * traz o drone para cima do ombro e a lente acompanha a retícula; clique dispara lasers curtos
 * do bico da lente até o ponto mirado. Esquenta e trava como a metralhadora.
 * Usa os serviços do mundo (VFX, áudio, alvos) e a retícula da metralhadora.
 * @param {{
 *   cena: THREE.Scene,
 *   fisica: any,
 *   camera: THREE.Camera,
 *   drone: ReturnType<typeof import("./drone-companheiro.js").criarDroneCompanheiro>,
 *   efeitosMundo: ReturnType<typeof import("../efeitos-mundo.js").criarEfeitosMundo>,
 *   alvos: () => any,
 *   elementos?: { mira?: HTMLElement | null, acerto?: HTMLElement | null },
 *   tremer?: (forca: number) => void,
 * }} p
 */
export function criarCombateDrone({ cena, fisica, camera, drone, efeitosMundo, alvos, elementos = {}, tremer = () => {} }) {
  const { vfx, audio } = efeitosMundo;
  const tracadores = criarTracadores(cena);
  const hud = criarHudMira(elementos.mira ?? null, elementos.acerto ?? null);
  const marcarAcerto = (tipo) => hud.marcarAcerto(tipo);
  efeitosMundo.definirMarcador(marcarAcerto);

  let mirando = false;
  let atirando = false;
  let acumulado = 0;
  let calor = 0;
  let travada = 0;
  let semAtirar = 0;

  const origemCamera = new THREE.Vector3();
  const frenteCamera = new THREE.Vector3();
  const alvoCamera = new THREE.Vector3();
  const direita = new THREE.Vector3();
  const pontoPairar = new THREE.Vector3();
  const boca = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const espalhado = new THREE.Vector3();
  const fim = new THREE.Vector3();
  const normal = new THREE.Vector3();

  function medirAlvo() {
    camera.getWorldPosition(origemCamera);
    camera.getWorldDirection(frenteCamera);
    const hit = fisica.lancarRaio(origemCamera, frenteCamera, CONFIG.alcance, COM_ALVOS);
    if (hit) alvoCamera.set(hit.ponto.x, hit.ponto.y, hit.ponto.z);
    else alvoCamera.copy(origemCamera).addScaledVector(frenteCamera, CONFIG.alcance);
  }

  function atirar() {
    drone.pontaLente(boca);
    dir.subVectors(alvoCamera, boca);
    if (dir.lengthSq() < 1e-6) return;
    dir.normalize();
    direcaoNoCone(dir, THREE.MathUtils.lerp(CONFIG.espalhamento[0], CONFIG.espalhamento[1], calor / CONFIG.calor.limite), espalhado);
    const hit = fisica.lancarRaio(boca, espalhado, CONFIG.alcance, COM_ALVOS);
    alvos()?.registrarTiro();
    if (hit) {
      fim.set(hit.ponto.x, hit.ponto.y, hit.ponto.z);
      normal.set(hit.normal.x, hit.normal.y, hit.normal.z);
      vfx.impacto(fim, normal, CONFIG.cor, { escala: 0.3, faiscas: 3, luz: 0 });
      const resultado = alvos()?.registrarImpacto({ colisor: hit.colisor, ponto: fim, normal, nivel: 0, direcao: espalhado });
      if (resultado) marcarAcerto(resultado.tipo);
    } else {
      fim.copy(boca).addScaledVector(espalhado, CONFIG.alcance);
      alvos()?.registrarErro();
    }
    tracadores.disparar(boca, fim, CONFIG.cor);
    vfx.clarao(boca, espalhado, CONFIG.cor, { escala: 0.35, faiscas: 1, luz: 0.4 });
    audio.tiroLaser();
    const v = drone.maquina.velocidade;
    v.x -= espalhado.x * CONFIG.coice;
    v.y -= espalhado.y * CONFIG.coice;
    v.z -= espalhado.z * CONFIG.coice;
    tremer(0.015);
    calor = Math.min(CONFIG.calor.limite, calor + CONFIG.calor.porTiro);
    if (calor >= CONFIG.calor.limite) {
      travada = CONFIG.calor.travamento;
      audio.superaquecer();
    }
  }

  return {
    /**
     * Antes do controlador: ela vira para a mira enquanto o drone atira.
     * @param {number} dt
     * @param {{ mirar: boolean, atirar: boolean }} e
     */
    decidir(dt, e) {
      mirando = e.mirar;
      atirando = e.atirar && !drone.ocupado;
      return { forcarMira: atirando };
    },
    /**
     * Ponto onde o drone deve pairar (mirando ou atirando) e para onde a lente olha.
     * @param {THREE.Vector3} dono pés da dona
     * @returns {{ fixo: THREE.Vector3 | null, olharPara: THREE.Vector3 | null }}
     */
    pedidoDrone(dono) {
      if (drone.ocupado || !(mirando || atirando)) return { fixo: null, olharPara: mirando || atirando ? alvoCamera : null };
      direita.set(-frenteCamera.z, 0, frenteCamera.x).normalize();
      const { lado, altura, atras } = CONFIG.pairar;
      pontoPairar.copy(dono).addScaledVector(direita, lado);
      pontoPairar.y += altura;
      pontoPairar.x -= frenteCamera.x * atras;
      pontoPairar.z -= frenteCamera.z * atras;
      return { fixo: pontoPairar, olharPara: alvoCamera };
    },
    /** Com a câmera do quadro pronta (antes de mover o drone). */
    medir() {
      medirAlvo();
    },
    /** Depois de mover o drone: dispara, esfria e desenha a retícula. */
    atualizar(dt) {
      if (atirando && travada <= 0) {
        semAtirar = 0;
        acumulado += dt * CONFIG.cadencia;
        while (acumulado >= 1 && travada <= 0) {
          acumulado -= 1;
          atirar();
        }
      } else {
        acumulado = Math.min(acumulado, 0.999);
        if (!atirando) acumulado = 1;
        semAtirar += dt;
      }
      if (travada > 0) {
        travada = Math.max(0, travada - dt);
        calor = Math.max(0, calor - (dt * CONFIG.calor.limite) / CONFIG.calor.travamento);
        if (travada === 0) {
          calor = 0;
          audio.resfriou();
        }
      } else if (semAtirar > CONFIG.calor.esperaEsfriar) {
        calor = Math.max(0, calor - CONFIG.calor.esfriar * dt);
      }
      tracadores.atualizar(dt);
      hud.atualizarAcerto(dt);
      hud.atualizar({
        visivel: true,
        repouso: !(mirando || atirando) || drone.ocupado,
        anel: calor / CONFIG.calor.limite,
        cor: travada > 0 ? 0xff5a1f : CONFIG.cor,
        pulsando: travada > 0 || calor > CONFIG.calor.limite * 0.75,
        arma: "metralhadora",
        giro: 0,
      });
    },
    get pontoMirado() {
      return alvoCamera;
    },
    liberar() {
      tracadores.liberar();
      hud.esconder();
      efeitosMundo.definirMarcador(null);
    },
  };
}
