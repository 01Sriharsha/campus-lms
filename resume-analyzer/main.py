from __future__ import annotations

import io
import json
import math
import re
from dataclasses import dataclass
import os
from pathlib import Path
from datetime import datetime
from typing import Dict, List, Optional, Set, Tuple

from flask import Flask, jsonify, request
from flask_cors import CORS


# Optional heavy deps are imported inside functions to keep import time fast.
try:
    import spacy  # type: ignore
except Exception:  # pragma: no cover - spaCy should be available, but provide fallback
    spacy = None  # type: ignore


app = Flask(__name__)

# Enable CORS for all routes
CORS(app, resources={
    r"/*": {
        "origins": ["http://localhost:5173", "http://localhost:3000", "http://localhost:8000"],
        "methods": ["GET", "POST", "OPTIONS"],
        "allow_headers": ["Content-Type"],
        "supports_credentials": True
    }
})


# -----------------------------
# Skill taxonomy and normalization
# -----------------------------

SKILL_SYNONYMS = {
    "js": "javascript",
    "node": "node.js",
    "nodejs": "node.js",
    "reactjs": "react",
    "ts": "typescript",
    "py": "python",
    "ml": "machine learning",
    "nlp": "natural language processing",
    "db": "database",
}

SKILL_TAXONOMY: Set[str] = {
    # Programming
    "python",
    "javascript",
    "typescript",
    "java",
    "c++",
    "c#",
    "go",
    "rust",
    "sql",
    # Frameworks
    "flask",
    "django",
    "fastapi",
    "react",
    "node.js",
    "next.js",
    # Data / AI
    "pandas",
    "numpy",
    "scikit-learn",
    "tensorflow",
    "pytorch",
    "machine learning",
    "natural language processing",
    # Cloud/DevOps
    "aws",
    "azure",
    "gcp",
    "docker",
    "kubernetes",
    # Tools
    "git",
    "linux",
}


# -----------------------------
# Utilities
# -----------------------------

EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
PHONE_RE = re.compile(r"(?:\+?\d{1,3}[\s-]?)?(?:\(?\d{3}\)?[\s-]?)?\d{3}[\s-]?\d{4}")
YEAR_RANGE_RE = re.compile(
    r"((?:19|20)\d{2})\s*(?:-|–|to|—)\s*((?:19|20)\d{2}|present|now)", re.IGNORECASE
)
YEARS_RE = re.compile(r"(\d{1,2})\+?\s+years?", re.IGNORECASE)


def normalize_skill(skill: str) -> str:
    s = skill.strip().lower()
    return SKILL_SYNONYMS.get(s, s)


def tokenize(text: str) -> List[str]:
    return re.findall(r"[A-Za-z][A-Za-z+.#-]+", text.lower())


def jaccard(a: Set[str], b: Set[str]) -> float:
    if not a and not b:
        return 1.0
    if not a or not b:
        return 0.0
    return len(a & b) / len(a | b)


def safe_load_spacy_model():
    """Attempt to load a usable spaCy pipeline; gracefully fall back to blank English.

    We try importing the small English model as a package to avoid runtime downloads.
    """
    if spacy is None:
        return None
    try:
        import en_core_web_sm  # type: ignore

        return en_core_web_sm.load()
    except Exception:
        try:
            return spacy.load("en_core_web_sm")
        except Exception:
            try:
                return spacy.blank("en")
            except Exception:
                return None


# Load environment from .env if present
try:
    from dotenv import load_dotenv  # type: ignore

    # Prefer project-level .env near this file
    load_dotenv(dotenv_path=Path(__file__).resolve().parent / ".env")
except Exception:
    pass

NLP = safe_load_spacy_model()


# -----------------------------
# Extraction
# -----------------------------


def extract_text_from_pdf(file_bytes: bytes) -> str:
    try:
        import pdfplumber  # type: ignore

        text_chunks: List[str] = []
        with pdfplumber.open(io.BytesIO(file_bytes)) as pdf:
            for page in pdf.pages:
                txt = page.extract_text() or ""
                if txt:
                    text_chunks.append(txt)
        return "\n".join(text_chunks)
    except Exception as e:
        # As a fallback, try PyMuPDF (fitz) if available
        try:
            import fitz  # type: ignore

            text = []
            with fitz.open(stream=file_bytes, filetype="pdf") as doc:
                for page in doc:
                    text.append(page.get_text())
            return "\n".join(text)
        except Exception:
            raise RuntimeError(f"Failed to read PDF: {e}")


def extract_text_from_docx(file_bytes: bytes) -> str:
    try:
        import docx  # type: ignore

        document = docx.Document(io.BytesIO(file_bytes))
        return "\n".join(p.text for p in document.paragraphs)
    except Exception as e:
        raise RuntimeError(f"Failed to read DOCX: {e}")


def extract_text_from_file(filename: str, file_bytes: bytes) -> str:
    name = (filename or "").lower()
    if name.endswith(".pdf"):
        return extract_text_from_pdf(file_bytes)
    if name.endswith(".docx"):
        return extract_text_from_docx(file_bytes)
    # Fallback: try decode as UTF-8 text
    try:
        return file_bytes.decode("utf-8", errors="ignore")
    except Exception:
        return ""


def parse_sections(text: str) -> Dict[str, str]:
    # Simple heuristic: split by common headings
    headings = [
        "summary",
        "objective",
        "experience",
        "work experience",
        "professional experience",
        "education",
        "skills",
        "projects",
        "certifications",
        "awards",
        "publications",
    ]
    lines = text.splitlines()
    sections: Dict[str, List[str]] = {}
    current = "other"
    sections[current] = []
    for line in lines:
        stripped = line.strip()
        key = stripped.lower().strip(" :")
        if key in headings:
            current = key
            sections.setdefault(current, [])
            continue
        sections.setdefault(current, []).append(stripped)
    # Join
    return {k: "\n".join(v).strip() for k, v in sections.items() if "\n".join(v).strip()}


def format_text(text: str) -> str:
    """Attempt to add spacing/structure to poorly extracted text.

    Strategy:
    - Normalize dashes and bullets
    - Tokenize with spaCy if available, then re-join with single spaces per line
    - Preserve blank lines between blocks
    """
    if not text:
        return text

    # Normalize some common artifacts
    t = (
        text.replace("\u2013", "-")
        .replace("\u2014", "-")
        .replace("\u2022", "-")
        .replace("•", "-")
        .replace("\t", " ")
    )
    lines = [ln.strip() for ln in t.splitlines()]

    def fix_line(ln: str) -> str:
        if not ln:
            return ln
        # If spaCy is available, use it to segment tokens and re-space
        if NLP is not None:
            try:
                doc = NLP.make_doc(ln)
                toks = [tok.text for tok in doc if tok.text.strip()]
                # Avoid over-inserting spaces around punctuation
                out: List[str] = []
                for tok in toks:
                    if out and re.match(r"^[,.;:)]+$", tok):
                        out[-1] = out[-1] + tok
                    elif re.match(r"^[(]+$", tok) and out:
                        out[-1] = out[-1] + tok
                    else:
                        out.append(tok)
                return " ".join(out)
            except Exception:
                pass
        # Fallback: split on word-ish boundaries
        toks = re.findall(r"[A-Za-z0-9+.#/-]+|[^A-Za-z0-9\s]", ln)
        return " ".join(tok for tok in toks if tok.strip())

    fixed = []
    for ln in lines:
        fixed.append(fix_line(ln))
    # Collapse excessive blank lines
    out_lines: List[str] = []
    blank = 0
    for ln in fixed:
        if not ln.strip():
            blank += 1
            if blank <= 1:
                out_lines.append("")
        else:
            blank = 0
            out_lines.append(ln)
    return "\n".join(out_lines).strip()


def extract_emails(text: str) -> List[str]:
    return sorted(set(EMAIL_RE.findall(text)))


def extract_phones(text: str) -> List[str]:
    raw = set(PHONE_RE.findall(text))
    cleaned: Set[str] = set()
    for p in raw:
        s = str(p)
        # Exclude obvious year ranges like 2019-2025
        if YEAR_RANGE_RE.search(s):
            continue
        # Keep if reasonable digit count
        digits = re.sub(r"\D", "", s)
        if 7 <= len(digits) <= 15:
            cleaned.add(s.strip())
    return sorted(cleaned)


def extract_name(text: str) -> Optional[str]:
    # Heuristic: first non-empty line with letters, before any heading
    for line in text.splitlines():
        s = line.strip()
        if len(s) >= 3 and any(c.isalpha() for c in s):
            # Avoid lines that look like headings
            if s.lower() not in {"resume", "curriculum vitae"}:
                # Title case it if reasonable
                parts = [p for p in re.split(r"\s+", s) if p]
                if 1 <= len(parts) <= 5:
                    return " ".join(w.capitalize() for w in parts)
            break
    # spaCy person entity as fallback
    if NLP is not None:
        try:
            doc = NLP(text[:2000])
            for ent in getattr(doc, "ents", []):
                if ent.label_.upper() in {"PERSON", "PER"} and ent.text.strip():
                    return ent.text.strip()
        except Exception:
            pass
    return None


def extract_skills(text: str) -> Set[str]:
    tokens = set(tokenize(text))
    found: Set[str] = set()
    for skill in SKILL_TAXONOMY:
        if skill in tokens:
            found.add(skill)
    # Look for synonyms
    for raw, norm in SKILL_SYNONYMS.items():
        if raw in tokens:
            found.add(norm)
    return found


def compute_experience_years(text: str) -> float:
    years = 0.0
    # Sum of ranges; cap at 40 years to avoid absurdities
    for start, end in YEAR_RANGE_RE.findall(text):
        try:
            s = int(start)
            if end.lower() in {"present", "now"}:
                e = datetime.now().year
            else:
                e = int(end)
            if e >= s and 0 < e - s <= 40:
                years += (e - s)
        except Exception:
            continue
    # If explicit "X years" mentioned, use the max of both
    mentioned = [int(n) for n in YEARS_RE.findall(text)]
    if mentioned:
        years = max(years, max(mentioned))
    return round(years, 1)


def parse_required_from_jd(jd_text: str) -> Dict[str, object]:
    jd_tokens = set(tokenize(jd_text))
    required_skills = {s for s in SKILL_TAXONOMY if s in jd_tokens}
    for raw, norm in SKILL_SYNONYMS.items():
        if raw in jd_tokens:
            required_skills.add(norm)
    # Experience requirement
    req_years = 0
    yrs = YEARS_RE.findall(jd_text)
    if yrs:
        req_years = max(int(n) for n in yrs)
    # Education requirement (simple heuristic)
    edu_levels = {
        "phd": 3,
        "master": 2,
        "bachelor": 1,
        "bs": 1,
        "ms": 2,
        "ba": 1,
    }
    req_edu_level = 0
    for k, v in edu_levels.items():
        if re.search(rf"\b{k}\b", jd_text, re.IGNORECASE):
            req_edu_level = max(req_edu_level, v)
    return {
        "required_skills": sorted(required_skills),
        "required_years": req_years,
        "required_education_level": req_edu_level,
    }


def detect_education_level(text: str) -> int:
    # 0 none, 1 bachelor, 2 master, 3 phd
    level = 0
    if re.search(r"\b(phd|doctorate)\b", text, re.IGNORECASE):
        level = max(level, 3)
    if re.search(r"\b(ms|m\.?sc|master)\b", text, re.IGNORECASE):
        level = max(level, 2)
    if re.search(r"\b(bs|b\.?sc|ba|bachelor)\b", text, re.IGNORECASE):
        level = max(level, 1)
    return level


def compute_ats_score(
    resume_skills: Set[str],
    resume_years: float,
    resume_edu_level: int,
    jd_required: Dict[str, object],
) -> Tuple[float, Dict[str, object]]:
    from rapidfuzz import fuzz  # type: ignore

    req_skills = set(jd_required.get("required_skills", []))
    req_years = int(jd_required.get("required_years", 0))
    req_edu = int(jd_required.get("required_education_level", 0))

    # Skill match via Jaccard and token_set_ratio style via RapidFuzz per-skill best match
    skill_match = 0.0
    matched_skills: Set[str] = set()
    missing_skills: Set[str] = set()
    if req_skills:
        for rs in req_skills:
            # exact or fuzzy
            if rs in resume_skills:
                matched_skills.add(rs)
                continue
            # Fuzzy: if any resume skill matches >= 85 similarity
            best = 0
            for s in resume_skills:
                best = max(best, fuzz.token_set_ratio(rs, s))
            if best >= 85:
                matched_skills.add(rs)
            else:
                missing_skills.add(rs)
        skill_match = len(matched_skills) / len(req_skills)
    else:
        skill_match = 1.0

    # Experience: 1.0 if >= required, else proportional
    exp_match = 1.0 if req_years == 0 else min(1.0, resume_years / max(1, req_years))

    # Education: 1.0 if >= required else 0.5 if close (off by one) else 0
    edu_match = 1.0 if resume_edu_level >= req_edu else (0.5 if resume_edu_level == req_edu - 1 else 0.0)

    # Keywords: basic boost using Jaccard over tokens
    jd_tokens = set(tokenize(" ".join(req_skills)))
    kw_match = jaccard(resume_skills, jd_tokens)

    # Weighted composite
    score = 100.0 * (
        0.5 * skill_match + 0.3 * exp_match + 0.1 * edu_match + 0.1 * kw_match
    )
    score = round(score, 1)

    rationale = {
        "weights": {"skills": 0.5, "experience": 0.3, "education": 0.1, "keywords": 0.1},
        "components": {
            "skill_match": round(skill_match, 3),
            "experience_match": round(exp_match, 3),
            "education_match": round(edu_match, 3),
            "keyword_match": round(kw_match, 3),
        },
        "matched_skills": sorted(matched_skills),
        "missing_skills": sorted(missing_skills),
        "required_years": req_years,
        "resume_years": resume_years,
        "required_education_level": req_edu,
        "resume_education_level": resume_edu_level,
    }
    return score, rationale


def make_recommendations(missing_skills: Set[str], jd_required: Dict[str, object]) -> List[str]:
    recs: List[str] = []
    if missing_skills:
        recs.append(
            "Develop or highlight these skills to improve match: "
            + ", ".join(sorted(missing_skills))
        )
    req_years = int(jd_required.get("required_years", 0))
    if req_years:
        recs.append(
            "Quantify experience in years for key roles (e.g., headings like 2019–2023) to satisfy ATS parsers."
        )
    recs.append("Include a Skills section with standardized names (e.g., JavaScript, Python, AWS).")
    recs.append("Use action verbs and measurable outcomes in Experience bullet points.")
    return recs


def compute_general_score(
    resume_text: str,
    skills: Set[str],
    total_years: float,
    edu_level: int,
    has_email: bool,
    has_phone: bool,
) -> Tuple[float, Dict[str, object]]:
    """Fallback scoring when no JD is provided. Heuristics toward resume completeness/readiness."""
    # Components in [0,1]
    skill_richness = min(1.0, len(skills) / 10.0)
    exp_readiness = min(1.0, total_years / 5.0)  # 5+ years => full
    contact = 1.0 if (has_email and has_phone) else (0.6 if (has_email or has_phone) else 0.2)
    education = 1.0 if edu_level >= 1 else 0.5  # encourage adding education details

    score = 100.0 * (0.4 * skill_richness + 0.3 * exp_readiness + 0.2 * contact + 0.1 * education)
    score = round(score, 1)

    rationale = {
        "mode": "general",
        "weights": {"skills": 0.4, "experience": 0.3, "contact": 0.2, "education": 0.1},
        "components": {
            "skill_richness": round(skill_richness, 3),
            "experience_readiness": round(exp_readiness, 3),
            "contact_completeness": round(contact, 3),
            "education_presence": round(education, 3),
        },
    }
    return score, rationale


# -----------------------------
# Gemini integration
# -----------------------------


def get_gemini_model():
    """Return a configured Gemini model, or None if API key missing."""
    api_key = os.environ.get("GEMINI_API_KEY")
    if not api_key:
        return None
    try:
        import google.generativeai as genai  # type: ignore

        genai.configure(api_key=api_key)
        return genai.GenerativeModel(model_name="gemini-1.5-flash")
    except Exception:
        return None


def _parse_json_block(text: str) -> Optional[Dict[str, object]]:
    """Extract the first JSON object from a text blob."""
    try:
        import json

        # naive scan for first {...} block
        start = text.find("{")
        end = text.rfind("}")
        if start != -1 and end != -1 and end > start:
            snippet = text[start : end + 1]
            return json.loads(snippet)
    except Exception:
        pass
    return None


def gemini_extract_skills_from_jd(jd_text: str) -> Optional[Dict[str, object]]:
    """Ask Gemini to extract required skills and constraints from a JD.

    Expected JSON response shape:
    {
      "required_skills": ["python", "javascript", ...],
      "preferred_skills": ["docker", ...],
      "required_years": 3,
      "required_education_level": 1  # 0 none, 1 bachelor, 2 master, 3 phd
    }
    """
    model = get_gemini_model()
    if model is None:
        return None

    taxonomy = sorted(SKILL_TAXONOMY)
    synonyms = {k: v for k, v in SKILL_SYNONYMS.items()}
    prompt = (
        "You are an ATS analyzer. From the following Job Description, extract skill requirements and constraints.\n"
        "Normalize skills to this taxonomy when possible (case-insensitive):\n"
        f"{taxonomy}\n"
        "Apply these synonyms mapping to taxonomy names (many-to-one):\n"
        f"{synonyms}\n"
        "Return STRICT JSON only with keys: required_skills (list), preferred_skills (list), "
        "required_years (int), required_education_level (int where bachelor=1, master=2, phd=3, else 0).\n"
        "No commentary, just JSON.\n\n"
        f"Job Description:\n{jd_text}"
    )
    try:
        resp = model.generate_content(prompt)
        text = getattr(resp, "text", None) or "".join(
            p.text for p in getattr(resp, "candidates", []) if getattr(p, "text", None)
        )
        data = _parse_json_block(text)
        if not data:
            return None
        # minimal validation
        data.setdefault("required_skills", [])
        data.setdefault("preferred_skills", [])
        data.setdefault("required_years", 0)
        data.setdefault("required_education_level", 0)
        # Ensure normalization to taxonomy via our normalizer
        req = set(normalize_skill(s) for s in data.get("required_skills", []))
        pref = set(normalize_skill(s) for s in data.get("preferred_skills", []))
        # Keep only taxonomy skills to avoid noise
        req = {s for s in req if s in SKILL_TAXONOMY}
        pref = {s for s in pref if s in SKILL_TAXONOMY}
        return {
            "required_skills": sorted(req),
            "preferred_skills": sorted(pref),
            "required_years": int(data.get("required_years", 0)),
            "required_education_level": int(data.get("required_education_level", 0)),
        }
    except Exception:
        return None


def search_resources(skills: List[str]) -> List[Dict[str, str]]:
    """Search for YouTube learning resources for given skills.
    
    Uses real-time web search (DuckDuckGo) to find high-quality YouTube tutorials.
    Fallback to Gemini-based search if real-time search unavailable.
    """
    try:
        from duckduckgo_search import DDGS
    except ImportError:
        # Fallback to Gemini if duckduckgo_search not available
        return _gemini_search_resources(skills if skills else ["software engineering"])
    
    results: List[Dict[str, str]] = []
    
    if not skills:
        skills = ["software engineering", "career growth"]
    
    try:
        ddgs = DDGS(timeout=10)
        
        # Search for YouTube videos related to skills
        search_term = " ".join(skills[:5])  # Limit to 5 skills for cleaner search
        
        # Multiple search strategies to ensure we get quality results
        search_queries = [
            f"site:youtube.com {search_term} tutorial 2024 2025",
            f"youtube best {search_term} learning",
            f"youtube {search_term} beginners guide",
        ]
        
        for query in search_queries:
            try:
                # Use DuckDuckGo search
                search_results = ddgs.text(query, max_results=5)
                
                for result in search_results:
                    url = result.get("href", "")
                    title = result.get("title", "")
                    body = result.get("body", "")
                    
                    # Validate YouTube URL
                    if url and ("youtube.com/watch" in url or "youtu.be/" in url):
                        # Exclude shorts, playlists, and channels
                        if not any(x in url for x in ["/shorts/", "/playlist", "/channel/", "/c/"]):
                            results.append({
                                "title": title[:100] if title else body[:100],
                                "url": url,
                                "source": "YouTube"
                            })
                
                if len(results) >= 5:  # Stop if we have enough results
                    break
                    
            except Exception as e:
                # Continue to next search query
                continue
    
    except Exception as e:
        # If DuckDuckGo search fails, fallback to Gemini
        return _gemini_search_resources(skills)
    
    # If web search didn't yield results, fallback to Gemini-based search
    if not results:
        results = _gemini_search_resources(skills)
    
    # Remove duplicates while preserving order
    seen_urls = set()
    unique_results = []
    for result in results:
        url = result.get("url", "")
        if url and url not in seen_urls:
            seen_urls.add(url)
            unique_results.append(result)
    
    return unique_results[:5]  # Return top 5 results


def _gemini_search_resources(skills: List[str]) -> List[Dict[str, str]]:
    """Fallback: Use Gemini with googleSearch tool for YouTube video recommendations.

    If the Gemini API key is missing or no valid results are found, returns an empty list.
    """
    model = get_gemini_model()
    if model is not None:
        try:
            qskills = ", ".join(sorted(set(skills))) if skills else "software engineering career growth"
            prompt = (
                "Use web search to find 5 high-quality, up-to-date YouTube videos ONLY (no docs, no blogs) "
                f"to learn or improve: {qskills}. "
                "Rules: URLs MUST be YouTube watch or youtu.be links, exclude Shorts, playlists, and channels; "
                "prefer beginner/intermediate tutorials longer than 10 minutes published in 2024 or 2025. "
                "Respond as STRICT JSON array of objects: [{\"title\":str, \"url\":str, \"source\":str}]. "
                "Set source='YouTube'. No commentary."
            )
            # Use the googleSearch tool per SDK
            resp = model.generate_content(prompt, tools=[{"googleSearch": {}}])
            text = getattr(resp, "text", None)
            if not text:
                candidates = getattr(resp, "candidates", [])
                parts: List[str] = []
                for c in candidates:
                    t = getattr(c, "text", None)
                    if t:
                        parts.append(t)
                text = "".join(parts)
            data = _parse_json_block(text or "")
            if isinstance(data, list):
                out: List[Dict[str, str]] = []
                for item in data:
                    if not isinstance(item, dict):
                        continue
                    title = str(item.get("title", ""))
                    url = str(item.get("url", ""))
                    ul = (url or "").lower()
                    # Enforce YouTube-only policy
                    if not url or not (
                        "youtube.com/watch" in ul or "youtu.be/" in ul
                    ) or any(bad in ul for bad in ["/shorts/", "/playlist", "/channel/"]):
                        continue
                    out.append({"title": title or url, "url": url, "source": "YouTube"})
                if out:
                    return out
        except Exception:
            pass
    # Gemini unavailable or no valid results
    return []


# -----------------------------
# Flask API
# -----------------------------


@app.route("/health", methods=["GET"])
def health():
    return jsonify({"status": "ok"})


@app.route("/analyze", methods=["POST"])
def analyze():
    # Inputs: multipart/form-data with 'resume' file (pdf/docx/txt)
    # Optional: 'jd' file OR 'job_description' text field
    resume_text = ""
    jd_text = request.form.get("job_description", "") or request.form.get("jd_text", "")

    print(request.files , request.get_data())

    jd_provided = False
    if "jd" in request.files:
        jd_file = request.files["jd"]
        jd_text = extract_text_from_file(jd_file.filename, jd_file.read())
        jd_provided = bool(jd_text.strip())
    else:
        # If user sent JD as plain text under 'jd', accept it
        if not jd_text.strip():
            jd_text = request.form.get("jd", "")
        jd_provided = bool(jd_text.strip())

    if "resume" in request.files:
        f = request.files["resume"]
        resume_text = extract_text_from_file(f.filename, f.read())
    else:
        # As a convenience for testing, allow text body as 'resume_text'
        resume_text = request.form.get("resume_text", "")

    if not resume_text.strip():
        return jsonify({"error": "Missing resume content"}), 400

    # Sections and basic fields
    sections = parse_sections(resume_text)
    emails = extract_emails(resume_text)
    phones = extract_phones(resume_text)
    name = extract_name(resume_text)
    skills = extract_skills(resume_text)
    total_years = compute_experience_years(resume_text)
    edu_level = detect_education_level(resume_text)

    fields = {
        "name": name,
        "emails": emails,
        "phones": phones,
        "skills": sorted(skills),
        "total_experience_years": total_years,
        "education_level": edu_level,
    }

    # JD parsing
    if jd_provided:
        # Prefer Gemini-extracted skills; fall back to regex/heuristics
        jd_required = gemini_extract_skills_from_jd(jd_text) or parse_required_from_jd(jd_text)
        ats_score, rationale = compute_ats_score(skills, total_years, edu_level, jd_required)
        rationale["mode"] = "jd"
        missing = set(rationale.get("missing_skills", []))
        recommendations = make_recommendations(missing, jd_required)
    else:
        # General analysis mode
        jd_required = {"required_skills": [], "required_years": 0, "required_education_level": 0}
        ats_score, rationale = compute_general_score(
            resume_text, skills, total_years, edu_level, bool(emails), bool(phones)
        )
        missing = set()
        recommendations = [
            "Add or expand a clear Skills section with standard names (e.g., JavaScript, Python, AWS).",
            "Quantify impact in Experience bullets (numbers, percentages, timelines).",
            "Ensure contact details (email and phone) are present and prominent.",
        ]

    # Format sections for readability
    sections_formatted = {k: format_text(v) for k, v in sections.items()}
    
    # Get YouTube recommendations for missing skills or all skills
    skills_for_recommendations = list(missing) if missing else list(skills)[:5]
    youtube_resources = search_resources(skills_for_recommendations)

    result = {
        "fields": fields,
        "sections": sections,
        "sections_formatted": sections_formatted,
        "skill_gaps": sorted(missing),
        "recommendations": recommendations,
        "ats_score": ats_score,
        "rationale": rationale,
        "youtube_resources": youtube_resources,
    }
    return jsonify(result)


@app.route("/resources", methods=["POST"])
def resources():
    """Return helpful resources links for improving missing skills or general growth.

    Accepts either:
    - skills: JSON array of strings (treated as missing skills)
    - Or resume_text + job_description/jd_text/jd (text) to compute missing skills
    If none provided, returns general growth resources.
    """
    skills: List[str] = []
    payload_skills = []
    try:
        data = request.get_json(silent=True) or {}
        if isinstance(data, dict) and isinstance(data.get("skills", None), list):
            payload_skills = data.get("skills", []) or []
        else:
            payload_skills = request.form.getlist("skills") or []
    except Exception:
        payload_skills = []

    # Additional robustness: parse raw body JSON or comma-separated params
    if not payload_skills:
        try:
            raw = (request.data or b"").decode("utf-8", errors="ignore").strip()
            if raw and raw.startswith("{"):
                import json as _json

                obj = _json.loads(raw)
                if isinstance(obj, dict) and isinstance(obj.get("skills", None), list):
                    payload_skills = obj.get("skills")
        except Exception:
            pass
    if not payload_skills:
        # Querystring or form comma-separated fallback
        qs = request.args.get("skills", "") or request.form.get("skills", "")
        if isinstance(qs, str) and qs:
            payload_skills = [s.strip() for s in qs.split(",") if s.strip()]

    if payload_skills and isinstance(payload_skills, list):
        skills = [normalize_skill(str(s)) for s in payload_skills]
    else:
        # Try to compute missing skills if resume and jd provided
        resume_text = request.form.get("resume_text", "")
        jd_text = request.form.get("job_description", "") or request.form.get("jd_text", "") or request.form.get("jd", "")
        if resume_text and jd_text:
            resume_skills = extract_skills(resume_text)
            # Prefer Gemini-extracted requirements
            jd_required = gemini_extract_skills_from_jd(jd_text) or parse_required_from_jd(jd_text)
            _, rationale = compute_ats_score(resume_skills, compute_experience_years(resume_text), detect_education_level(resume_text), jd_required)
            skills = list(set(rationale.get("missing_skills", [])))

    links = search_resources(skills)
    return jsonify({"skills": sorted(set(skills)), "resources": links})


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=8000, debug=True)
