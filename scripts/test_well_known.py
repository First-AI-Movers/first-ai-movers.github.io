#!/usr/bin/env python3
"""Validate /.well-known/security.txt (RFC 9116) and /.well-known/mcp/server-card.json."""
from __future__ import annotations

import json
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SECURITY_TXT = ROOT / ".well-known" / "security.txt"
SERVER_CARD = ROOT / ".well-known" / "mcp" / "server-card.json"


def check_security_txt() -> None:
    assert SECURITY_TXT.is_file(), "missing .well-known/security.txt"
    fields = dict(
        line.split(": ", 1)
        for line in SECURITY_TXT.read_text(encoding="utf-8").splitlines()
        if line.strip()
    )
    assert fields.get("Contact") == "mailto:info@firstaimovers.com"
    assert datetime.fromisoformat(fields["Expires"]).tzinfo is not None
    assert fields.get("Canonical") == "https://first-ai-movers.github.io/.well-known/security.txt"


def check_mcp_server_card() -> None:
    assert SERVER_CARD.is_file(), "missing .well-known/mcp/server-card.json"
    raw = SERVER_CARD.read_text(encoding="utf-8")
    for forbidden in ("/Users/", "/home/", "Bearer ", "api_key"):
        assert forbidden.lower() not in raw.lower(), f"forbidden token in server-card.json: {forbidden}"

    card = json.loads(raw)
    assert card["serverInfo"]["name"] == "io.github.First-AI-Movers/article-archive"
    assert card["transport"]["type"] == "streamable-http"
    assert card["transport"]["endpoint"] == "https://articles-api.firstaimovers.com/mcp"
    assert card["authentication"] == {"required": False, "schemes": []}
    tool_names = [t["name"] for t in card["tools"]]
    assert tool_names == [
        "search_articles",
        "get_article",
        "list_topics",
        "get_topic_intro",
        "get_quick_reads",
    ]
    assert card["websiteUrl"] == "https://first-ai-movers.github.io/"


def main() -> None:
    check_security_txt()
    check_mcp_server_card()
    print("PASS: .well-known/security.txt and .well-known/mcp/server-card.json verified")


if __name__ == "__main__":
    main()
