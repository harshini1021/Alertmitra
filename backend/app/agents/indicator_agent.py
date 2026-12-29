import asyncio
import ipaddress
import re
from urllib.parse import urlparse
from app.services.threat_intel import check_url_safe_browsing, check_url_virustotal
from app.services.dataset_service import (
    lookup_phone_dataset,
    lookup_email_dataset,
    lookup_domain_dataset,
)
from app.services.ml_classifier import predict_text_risk

OUTCOME_LABELS = {
    "known_warning_signals": {
        "te": "తెలిసిన మోస హెచ్చరిక సంకేతాలు కనిపించాయి",
        "en": "Known warning signals found",
    },
    "suspicious_indicators": {
        "te": "అనుమానాస్పద సంకేతాలు కనిపించాయి",
        "en": "Suspicious indicators found",
    },
    "official_match": {
        "te": "ధృవీకరించిన అధికారిక డొమైన్ / హెల్ప్‌లైన్",
        "en": "Matches verified official domain / helpline",
    },
    "no_fraud_record_found": {
        "te": "మోస డేటాసెట్‌లో నమోదు లేదు (సాధారణ జాగ్రత్త పాటించండి)",
        "en": "Not found in fraud dataset (stay alert)",
    },
    "insufficient_information": {
        "te": "నిర్ధారించడానికి తగిన సమాచారం లేదు",
        "en": "Insufficient information to determine",
    },
}

NOT_FRAUD_GUIDANCE_TE = [
    "మీరు ఎదురుచూస్తున్న కాల్ (డెలివరీ, బ్యాంక్ బ్రాంచ్, హాస్పిటల్, ఆఫీస్) అయితే ప్రశాంతంగా మాట్లాడండి.",
    "అలాగే కాలర్ పేరు, విభాగం, కారణం అడగండి — OTP, UPI PIN, పాస్‌వర్డ్ లేదా కార్డ్ నంబర్ మాత్రం ఎవరికీ చెప్పకండి.",
    "ఇది సాధారణ కాల్ అయితే ఎలాంటి ఫిర్యాదు అవసరం లేదు. ఒకవేళ తర్వాత డబ్బు/OTP అడిగితే వెంటనే 1930 లేదా Chakshu లో రిపోర్ట్ చేయండి.",
]
NOT_FRAUD_GUIDANCE_EN = [
    "If you were expecting a call (delivery, hospital, office, bank branch), you may respond calmly.",
    "Ask the caller's name and purpose — still NEVER share OTP, UPI PIN, password, or card details.",
    "If it turns out harmless, no complaint is needed. If they later demand OTP/money, hang up and report on Chakshu or 1930.",
]

URL_SHORTENERS = {
    "bit.ly", "tinyurl.com", "is.gd", "t.co", "cutt.ly", "rb.gy",
    "shorturl.at", "ow.ly", "buff.ly", "tiny.cc", "goo.gl", "lnkd.in", "s.id",
}

RISKY_TLDS = {
    ".xyz", ".top", ".tk", ".ml", ".ga", ".cf", ".gq", ".click", ".zip",
    ".loan", ".buzz", ".shop", ".support", ".online", ".site", ".monster",
}

FREE_EMAIL_DOMAINS = {
    "gmail.com", "yahoo.com", "yahoo.co.in", "outlook.com", "hotmail.com",
    "rediffmail.com", "proton.me", "protonmail.com", "icloud.com",
}

OFFICIAL_ORG_TERMS = [
    ("sbi", "sbi.co.in"),
    ("hdfc", "hdfcbank.com"),
    ("icici", "icicibank.com"),
    ("axis bank", "axisbank.com"),
    ("canara", "canarabank.com"),
    ("rbi", "rbi.org.in"),
    ("npci", "npci.org.in"),
    ("income tax", "incometax.gov.in"),
    ("cybercrime", "cybercrime.gov.in"),
    ("phonepe", "phonepe.com"),
    ("paytm", "paytm.com"),
    ("gpay", "google.com"),
    ("google pay", "google.com"),
    ("amazon", "amazon.in"),
    ("electricity", ".gov.in"),
]

PRELIM_LABEL_TE = "AI / నియమ ఆధారిత ప్రాథమిక అంచనా (బాహ్య రిప్యుటేషన్ డేటాబేస్ కనెక్ట్ కాలేదు)"
PRELIM_LABEL_EN = "Preliminary rule-based assessment (no external reputation database connected)"


def _domain_matches(domain: str, expected: str) -> bool:
    """Exact or subdomain match — prevents 'sbi.co.in.evil.com' or 'fakesbi.co.in' bypasses."""
    d = (domain or "").lower().rstrip(".")
    e = (expected or "").lower().lstrip(".")
    return d == e or d.endswith(f".{e}")


_OFFICIAL_URL_DOMAINS = (
    "gov.in",
    "sbi.co.in",
    "hdfcbank.com",
    "icicibank.com",
    "rbi.org.in",
    "npci.org.in",
)

_MESSAGE_PATTERNS: list[tuple[str, re.Pattern[str], str, str]] = [
    (
        "strong",
        re.compile(r"\botp\b|\bupi pin\b|\batm pin\b|\bcvv\b|password|ఓటీపీ|పాస్‌వర్డ్", re.IGNORECASE),
        "OTP / UPI PIN / పాస్‌వర్డ్ / CVV వంటి రహస్య వివరాలు అడుగుతున్నారు.",
        "Requests secret credentials (OTP, UPI PIN, password, or CVV).",
    ),
    (
        "strong",
        re.compile(r"anydesk|teamviewer|quicksupport|\.apk|remote access|screen share", re.IGNORECASE),
        "రిమోట్-యాక్సెస్ యాప్ (AnyDesk / TeamViewer) లేదా APK ఇన్‌స్టాల్ చేయమని అడుగుతున్నారు.",
        "Asks to install remote-access software (AnyDesk/TeamViewer) or an APK.",
    ),
    (
        "strong",
        re.compile(r"digital arrest|cbi|customs|illegal parcel|drugs parcel|arrest warrant|డిజిటల్ అరెస్ట్|అరెస్ట్", re.IGNORECASE),
        "పోలీస్/CBI/పార్సిల్ పేరుతో భయపెట్టి 'డిజిటల్ అరెస్ట్' లాంటి బెదిరింపు కనిపిస్తోంది.",
        "Contains police/customs/parcel intimidation or 'digital arrest' coercion language.",
    ),
    (
        "suspicious",
        re.compile(r"\bkyc\b|account.*block|account.*suspend|pan.*update|కేవైసీ|ఖాతా.*బ్లాక్", re.IGNORECASE),
        "నకిలీ KYC అప్‌డేట్ లేదా ఖాతా బ్లాక్ అవుతుందనే హెచ్చరిక ఉంది.",
        "Mentions urgent KYC update or threat of account suspension.",
    ),
    (
        "suspicious",
        re.compile(r"electricity|power cut|bill.*disconnect|meter.*disconnect|కరెంట్|విద్యుత్", re.IGNORECASE),
        "కరెంట్/విద్యుత్ కట్ అవుతుందనే బెదిరింపు మెసేజ్ సంకేతం ఉంది.",
        "Threatens electricity/utility disconnection unless urgent action is taken.",
    ),
    (
        "suspicious",
        re.compile(r"prize|lottery|lucky draw|winner|cashback|reward|gift|బహుమతి|లాటరీ|క్యాష్‌బ్యాక్", re.IGNORECASE),
        "బహుమతి, లాటరీ లేదా ఊహించని క్యాష్‌బ్యాక్ ఆఫర్ సంకేతం ఉంది.",
        "Makes prize, lottery, reward, or unexpected cashback claims.",
    ),
    (
        "suspicious",
        re.compile(r"send money|pay now|transfer immediately|registration fee|deposit|scan qr|qr code|డబ్బు పంప|ఫీజు", re.IGNORECASE),
        "తక్షణమే డబ్బు పంపమని, ఫీజు కట్టమని లేదా QR కోడ్ స్కాన్ చేయమని డిమాండ్ ఉంది.",
        "Demands urgent money transfer, fee deposit, or QR code scanning.",
    ),
    (
        "suspicious",
        re.compile(r"bit\.ly|tinyurl|cutt\.ly|rb\.gy|is\.gd|shorturl", re.IGNORECASE),
        "మెసేజ్‌లో అసలు గమ్యాన్ని దాచే షార్టెండ్ లింక్ ఉంది.",
        "Contains a shortened URL hiding its real destination.",
    ),
]


def _pack(
    indicator_type: str,
    input_value: str,
    outcome: str,
    evidence_te: list[str],
    evidence_en: list[str],
    reasoning_te: str,
    reasoning_en: str,
    is_preliminary: bool = True,
    verification_source: str = PRELIM_LABEL_EN,
    verification_source_te: str = PRELIM_LABEL_TE,
    guidance_te: list[str] | None = None,
    guidance_en: list[str] | None = None,
    dataset_match: dict | None = None,
) -> dict:
    return {
        "type": indicator_type,
        "input_value": input_value,
        "outcome": outcome,
        "outcome_label": OUTCOME_LABELS[outcome],
        "is_preliminary": is_preliminary,
        "verification_source": {"te": verification_source_te, "en": verification_source},
        "evidence": {"te": evidence_te, "en": evidence_en},
        "reasoning": {"te": reasoning_te, "en": reasoning_en},
        "guidance": {"te": guidance_te or [], "en": guidance_en or []},
        "dataset_match": dataset_match,
    }


def analyze_phone(phone: str) -> dict:
    """Inspect phone number against the real SQLite fraud_registry dataset + format checks."""
    raw = (phone or "").strip()
    if not raw:
        return _pack(
            "phone",
            "",
            "insufficient_information",
            ["ఫోన్ నంబర్ ఇవ్వబడలేదు."],
            ["No phone number was provided."],
            "తనిఖీ చేయడానికి ఫోన్ నంబర్ అవసరం.",
            "Provide a phone number to run dataset & format checks.",
        )

    compact = re.sub(r"[\s\-()]", "", raw)
    digits = re.sub(r"\D", "", compact)
    evidence_te: list[str] = []
    evidence_en: list[str] = []
    suspicious = False
    strong = False

    if not digits:
        return _pack(
            "phone",
            raw,
            "insufficient_information",
            ["సరైన అంకెలు కనిపించలేదు."],
            ["No valid digits found in input."],
            "నంబర్ ఫార్మాట్ తనిఖీ చేయడానికి సరైన ఫోన్ నంబర్ ఇవ్వండి.",
            "Enter digits of the phone number to analyze.",
        )

    # 1. REAL SQLite dataset lookup (official allowlist + imported/sample fraud records)
    db_match = lookup_phone_dataset(raw)
    if db_match:
        src = db_match.get("source", "local_dataset")
        if db_match.get("status") == "official":
            evidence_te.append(f"ధృవీకరించిన అధికారిక హెల్ప్‌లైన్ ({db_match.get('category')}).")
            evidence_en.append(f"Matches verified official helpline ({db_match.get('category')}).")
            return _pack(
                "phone",
                raw,
                "official_match",
                evidence_te,
                evidence_en,
                "ఇది అధికారిక ప్రభుత్వ హెల్ప్‌లైన్ నంబర్. అయితే ఇన్కమింగ్ కాల్స్ స్పూఫ్ చేయవచ్చు కాబట్టి మీరే డయల్ చేయడం సురక్షితం.",
                "This matches an official verified helpline. Remember: incoming caller IDs can be spoofed, so dialing it yourself is always safest.",
                is_preliminary=False,
                verification_source=f"SQLite Registry ({src})",
                verification_source_te=f"SQLite డేటాసెట్ ({src})",
                dataset_match=db_match,
            )
        else:
            evidence_te.append(
                f"AlertMitra డేటాసెట్‌లో ఈ నంబర్ ఫ్లాగ్ చేయబడింది: {db_match.get('category')} (మూలం: {src})."
            )
            evidence_en.append(
                f"FLAGGED in local SQLite dataset: {db_match.get('category')} (source: {src}, reports: {db_match.get('report_count', 1)})."
            )
            if db_match.get("notes"):
                evidence_en.append(db_match["notes"])
                evidence_te.append(db_match["notes"])
            return _pack(
                "phone",
                raw,
                "known_warning_signals",
                evidence_te,
                evidence_en,
                "ఈ నంబర్ మన మోస డేటాసెట్‌లో నమోదు చేయబడింది! కాల్ కట్ చేసి, OTP/PIN/డబ్బు ఎప్పుడూ పంపవద్దు. అవసరమైతే Chakshu లేదా 1930 లో రిపోర్ట్ చేయండి.",
                "This number matched a flagged entry in our fraud dataset. Do NOT share OTP, PIN, or money. Hang up and verify/report via Chakshu or 1930.",
                is_preliminary=(src == "sample_test_dataset"),
                verification_source=f"SQLite Fraud Dataset ({src})",
                verification_source_te=f"SQLite మోస డేటాసెట్ ({src})",
                dataset_match=db_match,
            )

    # 2. Format & country-code consistency checks
    if compact.startswith("+91") or (len(digits) == 12 and digits.startswith("91")):
        local = digits[-10:]
        if len(local) == 10 and local[0] in "6789":
            evidence_te.append("ఇది సాధారణ భారతదేశ (+91) 10-అంకెల మొబైల్ నంబర్ ఫార్మాట్‌లో ఉంది.")
            evidence_en.append("Matches standard Indian (+91) 10-digit mobile number format.")
        else:
            suspicious = True
            evidence_te.append("భారతదేశ (+91) నంబర్‌గా ఉన్నా, సాధారణ మొబైల్ ఫార్మాట్‌కు సరిపోలడం లేదు.")
            evidence_en.append("Uses +91 prefix, but does not match standard Indian mobile format.")
    elif compact.startswith("+"):
        suspicious = True
        evidence_te.append("ఇది భారతదేశేతర అంతర్జాతీయ నంబర్ ప్రిఫిక్స్‌తో వస్తోంది.")
        evidence_en.append("Uses a non-Indian international country prefix.")
    elif len(digits) == 10 and digits[0] in "6789":
        evidence_te.append("ఇది 10-అంకెల భారతీయ మొబైల్ నంబర్ ఫార్మాట్‌లో ఉంది.")
        evidence_en.append("Matches 10-digit Indian mobile format.")
    elif digits.startswith(("140", "160")):
        evidence_te.append("140/160 ప్రిఫిక్స్ సాధారణంగా టెలిమార్కెటింగ్ / సర్వీస్ కాల్స్‌కు వాడతారు.")
        evidence_en.append("140/160 prefixes are commonly used for telemarketing or service calls in India.")
    elif len(digits) < 10 or len(digits) > 13:
        suspicious = True
        evidence_te.append(f"నంబర్ పొడవు అసాధారణంగా ఉంది ({len(digits)} అంకెలు).")
        evidence_en.append(f"Unusual digit length ({len(digits)} digits) — possible spoofed or VoIP formatting.")
    else:
        evidence_te.append(f"ల్యాండ్‌లైన్ లేదా ప్రత్యేక నంబర్ ఫార్మాట్ కావచ్చు ({len(digits)} అంకెలు).")
        evidence_en.append(f"May be a landline or non-mobile number format ({len(digits)} digits).")

    if re.search(r"(\d)\1{5,}", digits):
        suspicious = True
        evidence_te.append("ఒకే అంకె ఎక్కువసార్లు పునరావృతమైంది — అనుమానాస్పద నంబర్ ఫార్మాట్.")
        evidence_en.append("Contains long repeated digit sequences — unusual for standard subscriber numbers.")

    evidence_te.append("మన స్థానిక SQLite మోస డేటాసెట్‌లో ఈ నంబర్ నమోదు కాలేదు (అయినా కొత్త స్కామ్ నంబర్లు రోజువారీగా వస్తుంటాయి).")
    evidence_en.append("NOT found in our local SQLite fraud dataset (note: newly created scam numbers may not be listed yet).")

    if suspicious:
        outcome = "suspicious_indicators"
        reasoning_te = "డేటాసెట్‌లో లేకపోయినా నంబర్ ఫార్మాట్‌లో అనుమానాస్పద సంకేతాలు ఉన్నాయి. వ్యక్తిగత/అంతర్జాతీయ నంబర్ల నుండి బ్యాంక్ పేరుతో కాల్ వస్తే నమ్మకండి."
        reasoning_en = "Not in our dataset, but formatting looks unusual. Be cautious if the caller claims to be a bank or official."
    else:
        outcome = "no_fraud_record_found"
        reasoning_te = "ఈ నంబర్ మన మోస డేటాసెట్‌లో లేదు మరియు ఫార్మాట్ సాధారణంగా ఉంది. అయితే ఇది 100% సురక్షితమని హామీ ఇవ్వలేము — కాబట్టి కింది సాధారణ భద్రతా సూచనలను పాటించండి."
        reasoning_en = "This number is NOT listed in our fraud dataset and has normal formatting. While no database can guarantee 100% safety, follow the calm guidelines below."

    return _pack(
        "phone",
        raw,
        outcome,
        evidence_te,
        evidence_en,
        reasoning_te,
        reasoning_en,
        verification_source="Local SQLite Fraud Dataset + format check",
        verification_source_te="స్థానిక SQLite మోస డేటాసెట్ + ఫార్మాట్ తనిఖీ",
        guidance_te=NOT_FRAUD_GUIDANCE_TE if outcome == "no_fraud_record_found" else None,
        guidance_en=NOT_FRAUD_GUIDANCE_EN if outcome == "no_fraud_record_found" else None,
    )


def analyze_email(email: str, context_text: str = "") -> dict:
    """Inspect email syntax, sender domain patterns, free-mail impersonation & mismatches."""
    raw = (email or "").strip()
    if not raw:
        return _pack(
            "email",
            "",
            "insufficient_information",
            ["ఇమెయిల్ అడ్రస్ ఇవ్వబడలేదు."],
            ["No email address was provided."],
            "తనిఖీ చేయడానికి పంపినవారి ఇమెయిల్ అడ్రస్ ఇవ్వండి.",
            "Provide the sender email address to analyze domain patterns.",
        )

    if not re.match(r"^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$", raw):
        return _pack(
            "email",
            raw,
            "suspicious_indicators",
            ["ఇమెయిల్ అడ్రస్ ఫార్మాట్ సరిగా లేదు."],
            ["Email address syntax appears malformed or invalid."],
            "సరైన ఇమెయిల్ ఫార్మాట్ కాకపోవడం అనుమానాస్పద సంకేతం.",
            "Malformed sender addresses are suspicious and should not be trusted.",
        )

    local_part, domain = raw.lower().split("@", 1)
    combined_context = f"{raw} {context_text}".lower()
    evidence_te: list[str] = []
    evidence_en: list[str] = []
    suspicious = False
    strong = False

    evidence_te.append(f"పంపినవారి డొమైన్: {domain}")
    evidence_en.append(f"Sender domain extracted: {domain}")

    # Real SQLite dataset lookup for email address
    email_db = lookup_email_dataset(raw)
    if email_db and email_db.get("status") == "flagged":
        strong = True
        src = email_db.get("source", "local_dataset")
        evidence_te.append(f"మన మోస డేటాసెట్‌లో ఈ ఇమెయిల్ ఫ్లాగ్ చేయబడింది: {email_db.get('category')} (మూలం: {src}).")
        evidence_en.append(f"FLAGGED in SQLite fraud dataset: {email_db.get('category')} (source: {src}).")

    # Check risky TLDs
    if any(domain.endswith(tld) for tld in RISKY_TLDS):
        suspicious = True
        evidence_te.append("ఈ డొమైన్ తక్కువ విశ్వసనీయమైన/తరచుగా ఫిషింగ్‌లో వాడే ఎక్స్‌టెన్షన్‌తో ఉంది.")
        evidence_en.append("Uses a top-level domain extension frequently abused in phishing campaigns.")

    # Check hyphens/digits clutter in domain
    if domain.count("-") >= 2 or len(re.findall(r"\d", domain)) >= 3:
        suspicious = True
        evidence_te.append("డొమైన్‌లో ఎక్కువ హైఫన్‌లు లేదా అంకెలు ఉన్నాయి (నకిలీ లుక్-అలైక్ డొమైన్ సంకేతం).")
        evidence_en.append("Domain contains multiple hyphens or digits — common in look-alike phishing domains.")

    # Check official org impersonation via free email OR mismatched domain
    for org_keyword, expected_domain in OFFICIAL_ORG_TERMS:
        if org_keyword in combined_context:
            if domain in FREE_EMAIL_DOMAINS:
                strong = True
                evidence_te.append(
                    f"'{org_keyword.upper()}' పేరు ఉపయోగించినా, ఇది సాధారణ ఫ్రీ ఇమెయిల్ ({domain}) నుండి వచ్చింది — అధికారిక సంస్థలు సాధారణంగా తమ స్వంత డొమైన్ వాడతాయి."
                )
                evidence_en.append(
                    f"References '{org_keyword.upper()}' while sending from a free public email domain ({domain}) instead of '{expected_domain}'."
                )
            elif not _domain_matches(domain, expected_domain):
                strong = True
                evidence_te.append(
                    f"'{org_keyword.upper()}' గురించి ఉన్నా, డొమైన్ ({domain}) అధికారిక డొమైన్ ({expected_domain}) తో సరిపోలడం లేదు."
                )
                evidence_en.append(
                    f"Mentions '{org_keyword.upper()}', but sender domain '{domain}' does not match '{expected_domain}'."
                )
            else:
                evidence_te.append(f"డొమైన్ పేరు అధికారిక డొమైన్‌తో సరిపోలినా, హెడర్ స్పూఫింగ్ అవకాశం ఉన్నందున నేరుగా యాప్‌లో నిర్ధారించుకోండి.")
                evidence_en.append("Domain resembles the official domain, though email headers can still be spoofed — always verify inside the official app.")
            break

    # Suspicious urgency words in local-part
    if re.search(r"(kyc|verify|alert|blocked|refund|support|prize|lottery|security)", local_part):
        suspicious = True
        evidence_te.append("ఇమెయిల్ పేరులో 'KYC / verify / alert / prize / support' వంటి అత్యవసర పదాలు ఉన్నాయి.")
        evidence_en.append("Sender local-part uses urgency/support keywords (e.g., kyc, verify, alert, prize).")

    if strong:
        outcome = "known_warning_signals"
        reasoning_te = "సంస్థ పేరుకు మరియు పంపిన ఇమెయిల్ డొమైన్‌కు స్పష్టమైన తేడా కనిపిస్తోంది — ఇది ఫిషింగ్/నకిలీ ఇమెయిల్ అయ్యే బలమైన సంకేతం. లింక్‌లు లేదా అటాచ్‌మెంట్‌లను ఓపెన్ చేయకండి."
        reasoning_en = "Domain mismatch / free-mail impersonation signals were found. Do not click links, download attachments, or reply with personal details."
    elif suspicious:
        outcome = "suspicious_indicators"
        reasoning_te = "డొమైన్ ఫార్మాట్ లేదా పదాలలో అనుమానాస్పద సంకేతాలు ఉన్నాయి. అధికారిక వెబ్‌సైట్/యాప్‌లో నేరుగా తనిఖీ చేయండి."
        reasoning_en = "Suspicious sender patterns detected. Verify independently through the organization's official website or app."
    else:
        outcome = "insufficient_information"
        reasoning_te = "డొమైన్ నిర్మాణంలో పెద్ద అసాధారణత కనిపించలేదు, కానీ బాహ్య ఇమెయిల్ రిప్యుటేషన్ తనిఖీ అందుబాటులో లేదు — అయినా అనుమానాస్పద లింక్‌లను క్లిక్ చేయకండి."
        reasoning_en = "No obvious structural red flags found, but external email reputation databases are not connected. Still avoid clicking unexpected links."

    return _pack("email", raw, outcome, evidence_te, evidence_en, reasoning_te, reasoning_en)


async def analyze_url(url: str) -> dict:
    """Safely inspect URL structure + OPTIONAL real threat-intel APIs.

    CRITICAL SAFETY RULE: NEVER opens, fetches, or downloads the untrusted URL!
    """
    raw = (url or "").strip()
    if not raw:
        return _pack(
            "url",
            "",
            "insufficient_information",
            ["వెబ్‌సైట్ URL ఇవ్వబడలేదు."],
            ["No website URL was provided."],
            "తనిఖీ చేయడానికి అనుమానాస్పద URL ను టెక్స్ట్‌గా పేస్ట్ చేయండి (ఓపెన్ చేయకండి).",
            "Paste the suspicious URL as plain text (do NOT open it) to analyze safely.",
        )

    candidate = raw if re.match(r"^[a-zA-Z][a-zA-Z0-9+.-]*://", raw) else f"https://{raw}"
    parsed = urlparse(candidate)
    host = (parsed.hostname or "").lower()
    full_lower = candidate.lower()

    evidence_te: list[str] = []
    evidence_en: list[str] = []
    suspicious = False
    strong = False
    is_preliminary = True
    sources_used: list[str] = []

    if not host or "." not in host:
        return _pack(
            "url",
            raw,
            "suspicious_indicators",
            ["URL నిర్మాణం అసంపూర్తిగా లేదా అసాధారణంగా ఉంది."],
            ["URL host structure appears incomplete or malformed."],
            "అస్పష్టమైన లేదా అసంపూర్తి లింక్‌లను ఎప్పుడూ ఓపెన్ చేయకండి.",
            "Treat malformed or incomplete links as untrusted and do not open them.",
        )

    evidence_te.append(f"డొమైన్ హోస్ట్ (ఓపెన్ చేయకుండా తనిఖీ): {host}")
    evidence_en.append(f"Inspected host statically (never opened): {host}")

    # 0. Real SQLite dataset lookup for domain (official allowlist + flagged dataset!)
    domain_db = lookup_domain_dataset(host)
    if domain_db:
        src = domain_db.get("source", "local_dataset")
        if (
            domain_db.get("status") == "official"
            and "@" not in candidate
            and not raw.lower().startswith("http://")
            and not re.search(r"\.(apk|exe|zip)(\?|$)", full_lower)
        ):
            sources_used.append(f"SQLite Official Allowlist ({src})")
            evidence_te.append(f"ధృవీకరించిన అధికారిక డొమైన్ ({domain_db.get('category')}).")
            evidence_en.append(f"Matches verified official domain ({domain_db.get('category')}).")
            return _pack(
                "url",
                raw,
                "official_match",
                evidence_te,
                evidence_en,
                "ఇది ధృవీకరించిన అధికారిక వెబ్‌సైట్ డొమైన్. అయినా స్పెల్లింగ్ జాగ్రత్తగా చూసి బ్రౌజర్‌లో మీరే టైప్ చేసి తెరవడం అత్యంత సురక్షితం.",
                "Matches a verified official domain. Still verify exact spelling or type the official address directly in your browser.",
                is_preliminary=False,
                verification_source=f"SQLite Official Allowlist ({src})",
                verification_source_te=f"SQLite అధికారిక డొమైన్ లిస్ట్ ({src})",
                dataset_match=domain_db,
            )
        elif domain_db.get("status") == "flagged":
            strong = True
            is_preliminary = src == "sample_test_dataset"
            sources_used.append(f"SQLite Fraud Dataset ({src})")
            evidence_te.append(f"మోస డేటాసెట్‌లో ఫ్లాగ్ చేయబడిన డొమైన్: {domain_db.get('category')}.")
            evidence_en.append(f"FLAGGED in SQLite fraud dataset: {domain_db.get('category')} (source: {src}).")

    # 1. Static lexical checks (never connects to target site!)
    if raw.lower().startswith("http://"):
        suspicious = True
        evidence_te.append("ఈ లింక్ సురక్షితమైన HTTPS బదులు HTTP వాడుతోంది.")
        evidence_en.append("Uses unencrypted HTTP instead of HTTPS.")

    try:
        ipaddress.ip_address(host)
        strong = True
        evidence_te.append("డొమైన్ పేరుకు బదులు నేరుగా IP అడ్రస్ ఉపయోగించారు — ఇది ఫిషింగ్‌లో బలమైన ప్రమాద సంకేతం.")
        evidence_en.append("Uses a raw IP address instead of a domain name — strong phishing indicator.")
    except ValueError:
        pass

    if host in URL_SHORTENERS:
        suspicious = True
        evidence_te.append(f"ఇది షార్టెండ్ లింక్ ({host}) — అసలు గమ్యం దాచబడి ఉంది.")
        evidence_en.append(f"Shortened URL service ({host}) hides the real destination website.")

    if "@" in candidate:
        strong = True
        evidence_te.append("URL లో '@' చిహ్నం ఉంది — అసలు డొమైన్‌ను దాచే ఫిషింగ్ ట్రిక్.")
        evidence_en.append("Contains '@' symbol in URL — classic trick to obscure the real host.")

    if host.startswith("xn--") or ".xn--" in host:
        suspicious = True
        evidence_te.append("ఈ డొమైన్ Punycode (నకిలీ అక్షరాల) ఫార్మాట్‌లో ఉంది.")
        evidence_en.append("Uses punycode ('xn--') encoding — can mimic legitimate brand names.")

    if any(host.endswith(tld) for tld in RISKY_TLDS):
        suspicious = True
        evidence_te.append("ఈ డొమైన్ ఎక్స్‌టెన్షన్ తరచుగా ఫిషింగ్ వెబ్‌సైట్లలో కనిపిస్తుంది.")
        evidence_en.append("Uses a top-level domain extension commonly associated with phishing.")

    if host.count(".") >= 4 or host.count("-") >= 3:
        suspicious = True
        evidence_te.append("డొమైన్‌లో ఎక్కువ సబ్-డొమైన్‌లు లేదా హైఫన్‌లు ఉన్నాయి.")
        evidence_en.append("Excessive subdomains or hyphens in host name.")

    if re.search(r"\.(apk|exe|zip|scr)(\?|$)", full_lower):
        strong = True
        evidence_te.append("ఈ లింక్ నేరుగా యాప్/ఫైల్ (.apk/.exe/.zip) డౌన్‌లోడ్ చేసేలా ఉంది — తీవ్ర ప్రమాదం!")
        evidence_en.append("URL appears to point to a downloadable executable/APK/archive — high malware risk.")

    if re.search(r"(kyc|verify|update|login|signin|reward|prize|electricity|bill|unlock|refund|sbi|hdfc|icici|paytm|phonepe)", full_lower):
        # Don't flag genuinely known official domains (strict exact/subdomain check)
        if not any(_domain_matches(host, d) for d in _OFFICIAL_URL_DOMAINS):
            suspicious = True
            evidence_te.append("అధికారిక డొమైన్ కాకుండానే బ్యాంక్/KYC/బహుమతి/లాగిన్ వంటి పదాలు URL లో ఉన్నాయి.")
            evidence_en.append("Contains banking/KYC/login/reward keywords on an unofficial domain.")

    # 2. OPTIONAL Real Threat Intelligence APIs run concurrently (never faked!)
    sb, vt = await asyncio.gather(
        check_url_safe_browsing(candidate),
        check_url_virustotal(candidate),
    )
    if sb.get("configured") and sb.get("checked"):
        is_preliminary = False
        sources_used.append("Google Safe Browsing")
        if sb.get("matched"):
            strong = True
            threats = ", ".join(sb.get("threats", []))
            evidence_te.append(f"Google Safe Browsing హెచ్చరిక దొరికింది: {threats}")
            evidence_en.append(f"Google Safe Browsing flagged this URL: {threats}")
        else:
            evidence_te.append("Google Safe Browsing లో ప్రస్తుతానికి తెలిసిన ఫ్లాగ్ లేదు (అయినా జాగ్రత్తగా ఉండండి).")
            evidence_en.append("Google Safe Browsing returned no current match (new phishing sites may not yet be listed).")

    if vt.get("configured") and vt.get("checked") and vt.get("found"):
        is_preliminary = False
        sources_used.append("VirusTotal")
        mal = vt.get("malicious", 0)
        susp = vt.get("suspicious", 0)
        if mal > 0:
            strong = True
            evidence_te.append(f"VirusTotal లో {mal} సెక్యూరిటీ ఇంజిన్‌లు దీనిని హానికరం అని గుర్తించాయి.")
            evidence_en.append(f"VirusTotal reports {mal} malicious detection(s) (and {susp} suspicious).")
        elif susp > 0:
            suspicious = True
            evidence_te.append(f"VirusTotal లో {susp} సెక్యూరిటీ ఇంజిన్‌లు అనుమానాస్పదంగా గుర్తించాయి.")
            evidence_en.append(f"VirusTotal reports {susp} suspicious flag(s).")
        else:
            evidence_te.append("VirusTotal పాత రిపోర్ట్‌లో హానికర ఫ్లాగ్‌లు లేవు (అయినా కొత్త లింక్‌లను నమ్మకండి).")
            evidence_en.append("Existing VirusTotal report shows 0 malicious detections.")

    if strong:
        outcome = "known_warning_signals"
        reasoning_te = "ఈ లింక్‌లో బలమైన ప్రమాద/ఫిషింగ్ సంకేతాలు కనిపించాయి. దీన్ని ఎప్పుడూ ఓపెన్ చేయవద్దు లేదా ఎలాంటి యాప్ డౌన్‌లోడ్ చేయవద్దు."
        reasoning_en = "Strong phishing/malware warning signals were found. Do NOT open this link or download any file."
    elif suspicious:
        outcome = "suspicious_indicators"
        reasoning_te = "ఈ URL నిర్మాణంలో అనుమానాస్పద సంకేతాలు ఉన్నాయి. SMS/WhatsApp లింక్ కాకుండా అధికారిక యాప్ లేదా వెబ్‌సైట్‌ను నేరుగా తెరిచి చెక్ చేయండి."
        reasoning_en = "Suspicious URL patterns detected. Open the official provider app/website directly instead of trusting this link."
    else:
        outcome = "insufficient_information"
        reasoning_te = "సాధారణ నిర్మాణ పరీక్షలో పెద్ద తప్పు కనిపించలేదు, కానీ తెలియని లింక్ సురక్షితమని హామీ ఇవ్వలేము. అధికారిక యాప్‌లోనే నిర్ధారించుకోండి."
        reasoning_en = "No obvious static red flags found, but that does NOT guarantee safety — newly created phishing links can look normal."

    if sources_used:
        src_en = f"Verified threat intel ({', '.join(sources_used)}) + static URL inspection"
        src_te = f"ధృవీకరించిన థ్రెట్ ఇంటెల్ ({', '.join(sources_used)}) + స్థిర URL పరిశీలన"
    else:
        src_en = "Static URL structure check — preliminary assessment (no threat-intel API key configured)"
        src_te = "స్థిర URL నిర్మాణ పరిశీలన — ప్రాథమిక అంచనా (బాహ్య థ్రెట్-ఇంటెల్ కీ లేదు)"

    return _pack(
        "url",
        raw,
        outcome,
        evidence_te,
        evidence_en,
        reasoning_te,
        reasoning_en,
        is_preliminary=is_preliminary,
        verification_source=src_en,
        verification_source_te=src_te,
    )


def analyze_message(message_text: str, scammer_questions: str = "") -> dict:
    """Analyze SMS, WhatsApp, email body, or caller's questions for scam patterns."""
    combined = f"{message_text or ''}\n{scammer_questions or ''}".strip()
    if not combined:
        return _pack(
            "message",
            "",
            "insufficient_information",
            ["మెసేజ్ లేదా ప్రశ్నల వివరాలు ఇవ్వబడలేదు."],
            ["No message content or scammer questions were provided."],
            "విశ్లేషించడానికి మెసేజ్ లేదా కాల్‌లో వారు చెప్పిన వివరాలను ఇవ్వండి.",
            "Provide the SMS, WhatsApp, email content, or what the caller asked.",
        )

    evidence_te: list[str] = []
    evidence_en: list[str] = []
    strong = False
    suspicious = False

    for severity, regex, te_msg, en_msg in _MESSAGE_PATTERNS:
        if regex.search(combined):
            if severity == "strong":
                strong = True
            else:
                suspicious = True
            evidence_te.append(te_msg)
            evidence_en.append(en_msg)

    # Optional offline 3-class ML text-risk signal (NEVER treats promotional_or_spam as fraud!)
    ml_pred = predict_text_risk(combined)
    if ml_pred.get("available"):
        ml_label = ml_pred["label"]
        ml_pct = int(round(ml_pred["confidence"] * 100))
        if ml_label == "fraud_risk" and ml_pred["confidence"] >= 0.65:
            suspicious = True
            evidence_te.append(
                f"ఆఫ్‌లైన్ ML టెక్స్ట్ మోడల్ అంచనా: 'fraud_risk' ({ml_pct}% — ప్రాథమిక టెక్స్ట్ సంకేతం మాత్రమే, ఫోన్ నంబర్/వెబ్‌సైట్ నిర్ధారణ కాదు)."
            )
            evidence_en.append(
                f"Offline ML text model estimate: 'fraud_risk' ({ml_pct}% — text pattern signal only, NOT proof about a phone number or website)."
            )
        elif ml_label == "promotional_or_spam":
            evidence_te.append(
                f"ఆఫ్‌లైన్ ML టెక్స్ట్ మోడల్ అంచనా: 'promotional_or_spam' ({ml_pct}% — ప్రచార మెసేజ్ కావచ్చు, ఆర్థిక మోసం అని దీని అర్థం కాదు)."
            )
            evidence_en.append(
                f"Offline ML text model estimate: 'promotional_or_spam' ({ml_pct}% — likely marketing/promo spam, NOT assumed to be financial fraud)."
            )
        elif ml_label == "safe_or_normal":
            evidence_te.append(
                f"ఆఫ్‌లైన్ ML టెక్స్ట్ మోడల్ అంచనా: 'safe_or_normal' ({ml_pct}% — ప్రాథమిక అంచనా మాత్రమే)."
            )
            evidence_en.append(
                f"Offline ML text model estimate: 'safe_or_normal' ({ml_pct}% — preliminary estimate only)."
            )

    if strong:
        outcome = "known_warning_signals"
        reasoning_te = "ఈ మెసేజ్/ప్రశ్నలలో తీవ్ర ప్రమాదకరమైన మోస సంకేతాలు ఉన్నాయి. ఎప్పుడూ OTP/PIN చెప్పకండి, యాప్ ఇన్‌స్టాల్ చేయకండి, డబ్బు పంపకండి."
        reasoning_en = "High-risk scam indicators were found in the message/questions. Never share credentials, install remote apps, or transfer money."
    elif suspicious:
        outcome = "suspicious_indicators"
        reasoning_te = "ఇందులో సాధారణ ఫిషింగ్/మోస మెసేజ్‌ల సంకేతాలు కనిపిస్తున్నాయి. లింక్ నొక్కకుండా అధికారిక యాప్ ద్వారానే తనిఖీ చేయండి."
        reasoning_en = "Common phishing/scam patterns were detected. Verify directly via official channels instead of following the message."
    else:
        outcome = "insufficient_information"
        evidence_te.append("స్పష్టమైన మోస పదాలు కనిపించలేదు, కానీ ఇది సురక్షితమని హామీ ఇవ్వలేము.")
        evidence_en.append("No classic scam keywords matched, though absence of keywords does NOT prove legitimacy.")
        reasoning_te = "మరిన్ని వివరాలు ఉంటేనే స్పష్టంగా చెప్పగలము. అనుమానం ఉంటే నేరుగా అధికారిక సంస్థను సంప్రదించండి."
        reasoning_en = "Insufficient indicators in the text alone. Always stay cautious and verify directly with the organization."

    return _pack(
        "message",
        combined[:240],
        outcome,
        evidence_te,
        evidence_en,
        reasoning_te,
        reasoning_en,
    )


async def analyze_all_indicators(
    phone: str = "",
    email: str = "",
    url: str = "",
    message_text: str = "",
    scammer_questions: str = "",
) -> dict:
    """Run all relevant scam-indicator analyzers and compute an explainable overall result."""
    results = []
    if phone.strip():
        results.append(analyze_phone(phone))
    if email.strip():
        results.append(analyze_email(email, context_text=f"{message_text} {scammer_questions}"))
    if url.strip():
        results.append(await analyze_url(url))
    if message_text.strip() or scammer_questions.strip():
        results.append(analyze_message(message_text, scammer_questions))

    if not results:
        return {
            "overall_outcome": "insufficient_information",
            "overall_label": OUTCOME_LABELS["insufficient_information"],
            "overall_summary": {
                "te": "విశ్లేషించడానికి కనీసం ఒక ఫోన్ నంబర్, ఇమెయిల్, URL లేదా మెసేజ్‌ను నమోదు చేయండి.",
                "en": "Provide at least one phone number, email, URL, or message to analyze.",
            },
            "any_verified_source": False,
            "indicators": [],
        }

    outcomes = {r["outcome"] for r in results}
    if "known_warning_signals" in outcomes:
        overall_outcome = "known_warning_signals"
    elif "suspicious_indicators" in outcomes:
        overall_outcome = "suspicious_indicators"
    elif "no_fraud_record_found" in outcomes:
        overall_outcome = "no_fraud_record_found"
    elif "insufficient_information" in outcomes:
        overall_outcome = "insufficient_information"
    else:
        overall_outcome = "official_match"
    any_verified = any(not r["is_preliminary"] for r in results)

    summary_map = {
        "known_warning_signals": {
            "te": "ఒకటి లేదా అంతకంటే ఎక్కువ అంశాలలో బలమైన మోస హెచ్చరిక సంకేతాలు కనిపించాయి. ఎలాంటి రహస్య వివరాలు చెప్పవద్దు లేదా లింక్‌లను ఓపెన్ చేయవద్దు.",
            "en": "Known warning signals were found in one or more submitted indicators. Do NOT share secrets, click links, or transfer money.",
        },
        "suspicious_indicators": {
            "te": "అనుమానాస్పద సంకేతాలు కనిపించాయి. తొందరపడకుండా అధికారిక యాప్ లేదా నంబర్ ద్వారానే నిర్ధారించుకోండి.",
            "en": "Suspicious indicators were found. Pause and verify independently through official channels.",
        },
        "official_match": {
            "te": "మీరు ఇచ్చిన వివరాలు అధికారిక డొమైన్ / హెల్ప్‌లైన్‌తో సరిపోలాయి — అయినా OTP/PIN ఎవరికీ చెప్పకండి.",
            "en": "Your indicator matched a verified official domain or helpline — still never share OTP/PIN over calls or links.",
        },
        "no_fraud_record_found": {
            "te": "ఇది మన మోస డేటాసెట్‌లో నమోదు కాలేదు మరియు పెద్ద ఫార్మాట్ ప్రమాద సంకేతాలు లేవు — అయినా అప్రమత్తంగా ఉండి సాధారణ భద్రతా నియమాలు పాటించండి.",
            "en": "NOT found in our fraud dataset with no obvious format red flags — still stay cautious and follow the calm guidelines shown below.",
        },
        "insufficient_information": {
            "te": "ఇచ్చిన వివరాల ఆధారంగా నిర్ధారించడానికి తగిన సమాచారం లేదు — అయినా అప్రమత్తంగా ఉండండి.",
            "en": "Insufficient information to determine risk reliably — stay cautious and verify through official channels.",
        },
    }

    return {
        "overall_outcome": overall_outcome,
        "overall_label": OUTCOME_LABELS[overall_outcome],
        "overall_summary": summary_map[overall_outcome],
        "any_verified_source": any_verified,
        "indicators": results,
    }
