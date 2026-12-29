"""Optional offline ML text-risk classifier service for AlertMitra AI.

Loads the pure-Python TF-IDF + Multinomial Naive Bayes JSON model if present.
Zero compiled DLL dependencies — never blocked by Windows Application Control
and never breaks FastAPI or the voice assistant if untrained.
"""

import json
import math
import re
from collections import Counter
from pathlib import Path

MODEL_PATH = Path(__file__).resolve().parents[1] / "ml" / "artifacts" / "alertmitra_text_model.json"
REPORT_PATH = Path(__file__).resolve().parents[1] / "ml" / "artifacts" / "model_report.json"

TOKEN_RE = re.compile(r"[a-z0-9\u0900-\u097F\u0C00-\u0C7F]+", re.IGNORECASE)

_LOADED = None
_LOADED_MTIME = None
_REPORT_CACHE = None
_REPORT_MTIME = None


def _extract_features(text: str) -> Counter:
    low = (text or "").lower()
    words = TOKEN_RE.findall(low)
    feats: Counter = Counter()
    for w in words:
        if len(w) >= 2:
            feats[f"w:{w}"] += 1
    for i in range(len(words) - 1):
        feats[f"b:{words[i]}_{words[i + 1]}"] += 1
    compact = " ".join(words)[:320]
    for i in range(max(0, len(compact) - 3)):
        gram = compact[i : i + 4]
        if " " not in gram:
            feats[f"c:{gram}"] += 1
    return feats


def _ensure_loaded():
    """Load the ML model JSON, automatically reloading if retrained on disk."""
    global _LOADED, _LOADED_MTIME
    try:
        current_mtime = MODEL_PATH.stat().st_mtime
        if _LOADED is not None and _LOADED_MTIME == current_mtime:
            return _LOADED
        with MODEL_PATH.open("r", encoding="utf-8") as handle:
            _LOADED = json.load(handle)
        _LOADED_MTIME = current_mtime
    except Exception:
        _LOADED = None
        _LOADED_MTIME = None
    return _LOADED


def _load_report() -> dict:
    """Load and cache model_report.json, auto-reloading when modified."""
    global _REPORT_CACHE, _REPORT_MTIME
    try:
        current_mtime = REPORT_PATH.stat().st_mtime
        if _REPORT_CACHE is not None and _REPORT_MTIME == current_mtime:
            return _REPORT_CACHE
        with REPORT_PATH.open("r", encoding="utf-8") as handle:
            _REPORT_CACHE = json.load(handle)
        _REPORT_MTIME = current_mtime
    except Exception:
        _REPORT_CACHE = {}
        _REPORT_MTIME = None
    return _REPORT_CACHE


def get_ml_status() -> dict:
    """Return status & evaluation summary of the offline ML text model."""
    model = _ensure_loaded()
    report = _load_report()
    return {
        "model_available": model is not None,
        "model_type": report.get("model_type"),
        "model_path": str(MODEL_PATH.name),
        "classes": model.get("classes", []) if model else [],
        "accuracy": report.get("accuracy"),
        "macro_f1": report.get("macro_f1"),
        "total_clean_unique_rows": report.get("total_clean_unique_rows"),
        "source_counts": report.get("source_counts"),
        "class_counts": report.get("class_counts"),
        "note": (
            "Offline pure-Python ML text-risk estimate (spam != fraud). "
            "Never claims a phone number or website is fraudulent by itself."
        ),
    }


def _vectorize_l2(feats: Counter, idf: dict[str, float]) -> dict[str, float]:
    vec: dict[str, float] = {}
    sq_sum = 0.0
    for term, count in feats.items():
        idf_val = idf.get(term)
        if idf_val is None:
            continue
        w = (1.0 + math.log(count)) * idf_val
        vec[term] = w
        sq_sum += w * w
    if sq_sum > 0.0:
        inv_norm = 1.0 / math.sqrt(sq_sum)
        for term in vec:
            vec[term] *= inv_norm
    return vec


def predict_text_risk(text: str) -> dict:
    """Classify text into safe_or_normal / promotional_or_spam / fraud_risk."""
    cleaned = (text or "").strip()
    model = _ensure_loaded()
    if not model or len(cleaned) < 6:
        return {
            "available": False,
            "label": "unavailable",
            "confidence": 0.0,
            "probabilities": {},
        }

    feats = _extract_features(cleaned)
    classes = model["classes"]

    if model.get("model_type") == "pure_python_tfidf_logreg":
        vec = _vectorize_l2(feats, model["idf"])
        raw_scores = []
        for c in classes:
            s = float(model["biases"][c])
            wc = model["weights"][c]
            for term, val in vec.items():
                wv = wc.get(term)
                if wv is not None:
                    s += wv * val
            raw_scores.append(s)
        max_s = max(raw_scores) if raw_scores else 0.0
        exps = [math.exp(max(-50.0, s - max_s)) for s in raw_scores]
        total = sum(exps) or 1.0
        probs = {c: round(e / total, 4) for c, e in zip(classes, exps)}
    else:
        # Backward compatibility with older Naive Bayes JSON artifacts
        idf = model["idf"]
        scores: dict[str, float] = {}
        for c in classes:
            s = float(model["log_priors"][c])
            ll = model["log_likelihoods"][c]
            default_lp = float(model["default_log_prob"][c])
            for term, count in feats.items():
                if term not in idf:
                    continue
                tf_w = (1.0 + math.log(count)) * idf[term]
                s += tf_w * ll.get(term, default_lp)
            scores[c] = s
        max_s = max(scores.values()) if scores else 0.0
        exps_map = {c: math.exp(max(-60.0, scores[c] - max_s)) for c in classes}
        total = sum(exps_map.values()) or 1.0
        probs = {c: round(exps_map[c] / total, 4) for c in classes}

    best_label, best_conf = max(probs.items(), key=lambda pair: pair[1])

    return {
        "available": True,
        "label": best_label,
        "confidence": best_conf,
        "probabilities": probs,
        "source": "offline_ml_text_model",
    }
