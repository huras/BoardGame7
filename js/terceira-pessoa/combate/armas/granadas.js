import * as THREE from "three";
import { COM_ALVOS } from "../../fisica-personagem.js";

export const CONFIG_GRANADAS = {
  capacidade: 4,
  raio: 0.055,
  gravidade: 13,
  /** Ímã: puxa a granada em voo para a parte de alvo mais próxima dentro do raio. */
  ima: { raio: 2.4, forca: 42, velocidadeMaxima: 24 },
  /**
   * Rastreio do alvo que estava na mira no lançamento: depois de `inicio` s de arco livre,
   * corrige a velocidade em direção a ele com aceleração limitada (m/s²).
   */
  rastreio: { inicio: 0.18, aceleracao: 46, velocidadeMinima: 13 },
  /** Granada esquecida explode sozinha depois disso (s). */
  autoDetonar: 25,
  /** Detonação em cadeia: uma depois da outra, da mais velha para a mais nova (s). */
  intervaloDetonacao: 0.09,
  intervaloBipe: 0.7,
};

const CIMA = new THREE.Vector3(0, 1, 0);
const COR = new THREE.Color(0x7dff6a);

/**
 * Granadas adesivas: voam em arco com gravidade, são puxadas para alvos próximos (ímã),
 * grudam no que tocarem e, num alvo móvel, ficam presas ao ponto local dele (acompanham o
 * movimento). Se a parte deixa de existir (drone abatido), a granada solta e volta a cair,
 * podendo grudar em outro alvo. Detonação remota em cadeia.
 * @param {{
 *   cena: THREE.Scene,
 *   fisica: { varrerEsfera: Function },
 *   aoGrudar: (ponto: THREE.Vector3, normal: THREE.Vector3, emAlvo: boolean) => void,
 *   aoExplodir: (ponto: THREE.Vector3, normal: THREE.Vector3) => void,
 *   aoBipe: (urgencia: number) => void,
 * }} opcoes
 */
export function criarGranadas({ cena, fisica, aoGrudar, aoExplodir, aoBipe }) {
  const C = CONFIG_GRANADAS;
  const grupo = new THREE.Group();
  grupo.name = "granadas";
  cena.add(grupo);

  const geoCorpo = new THREE.IcosahedronGeometry(C.raio, 1);
  const geoFaixa = new THREE.TorusGeometry(C.raio * 0.98, C.raio * 0.16, 6, 16).rotateX(Math.PI / 2);
  const geoGarra = new THREE.ConeGeometry(C.raio * 0.22, C.raio * 0.9, 5).translate(0, -C.raio * 1.05, 0).rotateX(Math.PI);
  const matCorpo = new THREE.MeshStandardMaterial({ color: 0x2b3036, roughness: 0.45, metalness: 0.6 });
  const matGarra = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, roughness: 0.4, metalness: 0.7 });
  const disposaveis = [geoCorpo, geoFaixa, geoGarra, matCorpo, matGarra];

  const granadas = Array.from({ length: C.capacidade }, () => {
    const malha = new THREE.Group();
    malha.visible = false;
    const corpo = new THREE.Mesh(geoCorpo, matCorpo);
    corpo.castShadow = true;
    const matFaixa = new THREE.MeshStandardMaterial({ color: 0x0c2a10, emissive: COR, emissiveIntensity: 1, toneMapped: false });
    disposaveis.push(matFaixa);
    const faixa = new THREE.Mesh(geoFaixa, matFaixa);
    malha.add(corpo, faixa);
    // Três garras que abrem para baixo quando ela gruda.
    const garras = [0, 1, 2].map((k) => {
      const pivo = new THREE.Group();
      pivo.rotation.y = (k / 3) * Math.PI * 2;
      const garra = new THREE.Mesh(geoGarra, matGarra);
      pivo.add(garra);
      malha.add(pivo);
      return garra;
    });
    grupo.add(malha);
    return {
      ativa: false,
      presa: false,
      detonando: false,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      normal: new THREE.Vector3(0, 1, 0),
      /** @type {{ objeto: THREE.Object3D, atingivel: boolean } | null} */
      ancora: null,
      /** Parte rastreada em voo (a que estava na mira ao lançar). */
      /** @type {{ objeto: THREE.Object3D, atingivel: boolean } | null} */
      rastreada: null,
      local: new THREE.Vector3(),
      normalLocal: new THREE.Vector3(),
      idade: 0,
      tempoPreso: 0,
      atraso: 0,
      bipe: 0,
      giro: new THREE.Vector3(),
      malha,
      matFaixa,
      garras,
      ordem: 0,
    };
  });
  let contador = 0;

  const proximo = new THREE.Vector3();
  const alvoPos = new THREE.Vector3();
  const puxar = new THREE.Vector3();
  const quatTmp = new THREE.Quaternion();
  const ponto = new THREE.Vector3();
  const normal = new THREE.Vector3();

  const ativas = () => granadas.reduce((s, g) => s + (g.ativa ? 1 : 0), 0);

  function soltar(g) {
    g.ativa = false;
    g.ancora = null;
    g.rastreada = null;
    g.malha.visible = false;
  }

  function explodir(g) {
    ponto.copy(g.pos).addScaledVector(g.normal, C.raio);
    normal.copy(g.normal);
    soltar(g);
    aoExplodir(ponto, normal);
  }

  /**
   * @param {THREE.Vector3} origem
   * @param {THREE.Vector3} velocidade
   * @param {{ objeto: THREE.Object3D, atingivel: boolean } | null} [rastreada] alvo na mira
   * @returns {boolean}
   */
  function lancar(origem, velocidade, rastreada = null) {
    let g = granadas.find((x) => !x.ativa);
    if (!g) {
      // Cheio: a mais velha explode para abrir espaço.
      g = granadas.reduce((a, b) => (b.ordem < a.ordem ? b : a));
      explodir(g);
    }
    g.ativa = true;
    g.presa = false;
    g.detonando = false;
    g.pos.copy(origem);
    g.vel.copy(velocidade);
    g.ancora = null;
    g.rastreada = rastreada;
    g.idade = 0;
    g.tempoPreso = 0;
    g.bipe = 0;
    g.ordem = contador++;
    g.giro.set(Math.random() * 14 - 7, Math.random() * 14 - 7, Math.random() * 14 - 7);
    g.malha.visible = true;
    g.malha.position.copy(origem);
    return true;
  }

  function grudar(g, p, n, parte) {
    g.presa = true;
    g.rastreada = null;
    g.pos.copy(p);
    g.normal.copy(n);
    g.vel.set(0, 0, 0);
    g.tempoPreso = 0;
    g.ancora = parte;
    if (parte) {
      parte.objeto.updateWorldMatrix(true, false);
      g.local.copy(p);
      parte.objeto.worldToLocal(g.local);
      parte.objeto.getWorldQuaternion(quatTmp).invert();
      g.normalLocal.copy(n).applyQuaternion(quatTmp);
    }
    aoGrudar(p, n, parte !== null);
  }

  /**
   * @param {number} dt
   * @param {{ maisProxima: Function, parteDoColisor: Function } | null} campo
   */
  /** Corrige a velocidade para ir direto ao alvo rastreado, sem passar da aceleração máxima. */
  function rastrear(g, dt) {
    if (!g.rastreada?.atingivel) {
      g.rastreada = null;
      return false;
    }
    if (g.idade < C.rastreio.inicio) return true;
    g.rastreada.objeto.getWorldPosition(alvoPos);
    puxar.subVectors(alvoPos, g.pos);
    const d = puxar.length();
    if (d < 1e-3) return true;
    const v = Math.max(g.vel.length(), C.rastreio.velocidadeMinima);
    puxar.multiplyScalar(v / d).sub(g.vel);
    const maximo = C.rastreio.aceleracao * dt;
    if (puxar.length() > maximo) puxar.setLength(maximo);
    g.vel.add(puxar);
    return true;
  }

  function voar(g, dt, campo) {
    g.vel.y -= C.gravidade * dt;
    const parte = rastrear(g, dt) ? null : campo?.maisProxima(g.pos, C.ima.raio, alvoPos);
    if (parte) {
      puxar.subVectors(alvoPos, g.pos);
      const d = puxar.length();
      if (d > 1e-3) {
        g.vel.addScaledVector(puxar, (C.ima.forca * (1 - d / C.ima.raio) * dt) / d);
        if (g.vel.length() > C.ima.velocidadeMaxima) g.vel.setLength(C.ima.velocidadeMaxima);
      }
    }
    proximo.copy(g.pos).addScaledVector(g.vel, dt);
    const hit = fisica.varrerEsfera(g.pos, proximo, C.raio, COM_ALVOS);
    if (hit) {
      ponto.lerpVectors(g.pos, proximo, hit.fracao);
      normal.set(hit.normal.x, hit.normal.y, hit.normal.z);
      if (normal.lengthSq() < 1e-6) normal.copy(g.vel).normalize().negate();
      else normal.normalize();
      grudar(g, ponto, normal, campo?.parteDoColisor(hit.colisor) ?? null);
      return;
    }
    g.pos.copy(proximo);
    g.malha.rotation.x += g.giro.x * dt;
    g.malha.rotation.y += g.giro.y * dt;
    g.malha.rotation.z += g.giro.z * dt;
    if (g.pos.y < -30) soltar(g);
  }

  function seguirAncora(g) {
    if (!g.ancora) return;
    if (!g.ancora.atingivel) {
      // A parte sumiu (drone abatido): a granada solta e volta a cair.
      g.ancora = null;
      g.presa = false;
      g.vel.copy(g.normal).multiplyScalar(1.5);
      return;
    }
    g.pos.copy(g.local);
    g.ancora.objeto.localToWorld(g.pos);
    g.ancora.objeto.getWorldQuaternion(quatTmp);
    g.normal.copy(g.normalLocal).applyQuaternion(quatTmp);
  }

  function atualizar(dt, campo) {
    for (const g of granadas) {
      if (!g.ativa) continue;
      g.idade += dt;
      if (g.presa) seguirAncora(g);
      else voar(g, dt, campo);
      if (!g.ativa) continue;

      g.malha.position.copy(g.pos);
      if (g.presa) {
        g.tempoPreso += dt;
        g.malha.quaternion.setFromUnitVectors(CIMA, g.normal);
      }
      const abre = g.presa ? Math.min(1, g.tempoPreso / 0.12) : 0;
      for (const garra of g.garras) garra.rotation.x = -0.15 - abre * 0.9;

      // Pisca mais rápido perto da autodetonação e freneticamente na contagem da detonação.
      const urgencia = g.detonando ? 1 : Math.min(1, g.idade / C.autoDetonar);
      const freq = g.detonando ? 30 : 2.2 + urgencia * 8;
      const aceso = Math.sin(g.idade * freq * Math.PI * 2) > 0;
      g.matFaixa.emissiveIntensity = !g.presa && !g.detonando ? 1.6 : aceso ? 3 : 0.35;

      if (g.detonando) {
        g.atraso -= dt;
        if (g.atraso <= 0) explodir(g);
      } else if (g.presa) {
        g.bipe -= dt;
        if (g.bipe <= 0) {
          g.bipe = C.intervaloBipe * (1 - urgencia * 0.7);
          aoBipe(urgencia);
        }
        if (g.idade > C.autoDetonar) explodir(g);
      }
    }
  }

  /** Detona todas em cadeia, da mais velha para a mais nova; devolve quantas vão explodir. */
  function detonarTodas() {
    const lista = granadas.filter((g) => g.ativa && !g.detonando).sort((a, b) => a.ordem - b.ordem);
    lista.forEach((g, i) => {
      // Ainda no ar: explode onde estiver, com a onda para cima.
      if (!g.presa) g.normal.copy(CIMA);
      g.detonando = true;
      g.atraso = i * C.intervaloDetonacao;
    });
    return lista.length;
  }

  return {
    lancar,
    atualizar,
    detonarTodas,
    get ativas() {
      return ativas();
    },
    limpar() {
      for (const g of granadas) soltar(g);
    },
    liberar() {
      cena.remove(grupo);
      for (const d of disposaveis) d.dispose();
    },
  };
}
