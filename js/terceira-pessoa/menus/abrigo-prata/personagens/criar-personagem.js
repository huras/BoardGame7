import * as THREE from "three";
import { tingirCabelo, tingirPele } from "../../../../manequim-lowpoly/aparencia.js";
import { criarCorpoPrincesa } from "../../../../manequim-lowpoly/corpo-princesa.js";
import { criarOlharCabeca } from "../../../../manequim-lowpoly/expressao/olhar-cabeca.js";
import { SECOES_CORPO, criarManequimLowPoly } from "../../../../manequim-lowpoly/malha-manequim.js";
import { PALETA } from "../materiais/paleta.js";
import { geometriaAnelPescoco, geometriaAro, geometriaQuepeCabeca } from "./acessorios.js";
import { aplicarPose, criarComportamento, guardarRepouso } from "./animacao/comportamento.js";
import { criarTrajeExploradora } from "./traje-exploradora.js";
import { VARIANTES } from "./variantes.js";

const CIMA = new THREE.Vector3(0, 1, 0);

function esconderPeleOriginal(base) {
  const { modelo, materialPele, seios } = base;
  for (const seio of seios.malhas) seio.visible = false;
  for (const nome of ["Hips", "Spine", "Spine1", "Spine2"]) {
    for (const o of modelo[nome].children) if (o.isMesh && o.material === materialPele) o.visible = false;
  }
}

function materialSimples(cor, extras = {}) {
  return new THREE.MeshStandardMaterial({ color: cor, roughness: 0.4, metalness: 0.35, ...extras });
}

/** Exploradora no corpo contínuo da princesa, com o traje prateado do abrigo. */
export function criarExploradora(nome) {
  const V = VARIANTES[nome];
  const base = criarManequimLowPoly({
    detalhesPele: false,
    coresRosto: V.rosto,
    expressao: "serena",
    escalaSeio: 0.92,
    escalaGluteo: 0.96,
  });
  tingirPele(base, V.pele);
  base.trocarCabelo(V.cabelo);
  tingirCabelo(base, PALETA.cabelo, { raiz: 0.22, tinta: 0.1, brilho: 0.18, corBrilho: [0.18, 0.14, 0.12] });
  base.articulacoes.Head.traverse((o) => {
    if (o.isMesh && o.material === base.materialCabelo) o.visible = true;
  });
  esconderPeleOriginal(base);

  const { TORAX, CANELA } = SECOES_CORPO;
  const corpo = criarCorpoPrincesa(base, TORAX, CANELA, { liso: true, molde: "abrigo-prata" });
  corpo.userData.porte = "princesa";
  criarTrajeExploradora(base, corpo, V);

  const matMetal = materialSimples(PALETA.metal, { metalness: 0.7, roughness: 0.32 });
  const matTouca = materialSimples(0xf2f3f5, { metalness: 0.12, roughness: 0.46, side: THREE.DoubleSide });
  const matFaixa = materialSimples(PALETA.ziper, { metalness: 0.2, roughness: 0.55 });
  base.disposaveis.push(matMetal, matTouca, matFaixa);

  const anel = new THREE.Mesh(geometriaAnelPescoco(), matMetal);
  anel.name = "anel-pescoco";
  anel.scale.setScalar(0.52);
  anel.position.set(0, 1.392, -0.01);
  anel.castShadow = anel.receiveShadow = true;
  base.modelo.Neck.add(anel);
  base.disposaveis.push(anel.geometry);

  const quepe = new THREE.Mesh(geometriaQuepeCabeca(), matTouca);
  quepe.name = "quepe";
  quepe.castShadow = quepe.receiveShadow = true;
  base.modelo.Head.add(quepe);
  base.disposaveis.push(quepe.geometry);

  const faixa = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.007, 8, 28), matFaixa);
  faixa.name = "faixa-quepe";
  faixa.rotation.x = Math.PI / 2;
  faixa.position.set(0, 1.514, -0.008);
  faixa.scale.set(1.02, 0.96, 1);
  base.modelo.Head.add(faixa);
  base.disposaveis.push(faixa.geometry);

  const ziper = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.28, 0.004), matFaixa);
  ziper.name = "ziper";
  ziper.position.set(0, 1.22, 0.092);
  base.modelo.Spine2.add(ziper);
  base.disposaveis.push(ziper.geometry);

  for (const lado of ["Left", "Right"]) {
    const punho = new THREE.Mesh(geometriaAro(), matMetal);
    punho.name = `punho${lado}`;
    punho.scale.setScalar(0.028);
    punho.position.set(0, -0.188, 0);
    punho.quaternion.setFromUnitVectors(CIMA, new THREE.Vector3(0, -1, 0));
    base.articulacoes[`${lado}ForeArm`].add(punho);
    base.disposaveis.push(punho.geometry);

    const bota = new THREE.Mesh(geometriaAro(), matMetal);
    bota.name = `bota${lado}`;
    bota.scale.setScalar(0.042);
    bota.position.set(0, -0.2, -0.008);
    base.articulacoes[`${lado}Leg`].add(bota);
    base.disposaveis.push(bota.geometry);
  }

  base.articulacoes.LeftArm.rotation.z = V.pose.braco;
  base.articulacoes.RightArm.rotation.z = -V.pose.braco;
  base.articulacoes.Head.rotation.y = V.pose.giro;
  base.articulacoes.Head.rotation.x = V.pose.arfagem;
  base.grupo.updateMatrixWorld(true);
  base.grupo.name = `exploradora-${nome}`;
  base.seios = { lados: [], malhas: [] };
  base.gluteos = { lados: [] };
  return base;
}

export function criarFabricaPersonagens() {
  const descartaveis = [];
  return {
    criar(cfg) {
      const base = criarExploradora(cfg.variante);
      descartaveis.push(...base.disposaveis);
      const grupo = new THREE.Group();
      grupo.name = `abrigo-prata:${cfg.id}`;
      grupo.add(base.grupo);
      grupo.position.set(cfg.x, 0, cfg.z);
      grupo.rotation.y = cfg.rumo;
      grupo.scale.setScalar(cfg.escala);

      const rest = guardarRepouso(base.articulacoes);
      const olhar = criarOlharCabeca(base.articulacoes);
      const comportamento = criarComportamento({ semente: cfg.semente });
      const pontoOlhar = new THREE.Vector3();
      base.rosto.definirSeguirCursor?.(false);
      base.rosto.definirCabecaAcompanha?.(false);

      const atualizar = (dt, alvo, intensidade = 1) => {
        olhar.desfazer();
        const p = comportamento.atualizar(dt, alvo, intensidade);
        aplicarPose(p, base.articulacoes, rest);
        pontoOlhar.set(alvo.x * 1.4, 1.48 - alvo.y * 0.35, 3.2);
        grupo.localToWorld(pontoOlhar);
        base.rosto.definirAlvoOlhar(olhar.medirAlvo(pontoOlhar));
        if (p.piscar > 0.85) base.rosto.piscar();
        const estado = base.rosto.atualizar(dt);
        olhar.aplicar(estado.cabeca);
      };
      atualizar(0, { x: 0, y: 0 });
      return { cfg, grupo, comportamento, atualizar };
    },
    liberar() {
      for (const x of descartaveis) x.dispose?.();
    },
  };
}
