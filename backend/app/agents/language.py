import re


def detect_language(text: str, preferred: str = "te") -> str:
    """Detect Telugu script or Tanglish vs English; respects user preference when ambiguous."""
    if re.search(r"[\u0C00-\u0C7F]", text):
        return "te"
    if re.search(
        r"\b(naaku|naa|naku|dabbu|kat|ayyindi|cheppandi|vachindi|call chesaru|cheyali|oka|meru|meeru|nenu|emi|emiti|avunu|kadu|ledu)\b",
        text,
        re.IGNORECASE,
    ):
        return "te"
    # If text contains clearly Latin words without Telugu markers, check preference fallback
    if re.search(r"[A-Za-z]{2,}", text):
        return "en" if preferred == "en" else "te" if len(text.strip()) < 4 else "en"
    return "te" if preferred == "te" else "en"
