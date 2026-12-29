from datetime import datetime, timezone
from app.agents.safety import (
    detect_sensitive_text,
    redact_sensitive_text,
    OFFICIAL_DISCLAIMER,
)
from app.agents.language import detect_language
from app.agents.classifier import classify_scenario
from app.knowledge_base.loader import get_scenario, get_official_links
from app.services.llm_service import generate_structured_reasoning
from app.db.database import (
    log_interaction,
    save_anonymized_case,
    find_similar_cases,
)


async def run_agent(
    text: str,
    preferred_language: str = "te",
    input_mode: str = "text",
    save_consent: bool = False,
) -> dict:
    """Execute the full modular AlertMitra AI agent pipeline:
    1. Safety check + auto-redaction of secrets/PII
    2. Language detection (Telugu / English / Tanglish)
    3. Classification & urgency (real Gemini LLM when configured, else KB classifier)
    4. Retrieve similar PAST ANONYMIZED cases from SQLite memory
    5. Retrieve reviewed official guidance & verified links from Knowledge Base
    6. Save this auto-redacted problem to SQLite so it helps future similar cases
    """
    sensitive_flag = detect_sensitive_text(text)
    redacted_text = redact_sensitive_text(text)
    detected_lang = detect_language(text, preferred=preferred_language)
    kb_scenario_id, confidence = classify_scenario(text)

    # Pull similar past anonymized cases from SQLite to inform the AI agent
    past_matches = find_similar_cases(kb_scenario_id, limit=3)
    past_context = ""
    if past_matches:
        notes = [c["redacted_problem"][:120] for c in past_matches]
        past_context = (
            f"\nSimilar anonymized cases previously seen in database ({len(past_matches)}): "
            + " | ".join(notes)
        )

    ai_result, provider = await generate_structured_reasoning(
        f"{redacted_text}{past_context}"
    )
    is_mock = ai_result is None

    if ai_result:
        scenario_id = ai_result["scenario_id"]
        kb = get_scenario(scenario_id)
        urgency = ai_result["urgency"]
        explanation = {
            "te": ai_result["explanation_te"] or kb["explanation"]["te"],
            "en": ai_result["explanation_en"] or kb["explanation"]["en"],
        }
        questions = list(kb["clarification_questions"])
        if ai_result["extra_question_te"] or ai_result["extra_question_en"]:
            questions.insert(
                0,
                {
                    "id": "ai_followup_q1",
                    "question": {
                        "te": ai_result["extra_question_te"] or ai_result["extra_question_en"],
                        "en": ai_result["extra_question_en"] or ai_result["extra_question_te"],
                    },
                    "risk_if_yes": "medium",
                    "followup_action": None,
                },
            )
    else:
        scenario_id = kb_scenario_id
        kb = get_scenario(scenario_id)
        urgency = kb["urgency"]
        explanation = dict(kb["explanation"])
        questions = list(kb["clarification_questions"])

    # Log lightweight metadata always; store redacted case text ONLY with explicit consent!
    log_id = log_interaction(
        scenario_id=scenario_id,
        urgency=urgency,
        detected_language=detected_lang,
        input_mode=input_mode,
        is_mock=is_mock,
    )
    case_id = None
    if save_consent:
        case_id = save_anonymized_case(
            scenario_id=scenario_id,
            urgency=urgency,
            detected_language=detected_lang,
            input_mode=input_mode,
            redacted_problem=redacted_text,
            is_mock=is_mock,
        )

    # Reuse initial similar-case lookup when scenario didn't change and no new row was saved
    if scenario_id == kb_scenario_id and case_id is None:
        similar_cases = past_matches
    else:
        similar_cases = find_similar_cases(scenario_id, exclude_id=case_id, limit=3)

    return {
        "id": f"am-{log_id}",
        "case_id": case_id,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "is_mock": is_mock,
        "provider": provider,
        "confidence": confidence if is_mock else 0.9,
        "detected_language": detected_lang,
        "input_mode": input_mode,
        "sensitive_warning": sensitive_flag,
        "scenario_id": kb["id"],
        "urgency": urgency,
        "category": kb["category"],
        "explanation": explanation,
        "verified_info": kb["verified_info"],
        "warning_signs": kb["warning_signs"],
        "clarification_questions": questions,
        "actions": kb["actions"],
        "official_links": get_official_links(kb.get("official_link_ids", [])),
        "similar_cases": similar_cases,
        "disclaimer": OFFICIAL_DISCLAIMER,
    }
