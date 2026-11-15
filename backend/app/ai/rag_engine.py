from pathlib import Path
from typing import List, Dict

from app.ai.knowledge_base import load_knowledge


# ============================================================
# MediRescue AI - RAG Engine
# ============================================================
#
# This is the retrieval layer of the MediRescue AI system.
#
# Flow:
#
# Emergency description
#        ↓
# Emergency type
#        ↓
# Relevant knowledge category
#        ↓
# Retrieve relevant guidance
#        ↓
# Return grounded emergency information
#
# This version intentionally uses a lightweight local retrieval
# approach so the project works without requiring an external
# LLM API key.
# ============================================================


# ------------------------------------------------------------
# Text processing helpers
# ------------------------------------------------------------

def normalize_text(text: str) -> str:
    """
    Normalize text for simple keyword matching.
    """

    if not text:
        return ""

    return " ".join(
        text.lower()
        .strip()
        .split()
    )


def tokenize(text: str) -> List[str]:
    """
    Convert text into simple tokens.
    """

    normalized = normalize_text(text)

    # Remove common punctuation.
    for character in ",.!?;:()[]{}\"'":
        normalized = normalized.replace(character, " ")

    return [
        word
        for word in normalized.split()
        if word
    ]


# ------------------------------------------------------------
# Emergency-specific retrieval keywords
# ------------------------------------------------------------

RETRIEVAL_KEYWORDS: Dict[str, List[str]] = {

    "CARDIAC": [
        "chest",
        "chest pain",
        "heart",
        "cardiac",
        "breathing",
        "breathless",
        "shortness",
        "pressure",
        "sweating",
        "weakness",
    ],

    "TRAUMA": [
        "accident",
        "crash",
        "injury",
        "injured",
        "bleeding",
        "bleed",
        "fracture",
        "fall",
        "wound",
        "trauma",
    ],

    "NEUROLOGICAL": [
        "stroke",
        "paralysis",
        "paralyzed",
        "seizure",
        "unconscious",
        "brain",
        "speech",
        "weakness",
        "convulsion",
    ],

    "PEDIATRIC": [
        "child",
        "baby",
        "infant",
        "kid",
        "pediatric",
        "children",
    ],

    "GENERAL": [
        "emergency",
        "pain",
        "severe",
        "critical",
        "unwell",
        "unknown",
    ],
}


# ------------------------------------------------------------
# Section extraction
# ------------------------------------------------------------

def split_into_sections(knowledge: str) -> List[str]:
    """
    Split a knowledge document into useful sections.

    The current text files contain sections such as:

    CARDIAC EMERGENCY GUIDANCE

    Possible warning signs...

    Immediate safety guidance:

    1. ...
    2. ...

    This function separates the document into paragraphs.
    """

    if not knowledge:
        return []

    sections = []

    paragraphs = knowledge.split("\n\n")

    for paragraph in paragraphs:

        paragraph = paragraph.strip()

        if paragraph:
            sections.append(paragraph)

    return sections


# ------------------------------------------------------------
# Relevance scoring
# ------------------------------------------------------------

def score_section(
    query: str,
    section: str,
    emergency_type: str
) -> int:
    """
    Calculate a lightweight relevance score.

    Higher score = more relevant section.
    """

    query_normalized = normalize_text(query)
    section_normalized = normalize_text(section)

    score = 0

    # Emergency type match
    if emergency_type:
        emergency_type = emergency_type.upper()

        if emergency_type.lower() in section_normalized:
            score += 10

    # Keyword matches
    keywords = RETRIEVAL_KEYWORDS.get(
        emergency_type.upper(),
        RETRIEVAL_KEYWORDS["GENERAL"]
    )

    for keyword in keywords:

        keyword_normalized = normalize_text(keyword)

        if keyword_normalized in query_normalized:
            score += 3

        if keyword_normalized in section_normalized:
            score += 2

    # Word overlap between query and section
    query_tokens = set(tokenize(query))
    section_tokens = set(tokenize(section))

    overlap = query_tokens.intersection(section_tokens)

    score += len(overlap)

    return score


# ------------------------------------------------------------
# Main retrieval function
# ------------------------------------------------------------

def retrieve_relevant_knowledge(
    query: str,
    emergency_type: str,
    top_k: int = 3
) -> Dict:
    """
    Retrieve the most relevant emergency knowledge.

    Parameters
    ----------
    query:
        User's emergency description.

    emergency_type:
        Classified emergency type.

    top_k:
        Number of relevant sections to return.

    Returns
    -------
    dict
        RAG retrieval result.
    """

    if not query:
        query = ""

    if not emergency_type:
        emergency_type = "GENERAL"

    emergency_type = emergency_type.upper().strip()

    # Load the appropriate knowledge document.
    knowledge = load_knowledge(emergency_type)

    if not knowledge:
        return {
            "success": False,
            "emergency_type": emergency_type,
            "query": query,
            "results": [],
            "context": "",
            "message": "No emergency knowledge was found.",
        }

    sections = split_into_sections(knowledge)

    scored_sections = []

    for section in sections:

        score = score_section(
            query=query,
            section=section,
            emergency_type=emergency_type,
        )

        scored_sections.append(
            {
                "content": section,
                "score": score,
            }
        )

    # Highest score first.
    scored_sections.sort(
        key=lambda item: item["score"],
        reverse=True
    )

    # Return only requested number of sections.
    selected = scored_sections[:max(1, top_k)]

    # Build the final context.
    context_parts = []

    for index, item in enumerate(selected, start=1):

        context_parts.append(
            f"[Source Section {index}]\n"
            f"{item['content']}"
        )

    context = "\n\n".join(context_parts)

    return {
        "success": True,
        "emergency_type": emergency_type,
        "query": query,
        "results": selected,
        "context": context,
        "source": f"MediRescue Emergency Knowledge Base - {emergency_type}",
        "result_count": len(selected),
    }


# ------------------------------------------------------------
# Simple convenience function
# ------------------------------------------------------------

def get_emergency_guidance(
    description: str,
    emergency_type: str
) -> str:
    """
    Return only the retrieved emergency context.

    This function will be useful later when connecting
    the RAG engine to the LLM.
    """

    result = retrieve_relevant_knowledge(
        query=description,
        emergency_type=emergency_type,
        top_k=3,
    )

    if not result["success"]:
        return (
            "Emergency guidance is unavailable. "
            "Seek professional emergency medical assistance."
        )

    return result["context"]


# ------------------------------------------------------------
# Debug / testing helper
# ------------------------------------------------------------

def test_retrieval(
    description: str,
    emergency_type: str
) -> None:
    """
    Print a readable RAG retrieval result.

    Useful during development.
    """

    result = retrieve_relevant_knowledge(
        query=description,
        emergency_type=emergency_type,
        top_k=3,
    )

    print("\n========================================")
    print("MediRescue AI - RAG Retrieval Test")
    print("========================================")

    print(f"Emergency Type : {result.get('emergency_type')}")
    print(f"Query          : {result.get('query')}")
    print(f"Source         : {result.get('source')}")

    print("\nRetrieved Context:")
    print("----------------------------------------")

    print(
        result.get(
            "context",
            "No context retrieved."
        )
    )

    print("----------------------------------------")
    print(
        f"Retrieved Sections: "
        f"{result.get('result_count', 0)}"
    )
    print("========================================\n")