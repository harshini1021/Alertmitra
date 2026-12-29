"""Pure-Python 3-class L2-normalized TF-IDF + Logistic Regression trainer for AlertMitra AI.

Why pure Python + L2-normalized TF-IDF Logistic Regression?
- Zero compiled `.pyd` DLLs (works cleanly with Windows Application Control & Python 3.15+).
- L2-normalizes every document so a 1,800-char email and a 12-word Indian SMS have equal scale.
- Class-weighted cross-entropy prevents majority classes from overpowering minority classes.

Run from backend/ with venv activated:
    python -m app.ml.train

Outputs (never modifies original CSVs):
    backend/app/ml/artifacts/alertmitra_text_model.json
    backend/app/ml/artifacts/model_report.json
"""

import json
import math
import random
import re
from collections import Counter, defaultdict
from pathlib import Path

from app.ml.preprocess import build_clean_dataset

ARTIFACTS_DIR = Path(__file__).resolve().parent / "artifacts"
MODEL_PATH = ARTIFACTS_DIR / "alertmitra_text_model.json"
REPORT_PATH = ARTIFACTS_DIR / "model_report.json"

TOKEN_RE = re.compile(r"[a-z0-9\u0900-\u097F\u0C00-\u0C7F]+", re.IGNORECASE)


def extract_features(text: str) -> Counter:
    """Extract word unigrams, word bigrams, and compact char n-grams (handles Hinglish/typos)."""
    low = (text or "").lower()
    words = TOKEN_RE.findall(low)
    feats: Counter = Counter()

    for w in words:
        if len(w) >= 2:
            feats[f"w:{w}"] += 1

    for i in range(len(words) - 1):
        feats[f"b:{words[i]}_{words[i + 1]}"] += 1

    # Add 4-char subword n-grams for obfuscated words like "l0an", "51ooo", "kyc"
    compact = " ".join(words)[:320]
    for i in range(max(0, len(compact) - 3)):
        gram = compact[i : i + 4]
        if " " not in gram:
            feats[f"c:{gram}"] += 1

    return feats


def stratified_split(records: list[dict], test_ratio: float = 0.20, seed: int = 42):
    """Strict 80/20 stratified train/test split (data already deduplicated beforehand)."""
    rng = random.Random(seed)
    by_label: dict[str, list[dict]] = defaultdict(list)
    for rec in records:
        by_label[rec["label"]].append(rec)

    train_rows: list[dict] = []
    test_rows: list[dict] = []

    for label in sorted(by_label.keys()):
        group = list(by_label[label])
        rng.shuffle(group)
        split_idx = max(1, int(round(len(group) * (1.0 - test_ratio))))
        if split_idx >= len(group) and len(group) > 1:
            split_idx = len(group) - 1
        train_rows.extend(group[:split_idx])
        test_rows.extend(group[split_idx:])

    rng.shuffle(train_rows)
    rng.shuffle(test_rows)
    return train_rows, test_rows


def vectorize_l2(feats: Counter, idf: dict[str, float]) -> dict[str, float]:
    """Compute sublinear TF-IDF vector and L2-normalize it to unit length."""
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


def _softmax(scores: list[float]) -> list[float]:
    max_s = max(scores)
    exps = [math.exp(max(-50.0, s - max_s)) for s in scores]
    total = sum(exps) or 1.0
    return [e / total for e in exps]


def fit_tfidf_logreg(
    train_rows: list[dict],
    max_vocab: int = 18000,
    min_df: int = 2,
    epochs: int = 12,
    lr: float = 0.8,
    l2_reg: float = 1e-4,
) -> dict:
    """Fit smoothed IDF + class-weighted L2-regularized Multinomial Logistic Regression."""
    n_docs = len(train_rows)
    df_counts: Counter = Counter()
    class_doc_counts: Counter = Counter()
    doc_feats: list[tuple[str, Counter]] = []

    for row in train_rows:
        lbl = row["label"]
        feats = extract_features(row["text"])
        doc_feats.append((lbl, feats))
        class_doc_counts[lbl] += 1
        for term in feats.keys():
            df_counts[term] += 1

    # Keep informative vocabulary seen at least min_df times
    kept = [(term, df) for term, df in df_counts.items() if df >= min_df]
    kept.sort(key=lambda pair: pair[1], reverse=True)
    kept = kept[:max_vocab]

    idf = {
        term: round(math.log((1.0 + n_docs) / (1.0 + df)) + 1.0, 5)
        for term, df in kept
    }

    classes = sorted(class_doc_counts.keys())
    n_classes = len(classes)
    c_to_idx = {c: i for i, c in enumerate(classes)}

    # Gentle balanced class weighting so minority promo class is learned cleanly without dominating
    class_weight = {
        c: math.sqrt(n_docs / (n_classes * max(1, class_doc_counts[c])))
        for c in classes
    }

    # Precompute L2-normalized sparse vectors once
    train_vecs = [(c_to_idx[lbl], class_weight[lbl], vectorize_l2(feats, idf)) for lbl, feats in doc_feats]

    weights: list[dict[str, float]] = [{} for _ in range(n_classes)]
    biases = [0.0 for _ in range(n_classes)]
    rng = random.Random(42)

    indices = list(range(len(train_vecs)))
    for epoch in range(epochs):
        rng.shuffle(indices)
        cur_lr = lr / (1.0 + 0.15 * epoch)
        for idx in indices:
            y, cw, vec = train_vecs[idx]
            if not vec:
                continue
            scores = []
            for k in range(n_classes):
                wk = weights[k]
                s = biases[k]
                for term, val in vec.items():
                    wv = wk.get(term)
                    if wv is not None:
                        s += wv * val
                scores.append(s)

            probs = _softmax(scores)
            step = cur_lr * cw
            for k in range(n_classes):
                target = 1.0 if k == y else 0.0
                err = probs[k] - target
                if abs(err) < 1e-6:
                    continue
                biases[k] -= step * err
                wk = weights[k]
                for term, val in vec.items():
                    old = wk.get(term, 0.0)
                    wk[term] = old - step * (err * val + l2_reg * old)

    # Compact rounded weights for fast loading
    compact_weights = {
        classes[k]: {
            term: round(val, 4)
            for term, val in weights[k].items()
            if abs(val) >= 0.01
        }
        for k in range(n_classes)
    }

    return {
        "model_type": "pure_python_tfidf_logreg",
        "classes": classes,
        "idf": idf,
        "biases": {classes[k]: round(biases[k], 5) for k in range(n_classes)},
        "weights": compact_weights,
    }


def predict_one(model: dict, text: str) -> tuple[str, dict[str, float]]:
    feats = extract_features(text)
    vec = vectorize_l2(feats, model["idf"])
    classes = model["classes"]
    scores = []
    for c in classes:
        s = float(model["biases"][c])
        wc = model["weights"][c]
        for term, val in vec.items():
            wv = wc.get(term)
            if wv is not None:
                s += wv * val
        scores.append(s)

    probs_list = _softmax(scores)
    probs = {c: round(p, 4) for c, p in zip(classes, probs_list)}
    best = max(probs.items(), key=lambda pair: pair[1])[0]
    return best, probs


def evaluate(model: dict, test_rows: list[dict]) -> dict:
    classes = model["classes"]
    c_idx = {c: i for i, c in enumerate(classes)}
    cm = [[0 for _ in classes] for _ in classes]
    correct = 0

    for row in test_rows:
        pred, _ = predict_one(model, row["text"])
        actual = row["label"]
        cm[c_idx[actual]][c_idx[pred]] += 1
        if pred == actual:
            correct += 1

    per_class = {}
    f1s = []
    for i, c in enumerate(classes):
        tp = cm[i][i]
        fp = sum(cm[r][i] for r in range(len(classes)) if r != i)
        fn = sum(cm[i][col] for col in range(len(classes)) if col != i)
        support = sum(cm[i])
        prec = tp / (tp + fp) if (tp + fp) > 0 else 0.0
        rec = tp / (tp + fn) if (tp + fn) > 0 else 0.0
        f1 = (2 * prec * rec / (prec + rec)) if (prec + rec) > 0 else 0.0
        f1s.append(f1)
        per_class[c] = {
            "precision": round(prec, 4),
            "recall": round(rec, 4),
            "f1-score": round(f1, 4),
            "support": support,
        }

    total = max(1, len(test_rows))
    return {
        "accuracy": round(correct / total, 4),
        "macro_f1": round(sum(f1s) / max(1, len(f1s)), 4),
        "classification_report": per_class,
        "confusion_matrix": cm,
    }


def train_and_save() -> dict:
    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
    records = build_clean_dataset(max_email_per_class=3500)

    if len(records) < 50:
        raise RuntimeError(
            "Not enough dataset rows found. Place the CSV files in InnoNexus/datasets/ "
            "or OneDrive/Documents/."
        )

    source_counts = dict(Counter(r["source"] for r in records))
    class_counts = dict(Counter(r["label"] for r in records))

    train_rows, test_rows = stratified_split(records, test_ratio=0.20, seed=42)
    model = fit_tfidf_logreg(train_rows)
    metrics = evaluate(model, test_rows)

    with MODEL_PATH.open("w", encoding="utf-8") as handle:
        json.dump(model, handle)

    summary = {
        "model_type": model["model_type"],
        "total_clean_unique_rows": len(records),
        "train_rows": len(train_rows),
        "test_rows": len(test_rows),
        "vocab_size": len(model["idf"]),
        "source_counts": source_counts,
        "class_counts": class_counts,
        "classes": model["classes"],
        **metrics,
        "note": (
            "Offline pure-Python L2-normalized TF-IDF + Logistic Regression model trained on 3 cleaned datasets "
            "(promotional_or_spam is separated from fraud_risk). Preliminary text signal only — "
            "never definitive proof about a phone number or website."
        ),
    }

    with REPORT_PATH.open("w", encoding="utf-8") as handle:
        json.dump(summary, handle, indent=2)

    print("=== AlertMitra ML Training Complete ===")
    print("Model type:", summary["model_type"])
    print("Clean unique rows:", summary["total_clean_unique_rows"])
    print("Train / Test:", summary["train_rows"], "/", summary["test_rows"])
    print("Sources:", summary["source_counts"])
    print("Classes:", summary["class_counts"])
    print(f"Accuracy: {summary['accuracy']} | Macro F1: {summary['macro_f1']}")
    print("Per-class:", json.dumps(summary["classification_report"], indent=2))
    print("Saved model:", MODEL_PATH)
    print("Saved report:", REPORT_PATH)
    return summary


if __name__ == "__main__":
    train_and_save()
