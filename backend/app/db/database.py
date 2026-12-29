import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from app.core.config import settings


@contextmanager
def get_connection():
    """Open a SQLite connection, commit on success, rollback on error, and ALWAYS close it."""
    conn = sqlite3.connect(settings.sqlite_path, timeout=10.0)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db() -> None:
    """Create non-sensitive tables for AlertMitra AI.

    Privacy design:
    - Raw user messages with secrets/PII are NEVER stored.
    - `saved_cases` stores ONLY auto-redacted problem descriptions so AlertMitra
      can reference similar past patterns to improve future guidance.
    """
    with get_connection() as conn:
        conn.execute("PRAGMA journal_mode=WAL")
        conn.execute("PRAGMA synchronous=NORMAL")
        conn.execute("PRAGMA busy_timeout=5000")
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS interaction_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                created_at TEXT NOT NULL,
                scenario_id TEXT NOT NULL,
                urgency TEXT NOT NULL,
                detected_language TEXT NOT NULL,
                input_mode TEXT NOT NULL,
                is_mock INTEGER NOT NULL DEFAULT 1
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS saved_cases (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                created_at TEXT NOT NULL,
                scenario_id TEXT NOT NULL,
                urgency TEXT NOT NULL,
                detected_language TEXT NOT NULL,
                input_mode TEXT NOT NULL,
                redacted_problem TEXT NOT NULL,
                followup_summary TEXT NOT NULL DEFAULT '',
                helpful_votes INTEGER NOT NULL DEFAULT 0,
                is_mock INTEGER NOT NULL DEFAULT 1
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS incidents (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                created_at TEXT NOT NULL,
                consent_given INTEGER NOT NULL DEFAULT 1,
                channel TEXT NOT NULL DEFAULT '',
                incident_when TEXT NOT NULL DEFAULT '',
                suspected_phone TEXT NOT NULL DEFAULT '',
                suspected_email TEXT NOT NULL DEFAULT '',
                suspicious_url TEXT NOT NULL DEFAULT '',
                message_text TEXT NOT NULL DEFAULT '',
                scammer_questions TEXT NOT NULL DEFAULT '',
                financial_loss_amount TEXT NOT NULL DEFAULT '',
                transaction_ref TEXT NOT NULL DEFAULT '',
                actions_taken TEXT NOT NULL DEFAULT '',
                notes TEXT NOT NULL DEFAULT ''
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS fraud_registry (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                indicator_type TEXT NOT NULL,
                normalized_value TEXT NOT NULL,
                display_value TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'flagged',
                category TEXT NOT NULL DEFAULT 'Suspected Fraud',
                report_count INTEGER NOT NULL DEFAULT 1,
                source TEXT NOT NULL DEFAULT 'imported_dataset',
                notes TEXT NOT NULL DEFAULT '',
                updated_at TEXT NOT NULL,
                UNIQUE(indicator_type, normalized_value)
            )
            """
        )
        conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_fraud_registry_lookup ON fraud_registry(indicator_type, normalized_value)"
        )
        conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_saved_cases_scenario ON saved_cases(scenario_id, helpful_votes DESC, id DESC)"
        )


def log_interaction(
    scenario_id: str,
    urgency: str,
    detected_language: str,
    input_mode: str = "text",
    is_mock: bool = True,
) -> int:
    """Insert a lightweight, non-sensitive log row."""
    now_iso = datetime.now(timezone.utc).isoformat()
    with get_connection() as conn:
        cursor = conn.execute(
            """
            INSERT INTO interaction_logs
                (created_at, scenario_id, urgency, detected_language, input_mode, is_mock)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (now_iso, scenario_id, urgency, detected_language, input_mode, int(is_mock)),
        )
        conn.commit()
        return int(cursor.lastrowid)


def save_anonymized_case(
    scenario_id: str,
    urgency: str,
    detected_language: str,
    input_mode: str,
    redacted_problem: str,
    is_mock: bool = True,
) -> int:
    """Persist an auto-redacted problem record to help future similar cases."""
    now_iso = datetime.now(timezone.utc).isoformat()
    with get_connection() as conn:
        cursor = conn.execute(
            """
            INSERT INTO saved_cases
                (created_at, scenario_id, urgency, detected_language, input_mode, redacted_problem, is_mock)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                now_iso,
                scenario_id,
                urgency,
                detected_language,
                input_mode,
                redacted_problem,
                int(is_mock),
            ),
        )
        conn.commit()
        return int(cursor.lastrowid)


def update_case_followup(case_id: int, urgency: str, followup_summary: str) -> None:
    """Store the anonymized follow-up resolution summary for a saved case."""
    with get_connection() as conn:
        conn.execute(
            """
            UPDATE saved_cases
            SET urgency = ?, followup_summary = ?
            WHERE id = ?
            """,
            (urgency, followup_summary[:500], case_id),
        )
        conn.commit()


def vote_case_helpful(case_id: int) -> int | None:
    """Increment the helpful counter for a past anonymized case. Returns None if not found."""
    with get_connection() as conn:
        cursor = conn.execute(
            "UPDATE saved_cases SET helpful_votes = helpful_votes + 1 WHERE id = ?",
            (case_id,),
        )
        if cursor.rowcount == 0:
            return None
        row = conn.execute(
            "SELECT helpful_votes FROM saved_cases WHERE id = ?",
            (case_id,),
        ).fetchone()
        return int(row["helpful_votes"]) if row else 0


def find_similar_cases(scenario_id: str, exclude_id: int | None = None, limit: int = 3) -> list[dict]:
    """Retrieve recent anonymized cases matching the same fraud category."""
    with get_connection() as conn:
        if exclude_id is not None:
            rows = conn.execute(
                """
                SELECT id, created_at, scenario_id, urgency, detected_language,
                       redacted_problem, followup_summary, helpful_votes
                FROM saved_cases
                WHERE scenario_id = ? AND id != ?
                ORDER BY helpful_votes DESC, id DESC
                LIMIT ?
                """,
                (scenario_id, exclude_id, limit),
            ).fetchall()
        else:
            rows = conn.execute(
                """
                SELECT id, created_at, scenario_id, urgency, detected_language,
                       redacted_problem, followup_summary, helpful_votes
                FROM saved_cases
                WHERE scenario_id = ?
                ORDER BY helpful_votes DESC, id DESC
                LIMIT ?
                """,
                (scenario_id, limit),
            ).fetchall()
    return [dict(row) for row in rows]


def get_recent_cases(limit: int = 15) -> list[dict]:
    """Fetch recent anonymized problem cases for review/reuse."""
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT id, created_at, scenario_id, urgency, detected_language,
                   input_mode, redacted_problem, followup_summary, helpful_votes, is_mock
            FROM saved_cases
            ORDER BY id DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()
    return [
        {
            **dict(row),
            "is_mock": bool(row["is_mock"]),
        }
        for row in rows
    ]


def get_recent_interactions(limit: int = 10) -> list[dict]:
    """Fetch recent non-sensitive interaction summaries."""
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT id, created_at, scenario_id, urgency, detected_language, input_mode, is_mock
            FROM interaction_logs
            ORDER BY id DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()
    return [
        {
            "id": row["id"],
            "created_at": row["created_at"],
            "scenario_id": row["scenario_id"],
            "urgency": row["urgency"],
            "detected_language": row["detected_language"],
            "input_mode": row["input_mode"],
            "is_mock": bool(row["is_mock"]),
        }
        for row in rows
    ]


def save_consented_incident(record: dict) -> int:
    """Persist structured scam details ONLY after explicit user consent."""
    now_iso = datetime.now(timezone.utc).isoformat()
    with get_connection() as conn:
        cursor = conn.execute(
            """
            INSERT INTO incidents (
                created_at, consent_given, channel, incident_when,
                suspected_phone, suspected_email, suspicious_url,
                message_text, scammer_questions, financial_loss_amount,
                transaction_ref, actions_taken, notes
            )
            VALUES (?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                now_iso,
                record.get("channel", "")[:100],
                record.get("incident_when", "")[:160],
                record.get("suspected_phone", "")[:40],
                record.get("suspected_email", "")[:160],
                record.get("suspicious_url", "")[:400],
                record.get("message_text", "")[:1500],
                record.get("scammer_questions", "")[:800],
                record.get("financial_loss_amount", "")[:80],
                record.get("transaction_ref", "")[:120],
                record.get("actions_taken", "")[:600],
                record.get("notes", "")[:800],
            ),
        )
        conn.commit()
        return int(cursor.lastrowid)


def get_consented_incidents(limit: int = 20) -> list[dict]:
    """Fetch user-consented incident records from SQLite."""
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT id, created_at, channel, incident_when,
                   suspected_phone, suspected_email, suspicious_url,
                   message_text, scammer_questions, financial_loss_amount,
                   transaction_ref, actions_taken, notes
            FROM incidents
            ORDER BY id DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()
    return [dict(row) for row in rows]


def delete_incident_by_id(incident_id: int) -> int:
    """Delete a single stored incident record."""
    with get_connection() as conn:
        cursor = conn.execute("DELETE FROM incidents WHERE id = ?", (incident_id,))
        conn.commit()
        return int(cursor.rowcount)


def clear_all_incidents() -> int:
    """Delete ALL stored incident records."""
    with get_connection() as conn:
        cursor = conn.execute("DELETE FROM incidents")
        conn.commit()
        return int(cursor.rowcount)


def upsert_registry_records_bulk(records: list[dict]) -> int:
    """Insert or update many normalized fraud_registry records in a single transaction."""
    if not records:
        return 0
    now_iso = datetime.now(timezone.utc).isoformat()
    rows = [
        (
            r["indicator_type"],
            r["normalized_value"],
            str(r["display_value"])[:300],
            r.get("status", "flagged"),
            str(r.get("category", "Suspected Fraud"))[:160],
            max(0, int(r.get("report_count", 1))),
            str(r.get("source", "imported_dataset"))[:120],
            str(r.get("notes", ""))[:500],
            now_iso,
        )
        for r in records
    ]
    with get_connection() as conn:
        conn.executemany(
            """
            INSERT INTO fraud_registry
                (indicator_type, normalized_value, display_value, status, category, report_count, source, notes, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(indicator_type, normalized_value) DO UPDATE SET
                report_count = MAX(fraud_registry.report_count, excluded.report_count),
                category = CASE WHEN excluded.category != '' THEN excluded.category ELSE fraud_registry.category END,
                notes = CASE WHEN excluded.notes != '' THEN excluded.notes ELSE fraud_registry.notes END,
                updated_at = excluded.updated_at
            """,
            rows,
        )
    return len(rows)


def upsert_registry_record(
    indicator_type: str,
    normalized_value: str,
    display_value: str,
    status: str = "flagged",
    category: str = "Suspected Fraud",
    report_count: int = 1,
    source: str = "imported_dataset",
    notes: str = "",
) -> None:
    """Insert or update a normalized record in the local fraud_registry dataset."""
    upsert_registry_records_bulk([
        {
            "indicator_type": indicator_type,
            "normalized_value": normalized_value,
            "display_value": display_value,
            "status": status,
            "category": category,
            "report_count": report_count,
            "source": source,
            "notes": notes,
        }
    ])


def lookup_registry(indicator_type: str, normalized_value: str) -> dict | None:
    """Look up an exact normalized phone, email, or domain in SQLite fraud_registry."""
    with get_connection() as conn:
        row = conn.execute(
            """
            SELECT id, indicator_type, normalized_value, display_value, status,
                   category, report_count, source, notes, updated_at
            FROM fraud_registry
            WHERE indicator_type = ? AND normalized_value = ?
            LIMIT 1
            """,
            (indicator_type, normalized_value),
        ).fetchone()
    return dict(row) if row else None


def get_registry_stats() -> dict:
    """Return counts of records in the local fraud_registry grouped by source & type."""
    with get_connection() as conn:
        total = conn.execute("SELECT COUNT(*) FROM fraud_registry").fetchone()[0]
        by_type_rows = conn.execute(
            "SELECT indicator_type, status, COUNT(*) as cnt FROM fraud_registry GROUP BY indicator_type, status"
        ).fetchall()
        by_source_rows = conn.execute(
            "SELECT source, COUNT(*) as cnt FROM fraud_registry GROUP BY source"
        ).fetchall()
    return {
        "total_records": int(total),
        "by_type_status": [dict(r) for r in by_type_rows],
        "by_source": [dict(r) for r in by_source_rows],
    }


def list_registry_records(limit: int = 50, source: str = "") -> list[dict]:
    """List records from fraud_registry for transparent inspection."""
    with get_connection() as conn:
        if source.strip():
            rows = conn.execute(
                """
                SELECT id, indicator_type, display_value, status, category, report_count, source, notes, updated_at
                FROM fraud_registry
                WHERE source = ?
                ORDER BY id DESC
                LIMIT ?
                """,
                (source.strip(), limit),
            ).fetchall()
        else:
            rows = conn.execute(
                """
                SELECT id, indicator_type, display_value, status, category, report_count, source, notes, updated_at
                FROM fraud_registry
                ORDER BY status ASC, id DESC
                LIMIT ?
                """,
                (limit,),
            ).fetchall()
    return [dict(r) for r in rows]


def clear_interactions() -> int:
    """Delete all stored prototype interaction logs and saved anonymized cases."""
    with get_connection() as conn:
        c1 = conn.execute("DELETE FROM interaction_logs")
        c2 = conn.execute("DELETE FROM saved_cases")
        conn.commit()
        return int(c1.rowcount + c2.rowcount)
