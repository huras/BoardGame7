import * as THREE from "three";
import { criarSorteio } from "../../../manequim-lowpoly/geometria.js";

function texturaGeada() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d");
  const sorteio = criarSorteio(77);
  const fundo = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  fundo.addColorStop(0, "rgba(220,245,255,0.85)");
  fundo.addColorStop(0.55, "rgba(170,225,255,0.45)");
  fundo.addColorStop(1, "rgba(150,210,255,0)");
  ctx.fillStyle = fundo;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = "rgba(255,255,255,0.8)";
  ctx.lineWidth = 1.5;
  const galho = (x, y, a, c, n) => {
    const x1 = x + Math.cos(a) * c;
    const y1 = y + Math.sin(a) * c;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    if (n > 0) {
      galho(x1, y1, a + 0.5 + sorteio() * 0.3, c * 0.6, n - 1);
      galho(x1, y1, a - 0.5 - sorteio() * 0.3, c * 0.6, n - 1);
    }
  };
  for (let k = 0; k < 10; k += 1) galho(128, 128, (k / 10) * Math.PI * 2, 40, 3);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Geada que se espalha, cristais de gelo e estilhaços. */
export function criarEfeitosGelo(grupo, sintetizador = null) {
  const sorteio = criarSorteio(1234);
  const tex = texturaGeada();
  const plano = new THREE.PlaneGeometry(1, 1);
  const cristal = new THREE.ConeGeometry(0.06, 0.4, 5).translate(0, 0.2, 0);
  const matGeada = new THREE.MeshStandardMaterial({
    map: tex, color: 0xd8f2ff, emissive: 0x3a8ad0, emissiveIntensity: 0.25, transparent: true, opacity: 0.7, depthWrite: false,
    roughness: 0.2, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const matCristal = new THREE.MeshStandardMaterial({ color: 0xbfe8ff, emissive: 0x2a7ac0, emissiveIntensity: 0.6, roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.85 });
  const raiz = new THREE.Group();
  raiz.name = "efeitos-gelo";
  grupo.add(raiz);

  const manchas = [];
  const cristais = [];
  const estilhacos = [];
  const cima = new THREE.Vector3(0, 1, 0);
  const frente = new THREE.Vector3(0, 0, 1);

  /** Mancha de geada numa superfície. `atraso` em segundos. */
  function mancha(posicao, normal, tamanho, atraso = 0) {
    const malha = new THREE.Mesh(plano, matGeada);
    malha.position.copy(posicao);
    malha.quaternion.setFromUnitVectors(frente, normal);
    malha.rotateZ(sorteio() * Math.PI * 2);
    malha.scale.setScalar(0.001);
    malha.visible = false;
    raiz.add(malha);
    manchas.push({ malha, tamanho, t: -atraso });
  }

  function cristaisEm(posicao, normal, quantidade, raio, atraso = 0) {
    const base = new THREE.Quaternion().setFromUnitVectors(cima, normal);
    for (let i = 0; i < quantidade; i += 1) {
      const malha = new THREE.Mesh(cristal, matCristal);
      const desvio = new THREE.Vector3((sorteio() - 0.5) * raio * 2, 0, (sorteio() - 0.5) * raio * 2).applyQuaternion(base);
      malha.position.copy(posicao).add(desvio);
      malha.quaternion.copy(base).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler((sorteio() - 0.5) * 1.2, sorteio() * 6, (sorteio() - 0.5) * 1.2)));
      malha.scale.setScalar(0.001);
      malha.visible = false;
      raiz.add(malha);
      cristais.push({ malha, tamanho: 0.5 + sorteio(), t: -atraso - sorteio() * 0.3 });
    }
  }

  return {
    /** Congela um ponto: geada e cristais. */
    congelar(posicao, normal, tamanho = 1.2) {
      mancha(posicao, normal, tamanho);
      cristaisEm(posicao, normal, 10, tamanho * 0.25);
      sintetizador?.chiado({ duracao: 0.7, volume: 0.12, filtro: { tipo: "highpass", de: 3000, para: 6000 } });
      sintetizador?.tom({ tipo: "sine", de: 1800, para: 2600, duracao: 0.4, volume: 0.05 });
    },
    /** Espalha geada por uma lista de pontos. */
    espalhar(pontos) {
      pontos.forEach(({ posicao, normal, tamanho, atraso }) => {
        mancha(posicao, normal, tamanho, atraso);
        if (sorteio() < 0.5) cristaisEm(posicao, normal, 3, tamanho * 0.2, atraso + 0.4);
      });
    },
    estilhacar(posicao, quantidade = 18) {
      for (let i = 0; i < quantidade; i += 1) {
        const malha = new THREE.Mesh(cristal, matCristal);
        malha.position.copy(posicao);
        malha.scale.setScalar(0.3 + sorteio() * 0.4);
        raiz.add(malha);
        estilhacos.push({
          malha,
          v: new THREE.Vector3((sorteio() - 0.5) * 4, 1 + sorteio() * 3, (sorteio() - 0.5) * 4),
          giro: sorteio() * 10,
          t: 0,
        });
      }
      sintetizador?.chiado({ duracao: 0.5, volume: 0.2, filtro: { tipo: "highpass", de: 4000, para: 1500 } });
      sintetizador?.tom({ tipo: "triangle", de: 2400, para: 900, duracao: 0.25, volume: 0.08 });
    },
    atualizar(dt) {
      for (const lista of [manchas, cristais]) {
        for (const e of lista) {
          if (e.t >= 1) continue;
          e.t += dt * 1.2;
          if (e.t <= 0) continue;
          e.malha.visible = true;
          const k = Math.min(1, e.t);
          e.malha.scale.setScalar(Math.max(0.001, e.tamanho * (1 - (1 - k) ** 3)));
        }
      }
      for (let i = estilhacos.length - 1; i >= 0; i -= 1) {
        const e = estilhacos[i];
        e.t += dt;
        e.v.y -= 9.8 * dt;
        e.malha.position.addScaledVector(e.v, dt);
        if (e.malha.position.y < 0.03) {
          e.malha.position.y = 0.03;
          e.v.multiplyScalar(0.3);
          e.v.y = Math.abs(e.v.y);
        }
        e.malha.rotation.x += e.giro * dt;
        if (e.t > 1.6) {
          e.malha.removeFromParent();
          estilhacos.splice(i, 1);
        }
      }
    },
    liberar() {
      raiz.removeFromParent();
      for (const d of [tex, plano, cristal, matGeada, matCristal]) d.dispose();
    },
  };
}
