# BriefReady

**Internal builder-side requirement triage and brief-drafting workbench** for solo freelancers, small digital studios, and indie dev teams.

BriefReady is **not** a chatbot and **not** a client-facing portal. Clients never log in or see it. Builders paste one raw, messy client request (WhatsApp, Slack, or email—including informal Hinglish) and audit it side-by-side against the original text using a strict **deterministic anti-hallucination pipeline**.

---

## Quick Start with Docker (Recommended — Windows / macOS / Linux)

BriefReady ships with multi-arch Docker images (`linux/amd64` and `linux/arm64` — Intel, Apple Silicon, Windows, and Linux), zero shell entrypoint scripts (no Windows CRLF issues), and an internal Nginx reverse proxy so the frontend and backend share the same origin with zero CORS setup.

### Prerequisites
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (Windows / macOS) or Docker Engine with the Compose plugin (Linux)
- A free [Gemini API key](https://aistudio.google.com/apikey)

### 1. Clone the repository
```bash
git clone https://github.com/Thoufiq-7/BriefReady.git
cd BriefReady
```

### 2. Configure your `.env`
**macOS / Linux:**
```bash
cp .env.example .env
```

**Windows (PowerShell):**
```powershell
Copy-Item .env.example .env
```

Open `.env` and set your `GEMINI_API_KEY` (`.env` is gitignored so your key is never committed).

### 3. Build & start the full stack
```bash
docker compose up --build
```
*(Add `-d` to run in detached background mode: `docker compose up --build -d`.)*

### Live URLs
| Service | URL |
| :--- | :--- |
| Web App | `http://localhost:3000` |
| Interactive Demo Workbench | `http://localhost:3000/workbench?demo=true` |
| Backend Health (direct / via Nginx) | `http://localhost:8000/health` · `http://localhost:3000/health` |
| OpenAPI Docs | `http://localhost:8000/api/docs` |

### Common Docker Commands
```bash
# Stop and remove containers
docker compose down

# Follow container logs
docker compose logs -f

# Run on a custom frontend port (macOS / Linux)
FRONTEND_PORT=8080 docker compose up --build

# Run on a custom frontend port (Windows PowerShell)
$env:FRONTEND_PORT=8080; docker compose up --build
```

---

## Environment Variables

| Variable | Default | Description |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | *(required for live audits)* | Google Gemini API key used by `/api/audit` and `/api/merge` |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Optional Gemini model override (leave empty for default) |
| `FRONTEND_PORT` | `3000` | Host port mapped to the frontend Nginx container (`80`) |
| `BACKEND_PORT` | `8000` | Host port mapped to the FastAPI container (`8000`) |
| `ALLOWED_ORIGINS` | `http://localhost:3000,http://localhost:5173` | Comma-separated CORS origins allowed by FastAPI |
| `VITE_API_BASE_URL` | `http://localhost:8000` *(local)* / `""` *(Docker)* | Build-time frontend API base URL; unset defaults to `http://localhost:8000`, `""` uses same-origin `/api/...` via Nginx, and production sets your Render URL |

---

## Visual System & Dual Theme

- **Light Mode (*"Studio Mist, Chalk & Signal Persimmon"*):** `#EAECEF` canvas, `#FAFBFB` bento cards, `#F2F4F7` inner cards, `#15171B` contrast anchor, `#C84312` primary CTA, `#EA541B` arc gauge.
- **Dark Mode (*"Layered Graphite, Elevated Slate & Warm Tangelo"*):** `#0E1014` canvas, `#161920` bento cards, `#1F242E` inner sub-cards, `#EDF0F5` active contrast pills, `#F36835` tangelo accent.
- **Typography:** `Fraunces` (editorial display serif), `Plus Jakarta Sans` (UI/body), `JetBrains Mono` (scores, counts, offsets, `tabular-nums`).
- **Accessible Triage Badges:** Always pair **icon + text label + border + tinted fill** (`Confirmed`, `Unclear`, `Missing / To be confirmed`, `Verified Proof`).

---

## Routes & Pages

| Route | Description |
| :--- | :--- |
| `/` | Asymmetric editorial Landing Page with looping Framer Motion + SVG **Hero Infographic**, proof stat strip, **Field Notes** blog grid, and 3-step protection cards |
| `/blog` | Filterable Field Notes & Scoping Playbooks (`All`, `Scope Creep`, `Anti-Hallucination`, `Freelance Ops`) |
| `/blog/:slug` | Editorial article reader with key takeaways, blockquotes, and workbench CTA |
| `/login`, `/signup` | Split-screen minimalist auth (`localStorage` demo auth, role selector, show/hide password, and 1-click **Continue as Guest**) |
| `/workbench` | Fixed-viewport tactile bento scoping workbench with collapsible `252px ↔ 64px` icon rail, 12-segment arc gauge, dotted circular quote-verifier ring, and independent Left Source / Right Triage split scrolling |
| `/workbench?demo=true` | Instant 1-click interactive **Cafe Website walkthrough** (clearly labeled with a **Run Live Audit →** button) |

---

## 7-Stage Deterministic Backend Pipeline

1. **Input Guardrails & PII Masking (`main.py`, `pii.py`):** Enforces `10–6,000` chars (`422`), sliding-window IP rate limit (`15 req/min`), zero text logging, and regex scrubbing of emails (`[EMAIL_n]`), international/Indian phones (`[PHONE_n]`), URLs (`[URL_n]`), and `@handles` (`[HANDLE_n]`) with bidirectional offset mapping back to original text.
2. **Anti-Injection Structured Extraction (`prompts.py`, `llm.py`):** Wraps sanitized client text inside `<client_message>...</client_message>` XML delimiters and calls Gemini via `google-genai` Interactions API (`store=False`, strict JSON schema `response_format`, default model `gemini-3.5-flash-lite` configurable via `GEMINI_MODEL`).
3. **Deterministic Substring Quote Verifier (`verifier.py`):** Normalizes smart quotes, dashes, and whitespace while tracking exact `[start, end)` spans. Auto-demotes any `confirmed` claim whose quote is missing or fabricated (`confirmed` → `unclear`, clears fake quote, increments `hallucinations_blocked_count`). Safely rescues `...`/`;`-joined multi-segment quotes only when every segment is `>= 12` chars and exists verbatim.
4. **Pillar-Aware Vague-Term Scanner (`rules/vague_terms.json`):** Scans 34 curated subjective/ambiguous terms (including English and Hinglish cues like `modern`, `simple`, `ASAP`, `like Uber`, `etc.`, `simple sa`, `jaldi`, `sasta`) and injects missed triggers into `unclear`—suppressing re-injection and marking `resolved: true` once a pillar is confirmed with verified proof.
5. **Domain Rulebook & `"To be confirmed"` Lock (`rules/*.json`):** Weighted 10-pillar rulebooks for `web`, `app`, and `design` force every unresolved pillar strictly to `"To be confirmed"`.
6. **Confirmed-Only Deliverables & Full-Coverage Questions:** Strictly filters automatic deliverables to `status == "confirmed" and verified == True`; balances up to **6 primary questions** across both `missing` and `unclear` blockers while keeping all remaining gaps accessible as `Optional` questions (100% pillar coverage, zero silently dropped gaps).
7. **Deterministic Scoring (`scoring.py`):** Pure Python weighted pillar score (`Confirmed = 1.0`, `Unclear = 0.30`, `Missing = 0.0`, `-5` per verified contradiction cap `-15`, `-5` per blocked hallucination cap `-10`), clamped `[0, 100]`, plus `quote_integrity_pct`.

---

## Local Development (Without Docker)

### Backend
```bash
cd backend
cp .env.example .env    # set GEMINI_API_KEY
uv venv .venv
uv pip install --python .venv/bin/python -r requirements.txt
.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
Tests (mocked LLM — no key required):
```bash
cd backend && .venv/bin/python -m pytest -v
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`. Production build:
```bash
cd frontend && npm run build
```

---

## Deploy to Production (Render + Vercel)

### 1. Backend on Render (Python Web Service)
Deploy using the root [`render.yaml`](render.yaml) blueprint (`New → Blueprint`), or create a Web Service manually:
- **Root Directory:** `backend`
- **Build Command:** `pip install -r requirements.txt`
- **Start Command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- **Health Check Path:** `/health` (returns HTTP `200` with zero Gemini call)
- **Plan / Region:** `free` / `singapore` (`PYTHON_VERSION=3.12.8`)
- **Environment Variables:**
  - `GEMINI_API_KEY` — your Google Gemini API key
  - `GEMINI_MODEL` — optional override (defaults to `gemini-3.5-flash-lite`)
  - `ALLOWED_ORIGINS` — comma-separated frontend origins (initially a placeholder, then updated in Step 3)

### 2. Frontend on Vercel (Vite SPA)
Import the repo in Vercel (`frontend/vercel.json` handles SPA rewrites so `/workbench`, `/workbench?demo=true`, and `/about` never `404`):
- **Root Directory:** `frontend`
- **Framework Preset:** `Vite`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Environment Variable:**
  - `VITE_API_BASE_URL` — your live Render backend URL (e.g. `https://briefready-api.onrender.com`; trailing slashes are stripped automatically)

### 3. Post-Deploy CORS Update
After Vercel assigns your production domain, update **`ALLOWED_ORIGINS`** on Render to include it (without a trailing slash; the backend also trims whitespace and strips trailing slashes automatically):
```text
https://your-app.vercel.app
```
Render free-tier instances sleep when idle. In production, the frontend sends one silent `GET /health` wake-up ping on mount and shows a friendly *"Waking up backend server..."* indicator if any audit or merge request takes longer than 6 seconds (90s request timeout).
