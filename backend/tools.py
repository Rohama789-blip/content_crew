import os

import requests
from crewai.tools import BaseTool
from pydantic import BaseModel, Field


class SerperSearchInput(BaseModel):
    search_query: str = Field(..., description="The web search query.")


class SerperSearchTool(BaseTool):
    name: str = "Web Search"
    description: str = (
        "Search the web for current information. Returns result titles, snippets, "
        "URLs, and dates when available."
    )
    args_schema: type[BaseModel] = SerperSearchInput

    def _run(self, search_query: str) -> str:
        api_key = os.getenv("SERPER_API_KEY")
        if not api_key:
            return "Web search unavailable: SERPER_API_KEY is not configured."

        response = requests.post(
            "https://google.serper.dev/search",
            headers={"X-API-KEY": api_key, "Content-Type": "application/json"},
            json={"q": search_query},
            timeout=20,
        )
        response.raise_for_status()
        data = response.json()
        results = data.get("organic", [])[:8]
        if not results:
            return "No web results were returned."

        lines = []
        for item in results:
            lines.append(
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
        return "\n\n".join(lines)
