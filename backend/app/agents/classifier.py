from app.knowledge_base.loader import get_all_scenarios


def classify_scenario(text: str) -> tuple[str, float]:
    """Score input against all reviewed knowledge base scenarios.

    Accepts ANY user input cleanly:
    - Matches the 3 core scenarios + extended digital fraud categories
    - Falls back cleanly to 'general' when no strong match is found
    """
    lowered = text.lower()
    scenarios = get_all_scenarios()

    best_id = "general"
    best_score = 0

    for scenario_id, data in scenarios.items():
        if scenario_id == "general":
            continue
        keywords = data.get("keywords", [])
        score = 0
        for kw in keywords:
            if kw.lower() in lowered:
                # Longer phrases carry slightly higher confidence
                score += 2 if " " in kw else 1
        if score > best_score:
            best_score = score
            best_id = scenario_id

    confidence = min(0.95, 0.35 + best_score * 0.15) if best_score > 0 else 0.25
    return best_id, round(confidence, 2)
