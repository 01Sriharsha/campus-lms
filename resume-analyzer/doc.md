# Resume Analyzer API

A lightweight Flask API that parses resumes (PDF/DOCX/TXT), extracts key fields, and computes an ATS score against a job description.

## Features

- Upload PDF/DOCX/TXT resume
- Extracts: name, emails, phones, sections, skills, experience years, education level
- ATS Score vs JD using skill match, experience, education, and keywords
- Clear rationale, missing skills, and recommendations

uv pip install https://github.com/explosion/spacy-models/releases/download/en_core_web_sm-3.7.1/en_core_web_sm-3.7.1-py3-none-any.whl

## API

POST /analyze
- Content-Type: multipart/form-data
- Fields:
  - `resume`: file (pdf/docx/txt). Alternatively, you may send `resume_text` as plain text.
  - `jd`: optional job description file OR text
  - `job_description` or `jd_text`: optional JD text if no file provided

Response JSON
{
  "fields": {
    "name": "...",
    "emails": ["..."],
    "phones": ["..."],
    "skills": ["..."],
    "total_experience_years": 0,
    "education_level": 0
  },
  "sections": { "skills": "...", "experience": "..." },
  "sections_formatted": { "skills": "...", "experience": "..." },
  "skill_gaps": ["..."],
  "recommendations": ["..."],
  "ats_score": 0,
  "rationale": { }
}

## Setup & Installation Guide

### Step 1: Prerequisites
- **Python 3.11+** (3.13 recommended)
- **Git** for version control
- **uv** package manager (or pip as fallback)

### Step 2: Clone/Navigate to Project
```powershell
cd e:\Full-Stack\IntelliLearn\resume-analyzer
```

### Step 3: Install Dependencies

#### Using uv (Recommended)
```powershell
# Install all dependencies from pyproject.toml
uv sync

# Install spaCy English language model
uv pip install https://github.com/explosion/spacy-models/releases/download/en_core_web_sm-3.8.0/en_core_web_sm-3.8.0-py3-none-any.whl
```

#### Using pip (Alternative)
```powershell
# Create virtual environment
python -m venv .venv
.\.venv\Scripts\Activate.ps1

# Upgrade pip
python -m pip install -U pip

# Install dependencies
pip install -e .

# Install spaCy model
python -m spacy download en_core_web_sm
```

### Step 4: Set Environment Variables (Optional)
For Gemini API features, create a `.env` file:
```
GEMINI_API_KEY=your_api_key_here
```

### Step 5: Run the Application

#### Using uv
```powershell
cd e:\Full-Stack\IntelliLearn\resume-analyzer
uv run python main.py
```

#### Using Flask CLI with uv
```powershell
uv run python -m flask --app main run --port 8000
```

#### Using activated venv
```powershell
.\.venv\Scripts\Activate.ps1
python main.py
```

### Expected Output
```
 * Serving Flask app 'main'
 * Debug mode: on
 * Running on http://127.0.0.1:8000
 * Running on http://10.155.41.242:8000
Press CTRL+C to quit
```

The API will be available at:
- **Local:** `http://127.0.0.1:8000`
- **Network:** `http://10.155.41.242:8000` (adjust IP based on your network)

## Testing

### Run All Tests
```powershell
# Using uv
uv run pytest -v

# Using pip
pytest -v
```

### Run Specific Tests
```powershell
# Using uv
uv run pytest test_main.py -v

# Using pip
pytest test_main.py -v
```

### Run Tests with Coverage
```powershell
# Using uv
uv run pytest --cov=main test_main.py

# Using pip
pytest --cov=main test_main.py
```

### Quick Test
```powershell
# Using uv
uv run pytest -q

# Using pip
pytest -q
```

## Troubleshooting

### Issue: `en-core-web-sm` not found
**Solution:** Install spaCy model manually
```powershell
uv pip install https://github.com/explosion/spacy-models/releases/download/en_core_web_sm-3.8.0/en_core_web_sm-3.8.0-py3-none-any.whl
```

### Issue: Port 8000 already in use
**Solution:** Change the port
```powershell
uv run python -m flask --app main run --port 8001
```

### Issue: Missing dependencies after sync
**Solution:** Force refresh and reinstall
```powershell
uv sync --refresh
```

### Issue: Virtual environment not activating
**Solution:** Use uv to run commands directly
```powershell
uv run python main.py
uv run pytest
```

### Issue: Import errors when running tests
**Solution:** Install the package in development mode
```powershell
uv pip install -e .
```

## Notes
- The analyzer uses heuristics plus a small skills taxonomy. Extend `SKILL_TAXONOMY` and `SKILL_SYNONYMS` in `main.py` for better coverage.
- PDF extraction prefers `pdfplumber` and falls back to `PyMuPDF` if installed.
- If the spaCy model isn't available, it falls back to a blank English pipeline; core regex-based extraction still functions.
 - When a Job Description (JD) is provided via `job_description`, `jd_text`, `jd` (text), or `jd` (file), the ATS scoring is optimized for that JD (`rationale.mode = "jd"`). If no JD is provided, the API returns a general readiness score with `rationale.mode = "general"`.
 - The response includes `sections_formatted` which attempts to re-space and normalize text extracted from PDFs.

### Gemini integration (optional)

- Set `GEMINI_API_KEY` in your environment to enable Gemini-based JD analysis and web search resources.
- With Gemini enabled, the analyzer will prefer Gemini-extracted skills/requirements from the JD for more accurate ATS scoring.
- New endpoint: `POST /resources`
  - Body: either `{ "skills": ["aws", "react", ...] }` OR form fields `skills` as list.
  - Alternatively provide `resume_text` + `job_description`/`jd_text`/`jd` (text) to compute missing skills and get tailored resources.
  - Returns `{ skills: string[], resources: [{ title, url, source }] }`.

## Roadmap
- Expand section parsing and add timeline/role parsing
- Add vector-based semantic skills via embeddings (optional)
- Optional front-end dashboard