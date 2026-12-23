"""Prépare la trame Word CYRANO à partir d'une trame Fondasol (docxtpl).

    python scripts/docx/prepare_template.py <trame Fondasol .docx> templates/g2-avp.docx

À relancer quand les métiers modifient la trame. Le script garde la page de garde, le sommaire, les
en-têtes et pieds de page, les styles (charte graphique) et les annexes de la trame, et remplace :
- le corps du rapport (du premier « Titre II » aux annexes) par le marqueur @@CORPS@@, où CYRANO place
  ses chapitres et ses sections ;
- les entrées du sommaire par le marqueur @@SOMMAIRE@@ (le champ TOC est gardé : Word le met à jour).
Il retire aussi les commentaires de relecture et les images qui ne servent plus, et écrit à côté de la
trame le modèle de titre de chapitre (avec son bandeau) : <sortie>.chapter.xml.
"""

import io
import re
import sys
import zipfile

from lxml import etree

W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
NS = {"w": W, "r": R}


def q(tag: str) -> str:
    prefix, name = tag.split(":")
    return "{%s}%s" % (NS[prefix], name)


def style_of(element) -> str:
    style = element.find("w:pPr/w:pStyle", NS)
    return style.get(q("w:val")) if style is not None else ""


def marker(text: str, style: str = "0-Texteparagraphe-Chartegraphique"):
    p = etree.Element(q("w:p"))
    ppr = etree.SubElement(p, q("w:pPr"))
    etree.SubElement(ppr, q("w:pStyle")).set(q("w:val"), style)
    run = etree.SubElement(p, q("w:r"))
    etree.SubElement(run, q("w:t")).text = text
    return p


def main(source: str, target: str) -> None:
    with zipfile.ZipFile(source) as z:
        parts = {name: z.read(name) for name in z.namelist()}

    root = etree.fromstring(parts["word/document.xml"])
    body = root.find("w:body", NS)
    children = list(body)

    # Corps : du premier titre de chapitre jusqu'au titre des annexes (exclu).
    start = next(i for i, e in enumerate(children) if style_of(e) == "TitreII-Chartegraphique")
    end = next(i for i, e in enumerate(children) if style_of(e) == "TitreAnnexes-Chartegraphique")

    # Modèle de titre de chapitre : le paragraphe du premier chapitre, sans ses signets ni son texte.
    chapter = children[start]
    for bookmark in chapter.findall("w:bookmarkStart", NS) + chapter.findall("w:bookmarkEnd", NS):
        chapter.remove(bookmark)
    texts = chapter.findall(".//w:t", NS)
    texts[0].text = "@@TITRE@@"
    for t in texts[1:]:
        t.getparent().getparent().remove(t.getparent())
    model = etree.tostring(chapter, encoding="unicode")
    model = re.sub(r'<wp:docPr id="\d+"', '<wp:docPr id="@@ID@@"', model)
    # Déclarations d'espaces de noms ajoutées par lxml sur le paragraphe : inutiles pour celles que la racine
    # du document déclare déjà ; les autres (déclarées plus bas, dans le dessin) restent en place.
    head_end = model.index(">")
    head = re.sub(
        r'\s+xmlns:(\w+)="[^"]+"',
        lambda m: "" if m.group(1) in root.nsmap else m.group(0),
        model[:head_end],
    )
    model = head + model[head_end:]
    model = re.sub(r' w14:(?:paraId|textId)="[^"]*"', "", model)  # identifiants uniques par paragraphe

    for element in children[start:end]:
        body.remove(element)
    body.insert(start, marker("@@CORPS@@"))

    # Sommaire : on garde le début (begin, instruction, separate) et la fin (end) du champ TOC principal.
    children = list(body)
    toc_start = next(i for i, e in enumerate(children) if any(" TOC \\o" in (t.text or "") for t in e.iter(q("w:instrText"))))
    # Fin du champ : le « end » qui ramène la profondeur à zéro (les entrées contiennent des champs PAGEREF).
    depth, toc_end = 0, None
    for i in range(toc_start, len(children)):
        for f in children[i].iter(q("w:fldChar")):
            kind = f.get(q("w:fldCharType"))
            depth += 1 if kind == "begin" else -1 if kind == "end" else 0
            if depth == 0:
                toc_end = i
                break
        if toc_end is not None:
            break
    first = children[toc_start]
    keep = []
    for run in first.findall("w:r", NS):
        keep.append(run)
        if any(f.get(q("w:fldCharType")) == "separate" for f in run.iter(q("w:fldChar"))):
            break
    for element in list(first):
        if element.tag != q("w:pPr") and element not in keep:
            first.remove(element)
    for element in children[toc_start + 1 : toc_end]:
        body.remove(element)
    body.insert(toc_start + 1, marker("@@SOMMAIRE@@", "TM2"))

    # Commentaires de relecture : retirés du document.
    for tag in ("w:commentRangeStart", "w:commentRangeEnd"):
        for element in root.iter(q(tag)):
            element.getparent().remove(element)
    for reference in list(root.iter(q("w:commentReference"))):
        run = reference.getparent()
        run.getparent().remove(run)

    xml = etree.tostring(root, xml_declaration=True, encoding="UTF-8", standalone=True)
    parts["word/document.xml"] = xml

    # Images et relations qui ne servent plus (le modèle de chapitre garde la sienne).
    rels_name = "word/_rels/document.xml.rels"
    rels = etree.fromstring(parts[rels_name])
    text = xml.decode() + model
    used_elsewhere = b"".join(v for k, v in parts.items() if k.endswith(".rels") and k != rels_name)
    for rel in list(rels):
        rid, kind, ref = rel.get("Id"), rel.get("Type"), rel.get("Target")
        if kind.endswith("/image") and f'"{rid}"' not in text:
            rels.remove(rel)
            media = "word/" + ref
            if media in parts and ref.encode() not in used_elsewhere:
                del parts[media]
    parts[rels_name] = etree.tostring(rels, xml_declaration=True, encoding="UTF-8", standalone=True)

    with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED) as out:
        for name, data in parts.items():
            out.writestr(name, data)
    with open(target + ".chapter.xml", "w", encoding="utf-8") as f:
        f.write(model)

    remaining = re.findall(r"\{[{%].{0,80}?[}%]\}", re.sub(r"<[^>]+>", "", xml.decode()))
    print(f"{target} : {len(parts)} parties, {sum(len(v) for v in parts.values()) // 1024} Ko, {len(remaining)} balises restantes")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
