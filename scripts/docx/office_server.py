"""Service de conversion Word → PDF pour l'aperçu de CYRANO, avec LibreOffice gardé ouvert.

Lancé par src/lib/docx/office.ts avec le Python de LibreOffice (program/python, qui contient le
pont UNO) ; il démarre LibreOffice sans interface, puis écoute en local :

    POST /pdf   corps : le .docx   réponse : le PDF

Avant l'export, les tables des matières sont mises à jour : le sommaire a ses numéros de page.
Variables d'environnement : OFFICE_SOFFICE (chemin de soffice), OFFICE_PROFILE (dossier du profil
LibreOffice, propre à CYRANO), OFFICE_TOKEN (jeton attendu dans l'en-tête X-Token), OFFICE_FONTS (hors
Windows : dossiers de polices en plus, séparés par « : », par exemple les polices Windows sous WSL).
Écrit « READY <port> » sur la sortie standard quand il est prêt.
"""

import os
import signal
import subprocess
import sys
import tempfile
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import uno
from com.sun.star.beans import PropertyValue

SOFFICE = os.environ["OFFICE_SOFFICE"]
PROFILE = Path(os.environ["OFFICE_PROFILE"])
TOKEN = os.environ.get("OFFICE_TOKEN", "")
PIPE = f"cyrano-{os.getpid()}"
MAX_BYTES = 50 * 1024 * 1024

lock = threading.Lock()  # LibreOffice convertit un document à la fois
office = None
desktop = None


def prop(name, value):
    p = PropertyValue()
    p.Name, p.Value = name, value
    return p


def font_env():
    """Hors Windows : polices en plus (charte Fondasol : Gill Sans MT), par une configuration fontconfig
    propre à ce LibreOffice. Sans les polices de la charte, LibreOffice en prend de plus larges et la
    mise en page déborde (titres sur trois lignes, pages en trop)."""
    dirs = [d for d in os.environ.get("OFFICE_FONTS", "").split(":") if d and os.path.isdir(d)]
    if os.name == "nt" or not dirs:
        return os.environ.copy()
    PROFILE.mkdir(parents=True, exist_ok=True)
    conf = PROFILE / "fonts.conf"
    conf.write_text(
        '<?xml version="1.0"?>\n<!DOCTYPE fontconfig SYSTEM "fonts.dtd">\n<fontconfig>\n'
        '  <include ignore_missing="yes">/etc/fonts/fonts.conf</include>\n'
        + "".join(f"  <dir>{d}</dir>\n" for d in dirs)
        + f"  <cachedir>{PROFILE / 'fontcache'}</cachedir>\n</fontconfig>\n",
        encoding="utf-8",
    )
    return {**os.environ, "FONTCONFIG_FILE": str(conf)}


def start_office():
    global office, desktop
    office = subprocess.Popen(
        [
            SOFFICE,
            "--headless", "--invisible", "--nologo", "--norestore", "--nodefault", "--nolockcheck",
            f"-env:UserInstallation={PROFILE.as_uri()}",
            f"--accept=pipe,name={PIPE};urp;StarOffice.ComponentContext",
        ],
        stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        env=font_env(),
    )
    local = uno.getComponentContext()
    resolver = local.ServiceManager.createInstanceWithContext("com.sun.star.bridge.UnoUrlResolver", local)
    deadline = time.time() + 120  # premier lancement : création du profil
    while True:
        try:
            context = resolver.resolve(f"uno:pipe,name={PIPE};urp;StarOffice.ComponentContext")
            break
        except Exception:
            if office.poll() is not None or time.time() > deadline:
                raise RuntimeError("LibreOffice n'a pas démarré.")
            time.sleep(0.3)
    desktop = context.ServiceManager.createInstanceWithContext("com.sun.star.frame.Desktop", context)


def fit_levels(index):
    """Sommaire de Word (TOC \\o "1-1" \\t "Titre II…;2;Titre III…;3") : Word y met les styles listés à leur
    niveau, quel que soit le niveau de plan retenu ; LibreOffice s'arrête au niveau de plan (1). On garde
    les seuls styles listés, jusqu'au plus profond d'entre eux."""
    if not index.supportsService("com.sun.star.text.ContentIndex") or not index.CreateFromLevelParagraphStyles:
        return
    styles = index.LevelParagraphStyles  # élément i : styles du niveau i + 1
    deepest = max((i + 1 for i in range(styles.getCount()) if styles.getByIndex(i)), default=0)
    if deepest > index.Level:
        index.CreateFromOutline = False
        index.Level = deepest


def convert(data: bytes) -> bytes:
    with lock, tempfile.TemporaryDirectory(prefix="cyrano-pdf-") as folder:
        if office is None or office.poll() is not None:
            start_office()  # LibreOffice s'est arrêté : on le relance
        source, target = Path(folder, "rapport.docx"), Path(folder, "rapport.pdf")
        source.write_bytes(data)
        doc = desktop.loadComponentFromURL(source.as_uri(), "_blank", 0, (prop("Hidden", True), prop("ReadOnly", False)))
        try:
            indexes = doc.getDocumentIndexes()
            for i in range(indexes.getCount()):
                index = indexes.getByIndex(i)
                fit_levels(index)
                index.update()
            # Signets Word → destinations nommées du PDF : l'aperçu y retrouve la position de chaque section.
            options = uno.Any("[]com.sun.star.beans.PropertyValue", (prop("ExportBookmarksToPDFDestination", True),))
            uno.invoke(doc, "storeToURL", (target.as_uri(), (prop("FilterName", "writer_pdf_Export"), prop("FilterData", options))))
        finally:
            doc.close(True)
        return target.read_bytes()


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_POST(self):
        if self.path != "/pdf" or self.headers.get("X-Token", "") != TOKEN:
            self.send_error(404)
            return
        length = int(self.headers.get("Content-Length", "0"))
        if not 0 < length <= MAX_BYTES:
            self.send_error(413)
            return
        try:
            pdf = convert(self.rfile.read(length))
        except Exception as error:  # le message remonte à l'aperçu
            message = str(error).encode("utf-8")
            self.send_response(500)
            self.send_header("Content-Type", "text/plain; charset=utf-8")
            self.send_header("Content-Length", str(len(message)))
            self.end_headers()
            self.wfile.write(message)
            return
        self.send_response(200)
        self.send_header("Content-Type", "application/pdf")
        self.send_header("Content-Length", str(len(pdf)))
        self.end_headers()
        self.wfile.write(pdf)


def main():
    start_office()
    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    print(f"READY {server.server_address[1]}", flush=True)
    # Le service s'arrête avec l'application : quand son entrée standard se ferme, LibreOffice aussi.
    def watch_parent():
        sys.stdin.read()
        if office and office.poll() is None:
            office.terminate()
        os._exit(0)

    threading.Thread(target=watch_parent, daemon=True).start()

    def stop(*_):
        if office and office.poll() is None:
            office.terminate()
        os._exit(0)

    signal.signal(signal.SIGTERM, stop)
    try:
        server.serve_forever()
    finally:
        if office and office.poll() is None:
            office.terminate()


if __name__ == "__main__":
    main()
