import json
from functools import lru_cache
from pathlib import Path

KB_PATH = Path(__file__).resolve().parent / "scenarios.json"


@lru_cache(maxsize=1)
def load_knowledge_base() -> dict:
    """Load the reviewed bilingual knowledge base JSON from disk."""
    with KB_PATH.open("r", encoding="utf-8") as handle:
        return json.load(handle)


def get_all_scenarios() -> dict:
    return load_knowledge_base()["scenarios"]


def get_scenario(scenario_id: str) -> dict:
    scenarios = get_all_scenarios()
    return scenarios.get(scenario_id, scenarios["general"])


def get_official_links(link_ids: list[str]) -> list[dict]:
    registry = load_knowledge_base()["official_links"]
    return [registry[lid] for lid in link_ids if lid in registry]
