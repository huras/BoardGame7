/**
 * Osso de mola: movimento secundário de tecido mole (seios, glúteos, barriga, bochechas...).
 *
 * Um ponto de massa fica preso, por uma mola amortecida, ao seu lugar na pose animada (o "alvo").
 * Quando o corpo acelera ou gira, o alvo foge e a massa vai atrás com atraso e sobra. O resultado
 * vai para o osso de um de dois jeitos:
 * - "giro": o osso gira (e estica/achata mantendo o volume) para apontar para a massa. Bom para
 *   volumes presos numa base, como seios;
 * - "translacao": o osso (e seus seguidores) desliza junto com a massa. Bom para massas largas sem
 *   pivô claro, como glúteos e barriga, onde a queda suave dos pesos de pele dá a forma.
 *
 * - Parâmetros de artista: frequência (Hz) e razão de amortecimento (zeta), não constantes cruas.
 * - Rigidez e limites por eixo do personagem (lado, vertical, frente), no referencial do osso pai.
 * - Gravidade relativa à pose de ligação: em pé, a queda já está na malha; deitado, ela aparece.
 * - Subpassos com o alvo interpolado dentro do quadro: estável e igual em 30, 60 ou 144 fps.
 * - Limite elipsoidal assimétrico (cima/baixo, frente/trás) que corta só a velocidade para fora.
 * - Se a animação escrever no osso, essa pose vira a base; senão a base é a pose de repouso.
 */
import * as THREE from "three";

/** Maior subpasso de integração (s). */
const SUBPASSO = 1 / 240;
/** Deslocamento do alvo num quadro acima do qual a mola recomeça (teleporte, troca de corpo). */
const TELEPORTE = 0.5;

export const MOLA_PADRAO = {
  modo: "giro",
  /** Frequência natural (Hz) do eixo vertical. */
  frequencia: 2.4,
  /** Razão de amortecimento: 0 oscila para sempre, 1 volta sem passar do ponto. */
  amortecimento: 0.26,
  /** Multiplica a rigidez em cada eixo do personagem. */
  rigidez: { lado: 0.85, vertical: 1, frente: 1.6 },
  /** Limites do deslocamento, em fração do tamanho (ver `tamanho`). */
  limite: { lado: 0.35, cima: 0.3, baixo: 0.45, frente: 0.25, tras: 0.12 },
  /** Metros que valem 1 nos limites; null usa a distância do osso até o centro de massa. */
  tamanho: null,
  /** Fração da gravidade (relativa à pose de ligação) sentida pela massa. */
  gravidade: 0.6,
  /** Quanto do deslocamento simulado chega ao osso (1 = acompanha a massa exatamente). */
  intensidade: 1,
  /** Só no modo giro: quanto da variação de distância vira esticar/achatar (0 desliga). */
  estica: 0.35,
};

const EIXOS = ["x", "y", "z"];

function guardarPose(o) {
  return { posicao: o.position.clone(), quaternion: o.quaternion.clone(), escala: o.scale.clone() };
}

/**
 * @param {THREE.Object3D} osso
 * @param {{ centroLocal: THREE.Vector3, seguidores?: THREE.Object3D[] } & Partial<typeof MOLA_PADRAO>} opcoes
 *   centroLocal: centro de massa do tecido no espaço do osso (pose de ligação).
 *   seguidores: só no modo translacao; recebem o mesmo deslocamento de mundo que o osso.
 */
export function criarOssoMola(osso, opcoes) {
  const cfg = { ...MOLA_PADRAO, ...opcoes };
  const centroLocal = opcoes.centroLocal.clone();
  const pai = osso.parent;
  const nos = [osso, ...(opcoes.seguidores ?? [])];
  osso.updateWorldMatrix(true, false);

  /** Referencial do personagem no espaço do pai: na ligação, o eixo X do mundo é o lado, Y o vertical, Z a frente. */
  const quatLigacaoPaiInv = pai.getWorldQuaternion(new THREE.Quaternion()).invert();

  /** Eixo local mais alinhado ao centro de massa: só ele estica, para a escala não cisalhar. */
  const direcaoCentro = centroLocal.clone().normalize();
  const eixoEstica = EIXOS.reduce((a, b) => (Math.abs(direcaoCentro[b]) > Math.abs(direcaoCentro[a]) ? b : a));
  const podeEsticar = Math.abs(direcaoCentro[eixoEstica]) > 0.85;

  const bases = nos.map(guardarPose);
  const aplicados = nos.map(guardarPose);

  const massa = new THREE.Vector3();
  const velocidade = new THREE.Vector3();
  const alvo = new THREE.Vector3();
  const alvoAnterior = new THREE.Vector3();
  const velocidadeAlvo = new THREE.Vector3();
  const origem = new THREE.Vector3();
  const quatPersonagem = new THREE.Quaternion();
  const quatPersonagemInv = new THREE.Quaternion();
  const quatPai = new THREE.Quaternion();
  const quatPaiInv = new THREE.Quaternion();
  const escalaPai = new THREE.Vector3();
  const giro = new THREE.Quaternion();
  const gravidadeLocal = new THREE.Vector3();
  const impulsos = new THREE.Vector3();
  const alvoPasso = new THREE.Vector3();
  const d = new THREE.Vector3();
  const v = new THREE.Vector3();
  const acel = new THREE.Vector3();
  const temp = new THREE.Vector3();
  const temp2 = new THREE.Vector3();
  const GRAVIDADE = new THREE.Vector3(0, -9.81, 0);
  let iniciada = false;

  /** Pega a pose base do quadro: a da animação, se ela escreveu no nó, ou a guardada. */
  function lerBase() {
    nos.forEach((no, i) => {
      const base = bases[i];
      const aplicado = aplicados[i];
      const intocado =
        no.position.equals(aplicado.posicao) &&
        no.quaternion.equals(aplicado.quaternion) &&
        no.scale.equals(aplicado.escala);
      if (!intocado) {
        base.posicao.copy(no.position);
        base.quaternion.copy(no.quaternion);
        base.escala.copy(no.scale);
      }
      no.position.copy(base.posicao);
      no.quaternion.copy(base.quaternion);
      no.scale.copy(base.escala);
    });
    osso.updateWorldMatrix(true, false);
  }

  function medirAlvo(destino) {
    return destino.copy(centroLocal).applyMatrix4(osso.matrixWorld);
  }

  function reiniciar() {
    lerBase();
    medirAlvo(alvo);
    massa.copy(alvo);
    alvoAnterior.copy(alvo);
    velocidade.set(0, 0, 0);
    impulsos.set(0, 0, 0);
    iniciada = true;
  }

  /** Raios do elipsoide do lado em que o deslocamento está (em metros). */
  function limitar(tamanho) {
    const { lado, cima, baixo, frente, tras } = cfg.limite;
    const rx = lado * tamanho;
    const ry = (d.y >= 0 ? cima : baixo) * tamanho;
    const rz = (d.z >= 0 ? frente : tras) * tamanho;
    const m = Math.hypot(d.x / rx, d.y / ry, d.z / rz);
    if (m <= 1) return;
    d.divideScalar(m);
    /** Normal do elipsoide no ponto: corta só a parte da velocidade que ainda sai dele. */
    temp.set(d.x / (rx * rx), d.y / (ry * ry), d.z / (rz * rz)).normalize();
    const saindo = v.dot(temp);
    if (saindo > 0) v.addScaledVector(temp, -saindo);
  }

  /** Deslocamento medido contra o alvo do começo do subpasso e devolvido contra o do fim. */
  function passo(h, inicio, fim, tamanho) {
    alvoPasso.lerpVectors(alvoAnterior, alvo, inicio);
    d.subVectors(massa, alvoPasso).applyQuaternion(quatPersonagemInv);
    alvoPasso.lerpVectors(alvoAnterior, alvo, fim);
    v.subVectors(velocidade, velocidadeAlvo).applyQuaternion(quatPersonagemInv);

    const w = 2 * Math.PI * cfg.frequencia;
    const { lado, vertical, frente } = cfg.rigidez;
    const rigidezes = [lado, vertical, frente];
    EIXOS.forEach((eixo, i) => {
      const wi = w * Math.sqrt(rigidezes[i]);
      acel[eixo] = -wi * wi * d[eixo] - 2 * cfg.amortecimento * wi * v[eixo];
    });
    acel.addScaledVector(gravidadeLocal, cfg.gravidade);

    v.addScaledVector(acel, h);
    d.addScaledVector(v, h);
    limitar(tamanho);

    massa.copy(d).applyQuaternion(quatPersonagem).add(alvoPasso);
    velocidade.copy(v).applyQuaternion(quatPersonagem).add(velocidadeAlvo);
  }

  function marcarAplicados() {
    nos.forEach((no, i) => {
      aplicados[i].posicao.copy(no.position);
      aplicados[i].quaternion.copy(no.quaternion);
      aplicados[i].escala.copy(no.scale);
      no.updateMatrixWorld(true);
    });
  }

  /** Gira o osso da direção do alvo para a da massa e estica pela razão das distâncias. */
  function aplicarGiro() {
    osso.getWorldPosition(origem);
    temp.subVectors(alvo, origem);
    const distanciaAlvo = temp.length();
    temp2.subVectors(massa, alvo).multiplyScalar(cfg.intensidade).add(alvo).sub(origem);
    const distanciaMassa = temp2.length();
    if (distanciaAlvo < 1e-6 || distanciaMassa < 1e-6) return;
    giro.setFromUnitVectors(temp.divideScalar(distanciaAlvo), temp2.divideScalar(distanciaMassa));

    pai.getWorldQuaternion(quatPai);
    quatPaiInv.copy(quatPai).invert();
    osso.quaternion.copy(quatPaiInv).multiply(giro).multiply(quatPai).multiply(bases[0].quaternion);

    if (podeEsticar && cfg.estica > 0) {
      const s = THREE.MathUtils.clamp(1 + (distanciaMassa / distanciaAlvo - 1) * cfg.estica, 0.85, 1.15);
      const lateral = 1 / Math.sqrt(s);
      for (const eixo of EIXOS) osso.scale[eixo] *= eixo === eixoEstica ? s : lateral;
    }
  }

  /** Desliza o osso e os seguidores pelo deslocamento de mundo da massa, cada um no espaço do seu pai. */
  function aplicarTranslacao() {
    temp2.subVectors(massa, alvo).multiplyScalar(cfg.intensidade);
    for (const no of nos) {
      no.parent.getWorldQuaternion(quatPaiInv).invert();
      no.parent.getWorldScale(escalaPai);
      temp.copy(temp2).applyQuaternion(quatPaiInv).divide(escalaPai);
      no.position.add(temp);
    }
  }

  /** Chamar depois da animação do quadro e antes de desenhar; pais antes dos filhos. */
  function atualizar(dt) {
    if (!iniciada) reiniciar();
    lerBase();
    alvoAnterior.copy(alvo);
    medirAlvo(alvo);
    if (dt <= 0 || alvo.distanceTo(alvoAnterior) > TELEPORTE) {
      reiniciar();
      marcarAplicados();
      return;
    }

    pai.getWorldQuaternion(quatPersonagem).multiply(quatLigacaoPaiInv);
    quatPersonagemInv.copy(quatPersonagem).invert();
    /** Gravidade de agora menos a da ligação, no referencial do personagem. */
    gravidadeLocal.copy(GRAVIDADE).applyQuaternion(quatPersonagemInv).sub(GRAVIDADE);
    velocidadeAlvo.subVectors(alvo, alvoAnterior).divideScalar(dt);
    velocidade.add(impulsos);
    impulsos.set(0, 0, 0);

    osso.getWorldPosition(origem);
    const tamanho = cfg.tamanho ?? Math.max(1e-4, origem.distanceTo(alvo));
    const n = Math.max(1, Math.ceil(dt / SUBPASSO));
    for (let k = 1; k <= n; k += 1) passo(dt / n, (k - 1) / n, k / n, tamanho);
    if (cfg.modo === "translacao") aplicarTranslacao();
    else aplicarGiro();
    marcarAplicados();
  }

  /** Volta à pose base e para a simulação (ao desligar a física). */
  function restaurar() {
    nos.forEach((no, i) => {
      no.position.copy(bases[i].posicao);
      no.quaternion.copy(bases[i].quaternion);
      no.scale.copy(bases[i].escala);
    });
    marcarAplicados();
    iniciada = false;
  }

  /** Soma uma velocidade (m/s, mundo) à massa no próximo quadro: pulo, pancada, chacoalhão. */
  function empurrar(deltaVelocidade) {
    impulsos.add(deltaVelocidade);
  }

  /** Ajusta parâmetros em tempo real (mesmas chaves das opções). */
  function configurar(parcial) {
    Object.assign(cfg, parcial);
  }

  return { osso, atualizar, reiniciar, restaurar, empurrar, configurar, massa, alvo };
}
