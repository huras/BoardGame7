import * as THREE from "three";
import { CHECKPOINTS } from "./layout-caverna.js";

const COR_APAGADA = new THREE.Color(0xff8a1a);
const COR_ATIVA = new THREE.Color(0x3cf0ff);

/**
 * Estações de salvamento: pedestal de metal com console e um anel holográfico girando em cima.
 * Âmbar fraco enquanto não tocada, ciano forte depois (e o anel acelera). A parte fixa vai para o
 * lote da sala; anel e tela têm material próprio por estação.
 * @param {{
 *   m: Record<string, THREE.Material>,
 *   grupoDe: (sala: string) => THREE.Object3D,
 *   loteDe: (sala: string) => { estrutura: any, semSombra: any },
 *   sintetizador?: any,
 * }} p
 */
export function criarEstacoes({ m, grupoDe, loteDe, sintetizador = null }) {
  const geoAnel = new THREE.TorusGeometry(0.42, 0.035, 8, 40);
  const geoAnelMenor = new THREE.TorusGeometry(0.26, 0.025, 6, 32);
  const geoTela = new THREE.PlaneGeometry(0.62, 0.34);
  const disposaveis = [geoAnel, geoAnelMenor, geoTela];

  const lista = CHECKPOINTS.map((c, i) => {
    const [x, y, z] = c.estacao;
    const sen = Math.sin(c.giro);
    const cos = Math.cos(c.giro);
    const { estrutura, semSombra } = loteDe(c.sala);
    estrutura.caixa(m.grafite, x, y + 0.1, z, 1.3, 0.2, 1.3, c.giro);
    estrutura.caixa(m.listras, x, y + 0.205, z, 1.32, 0.012, 1.32, c.giro);
    estrutura.caixa(m.aco, x, y + 0.75, z, 0.36, 1.1, 0.36, c.giro);
    estrutura.caixa(m.acoClaro, x, y + 1.32, z, 0.7, 0.08, 0.7, c.giro);
    // Console inclinado para quem chega pela frente.
    estrutura.adicionar(new THREE.BoxGeometry(0.72, 0.42, 0.08), m.grafite, [x + sen * 0.22, y + 1.12, z + cos * 0.22], [-0.6, c.giro, 0]);
    semSombra.cilindro(m.lampadaFria, x, y + 1.37, z, 0.2, 0.02, { lados: 16 });

    const matHolo = new THREE.MeshBasicMaterial({ color: COR_APAGADA.clone(), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
    const matTela = new THREE.MeshStandardMaterial({ color: 0x050607, emissive: COR_APAGADA.clone(), emissiveIntensity: 1.2, roughness: 0.3 });
    disposaveis.push(matHolo, matTela);
    const raiz = new THREE.Group();
    raiz.position.set(x, y, z);
    grupoDe(c.sala).add(raiz);
    const anel = new THREE.Mesh(geoAnel, matHolo);
    anel.position.y = 1.95;
    const anelMenor = new THREE.Mesh(geoAnelMenor, matHolo);
    anelMenor.position.y = 1.95;
    const tela = new THREE.Mesh(geoTela, matTela);
    tela.position.set(sen * 0.265, 1.14, cos * 0.265);
    tela.rotation.set(-0.6, c.giro, 0, "YXZ");
    raiz.add(anel, anelMenor, tela);

    return {
      c,
      raiz,
      anel,
      anelMenor,
      matHolo,
      matTela,
      ativa: i === 0,
      pulso: 0,
      ancoraLuz: { sala: c.sala, posicao: new THREE.Vector3(x, y + 1.9, z), cor: COR_APAGADA.clone(), intensidade: 0.8, alcance: 5 },
    };
  });
  const porId = new Map(lista.map((e) => [e.c.id, e]));

  function som() {
    sintetizador?.tom({ tipo: "sine", de: 523, para: 523, duracao: 0.25, volume: 0.12 });
    sintetizador?.tom({ tipo: "sine", de: 784, para: 784, duracao: 0.3, volume: 0.1, atraso: 0.12 });
    sintetizador?.tom({ tipo: "sine", de: 1047, para: 1047, duracao: 0.6, volume: 0.09, atraso: 0.24 });
    sintetizador?.chiado({ duracao: 0.5, volume: 0.06, filtro: { tipo: "highpass", de: 4000, para: 8000 } });
  }

  let tempo = 0;
  return {
    ancoras: lista.map((e) => e.ancoraLuz),
    /** Acende a estação (com som e um clarão curto). */
    ativar(id) {
      const e = porId.get(id);
      if (!e) return;
      e.ativa = true;
      e.pulso = 1;
      som();
    },
    /** Todas voltam a apagadas menos as da lista (troca de mapa / reinício). */
    definirAtivas(ids) {
      for (const e of lista) e.ativa = ids.has(e.c.id);
    },
    /** @param {number} dt @param {Set<string>} [salasVisiveis] */
    atualizar(dt, salasVisiveis) {
      tempo += dt;
      for (const e of lista) {
        e.pulso = Math.max(0, e.pulso - dt * 1.5);
        const alvo = e.ativa ? COR_ATIVA : COR_APAGADA;
        e.ancoraLuz.cor.lerp(alvo, Math.min(1, dt * 6));
        e.ancoraLuz.intensidade = (e.ativa ? 1.6 : 0.6) + e.pulso * 4;
        if (salasVisiveis && !salasVisiveis.has(e.c.sala)) continue;
        const giro = e.ativa ? 1.6 : 0.4;
        e.anel.rotation.set(Math.PI / 2 + Math.sin(tempo * 0.7) * 0.25, tempo * giro, 0);
        e.anelMenor.rotation.set(Math.PI / 2 - Math.sin(tempo * 0.9) * 0.4, -tempo * giro * 1.7, 0);
        const flutua = Math.sin(tempo * 1.8 + e.c.estacao[0]) * 0.05;
        e.anel.position.y = 1.95 + flutua;
        e.anelMenor.position.y = 1.95 - flutua;
        const escala = 1 + e.pulso * 0.8;
        e.anel.scale.setScalar(escala);
        e.matHolo.color.copy(e.ancoraLuz.cor).multiplyScalar(e.ativa ? 2.2 + e.pulso * 3 : 1);
        e.matHolo.opacity = e.ativa ? 0.95 : 0.55 + Math.sin(tempo * 3) * 0.1;
        e.matTela.emissive.copy(e.ancoraLuz.cor);
        e.matTela.emissiveIntensity = e.ativa ? 2 : 0.9;
      }
    },
    liberar() {
      for (const e of lista) e.raiz.removeFromParent();
      for (const d of disposaveis) d.dispose();
    },
  };
}
