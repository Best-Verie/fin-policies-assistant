"""Lightweight language detection for English, French and Kinyarwanda.

General-purpose detectors (langdetect, fastText) handle Kinyarwanda poorly, so we
count common function words instead. That is enough to tell the three columns of
an Official Gazette page apart, which is all ingestion needs.
"""

import re

from .models import Language

# Frequent short words in each language, with legal vocabulary mixed in.
# Kinyarwanda contractions like "y'umuntu" split into "y" + "umuntu", so the
# connective prefixes (y, ry, cy, by, rw, z, bw, w) are listed as words.
STOPWORDS: dict[Language, frozenset[str]] = {
    Language.EN: frozenset(
        """the of and to in shall is be by for a an or this that with on any are as
        which may such from under its it not no at all other than person article law
        provisions""".split()
    ),
    Language.FR: frozenset(
        """le la les de des du et est en un une par pour au aux dans sur qui que ou
        doit sont cette ce l d qu ne pas il elle toute tout article loi présente
        dispositions selon""".split()
    ),
    Language.RW: frozenset(
        """na ya rya bya cya ku mu kandi ni iri uyu iyi ibi ubwo cyangwa kugira ngo
        nk kuri nta uko abo ibyo izo ari bwa rw w y ry cy by bw z ba byo zo ko
        itegeko ingingo iteka amategeko umuntu ubwiza bivugwa iki iteganyijwe
        hakurikijwe""".split()
    ),
}

_WORD_RE = re.compile(r"[a-zà-ÿ]+", re.IGNORECASE)

MIN_WORDS = 4  # below this, a block is too short to judge (headings, page numbers)
MIN_HITS = 2  # need at least this many stopword matches to decide


def detect_language(text: str) -> Language:
    words = [w.lower() for w in _WORD_RE.findall(text)]
    if len(words) < MIN_WORDS:
        return Language.UNKNOWN

    scores = {lang: sum(1 for w in words if w in vocab) for lang, vocab in STOPWORDS.items()}
    best, best_score = max(scores.items(), key=lambda item: item[1])
    if best_score < MIN_HITS:
        return Language.UNKNOWN

    # Refuse to guess on a tie between the top two languages.
    runner_up = sorted(scores.values(), reverse=True)[1]
    if best_score == runner_up:
        return Language.UNKNOWN
    return best
