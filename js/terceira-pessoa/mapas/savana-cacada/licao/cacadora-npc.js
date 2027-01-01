import * as THREE from "three";
import { clone as clonarEsqueleto } from "three/examples/jsm/utils/SkeletonUtils.js";
import { criarOlharCabeca } from "../../../../manequim-lowpoly/expressao/olhar-cabeca.js";
import { criarLanca } from "../../../../manequim-lowpoly/lanca.js";
import { criarBrekka } from "../../../../manequim-lowpoly/malha-goblins.js";
import { capturarPose, criarRetargetMixamo, lerFonteMixamo } from "../../../../manequim-lowpoly/retarget-mixamo.js";
import { criarGrafoLocomocao } from "../../../animacao/grafo-locomocao.js";
import { escalarClipes } from "../../../animacao/preparar-clipes.js";
import { criarPoseLanca } from "../../../combate/lanca/pose-lanca.js";
import { alturaTerreno } from "../layout-cacada.js";

const diferencaRumo = (de, para) => Math.atan2(Math.sin(para - de), Math.cos(para - de));

/**
 * Brekka como NPC da lição: locomoção Mixamo, lança na mão e clipes de fala.
 * @param {{ grupo: THREE.Group, animacao: object, posto: { x: number, y: number, z: number }, rumo: number }} p
 */
export function criarCacadoraNpc({ grupo, animacao, posto, rumo: rumoInicial }) {
  const brekka = criarBrekka();
  const { grupo: corpo, articulacoes, rosto } = brekka;
  rosto.definirSeguirCursor?.(false);
  corpo.name = "brekka-licao";
  corpo.traverse((o) => {
    if (o.isMesh) o.castShadow = !o.userData.semSombra;
  });
  const lancaMalha = criarLanca();
  corpo.add(lancaMalha.grupo);
  const lanca = { ...lancaMalha, tronco: articulacoes.Spine2 };
  const poseLanca = criarPoseLanca(lanca, { grupo: corpo, articulacoes });
  grupo.add(corpo);

  const poseRepouso = capturarPose(articulacoes);
  const olhar = criarOlharCabeca(articulacoes);
  const raizFonte = clonarEsqueleto(animacao.molde);
  const retarget = criarRetargetMixamo({ grupo: corpo, articulacoes }, lerFonteMixamo(raizFonte), { poseRepouso });
  const grafo = criarGrafoLocomocao(raizFonte, escalarClipes(animacao.analise, retarget.escala));

  const posicao = new THREE.Vector3(posto.x, posto.y ?? alturaTerreno(posto.x, posto.z), posto.z);
  const velocidade = new THREE.Vector3();
  let rumo = rumoInicial;
  const local = { x: 0, z: 0 };
  const entradaGrafo = { velocidadeLocal: local, modoMira: false, apoiado: true, velocidadeVertical: 0, agachado: false };
  let clipeFala = null;

  function virar(alvo, dt, taxa = 5) {
    rumo += diferencaRumo(rumo, alvo) * (1 - Math.exp(-taxa * dt));
    rumo = Math.atan2(Math.sin(rumo), Math.cos(rumo));
  }

  return {
    corpo,
    posicao,
    get rumo() {
      return rumo;
    },
    pontoCabeca(saida) {
      return (articulacoes.Head ?? corpo).getWorldPosition(saida);
    },
    definirPosto(p, nrumo = rumo) {
      posicao.set(p.x, p.y ?? alturaTerreno(p.x, p.z), p.z);
      velocidade.set(0, 0, 0);
      rumo = nrumo;
    },
    mostrar(visivel) {
      corpo.visible = !!visivel;
    },
    falar(nome) {
      clipeFala = nome;
      if (nome) grafo.tocarEspecial(nome, { repetir: true });
      else grafo.soltarEspecial();
    },
    dizer(texto, emocao, velocidade = 1) {
      if (emocao) rosto.definirEmocao(emocao);
      if (texto) rosto.falar(texto, { velocidade });
    },
    calar() {
      rosto.parar();
      rosto.definirEmocao("seria");
    },
    get falando() {
      return !!rosto.estado?.fala?.falando;
    },
    encarar(dt, alvo) {
      velocidade.set(0, 0, 0);
      virar(Math.atan2(alvo.x - posicao.x, alvo.z - posicao.z), dt, 6);
    },
    get velocidadeCorrer() {
      return grafo.velocidades.correr;
    },
    irPara(dt, alvo, rapidez = grafo.velocidades.andar) {
      const dx = alvo.x - posicao.x;
      const dz = alvo.z - posicao.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.12) {
        velocidade.set(0, 0, 0);
        return true;
      }
      const v = Math.min(rapidez, d * 2.4);
      velocidade.x = (dx / d) * v;
      velocidade.z = (dz / d) * v;
      posicao.x += velocidade.x * dt;
      posicao.z += velocidade.z * dt;
      posicao.y = alturaTerreno(posicao.x, posicao.z);
      virar(Math.atan2(dx, dz), dt, 7);
      return false;
    },
    /**
     * @param {number} dt
     * @param {{ olharPara: THREE.Vector3 | null }} q
     */
    animar(dt, { olharPara }) {
      corpo.position.copy(posicao);
      corpo.rotation.set(0, rumo, 0);
      const c = Math.cos(rumo);
      const s = Math.sin(rumo);
      local.x = velocidade.x * c - velocidade.z * s;
      local.z = velocidade.x * s + velocidade.z * c;
      if (!clipeFala) grafo.atualizar(dt, entradaGrafo);
      else grafo.atualizar(dt, { ...entradaGrafo, velocidadeLocal: { x: 0, z: 0 } });
      corpo.updateMatrixWorld(true);
      olhar.desfazer();
      retarget.aplicar(false);
      corpo.updateMatrixWorld(true);
      poseLanca.atualizar(dt, { guarda: 0 });
      rosto.definirAlvoOlhar?.(olharPara ? olhar.medirAlvo(olharPara) : null);
      olhar.aplicar(rosto.atualizar(dt).cabeca);
      brekka.cabelo?.atualizar?.(dt);
    },
    liberar() {
      grafo.liberar();
      corpo.removeFromParent();
      for (const d of [...brekka.disposaveis, ...lancaMalha.disposaveis]) d.dispose?.();
    },
  };
}
