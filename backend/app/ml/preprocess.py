"""Non-destructive preprocessing pipeline for AlertMitra AI text risk datasets.

Reads original CSV files READ-ONLY (never modifies or deletes them).
Separates messages into 3 honest classes so promotional spam is NOT treated as fraud:
  - safe_or_normal       : everyday chat, work messages, verified gov safety advisories
  - promotional_or_spam  : commercial marketing, telecom recharge promos, retail sales
  - fraud_risk           : OTP/PIN/KYC scams, fake jobs, prizes/fees, digital arrest, phishing
"""

import csv
import re
from pathlib import Path

import sys

try:
    csv.field_size_limit(sys.maxsize)
except OverflowError:
    csv.field_size_limit(2_147_483_647)

ROOT_DIR = Path(__file__).resolve().parents[3]
PROJECT_DATASETS_DIR = ROOT_DIR / "datasets"
FALLBACK_DOCUMENTS_DIR = Path.home() / "OneDrive" / "Documents"

FILE_NAMES = {
    "hinglish": "India_Cyber_Scam_Hinglish_Dataset.csv",
    "phishing_email": "Phishing_Email (1).csv",
    "scam_hum_india": "scam_hum_india.csv",
}

# Verified government/official public-interest safety advisories (must NOT be labeled fraud/spam!)
GOV_ADVISORY_RE = re.compile(
    r"(cert-in|csk\.gov\.in|sancharsaathi\.gov\.in|cybercrime\.gov\.in|"
    r"trai never sends|issued in public interest|-rbi\b|myaadhaar\.uidai\.gov\.in|"
    r"pledge\.cvc\.nic\.in|dot toll-free|1800110420|1963)",
    re.IGNORECASE,
)

# Clear financial/cyber fraud indicators (override noisy ham/spam labels in scam_hum_india)
STRONG_FRAUD_RE = re.compile(
    r"(\botp\b.*\b(share|send|confirm|enter|reply)\b|"
    r"\b(share|send|enter)\b.*\b(otp|upi pin|cvv|password|login pin)\b|"
    r"kyc.{0,35}(pending|incomplete|expir|block|suspend|deactivat|frozen)|"
    r"account.{0,30}(block|suspend|freeze|frozen|deactivat)|"
    r"electricity.{0,35}(disconnect|cut)|"
    r"(won|winner|lottery|lucky draw|jackpot).{0,60}(lakh|crore|rs|inr|fee|gst|claim|whatsapp)|"
    r"(registration|processing|verification|onboarding|training|security)\s*(fee|charge|deposit)|"
    r"earn\s*(rs\.?\s*)?\d{3,5}\s*[-–]?\s*\d{0,5}\s*(per|/)\s*day|"
    r"liking youtube videos|digital arrest|anydesk|teamviewer|"
    r"professor.{0,40}bajaj finserv|50%\s*actual\s*profit|"
    r"click.{0,40}upi pin|refund.{0,40}upi pin|"
    r"credited\s*t0\s*your\s*wallet|l0an\s*is\s*approve|b0nus)",
    re.IGNORECASE,
)

# Commercial promotional / telecom alert patterns (spam != financial fraud!)
PROMO_SPAM_RE = re.compile(
    r"(i\.airtel\.in|bit\.ly/vi|vi movies|airtel thanks|airtel xstream|airtel black|"
    r"wynk|lenskart|shoppers\s*stop|pantaloons|dunzo|max fashion|vishal mega mart|"
    r"smart point|jiomart|vedix|myntra|baskin robbins|bigbasket|bookmyshow|bmsurl\.co|"
    r"data alert!|validity of your.*data pack|data quota used|missed call from|"
    r"recharge with rs|plan.*expires on|flipkart axis bank credit card|"
    r"junglee rummy|my11circle|olamoney|style union|cloudnine administrator|"
    r"xpressbees|welcome to vi)",
    re.IGNORECASE,
)

JUNK_TEXT_RE = re.compile(
    r"^(\?*(image|sticker|gif|contact card|document)\s*omitted|this message was deleted|"
    r"[\d\s?.,!@#$%^&*()_+\-=\[\]{};:'\"\\|<>/?]+|.+\.vcf\s*\(file attached\))$",
    re.IGNORECASE,
)


def locate_dataset(key: str) -> Path | None:
    """Look inside InnoNexus/datasets/ first, else OneDrive/Documents/ (read-only)."""
    fname = FILE_NAMES[key]
    for folder in (PROJECT_DATASETS_DIR, FALLBACK_DOCUMENTS_DIR):
        candidate = folder / fname
        if candidate.exists():
            return candidate
    return None


def fix_mojibake(text: str) -> str:
    """Attempt safe UTF-8 mojibake repair (common in scam_hum_india.csv)."""
    if not text:
        return ""
    if "Ã" in text or "Â" in text or "ð" in text:
        try:
            return text.encode("latin-1").decode("utf-8")
        except (UnicodeEncodeError, UnicodeDecodeError):
            pass
    return text


def clean_text(raw: str) -> str:
    """Normalize encoding, whitespace, and drop control characters."""
    text = fix_mojibake(str(raw or ""))
    text = text.replace("\r", " ").replace("\n", " ").replace("\t", " ")
    text = re.sub(r"\s+", " ", text).strip()
    return text


def is_junk(text: str) -> bool:
    if len(text) < 8:
        return True
    if JUNK_TEXT_RE.match(text):
        return True
    if len(re.findall(r"[A-Za-z0-9\u0900-\u097F\u0C00-\u0C7F]", text)) < 5:
        return True
    return False


def _read_csv_rows(path: Path) -> tuple[list[str], list[list[str]]]:
    for enc in ("utf-8-sig", "utf-8", "latin-1"):
        try:
            with path.open("r", encoding=enc, errors="strict" if enc != "latin-1" else "replace") as handle:
                reader = csv.reader(handle)
                headers = next(reader, [])
                rows: list[list[str]] = []
                while True:
                    try:
                        rows.append(next(reader))
                    except StopIteration:
                        break
                    except csv.Error:
                        # Skip rare corrupted/oversized CSV field instead of crashing
                        continue
                return headers, rows
        except UnicodeDecodeError:
            continue
    return [], []


def load_hinglish_dataset() -> list[dict]:
    """Load India_Cyber_Scam_Hinglish_Dataset.csv using ONLY clean `text` & binary `label`.

    NOTE: Corrupted `scam_category` and `caller_type` columns are intentionally DROPPED.
    """
    path = locate_dataset("hinglish")
    if not path:
        return []
    headers, rows = _read_csv_rows(path)
    idx_text = headers.index("text") if "text" in headers else 0
    idx_label = headers.index("label") if "label" in headers else 1

    out: list[dict] = []
    for row in rows:
        if len(row) <= max(idx_text, idx_label):
            continue
        text = clean_text(row[idx_text])
        if is_junk(text):
            continue
        raw_label = row[idx_label].strip()
        if raw_label not in ("0", "1"):
            continue
        target = "fraud_risk" if raw_label == "1" else "safe_or_normal"
        out.append({"text": text, "label": target, "source": "hinglish_cyber_scam"})
    return out


def load_scam_hum_india() -> list[dict]:
    """Load & relabel scam_hum_india.csv so commercial spam is NOT treated as fraud."""
    path = locate_dataset("scam_hum_india")
    if not path:
        return []
    headers, rows = _read_csv_rows(path)
    idx_text = headers.index("text") if "text" in headers else 0
    idx_label = headers.index("label") if "label" in headers else 1

    out: list[dict] = []
    for row in rows:
        if len(row) <= max(idx_text, idx_label):
            continue
        text = clean_text(row[idx_text])
        if is_junk(text):
            continue
        raw_label = row[idx_label].strip().lower()
        if raw_label not in ("ham", "spam"):
            continue

        # Careful relabeling rules to fix verified label noise:
        if GOV_ADVISORY_RE.search(text):
            target = "safe_or_normal"
        elif STRONG_FRAUD_RE.search(text):
            target = "fraud_risk"
        elif raw_label == "spam" and PROMO_SPAM_RE.search(text):
            target = "promotional_or_spam"
        elif raw_label == "spam":
            # Default remaining unverified commercial/bulk SMS to promotional_or_spam (NOT fraud!)
            target = "promotional_or_spam"
        else:
            target = "safe_or_normal"

        out.append({"text": text, "label": target, "source": "scam_hum_india"})
    return out


def load_phishing_email_dataset(max_per_class: int = 3500) -> list[dict]:
    """Load balanced sample of Phishing_Email (1).csv (read-only, capped so Indian data leads)."""
    path = locate_dataset("phishing_email")
    if not path:
        return []
    headers, rows = _read_csv_rows(path)
    idx_text = headers.index("Email Text") if "Email Text" in headers else 1
    idx_label = headers.index("Email Type") if "Email Type" in headers else 2

    safe_rows: list[dict] = []
    phish_rows: list[dict] = []

    for row in rows:
        if len(row) <= max(idx_text, idx_label):
            continue
        text = clean_text(row[idx_text])
        if is_junk(text):
            continue
        # Truncate massive mailing-list emails so TF-IDF stays fast & focused
        text = text[:1800]
        raw_label = row[idx_label].strip().lower()
        if raw_label == "safe email" and len(safe_rows) < max_per_class:
            safe_rows.append({"text": text, "label": "safe_or_normal", "source": "phishing_email"})
        elif raw_label == "phishing email" and len(phish_rows) < max_per_class:
            phish_rows.append({"text": text, "label": "fraud_risk", "source": "phishing_email"})
        if len(safe_rows) >= max_per_class and len(phish_rows) >= max_per_class:
            break

    return safe_rows + phish_rows


def build_clean_dataset(max_email_per_class: int = 3500) -> list[dict]:
    """Combine all 3 cleaned datasets & strictly deduplicate BEFORE train/test splitting."""
    combined = (
        load_hinglish_dataset()
        + load_scam_hum_india()
        + load_phishing_email_dataset(max_per_class=max_email_per_class)
    )

    seen_norm: set[str] = set()
    deduped: list[dict] = []
    for item in combined:
        norm = re.sub(r"\W+", " ", item["text"].lower()).strip()
        if not norm or norm in seen_norm:
            continue
        seen_norm.add(norm)
        deduped.append(item)

    return deduped
