from pathlib import Path


# ============================================================
# MediRescue AI - Emergency Knowledge Base
# ============================================================

BASE_DIR = Path(__file__).resolve().parents[2]
KNOWLEDGE_DIR = BASE_DIR / "data" / "medical_knowledge"


KNOWLEDGE_FILES = {
    "CARDIAC": "cardiac.txt",
    "TRAUMA": "trauma.txt",
    "NEUROLOGICAL": "neurological.txt",
    "PEDIATRIC": "pediatric.txt",
    "GENERAL": "general_emergency.txt",
}


def get_knowledge_path(emergency_type: str) -> Path:
    """
    Return the knowledge-base file associated with an emergency type.
    """

    emergency_type = emergency_type.upper().strip()

    filename = KNOWLEDGE_FILES.get(
        emergency_type,
        KNOWLEDGE_FILES["GENERAL"]
    )

    return KNOWLEDGE_DIR / filename


def load_knowledge(emergency_type: str) -> str:
    """
    Load emergency guidance from the local knowledge base.

    This is the retrieval layer used by the RAG system.
    """

    file_path = get_knowledge_path(emergency_type)

    if not file_path.exists():
        return (
            "No specific emergency knowledge was found. "
            "Seek professional emergency medical assistance."
        )

    try:
        return file_path.read_text(
            encoding="utf-8"
        ).strip()

    except Exception as exc:
        return (
            "Emergency knowledge could not be loaded. "
            f"Error: {exc}"
        )


def list_available_knowledge() -> list[str]:
    """
    Return the emergency types currently available
    in the knowledge base.
    """

    available = []

    for emergency_type, filename in KNOWLEDGE_FILES.items():

        file_path = KNOWLEDGE_DIR / filename

        if file_path.exists():
            available.append(emergency_type)

    return available


def knowledge_base_status() -> dict:
    """
    Return useful information about the local
    MediRescue emergency knowledge base.
    """

    available = list_available_knowledge()

    return {
        "knowledge_base": "MediRescue Emergency Knowledge Base",
        "directory": str(KNOWLEDGE_DIR),
        "total_categories": len(KNOWLEDGE_FILES),
        "available_categories": available,
        "missing_categories": [
            emergency_type
            for emergency_type in KNOWLEDGE_FILES
            if emergency_type not in available
        ],
    }