"""
Separa goblin-tribal-hunter-woman-1234-torso-dialogs-showing-tits.jpg.

Ordem na folha (esquerda → direita): 4, 1, 2, 3
→ goblin-tribal-hunter-woman-{n}-torso_dialog-showing-tits.png

Uso:
  python scripts/separar-hunter-goblin-torsos-showing-tits.py
"""
from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SRC = (
    ROOT
    / "assets"
    / "fire-emblem"
    / "cat-womans"
    / "goblin-tribal-hunter-woman-1234-torso-dialogs-showing-tits.jpg"
)
OUT_DIR = SRC.parent
ORDEM_IDS = (4, 1, 2, 3)


def alpha_por_chroma(rgb: np.ndarray, key: np.ndarray) -> np.ndarray:
    dist = np.linalg.norm(rgb.astype(np.float32) - key, axis=2)
    r = rgb[:, :, 0].astype(np.float32)
    g = rgb[:, :, 1].astype(np.float32)
    b = rgb[:, :, 2].astype(np.float32)
    azulento = (b > 120) & (b > r + 50) & (b > g + 20) & (r < 120)
    alpha = np.clip((dist - 34.0) / 52.0, 0.0, 1.0)
    alpha = np.where(azulento, alpha * alpha, alpha)
    alpha = np.where(dist < 32, 0.0, alpha)
    alpha = np.where(azulento & (dist < 56), 0.0, alpha)
    return (alpha * 255.0).astype(np.uint8)


def projetar_suave(mask: np.ndarray, janela: int = 17) -> np.ndarray:
    col = mask.mean(axis=0)
    k = np.ones(janela, dtype=np.float64) / janela
    return np.convolve(col, k, mode="same")


def achar_cortes(smooth: np.ndarray) -> list[int]:
    xs = np.where(smooth > 0.008)[0]
    if len(xs) < 10:
        raise RuntimeError("Não achei conteúdo na folha.")
    x0, x1 = int(xs[0]), int(xs[-1])
    largura = x1 - x0
    cortes = [x0]
    for i in range(1, 4):
        centro = x0 + int(largura * i / 4)
        lo = max(x0 + 24, centro - 60)
        hi = min(x1 - 24, centro + 60)
        cortes.append(lo + int(np.argmin(smooth[lo:hi])))
    cortes.append(x1 + 1)
    return cortes


def trim_rgba(rgba: Image.Image, pad: int = 8) -> Image.Image:
    alpha = rgba.getchannel("A")
    bbox = alpha.point(lambda v: 255 if v > 12 else 0).getbbox()
    if not bbox:
        return rgba
    l, t, r, b = bbox
    return rgba.crop(
        (
            max(0, l - pad),
            max(0, t - pad),
            min(rgba.width, r + pad),
            min(rgba.height, b + pad),
        )
    )


def main() -> None:
    if not SRC.is_file():
        raise SystemExit(f"Arquivo não encontrado: {SRC}")

    rgb_img = Image.open(SRC).convert("RGB")
    key = np.asarray(rgb_img)[12, 12].astype(np.float32)
    print("chroma key:", key.tolist())
    rgb = np.asarray(rgb_img)
    alpha = alpha_por_chroma(rgb, key)
    smooth = projetar_suave(alpha > 20)
    cortes = achar_cortes(smooth)
    print("cortes x:", cortes)
    rgba_full = np.dstack([rgb, alpha])

    for i, goblin_id in enumerate(ORDEM_IDS):
        x0, x1 = cortes[i], cortes[i + 1]
        fatia = rgba_full[:, x0:x1, :]
        col_mask = (fatia[:, :, 3] > 20).mean(axis=0) > 0.002
        if col_mask.any():
            cs = np.where(col_mask)[0]
            fatia = fatia[:, cs[0] : cs[-1] + 1, :]
        out = trim_rgba(Image.fromarray(fatia, mode="RGBA"))
        destino = (
            OUT_DIR
            / f"goblin-tribal-hunter-woman-{goblin_id}-torso_dialog-showing-tits.png"
        )
        out.save(destino, optimize=True)
        print(f"→ {destino.name}  {out.size[0]}x{out.size[1]}")


if __name__ == "__main__":
    main()
