import asyncio
import csv
import io
import json
import re
from pathlib import Path
from urllib.parse import urlparse
from app.core.http_client import get_http_client
from app.db.database import (
    upsert_registry_records_bulk,
    lookup_registry,
    get_registry_stats,
    list_registry_records,
)

SEED_PATH = Path(__file__).resolve().parents[1] / "knowledge_base" / "seed_indicators.json"


def normalize_phone(raw: str) -> str:
    """Normalize Indian/international phone numbers to consistent lookup keys."""
    compact = re.sub(r"[\s\-().]", "", (raw or "").strip())
    digits = re.sub(r"\D", "", compact)
    if not digits:
        return ""
    if digits == "1930" or digits == "112":
        return digits
    if len(digits) == 10 and digits[0] in "6789":
        return f"+91{digits}"
    if len(digits) == 12 and digits.startswith("91"):
        return f"+{digits}"
    if compact.startswith("+"):
        return f"+{digits}"
    return digits


def normalize_email(raw: str) -> str:
    return (raw or "").strip().lower()


def normalize_domain(raw: str) -> str:
    text = (raw or "").strip().lower()
    if not text:
        return ""
    candidate = text if re.match(r"^[a-z][a-z0-9+.-]*://", text) else f"https://{text}"
    parsed = urlparse(candidate)
    host = (parsed.hostname or "").lower()
    if host.startswith("www."):
        host = host[4:]
    return host


def normalize_indicator(indicator_type: str, value: str) -> str:
    if indicator_type == "phone":
        return normalize_phone(value)
    if indicator_type == "email":
        return normalize_email(value)
    if indicator_type in ("domain", "url"):
        return normalize_domain(value)
    return (value or "").strip().lower()


def seed_fraud_registry() -> int:
    """Load starter official domains + clearly labeled synthetic test records into SQLite."""
    if not SEED_PATH.exists():
        return 0
    with SEED_PATH.open("r", encoding="utf-8") as handle:
        payload = json.load(handle)
    records = payload.get("records", [])
    bulk_rows = []
    for rec in records:
        itype = rec.get("indicator_type", "").strip().lower()
        if itype == "url":
            itype = "domain"
        raw_val = rec.get("value", "")
        norm = normalize_indicator(itype, raw_val)
        if not norm:
            continue
        bulk_rows.append({
            "indicator_type": itype,
            "normalized_value": norm,
            "display_value": raw_val,
            "status": rec.get("status", "flagged"),
            "category": rec.get("category", "Suspected Fraud"),
            "report_count": int(rec.get("report_count", 1)),
            "source": rec.get("source", "sample_test_dataset"),
            "notes": rec.get("notes", ""),
        })
    return upsert_registry_records_bulk(bulk_rows)


def lookup_phone_dataset(phone: str) -> dict | None:
    norm = normalize_phone(phone)
    return lookup_registry("phone", norm) if norm else None


def lookup_email_dataset(email: str) -> dict | None:
    norm = normalize_email(email)
    return lookup_registry("email", norm) if norm else None


def lookup_domain_dataset(url_or_domain: str) -> dict | None:
    """Match exact host or parent domain (e.g., online.sbi.co.in -> sbi.co.in)."""
    host = normalize_domain(url_or_domain)
    if not host:
        return None
    exact = lookup_registry("domain", host)
    if exact:
        return exact
    parts = host.split(".")
    # Check parent domain only when safe (at least 2 labels, or .gov.in / .co.in / .org.in)
    if len(parts) >= 3:
        parent2 = ".".join(parts[-2:])
        parent3 = ".".join(parts[-3:])
        for parent in (parent3, parent2):
            if parent in ("gov.in", "co.in", "org.in", "com", "net", "org"):
                continue
            found = lookup_registry("domain", parent)
            if found:
                return found
    return None


def import_csv_dataset(csv_text: str, source_name: str = "imported_csv_dataset") -> int:
    """Import real public fraud indicator CSV records.

    Supported columns: indicator_type (or type: phone/email/domain/url), value,
    optional category, status (flagged/official), report_count, notes.
    """
    reader = csv.DictReader(io.StringIO(csv_text.strip()))
    clean_source = source_name.strip() or "imported_csv_dataset"
    bulk_rows = []
    for row in reader:
        itype = (row.get("indicator_type") or row.get("type") or "").strip().lower()
        raw_val = (row.get("value") or row.get("indicator") or row.get("number") or row.get("url") or "").strip()
        if itype == "url":
            itype = "domain"
        if itype not in ("phone", "email", "domain") or not raw_val:
            continue
        norm = normalize_indicator(itype, raw_val)
        if not norm:
            continue
        raw_reports = str(row.get("report_count") or "1").strip()
        try:
            rep = int(raw_reports)
        except ValueError:
            rep = 1
        bulk_rows.append({
            "indicator_type": itype,
            "normalized_value": norm,
            "display_value": raw_val,
            "status": (row.get("status") or "flagged").strip().lower(),
            "category": (row.get("category") or "Imported Fraud Dataset").strip(),
            "report_count": rep,
            "source": clean_source,
            "notes": (row.get("notes") or "").strip(),
        })
    return upsert_registry_records_bulk(bulk_rows)


def get_dataset_overview(limit: int = 40) -> dict:
    return {
        "stats": get_registry_stats(),
        "sample_records": list_registry_records(limit=limit),
    }


async def sync_public_threat_feeds(max_per_feed: int = 250) -> dict:
    """Fetch real public phishing/malware domain feeds (OpenPhish & URLhaus) into SQLite.

    Note: Real Indian telecom fraud phone-number lists (1930 / Chakshu) are not
    publicly downloadable for citizen privacy; this syncs real verified URL/domain feeds.
    """
    feeds = [
        {
            "name": "openphish_public",
            "url": "https://www.openphish.com/feed.txt",
            "category": "Active Phishing Domain (OpenPhish)",
        },
        {
            "name": "urlhaus_public",
            "url": "https://urlhaus.abuse.ch/downloads/text/",
            "category": "Malware Distribution Domain (URLhaus)",
        },
    ]

    client = get_http_client()

    async def _fetch_feed(feed: dict) -> tuple[dict, list[dict]]:
        rows: list[dict] = []
        seen_hosts: set[str] = set()
        try:
            resp = await client.get(feed["url"], timeout=20.0, follow_redirects=True)
            resp.raise_for_status()
            for line in resp.text.splitlines():
                raw = line.strip()
                if not raw or raw.startswith("#"):
                    continue
                host = normalize_domain(raw)
                if not host or "." not in host or host in seen_hosts:
                    continue
                seen_hosts.add(host)
                rows.append({
                    "indicator_type": "domain",
                    "normalized_value": host,
                    "display_value": host,
                    "status": "flagged",
                    "category": feed["category"],
                    "report_count": 1,
                    "source": feed["name"],
                    "notes": "Synced from real public threat-intelligence feed.",
                })
                if len(rows) >= max_per_feed:
                    break
            return ({"feed": feed["name"], "status": "ok", "imported": len(rows)}, rows)
        except Exception:
            return ({"feed": feed["name"], "status": "unreachable", "imported": 0}, [])

    results = await asyncio.gather(*[_fetch_feed(feed) for feed in feeds])
    summary = [status for status, _ in results]
    all_rows = [row for _, rows in results for row in rows]
    total_imported = upsert_registry_records_bulk(all_rows)

    return {
        "total_imported": total_imported,
        "feeds": summary,
        "overview": get_dataset_overview(limit=25),
    }
