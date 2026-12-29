"""Compat entry — delegates to trim-art-pngs.py (frontals + playable art.png)."""
from __future__ import annotations

import runpy
from pathlib import Path

if __name__ == "__main__":
    alvo = Path(__file__).with_name("trim-art-pngs.py")
    runpy.run_path(str(alvo), run_name="__main__")
