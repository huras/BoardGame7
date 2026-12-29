import * as THREE from "three";
import { interpolar } from "./utilitarios.js";

/**
 * @param {import("./materiais.js").PacoteMateriais} mats
 * @param {{ soqueteOlhoE: THREE.Object3D, soqueteOlhoD: THREE.Object3D }} cabeca
 */
export function criarOlhos(mats, cabeca) {
  const esquerdo = montarOlho(mats, "E");
  const direito = montarOlho(mats, "D");
  cabeca.soqueteOlhoE.add(esquerdo.raiz);
  cabeca.soqueteOlhoD.add(direito.raiz);

  let tempoAtePiscar = 2.4;
  let piscando = false;
  let tPiscar = 0;
  let fasePiscar = 0;

  /**
   * @param {import("./params.js").ParamsRosto3d} params
   * @param {number} dt
   */
  function atualizar(params, dt) {
    aplicarParamsOlho(esquerdo, params);
    aplicarParamsOlho(direito, params);

    let abertura = params.aberturaPalpebra;
    if (params.piscar) {
      if (!piscando) {
        tempoAtePiscar -= dt;
        if (tempoAtePiscar <= 0) {
          piscando = true;
          tPiscar = 0;
          tempoAtePiscar = 1.5 + Math.random() * 3;
        }
      } else {
        tPiscar += dt;
        const u = tPiscar / 0.18;
        if (u >= 1) {
          piscando = false;
          fasePiscar = 0;
        } else {
          fasePiscar = u < 0.4 ? u / 0.4 : 1 - (u - 0.4) / 0.6;
        }
      }
      abertura *= 1 - fasePiscar;
    } else {
      piscando = false;
      fasePiscar = 0;
    }
    aplicarPalpebras(esquerdo, abertura);
    aplicarPalpebras(direito, abertura);
  }

  return { grupo: new THREE.Group(), esquerdo, direito, atualizar };
}

/**
 * Discos empilhados na frente da cabeça.
 * @param {import("./materiais.js").PacoteMateriais} mats
 * @param {string} lado
 */
function montarOlho(mats, lado) {
  const raiz = new THREE.Group();
  raiz.name = `olho${lado}`;

  const esclera = disco(0.09, 24, mats.esclera, 1.45, 1.15, 0.002, 10);
  const contorno = new THREE.Mesh(
    new THREE.RingGeometry(0.088, 0.102, 28),
    mats.pupila
  );
  contorno.scale.set(1.45, 1.15, 1);
  contorno.position.z = 0.004;
  contorno.renderOrder = 11;

  const iris = disco(0.062, 28, mats.iris, 1, 1, 0.006, 12);
  const pupila = disco(0.024, 16, mats.pupila, 1, 1, 0.008, 13);

  const brilhos = [];
  const offs = [
    [-0.024, 0.024],
    [0.018, 0.01],
    [-0.006, -0.014],
  ];
  for (let i = 0; i < 3; i++) {
    const b = disco(0.014 - i * 0.003, 12, mats.brilho, 1, 1, 0.01, 14);
    b.position.x = offs[i][0];
    b.position.y = offs[i][1];
    brilhos.push(b);
    raiz.add(b);
  }

  const palpebraSup = new THREE.Mesh(
    new THREE.PlaneGeometry(0.26, 0.06),
    mats.palpebra
  );
  palpebraSup.position.set(0, 0.1, 0.012);
  palpebraSup.renderOrder = 15;

  const palpebraInf = new THREE.Mesh(
    new THREE.PlaneGeometry(0.24, 0.04),
    mats.palpebra
  );
  palpebraInf.position.set(0, -0.1, 0.012);
  palpebraInf.renderOrder = 15;

  raiz.add(esclera, contorno, iris, pupila, palpebraSup, palpebraInf);
  return { raiz, esclera, iris, pupila, brilhos, palpebraSup, palpebraInf };
}

function disco(raio, seg, mat, sx, sy, z, order) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(raio, seg), mat);
  m.scale.set(sx, sy, 1);
  m.position.z = z;
  m.renderOrder = order;
  return m;
}

function aplicarParamsOlho(olho, params) {
  olho.pupila.scale.setScalar(interpolar(0.6, 1.35, params.tamanhoPupila));
  const qtd = Math.round(params.qtdBrilhos);
  for (let i = 0; i < olho.brilhos.length; i++) {
    olho.brilhos[i].visible = i < qtd && params.intensidadeBrilho > 0.05;
  }
}

function aplicarPalpebras(olho, abertura) {
  const a = Math.max(0.1, abertura);
  olho.palpebraSup.position.y = interpolar(0.02, 0.12, a);
  olho.palpebraInf.position.y = interpolar(-0.02, -0.12, a);
  const show = a > 0.2;
  olho.iris.visible = show;
  olho.pupila.visible = show;
}
