import re

OFFICIAL_DISCLAIMER = {
    "te": "గమనిక: AlertMitra AI ఒక మార్గదర్శక సహాయకుడు మాత్రమే — అధికారిక ప్రభుత్వ, బ్యాంక్ లేదా పోలీస్ సేవ కాదు. సరైన ధృవీకరణ లేకుండా ఏ కాల్ లేదా మెసేజ్ ఖచ్చితంగా నిజమా లేదా మోసమా అని నిర్ధారించదు, అలాగే డబ్బు తిరిగి వస్తుందని హామీ ఇవ్వదు.",
    "en": "Note: AlertMitra AI is a guidance assistant, not an official government, bank, or police service. It cannot confirm whether a call or message is definitely genuine or fraudulent without verification, and never promises recovery of lost money.",
}

_SPACED_LONG_DIGITS_RE = re.compile(r"(?<!\d)(?:\d[\s-]?){12,16}(?!\d)")
_EXPLICIT_SECRET_RE = re.compile(
    r"\b((?:upi\s*|atm\s*)?otp|(?:upi\s*|atm\s*)?pin|cvv|password|passcode)\s*(?:is|:|=|-)\s*\S+",
    re.IGNORECASE,
)
_NUMERIC_SECRET_RE = re.compile(
    r"\b(otp|code|verification|(?:upi\s*|atm\s*)?pin)\s*(?:is|:|=|-)?\s*\d{4,8}\b",
    re.IGNORECASE,
)
_REMOTE_CODE_DETECT_RE = re.compile(r"\b(anydesk|teamviewer|quicksupport)\s*[:=-]?\s*[\d\s-]{6,15}", re.IGNORECASE)
_EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
_UPI_ID_RE = re.compile(r"\b[A-Za-z0-9._-]{2,}@[A-Za-z]{2,}\b")
_PHONE_RE = re.compile(r"(?<!\d)(?:\+91[\s-]?)?[6-9]\d{9}(?!\d)")
_WS_RE = re.compile(r"\s+")


def detect_sensitive_text(text: str) -> bool:
    """Detect likely OTPs, PINs, passwords, card digits, or remote-access codes."""
    if _SPACED_LONG_DIGITS_RE.search(text):
        return True
    if _EXPLICIT_SECRET_RE.search(text):
        return True
    if _NUMERIC_SECRET_RE.search(text):
        return True
    if _REMOTE_CODE_DETECT_RE.search(text):
        return True
    return False


def redact_sensitive_text(text: str) -> str:
    """Scrub potentially sensitive personal or banking details BEFORE storing in SQLite.

    Preserves the general meaning of the problem so future/similar cases can reuse
    anonymized patterns without ever persisting secrets or PII.
    """
    cleaned = text.strip()
    cleaned = _EMAIL_RE.sub("[EMAIL]", cleaned)
    cleaned = _UPI_ID_RE.sub("[UPI_ID]", cleaned)
    cleaned = _EXPLICIT_SECRET_RE.sub(r"\1 [REDACTED]", cleaned)
    cleaned = _REMOTE_CODE_DETECT_RE.sub(r"\1 [CODE_REDACTED]", cleaned)
    cleaned = _SPACED_LONG_DIGITS_RE.sub("[NUMBER_REDACTED]", cleaned)
    cleaned = _PHONE_RE.sub("[PHONE_REDACTED]", cleaned)
    cleaned = _NUMERIC_SECRET_RE.sub(r"\1 [CODE_REDACTED]", cleaned)
    cleaned = _WS_RE.sub(" ", cleaned).strip()
    return cleaned[:500]
