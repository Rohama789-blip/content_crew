import os

import requests


def search_web(query: str) -> str:
    """Fetch concise organic search evidence from Serper."""
    api_key = os.getenv("SERPER_API_KEY")
    if not api_key:
        return "Web search unavailable: SERPER_API_KEY is not configured."

    response = requests.post(
        "https://google.serper.dev/search",
        headers={"X-API-KEY": api_key, "Content-Type": "application/json"},
        json={"q": query},
        timeout=20,
    )
    response.raise_for_status()
    results = response.json().get("organic", [])[:8]
    if not results:
        return "No web results were returned."

    entries = []
    for item in results:
        entries.append(
            "\n".join(
                part
                for part in (
                    f"Title: {item.get('title', 'Untitled')}",
                    f"URL: {item.get('link', '')}",
                    f"Date: {item.get('date', 'Not provided')}",
                    f"Snippet: {item.get('snippet', '')}",
                )
                if part
            )
        )
    return "\n\n".join(entries)
