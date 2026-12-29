import * as THREE from "three";

/**
 * Ajusta a textura para cobrir um quadrado sem distorcer (equivalente a object-fit: cover).
 */
function ajustarCobertura(textura) {
  const { width, height } = textura.image;
  if (!width || !height || width === height) return;
  if (width > height) {
    textura.repeat.set(height / width, 1);
    textura.offset.set((1 - height / width) / 2, 0);
  } else {
    textura.repeat.set(1, width / height);
    textura.offset.set(0, (1 - width / height) / 2);
  }
}

/**
 * Carrega todas as texturas em paralelo e já as envia para a GPU, evitando
 * engasgo no primeiro quadro. Nunca rejeita: falhas viram { ok: false }.
 * Retorna Map(id -> { ok, textura }).
 */
export async function carregarTexturas(cenarios, renderer) {
  const carregador = new THREE.TextureLoader();
  const anisotropia = renderer.capabilities.getMaxAnisotropy();

  const resultados = await Promise.all(
    cenarios.map(async (cenario) => {
      try {
        const textura = await carregador.loadAsync(cenario.url);
        textura.colorSpace = THREE.SRGBColorSpace;
        textura.anisotropy = anisotropia;
        ajustarCobertura(textura);
        renderer.initTexture(textura);
        return { ok: true, textura };
      } catch {
        return { ok: false, textura: null };
      }
    })
  );
  return new Map(cenarios.map((cenario, i) => [cenario.id, resultados[i]]));
}
