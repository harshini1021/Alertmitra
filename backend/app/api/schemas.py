from typing import Literal
from pydantic import BaseModel, Field


class BilingualText(BaseModel):
    te: str
    en: str


class BilingualList(BaseModel):
    te: list[str]
    en: list[str]


class ActionItem(BaseModel):
    id: str
    title: BilingualText
    desc: BilingualText


class ClarificationQuestion(BaseModel):
    id: str
    question: BilingualText
    placeholder: BilingualText | None = None
    risk_if_yes: Literal["high", "medium", "low"] = "medium"
    followup_action: ActionItem | None = None


class OfficialLink(BaseModel):
    id: str
    label: BilingualText
    desc: BilingualText
    url: str
    display: str
    type: Literal["phone", "external"]


class AnalyzeRequest(BaseModel):
    text: str = Field(..., min_length=3, max_length=8000)
    language: Literal["te", "en"] = "te"
    input_mode: Literal["voice", "text"] = "text"
    save_consent: bool = False


class SimilarCaseItem(BaseModel):
    id: int
    created_at: str
    scenario_id: str
    urgency: str
    detected_language: str
    redacted_problem: str
    followup_summary: str = ""
    helpful_votes: int = 0


class AnalyzeResponse(BaseModel):
    id: str
    case_id: int | None = None
    timestamp: str
    is_mock: bool
    provider: str
    confidence: float
    detected_language: Literal["te", "en"]
    input_mode: Literal["voice", "text"]
    sensitive_warning: bool
    scenario_id: str
    urgency: Literal["high", "medium", "low"]
    category: BilingualText
    explanation: BilingualText
    verified_info: BilingualText
    warning_signs: BilingualList
    clarification_questions: list[ClarificationQuestion]
    actions: list[ActionItem]
    official_links: list[OfficialLink]
    similar_cases: list[SimilarCaseItem] = Field(default_factory=list)
    disclaimer: BilingualText


class ClarifyRequest(BaseModel):
    scenario_id: str
    case_id: int | None = None
    # Accepts quick values ("yes" / "no" / "unsure") OR ANY free-form Telugu/English text/voice reply
    answers: dict[str, str] = Field(default_factory=dict)
    extra_note: str = Field(default="", max_length=1500)
    language: Literal["te", "en"] = "te"


class ClarifyResponse(BaseModel):
    scenario_id: str
    urgency: Literal["high", "medium", "low"]
    is_mock: bool
    provider: str
    sensitive_warning: bool
    summary: BilingualText
    actions: list[ActionItem]
    official_links: list[OfficialLink]
    followup_tips: BilingualList


class SpeakRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=2500)
    language: Literal["te", "en"] = "te"
    speaker: str = "kavitha"
    pace: float = 0.94


class InterviewStartRequest(BaseModel):
    initial_text: str = Field(..., min_length=3, max_length=8000)
    language: Literal["te", "en"] = "te"


class InterviewAnswerRequest(BaseModel):
    state: dict
    answer: str = Field(default="", max_length=4000)
    language: Literal["te", "en"] = "te"
    skip: bool = False


class ScamDetailsRequest(BaseModel):
    consent: bool = False
    channel: str = Field(default="", max_length=100)
    incident_when: str = Field(default="", max_length=160)
    suspected_phone: str = Field(default="", max_length=40)
    suspected_email: str = Field(default="", max_length=160)
    suspicious_url: str = Field(default="", max_length=400)
    message_text: str = Field(default="", max_length=2000)
    scammer_questions: str = Field(default="", max_length=1000)
    financial_loss_amount: str = Field(default="", max_length=80)
    transaction_ref: str = Field(default="", max_length=120)
    actions_taken: str = Field(default="", max_length=600)
    notes: str = Field(default="", max_length=1000)


class IndicatorAnalyzeRequest(BaseModel):
    phone: str = Field(default="", max_length=40)
    email: str = Field(default="", max_length=160)
    url: str = Field(default="", max_length=500)
    message_text: str = Field(default="", max_length=2500)
    scammer_questions: str = Field(default="", max_length=1000)


class IncidentAssessRequest(BaseModel):
    description: str = Field(default="", max_length=2500)
    interview_facts: dict = Field(default_factory=dict)
    scam_details: dict = Field(default_factory=dict)
    language: Literal["te", "en"] = "te"


class ComplaintGenerateRequest(BaseModel):
    description: str = Field(default="", max_length=2500)
    scam_details: dict = Field(default_factory=dict)
    interview_facts: dict = Field(default_factory=dict)
    incident_assessment: dict = Field(default_factory=dict)
    completed_actions: list[str] = Field(default_factory=list)


class ReportingGuideRequest(BaseModel):
    recommended_id: str = "financial_fraud_1930"


class DatasetImportRequest(BaseModel):
    csv_text: str = Field(..., min_length=5, max_length=200000)
    source_name: str = Field(default="imported_csv_dataset", max_length=100)


class HealthResponse(BaseModel):
    status: str
    app_name: str
    environment: str
    llm_provider: str
    llm_configured: bool
    sarvam_configured: bool
    database: str
