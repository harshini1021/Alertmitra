import re
from typing import Any
from app.agents.safety import detect_sensitive_text, redact_sensitive_text, OFFICIAL_DISCLAIMER
from app.agents.indicator_agent import analyze_all_indicators
from app.agents.action_agent import generate_personalized_actions
from app.services.llm_service import generate_llm_explanation

# All 12 official cybercrime categories supported by AlertMitra AI
CATEGORIES: dict[str, dict[str, Any]] = {
    "banking_impersonation": {
        "label": {"te": "బ్యాంక్ ఉద్యోగి వేషధారణ మోసం", "en": "Banking Impersonation"},
        "patterns": [r"bank.*(employee|officer|manager|staff)", r"from.*bank", r"account.*block", r"బ్యాంక్.*అధికారి", r"బ్యాంక్.*ఉద్యోగి", r"బ్యాంక్.*ఫోన్"],
        "base_urgency": "high",
    },
    "otp_fraud": {
        "label": {"te": "OTP / రహస్య కోడ్ మోసం", "en": "OTP Fraud"},
        "patterns": [r"\botp\b", r"verification code", r"one time password", r"ఓటీపీ", r"కోడ్ చెప్ప"],
        "base_urgency": "high",
    },
    "upi_fraud": {
        "label": {"te": "UPI / ఫోన్‌పే / జీపే మోసం", "en": "UPI Fraud"},
        "patterns": [r"\bupi\b", r"phonepe", r"gpay", r"google pay", r"paytm", r"bhim", r"qr code", r"collect request", r"ఫోన్‌పే", r"జీపే", r"పేటీఎం"],
        "base_urgency": "high",
    },
    "phishing": {
        "label": {"te": "ఫిషింగ్ (నకిలీ లింక్ / ఇమెయిల్ మోసం)", "en": "Phishing"},
        "patterns": [r"https?://", r"bit\.ly", r"tinyurl", r"\burl\b", r"fake site", r"login link", r"లింక్", r"వెబ్‌సైట్", r"క్లిక్"],
        "base_urgency": "medium",
    },
    "fake_kyc": {
        "label": {"te": "నకిలీ KYC అప్‌డేట్ మోసం", "en": "Fake KYC"},
        "patterns": [r"\bkyc\b", r"pan update", r"aadhaar update", r"re-kyc", r"కేవైసీ"],
        "base_urgency": "medium",
    },
    "fake_customer_support": {
        "label": {"te": "నకిలీ కస్టమర్ కేర్ మోసం", "en": "Fake Customer Support"},
        "patterns": [r"customer care", r"customer support", r"helpline number", r"toll free", r"refund number", r"anydesk", r"teamviewer", r"కస్టమర్ కేర్"],
        "base_urgency": "high",
    },
    "investment_scam": {
        "label": {"te": "పెట్టుబడి / ట్రేడింగ్ మోసం", "en": "Investment Scam"},
        "patterns": [r"investment", r"trading", r"crypto", r"stock tip", r"double money", r"guaranteed return", r"పెట్టుబడి", r"ట్రేడింగ్", r"క్రిప్టో"],
        "base_urgency": "medium",
    },
    "job_scam": {
        "label": {"te": "నకిలీ ఉద్యోగం / టాస్క్ మోసం", "en": "Job Scam"},
        "patterns": [r"part time", r"job offer", r"work from home", r"telegram task", r"rating task", r"registration fee", r"ఉద్యోగం", r"టెలిగ్రామ్", r"పార్ట్ టైమ్"],
        "base_urgency": "medium",
    },
    "government_impersonation": {
        "label": {"te": "ప్రభుత్వ / పోలీస్ అధికారి వేషధారణ మోసం", "en": "Government Impersonation"},
        "patterns": [r"police", r"\bcbi\b", r"\bed\b", r"customs", r"digital arrest", r"courier.*drugs", r"fedex", r"warrant", r"income tax", r"పోలీస్", r"డిజిటల్ అరెస్ట్", r"కొరియర్"],
        "base_urgency": "high",
    },
    "electricity_bill_scam": {
        "label": {"te": "కరెంట్ బిల్లు / డిస్కనెక్షన్ మోసం", "en": "Electricity Bill Scam"},
        "patterns": [r"electricity", r"power cut", r"power bill", r"eb bill", r"meter disconnect", r"current cut", r"కరెంట్", r"విద్యుత్"],
        "base_urgency": "medium",
    },
    "social_media_fraud": {
        "label": {"te": "సోషల్ మీడియా / ఖాతా హ్యాక్ మోసం", "en": "Social Media Fraud"},
        "patterns": [r"instagram", r"facebook", r"whatsapp hacked", r"hacked account", r"fake profile", r"asking friends money", r"హ్యాక్", r"ఇన్‌స్టాగ్రామ్", r"ఫేస్‌బుక్"],
        "base_urgency": "high",
    },
    "other_cybercrime": {
        "label": {"te": "ఇతర సైబర్ నేరం / డిజిటల్ భద్రతా సమస్య", "en": "Other Cybercrime"},
        "patterns": [],
        "base_urgency": "low",
    },
}


_COMPILED_CATEGORY_PATTERNS: dict[str, list[re.Pattern[str]]] = {
    cat_id: [re.compile(pat, re.IGNORECASE) for pat in meta["patterns"]]
    for cat_id, meta in CATEGORIES.items()
}
_MONEY_LOSS_RE = re.compile(
    r"debited|deducted|withdrawn|money lost|money gone|transferred without|lost rs|₹\s*[1-9]|కట్ అయ్య|కట్ అయి|డబ్బు పోయింది",
    re.IGNORECASE,
)
_SHARED_CREDS_RE = re.compile(
    r"shared.*(otp|pin|password|cvv)|gave.*(otp|pin|password)|told.*otp|entered.*(otp|pin|password)|చెప్పేశాను|ఇచ్చేశాను|షేర్ చేశాను",
    re.IGNORECASE,
)
_INSTALLED_APP_RE = re.compile(
    r"installed.*(anydesk|teamviewer|apk|app)|downloaded.*apk|ఇన్‌స్టాల్ చేశాను",
    re.IGNORECASE,
)
_ASKED_CREDS_RE = re.compile(r"\botp\b|\bpin\b|password|cvv|ఓటీపీ|పాస్‌వర్డ్", re.IGNORECASE)
_UPI_RE = re.compile(r"upi|phonepe|gpay|paytm", re.IGNORECASE)


def _has_money_loss(text: str, facts: dict, details: dict) -> bool:
    if facts.get("lost_money") == "yes":
        return True
    raw_loss = str(details.get("financial_loss_amount") or "").strip()
    digits = re.sub(r"[^\d.]", "", raw_loss)
    if digits:
        try:
            if float(digits) > 0:
                return True
        except ValueError:
            pass
    return bool(_MONEY_LOSS_RE.search(text))


def _has_shared_creds(text: str, facts: dict) -> bool:
    if facts.get("shared_info") == "yes":
        return True
    return bool(_SHARED_CREDS_RE.search(text))


def _has_installed_app(text: str, facts: dict) -> bool:
    if facts.get("installed_app") == "installed":
        return True
    return bool(_INSTALLED_APP_RE.search(text))


async def assess_incident(
    description: str = "",
    interview_facts: dict | None = None,
    scam_details: dict | None = None,
    language: str = "te",
) -> dict:
    """Multi-step explainable incident analysis combining all available signals."""
    facts = interview_facts or {}
    details = scam_details or {}

    phone = str(details.get("suspected_phone") or facts.get("suspected_phone") or "").strip()
    email = str(details.get("suspected_email") or facts.get("email_sender") or "").strip()
    url = str(details.get("suspicious_url") or facts.get("link_url") or "").strip()
    msg_text = str(details.get("message_text") or description or "").strip()
    scammer_qs = str(details.get("scammer_questions") or facts.get("scammer_questions") or "").strip()
    channel = str(details.get("channel") or facts.get("channel") or "").strip()
    when = str(details.get("incident_when") or facts.get("incident_when") or "").strip()
    loss_amount = str(details.get("financial_loss_amount") or "").strip()
    utr = str(details.get("transaction_ref") or "").strip()
    actions_taken = str(details.get("actions_taken") or "").strip()

    combined = "\n".join(
        p for p in [description, msg_text, scammer_qs, url, email, str(facts.get("caller_claim") or "")] if p
    )

    # 1. Run dedicated Phase 4 scam indicator analysis
    indicator_report = await analyze_all_indicators(
        phone=phone,
        email=email,
        url=url,
        message_text=msg_text or description,
        scammer_questions=scammer_qs,
    )

    # 2. Score all 12 categories transparently (no black-box single score!)
    scored: list[tuple[str, int]] = []
    for cat_id, compiled_pats in _COMPILED_CATEGORY_PATTERNS.items():
        if cat_id == "other_cybercrime":
            continue
        score = sum(1 for pat in compiled_pats if pat.search(combined))
        if cat_id == "phishing" and (url or email):
            score += 1
        if cat_id == "otp_fraud" and facts.get("asked_credentials") == "yes":
            score += 1
        if cat_id == "upi_fraud" and _UPI_RE.search(combined):
            score += 1
        if score > 0:
            scored.append((cat_id, score))

    scored.sort(key=lambda pair: pair[1], reverse=True)
    primary_id = scored[0][0] if scored else "other_cybercrime"
    secondary_ids = [cid for cid, _ in scored[1:3]]

    # 3. Extract behavioral flags
    has_loss = _has_money_loss(combined, facts, details)
    shared_creds = _has_shared_creds(combined, facts)
    installed_app = _has_installed_app(combined, facts)
    asked_creds = facts.get("asked_credentials") == "yes" or bool(
        _ASKED_CREDS_RE.search(combined)
    )
    sensitive_detected = detect_sensitive_text(combined)

    # 4. Compute urgency from MULTIPLE explicit factors
    factors_te: list[str] = []
    factors_en: list[str] = []
    warning_te: list[str] = []
    warning_en: list[str] = []

    if has_loss:
        urgency = "high"
        urgency_reason_te = "ఆర్థిక నష్టం / డబ్బు కట్ అయిన సంకేతం ఉన్నందున ఇది అత్యవసర పరిస్థితి."
        urgency_reason_en = "Marked HIGH urgency because financial loss or unauthorized debit was reported."
        factors_te.append("డబ్బు నష్టం లేదా అనధికార లావాదేవీ జరిగింది.")
        factors_en.append("Financial loss or unauthorized debit reported.")
    elif shared_creds or installed_app:
        urgency = "high"
        urgency_reason_te = "OTP/PIN షేర్ చేయడం లేదా రిమోట్ యాప్ ఇన్‌స్టాల్ చేయడం వల్ల తక్షణ ఖాతా భద్రత ప్రమాదం ఉంది."
        urgency_reason_en = "Marked HIGH urgency because credentials were shared or a remote-access app was installed."
        if shared_creds:
            factors_te.append("రహస్య వివరాలు (OTP/PIN/పాస్‌వర్డ్) షేర్ చేసినట్లు చెప్పారు.")
            factors_en.append("User indicated credentials (OTP/PIN/password) may have been shared.")
        if installed_app:
            factors_te.append("అనుమానాస్పద రిమోట్ యాప్/APK ఇన్‌స్టాల్ అయినట్లు చెప్పారు.")
            factors_en.append("Remote-access app or APK appears to have been installed.")
    elif indicator_report["overall_outcome"] == "known_warning_signals" or CATEGORIES[primary_id]["base_urgency"] == "high":
        urgency = "high"
        urgency_reason_te = "బలమైన హెచ్చరిక సంకేతాలు లేదా అధిక ప్రమాదం ఉన్న వర్గం గుర్తించబడింది."
        urgency_reason_en = "Marked HIGH urgency due to known warning signals or a high-risk impersonation category."
    elif indicator_report["overall_outcome"] == "suspicious_indicators" or primary_id != "other_cybercrime":
        urgency = "medium"
        urgency_reason_te = "అనుమానాస్పద సంకేతాలు ఉన్నాయి — తొందరపడకుండా ముందు అధికారికంగా తనిఖీ చేయండి."
        urgency_reason_en = "Marked MEDIUM urgency — suspicious indicators present; verify officially before acting."
    else:
        urgency = "low"
        urgency_reason_te = "ఇంకా తీవ్ర ప్రమాద సంకేతాలు నిర్ధారించబడలేదు — అయినా అప్రమత్తంగా ఉండండి."
        urgency_reason_en = "Marked LOW urgency due to limited risk signals so far — remain cautious."

    if asked_creds:
        factors_te.append("కాల్ లేదా మెసేజ్‌లో OTP/PIN/పాస్‌వర్డ్ అడిగిన సంకేతం ఉంది.")
        factors_en.append("Request for OTP, PIN, or password detected.")
    if indicator_report["indicators"]:
        factors_te.append(
            f"{len(indicator_report['indicators'])} అనుమానాస్పద అంశాలను (ఫోన్/ఇమెయిల్/URL/మెసేజ్) విశ్లేషించాము: {indicator_report['overall_label']['te']}."
        )
        factors_en.append(
            f"Analyzed {len(indicator_report['indicators'])} indicator(s): {indicator_report['overall_label']['en']}."
        )
        for ind in indicator_report["indicators"]:
            for ev in ind["evidence"]["te"][:2]:
                if ev not in warning_te:
                    warning_te.append(ev)
            for ev in ind["evidence"]["en"][:2]:
                if ev not in warning_en:
                    warning_en.append(ev)
    if channel:
        factors_te.append(f"సంప్రదించిన మార్గం: {channel}")
        factors_en.append(f"Reported contact channel: {channel}")

    # 5. Evidence available vs Missing information (vital for official reporting!)
    evidence_te: list[str] = []
    evidence_en: list[str] = []
    missing_te: list[str] = []
    missing_en: list[str] = []

    if phone:
        evidence_te.append(f"అనుమానాస్పద ఫోన్ నంబర్: {phone}")
        evidence_en.append(f"Suspected phone number recorded ({phone})")
    elif channel in ("call", "sms", "whatsapp"):
        missing_te.append("అనుమానాస్పద ఫోన్ నంబర్ (ఫిర్యాదుకు ఉపయోగపడుతుంది)")
        missing_en.append("Suspected caller/sender phone number")

    if email:
        evidence_te.append(f"అనుమానాస్పద ఇమెయిల్: {email}")
        evidence_en.append(f"Suspected sender email recorded ({email})")
    elif channel == "email":
        missing_te.append("పంపినవారి ఇమెయిల్ అడ్రస్")
        missing_en.append("Sender email address")

    if url:
        evidence_te.append("అనుమానాస్పద వెబ్‌సైట్ URL (ఓపెన్ చేయకుండా సేవ్ చేశారు)")
        evidence_en.append("Suspicious URL recorded as plain text (never opened)")

    if msg_text:
        evidence_te.append("మెసేజ్ / సంఘటన వివరణ")
        evidence_en.append("Message content / incident description")
    else:
        missing_te.append("వచ్చిన మెసేజ్ లేదా కాల్‌లో వారు చెప్పిన వివరాలు")
        missing_en.append("Exact message content or summary of what was said")

    if when:
        evidence_te.append(f"సంఘటన సమయం: {when}")
        evidence_en.append(f"Incident date/time ({when})")
    else:
        missing_te.append("సంఘటన జరిగిన తేదీ మరియు సమయం")
        missing_en.append("Date and approximate time of the incident")

    if has_loss:
        if loss_amount:
            evidence_te.append(f"నష్టపోయిన మొత్తం: ₹{loss_amount}")
            evidence_en.append(f"Reported loss amount: ₹{loss_amount}")
        else:
            missing_te.append("నష్టపోయిన ఖచ్చితమైన మొత్తం (₹)")
            missing_en.append("Exact financial loss amount (₹)")
        if utr:
            evidence_te.append("ట్రాన్సాక్షన్ రిఫరెన్స్ / UTR నంబర్")
            evidence_en.append("Transaction reference / UTR number")
        else:
            missing_te.append("UTR / ట్రాన్సాక్షన్ రిఫరెన్స్ నంబర్ (బ్యాంక్ స్టేట్‌మెంట్ నుండి)")
            missing_en.append("Transaction reference / UTR number (from bank SMS/app)")

    # 6. Personalized Actions & Recommended Portal (Module 4)
    action_plan = generate_personalized_actions(
        category_id=primary_id,
        has_loss=has_loss,
        shared_creds=shared_creds,
        installed_app=installed_app,
        channel=channel,
        has_url_or_msg=bool(url or msg_text),
    )

    # 7. Clear Bilingual Summary (optional live Gemini phrasing without inventing facts)
    default_summary = {
        "te": f"ఇది '{CATEGORIES[primary_id]['label']['te']}' గా కనిపిస్తోంది ({urgency.upper()} స్థాయి). {urgency_reason_te}",
        "en": f"This appears closest to '{CATEGORIES[primary_id]['label']['en']}' ({urgency.upper()} urgency). {urgency_reason_en}",
    }
    provider = "multi-factor-rule-engine"
    is_mock = True

    safe_context = redact_sensitive_text(combined[:600])
    if safe_context:
        llm_summary, llm_provider = await generate_llm_explanation(
            user_text=f"Category: {CATEGORIES[primary_id]['label']['en']}. Urgency: {urgency}. Details: {safe_context}",
            scenario_category=CATEGORIES[primary_id]["label"]["en"],
            language=language,
        )
        if llm_summary:
            default_summary[language] = llm_summary
            provider = llm_provider
            is_mock = False

    return {
        "category_id": primary_id,
        "category_label": CATEGORIES[primary_id]["label"],
        "secondary_categories": [
            {"id": sid, "label": CATEGORIES[sid]["label"]} for sid in secondary_ids
        ],
        "urgency": urgency,
        "urgency_reason": {"te": urgency_reason_te, "en": urgency_reason_en},
        "summary": default_summary,
        "provider": provider,
        "is_mock": is_mock,
        "sensitive_warning": sensitive_detected,
        "flags": {
            "has_money_loss": has_loss,
            "shared_credentials": shared_creds,
            "installed_remote_app": installed_app,
            "asked_credentials": asked_creds,
        },
        "factors_considered": {"te": factors_te, "en": factors_en},
        "warning_signals": {"te": warning_te[:6], "en": warning_en[:6]},
        "evidence_available": {"te": evidence_te, "en": evidence_en},
        "missing_information": {"te": missing_te, "en": missing_en},
        "indicator_analysis": indicator_report,
        "recommended_actions": action_plan["actions"],
        "recommended_portal": action_plan["recommended_portal"],
        "disclaimer": OFFICIAL_DISCLAIMER,
    }
