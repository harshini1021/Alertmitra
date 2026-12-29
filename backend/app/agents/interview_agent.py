import re
from typing import Any
from app.agents.safety import detect_sensitive_text, redact_sensitive_text
from app.services.llm_service import (
    generate_llm_explanation,
    generate_next_interview_step,
)
from app.services.dataset_service import (
    lookup_phone_dataset,
    lookup_email_dataset,
    lookup_domain_dataset,
)

# Adaptive interview question bank.
# Never asked all at once — `select_next_question()` uses conditional logic
# and already-extracted facts so every user gets only relevant questions.
QUESTION_BANK: list[dict[str, Any]] = [
    {
        "id": "channel",
        "question": {
            "te": "ముందుగా చెప్పండి — మీకు ఇది ఫోన్ కాల్ ద్వారా వచ్చిందా, SMS ద్వారానా, WhatsApp మెసేజ్ ద్వారానా, లేక ఇమెయిల్ ద్వారానా?",
            "en": "First, did this reach you through a phone call, SMS, WhatsApp message, or email?",
        },
        "quick_replies": [
            {"value": "phone call", "label": {"te": "ఫోన్ కాల్", "en": "Phone Call"}},
            {"value": "SMS", "label": {"te": "SMS మెసేజ్", "en": "SMS"}},
            {"value": "WhatsApp", "label": {"te": "WhatsApp", "en": "WhatsApp"}},
            {"value": "email", "label": {"te": "ఇమెయిల్", "en": "Email"}},
        ],
    },
    {
        "id": "suspected_phone",
        "question": {
            "te": "ఆ కాల్ లేదా మెసేజ్ ఏ ఫోన్ నంబర్ నుండి వచ్చిందో మీ దగ్గర ఉంటే చెప్పండి (తనిఖీ చేస్తాము, లేకపోతే 'లేదు' అని చెప్పండి).",
            "en": "If you have it, what phone number did the call or message come from? (We will check it against our dataset, or tap Skip.)",
        },
        "quick_replies": [
            {"value": "I don't have it right now", "label": {"te": "ఇప్పుడు లేదు", "en": "Not handy"}},
        ],
        "condition": lambda s: s.get("channel") in ("call", "sms", "whatsapp"),
    },
    {
        "id": "email_sender",
        "question": {
            "te": "ఆ ఇమెయిల్ పంపినవారి ఇమెయిల్ అడ్రస్ ఏమిటో మీ దగ్గర ఉంటే చెప్పండి (తెలియకపోతే 'తెలియదు' అని చెప్పండి).",
            "en": "If you have it handy, what is the sender's email address? (You can say 'not sure' if unavailable.)",
        },
        "quick_replies": [
            {"value": "I don't have it right now", "label": {"te": "ఇప్పుడు లేదు", "en": "Not handy"}},
        ],
        "condition": lambda s: s.get("channel") == "email",
    },
    {
        "id": "caller_claim",
        "question": {
            "te": "ఆ వ్యక్తి లేదా మెసేజ్ తమను ఎవరని చెప్పుకున్నారు, అసలు ఏమని చెప్పారు? (ఉదా: బ్యాంక్, పోలీస్, కరెంట్ ఆఫీస్, జాబ్ ఆఫర్)",
            "en": "Who did the caller or message claim to be, and what did they tell you? (e.g., bank, police, electricity office, job offer)",
        },
        "quick_replies": [
            {"value": "bank employee", "label": {"te": "బ్యాంక్ ఉద్యోగి", "en": "Bank Staff"}},
            {"value": "police or government officer", "label": {"te": "పోలీస్ / అధికారి", "en": "Police / Govt"}},
            {"value": "KYC or electricity disconnection", "label": {"te": "KYC / కరెంట్ బిల్", "en": "KYC / Power Bill"}},
            {"value": "job or investment offer", "label": {"te": "జాబ్ / పెట్టుబడి", "en": "Job / Investment"}},
        ],
    },
    {
        "id": "scammer_questions",
        "question": {
            "te": "వారు మిమ్మల్ని ఏమి ప్రశ్నలు అడిగారు లేదా ఏమి చేయమని చెప్పారు?",
            "en": "What questions did they ask you, or what did they tell you to do?",
        },
        "quick_replies": [],
    },
    {
        "id": "asked_credentials",
        "question": {
            "te": "వారు ఏమైనా OTP, UPI PIN, పాస్‌వర్డ్, CVV లేదా బ్యాంక్ వివరాలు అడిగారా? (అసలు కోడ్‌లు ఎప్పుడూ చెప్పకండి!)",
            "en": "Did they ask for an OTP, UPI PIN, password, CVV, or bank details? (Never share actual codes!)",
        },
        "quick_replies": [
            {"value": "yes", "label": {"te": "అవును, అడిగారు", "en": "Yes"}},
            {"value": "no", "label": {"te": "లేదు", "en": "No"}},
            {"value": "not sure", "label": {"te": "తెలియదు", "en": "Not sure"}},
        ],
    },
    {
        "id": "requested_money",
        "question": {
            "te": "వారు మీ దగ్గర డబ్బు పంపమని, ఫీజు కట్టమని లేదా QR కోడ్ స్కాన్ చేయమని అడిగారా?",
            "en": "Did they ask you to send money, pay a fee, or scan a QR code?",
        },
        "quick_replies": [
            {"value": "yes", "label": {"te": "అవును", "en": "Yes"}},
            {"value": "no", "label": {"te": "లేదు", "en": "No"}},
        ],
    },
    {
        "id": "sent_link",
        "question": {
            "te": "వారు మీకు ఏదైనా వెబ్‌సైట్ లింక్ పంపారా?",
            "en": "Did they send you any website link?",
        },
        "quick_replies": [
            {"value": "yes", "label": {"te": "అవును, లింక్ పంపారు", "en": "Yes"}},
            {"value": "no", "label": {"te": "లేదు", "en": "No"}},
        ],
    },
    {
        "id": "link_url",
        "question": {
            "te": "ఆ లింక్‌ను ఓపెన్ చేయకండి! మీ దగ్గర ఉంటే ఆ వెబ్‌సైట్ URL ఇక్కడ పేస్ట్ చేయండి (సురక్షితంగా తనిఖీ చేస్తాము).",
            "en": "Do NOT open that link. If you have it, paste the URL here so we can examine it safely.",
        },
        "quick_replies": [
            {"value": "I don't have the link", "label": {"te": "ఇప్పుడు లేదు", "en": "Skip"}},
        ],
        "condition": lambda s: s.get("sent_link") == "yes",
    },
    {
        "id": "installed_app",
        "question": {
            "te": "వారు AnyDesk, TeamViewer లేదా ఏదైనా APK/కొత్త యాప్ ఇన్‌స్టాల్ చేయమని చెప్పారా?",
            "en": "Did they ask you to install AnyDesk, TeamViewer, or any unfamiliar app/APK?",
        },
        "quick_replies": [
            {"value": "yes, asked to install", "label": {"te": "అవును, చెప్పారు", "en": "Yes, asked"}},
            {"value": "yes, I installed it", "label": {"te": "నేను ఇన్‌స్టాల్ చేశాను", "en": "I installed it"}},
            {"value": "no", "label": {"te": "లేదు", "en": "No"}},
        ],
    },
    {
        "id": "shared_info",
        "question": {
            "te": "మీరు పొరపాటున వారికి ఏదైనా సమాచారం (OTP, PIN, పాస్‌వర్డ్, ఫోన్ వివరాలు) షేర్ చేశారా? (అవును/కాదు మాత్రమే చెప్పండి — అసలు కోడ్‌లు రాయకండి!)",
            "en": "Did you accidentally share any information (OTP, PIN, password, or bank details)? (Say Yes/No only — never share actual secrets!)",
        },
        "quick_replies": [
            {"value": "yes", "label": {"te": "అవును, షేర్ చేశాను", "en": "Yes, shared"}},
            {"value": "no", "label": {"te": "లేదు, ఏమీ ఇవ్వలేదు", "en": "No, nothing shared"}},
        ],
    },
    {
        "id": "lost_money",
        "question": {
            "te": "ఇప్పటికే మీ ఖాతా లేదా UPI నుండి ఏమైనా డబ్బు కట్ అయిందా లేదా మీరు పంపారా?",
            "en": "Has any money already been lost, debited, or transferred?",
        },
        "quick_replies": [
            {"value": "yes", "label": {"te": "అవును, డబ్బు పోయింది", "en": "Yes, lost money"}},
            {"value": "no", "label": {"te": "లేదు, డబ్బు పోలేదు", "en": "No loss"}},
        ],
    },
    {
        "id": "incident_when",
        "question": {
            "te": "ఈ సంఘటన ఎప్పుడు జరిగింది? (ఉదా: ఇప్పుడే, ఈరోజు ఉదయం, నిన్న, లేదా గత వారం)",
            "en": "When did this incident happen? (e.g., just now, earlier today, yesterday, or last week)",
        },
        "quick_replies": [
            {"value": "just now / within 1 hour", "label": {"te": "ఇప్పుడే", "en": "Just now"}},
            {"value": "today", "label": {"te": "ఈరోజు", "en": "Today"}},
            {"value": "yesterday", "label": {"te": "నిన్న", "en": "Yesterday"}},
            {"value": "earlier this week or more", "label": {"te": "కొన్ని రోజుల క్రితం", "en": "Earlier"}},
        ],
    },
]

MAX_INTERVIEW_QUESTIONS = 7


def _is_yes(text: str) -> bool:
    t = text.strip().lower()
    if re.search(
        r"\b(no|not|never|didn't|didnt|nope|nothing|kaledu|ledu|cheyaledu|pampaledu|ivvaledu|kaadu|kadu)\b|లేదు|కాదు|చేయలేదు|ఇవ్వలేదు|పంపలేదు",
        t,
    ):
        return False
    return bool(
        re.search(
            r"\b(yes|yeah|yep|shared|gave|sent|clicked|installed|downloaded|paid|transferred|debited|deducted|cut|lost|happened|asked|avunu|haa|ha)\b|అవును|చేశాను|ఇచ్చాను|పంపాను|అడిగారు|పంపారు|పోయింది|కట్|ఇన్‌స్టాల్",
            t,
        )
    )


def _is_no(text: str) -> bool:
    t = text.strip().lower()
    return bool(
        re.search(
            r"\b(no|not|never|didn't|didnt|nope|nothing|kaledu|ledu|cheyaledu|pampaledu|ivvaledu|kaadu|kadu)\b|లేదు|కాదు|చేయలేదు|ఇవ్వలేదు|పంపలేదు",
            t,
        )
    )


_URL_EXTRACT_RE = re.compile(r"https?://[^\s<>\"']+")
_EMAIL_EXTRACT_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
_PHONE_EXTRACT_RE = re.compile(r"(?<!\d)(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)")
_INSTALLED_EXPLICIT_RE = re.compile(
    r"(?:installed|downloaded)\s*(?:the\s*)?(?:anydesk|teamviewer|quicksupport|apk|app)|(?:anydesk|teamviewer|quicksupport|apk)\s*(?:is\s*)?installed|ఇన్‌స్టాల్ చేశాను|డౌన్‌లోడ్ చేశాను",
    re.IGNORECASE,
)
_REMOTE_APP_RE = re.compile(r"anydesk|teamviewer|quicksupport|apk|remote app", re.IGNORECASE)


def extract_facts_from_text(text: str, facts: dict[str, Any]) -> dict[str, Any]:
    """Infer already-known interview slots from free-form Telugu/English text."""
    updated = dict(facts)
    lowered = text.lower()

    if not updated.get("channel"):
        if re.search(r"whatsapp|వాట్సాప్", lowered):
            updated["channel"] = "whatsapp"
        elif re.search(r"email|e-mail|gmail|mail|ఇమెయిల్|మెయిల్", lowered):
            updated["channel"] = "email"
        elif re.search(r"\bsms\b|text message|మెసేజ్", lowered):
            updated["channel"] = "sms"
        elif re.search(r"call|phone|ring|video call|ఫోన్|కాల్", lowered):
            updated["channel"] = "call"

    if not updated.get("caller_claim"):
        if re.search(r"bank|sbi|hdfc|icici|axis|canara|బ్యాంక్", lowered):
            updated["caller_claim"] = "bank"
        elif re.search(r"police|cbi|customs|court|arrest|పోలీస్|అధికారి|అరెస్ట్", lowered):
            updated["caller_claim"] = "government/police"
        elif re.search(r"electricity|current|power|కరెంట్|విద్యుత్", lowered):
            updated["caller_claim"] = "electricity department"
        elif re.search(r"kyc|pan card|aadhaar|కేవైసీ", lowered):
            updated["caller_claim"] = "KYC update"
        elif re.search(r"job|telegram|part time|investment|trading|ఉద్యోగం|పెట్టుబడి", lowered):
            updated["caller_claim"] = "job/investment offer"

    if not updated.get("asked_credentials"):
        if re.search(r"\botp\b|\bpin\b|\bcvv\b|password|upi pin|ఓటీపీ|పాస్‌వర్డ్", lowered):
            updated["asked_credentials"] = "yes"

    if not updated.get("sent_link"):
        if re.search(r"https?://|www\.|bit\.ly|tinyurl|\.xyz|\.top|\.tk|link|లింక్", lowered):
            updated["sent_link"] = "yes"

    # Extract actual URL safely (never open/fetch!)
    url_match = _URL_EXTRACT_RE.search(text)
    if url_match and not updated.get("link_url"):
        updated["link_url"] = url_match.group(0)

    # Extract email sender if present
    email_match = _EMAIL_EXTRACT_RE.search(text)
    if email_match and not updated.get("email_sender"):
        updated["email_sender"] = email_match.group(0)

    # Extract phone number candidate (handles spaced/hyphenated Indian numbers too)
    phone_match = _PHONE_EXTRACT_RE.search(text)
    if phone_match and not updated.get("suspected_phone"):
        updated["suspected_phone"] = phone_match.group(0).strip()

    if not updated.get("installed_app"):
        if _INSTALLED_EXPLICIT_RE.search(text):
            updated["installed_app"] = "installed"
        elif _REMOTE_APP_RE.search(lowered):
            updated["installed_app"] = "asked"

    if not updated.get("lost_money"):
        if re.search(
            r"debited|deducted|withdrawn|money gone|lost money|sent money|transferred|rs\.?\s*\d+|₹\s*\d+|కట్ అయ్య|కట్ అయి|పోయింది|రూపాయ",
            lowered,
        ):
            updated["lost_money"] = "yes"

    if not updated.get("shared_info"):
        if re.search(r"shared otp|gave otp|told otp|i shared|gave my pin|entered my|చెప్పేశాను|ఇచ్చేశాను|షేర్ చేశాను", lowered):
            updated["shared_info"] = "yes"

    return updated


def _record_answer(question_id: str, answer: str, facts: dict[str, Any]) -> tuple[dict[str, Any], dict[str, str] | None]:
    """Update facts from a single turn answer and return an immediate safety alert if needed."""
    updated = extract_facts_from_text(answer, facts)
    alert: dict[str, str] | None = None

    if question_id == "channel":
        low = answer.lower()
        if "email" in low or "ఇమెయిల్" in low:
            updated["channel"] = "email"
        elif "whatsapp" in low or "వాట్సాప్" in low:
            updated["channel"] = "whatsapp"
        elif "sms" in low or "మెసేజ్" in low:
            updated["channel"] = "sms"
        elif "call" in low or "phone" in low or "ఫోన్" in low or "కాల్" in low:
            updated["channel"] = "call"
        else:
            updated["channel"] = answer.strip()[:80]

    elif question_id in ("asked_credentials", "requested_money", "sent_link", "shared_info", "lost_money"):
        if _is_yes(answer):
            updated[question_id] = "yes"
        elif _is_no(answer):
            updated[question_id] = "no"
        else:
            updated[question_id] = "unsure"

    elif question_id == "installed_app":
        low = answer.lower()
        if re.search(r"i installed|installed it|ఇన్‌స్టాల్ చేశాను|డౌన్‌లోడ్ చేశాను", low):
            updated["installed_app"] = "installed"
        elif _is_yes(answer):
            updated["installed_app"] = "asked"
        else:
            updated["installed_app"] = "no"

    elif question_id == "suspected_phone":
        digits = re.sub(r"\D", "", answer)
        if len(digits) >= 4:
            updated["suspected_phone"] = answer.strip()[:40]
            db_hit = lookup_phone_dataset(answer)
            if db_hit and db_hit.get("status") == "flagged":
                alert = {
                    "te": f"జాగ్రత్త! ఈ ఫోన్ నంబర్ మన మోస డేటాసెట్‌లో '{db_hit.get('category')}' గా నమోదైంది. కాల్ కట్ చేసి OTP/PIN/డబ్బు ఎప్పుడూ పంపవద్దు.",
                    "en": f"Warning: This phone number matched '{db_hit.get('category')}' in our fraud dataset. Do NOT share OTP, PIN, or money.",
                }
            elif db_hit and db_hit.get("status") == "official":
                alert = {
                    "te": f"ఇది అధికారిక హెల్ప్‌లైన్ నంబర్ ({db_hit.get('category')}). అయినా ఇన్కమింగ్ కాల్ స్పూఫ్ కావచ్చు కాబట్టి మీరే డయల్ చేయడం సురక్షితం.",
                    "en": f"This matches an official helpline ({db_hit.get('category')}). Still, dial it yourself to be safe.",
                }
            else:
                alert = {
                    "te": "ఈ నంబర్ మన మోస డేటాసెట్‌లో నమోదు కాలేదు. అయితే కొత్త స్కామ్ నంబర్లు రోజువారీగా వస్తాయి కాబట్టి OTP/PIN మాత్రం ఎవరికీ చెప్పకండి.",
                    "en": "This number is NOT in our fraud dataset. Still, new scam numbers appear daily, so never share OTP, PIN, or passwords.",
                }
        else:
            updated["suspected_phone"] = ""

    elif question_id == "email_sender":
        if "@" in answer:
            updated["email_sender"] = answer.strip()[:160]
            db_hit = lookup_email_dataset(answer)
            if db_hit and db_hit.get("status") == "flagged":
                alert = {
                    "te": f"జాగ్రత్త! ఈ ఇమెయిల్ మన మోస డేటాసెట్‌లో ఫ్లాగ్ చేయబడింది ({db_hit.get('category')}).",
                    "en": f"Warning: This email is flagged in our fraud dataset ({db_hit.get('category')}).",
                }
        else:
            updated["email_sender"] = ""

    elif question_id == "link_url":
        if "." in answer:
            updated["link_url"] = answer.strip()[:400]
            db_hit = lookup_domain_dataset(answer)
            if db_hit and db_hit.get("status") == "flagged":
                alert = {
                    "te": f"జాగ్రత్త! ఈ వెబ్‌సైట్ డొమైన్ మన మోస డేటాసెట్‌లో ఫ్లాగ్ చేయబడింది. దీన్ని ఎప్పుడూ ఓపెన్ చేయవద్దు!",
                    "en": "Warning: This domain is flagged in our fraud dataset. Do NOT open it!",
                }
        else:
            updated["link_url"] = ""

    else:
        updated[question_id] = answer.strip()[:400]

    # Immediate protective guidance (NEVER asks for actual OTP/PIN/password!)
    if question_id == "shared_info" and updated.get("shared_info") == "yes":
        alert = {
            "te": "వెంటనే జాగ్రత్త పడండి! మీరు అసలు OTP లేదా PIN ఇక్కడ చెప్పకండి. మీ అధికారిక బ్యాంక్ యాప్ ద్వారా కార్డ్/నెట్‌బ్యాంకింగ్ తాత్కాలికంగా బ్లాక్ చేసి, పాస్‌వర్డ్ మార్చి, మీ బ్యాంక్ అధికారిక నంబర్‌కు కాల్ చేయండి.",
            "en": "Act right away to protect your account — do NOT type your actual OTP or PIN here. Temporarily freeze your card/banking inside your official app, reset your password, and call your bank's official number.",
        }
    elif question_id == "lost_money" and updated.get("lost_money") == "yes":
        alert = {
            "te": "ఇది చాలా అత్యవసరమైన ఆర్థిక మోస పరిస్థితి! వెంటనే 1930 కు కాల్ చేయండి, మీ బ్యాంక్ అధికారిక కస్టమర్ కేర్‌కు తెలియజేయండి, మరియు cybercrime.gov.in లో ఫిర్యాదు చేయండి. డబ్బు తిరిగి వస్తుందని హామీ ఇవ్వలేము, కానీ త్వరగా రిపోర్ట్ చేయడం సహాయపడుతుంది.",
            "en": "This is a potentially urgent financial fraud situation. Call 1930 right away, notify your bank through official channels, and report at cybercrime.gov.in. Recovery cannot be guaranteed, but prompt reporting helps.",
        }
    elif question_id == "installed_app" and updated.get("installed_app") == "installed":
        alert = {
            "te": "తక్షణం మీ మొబైల్ డేటా / Wi-Fi ఆఫ్ చేసి, ఆ కొత్త యాప్ (AnyDesk / APK) ను అన్‌ఇన్‌స్టాల్ చేయండి. తర్వాత వేరే సురక్షిత ఫోన్ నుండి మీ బ్యాంక్‌కు కాల్ చేయండి.",
            "en": "Immediately turn off mobile data/Wi-Fi and uninstall that unfamiliar app or APK. Then notify your bank from another safe phone if possible.",
        }

    return updated, alert


def _select_next_question(state: dict[str, Any]) -> dict[str, Any] | None:
    """Pick the single best next unanswered question based on conditional rules."""
    asked: list[str] = state.get("asked_ids", [])
    facts: dict[str, Any] = state.get("facts", {})

    if len(asked) >= MAX_INTERVIEW_QUESTIONS:
        return None

    for item in QUESTION_BANK:
        qid = item["id"]
        if qid in asked:
            continue
        # Skip questions already clearly extracted from user's initial description
        if qid in facts and facts[qid] not in (None, "", "unknown"):
            # Still ask caller_claim / scammer_questions / incident_when if only loosely guessed? No, skip cleanly if known.
            if qid not in ("caller_claim",):
                continue
            if len(str(facts[qid])) > 20:
                continue
        cond = item.get("condition")
        if cond and not cond(facts):
            continue
        return {
            "id": item["id"],
            "question": item["question"],
            "quick_replies": item.get("quick_replies", []),
        }

    return None


def _compile_summary_text(state: dict[str, Any]) -> str:
    """Compile all interview answers into one clean text block for analysis/complaints."""
    facts = state.get("facts", {})
    turns = state.get("turns", [])
    parts = []
    if state.get("initial_text"):
        parts.append(state["initial_text"])
    for turn in turns:
        if turn.get("answer"):
            parts.append(f"{turn['question_id']}: {turn['answer']}")
    if facts.get("link_url"):
        parts.append(f"Suspicious URL: {facts['link_url']}")
    if facts.get("email_sender"):
        parts.append(f"Sender Email: {facts['email_sender']}")
    if facts.get("suspected_phone"):
        parts.append(f"Suspected Phone: {facts['suspected_phone']}")
    return "\n".join(parts).strip()


async def start_interview(initial_text: str = "", language: str = "te") -> dict[str, Any]:
    """Initialize an adaptive interview from the user's REQUIRED problem description.

    Uses Gemini to genuinely understand the problem and ask ONLY the single most
    relevant next question (no unnecessary generic questions).
    """
    sensitive = detect_sensitive_text(initial_text)
    facts = extract_facts_from_text(initial_text, {}) if initial_text.strip() else {}

    state: dict[str, Any] = {
        "initial_text": initial_text.strip(),
        "language": language,
        "facts": facts,
        "asked_ids": [],
        "turns": [],
    }

    immediate_alert: dict[str, str] | None = None
    if facts.get("lost_money") == "yes":
        immediate_alert = {
            "te": "డబ్బు పోయినట్టు మీరు చెప్పారు — దయచేసి ఆలస్యం చేయకుండా 1930 కు కాల్ చేసి, మీ బ్యాంక్ అధికారిక నంబర్‌కు తెలియజేయండి.",
            "en": "You mentioned money was lost — please call 1930 and alert your bank officially right away.",
        }
    elif facts.get("shared_info") == "yes":
        immediate_alert = {
            "te": "OTP/PIN షేర్ చేసినట్టు చెప్పారు — ఇక్కడ అసలు కోడ్‌లు రాయకండి. వెంటనే బ్యాంక్ యాప్‌లో కార్డ్ బ్లాక్ చేసి పాస్‌వర్డ్ మార్చుకోండి.",
            "en": "You mentioned sharing credentials — never type actual codes here. Freeze your card and reset passwords in your official bank app immediately.",
        }

    # If the user gave a phone number/email/URL in their very first message, check SQLite dataset immediately!
    if facts.get("suspected_phone") and not immediate_alert:
        hit = lookup_phone_dataset(facts["suspected_phone"])
        if hit and hit.get("status") == "flagged":
            immediate_alert = {
                "te": f"జాగ్రత్త! మీరు ఇచ్చిన ఫోన్ నంబర్ మన మోస డేటాసెట్‌లో '{hit.get('category')}' గా నమోదైంది.",
                "en": f"Warning: The phone number you gave matched '{hit.get('category')}' in our fraud dataset.",
            }
        elif hit and hit.get("status") == "official":
            immediate_alert = {
                "te": f"మీరు ఇచ్చిన నంబర్ అధికారిక హెల్ప్‌లైన్ ({hit.get('category')}).",
                "en": f"The number you gave matches an official helpline ({hit.get('category')}).",
            }

    # Ask Gemini to genuinely analyze the problem and generate ONLY the most relevant next question
    compiled_safe = redact_sensitive_text(_compile_summary_text(state))
    ai_step, ai_provider = await generate_next_interview_step(
        conversation_summary=compiled_safe,
        asked_ids=[],
        turn_count=0,
    )

    next_q: dict[str, Any] | None = None
    completed = False
    intro: dict[str, str]

    if ai_step and (ai_step["done"] or (ai_step["next_question_te"] or ai_step["next_question_en"])):
        if ai_step["done"]:
            completed = True
            intro = {
                "te": ai_step["acknowledgment_te"] or "మీ సమస్య పూర్తిగా అర్థమైంది! ఇప్పుడు తనిఖీ చేసి ఫలితం చూడండి.",
                "en": ai_step["acknowledgment_en"] or "I clearly understand your situation! Let's check the fraud risk and next steps now.",
            }
        else:
            qid = ai_step["next_question_id"] or "ai_q_1"
            next_q = {
                "id": qid,
                "question": {
                    "te": ai_step["next_question_te"] or ai_step["next_question_en"],
                    "en": ai_step["next_question_en"] or ai_step["next_question_te"],
                },
                "quick_replies": [],
            }
            state["asked_ids"].append(qid)
            state["current_question_id"] = qid
            ack_te = ai_step["acknowledgment_te"] or "సరే అండీ, మీ సమస్య అర్థమైంది."
            ack_en = ai_step["acknowledgment_en"] or "I understand what happened."
            intro = {
                "te": f"{ack_te} {next_q['question']['te']}",
                "en": f"{ack_en} {next_q['question']['en']}",
            }
    else:
        next_q = _select_next_question(state)
        if next_q:
            state["asked_ids"].append(next_q["id"])
            state["current_question_id"] = next_q["id"]
        else:
            completed = True
        intro = {
            "te": (
                f"నమస్కారం అండీ! భయపడకండి, నేను మీకు సహాయం చేస్తాను. {next_q['question']['te']}"
                if next_q
                else "నమస్కారం! మీరు ఇచ్చిన వివరాలతో నేను పూర్తి విశ్లేషణ చేయడానికి సిద్ధంగా ఉన్నాను."
            ),
            "en": (
                f"Hello, stay calm — I will guide you step by step. {next_q['question']['en']}"
                if next_q
                else "Hello! I already have enough details to analyze your situation."
            ),
        }

    return {
        "state": state,
        "provider": ai_provider,
        "completed": completed,
        "next_question": next_q,
        "assistant_message": intro,
        "immediate_alert": immediate_alert,
        "sensitive_warning": sensitive,
        "question_number": len(state["asked_ids"]),
        "max_questions": MAX_INTERVIEW_QUESTIONS,
        "compiled_text": _compile_summary_text(state),
    }


async def advance_interview(
    state: dict[str, Any],
    answer: str,
    language: str = "te",
    skip: bool = False,
) -> dict[str, Any]:
    """Process one user answer, emit urgent advice if triggered, and ask the next smart question."""
    updated_state = {
        "initial_text": state.get("initial_text", ""),
        "language": language,
        "facts": dict(state.get("facts", {})),
        "asked_ids": list(state.get("asked_ids", [])),
        "turns": list(state.get("turns", [])),
        "current_question_id": state.get("current_question_id"),
    }

    qid = updated_state.get("current_question_id") or "general_note"
    cleaned_answer = (answer or "").strip()
    sensitive = detect_sensitive_text(cleaned_answer)

    immediate_alert: dict[str, str] | None = None
    if not skip and cleaned_answer:
        updated_state["turns"].append({
            "question_id": qid,
            "answer": cleaned_answer,
            "redacted_answer": redact_sensitive_text(cleaned_answer),
        })
        updated_state["facts"], immediate_alert = _record_answer(
            qid, cleaned_answer, updated_state["facts"]
        )

    # Ask Gemini to genuinely decide the next most relevant question (or finish when ready!)
    ai_step = None
    ai_provider = "rule-based-interviewer"
    if len(updated_state["asked_ids"]) < MAX_INTERVIEW_QUESTIONS:
        compiled_safe = redact_sensitive_text(_compile_summary_text(updated_state))
        ai_step, ai_provider = await generate_next_interview_step(
            conversation_summary=compiled_safe,
            asked_ids=updated_state["asked_ids"],
            turn_count=len(updated_state["asked_ids"]),
        )

    next_q: dict[str, Any] | None = None
    completed = False

    if ai_step and (ai_step["done"] or ai_step["next_question_te"] or ai_step["next_question_en"]):
        if ai_step["done"]:
            completed = True
        else:
            qid = ai_step["next_question_id"] or f"ai_q_{len(updated_state['asked_ids']) + 1}"
            if qid in updated_state["asked_ids"]:
                qid = f"ai_q_{len(updated_state['asked_ids']) + 1}"
            next_q = {
                "id": qid,
                "question": {
                    "te": ai_step["next_question_te"] or ai_step["next_question_en"],
                    "en": ai_step["next_question_en"] or ai_step["next_question_te"],
                },
                "quick_replies": [],
            }
            updated_state["asked_ids"].append(qid)
            updated_state["current_question_id"] = qid
    else:
        next_q = _select_next_question(updated_state)
        completed = next_q is None
        if next_q:
            updated_state["asked_ids"].append(next_q["id"])
            updated_state["current_question_id"] = next_q["id"]
        else:
            updated_state["current_question_id"] = None

    if completed:
        updated_state["current_question_id"] = None
        assistant_message = {
            "te": (ai_step["acknowledgment_te"] if ai_step and ai_step.get("acknowledgment_te") else "ధన్యవాదాలు అండీ!") + " అవసరమైన వివరాలు తీసుకున్నాను. ఇప్పుడు 'తదుపరి: మోస వివరాలు & తనిఖీ' నొక్కి ఇది మోసమా కాదా చూడండి.",
            "en": (ai_step["acknowledgment_en"] if ai_step and ai_step.get("acknowledgment_en") else "Thank you!") + " I have enough details now. Click 'Next: Check Scam Details & Verdict' to see the fraud risk assessment.",
        }
    else:
        ack_te = (ai_step["acknowledgment_te"] if ai_step and ai_step.get("acknowledgment_te") else "సరే అండీ, అర్థమైంది.")
        ack_en = (ai_step["acknowledgment_en"] if ai_step and ai_step.get("acknowledgment_en") else "Okay, got it.")
        if immediate_alert:
            ack_te = immediate_alert["te"]
            ack_en = immediate_alert["en"]
        assistant_message = {
            "te": f"{ack_te} {next_q['question']['te']}",
            "en": f"{ack_en} {next_q['question']['en']}",
        }

    return {
        "state": updated_state,
        "provider": ai_provider,
        "completed": completed,
        "next_question": next_q,
        "assistant_message": assistant_message,
        "immediate_alert": immediate_alert,
        "sensitive_warning": sensitive,
        "question_number": len(updated_state["asked_ids"]),
        "max_questions": MAX_INTERVIEW_QUESTIONS,
        "compiled_text": _compile_summary_text(updated_state),
    }
