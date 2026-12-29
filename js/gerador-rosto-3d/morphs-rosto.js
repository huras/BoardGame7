import { NOMES_MORPH } from "./geometria-cabeca.js";
import { interpolar } from "./utilitarios.js";

/**
 * Params 0–1 → influência bipolar centrada em 0.5 (neutro).
 * @param {number} v
 */
export function paraInfluencia(v) {
  return (v - 0.5) * 2;
}

/**
 * @param {ReturnType<import("./geometria-cabeca.js").criarCabeca>} cabeca
 * @param {import("./params.js").ParamsRosto3d} params
 */
export function aplicarMorphsRosto(cabeca, params) {
  const inf = cabeca.mesh.morphTargetInfluences;
  for (let i = 0; i < NOMES_MORPH.length; i++) {
    const chave = NOMES_MORPH[i];
    inf[i] = paraInfluencia(params[chave] ?? 0.5);
  }
  // Contorno compartilha o mesmo array de influências

  const narizX = interpolar(0.7, 1.35, params.larguraNariz);
  const narizZ = interpolar(0.85, 1.35, params.ponteNariz);
  cabeca.nariz.scale.set(narizX, 1, narizZ);
  cabeca.nariz.position.z = interpolar(0.36, 0.44, params.ponteNariz);
  cabeca.nariz.position.y = interpolar(-0.05, 0.02, params.ponteNariz);

  const bocaX = interpolar(0.75, 1.4, params.larguraBoca);
  const bocaY = interpolar(0.7, 1.35, params.alturaBoca);
  cabeca.labios.scale.set(bocaX, bocaY, 1);
  cabeca.labios.position.y = interpolar(-0.22, -0.14, params.alturaBoca);
  cabeca.labios.position.z = 0.38;

  const ore = interpolar(0.7, 1.4, params.tamanhoOrelhas);
  cabeca.orelhaE.scale.setScalar(ore);
  cabeca.orelhaD.scale.setScalar(ore);
  cabeca.orelhaE.position.x = -interpolar(0.36, 0.46, params.tamanhoOrelhas);
  cabeca.orelhaD.position.x = interpolar(0.36, 0.46, params.tamanhoOrelhas);

  const esp = interpolar(0.1, 0.18, params.espacamentoOlhos);
  const alt = interpolar(0.0, 0.14, params.alturaOlhos);
  const tam = interpolar(0.95, 1.35, params.tamanhoOlhos);
  const incl = interpolar(-0.22, 0.28, params.inclinacaoOlhos);

  cabeca.soqueteOlhoE.position.set(-esp, alt, 0.36);
  cabeca.soqueteOlhoD.position.set(esp, alt, 0.36);
  cabeca.soqueteOlhoE.scale.setScalar(tam);
  cabeca.soqueteOlhoD.scale.setScalar(tam);
  cabeca.soqueteOlhoE.rotation.z = incl;
  cabeca.soqueteOlhoD.rotation.z = -incl;
}
