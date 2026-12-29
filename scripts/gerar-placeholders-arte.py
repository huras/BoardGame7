"""Gera pastas e PNGs placeholder (nao sobrescreve arte existente)."""
from __future__ import annotations

import shutil
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "assets"


def fonte(tamanho: int):
    for caminho in (
        "C:/Windows/Fonts/arialbd.ttf",
        "C:/Windows/Fonts/arial.ttf",
        "C:/Windows/Fonts/segoeui.ttf",
    ):
        if Path(caminho).exists():
            return ImageFont.truetype(caminho, tamanho)
    return ImageFont.load_default()


def salvar_se_ausente(caminho: Path, imagem: Image.Image) -> str:
    caminho.parent.mkdir(parents=True, exist_ok=True)
    if caminho.exists():
        return f"skip  {caminho.relative_to(ROOT)}"
    imagem.save(caminho, "PNG")
    return f"new   {caminho.relative_to(ROOT)}"


def retrato(rotulo: str, cor_fundo: tuple[int, int, int]) -> Image.Image:
    w, h = 512, 1152
    img = Image.new("RGB", (w, h), cor_fundo)
    draw = ImageDraw.Draw(img)
    draw.rectangle((24, 24, w - 25, h - 25), outline=(255, 255, 255), width=4)
    draw.rectangle((40, 40, w - 41, h - 41), outline=(0, 0, 0), width=2)

    # silhueta simples
    cx = w // 2
    draw.ellipse((cx - 90, 180, cx + 90, 360), fill=(40, 40, 40))
    draw.polygon([(cx - 140, 900), (cx + 140, 900), (cx + 110, 420), (cx - 110, 420)], fill=(40, 40, 40))

    titulo = fonte(36)
    sub = fonte(22)
    draw.text((w // 2, 980), rotulo, fill=(255, 255, 255), font=titulo, anchor="mm")
    draw.text((w // 2, 1035), "PLACEHOLDER", fill=(230, 230, 230), font=sub, anchor="mm")
    draw.text((w // 2, 1080), "overwrite this file", fill=(200, 200, 200), font=sub, anchor="mm")
    return img


def naya_pose(pose: str, cor: tuple[int, int, int]) -> Image.Image:
    """Silhuetas: costas, olhar ombro, perfil esq. olhando, falando."""
    w, h = 512, 1152
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    pele = (*cor, 255)
    pano = (48, 36, 28, 255)
    cx = w // 2

    if pose == "left-look":
        # corpo 3/4 virado à esquerda, seios, loincloth, olhar no viewer
        ox = cx - 36
        draw.polygon(
            [(ox - 40, 780), (ox + 100, 760), (ox + 70, 420), (ox - 20, 450)],
            fill=pele,
        )
        draw.ellipse((ox - 8, 470, ox + 48, 560), fill=pele)
        draw.ellipse((ox + 28, 455, ox + 86, 545), fill=pele)
        draw.polygon(
            [(ox - 30, 760), (ox + 90, 740), (ox + 70, 1080), (ox - 10, 1080)],
            fill=pele,
        )
        draw.polygon(
            [(ox - 36, 720), (ox + 78, 700), (ox + 48, 820), (ox - 8, 830)],
            fill=pano,
        )
        draw.ellipse((ox + 10, 240, ox + 130, 400), fill=(22, 18, 14, 255))
        draw.ellipse((ox + 22, 258, ox + 118, 388), fill=pele)
        draw.ellipse((ox + 78, 308, ox + 98, 328), fill=(18, 14, 12, 255))
        draw.ellipse((ox + 82, 312, ox + 92, 322), fill=(220, 220, 220, 255))
        rotulo = "ESQ · OLHAR"
    else:
        draw.polygon(
            [(cx - 78, 780), (cx + 78, 780), (cx + 58, 430), (cx - 58, 430)],
            fill=pele,
        )
        draw.polygon(
            [(cx - 70, 760), (cx + 70, 760), (cx + 48, 1080), (cx - 48, 1080)],
            fill=pele,
        )
        draw.polygon(
            [(cx - 86, 700), (cx + 86, 700), (cx + 40, 820), (cx - 40, 820)],
            fill=pano,
        )

        if pose == "back-shot":
            draw.ellipse((cx - 64, 250, cx + 64, 410), fill=(22, 18, 14, 255))
            draw.ellipse((cx - 58, 268, cx + 58, 400), fill=pele)
            draw.ellipse((cx - 72, 230, cx + 72, 360), fill=(22, 18, 14, 255))
            rotulo = "COSTAS"
        elif pose == "back-look":
            draw.ellipse((cx - 40, 250, cx + 88, 410), fill=(22, 18, 14, 255))
            draw.ellipse((cx - 28, 268, cx + 80, 398), fill=pele)
            draw.ellipse((cx + 38, 318, cx + 58, 338), fill=(18, 14, 12, 255))
            draw.ellipse((cx + 42, 322, cx + 52, 332), fill=(220, 220, 220, 255))
            rotulo = "COSTAS · OLHAR"
        else:  # falando
            draw.ellipse((cx - 64, 250, cx + 64, 410), fill=pele)
            draw.ellipse((cx - 72, 220, cx + 72, 340), fill=(22, 18, 14, 255))
            draw.ellipse((cx - 28, 470, cx + 28, 555), fill=pele)
            draw.ellipse((cx - 8, 470, cx + 48, 555), fill=pele)
            draw.ellipse((cx - 18, 348, cx + 18, 388), fill=(40, 18, 18, 255))
            draw.ellipse((cx - 12, 354, cx + 12, 378), fill=(90, 30, 30, 255))
            rotulo = "FALANDO"

    draw.rounded_rectangle((36, 28, w - 37, 168), radius=18, fill=(10, 8, 6, 170))
    draw.text((w // 2, 62), "NAYA", fill=(255, 255, 255, 235), font=fonte(40), anchor="mm")
    draw.text((w // 2, 108), rotulo, fill=(255, 214, 140, 235), font=fonte(26), anchor="mm")
    draw.text((w // 2, 142), "PLACEHOLDER", fill=(230, 230, 230, 220), font=fonte(22), anchor="mm")
    return img


def guerreira_arena(nome: str, cor: tuple[int, int, int], pose: str) -> Image.Image:
    """Silhueta substituível: frontal, hurt-frame ou victory-pose."""
    w, h = 512, 1152
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    pele = (*cor, 255)
    pano = (92, 58, 28, 255)
    lanca = (74, 52, 28, 255)
    ponta = (186, 176, 154, 255)
    cx = w // 2
    dx = -28 if pose == "hurt-frame" else 0
    dy = 18 if pose == "hurt-frame" else 0

    def p(x: int, y: int) -> tuple[int, int]:
        return x + dx, y + dy

    if pose == "victory-pose":
        draw.line([p(cx + 18, 160), p(cx + 18, 980)], fill=lanca, width=12)
        draw.polygon([p(cx + 18, 130), p(cx - 16, 210), p(cx + 52, 210)], fill=ponta)
    else:
        draw.line([p(cx + 148, 300), p(cx + 168, 1040)], fill=lanca, width=12)
        draw.polygon([p(cx + 148, 258), p(cx + 112, 340), p(cx + 186, 340)], fill=ponta)

    draw.polygon([p(cx - 72, 790), p(cx - 18, 790), p(cx - 34, 1100), p(cx - 96, 1100)], fill=pele)
    draw.polygon([p(cx + 18, 790), p(cx + 72, 790), p(cx + 96, 1100), p(cx + 34, 1100)], fill=pele)
    draw.polygon([p(cx - 86, 700), p(cx + 86, 700), p(cx + 22, 880), p(cx - 22, 880)], fill=pano)
    draw.polygon([p(cx - 100, 710), p(cx + 100, 710), p(cx + 72, 430), p(cx - 72, 430)], fill=pele)

    if pose == "victory-pose":
        draw.polygon([p(cx - 72, 470), p(cx - 38, 455), p(cx - 150, 230), p(cx - 186, 268)], fill=pele)
        draw.polygon([p(cx + 38, 455), p(cx + 72, 470), p(cx + 186, 268), p(cx + 150, 230)], fill=pele)
    elif pose == "hurt-frame":
        draw.polygon([p(cx - 96, 500), p(cx - 58, 478), p(cx - 150, 720), p(cx - 188, 696)], fill=pele)
        draw.polygon([p(cx + 48, 500), p(cx + 86, 522), p(cx + 28, 710), p(cx - 8, 688)], fill=pele)
        draw.line([p(cx - 18, 310), p(cx + 28, 372)], fill=(176, 42, 42, 255), width=8)
        draw.line([p(cx + 28, 310), p(cx - 18, 372)], fill=(176, 42, 42, 255), width=8)
    else:
        draw.polygon([p(cx - 100, 480), p(cx - 62, 458), p(cx - 168, 710), p(cx - 206, 686)], fill=pele)
        draw.polygon([p(cx + 58, 470), p(cx + 96, 492), p(cx + 168, 650), p(cx + 128, 672)], fill=pele)

    cabeca = p(cx, 330)
    draw.ellipse((cabeca[0] - 64, cabeca[1] - 78, cabeca[0] + 64, cabeca[1] + 78), fill=pele)

    rotulo = {"frontal-shot": "FRONTAL", "hurt-frame": "DANO", "victory-pose": "VITORIA"}[pose]
    draw.rounded_rectangle((36, 28, w - 37, 168), radius=18, fill=(10, 8, 6, 170))
    draw.text((w // 2, 62), nome.upper(), fill=(255, 255, 255, 235), font=fonte(40), anchor="mm")
    draw.text((w // 2, 108), rotulo, fill=(255, 214, 140, 235), font=fonte(28), anchor="mm")
    draw.text((w // 2, 142), "PLACEHOLDER", fill=(230, 230, 230, 220), font=fonte(22), anchor="mm")
    return img


def cenario(rotulo: str, cor_fundo: tuple[int, int, int]) -> Image.Image:
    w, h = 1248, 832
    img = Image.new("RGB", (w, h), cor_fundo)
    draw = ImageDraw.Draw(img)
    draw.rectangle((20, 20, w - 21, h - 21), outline=(255, 255, 255), width=6)
    draw.line((0, h // 2, w, h // 2), fill=(255, 255, 255), width=2)
    draw.line((w // 2, 0, w // 2, h), fill=(255, 255, 255), width=2)
    titulo = fonte(48)
    sub = fonte(28)
    draw.text((w // 2, h // 2 - 30), rotulo, fill=(255, 255, 255), font=titulo, anchor="mm")
    draw.text((w // 2, h // 2 + 30), "PLACEHOLDER — overwrite this file", fill=(230, 230, 230), font=sub, anchor="mm")
    return img


def copiar_se_ausente(origem: Path, destino: Path) -> str:
    destino.parent.mkdir(parents=True, exist_ok=True)
    if destino.exists():
        return f"skip  {destino.relative_to(ROOT)}"
    if not origem.exists():
        return f"miss  {origem.relative_to(ROOT)}"
    shutil.copy2(origem, destino)
    return f"copy  {destino.relative_to(ROOT)}"


def main() -> None:
    logs: list[str] = []

    personagens = [
        ("cards/characters/tamasheq/dihya/lalla/frontal-shot.png", "Lalla", (160, 90, 40)),
        ("cards/characters/fulbe/wind/aissata/frontal-shot.png", "Aissata", (120, 140, 50)),
        ("cards/characters/fulbe/wind/hawa/frontal-shot.png", "Hawa", (110, 130, 45)),
        ("cards/characters/fulbe/wind/mariama/frontal-shot.png", "Mariama", (100, 125, 40)),
        ("cards/characters/fulbe/wind/djeneba/frontal-shot.png", "Djeneba", (115, 135, 48)),
        ("cards/characters/ambermane/blades/astrid/frontal-shot.png", "Astrid", (200, 160, 70)),
        ("cards/characters/ambermane/blades/freya/frontal-shot.png", "Freya", (210, 170, 80)),
        ("cards/characters/ambermane/blades/sigrid/frontal-shot.png", "Sigrid", (190, 150, 65)),
        ("cards/characters/ambermane/blades/ingrid/frontal-shot.png", "Ingrid", (205, 165, 75)),
        ("cards/characters/tamasheq/village/nahla/frontal-shot.png", "Nahla", (150, 95, 55)),
        ("cards/characters/tamasheq/village/taklit/frontal-shot.png", "Taklit", (145, 85, 50)),
        ("cards/characters/tamasheq/village/izil/frontal-shot.png", "Izil", (155, 100, 60)),
        ("cards/characters/tamasheq/leaders/tinara/frontal-shot.png", "Tinara", (130, 70, 35)),
        ("cards/characters/fulbe/leaders/binta/frontal-shot.png", "Binta", (95, 120, 40)),
        ("cards/characters/ambermane/leaders/svana/frontal-shot.png", "Svana", (185, 145, 60)),
        ("cards/characters/goddess/eshara/frontal-shot.png", "Eshara", (220, 200, 160)),
        ("cards/characters/prologue/marcos/frontal-shot.png", "Marcos", (70, 90, 110)),
        ("cards/characters/prologue/amina/frontal-shot.png", "Amina", (90, 60, 50)),
        ("cards/characters/prologue/njeri/frontal-shot.png", "Njeri", (80, 70, 45)),
        ("cards/characters/prologue/wanjiku/frontal-shot.png", "Wanjiku", (85, 65, 40)),
        (
            "cards/characters/jungle-bridge/naya/frontal-shot.png",
            "Naya",
            (34, 92, 58),
        ),
    ]

    for relativo, nome, cor in personagens:
        logs.append(salvar_se_ausente(ASSETS / relativo, retrato(nome, cor)))

    naya_cor = (34, 92, 58)
    for pose in ("back-shot", "back-look", "left-look", "falando"):
        caminho = ASSETS / f"cards/characters/jungle-bridge/naya/{pose}.png"
        logs.append(salvar_se_ausente(caminho, naya_pose(pose, naya_cor)))

    arena = [
        ("amina", (150, 96, 42)),
        ("nzinga", (168, 64, 52)),
        ("zola", (62, 122, 78)),
        ("imani", (52, 96, 150)),
        ("makena", (112, 72, 138)),
    ]
    for pasta, cor in arena:
        for pose in ("frontal-shot", "hurt-frame", "victory-pose"):
            caminho = ASSETS / f"cards/characters/arena-guerreiras/{pasta}/{pose}.png"
            logs.append(salvar_se_ausente(caminho, guerreira_arena(pasta, cor, pose)))

    # Garante pastas Dihya existentes (arte real permanece)
    for nome in ("tiziri", "thiziri", "tasnime"):
        pasta = ASSETS / f"cards/characters/tamasheq/dihya/{nome}"
        pasta.mkdir(parents=True, exist_ok=True)
        logs.append(f"dir   {pasta.relative_to(ROOT)}")

    # Lugares: estrutura em pastas + board.jpg
    land = ASSETS / "cards/land"
    logs.append(
        copiar_se_ausente(
            land / "twilight-savannah-plains.jpg",
            land / "twilight-savannah-plains/board.jpg",
        )
    )
    logs.append(
        copiar_se_ausente(
            land / "tamasheq-village.jpg",
            land / "tamasheq-village/board.jpg",
        )
    )
    logs.append(
        copiar_se_ausente(
            land / "silver-river-highlands.jpg",
            land / "silver-river-highlands/board.jpg",
        )
    )

    lugares_novos = [
        ("cards/land/tamasheq-village/chief-hut/interior.jpg", "Tamasheq Chief Hut", (90, 55, 30)),
        ("cards/land/fulbe-camp/board.jpg", "Fulbe Camp", (70, 90, 35)),
        ("cards/land/ambermane-camp/board.jpg", "Ambermane Camp", (140, 110, 45)),
        ("cards/land/ember-pact-camp/board.jpg", "Ember Pact Camp", (100, 60, 40)),
        ("cards/land/maasai-mara/board.jpg", "Maasai Mara", (150, 110, 45)),
    ]
    for relativo, nome, cor in lugares_novos:
        caminho = ASSETS / relativo
        caminho.parent.mkdir(parents=True, exist_ok=True)
        if caminho.exists():
            logs.append(f"skip  {caminho.relative_to(ROOT)}")
            continue
        img = cenario(nome, cor)
        # JPEG for land boards to match existing extension
        img.save(caminho, "JPEG", quality=85)
        logs.append(f"new   {caminho.relative_to(ROOT)}")

    readme = ASSETS / "README-ART.md"
    readme.write_text(
        """# Art placeholders

Overwrite these files with final art. **Keep the same path and filename.**

## Characters (portrait PNG, tall ~512×1152)

| Path | Character |
|------|-----------|
| `cards/characters/tamasheq/dihya/tiziri/frontal-shot.png` | Tiziri (has art) |
| `cards/characters/tamasheq/dihya/thiziri/frontal-shot.png` | Thiziri (has art) |
| `cards/characters/tamasheq/dihya/tasnime/frontal-shot.png` | Tasnime (has art) |
| `cards/characters/tamasheq/dihya/lalla/frontal-shot.png` | Lalla |
| `cards/characters/fulbe/wind/aissata/frontal-shot.png` | Aissata |
| `cards/characters/fulbe/wind/hawa/frontal-shot.png` | Hawa |
| `cards/characters/fulbe/wind/mariama/frontal-shot.png` | Mariama |
| `cards/characters/fulbe/wind/djeneba/frontal-shot.png` | Djeneba |
| `cards/characters/ambermane/blades/astrid/frontal-shot.png` | Astrid |
| `cards/characters/ambermane/blades/freya/frontal-shot.png` | Freya |
| `cards/characters/ambermane/blades/sigrid/frontal-shot.png` | Sigrid |
| `cards/characters/ambermane/blades/ingrid/frontal-shot.png` | Ingrid |
| `cards/characters/tamasheq/leaders/tinara/frontal-shot.png` | Tinara Amenokal (West) |
| `cards/characters/fulbe/leaders/binta/frontal-shot.png` | Binta Diallo (North) |
| `cards/characters/ambermane/leaders/svana/frontal-shot.png` | Svana Ambermane (East) |
| `cards/characters/goddess/eshara/frontal-shot.png` | Eshara |
| `cards/characters/prologue/marcos/frontal-shot.png` | Marcos |
| `cards/characters/prologue/amina/frontal-shot.png` | Amina |
| `cards/characters/prologue/njeri/frontal-shot.png` | Njeri |
| `cards/characters/prologue/wanjiku/frontal-shot.png` | Wanjiku |
| `cards/characters/arena-guerreiras/amina/` | Amina — `frontal-shot.png`, `hurt-frame.png`, `victory-pose.png` |
| `cards/characters/arena-guerreiras/nzinga/` | Nzinga — mesmas três poses |
| `cards/characters/arena-guerreiras/zola/` | Zola — mesmas três poses |
| `cards/characters/arena-guerreiras/imani/` | Imani — mesmas três poses |
| `cards/characters/arena-guerreiras/makena/` | Makena — mesmas três poses |
| `cards/characters/jungle-bridge/naya/frontal-shot.png` | Naya — frontal aberta, tanga, seios (silêncio) |
| `cards/characters/jungle-bridge/naya/back-shot.png` | Naya — de costas |
| `cards/characters/jungle-bridge/naya/back-look.png` | Naya — costas, olhar por cima do ombro |
| `cards/characters/jungle-bridge/naya/left-look.png` | Naya — virada à esquerda, olhar no viewer |
| `cards/characters/jungle-bridge/naya/falando.png` | Naya — frontal, boca aberta (fala) |

## Places (board / interior JPG ~1248×832)

| Path | Place |
|------|-------|
| `cards/land/maasai-mara/board.jpg` | Maasai Mara prologue |
| `cards/land/twilight-savannah-plains/board.jpg` | Plains board |
| `cards/land/tamasheq-village/board.jpg` | Village board |
| `cards/land/tamasheq-village/chief-hut/interior.jpg` | Chief hut interior |
| `cards/land/fulbe-camp/board.jpg` | Fulbe camp |
| `cards/land/ambermane-camp/board.jpg` | Ambermane camp |
| `cards/land/ember-pact-camp/board.jpg` | Ember Pact camp |
| `cards/land/silver-river-highlands/board.jpg` | Legacy highlands |

Root copies `*.jpg` under `cards/land/` may still exist for backup; the game uses the **folder `/board.jpg`** paths.
""",
        encoding="utf-8",
    )
    logs.append(f"doc   {readme.relative_to(ROOT)}")

    print("\n".join(logs))


if __name__ == "__main__":
    main()
