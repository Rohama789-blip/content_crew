# Content Crew

![CI](https://github.com/Rohama789-blip/content_crew/actions/workflows/ci-cd.yml/badge.svg)

**An AI-powered research and content production platform built around a coordinated five-agent workflow.** Powered by Google Gemini 3.5 Flash-Lite, Content Crew transforms a topic into a structured, research-informed article with editorial review and SEO metadata.

**Live Application:** [Launch Content Crew](https://content-crew-b27i9vn13-rohamakulsoom789-7163.vercel.app)


## Product workflow

1. **Research Agent** — gathers relevant findings and source URLs using Serper web search when configured.
2. **Content Strategist Agent** — defines the target audience, article angle, key message and section outline.
3. **Content Writer Agent** — produces a structured long-form article grounded in the research.
4. **Editor & Fact-Checker Agent** — improves grammar and consistency, checks claims against the research brief, flags unsupported statements and preserves sources.
5. **SEO Agent** — creates an SEO title, meta description, primary and secondary keywords, search intent, URL slug and suggested headings.

The five specialist stages run sequentially, with each stage using the previous stages' outputs. All five stages use the Google Gemini API with the `gemini-3.5-flash-lite` model by default.

## Features

- Multi-page SaaS workspace with dedicated Overview, Content Studio, Agent Workflow, Report History and Settings pages.
- Responsive dark sidebar navigation, light/dark theme, dashboard metrics, service health indicator and polished report workspace.
- Topic and target-audience inputs.
- Live five-step agent progress.
- Separate research, strategy, article and SEO report views.
- Source-aware research workflow and explicit verification warning when web search is not configured.
- Lightweight custom Serper integration to keep the serverless dependency bundle smaller.
- Copy individual sections and download the complete report as Markdown.
- Light/dark theme and browser-local recent report history.
- FastAPI API with durable Vercel Queue processing for production jobs.
- Gemini-powered specialist agents using the Google Gen AI SDK.
- Shared job status through Vercel Runtime Cache, with a local in-process fallback for development.
- Automated API tests, linting, frontend syntax validation and Docker build in GitHub Actions.

## Architecture

```text
content_crew/
├── backend/
│   ├── main.py             # FastAPI endpoints, queue producer and job status
│   ├── worker.py           # Vercel Queue consumer for long-running generation
│   ├── crew.py             # Five Gemini-powered specialist agent stages
│   └── tools.py            # Serper web-search integration
├── frontend/
│   ├── index.html          # Workspace overview dashboard
│   ├── studio.html         # Content generation and report workspace
│   ├── agents.html         # Five-agent workflow and role details
│   ├── history.html        # Browser-local report library
│   ├── settings.html       # Provider configuration and API health guide
│   ├── style.css           # Shared responsive SaaS design system
│   └── script.js           # Shared navigation, dashboard and studio logic
├── tests/
│   └── test_api.py         # API and job lifecycle tests
├── .github/workflows/
│   └── ci-cd.yml           # Pull request and main-branch quality checks
├── pyproject.toml          # Python dependencies and Vercel subscriber
├── vercel.json             # Vercel function duration configuration
├── requirements.txt
├── Dockerfile
└── .env.example
```

## Continuous integration and deployment

The project uses **GitHub Actions** for continuous integration and **Vercel Git integration** for deployment.

### CI workflow

The workflow in `.github/workflows/ci-cd.yml` runs automatically on:
- Pull requests targeting `main`.
- Pushes to the `main` branch.

Each run checks the codebase by:
1. Installing project dependencies with Python 3.12.
2. Running Ruff lint checks for the backend and tests.
3. Executing the API test suite with pytest.
4. Validating frontend JavaScript syntax with Node.js.
5. Checking the Vercel configuration JSON.
6. Building the Docker image.

### Deployment

Vercel is connected to the GitHub repository and manages deployments when changes are pushed to the configured branch. Pull requests can receive preview deployments, while changes merged into `main` are deployed to production according to the Vercel project settings.

- **Production:** [Open live application](https://content-crew-b27i9vn13-rohamakulsoom789-7163.vercel.app)
- **Workflow runs:** [GitHub Actions](https://github.com/Rohama789-blip/content_crew/actions)

## Deploy to Vercel

This repository is configured as a single Vercel project: FastAPI serves the API, Vercel serves the frontend assets, and Vercel Queues runs the five-agent workflow in a separate queue-triggered function.

1. Import `Rohama789-blip/content_crew` into Vercel and keep the project root directory set to the repository root.
2. Use the Python framework detection / FastAPI entrypoint from `pyproject.toml`.
3. Add these environment variables for Production and Preview:
   - `MODEL` — defaults to `gemini-3.5-flash-lite`.
   - `GEMINI_API_KEY` — required for Gemini content generation.
   - `SERPER_API_KEY` — optional; enables independent web search for research.
4. Deploy the project. Vercel Queues must be enabled for the team/project and the Python subscriber declared in `pyproject.toml`.
5. Verify `/api/health`, submit a test topic, and confirm the job reaches `done`.

The API returns a job ID immediately. The frontend polls `/api/jobs/{job_id}` while the queue consumer performs the five-agent workflow. Production does not rely on a request-scoped background thread.

## Local development

The local fallback uses FastAPI BackgroundTasks and an in-process job dictionary so the project remains easy to run without Vercel credentials. This fallback is for development only; it is not the production job architecture.

```bash
python -m venv .venv
# Windows PowerShell: .venv\\Scripts\\Activate.ps1
# Git Bash / macOS / Linux: source .venv/bin/activate
pip install -r requirements.txt
```

Create a `.env` file from `.env.example`:

```env
MODEL=gemini-3.5-flash-lite
GEMINI_API_KEY=your_gemini_api_key
SERPER_API_KEY=your_serper_api_key
```

Start the application:

```bash
uvicorn backend.main:app --reload
```

Open [http://localhost:8000](http://localhost:8000). Health check: [http://localhost:8000/api/health](http://localhost:8000/api/health).

## Research and verification

- `SERPER_API_KEY` enables the Serper search tool for the Research Agent.
- Without it, the crew can still generate a report using Gemini model knowledge, but the report explicitly warns that web research was not independently verified.
- Always open and review source links before publishing. AI-generated research is not a substitute for primary-source verification.

## Tests and quality checks

```bash
ruff check backend tests
python -m pytest -q
node --check frontend/script.js
python -m json.tool vercel.json
docker build -t content-crew .
```

GitHub Actions runs these checks on pull requests to `main` and pushes to `main`. Vercel Git integration handles deployments independently after the repository is linked to a Vercel project.

## API

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Service health and version |
| POST | `/api/generate` | Enqueue a report generation job |
| GET | `/api/jobs/{job_id}` | Read progress, status or result |

Example request:

```json
{
  "topic": "Impact of Artificial Intelligence in Healthcare",
  "target_audience": "Healthcare professionals"
}
```

## Operational notes

- Vercel Queue delivery is at-least-once; the worker should be treated as an idempotent consumer.
- Job status is retained in Vercel Runtime Cache for up to 24 hours; expired jobs return 404.
- Recent reports are stored in the current browser's local storage, not in a user account.
- Authentication and per-user rate limiting are not included; do not expose an unrestricted public endpoint.
- Gemini and search API usage may incur provider charges. Vercel plan limits and queue availability also apply.
- Generated content requires human review before publication.

## License

Add a license file before distributing or reusing this project.
