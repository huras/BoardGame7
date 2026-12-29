# -*- coding: utf-8 -*-
"""Gera docs/historia-batalha-tatica.md a partir dos diálogos do jogo."""
from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs" / "historia-batalha-tatica.md"
INTRO = ROOT / "js" / "batalha-tatica" / "dados" / "dialogos-intro.js"
INV = ROOT / "js" / "batalha-tatica" / "dados" / "investigaveis.js"
EXP = ROOT / "js" / "batalha-tatica" / "dados" / "dialogos-exploracao.js"
MISSOES = ROOT / "js" / "batalha-tatica" / "aldeia" / "missoes.js"

NOMES = [
    "DIALOGO_INTRO_ESTAGIO_1",
    "DIALOGO_APOS_PEGAR_ESPADA",
    "DIALOGO_ESTAGIO_1_SLIME",
    "DIALOGO_PRIMEIRO_GOLPE_SLIME",
    "DIALOGO_POS_PRIMEIRO_NIVEL",
    "DIALOGO_AVISO_OUTRO_SLIME",
    "DIALOGO_FORCAR_CAPTURA_SLIME",
    "DIALOGO_DESBLOQUEIO_CAPTURA",
    "DIALOGO_FIM_ESTAGIO_1",
    "DIALOGO_INTRO_ESTAGIO_2",
    "DIALOGO_ESTAGIO_2_SLIMES",
    "DIALOGO_CENA_SLIME_CAPTURADO",
    "DIALOGO_CENA_SLIME_GIRL_CAPTURADA",
    "DIALOGO_SLIME_ATACA_MOITA",
    "DIALOGO_ESTAGIO_2_REVELAR_IRMAS",
    "DIALOGO_FIM_ESTAGIO_2_BREKKA",
    "DIALOGO_ESTAGIO_3_ENCONTRO",
    "DIALOGO_ESTAGIO_3_EMBOSCADA",
    "DIALOGO_BREKKA_SLIMES_LIMPOS",
    "DIALOGO_ESTAGIO_4_RIO",
    "DIALOGO_ESTAGIO_4_SLIME_GIRLS",
    "DIALOGO_FIM_ESTAGIO_4_CACADORAS",
    "DIALOGO_ESTAGIO_5_ALDEIA",
    "DIALOGO_BRIKA_CURA_PROPRIA",
    "DIALOGO_RIVAL_FUGE_AVISAR_CHEFE",
    "DIALOGO_ESTAGIO_5_ATAQUE",
    "DIALOGO_FIM_ESTAGIO_5_CHEFE",
]


def unesc(s: str) -> str:
    return (
        s.replace("\\n", "\n")
        .replace('\\"', '"')
        .replace("\\'", "'")
        .replace("\\\\", "\\")
    )


def extrair_bloco_const(src: str, nome: str) -> str | None:
    m = re.search(rf"(?:export\s+)?const\s+{re.escape(nome)}\s*=\s*\{{", src)
    if not m:
        return None
    i = m.end() - 1
    depth = 0
    for j in range(i, len(src)):
        c = src[j]
        if c == "{":
            depth += 1
        elif c == "}":
            depth -= 1
            if depth == 0:
                return src[i : j + 1]
    return None


def parse_dialogo(blob: str) -> dict:
    out: dict = {"falante": "", "linhas": []}
    fm = re.search(r'falante:\s*"([^"]*)"', blob)
    if fm:
        out["falante"] = fm.group(1)

    # Acha array linhas: [ ... ]
    lm = re.search(r"linhas:\s*\[", blob)
    if not lm:
        return out
    start = lm.end() - 1
    depth = 0
    end = start
    for j in range(start, len(blob)):
        if blob[j] == "[":
            depth += 1
        elif blob[j] == "]":
            depth -= 1
            if depth == 0:
                end = j
                break
    arr = blob[start + 1 : end]

    # Objetos de linha { ... }
    i = 0
    while i < len(arr):
        if arr[i] != "{":
            i += 1
            continue
        d = 0
        k = i
        while k < len(arr):
            if arr[k] == "{":
                d += 1
            elif arr[k] == "}":
                d -= 1
                if d == 0:
                    break
            k += 1
        obj = arr[i : k + 1]
        i = k + 1

        texto_m = re.search(r'texto:\s*"((?:\\.|[^"\\])*)"', obj)
        if not texto_m:
            continue
        # Sem modo explícito = fala (padrão do motor de diálogo)
        modo_m = re.search(r'modo:\s*"(narracao|pensamento|fala)"', obj)
        modo = modo_m.group(1) if modo_m else "fala"
        falante = out["falante"]
        fal_m = re.search(r'falante:\s*"([^"]*)"', obj)
        if fal_m:
            falante = fal_m.group(1)
        # Pensamento sem falante na linha = Chaves (convenção do motor)
        elif modo == "pensamento":
            falante = "Chaves"
        # Narração sem falante
        elif modo == "narracao":
            falante = ""
        out["linhas"].append(
            {
                "modo": modo,
                "texto": unesc(texto_m.group(1)),
                "falante": falante,
            }
        )
    return out


def formatar_linhas(obj: dict) -> list[str]:
    lines: list[str] = []
    for L in obj.get("linhas", []):
        modo, t, f = L["modo"], L["texto"], L.get("falante") or ""
        if modo == "narracao":
            lines.append(f"*{t}*")
        elif modo == "pensamento":
            prefix = f"**{f}** " if f else ""
            lines.append(f"{prefix}*(pensamento):* {t}")
        else:
            lines.append(f"**{f}:** {t}" if f else t)
        lines.append("")  # será join com \n
    return lines


def parse_investigaveis(src: str) -> list[dict]:
    """Extrai inventário de investigáveis: titulo + linhas[] (string ou {modo,texto})."""
    itens = []
    for m in re.finditer(r'"inv-[^"]+"\s*:\s*\{', src):
        i = m.end() - 1
        depth = 0
        blob = ""
        for j in range(i, len(src)):
            if src[j] == "{":
                depth += 1
            elif src[j] == "}":
                depth -= 1
                if depth == 0:
                    blob = src[i : j + 1]
                    break
        if not blob:
            continue
        idm = re.search(r'id:\s*"([^"]+)"', blob)
        tit = re.search(r'titulo:\s*"([^"]+)"', blob)
        acao = re.search(r'acaoAldeia:\s*"([^"]+)"', blob)
        pensamento = None
        narracoes: list[str] = []

        lm = re.search(r"linhas:\s*\[", blob)
        if lm:
            start = lm.end() - 1
            d = 0
            end = start
            for j in range(start, len(blob)):
                if blob[j] == "[":
                    d += 1
                elif blob[j] == "]":
                    d -= 1
                    if d == 0:
                        end = j
                        break
            arr = blob[start + 1 : end]
            idx = 0
            while idx < len(arr):
                while idx < len(arr) and arr[idx] in " \n\r\t,":
                    idx += 1
                if idx >= len(arr):
                    break
                if arr[idx] == '"':
                    em = re.match(r'"((?:\\.|[^"\\])*)"', arr[idx:])
                    if em:
                        narracoes.append(unesc(em.group(1)))
                        idx += em.end()
                    else:
                        idx += 1
                elif arr[idx] == "{":
                    d2 = 0
                    k = idx
                    while k < len(arr):
                        if arr[k] == "{":
                            d2 += 1
                        elif arr[k] == "}":
                            d2 -= 1
                            if d2 == 0:
                                break
                        k += 1
                    obj = arr[idx : k + 1]
                    idx = k + 1
                    tm = re.search(r'texto:\s*"((?:\\.|[^"\\])*)"', obj)
                    mm = re.search(r'modo:\s*"(narracao|pensamento|fala)"', obj)
                    if tm:
                        texto = unesc(tm.group(1))
                        modo = mm.group(1) if mm else "fala"
                        if modo == "pensamento":
                            pensamento = texto
                        elif modo == "narracao":
                            narracoes.append(texto)
                        else:
                            narracoes.append(texto)
                else:
                    idx += 1

        itens.append(
            {
                "id": idm.group(1) if idm else "?",
                "titulo": tit.group(1) if tit else "?",
                "pensamento": pensamento,
                "narracoes": narracoes,
                "acao": acao.group(1) if acao else None,
            }
        )
    return itens


def parse_falas_exploracao(src: str) -> dict[str, list[str]]:
    out: dict[str, list[str]] = {}
    m = re.search(r"(?:const|let|var)\s+FALAS_EXPLORACAO\s*=\s*\{", src)
    if not m:
        return out
    i = m.end() - 1
    depth = 0
    blob = ""
    for j in range(i, len(src)):
        if src[j] == "{":
            depth += 1
        elif src[j] == "}":
            depth -= 1
            if depth == 0:
                blob = src[i : j + 1]
                break
    # chave: [ { texto: "..." }, ... ]
    for km in re.finditer(
        r"([a-zA-Z_][\w-]*)\s*:\s*\[",
        blob,
    ):
        chave = km.group(1)
        start = km.end() - 1
        d = 0
        end = start
        for j in range(start, len(blob)):
            if blob[j] == "[":
                d += 1
            elif blob[j] == "]":
                d -= 1
                if d == 0:
                    end = j
                    break
        arr = blob[start + 1 : end]
        falas = [
            unesc(t)
            for t in re.findall(r'texto:\s*"((?:\\.|[^"\\])*)"', arr)
        ]
        if falas:
            out[chave] = falas
    return out


def emitir(partes: list[str], *chunks: str) -> None:
    for c in chunks:
        partes.append(c)


def main() -> None:
    src = INTRO.read_text(encoding="utf-8")
    dialogos = {}
    for n in NOMES:
        blob = extrair_bloco_const(src, n)
        dialogos[n] = parse_dialogo(blob) if blob else None

    partes: list[str] = []

    def bloco(titulo: str, chave: str, nota: str = "") -> None:
        obj = dialogos.get(chave)
        partes.append(f"\n### {titulo}\n\n")
        if nota:
            partes.append(f"{nota}\n\n")
        if not obj:
            partes.append(f"*(diálogo `{chave}` não encontrado)*\n")
            return
        for line in formatar_linhas(obj):
            partes.append(line + "\n")

    partes.append("# História — Batalha Tática (BoardGame7)\n\n")
    partes.append(
        "Referência da **narração, diálogos e eventos** jogáveis, alinhada ao código atual.\n\n"
    )
    partes.append("## Visão geral\n\n")
    partes.append(
        "**Protagonista:** Chaves — humano cuspido por um portal; vê status no ar; "
        "equipa a **Espada Isekai** enferrujada (encaixes de cristal vazios).\n\n"
    )
    partes.append(
        "**Companheiras:** Brekka e Brika; caçadoras Vexa, Korba, Rikka, Sarni; "
        "**Chefe** da aldeia. Capturas opcionais: Slime / Slime Girl.\n\n"
    )
    partes.append(
        "**Arco jogável:** Prólogo (clareira) → campo das irmãs → emboscada → rio → "
        "paliçada e ataque das rivais → **Estágio 6: hub Aldeia Goblin** "
        "(exploração, trabalho, missões, mapa-mundo Civ).\n\n"
    )
    partes.append(
        "**Exploração / hub:** movimento livre; conversa ao clicar aliados; investigáveis; "
        "eventos de tile só com ocupação real da unidade de batalha; party na aldeia; "
        "depósitos de madeira/comida; quadro de missões.\n\n"
    )
    partes.append(
        "*Fontes:* `dialogos-intro.js`, `investigaveis.js`, `dialogos-exploracao.js`, "
        "`estagios.js`, `aldeia/missoes.js`.\n"
    )

    # Estágio 1
    partes.append("\n---\n\n## Estágio 1 — Clareira do Slime (Prólogo)\n\n")
    partes.append(
        "**Eventos:** cena de abertura `portalSpit` → exploração → investigável "
        "**Espada enferrujada** → diálogo pós-espada (status UI) → slime entra → "
        "tutorial de combate → 1º golpe → nível → aviso 2º slime → desbloqueio Capturar → "
        "forçar captura no último → conclusão e saída da clareira.\n\n"
    )
    partes.append(
        "**Investigáveis no mapa:** altar do portal, pedra inscrita, ruínas/colunas/muros, "
        "árvores da clareira, espada.\n"
    )
    bloco("Chegada (portal)", "DIALOGO_INTRO_ESTAGIO_1")
    bloco("Após pegar a espada (status aparece)", "DIALOGO_APOS_PEGAR_ESPADA")
    bloco("Slime aparece", "DIALOGO_ESTAGIO_1_SLIME")
    bloco("Primeiro golpe no slime", "DIALOGO_PRIMEIRO_GOLPE_SLIME")
    bloco("Após o primeiro nível", "DIALOGO_POS_PRIMEIRO_NIVEL")
    bloco("Aviso: outro slime", "DIALOGO_AVISO_OUTRO_SLIME")
    bloco("Desbloqueio do comando Capturar", "DIALOGO_DESBLOQUEIO_CAPTURA")
    bloco("Forçar captura no slime fraco", "DIALOGO_FORCAR_CAPTURA_SLIME")
    bloco("Fim do estágio 1", "DIALOGO_FIM_ESTAGIO_1")
    bloco(
        "(Opcional) Cena após capturar um slime",
        "DIALOGO_CENA_SLIME_CAPTURADO",
        "Pode disparar na primeira captura bem-sucedida.",
    )

    # Estágio 2
    partes.append("\n---\n\n## Estágio 2 — Campo Aberto / Irmãs Goblin\n\n")
    partes.append(
        "**Eventos:** intro no campo → quatro slimes → slime ataca moita → "
        "revelar Brekka/Brika após limpar → reforço de slimes do leste → "
        "fim com pacto de ir até a vila (obedecem no combate).\n\n"
    )
    partes.append(
        "**Investigáveis:** moitas das irmãs, árvores/moitas de observação.\n"
    )
    bloco("Introdução", "DIALOGO_INTRO_ESTAGIO_2")
    bloco("Quatro slimes", "DIALOGO_ESTAGIO_2_SLIMES")
    bloco("Slime ataca a moita", "DIALOGO_SLIME_ATACA_MOITA")
    bloco("Revelar Brekka e Brika", "DIALOGO_ESTAGIO_2_REVELAR_IRMAS")
    bloco("Fim — pacto com as irmãs", "DIALOGO_FIM_ESTAGIO_2_BREKKA")

    # Estágio 3
    partes.append("\n---\n\n## Estágio 3 — Emboscada da Slime Girl\n\n")
    partes.append(
        "**Eventos:** conversa na trilha (lei dos 7 peitos, medo de HP zero, pântano do leste) → "
        "emboscada → irmãs limpam blobs / Chaves na rainha → reações da Slime Girl ao perder bebês → "
        "captura opcional da Slime Girl.\n"
    )
    bloco("Encontro / caminho", "DIALOGO_ESTAGIO_3_ENCONTRO")
    bloco("Emboscada", "DIALOGO_ESTAGIO_3_EMBOSCADA")
    bloco("Slimes limpos — sobra a rainha", "DIALOGO_BREKKA_SLIMES_LIMPOS")

    # Reações eventuais (array DIALOGOS_SLIME_GIRL_PERDE_SLIME)
    partes.append("\n### (Evento) Slime Girl perde um slime\n\n")
    partes.append(
        "Dispara a cada slime azul dela derrotado (`DIALOGOS_SLIME_GIRL_PERDE_SLIME`).\n\n"
    )
    arr_m = re.search(
        r"export const DIALOGOS_SLIME_GIRL_PERDE_SLIME\s*=\s*\[",
        src,
    )
    if arr_m:
        start = arr_m.end() - 1
        depth = 0
        end = start
        for j in range(start, len(src)):
            if src[j] == "[":
                depth += 1
            elif src[j] == "]":
                depth -= 1
                if depth == 0:
                    end = j
                    break
        arr_blob = src[start + 1 : end]
        n = 0
        i = 0
        while i < len(arr_blob):
            if arr_blob[i] != "{":
                i += 1
                continue
            d = 0
            k = i
            while k < len(arr_blob):
                if arr_blob[k] == "{":
                    d += 1
                elif arr_blob[k] == "}":
                    d -= 1
                    if d == 0:
                        break
                k += 1
            obj = parse_dialogo(arr_blob[i : k + 1])
            i = k + 1
            n += 1
            partes.append(f"**Variação {n}**\n\n")
            for line in formatar_linhas(obj):
                partes.append(line + "\n")

    bloco("(Opcional) Captura da Slime Girl", "DIALOGO_CENA_SLIME_GIRL_CAPTURADA")

    # Estágio 4
    partes.append("\n---\n\n## Estágio 4 — Rio das Caçadoras\n\n")
    partes.append(
        "**Eventos:** chega ao rio (Korba/Vexa em luta; Rikka/Sarni presas) → "
        "Slime Girls rosa/verde → resgate → ritual dos peitos das caçadoras → marcha para a aldeia.\n"
    )
    bloco("O rio", "DIALOGO_ESTAGIO_4_RIO")
    bloco("Slime Girls nas pontes", "DIALOGO_ESTAGIO_4_SLIME_GIRLS")
    bloco("Após o resgate", "DIALOGO_FIM_ESTAGIO_4_CACADORAS")

    # Estágio 5
    partes.append("\n---\n\n## Estágio 5 — Paliçada da Aldeia\n\n")
    partes.append(
        "**Eventos:** encontro com a Chefe e contagem dos peitos (6 + prova de comando) → "
        "ataque de rivais marcadas + lobos → rival foge para avisar a chefe inimiga → "
        "vitória → sétimo peito = voto de união / Chaves como chefe da tribo.\n\n"
    )
    partes.append(
        "**Nota:** no diálogo de chegada, a Chefe já comenta nível/marca/Yuusha *antes* do ataque; "
        "o ataque reforça a ameaça da Rainha Demônio.\n"
    )
    bloco("Chegada e lei dos sete peitos", "DIALOGO_ESTAGIO_5_ALDEIA")
    bloco("Ataque das rivais", "DIALOGO_ESTAGIO_5_ATAQUE")
    bloco("Uma rival foge", "DIALOGO_RIVAL_FUGE_AVISAR_CHEFE")
    bloco("(Evento) Brika se cura no totem", "DIALOGO_BRIKA_CURA_PROPRIA")
    bloco("Após a batalha — união", "DIALOGO_FIM_ESTAGIO_5_CHEFE")

    # Estágio 6
    partes.append("\n---\n\n## Estágio 6 — Hub: Aldeia Goblin\n\n")
    partes.append(
        "**Modo:** `somenteHub` — sem batalha de capítulo. Exploração livre na aldeia "
        "(paliçada, cabanas, fogueira, depósitos).\n\n"
    )
    partes.append(
        "**Eventos / sistemas (não são diálogos lineares de intro):**\n\n"
        "- **Party / trabalho:** investigáveis *Depósito de madeira* e *Despensa* abrem painel "
        "de trabalho (`acaoAldeia: painelTrabalho`) — designar quem coleta madeira ou comida; "
        "unidades vagam na área.\n"
        "- **Missões:** *Quadro de missões* (`painelMissoes`). Missão atual no catálogo:\n"
        "  - **Caçada aos Spimes** — ver abaixo.\n"
        "- **Mapa-mundo (Civ):** sair da aldeia para o mapa estratégico / missões externas.\n"
        "- **Conversa:** clicar aliados na exploração dispara falas curtas aleatórias.\n"
        "- **Investigáveis da vila:** portão, cabanas (N/L/S), cabana do Chefe (entrada), "
        "fogueira central, paliçada/portão do posto, interior da Cabana (Forte).\n"
    )
    # fix typo Spimes -> Slimes in the string above after writing - I'll fix now
    partes[-1] = partes[-1].replace("Caçada aos Spimes", "Caçada aos Slimes")

    if MISSOES.exists():
        ms = MISSOES.read_text(encoding="utf-8")
        for mm in re.finditer(
            r'nome:\s*"([^"]+)"\s*,\s*descricao:\s*"([^"]+)"',
            ms,
        ):
            partes.append(f"\n### Missão: {mm.group(1)}\n\n{mm.group(2)}\n")

    # Investigáveis
    partes.append("\n---\n\n## Investigáveis (textos de interação)\n")
    for it in parse_investigaveis(INV.read_text(encoding="utf-8")):
        partes.append(f"\n### {it['titulo']} (`{it['id']}`)\n\n")
        if it["acao"]:
            partes.append(f"*Ação de aldeia:* `{it['acao']}`\n\n")
        if it["pensamento"]:
            partes.append(f"*(pensamento):* {it['pensamento']}\n\n")
        for n in it["narracoes"]:
            partes.append(f"*{n}*\n\n")

    # Falas exploração
    partes.append("\n---\n\n## Diálogos de exploração (clicar aliados)\n\n")
    partes.append(
        "Falas curtas aleatórias ao conversar com unidades na exploração/hub.\n"
    )
    falas = parse_falas_exploracao(EXP.read_text(encoding="utf-8"))
    rotulos = {
        "brekka": "Brekka",
        "brika": "Brika",
        "chefe": "Chefe",
        "rikka": "Rikka",
        "sarni": "Sarni",
        "vexa": "Vexa",
        "korba": "Korba",
        "slime": "Slime",
        "slimeGirl": "Slime Girl",
        "generico": "Padrão (outros)",
    }
    for chave, lista in falas.items():
        nome = rotulos.get(chave, chave)
        partes.append(f"\n### {nome}\n\n")
        for fala in lista:
            partes.append(f"- {fala}\n")

    partes.append("\n---\n\n## Estado atual da trama\n\n")
    partes.append(
        "- Após a paliçada, a **Chefe** fecha a lei do sétimo peito: voto de união — "
        "Chaves é visto como marido da Chefe e **chefe da aldeia**.\n"
        "- O grupo inclui Brekka, Brika e as caçadoras; capturas de slime / Slime Girl são opcionais.\n"
        "- A **Rainha Demônio** já é ameaça aberta: rivais marcadas atacaram; uma fugiu para avisar a chefe inimiga.\n"
        "- O **Estágio 6** é o hub jogável: gerir aldeia, conversar, investigar, despachar missões e sair ao mapa-mundo.\n"
        "- A guerra maior contra a Rainha ainda não começou de fato no conteúdo linear.\n\n"
        "*Material linear de diálogo de capítulo: estágios 1–5. Hub e sistemas de aldeia: estágio 6.*\n"
    )

    OUT.write_text("".join(partes), encoding="utf-8")
    print(f"wrote {OUT} ({OUT.stat().st_size} bytes)")
    # sanity: count fala lines in stage1 slime
    slime = dialogos.get("DIALOGO_ESTAGIO_1_SLIME") or {}
    print(
        "slime lines",
        len(slime.get("linhas", [])),
        "falas",
        sum(1 for L in slime.get("linhas", []) if L["modo"] == "fala"),
    )


if __name__ == "__main__":
    main()
