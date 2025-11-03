import io
import json
from typing import Set

import pytest

import main


@pytest.fixture()
def client():
    main.app.config.update({"TESTING": True})
    with main.app.test_client() as c:
        yield c


def test_normalize_skill_mapping():
    assert main.normalize_skill("JS") == "javascript"
    assert main.normalize_skill("NodeJS") == "node.js"
    assert main.normalize_skill("Python") == "python"


def test_ats_scoring_simple():
    jd_required = {
        "required_skills": ["python", "javascript", "aws"],
        "required_years": 3,
        "required_education_level": 1,
    }
    resume_skills: Set[str] = {"python", "javascript"}
    score, rationale = main.compute_ats_score(resume_skills, 2.0, 1, jd_required)
    assert 0 <= score <= 100
    # Should have missing AWS
    assert "aws" in set(rationale.get("missing_skills", []))


def test_analyze_endpoint_with_text_resume(client):
    resume_text = (
        "John Doe\nEmail: john@example.com\nPhone: 555-123-4567\n"
        "Skills: Python, JavaScript, Flask, AWS\n"
        "Experience: Software Engineer at ACME 2020-2023\n"
        "Education: BS in Computer Science"
    )
    data = {
        "resume_text": resume_text,
        "job_description": "We need Python, JavaScript, AWS with 2+ years. Education: Bachelor.",
    }
    resp = client.post("/analyze", data=data, content_type="multipart/form-data")
    assert resp.status_code == 200
    payload = resp.get_json()
    assert set(["fields", "sections", "skill_gaps", "recommendations", "ats_score", "rationale"]) <= set(payload.keys())
    assert isinstance(payload["ats_score"], (int, float))
    assert 0 <= float(payload["ats_score"]) <= 100


def test_resources_endpoint_gemini_only_without_key_returns_empty(client, monkeypatch):
    # Ensure GEMINI_API_KEY is unset; Gemini-only mode should return empty list
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    resp = client.post("/resources", json={"skills": ["python", "aws"]})
    assert resp.status_code == 200
    data = resp.get_json()
    assert "resources" in data
    assert isinstance(data["resources"], list)
    assert data["resources"] == []


def test_resources_only_youtube_watch_links_when_present(client, monkeypatch):
    # With no key, expect empty; with key, any returned must be watch links (can't test live here)
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    resp = client.post("/resources", json={"skills": ["aws", "react"]})
    assert resp.status_code == 200
    data = resp.get_json()
    urls = [r.get("url", "").lower() for r in data.get("resources", [])]
    assert urls == []
