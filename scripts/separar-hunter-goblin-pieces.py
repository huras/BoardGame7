"""
Separa folhas chroma-azul das goblin tribal hunters em PNGs por direção.

Ordem na folha (esquerda → direita): 4, 1, 2, 3
Folhas:
  …-1234-pieces.jpg          → …-{id}-piece-frente.png (+ alias …-piece.png)
  …-facing-left.jpg          → …-{id}-piece-lado.png
  …-from-behind.jpg          → …-{id}-piece-costas.png

Uso:
  python scripts/separar-hunter-goblin-pieces.py
"""
from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT_DIR = ROOT / "assets" / "fire-emblem" / "cat-womans"

# Esquerda → direita na folha
ORDEM_IDS = (4, 1, 2, 3)

FOLHAS = (
    {
        "src": OUT_DIR / "goblin-tribal-hunter-woman-1234-pieces.jpg",
        "sufixo": "frente",
        "alias_legado": True,
    },
    {
        "src": OUT_DIR / "goblin-tribal-hunter-woman-1234-pieces-facing-left.jpg",
        "sufixo": "lado",
        "alias_legado": False,
    },
    {
        "src": OUT_DIR / "goblin-tribal-hunter-woman-1234-pieces-from-behind.jpg",
        "sufixo": "costas",
        "alias_legado": False,
    },
)

KEY = np.array([0.0, 90.0, 204.0], dtype=np.float32)


def mascara_conteudo(rgb: np.ndarray) -> np.ndarray:
    """True = personagem / sombra; False = chroma azul."""
    r = rgb[:, :, 0]
    g = rgb[:, :, 1]
    b = rgb[:, :, 2]
    dist = np.linalg.norm(rgb.astype(np.float32) - KEY, axis=2)
    chroma = (b > 150) & (b > r + 80) & (b > g + 40) & (r < 90) & (dist < 95)
    soft = (dist < 48) & (b > g) & (b > r + 40)
    return ~(chroma | soft)


def alpha_por_chroma(rgb: np.ndarray) -> np.ndarray:
    """Alpha 0–255 com borda suave no azul (remove fringe)."""
    dist = np.linalg.norm(rgb.astype(np.float32) - KEY, axis=2)
    r = rgb[:, :, 0].astype(np.float32)
    g = rgb[:, :, 1].astype(np.float32)
    b = rgb[:, :, 2].astype(np.float32)
    azulento = (b > 130) & (b > r + 55) & (b > g + 25) & (r < 110)

    alpha = np.clip((dist - 36.0) / 55.0, 0.0, 1.0)
    alpha = np.where(azulento, alpha * alpha, alpha)
    alpha = np.where(dist < 34, 0.0, alpha)
    alpha = np.where(azulento & (dist < 58), 0.0, alpha)
    return (alpha * 255.0).astype(np.uint8)


def projetar_suave(mask: np.ndarray, janela: int = 15) -> np.ndarray:
    col = mask.mean(axis=0)
    k = np.ones(janela, dtype=np.float64) / janela
    return np.convolve(col, k, mode="same")


def achar_cortes(smooth: np.ndarray) -> list[int]:
    xs = np.where(smooth > 0.01)[0]
    if len(xs) < 10:
        raise RuntimeError("Não achei conteúdo na folha.")
    x0, x1 = int(xs[0]), int(xs[-1])
    largura = x1 - x0
    cortes = [x0]
    for i in range(1, 4):
        centro = x0 + int(largura * i / 4)
        lo = max(x0 + 20, centro - 50)
        hi = min(x1 - 20, centro + 50)
        off = int(np.argmin(smooth[lo:hi]))
        cortes.append(lo + off)
    cortes.append(x1 + 1)
    return cortes


def trim_rgba(rgba: Image.Image, pad: int = 4) -> Image.Image:
    alpha = rgba.getchannel("A")
    bbox = alpha.point(lambda v: 255 if v > 12 else 0).getbbox()
    if not bbox:
        return rgba
    l, t, r, b = bbox
    l = max(0, l - pad)
    t = max(0, t - pad)
    r = min(rgba.width, r + pad)
    b = min(rgba.height, b + pad)
    return rgba.crop((l, t, r, b))


def processar_folha(src: Path, sufixo: str, alias_legado: bool) -> None:
    if not src.is_file():
        raise SystemExit(f"Arquivo não encontrado: {src}")

    rgb_img = Image.open(src).convert("RGB")
    rgb = np.asarray(rgb_img)
    mask = mascara_conteudo(rgb)
    smooth = projetar_suave(mask)
    cortes = achar_cortes(smooth)
    print(f"\n[{src.name}] cortes x: {cortes}")

    alpha_full = alpha_por_chroma(rgb)
    rgba_full = np.dstack([rgb, alpha_full])

    for i, goblin_id in enumerate(ORDEM_IDS):
        x0, x1 = cortes[i], cortes[i + 1]
        fatia = rgba_full[:, x0:x1, :]
        col_mask = (fatia[:, :, 3] > 20).mean(axis=0) > 0.002
        if col_mask.any():
            cs = np.where(col_mask)[0]
            fatia = fatia[:, cs[0] : cs[-1] + 1, :]

        out = Image.fromarray(fatia, mode="RGBA")
        out = trim_rgba(out, pad=6)
        destino = OUT_DIR / f"goblin-tribal-hunter-woman-{goblin_id}-piece-{sufixo}.png"
        out.save(destino, optimize=True)
        print(f"→ {destino.name}  {out.size[0]}x{out.size[1]}")

        if alias_legado:
            legado = OUT_DIR / f"goblin-tribal-hunter-woman-{goblin_id}-piece.png"
            out.save(legado, optimize=True)
            print(f"  alias {legado.name}")


def main() -> None:
    for folha in FOLHAS:
        processar_folha(folha["src"], folha["sufixo"], folha["alias_legado"])
    print("\nPronto.")


if __name__ == "__main__":
    main()
