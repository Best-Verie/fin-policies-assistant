from pathlib import Path

import pymupdf
import pytest

# The same (made-up) provision in the three languages, like a Gazette page.
RW_TEXT = (
    "Banki igomba kugira imari shingiro iri hejuru ya miliyari eshanu z'amafaranga "
    "y'u Rwanda kandi ikubahiriza amategeko ya Banki Nkuru y'u Rwanda. Umuntu wese "
    "usaba uruhushya agomba gutanga ibyangombwa byose bivugwa muri iri teka."
)
EN_TEXT = (
    "A bank shall hold minimum paid-up capital of five billion Rwandan francs and shall "
    "comply with the regulations of the National Bank of Rwanda. Any person applying for "
    "a licence shall submit all the documents referred to in this regulation."
)
FR_TEXT = (
    "Une banque doit disposer d'un capital libéré minimum de cinq milliards de francs "
    "rwandais et doit respecter les règlements de la Banque Nationale du Rwanda. Toute "
    "personne qui demande un agrément doit fournir tous les documents prévus par le présent règlement."
)

# Three columns across an A4 page (595 x 842 points).
COLUMNS = {
    "rw": (40, 200),
    "en": (220, 380),
    "fr": (400, 560),
}


def make_trilingual_pdf(path: Path, pages: int = 1) -> Path:
    doc = pymupdf.open()
    headings = {"rw": "Ingingo ya {n}", "en": "Article {n}", "fr": "Article {n}"}
    bodies = {"rw": RW_TEXT, "en": EN_TEXT, "fr": FR_TEXT}
    for n in range(1, pages + 1):
        page = doc.new_page(width=595, height=842)
        for lang, (x0, x1) in COLUMNS.items():
            page.insert_textbox(pymupdf.Rect(x0, 60, x1, 80), headings[lang].format(n=n), fontsize=10)
            page.insert_textbox(pymupdf.Rect(x0, 100, x1, 500), bodies[lang], fontsize=9)
        page.insert_textbox(pymupdf.Rect(280, 800, 320, 820), str(n), fontsize=9)  # page number
    doc.save(path)
    doc.close()
    return path


@pytest.fixture
def trilingual_pdf(tmp_path: Path) -> Path:
    return make_trilingual_pdf(tmp_path / "gazette.pdf", pages=2)


@pytest.fixture
def blank_pdf(tmp_path: Path) -> Path:
    doc = pymupdf.open()
    doc.new_page()
    path = tmp_path / "scan.pdf"
    doc.save(path)
    doc.close()
    return path
