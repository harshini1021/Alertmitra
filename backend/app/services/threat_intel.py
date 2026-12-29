import base64
from app.core.config import settings
from app.core.http_client import get_http_client

SAFE_BROWSING_ENDPOINT = "https://safebrowsing.googleapis.com/v4/threatMatches:find"
VIRUSTOTAL_URL_ENDPOINT = "https://www.virustotal.com/api/v3/urls"


async def check_url_safe_browsing(url: str) -> dict:
    """Query Google Safe Browsing API v4 for a URL WITHOUT ever opening the URL.

    Returns honest unavailability when GOOGLE_SAFE_BROWSING_API_KEY is not set.
    """
    if not settings.is_safe_browsing_configured:
        return {"configured": False, "source": "Google Safe Browsing", "matched": False, "threats": []}

    body = {
        "client": {"clientId": "alertmitra-ai", "clientVersion": "1.0.0"},
        "threatInfo": {
            "threatTypes": [
                "MALWARE",
                "SOCIAL_ENGINEERING",
                "UNWANTED_SOFTWARE",
                "POTENTIALLY_HARMFUL_APPLICATION",
            ],
            "platformTypes": ["ANY_PLATFORM"],
            "threatEntryTypes": ["URL"],
            "threatEntries": [{"url": url}],
        },
    }

    try:
        client = get_http_client()
        resp = await client.post(
            SAFE_BROWSING_ENDPOINT,
            headers={"X-Goog-Api-Key": settings.GOOGLE_SAFE_BROWSING_API_KEY},
            json=body,
            timeout=12.0,
        )
        resp.raise_for_status()
        data = resp.json()
        matches = data.get("matches") or []
        threat_types = sorted({m.get("threatType", "UNKNOWN") for m in matches})
        return {
            "configured": True,
            "checked": True,
            "source": "Google Safe Browsing",
            "matched": bool(matches),
            "threats": threat_types,
        }
    except Exception:
        return {
            "configured": True,
            "checked": False,
            "source": "Google Safe Browsing",
            "matched": False,
            "threats": [],
            "error": "Lookup failed or timed out.",
        }


async def check_url_virustotal(url: str) -> dict:
    """Check existing VirusTotal URL report by URL ID WITHOUT submitting or opening the URL."""
    if not settings.is_virustotal_configured:
        return {
            "configured": False,
            "source": "VirusTotal",
            "malicious": 0,
            "suspicious": 0,
        }

    url_id = base64.urlsafe_b64encode(url.encode("utf-8")).decode("ascii").rstrip("=")
    try:
        client = get_http_client()
        resp = await client.get(
            f"{VIRUSTOTAL_URL_ENDPOINT}/{url_id}",
            headers={"x-apikey": settings.VIRUSTOTAL_API_KEY},
            timeout=12.0,
        )
        if resp.status_code == 404:
            return {
                "configured": True,
                "checked": True,
                "found": False,
                "source": "VirusTotal",
                "malicious": 0,
                "suspicious": 0,
            }
        resp.raise_for_status()
        stats = (
            resp.json()
            .get("data", {})
            .get("attributes", {})
            .get("last_analysis_stats", {})
        )
        return {
            "configured": True,
            "checked": True,
            "found": True,
            "source": "VirusTotal",
            "malicious": int(stats.get("malicious", 0)),
            "suspicious": int(stats.get("suspicious", 0)),
            "harmless": int(stats.get("harmless", 0)),
        }
    except Exception:
        return {
            "configured": True,
            "checked": False,
            "source": "VirusTotal",
            "malicious": 0,
            "suspicious": 0,
            "error": "Lookup failed or timed out.",
        }
