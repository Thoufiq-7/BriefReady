# BriefReady

**Internal builder-side requirement triage and brief-drafting workbench** for solo freelancers, small digital studios, and indie dev teams.

BriefReady is **not** a chatbot and **not** a client-facing portal. Clients never log in or see it. Builders paste one raw, messy client request (WhatsApp, Slack, or email—including informal Hinglish) and audit it side-by-side against the original text using a strict **deterministic anti-hallucination pipeline**.

---

## Visual System & Dual Theme

- **Light Mode (*"Warm Vellum & Deep Pine"*):** `#F5F2EB` canvas, `#FBF9F4` surface, `#EAE5DA` subtle limestone, `#DDD6C7` borders, `#1C201E` ink, `#1E4D3B` deep forest pine accent, `#C46D4E` muted terracotta highlight.
- **Dark Mode (*"Smoked Basalt & Muted Sage-Chartreuse"*):** `#121413` canvas, `#1A1D1B` olive-charcoal surface, `#232725` basalt subtle, `#2E3430` borders, `#EFECE5` parchment ink, `#C7DA6E` muted chartreuse-sage accent, `#DE7E5D` muted coral-terracotta highlight.
- **Typography:** `Fraunces` (editorial display serif), `Plus Jakarta Sans` (UI/body), `JetBrains Mono` (scores, counts, offsets, `tabular-nums`).
- **Strictly zero** pure `#FFFFFF`, pure `#000000`, neon gradients, or glowing blobs. Accessible semantic triage pills always pair **icon + text label + tint**.

---

## Routes & Pages

| Route | Description |
| :--- | :--- |
| `/` | Asymmetric editorial Landing Page with looping Framer Motion + SVG **Hero Infographic** (`Raw Chat → Verifier → Clean Triage → Honest Brief`), proof stat strip, **Field Notes** blog grid, and 3-step protection cards |
| `/blog` | Filterable Field Notes & Scoping Playbooks (`All`, `Scope Creep`, `Anti-Hallucination`, `Freelance Ops`) |
| `/blog/:slug` | Clean editorial article reader with key takeaways, blockquotes, and CTA into the workbench |
| `/login`, `/signup` | Split-screen minimalist auth (`localStorage` demo auth, role selector, show/hide password, and 1-click **Continue as Guest**) |
| `/workbench` | Minimalist dual-theme scoping workbench (slim `240px` rail, 4-metric strip, `38%` sticky source viewer, `62%` 3-tab audit dashboard) |
| `/workbench?demo=true` | Instant 1-click interactive **Cafe Website sample walkthrough** (labeled as demo walkthrough with a button to trigger a live Gemini audit) |

---

## 7-Stage Deterministic Backend Pipeline

1. **Input Guardrails & PII Masking (`main.py`, `pii.py`):** Enforces `10–6,000` chars (`422`), sliding-window IP rate limit (`15 req/min`), zero text logging, and regex scrubbing of emails (`[EMAIL_n]`), international/Indian phones (`[PHONE_n]`), URLs (`[URL_n]`), and `@handles` (`[HANDLE_n]`) with bidirectional offset mapping back to original text.
2. **Anti-Injection Structured Extraction (`prompts.py`, `llm.py`):** Wraps sanitized client text inside `<client_message>...</client_message>` XML delimiters and calls Gemini via `google-genai` Interactions API (`store=False`, strict JSON schema `response_format`, default model `gemini-3.5-flash-lite` configurable via `GEMINI_MODEL`).
3. **Deterministic Substring Quote Verifier (`verifier.py`):** Normalizes smart quotes, dashes, and whitespace while tracking exact `[start, end)` spans. Auto-demotes any `confirmed` claim whose quote is missing or fabricated (`confirmed` → `unclear`, clears fake quote, increments `hallucinations_blocked_count`).
4. **Deterministic Vague-Term Scanner (`rules/vague_terms.json`):** Scans 34 curated subjective/ambiguous terms (including English and Hinglish cues like `modern`, `simple`, `ASAP`, `like Uber`, `etc.`, `simple sa`, `jaldi`, `sasta`) and injects any missed triggers into `unclear`.
5. **Domain Rulebook & `"To be confirmed"` Lock (`rules/*.json`):** Weighted 10-pillar rulebooks for `web`, `app`, and `design` force every unresolved pillar strictly to `"To be confirmed"`.
6. **Confirmed-Only Deliverables & Prioritised Questions:** Strictly filters automatic deliverables to `status == "confirmed" and verified == True`; deduplicates and caps follow-up questions at `4–6` (`blocker` first, then `clarify`).
7. **Deterministic Scoring (`scoring.py`):** Pure Python weighted pillar score (`Confirmed = 1.0`, `Unclear = 0.30`, `Missing = 0.0`, `-5` per verified contradiction cap `-15`, `-5` per blocked hallucination cap `-10`), clamped `[0, 100]`, plus `quote_integrity_pct`.

---

## Local Development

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

## Deployment

- **Backend (Render):** Use `backend/render.yaml` (`rootDir: backend`). Set `GEMINI_API_KEY` and `ALLOWED_ORIGINS` (your Vercel URL). Health check: `/api/health`.
- **Frontend (Vercel):** Use `frontend/vercel.json` (Root Directory: `frontend`). Set `VITE_API_BASE_URL` to your Render backend URL.
