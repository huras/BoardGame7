import * as THREE from "three";

const LADO_MAXIMO_PX = 512;

/** Cobre um quadrado sem distorcer (equivalente a object-fit: cover). */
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
 * Carrega as imagens já reduzidas para no máximo 512 px (um mapa grande usa
 * dezenas de imagens; em tamanho original gastariam centenas de MB de GPU).
 * Nunca rejeita: falhas viram { ok: false }. Retorna Map(id -> { ok, textura }).
 */
export async function carregarTexturasReduzidas(imagens, renderer) {
  const anisotropia = renderer.capabilities.getMaxAnisotropy();

  const resultados = await Promise.all(
    imagens.map(async (imagem) => {
      try {
        const resposta = await fetch(imagem.url);
        if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
        const blob = await resposta.blob();
        const original = await createImageBitmap(blob);
        const maior = Math.max(original.width, original.height);
        const escala = Math.min(1, LADO_MAXIMO_PX / maior);
        const bitmap =
          escala < 1
            ? await createImageBitmap(blob, {
                resizeWidth: Math.round(original.width * escala),
                resizeHeight: Math.round(original.height * escala),
                resizeQuality: "high",
                imageOrientation: "flipY",
              })
            : await createImageBitmap(blob, { imageOrientation: "flipY" });
        original.close();

        const textura = new THREE.Texture(bitmap);
        textura.flipY = false;
        textura.colorSpace = THREE.SRGBColorSpace;
        textura.anisotropy = anisotropia;
        textura.needsUpdate = true;
        ajustarCobertura(textura);
        renderer.initTexture(textura);
        return { ok: true, textura };
      } catch {
        return { ok: false, textura: null };
      }
    })
  );
  return new Map(imagens.map((imagem, i) => [imagem.id, resultados[i]]));
}
