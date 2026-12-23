"""Remplit une trame Word CYRANO (docxtpl) et écrit le .docx sur la sortie standard.

Entrée (JSON sur l'entrée standard) :
    template      chemin de la trame (préparée par prepare_template.py)
    context       valeurs des balises de la trame (page de garde, en-têtes…)
    replacements  { "@@CORPS@@": xml, … } : paragraphes marqueurs remplacés par du WordprocessingML

Les balises sans valeur affichent « [à compléter] » ; les conditions sur des valeurs absentes sont fausses.
Appelé par src/lib/docx/render.ts.
"""

import io
import json
import re
import sys
import zipfile

from docxtpl import DocxTemplate
from jinja2 import ChainableUndefined, Environment
from lxml import etree

PLACEHOLDER = "[à compléter]"


class Missing(ChainableUndefined):
    """Valeur absente : texte « [à compléter] », fausse dans les conditions, vide dans les boucles."""

    def __str__(self) -> str:
        return PLACEHOLDER

    def __bool__(self) -> bool:
        return False

    def _compare(self, other) -> bool:
        return False

    __lt__ = __le__ = __gt__ = __ge__ = _compare


def replace_markers(data: bytes, replacements: dict[str, str]) -> bytes:
    source = zipfile.ZipFile(io.BytesIO(data))
    out_buffer = io.BytesIO()
    with zipfile.ZipFile(out_buffer, "w", zipfile.ZIP_DEFLATED) as out:
        for item in source.infolist():
            content = source.read(item.filename)
            if item.filename == "word/document.xml":
                xml = content.decode("utf-8")
                for marker, replacement in replacements.items():
                    # Le paragraphe qui contient le marqueur, et lui seul.
                    pattern = re.compile(r"<w:p[ >](?:(?!<w:p[ >]).)*?" + re.escape(marker) + r".*?</w:p>", re.S)
                    xml, count = pattern.subn(lambda _: replacement, xml, count=1)
                    if count == 0:
                        raise ValueError(f"Marqueur absent de la trame : {marker}")
                content = xml.encode("utf-8")
                etree.fromstring(content)  # XML mal formé : erreur ici plutôt qu'un fichier que Word refuse
            out.writestr(item, content)
    return out_buffer.getvalue()


def main() -> None:
    payload = json.load(sys.stdin)
    template = DocxTemplate(payload["template"])
    template.render(payload.get("context", {}), Environment(undefined=Missing, autoescape=True))
    buffer = io.BytesIO()
    template.save(buffer)
    sys.stdout.buffer.write(replace_markers(buffer.getvalue(), payload.get("replacements", {})))


if __name__ == "__main__":
    main()
