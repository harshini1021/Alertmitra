import asyncio
import re
import httpx
from app.core.config import settings
from app.core.http_client import get_http_client

SARVAM_STT_URL = "https://api.sarvam.ai/speech-to-text"
SARVAM_TTS_URL = "https://api.sarvam.ai/text-to-speech"

# Warm South-Indian / Telugu-friendly Bulbul v3 voices users can choose from
AVAILABLE_TELUGU_VOICES = [
    {"id": "kavitha", "label": {"te": "కవిత (సహజమైన మహిళా గొంతు)", "en": "Kavitha (Warm Female)"}},
    {"id": "roopa", "label": {"te": "రూప (మృదువైన మహిళా గొంతు)", "en": "Roopa (Gentle Female)"}},
    {"id": "shruti", "label": {"te": "శ్రుతి (స్పష్టమైన మహిళా గొంతు)", "en": "Shruti (Clear Female)"}},
    {"id": "mani", "label": {"te": "మణి (సహజమైన పురుష గొంతు)", "en": "Mani (Warm Male)"}},
    {"id": "vijay", "label": {"te": "విజయ్ (గంభీరమైన పురుష గొంతు)", "en": "Vijay (Calm Male)"}},
    {"id": "gokul", "label": {"te": "గోకుల్ (స్నేహపూర్వక పురుష గొంతు)", "en": "Gokul (Friendly Male)"}},
]
ALLOWED_SPEAKERS = {v["id"] for v in AVAILABLE_TELUGU_VOICES} | {
    "shubh", "ritu", "priya", "simran", "kavya", "anand", "soham", "aditya"
}


def split_text_for_tts(text: str, max_chunk_chars: int = 480) -> list[str]:
    """Split long Telugu/English text at natural sentence boundaries for smooth TTS.

    Prevents Sarvam Bulbul from truncating long guidance or questions.
    """
    cleaned = re.sub(r"\s+", " ", (text or "").strip())
    if not cleaned:
        return []
    if len(cleaned) <= max_chunk_chars:
        return [cleaned]

    # Split on sentence punctuation (., !, ?, Telugu danda ।, newline)
    sentences = re.split(r"(?<=[.!?।])\s+", cleaned)
    chunks: list[str] = []
    current = ""

    for sentence in sentences:
        s = sentence.strip()
        if not s:
            continue
        if len(s) > max_chunk_chars:
            # Break very long sentence on commas/spaces
            words = s.split(" ")
            for word in words:
                if len(current) + len(word) + 1 <= max_chunk_chars:
                    current = f"{current} {word}".strip()
                else:
                    if current:
                        chunks.append(current)
                    current = word[:max_chunk_chars]
        elif len(current) + len(s) + 1 <= max_chunk_chars:
            current = f"{current} {s}".strip()
        else:
            if current:
                chunks.append(current)
            current = s

    if current:
        chunks.append(current)

    # Cap to 5 chunks per call so responses stay fast and bounded
    return chunks[:5]


async def transcribe_with_sarvam(
    audio_bytes: bytes,
    filename: str,
    content_type: str,
    language_code: str = "te-IN",
) -> dict:
    """Convert audio bytes into text using Sarvam AI Saaras STT.

    Requires SARVAM_API_KEY in backend/.env.
    """
    if not settings.is_sarvam_configured:
        return {
            "configured": False,
            "provider": "sarvam-not-configured",
            "transcript": "",
            "message": (
                "SARVAM_API_KEY is not set in backend/.env yet. "
                "Using browser speech recognition preview on the frontend."
            ),
        }

    headers = {"api-subscription-key": settings.SARVAM_API_KEY}

    # Sarvam rejects parameterized MIME types like "audio/webm;codecs=opus" — strip parameters!
    clean_content_type = (content_type or "audio/webm").split(";", 1)[0].strip() or "audio/webm"
    clean_filename = filename or "recording.webm"
    if "." not in clean_filename:
        clean_filename = "recording.webm"

    # Try current Saaras v4 first, fallback to v3 if needed
    client = get_http_client()
    last_resp = None
    for model in ("saaras:v4", "saaras:v3"):
        files = {
            "file": (
                clean_filename,
                audio_bytes,
                clean_content_type,
            )
        }
        data = {
            "language_code": language_code,
            "model": model,
            "mode": "transcribe",
        }
        response = await client.post(
            SARVAM_STT_URL, headers=headers, files=files, data=data, timeout=60.0
        )
        if response.status_code in (400, 404, 415, 422) and model == "saaras:v4":
            last_resp = response
            continue
        response.raise_for_status()
        payload = response.json()
        return {
            "configured": True,
            "provider": f"sarvam-{model}",
            "transcript": payload.get("transcript", "").strip(),
            "language_code": payload.get("language_code", language_code),
        }
    if last_resp is not None:
        last_resp.raise_for_status()

    return {"configured": True, "provider": "sarvam-saaras", "transcript": ""}


async def _synthesize_single_chunk(
    client: httpx.AsyncClient,
    chunk: str,
    language_code: str,
    speaker: str,
    pace: float,
) -> str | None:
    headers = {
        "api-subscription-key": settings.SARVAM_API_KEY,
        "Content-Type": "application/json",
    }
    body = {
        "text": chunk,
        "target_language_code": language_code,
        "speaker": speaker,
        "model": "bulbul:v3",
        "pace": pace,
        "temperature": 0.72,
    }
    response = await client.post(SARVAM_TTS_URL, headers=headers, json=body, timeout=40.0)
    if response.status_code in (400, 422):
        legacy_body = {
            "inputs": [chunk],
            "target_language_code": language_code,
            "speaker": speaker,
            "model": "bulbul:v3",
            "pace": pace,
        }
        response = await client.post(SARVAM_TTS_URL, headers=headers, json=legacy_body, timeout=40.0)
    response.raise_for_status()
    payload = response.json()
    audios = payload.get("audios") or []
    return audios[0] if audios else None


async def synthesize_with_sarvam(
    text: str,
    language_code: str = "te-IN",
    speaker: str = "kavitha",
    pace: float = 0.94,
) -> dict:
    """Convert text (including multi-sentence responses) to natural speech using Sarvam Bulbul."""
    if not settings.is_sarvam_configured:
        return {
            "configured": False,
            "provider": "sarvam-not-configured",
            "audio_base64": None,
            "audio_segments": [],
            "message": (
                "SARVAM_API_KEY is not set in backend/.env yet. "
                "Using browser speech synthesis preview on the frontend."
            ),
        }

    chunks = split_text_for_tts(text, max_chunk_chars=480)
    if not chunks:
        return {
            "configured": True,
            "provider": "sarvam-bulbul:v3",
            "audio_base64": None,
            "audio_segments": [],
            "mime_type": "audio/wav",
        }

    chosen_speaker = speaker if speaker in ALLOWED_SPEAKERS else "kavitha"
    safe_pace = max(0.75, min(float(pace or 0.94), 1.35))

    client = get_http_client()
    results = await asyncio.gather(
        *[
            _synthesize_single_chunk(
                client=client,
                chunk=chunk,
                language_code=language_code,
                speaker=chosen_speaker,
                pace=safe_pace,
            )
            for chunk in chunks
        ]
    )
    segments = [clip for clip in results if clip]

    return {
        "configured": True,
        "provider": f"sarvam-bulbul:v3 ({chosen_speaker})",
        "speaker": chosen_speaker,
        "audio_base64": segments[0] if segments else None,
        "audio_segments": segments,
        "chunk_count": len(segments),
        "mime_type": "audio/wav",
    }


async def test_sarvam_connection() -> dict:
    """Safely verify SARVAM_API_KEY via a tiny Bulbul Telugu TTS ping."""
    if not settings.is_sarvam_configured:
        return {
            "configured": False,
            "connected": False,
            "provider": "sarvam",
            "message": "SARVAM_API_KEY is not set in backend/.env yet.",
        }

    try:
        result = await synthesize_with_sarvam(
            text="నమస్కారం అండీ, మీ భద్రతే మా మొదటి ప్రాధాన్యత.",
            language_code="te-IN",
            speaker="kavitha",
        )
        has_audio = bool(result.get("audio_base64"))
        return {
            "configured": True,
            "connected": has_audio,
            "provider": result.get("provider", "sarvam-bulbul"),
            "audio_received": has_audio,
            "message": (
                "Sarvam AI voice connection succeeded!"
                if has_audio
                else "Connected, but no audio returned."
            ),
        }
    except httpx.HTTPStatusError as exc:
        return {
            "configured": True,
            "connected": False,
            "provider": "sarvam",
            "status_code": exc.response.status_code,
            "message": "Sarvam AI rejected the request. Check SARVAM_API_KEY in backend/.env.",
        }
    except Exception:
        return {
            "configured": True,
            "connected": False,
            "provider": "sarvam",
            "message": "Could not reach Sarvam AI. Check internet connection and backend/.env.",
        }
