"""
Create playable card art folders + art.png placeholders from the catalog.
Does not overwrite existing art.png.

Resolves:
  - top-level catalog keys -> assets/cards/playable/<id>/art.png
  - arte: caminhoArteCarta("id")
  - arte: "literal/path.png"

Usage:
  python scripts/gerar-pastas-cartas.py
  npm run pastas-cartas
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
CATALOGO_JS = ROOT / "js" / "dados-cartas.js"


def fonte(tamanho: int):
    for caminho in (
        "C:/Windows/Fonts/arialbd.ttf",
        "C:/Windows/Fonts/arial.ttf",
        "C:/Windows/Fonts/segoeui.ttf",
    ):
        if Path(caminho).exists():
            return ImageFont.truetype(caminho, tamanho)
    return ImageFont.load_default()


def corpo_catalogo(caminho: Path) -> str:
    texto = caminho.read_text(encoding="utf-8")
    bloco = re.search(
        r"export const CATALOGO_CARTAS = Object\.freeze\(\{([\s\S]*?)\n\}\);",
        texto,
    )
    if not bloco:
        raise SystemExit("Could not find CATALOGO_CARTAS in dados-cartas.js")
    return bloco.group(1)


def caminhos_arte(caminho: Path) -> list[tuple[str, Path]]:
    """Return (label, absolute art path) pairs."""
    texto = caminho.read_text(encoding="utf-8")
    corpo = corpo_catalogo(caminho)
    vistos: dict[str, Path] = {}

    def registrar(rotulo: str, relativo: str) -> None:
        rel = relativo.replace("\\", "/").lstrip("./")
        if not rel.startswith("assets/"):
            rel = f"assets/{rel}" if not rel.startswith("cards/") else f"assets/{rel}"
        abs_path = ROOT / rel
        chave = str(abs_path)
        if chave not in vistos:
            vistos[chave] = (rotulo, abs_path)

    for m in re.finditer(
        r'^\s{2}(?:["\']([\w-]+)["\']|([\w-]+))\s*:\s*(?:Object\.freeze\()?\{',
        corpo,
        re.M,
    ):
        card_id = m.group(1) or m.group(2)
        if card_id:
            registrar(card_id, f"assets/cards/playable/{card_id}/art.png")

    for m in re.finditer(r'caminhoArteCarta\(["\']([\w-]+)["\']\)', texto):
        registrar(m.group(1), f"assets/cards/playable/{m.group(1)}/art.png")

    for m in re.finditer(r'arte:\s*["\']([^"\']+)["\']', corpo):
        registrar(Path(m.group(1)).stem, m.group(1))

    return list(vistos.values())


def placeholder(rotulo: str) -> Image.Image:
    w, h = 640, 896
    img = Image.new("RGBA", (w, h), (24, 36, 48, 255))
    draw = ImageDraw.Draw(img)
    draw.rectangle((16, 16, w - 17, h - 17), outline=(200, 210, 220, 255), width=4)
    draw.rectangle((28, 28, w - 29, h - 29), outline=(80, 100, 120, 255), width=2)
    titulo = fonte(28)
    sub = fonte(18)
    draw.text((w // 2, h // 2 - 28), rotulo, fill=(240, 245, 250, 255), font=titulo, anchor="mm")
    draw.text(
        (w // 2, h // 2 + 24),
        "PLACEHOLDER - overwrite art.png",
        fill=(180, 190, 200, 255),
        font=sub,
        anchor="mm",
    )
    return img


def main() -> int:
    entradas = caminhos_arte(CATALOGO_JS)
    if not entradas:
        print("No card art paths found.", file=sys.stderr)
        return 1

    print(f"Art slots: {len(entradas)}")
    novos = 0
    for rotulo, arte in entradas:
        arte.parent.mkdir(parents=True, exist_ok=True)
        readme = arte.parent / "README.txt"

        if not arte.exists():
            placeholder(rotulo).save(arte, "PNG")
            print(f"new   {arte.relative_to(ROOT)}")
            novos += 1
        else:
            print(f"skip  {arte.relative_to(ROOT)}")

        if not readme.exists():
            readme.write_text(
                f"Drop final card art here as art.png\nSlot: {rotulo}\n",
                encoding="utf-8",
            )

    print(f"Done. {novos} placeholder(s) created.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
