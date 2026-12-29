import asyncio
import re
from app.knowledge_base.loader import get_scenario, get_official_links
from app.agents.safety import detect_sensitive_text, redact_sensitive_text
from app.services.llm_service import generate_llm_explanation
from app.db.database import update_case_followup

URGENCY_RANK = {"low": 1, "medium": 2, "high": 3}

_SIMPLE_YES = {"yes", "y", "true", "అవును", "avunu", "haa", "ha"}
_SIMPLE_NO = {"no", "n", "false", "nope", "కాదు", "లేదు", "kadu", "kaadu", "ledu", "kaledu"}
_NEGATED_ACTION_RE = re.compile(
    r"\b(?:no|not|never|didn't|didnt|haven't|havent|don't|dont)\s+(?:share|shared|click|clicked|install|installed|download|downloaded|pay|paid|send|sent|transfer|transferred|give|gave|enter|entered|lose|lost)\b|\blost\s+nothing\b",
    re.IGNORECASE,
)
_POS_SIGNAL_RE = re.compile(
    r"\b(yes|yeah|yep|shared|clicked|installed|downloaded|paid|sent|transferred|debited|deducted|cut|lost|happened|still calling|phonepe|gpay|paytm|card)\b|అవును|చేశాను|ఇచ్చాను|పంపాను|కట్|నొక్కాను|ఇన్‌స్టాల్|డౌన్‌లోడ్|పోయింది|వచ్చింది|అయింది",
    re.IGNORECASE,
)


def _looks_positive(answer: str) -> bool:
    """Detect whether a free-form Telugu/English answer confirms risk ('yes')."""
    text = answer.strip().lower()
    if not text:
        return False
    if text in _SIMPLE_YES:
        return True
    if text in _SIMPLE_NO:
        return False
    # Strip explicitly negated action clauses (e.g., "didn't share OTP") before checking positive risk signals
    stripped = _NEGATED_ACTION_RE.sub("", text)
    if _POS_SIGNAL_RE.search(stripped):
        # Avoid treating "no, I lost nothing" as positive
        if re.match(r"^(?:no|nope|కాదు|లేదు)\b", text) and not re.search(
            r"\b(clicked|installed|downloaded|debited|deducted|cut|lost|still calling)\b|నొక్కాను|ఇన్‌స్టాల్|డౌన్‌లోడ్|కట్|పోయింది",
            stripped,
        ):
            return False
        return True
    return False


async def refine_with_answers(
    scenario_id: str,
    answers: dict[str, str],
    extra_note: str = "",
    language: str = "te",
    case_id: int | None = None,
) -> dict:
    """Understand BOTH quick Yes/No choices AND free-form Telugu/English voice/text answers."""
    scenario = get_scenario(scenario_id)
    current_rank = URGENCY_RANK.get(scenario["urgency"], 1)

    extra_actions = []
    seen_action_ids = {a["id"] for a in scenario["actions"]}
    link_ids = list(scenario.get("official_link_ids", []))
    followup_tips_te = []
    followup_tips_en = []

    all_text_parts = [extra_note] if extra_note.strip() else []
    qa_summary_lines = []
    risk_signals = 0

    handled_qids: set[str] = set()
    for q in scenario.get("clarification_questions", []):
        qid = q["id"]
        handled_qids.add(qid)
        raw_ans = (answers.get(qid) or "").strip()
        if not raw_ans:
            continue

        all_text_parts.append(raw_ans)
        qa_summary_lines.append(f"Q: {q['question']['en']}\nA: {raw_ans}")

        if _looks_positive(raw_ans):
            risk_signals += 1
            risk = q.get("risk_if_yes", "medium")
            current_rank = max(current_rank, URGENCY_RANK.get(risk, 2))
            action = q.get("followup_action")
            if action and action["id"] not in seen_action_ids:
                extra_actions.append(action)
                seen_action_ids.add(action["id"])

    # Include answers to dynamic LLM-generated follow-up questions (e.g., ai_followup_q1)
    for qid, val in answers.items():
        if qid in handled_qids:
            continue
        raw_ans = (val or "").strip()
        if not raw_ans:
            continue
        all_text_parts.append(raw_ans)
        qa_summary_lines.append(f"Follow-up ({qid}): {raw_ans}")
        if _looks_positive(raw_ans):
            risk_signals += 1
            current_rank = max(current_rank, 2)

    combined_text = " ".join(all_text_parts).lower()
    sensitive_warning = detect_sensitive_text(combined_text)

    # Smart context detection from ANY free-form Telugu/English text or voice reply!
    mentioned_upi = bool(re.search(r"upi|phonepe|phone pe|gpay|google pay|paytm|bhim|ఫోన్‌పే|ఫోన్ పే|జీపే|పేటీఎం|యూపీఐ", combined_text))
    mentioned_card = bool(re.search(r"card|debit|credit|atm|కార్డ్|ఏటీఎం", combined_text))
    mentioned_money = bool(re.search(r"debited|deducted|cut|paid|sent|transferred|money|rupees|rs\b|₹|\b\d{3,}\b|డబ్బు|రూపాయ|కట్|పంపా|పోయింది", combined_text))
    mentioned_app = bool(re.search(r"anydesk|teamviewer|quicksupport|apk|remote|app install|యాప్|ఇన్‌స్టాల్|డౌన్‌లోడ్", combined_text))
    mentioned_lost_phone = bool(re.search(r"lost phone|stolen phone|phone lost|missing phone|sim|ఫోన్ పోయింది|దొంగ|సిమ్", combined_text))
    mentioned_bank_delay = bool(re.search(r"30 days|not responding|no reply|bank didn't|30 రోజు|స్పందించ|సమాధానం లేదు", combined_text))

    if mentioned_money:
        current_rank = max(current_rank, 3)
        for lid in ("helpline_1930", "cybercrime_portal"):
            if lid not in link_ids:
                link_ids.insert(0, lid)
        followup_tips_te.append("డబ్బు కట్ అయిన లేదా పంపిన విషయం చెప్పినందున, ఆలస్యం చేయకుండా 1930 కు కాల్ చేసి cybercrime.gov.in లో ఫిర్యాదు చేయండి.")
        followup_tips_en.append("Because money may be involved, call 1930 promptly and file a report at cybercrime.gov.in.")

    if mentioned_upi:
        if "npci_portal" not in link_ids:
            link_ids.append("npci_portal")
        followup_tips_te.append("UPI యాప్ (PhonePe / GPay / Paytm / BHIM) లో ఆ లావాదేవీపై నొక్కి 'Report Issue' చేయండి. అదనపు సహాయం కోసం npci.org.in ఉపయోగించండి.")
        followup_tips_en.append("Open the exact transaction inside your UPI app (PhonePe / GPay / Paytm / BHIM) and tap 'Report Issue'. You can also check npci.org.in.")

    if mentioned_card:
        followup_tips_te.append("మీ ATM/డెబిట్/క్రెడిట్ కార్డ్ వెనుక ఉన్న అధికారిక బ్యాంక్ నంబర్‌కు కాల్ చేసి లేదా అధికారిక బ్యాంక్ యాప్‌లో కార్డ్‌ను వెంటనే తాత్కాలికంగా బ్లాక్ చేయండి.")
        followup_tips_en.append("Freeze your debit/credit card inside your official bank app or call the official number printed on the back of your card.")

    if mentioned_app:
        current_rank = max(current_rank, 3)
        followup_tips_te.append("వెంటనే మీ ఫోన్ డేటా మరియు Wi-Fi ఆఫ్ చేసి, తెలియని యాప్ (AnyDesk / APK వంటివి) ను అన్‌ఇన్‌స్టాల్ చేయండి.")
        followup_tips_en.append("Immediately turn off mobile data/Wi-Fi and uninstall any unfamiliar app or APK.")

    if mentioned_lost_phone:
        current_rank = max(current_rank, 3)
        if "sanchar_saathi" not in link_ids:
            link_ids.insert(0, "sanchar_saathi")
        followup_tips_te.append("పోయిన/దొంగిలించబడిన ఫోన్‌ను బ్లాక్ చేయడానికి sancharsaathi.gov.in (CEIR) ఉపయోగించండి మరియు మీ SIM ఆపేయండి.")
        followup_tips_en.append("Block your lost/stolen phone's IMEI at sancharsaathi.gov.in (CEIR) and ask your telecom carrier to pause the SIM.")

    if mentioned_bank_delay:
        if "rbi_cms" not in link_ids:
            link_ids.append("rbi_cms")
        followup_tips_te.append("మీ బ్యాంక్ 30 రోజులలో సమస్య పరిష్కరించకపోతే cms.rbi.org.in లో RBI Ombudsman కు ఫిర్యాదు చేయవచ్చు.")
        followup_tips_en.append("If your bank has not resolved your complaint within 30 days, you can escalate at cms.rbi.org.in.")

    if extra_note.strip():
        qa_summary_lines.append(f"Additional user note: {extra_note.strip()}")

    rank_to_urgency = {1: "low", 2: "medium", 3: "high"}
    refined_urgency = rank_to_urgency[current_rank]
    combined_actions = extra_actions + list(scenario["actions"])

    # Build warm, easy-to-understand Telugu-first summary
    if risk_signals > 0 or mentioned_money or mentioned_app:
        default_summary = {
            "te": (
                f"భయపడకండి — మీరు ఇచ్చిన వివరాల ఆధారంగా నేను పరిస్థితిని పరిశీలించాను. "
                f"ఇప్పుడు ఇది చాలా జాగ్రత్తగా ఉండాల్సిన ({refined_urgency.upper()}) పరిస్థితిగా ఉంది. "
                f"ముందుగా కింద ఉన్న ముఖ్యమైన చర్యలను ఒక్కొక్కటిగా చేయండి మరియు అవసరమైన అధికారిక లింక్‌లను మీరే తెరవండి."
            ),
            "en": (
                f"Stay calm — based on your answers, this needs urgent attention ({refined_urgency.upper()}). "
                f"Please follow the top steps in your updated checklist right away and use the verified official links below."
            ),
        }
    elif qa_summary_lines:
        default_summary = {
            "te": (
                "మీరు చెప్పిన వివరాలకు ధన్యవాదాలు! ప్రస్తుతానికి పెద్ద ఆర్థిక నష్టం జరిగినట్లు కనిపించడం లేదు — "
                "అయినా ముందు జాగ్రత్తగా కింది సులభమైన భద్రతా చర్యలు పాటించండి మరియు అనుమానం ఉంటే అధికారిక పోర్టల్స్‌లో నివేదించండి."
            ),
            "en": (
                "Thank you for sharing those details! There is no immediate escalation trigger confirmed yet — "
                "still stay cautious, follow the safety checklist, and use the verified official portals if anything changes."
            ),
        }
    else:
        default_summary = {
            "te": "మీరు ఏదైనా చిన్న సమాచారం లేదా మీ సొంత మాటలలో (టైప్ చేసి లేదా మాట్లాడి) జవాబు చెబితే నేను మరింత స్పష్టంగా సహాయం చేయగలను.",
            "en": "Share any short answer (by typing or speaking) and I will tailor the next steps specifically for you.",
        }

    # If a real LLM API key is configured, generate a warm, personalized Telugu/English answer!
    llm_provider = "mock-knowledge-agent"
    is_mock = True
    summary = dict(default_summary)

    if qa_summary_lines:
        context_block = "\n".join(qa_summary_lines)
        if language == "en":
            (llm_te, provider_label), (llm_en, _) = await asyncio.gather(
                generate_llm_explanation(
                    user_text=context_block,
                    scenario_category=scenario["category"]["en"],
                    language="te",
                ),
                generate_llm_explanation(
                    user_text=context_block,
                    scenario_category=scenario["category"]["en"],
                    language="en",
                ),
            )
            if llm_en:
                summary["en"] = llm_en
        else:
            llm_te, provider_label = await generate_llm_explanation(
                user_text=context_block,
                scenario_category=scenario["category"]["en"],
                language="te",
            )
        if llm_te:
            summary["te"] = llm_te
            llm_provider = provider_label
            is_mock = False

    if not followup_tips_te:
        followup_tips_te.append("OTP, UPI PIN, పాస్‌వర్డ్ లేదా కార్డ్ నంబర్ ఎవరికీ చెప్పకండి. ఏదైనా అనుమానం ఉంటే మీ బ్యాంక్ అధికారిక నంబర్‌కు మీరే కాల్ చేయండి.")
        followup_tips_en.append("Never share OTP, UPI PIN, passwords, or card details. When unsure, call your bank's official number directly.")

    # Save anonymized follow-up summary back into SQLite for future similar problems
    if case_id is not None:
        safe_summary = redact_sensitive_text(summary.get("en") or summary.get("te") or "")
        update_case_followup(case_id, refined_urgency, safe_summary)

    return {
        "scenario_id": scenario["id"],
        "urgency": refined_urgency,
        "is_mock": is_mock,
        "provider": llm_provider,
        "sensitive_warning": sensitive_warning,
        "summary": summary,
        "actions": combined_actions,
        "official_links": get_official_links(link_ids),
        "followup_tips": {"te": followup_tips_te, "en": followup_tips_en},
    }
