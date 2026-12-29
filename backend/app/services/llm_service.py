import base64
import json
import re
import httpx
from app.core.config import settings
from app.core.http_client import get_http_client

_CODE_FENCE_START_RE = re.compile(r"^```(?:json)?\s*")
_CODE_FENCE_END_RE = re.compile(r"\s*```$")
_JSON_OBJECT_RE = re.compile(r"\{.*\}", re.DOTALL)

ALLOWED_SCENARIOS = {
    "bank_call",
    "money_debited",
    "suspicious_message",
    "job_investment_scam",
    "digital_arrest_impersonation",
    "account_takeover",
    "general",
}
ALLOWED_URGENCIES = {"high", "medium", "low"}

SYSTEM_PROMPT = (
    "You are AlertMitra AI, a warm, calm, trustworthy Telugu-first bilingual "
    "digital fraud awareness assistant for Indian citizens. "
    "When writing Telugu, write NATURAL, WARM, REGIONAL EVERYDAY SPOKEN TELUGU "
    "(like a kind, helpful neighbor in Andhra Pradesh / Telangana speaking politely — "
    "avoid stiff textbook or heavy Sanskritized words; simple familiar English loanwords like "
    "OTP, UPI, PhonePe, link, app, bank, call are completely fine and easier to understand). "
    "When writing English, use very simple, clear words that elders and beginners understand easily. "
    "Safety rules (MANDATORY): "
    "1) Never ask for OTP, UPI PIN, passwords, CVV, full card numbers, or remote-access codes. "
    "2) Never claim a call/message is definitely genuine or fraudulent without verification. "
    "3) Never promise recovery of lost money. "
    "4) Never invent phone numbers, procedures, or URLs. "
    "5) Only mention 1930, https://cybercrime.gov.in, https://www.sancharsaathi.gov.in, "
    "https://cms.rbi.org.in, or https://www.npci.org.in when relevant. "
    "Reply in 2-4 very simple, comforting sentences in the requested language."
)

STRUCTURED_SYSTEM_PROMPT = (
    SYSTEM_PROMPT
    + "\nReturn ONLY valid JSON (no markdown fences) matching this exact schema:\n"
    '{\n'
    '  "scenario_id": "bank_call | money_debited | suspicious_message | job_investment_scam | digital_arrest_impersonation | account_takeover | general",\n'
    '  "urgency": "high | medium | low",\n'
    '  "explanation_te": "2-4 very simple, warm everyday Telugu sentences explaining what might be happening and safe reassurance",\n'
    '  "explanation_en": "2-4 simple, clear English sentences explaining what might be happening and safe reassurance",\n'
    '  "extra_question_te": "One helpful, safe open-ended follow-up question in simple Telugu (never ask OTP/PIN/password/card digits)",\n'
    '  "extra_question_en": "Same helpful open-ended follow-up question in simple English"\n'
    '}'
)


async def _call_llm(system_prompt: str, user_prompt: str, max_tokens: int = 500) -> tuple[str | None, str]:
    """Send a prompt to the configured LLM provider using backend env keys only."""
    if not settings.is_llm_configured:
        return None, "mock-knowledge-agent"

    provider = settings.LLM_PROVIDER

    client = get_http_client()
    if provider == "gemini":
        # Try user-specified model first, else try high-availability Gemini models on 503/429
        candidate_models = (
            [settings.LLM_MODEL]
            if settings.LLM_MODEL
            else ["gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-flash-latest"]
        )
        last_error = None
        for model in candidate_models:
            url = (
                f"https://generativelanguage.googleapis.com/v1beta/models/"
                f"{model}:generateContent"
            )
            resp = await client.post(
                url,
                timeout=25.0,
                headers={
                    "x-goog-api-key": settings.LLM_API_KEY,
                    "Content-Type": "application/json",
                },
                json={
                    "systemInstruction": {"parts": [{"text": system_prompt}]},
                    "contents": [{"parts": [{"text": user_prompt}]}],
                    "generationConfig": {"temperature": 0.25, "maxOutputTokens": max_tokens},
                },
            )
            if resp.status_code in (429, 503, 404) and len(candidate_models) > 1:
                last_error = resp
                continue
            resp.raise_for_status()
            data = resp.json()
            text = (
                data.get("candidates", [{}])[0]
                .get("content", {})
                .get("parts", [{}])[0]
                .get("text")
            )
            return (text.strip() if text else None), f"gemini:{model}"

        if last_error is not None:
            last_error.raise_for_status()

    if provider in ("openai", "groq", "custom"):
        if provider == "groq":
            base_url = "https://api.groq.com/openai/v1/chat/completions"
            default_model = "llama-3.1-8b-instant"
        elif provider == "openai":
            base_url = "https://api.openai.com/openai/v1/chat/completions"
            default_model = "gpt-4o-mini"
        else:
            if not settings.LLM_BASE_URL:
                return None, "custom-missing-base-url"
            base_url = settings.LLM_BASE_URL
            default_model = ""

        model = settings.LLM_MODEL or default_model
        if not model:
            return None, "custom-missing-model"

        resp = await client.post(
            base_url,
            timeout=25.0,
            headers={
                "Authorization": f"Bearer {settings.LLM_API_KEY}",
                "Content-Type": "application/json",
            },
            json={
                "model": model,
                "messages": [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
                "temperature": 0.25,
                "max_tokens": max_tokens,
            },
        )
        resp.raise_for_status()
        data = resp.json()
        text = data["choices"][0]["message"]["content"]
        return (text.strip() if text else None), f"{provider}:{model}"

    return None, "mock-knowledge-agent"


def _extract_json(raw: str) -> dict | None:
    """Safely parse JSON even if a model wraps it in markdown code fences or prose."""
    cleaned = _CODE_FENCE_START_RE.sub("", (raw or "").strip())
    cleaned = _CODE_FENCE_END_RE.sub("", cleaned)
    try:
        parsed = json.loads(cleaned)
        return parsed if isinstance(parsed, dict) else None
    except json.JSONDecodeError:
        match = _JSON_OBJECT_RE.search(cleaned)
        if not match:
            return None
        try:
            parsed = json.loads(match.group(0))
            return parsed if isinstance(parsed, dict) else None
        except json.JSONDecodeError:
            return None


async def generate_structured_reasoning(user_text: str) -> tuple[dict | None, str]:
    """Perform full AI classification, urgency estimation, bilingual explanation,
    and safe follow-up question generation when an LLM key is configured.
    """
    if not settings.is_llm_configured:
        return None, "mock-knowledge-agent"

    try:
        raw, provider_label = await _call_llm(
            STRUCTURED_SYSTEM_PROMPT,
            f"Citizen message: {user_text}",
            max_tokens=550,
        )
        if not raw:
            return None, f"{settings.LLM_PROVIDER}-fallback-kb"

        data = _extract_json(raw)
        if not data:
            return None, f"{settings.LLM_PROVIDER}-fallback-kb"

        scenario_id = str(data.get("scenario_id", "general")).strip()
        if scenario_id not in ALLOWED_SCENARIOS:
            scenario_id = "general"

        urgency = str(data.get("urgency", "medium")).strip().lower()
        if urgency not in ALLOWED_URGENCIES:
            urgency = "medium"

        return {
            "scenario_id": scenario_id,
            "urgency": urgency,
            "explanation_te": str(data.get("explanation_te", "")).strip(),
            "explanation_en": str(data.get("explanation_en", "")).strip(),
            "extra_question_te": str(data.get("extra_question_te", "")).strip(),
            "extra_question_en": str(data.get("extra_question_en", "")).strip(),
        }, provider_label
    except Exception:
        return None, f"{settings.LLM_PROVIDER}-fallback-kb"


async def generate_llm_explanation(
    user_text: str,
    scenario_category: str,
    language: str,
) -> tuple[str | None, str]:
    """Generate a concise bilingual follow-up explanation via the configured LLM."""
    if not settings.is_llm_configured:
        return None, "mock-knowledge-agent"

    lang_name = "simple, everyday spoken Telugu" if language == "te" else "simple, clear English"
    prompt = (
        f"Possible scenario: {scenario_category}\n"
        f"User description / answers: {user_text}\n"
        f"Write a short, warm, easy-to-understand safety reply in {lang_name}."
    )
    try:
        return await _call_llm(SYSTEM_PROMPT, prompt, max_tokens=320)
    except Exception:
        return None, f"{settings.LLM_PROVIDER}-fallback-kb"


INTERVIEW_SYSTEM_PROMPT = (
    "You are AlertMitra AI, an intelligent, warm, calm Telugu-first cybercrime response interviewer for citizens in India (Andhra Pradesh). "
    "Read the user's problem and conversation history carefully. "
    "RULES (STRICT): "
    "1) NEVER ask a question that the user already answered in their description or earlier turns. "
    "2) Ask ONLY ONE short, directly relevant question that actually helps decide whether this is fraud or not and what action to take. "
    "3) If the incident involves a phone call/SMS/WhatsApp and the phone number is NOT given yet, consider asking for the phone number. "
    "4) If a website link/email is mentioned without the URL/address, ask for it (warn NOT to open the link). "
    "5) NEVER ask for OTP, UPI PIN, ATM PIN, CVV, passwords, or remote-access codes. Only ask Yes/No whether they shared it. "
    "6) If you already have enough information to judge whether it looks like fraud and recommend safe actions (usually 2-4 questions), set done=true. "
    "7) Write Telugu in simple, warm, everyday spoken Andhra/Telangana Telugu (easy for elders). "
    "Return ONLY valid JSON (no markdown fences):\n"
    '{\n'
    '  "done": false,\n'
    '  "acknowledgment_te": "1 short comforting sentence acknowledging what they just said",\n'
    '  "acknowledgment_en": "1 short comforting sentence in simple English",\n'
    '  "next_question_id": "short_snake_case_id",\n'
    '  "next_question_te": "ONE relevant next question in simple spoken Telugu (or empty if done=true)",\n'
    '  "next_question_en": "Same question in simple English (or empty if done=true)",\n'
    '  "verdict_hint": "high_risk | suspicious | likely_safe | needs_more_info"\n'
    '}'
)


async def generate_next_interview_step(
    conversation_summary: str,
    asked_ids: list[str],
    turn_count: int,
) -> tuple[dict | None, str]:
    """Use the configured LLM to genuinely understand the user's problem and decide
    ONLY the single most useful next question (or conclude when ready for a verdict).
    """
    if not settings.is_llm_configured:
        return None, "rule-based-interviewer"

    user_prompt = (
        f"Conversation turns asked so far ({turn_count}): {asked_ids}\n"
        f"Problem & answers:\n{conversation_summary}\n\n"
        "Decide the single most useful next question (or done=true if enough to assess fraud risk)."
    )
    try:
        raw, label = await _call_llm(INTERVIEW_SYSTEM_PROMPT, user_prompt, max_tokens=420)
        if not raw:
            return None, f"{settings.LLM_PROVIDER}-fallback"
        data = _extract_json(raw)
        if not data:
            return None, f"{settings.LLM_PROVIDER}-fallback"
        return {
            "done": bool(data.get("done", False)),
            "acknowledgment_te": str(data.get("acknowledgment_te", "")).strip(),
            "acknowledgment_en": str(data.get("acknowledgment_en", "")).strip(),
            "next_question_id": str(data.get("next_question_id", f"ai_q_{turn_count + 1}")).strip()[:40],
            "next_question_te": str(data.get("next_question_te", "")).strip(),
            "next_question_en": str(data.get("next_question_en", "")).strip(),
            "verdict_hint": str(data.get("verdict_hint", "needs_more_info")).strip(),
        }, label
    except Exception:
        return None, f"{settings.LLM_PROVIDER}-fallback"


async def test_llm_connection() -> dict:
    """Safely verify that the configured LLM API key works without exposing secrets."""
    if not settings.is_llm_configured:
        return {
            "configured": False,
            "connected": False,
            "provider": settings.LLM_PROVIDER,
            "message": (
                "LLM_PROVIDER is set to 'mock' or LLM_API_KEY is missing in backend/.env. "
                "Add LLM_PROVIDER=gemini and your LLM_API_KEY to activate real AI reasoning."
            ),
        }

    try:
        reply, label = await _call_llm(
            "Reply with exactly: OK",
            "Health check",
            max_tokens=16,
        )
        return {
            "configured": True,
            "connected": bool(reply),
            "provider": label,
            "sample_reply": (reply or "")[:40],
            "message": "Real AI LLM connection succeeded!" if reply else "Empty reply received.",
        }
    except httpx.HTTPStatusError as exc:
        code = exc.response.status_code
        if code in (503, 429):
            msg = f"Provider is temporarily busy (HTTP {code}). Wait a moment and refresh, or try setting LLM_MODEL in backend/.env."
        else:
            msg = "LLM API rejected the request. Check LLM_API_KEY, LLM_PROVIDER, or LLM_MODEL in backend/.env."
        return {
            "configured": True,
            "connected": False,
            "provider": settings.LLM_PROVIDER,
            "status_code": code,
            "message": msg,
        }
    except Exception:
        return {
            "configured": True,
            "connected": False,
            "provider": settings.LLM_PROVIDER,
            "message": "Could not reach the configured LLM provider. Check internet connection and backend/.env.",
        }


async def extract_scam_details_from_image(
    image_bytes: bytes,
    mime_type: str = "image/jpeg",
) -> dict:
    """Extract visible message text, phone, email, and URL from a screenshot via Gemini Vision.

    Strictly passive extraction: never opens URLs and never requests or returns OTPs/PINs/passwords.
    """
    if not settings.is_llm_configured or settings.LLM_PROVIDER != "gemini":
        return {
            "configured": False,
            "message": "Screenshot text extraction requires LLM_PROVIDER=gemini with LLM_API_KEY in backend/.env.",
            "message_text": "",
            "phone": "",
            "email": "",
            "url": "",
        }

    b64_data = base64.b64encode(image_bytes).decode("ascii")
    clean_mime = (mime_type or "image/jpeg").split(";", 1)[0].strip() or "image/jpeg"
    prompt = (
        "Read this screenshot of an SMS, WhatsApp message, email, or call log. "
        "Extract ONLY what is clearly visible (do NOT invent anything). "
        "If an OTP, PIN, password, or CVV appears, replace it with [REDACTED]. "
        "Return ONLY valid JSON (no markdown fences) with keys:\n"
        '{"message_text": "exact visible message body", "phone": "sender phone if visible else empty", '
        '"email": "sender email if visible else empty", "url": "any visible URL else empty"}'
    )

    candidate_models = (
        [settings.LLM_MODEL]
        if settings.LLM_MODEL
        else ["gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-flash-latest"]
    )

    client = get_http_client()
    last_error = None
    for model in candidate_models:
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{model}:generateContent"
        )
        resp = await client.post(
            url,
            timeout=30.0,
            headers={
                "x-goog-api-key": settings.LLM_API_KEY,
                "Content-Type": "application/json",
            },
            json={
                "contents": [
                    {
                        "parts": [
                            {"text": prompt},
                            {
                                "inline_data": {
                                    "mime_type": clean_mime,
                                    "data": b64_data,
                                }
                            },
                        ]
                    }
                ],
                "generationConfig": {"temperature": 0.1, "maxOutputTokens": 600},
            },
        )
        if resp.status_code in (429, 503, 404) and len(candidate_models) > 1:
            last_error = resp
            continue
        resp.raise_for_status()
        data = resp.json()
        raw_text = (
            data.get("candidates", [{}])[0]
            .get("content", {})
            .get("parts", [{}])[0]
            .get("text", "")
        )
        parsed = _extract_json(raw_text) or {}
        return {
            "configured": True,
            "provider": f"gemini:{model}",
            "message_text": str(parsed.get("message_text") or "").strip(),
            "phone": str(parsed.get("phone") or "").strip(),
            "email": str(parsed.get("email") or "").strip(),
            "url": str(parsed.get("url") or "").strip(),
        }
    if last_error is not None:
        last_error.raise_for_status()

    return {
        "configured": True,
        "message_text": "",
        "phone": "",
        "email": "",
        "url": "",
    }
