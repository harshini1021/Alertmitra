from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from app.core.config import settings
from app.db.database import (
    get_recent_interactions,
    get_recent_cases,
    vote_case_helpful,
    save_consented_incident,
    get_consented_incidents,
    delete_incident_by_id,
    clear_all_incidents,
    clear_interactions,
)
from app.agents.safety import detect_sensitive_text, redact_sensitive_text
from app.knowledge_base.loader import get_all_scenarios, load_knowledge_base
from app.agents.orchestrator import run_agent
from app.agents.clarifier import refine_with_answers
from app.agents.interview_agent import start_interview, advance_interview
from app.agents.indicator_agent import analyze_all_indicators
from app.agents.incident_agent import assess_incident
from app.agents.complaint_agent import build_complaint_draft
from app.agents.reporting_agent import get_reporting_guide
from app.services.sarvam_service import (
    AVAILABLE_TELUGU_VOICES,
    transcribe_with_sarvam,
    synthesize_with_sarvam,
    test_sarvam_connection,
)
from app.services.llm_service import (
    extract_scam_details_from_image,
    test_llm_connection,
)
from app.services.ml_classifier import get_ml_status, predict_text_risk
from app.services.dataset_service import (
    get_dataset_overview,
    import_csv_dataset,
    sync_public_threat_feeds,
    lookup_phone_dataset,
    lookup_email_dataset,
    lookup_domain_dataset,
)
from app.api.schemas import (
    AnalyzeRequest,
    AnalyzeResponse,
    ClarifyRequest,
    ClarifyResponse,
    SpeakRequest,
    InterviewStartRequest,
    InterviewAnswerRequest,
    ScamDetailsRequest,
    IndicatorAnalyzeRequest,
    IncidentAssessRequest,
    ComplaintGenerateRequest,
    ReportingGuideRequest,
    DatasetImportRequest,
    HealthResponse,
)

router = APIRouter(prefix="/api", tags=["AlertMitra API"])


@router.get("/health", response_model=HealthResponse)
def health_check():
    """Confirm backend is running without ever exposing API keys."""
    return HealthResponse(
        status="ok",
        app_name=settings.APP_NAME,
        environment=settings.APP_ENV,
        llm_provider=settings.LLM_PROVIDER,
        llm_configured=settings.is_llm_configured,
        sarvam_configured=settings.is_sarvam_configured,
        database="sqlite-ready",
    )


@router.get("/llm/test")
async def llm_connection_test():
    """Verify the configured LLM provider & API key safely (never leaks secrets)."""
    return await test_llm_connection()


@router.get("/scenarios")
def list_scenarios():
    """Return all supported scenarios loaded from the reviewed Knowledge Base."""
    scenarios = get_all_scenarios()
    return {
        "scenarios": [
            {"id": key, "urgency": val["urgency"], "category": val["category"]}
            for key, val in scenarios.items()
            if key != "general"
        ]
    }


@router.get("/official-links")
def list_official_links():
    """Return verified official Indian cyber/banking reporting portals."""
    kb = load_knowledge_base()
    return {"links": list(kb["official_links"].values())}


@router.post("/analyze", response_model=AnalyzeResponse)
async def analyze_situation(payload: AnalyzeRequest):
    """Run the modular AlertMitra AI agent on ANY user digital safety input."""
    return await run_agent(
        text=payload.text,
        preferred_language=payload.language,
        input_mode=payload.input_mode,
        save_consent=payload.save_consent,
    )


@router.post("/clarify", response_model=ClarifyResponse)
async def clarify_situation(payload: ClarifyRequest):
    """Refine urgency, simple Telugu-first guidance, checklist, and official links
    using quick Yes/No choices OR free-form Telugu/English voice/text answers.
    """
    return await refine_with_answers(
        scenario_id=payload.scenario_id,
        answers=payload.answers,
        extra_note=payload.extra_note,
        language=payload.language,
        case_id=payload.case_id,
    )


@router.post("/interview/start")
async def interview_start(payload: InterviewStartRequest):
    """Start a stateful, AI-driven adaptive voice interview from the user's problem."""
    return await start_interview(
        initial_text=payload.initial_text,
        language=payload.language,
    )


@router.post("/interview/answer")
async def interview_answer(payload: InterviewAnswerRequest):
    """Process one answer in the adaptive interview and return the next contextual question."""
    return await advance_interview(
        state=payload.state,
        answer=payload.answer,
        language=payload.language,
        skip=payload.skip,
    )


@router.get("/voice/options")
def list_voice_options():
    """Return warm regional-style Telugu/Indian voices for Sarvam Bulbul v3."""
    return {"voices": AVAILABLE_TELUGU_VOICES, "default": "kavitha"}


@router.get("/voice/test")
async def voice_connection_test():
    """Verify SARVAM_API_KEY safely with a tiny Telugu TTS check (never leaks secrets)."""
    return await test_sarvam_connection()


MAX_AUDIO_UPLOAD_BYTES = 25 * 1024 * 1024
MAX_IMAGE_UPLOAD_BYTES = 8 * 1024 * 1024


@router.post("/voice/transcribe")
async def voice_transcribe(
    file: UploadFile = File(...),
    language: str = Form("te"),
):
    """Convert recorded audio to text via Sarvam AI Saaras STT (when key is set)."""
    audio_bytes = await file.read(MAX_AUDIO_UPLOAD_BYTES + 1)
    if not audio_bytes:
        raise HTTPException(status_code=400, detail="Uploaded audio file is empty.")
    if len(audio_bytes) > MAX_AUDIO_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Audio file is too large (max 25 MB).")

    lang_code = "te-IN" if language == "te" else "en-IN"
    try:
        return await transcribe_with_sarvam(
            audio_bytes=audio_bytes,
            filename=file.filename or "recording.webm",
            content_type=file.content_type or "audio/webm",
            language_code=lang_code,
        )
    except Exception:
        raise HTTPException(
            status_code=502,
            detail="Sarvam AI transcription request failed. Check backend configuration.",
        )


@router.post("/voice/speak")
async def voice_speak(payload: SpeakRequest):
    """Convert guidance text to speech via Sarvam AI Bulbul TTS (when key is set)."""
    lang_code = "te-IN" if payload.language == "te" else "en-IN"
    try:
        return await synthesize_with_sarvam(
            text=payload.text,
            language_code=lang_code,
            speaker=payload.speaker,
            pace=payload.pace,
        )
    except Exception:
        raise HTTPException(
            status_code=502,
            detail="Sarvam AI speech synthesis failed. Check backend configuration.",
        )


@router.post("/incidents")
def create_incident(payload: ScamDetailsRequest):
    """Save structured scam details ONLY after explicit user consent.

    Secrets (OTPs, PINs, passwords, full card numbers) are scrubbed from free text
    before writing to SQLite.
    """
    if not payload.consent:
        raise HTTPException(
            status_code=400,
            detail="Explicit user consent is required before saving incident data.",
        )

    combined = f"{payload.message_text} {payload.scammer_questions} {payload.notes}"
    had_sensitive = detect_sensitive_text(combined)

    safe_record = {
        "channel": payload.channel.strip(),
        "incident_when": payload.incident_when.strip(),
        "suspected_phone": payload.suspected_phone.strip(),
        "suspected_email": payload.suspected_email.strip(),
        "suspicious_url": payload.suspicious_url.strip(),
        "message_text": redact_sensitive_text(payload.message_text) if payload.message_text.strip() else "",
        "scammer_questions": redact_sensitive_text(payload.scammer_questions) if payload.scammer_questions.strip() else "",
        "financial_loss_amount": payload.financial_loss_amount.strip(),
        "transaction_ref": payload.transaction_ref.strip(),
        "actions_taken": redact_sensitive_text(payload.actions_taken) if payload.actions_taken.strip() else "",
        "notes": redact_sensitive_text(payload.notes) if payload.notes.strip() else "",
    }
    incident_id = save_consented_incident(safe_record)
    return {
        "id": incident_id,
        "saved": True,
        "sensitive_redacted": had_sensitive,
        "message": "Incident saved locally with consent (secrets redacted).",
    }


@router.get("/incidents")
def list_incidents(limit: int = 20):
    """List user-consented stored incidents."""
    safe_limit = max(1, min(limit, 50))
    return {"items": get_consented_incidents(safe_limit)}


@router.delete("/incidents/{incident_id}")
def delete_incident(incident_id: int):
    """Delete a single stored incident record."""
    deleted = delete_incident_by_id(incident_id)
    if deleted == 0:
        raise HTTPException(status_code=404, detail="Incident not found.")
    return {"deleted": deleted, "id": incident_id}


@router.delete("/incidents")
def delete_all_incidents():
    """Delete ALL stored consented incident records."""
    deleted = clear_all_incidents()
    return {"deleted": deleted}


@router.post("/indicators/analyze")
async def analyze_indicators(payload: IndicatorAnalyzeRequest):
    """Run separate phone, email, URL (untrusted/never opened), and message analyzers."""
    return await analyze_all_indicators(
        phone=payload.phone,
        email=payload.email,
        url=payload.url,
        message_text=payload.message_text,
        scammer_questions=payload.scammer_questions,
    )


@router.post("/incident/assess")
async def incident_assess(payload: IncidentAssessRequest):
    """Multi-step explainable classification (12 categories) & personalized action plan."""
    return await assess_incident(
        description=payload.description,
        interview_facts=payload.interview_facts,
        scam_details=payload.scam_details,
        language=payload.language,
    )


@router.post("/complaint/generate")
def complaint_generate(payload: ComplaintGenerateRequest):
    """Generate editable Telugu & English formal complaint drafts (no secrets, no invented facts)."""
    return build_complaint_draft(
        scam_details=payload.scam_details,
        interview_facts=payload.interview_facts,
        incident_assessment=payload.incident_assessment,
        completed_actions=payload.completed_actions,
        description=payload.description,
    )


@router.post("/reporting/guide")
def reporting_guide(payload: ReportingGuideRequest):
    """Return Andhra Pradesh / India official reporting options & field-by-field mapping."""
    return get_reporting_guide(recommended_id=payload.recommended_id)


@router.get("/dataset/overview")
def dataset_overview(limit: int = 40):
    """Return SQLite fraud_registry statistics and sample records."""
    safe_limit = max(1, min(limit, 100))
    return get_dataset_overview(limit=safe_limit)


@router.get("/dataset/lookup")
def dataset_lookup(indicator_type: str, value: str):
    """Quick lookup of a single phone, email, or domain in SQLite fraud_registry."""
    itype = indicator_type.strip().lower()
    if itype == "phone":
        match = lookup_phone_dataset(value)
    elif itype == "email":
        match = lookup_email_dataset(value)
    else:
        match = lookup_domain_dataset(value)
    return {"found": bool(match), "match": match}


@router.post("/dataset/import")
def dataset_import(payload: DatasetImportRequest):
    """Import real public fraud indicator CSV rows into SQLite fraud_registry."""
    imported = import_csv_dataset(payload.csv_text, source_name=payload.source_name)
    return {
        "imported": imported,
        "source_name": payload.source_name,
        "overview": get_dataset_overview(limit=20),
    }


@router.post("/dataset/sync-public-feeds")
async def dataset_sync_public_feeds():
    """Fetch real public phishing & malware domain feeds (OpenPhish + URLhaus) into SQLite."""
    return await sync_public_threat_feeds(max_per_feed=250)


@router.get("/ml/status")
def ml_model_status():
    """Return offline 3-class ML text-risk model status & metrics (non-sensitive)."""
    return get_ml_status()


@router.post("/indicators/extract-image")
async def extract_indicator_image(file: UploadFile = File(...)):
    """Extract visible message/phone/email/URL from an uploaded SMS/WhatsApp screenshot."""
    content_type = (file.content_type or "image/jpeg").split(";", 1)[0].strip().lower()
    if content_type not in {"image/jpeg", "image/jpg", "image/png", "image/webp"}:
        raise HTTPException(
            status_code=400,
            detail="Please upload a PNG, JPG, or WEBP screenshot image.",
        )

    image_bytes = await file.read(MAX_IMAGE_UPLOAD_BYTES + 1)
    if not image_bytes:
        raise HTTPException(status_code=400, detail="Uploaded image file is empty.")
    if len(image_bytes) > MAX_IMAGE_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Image is too large (max 8 MB).")

    try:
        return await extract_scam_details_from_image(
            image_bytes=image_bytes,
            mime_type="image/jpeg" if content_type == "image/jpg" else content_type,
        )
    except Exception:
        raise HTTPException(
            status_code=502,
            detail="Could not extract text from the screenshot right now. Please paste the text manually.",
        )


@router.get("/cases")
def list_saved_cases(limit: int = 15):
    """Return recent AUTO-REDACTED problem cases stored in SQLite for future reuse."""
    safe_limit = max(1, min(limit, 50))
    return {"items": get_recent_cases(safe_limit)}


@router.post("/cases/{case_id}/helpful")
def mark_case_helpful(case_id: int):
    """Mark a past anonymized case as helpful so future matches rank it higher."""
    votes = vote_case_helpful(case_id)
    if votes is None:
        raise HTTPException(status_code=404, detail="Saved case not found.")
    return {"case_id": case_id, "helpful_votes": votes}


@router.get("/history")
def get_history(limit: int = 10):
    """Return recent NON-SENSITIVE interaction metadata from SQLite."""
    safe_limit = max(1, min(limit, 50))
    return {"items": get_recent_interactions(safe_limit)}


@router.delete("/history")
def delete_history():
    """Clear prototype interaction logs."""
    deleted = clear_interactions()
    return {"deleted": deleted}
