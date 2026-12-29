import re
from datetime import datetime, timezone
from typing import Any


_SECRET_ASSIGN_RE = re.compile(
    r"\b(otp|upi\s*pin|atm\s*pin|pin|cvv|password|passcode)\s*(?:is|:|=|-)\s*\S+",
    re.IGNORECASE,
)
_SECRET_NUMERIC_RE = re.compile(
    r"\b(otp|upi\s*pin|atm\s*pin|pin|cvv|passcode)\s+\d{3,8}\b",
    re.IGNORECASE,
)
_REMOTE_CODE_RE = re.compile(
    r"\b(anydesk|teamviewer|quicksupport)\s*[:=-]?\s*[\d\s-]{6,15}",
    re.IGNORECASE,
)
_CARD_NUM_RE = re.compile(r"(?<!\d)(?:\d[\s-]?){13,16}(?!\d)")


def _scrub_auth_secrets(text: str) -> str:
    """Remove OTPs, PINs, passwords, CVVs, or remote-access codes from complaint text.

    Preserves legitimate prose (e.g., "asked for OTP and I refused") and details
    needed by the citizen when filing their OWN official complaint.
    """
    if not text:
        return ""
    cleaned = text.strip()
    cleaned = _SECRET_ASSIGN_RE.sub(r"\1 [REMOVED_FOR_SAFETY]", cleaned)
    cleaned = _SECRET_NUMERIC_RE.sub(r"\1 [REMOVED_FOR_SAFETY]", cleaned)
    cleaned = _REMOTE_CODE_RE.sub(r"\1 [CODE_REMOVED]", cleaned)
    cleaned = _CARD_NUM_RE.sub("[CARD_NUMBER_REMOVED]", cleaned)
    return cleaned.strip()


def _val(raw: Any, fallback_en: str = "Not provided", fallback_te: str = "అందించబడలేదు") -> tuple[str, str]:
    s = _scrub_auth_secrets(str(raw or ""))
    if not s:
        return fallback_en, fallback_te
    return s, s


def build_complaint_draft(
    scam_details: dict | None = None,
    interview_facts: dict | None = None,
    incident_assessment: dict | None = None,
    completed_actions: list[str] | None = None,
    description: str = "",
) -> dict[str, Any]:
    """Generate editable Telugu & English formal complaint drafts without inventing facts."""
    details = scam_details or {}
    facts = interview_facts or {}
    assess = incident_assessment or {}
    actions_done_list = [a.strip() for a in (completed_actions or []) if a and a.strip()]

    generated_at = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    when_en, when_te = _val(details.get("incident_when") or facts.get("incident_when"))
    cat_label = assess.get("category_label") or {
        "te": "అనుమానాస్పద డిజిటల్ మోసం / సైబర్ భద్రతా సంఘటన",
        "en": "Suspected Digital Fraud / Cybercrime Incident",
    }
    channel_en, channel_te = _val(details.get("channel") or facts.get("channel"))
    desc_en, desc_te = _val(details.get("message_text") or description)
    questions_en, questions_te = _val(
        details.get("scammer_questions") or facts.get("scammer_questions")
    )
    phone_en, phone_te = _val(details.get("suspected_phone") or facts.get("suspected_phone"))
    email_en, email_te = _val(details.get("suspected_email") or facts.get("email_sender"))
    url_en, url_te = _val(details.get("suspicious_url") or facts.get("link_url"))
    loss_raw = str(details.get("financial_loss_amount") or "").strip()
    loss_en = f"INR {loss_raw}" if loss_raw else "Not reported / Rs 0"
    loss_te = f"₹{loss_raw}" if loss_raw else "నమోదు కాలేదు / ₹0"
    utr_en, utr_te = _val(details.get("transaction_ref"))
    actions_taken_raw = details.get("actions_taken") or ""
    if actions_done_list:
        joined = "; ".join(actions_done_list)
        actions_taken_raw = f"{actions_taken_raw}; {joined}".strip("; ")
    actions_en, actions_te = _val(actions_taken_raw, "None yet", "ఇంకా ఏ చర్యలు నమోదు చేయలేదు")

    has_secret_removed = any(
        "[REMOVED_FOR_SAFETY]" in s or "[CODE_REMOVED]" in s or "[CARD_NUMBER_REMOVED]" in s
        for s in (desc_en, questions_en, actions_en)
    )

    # Evidence checklist tailored ONLY to the incident details
    evidence_en: list[str] = []
    evidence_te: list[str] = []
    if details.get("suspected_phone") or facts.get("suspected_phone") or channel_en.lower() in ("call", "sms", "whatsapp"):
        evidence_en.append("Screenshot of call log showing caller number, date, and duration")
        evidence_te.append("కాలర్ నంబర్, తేదీ మరియు సమయం కనిపించే కాల్ లాగ్ స్క్రీన్‌షాట్")
    if details.get("message_text") or channel_en.lower() in ("sms", "whatsapp", "email"):
        evidence_en.append("Unedited screenshot of the suspicious SMS, WhatsApp, or email message")
        evidence_te.append("అనుమానాస్పద SMS, WhatsApp లేదా ఇమెయిల్ మెసేజ్ యొక్క పూర్తి స్క్రీన్‌షాట్")
    if details.get("suspicious_url") or facts.get("link_url"):
        evidence_en.append("Plain-text copy/screenshot of the suspicious link (do NOT open it)")
        evidence_te.append("అనుమానాస్పద లింక్ స్క్రీన్‌షాట్ (ఆ లింక్‌ను ఓపెన్ చేయకండి)")
    if details.get("suspected_email") or facts.get("email_sender"):
        evidence_en.append("Full email screenshot including sender address and subject line")
        evidence_te.append("పంపినవారి ఇమెయిల్ అడ్రస్ మరియు సబ్జెక్ట్ కనిపించే పూర్తి స్క్రీన్‌షాట్")
    if loss_raw or facts.get("lost_money") == "yes":
        evidence_en.append("Bank / UPI transaction SMS and account statement showing exact debit & UTR")
        evidence_te.append("డబ్బు కటింగ్ మరియు UTR నంబర్ కనిపించే బ్యాంక్ / UPI స్టేట్‌మెంట్ మరియు SMS")
        evidence_en.append("Bank/UPI complaint ticket or reference ID (if already reported to bank)")
        evidence_te.append("బ్యాంక్ / UPI యాప్‌లో నమోదు చేసిన ఫిర్యాదు టికెట్ నంబర్ (ఉంటే)")
    evidence_en.append("Valid government photo ID (required only on the official portal — do NOT upload here)")
    evidence_te.append("మీ అధికారిక ఫోటో గుర్తింపు కార్డ్ (అధికారిక ప్రభుత్వ పోర్టల్‌లో మాత్రమే అవసరమైతే వాడండి)")

    # Formal English Complaint Draft (zero invented facts, zero auth secrets)
    draft_en = "\n".join([
        "To,",
        "The Cyber Crime Cell / Concerned Authority,",
        "Andhra Pradesh / National Cyber Crime Reporting Portal (cybercrime.gov.in)",
        "",
        f"Subject: Complaint regarding suspected {cat_label['en']}",
        "",
        "Respected Sir/Madam,",
        "",
        "I am submitting this complaint regarding a suspected cybercrime / digital fraud incident. Below are the factual details currently available with me:",
        "",
        f"- Draft Prepared On: {generated_at}",
        f"- Incident Date & Time: {when_en}",
        f"- Suspected Incident Type: {cat_label['en']}",
        f"- Contact Channel: {channel_en}",
        f"- Suspected Phone Number: {phone_en}",
        f"- Suspected Email Address: {email_en}",
        f"- Suspicious Website URL (not opened): {url_en}",
        f"- Financial Loss Amount: {loss_en}",
        f"- Transaction Reference / UTR (if applicable): {utr_en}",
        "",
        "Description / Message Received:",
        desc_en,
        "",
        "Questions / Requests Made by the Suspected Person:",
        questions_en,
        "",
        "Actions Already Taken:",
        actions_en,
        "",
        "Evidence I Have Kept Ready for Official Submission:",
        *[f"- {item}" for item in evidence_en],
        "",
        "I have NOT included any OTP, UPI PIN, ATM PIN, CVV, password, or remote-access codes in this draft.",
        "I kindly request that this incident be examined and appropriate action taken as per law.",
        "",
        "Yours sincerely,",
        "[Your Name — fill in on the official portal]",
        "[Your Mobile Number — fill in on the official portal]",
        "[District / City, Andhra Pradesh — fill in on the official portal]",
    ])

    # Formal Telugu Complaint Draft (simple, clear, respectful Telugu)
    draft_te = "\n".join([
        "గౌరవనీయులైన సైబర్ క్రైమ్ సెల్ అధికారులకు,",
        "ఆంధ్రప్రదేశ్ / నేషనల్ సైబర్ క్రైమ్ రిపోర్టింగ్ పోర్టల్ (cybercrime.gov.in)",
        "",
        f"విషయం: అనుమానాస్పద '{cat_label['te']}' పై ఫిర్యాదు.",
        "",
        "అయ్యా/అమ్మా,",
        "",
        "నాకు జరిగిన అనుమానాస్పద డిజిటల్ మోసం / సైబర్ నేరం గురించి ఈ ఫిర్యాదు నమోదు చేస్తున్నాను. ప్రస్తుతం నా వద్ద ఉన్న వాస్తవ వివరాలు కింద ఇచ్చాను:",
        "",
        f"- సారాంశం సిద్ధం చేసిన సమయం: {generated_at}",
        f"- సంఘటన తేదీ & సమయం: {when_te}",
        f"- అనుమానాస్పద మోస రకం: {cat_label['te']}",
        f"- సంప్రదించిన మార్గం (Channel): {channel_te}",
        f"- అనుమానాస్పద ఫోన్ నంబర్: {phone_te}",
        f"- అనుమానాస్పద ఇమెయిల్ అడ్రస్: {email_te}",
        f"- అనుమానాస్పద వెబ్‌సైట్ URL (ఓపెన్ చేయలేదు): {url_te}",
        f"- నష్టపోయిన మొత్తం: {loss_te}",
        f"- ట్రాన్సాక్షన్ రిఫరెన్స్ / UTR (వర్తిస్తే): {utr_te}",
        "",
        "జరిగిన విషయం / వచ్చిన మెసేజ్ వివరాలు:",
        desc_te,
        "",
        "ఆ వ్యక్తి అడిగిన ప్రశ్నలు / చెప్పిన విషయాలు:",
        questions_te,
        "",
        "ఇప్పటివరకు నేను తీసుకున్న చర్యలు:",
        actions_te,
        "",
        "అధికారిక ఫిర్యాదు కోసం నేను సిద్ధంగా ఉంచుకున్న ఆధారాలు:",
        *[f"- {item}" for item in evidence_te],
        "",
        "భద్రత కోసం ఈ ఫిర్యాదులో OTP, UPI PIN, ATM PIN, CVV లేదా పాస్‌వర్డ్ వంటి రహస్య వివరాలు చేర్చలేదు.",
        "దయచేసి ఈ సంఘటనపై తగిన విచారణ జరిపి చట్టపరమైన చర్యలు తీసుకోవాల్సిందిగా కోరుతున్నాను.",
        "",
        "భవదీయులు,",
        "[మీ పూర్తి పేరు — అధికారిక పోర్టల్‌లో రాయండి]",
        "[మీ మొబైల్ నంబర్ — అధికారిక పోర్టల్‌లో రాయండి]",
        "[జిల్లా / ఊరు, ఆంధ్రప్రదేశ్ — అధికారిక పోర్టల్‌లో రాయండి]",
    ])

    concise_summary = {
        "en": (
            f"Suspected {cat_label['en']} via {channel_en} ({when_en}). "
            f"Loss: {loss_en}. Phone: {phone_en}. Email: {email_en}."
        ),
        "te": (
            f"{when_te} నాడు {channel_te} ద్వారా అనుమానాస్పద '{cat_label['te']}'. "
            f"నష్టం: {loss_te}. ఫోన్: {phone_te}."
        ),
    }

    return {
        "generated_at": generated_at,
        "category_label": cat_label,
        "concise_summary": concise_summary,
        "draft_te": draft_te,
        "draft_en": draft_en,
        "evidence_checklist": {"te": evidence_te, "en": evidence_en},
        "secrets_removed_warning": has_secret_removed,
        "note": {
            "te": "ఈ డ్రాఫ్ట్ మీరు సవరించుకుని, కాపీ చేసుకుని లేదా PDFగా డౌన్‌లోడ్ చేసుకోవచ్చు. AlertMitra దీన్ని ప్రభుత్వ పోర్టల్‌కు స్వయంగా పంపదు.",
            "en": "You can edit, copy, or download this draft as PDF. AlertMitra never submits complaints automatically to any government portal.",
        },
    }
