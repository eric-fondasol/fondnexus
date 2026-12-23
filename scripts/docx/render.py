"""Remplit les balises d'une trame Word CYRANO (docxtpl) et écrit le .docx sur la sortie standard.

Entrée (JSON sur l'entrée standard) :
    template      chemin de la trame (préparée par prepare_template.py)
    context       valeurs des balises de la trame (page de garde, en-têtes…)

Les balises sans valeur affichent « [à compléter] » ; les conditions sur des valeurs absentes sont fausses.
Les marqueurs @@CORPS@@ et @@SOMMAIRE@@ restent en place : src/lib/docx/render.ts (qui appelle ce script
et garde son résultat en mémoire) les remplace par le contenu du rapport.
"""

import io
import json
import sys

from docxtpl import DocxTemplate
from jinja2 import ChainableUndefined, Environment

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


def main() -> None:
    payload = json.load(sys.stdin)
    template = DocxTemplate(payload["template"])
    template.render(payload.get("context", {}), Environment(undefined=Missing, autoescape=True))
    buffer = io.BytesIO()
    template.save(buffer)
    sys.stdout.buffer.write(buffer.getvalue())


if __name__ == "__main__":
    main()
