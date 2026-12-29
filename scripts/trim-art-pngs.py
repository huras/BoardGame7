"""
Trim empty padding from card/character PNGs under assets/.

Treats transparent pixels and near-white opaque borders as empty (for chromaBranco art).

Targets (JPGs ignored):
  - cards/characters/**/*.png  (portraits, back-shots, expression poses)
  - **/art.png                 (playable card art)

Safe to re-run (idempotent when already tight).

Usage:
  python scripts/trim-art-pngs.py
  python scripts/trim-art-pngs.py --dry-run
  python scripts/trim-art-pngs.py --padding 4 --alpha 8 --white 15
  npm run trim-art
  npm run trim-art:dry
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "assets"


def eh_pasta_personagens(relativo: Path) -> bool:
    partes = relativo.parts
    return len(partes) >= 2 and partes[0] == "cards" and partes[1] == "characters"


def encontrar_pngs(raiz: Path, only: str) -> list[Path]:
    encontrados: set[Path] = set()
    for caminho in raiz.rglob("*.png"):
        nome = caminho.name.lower()
        try:
            relativo = caminho.relative_to(raiz)
        except ValueError:
            relativo = caminho

        if only == "art":
            if nome == "art.png":
                encontrados.add(caminho)
        elif only == "frontals":
            if nome == "frontal-shot.png":
                encontrados.add(caminho)
        elif only == "characters":
            if eh_pasta_personagens(relativo):
                encontrados.add(caminho)
        elif nome == "art.png" or eh_pasta_personagens(relativo):
            encontrados.add(caminho)

    return sorted(encontrados)


def caixa_conteudo(
    imagem: Image.Image,
    limiar_alpha: int,
    tol_branco: int,
) -> tuple[int, int, int, int] | None:
    rgba = imagem.convert("RGBA")
    r, g, b, alpha = rgba.split()
    mascara_alpha = alpha.point(lambda valor: 255 if valor > limiar_alpha else 0)

    if tol_branco <= 0:
        return mascara_alpha.getbbox()

    limiar_rgb = 255 - tol_branco
    branco_r = r.point(lambda valor: 255 if valor >= limiar_rgb else 0)
    branco_g = g.point(lambda valor: 255 if valor >= limiar_rgb else 0)
    branco_b = b.point(lambda valor: 255 if valor >= limiar_rgb else 0)
    branco = ImageChops.multiply(ImageChops.multiply(branco_r, branco_g), branco_b)
    nao_branco = branco.point(lambda valor: 0 if valor == 255 else 255)
    mascara = ImageChops.multiply(mascara_alpha, nao_branco)
    return mascara.getbbox()


def aparar(
    caminho: Path,
    *,
    padding: int,
    limiar_alpha: int,
    tol_branco: int,
    dry_run: bool,
) -> str:
    relativo = caminho.relative_to(ROOT)
    if caminho.suffix.lower() != ".png":
        return f"skip  {relativo} (not png)"

    with Image.open(caminho) as img:
        original = img.copy()
        w, h = original.size
        bbox = caixa_conteudo(original, limiar_alpha, tol_branco)

        if bbox is None:
            return f"empty {relativo} ({w}x{h}) - skipped"

        left, top, right, bottom = bbox
        left = max(0, left - padding)
        top = max(0, top - padding)
        right = min(w, right + padding)
        bottom = min(h, bottom + padding)

        if left == 0 and top == 0 and right == w and bottom == h:
            return f"ok    {relativo} ({w}x{h}) - already tight"

        novo_w = right - left
        novo_h = bottom - top
        if dry_run:
            return (
                f"trim  {relativo} ({w}x{h} -> {novo_w}x{novo_h}) "
                f"crop=({left},{top},{right},{bottom}) [dry-run]"
            )

        cortada = original.crop((left, top, right, bottom))
        cortada.save(caminho, "PNG", optimize=True)
        return f"trim  {relativo} ({w}x{h} -> {novo_w}x{novo_h})"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Trim transparent/white padding from character PNGs and art.png under assets/."
    )
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--padding", type=int, default=2)
    parser.add_argument("--alpha", type=int, default=8, dest="limiar_alpha")
    parser.add_argument(
        "--white",
        type=int,
        default=15,
        dest="tol_branco",
        help="Near-white RGB tolerance (0 disables white-border trim)",
    )
    parser.add_argument("--root", type=Path, default=ASSETS)
    parser.add_argument(
        "--only",
        choices=("all", "frontals", "art", "characters"),
        default="all",
        help="all: character PNGs + art.png; frontals/art/characters: subset",
    )
    args = parser.parse_args(argv)

    if args.padding < 0:
        print("error: --padding must be >= 0", file=sys.stderr)
        return 2
    if not 0 <= args.limiar_alpha <= 255:
        print("error: --alpha must be 0-255", file=sys.stderr)
        return 2
    if not 0 <= args.tol_branco <= 255:
        print("error: --white must be 0-255", file=sys.stderr)
        return 2

    raiz = args.root if args.root.is_absolute() else (ROOT / args.root)
    if not raiz.exists():
        print(f"error: root not found: {raiz}", file=sys.stderr)
        return 2

    arquivos = encontrar_pngs(raiz, args.only)

    try:
        rotulo_raiz = raiz.relative_to(ROOT)
    except ValueError:
        rotulo_raiz = raiz

    if not arquivos:
        print(f"No matching PNG files under {rotulo_raiz}")
        return 0

    print(f"Found {len(arquivos)} PNG(s) under {rotulo_raiz} (mode: {args.only})")
    if args.dry_run:
        print("Dry run - no files will be written")

    trimados = 0
    for caminho in arquivos:
        linha = aparar(
            caminho,
            padding=args.padding,
            limiar_alpha=args.limiar_alpha,
            tol_branco=args.tol_branco,
            dry_run=args.dry_run,
        )
        print(linha)
        if linha.startswith("trim"):
            trimados += 1

    print(
        f"Done. {trimados} file(s) "
        f"{'would be trimmed' if args.dry_run else 'trimmed'}."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
