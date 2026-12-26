# Content Crew

**An AI-powered research and content production studio built with CrewAI.** Enter a topic and five specialist agents collaborate to research evidence, define the audience and article strategy, write a draft, review factual claims, and prepare SEO metadata.

## Product workflow

1. **Research Agent** — gathers relevant findings and source URLs using Serper web search when configured.
2. **Content Strategist Agent** — defines the target audience, article angle, key message and section outline.
3. **Content Writer Agent** — produces a structured long-form article grounded in the research.
4. **Editor & Fact-Checker Agent** — improves grammar and consistency, checks claims against the research brief, flags unsupported statements and preserves sources.
5. **SEO Agent** — creates an SEO title, meta description, primary and secondary keywords, search intent, URL slug and suggested headings.

The agents run sequentially so each specialist can use the previous agents' outputs.

## Features

- Topic and target-audience inputs.
- Live five-step agent progress.
- Separate research, strategy, article and SEO report views.
- Source-aware research workflow and explicit verification warning when web search is not configured.
- Copy individual sections and download the complete report as Markdown.
- Light/dark theme and browser-local recent report history.
- FastAPI health endpoint and asynchronous generation job status.
- Automated API tests, linting, frontend syntax validation and Docker build in GitHub Actions.

## Architecture

```text
content_crew/
├── backend/
│   ├── main.py             # FastAPI endpoints and background job lifecycle
│   └── crew.py             # Five CrewAI agents and sequential tasks
├── frontend/
│   ├── index.html          # Content studio UI
│   ├── style.css           # Responsive design system
│   └── script.js           # API integration and report interactions
├── tests/
│   └── test_api.py         # API and job lifecycle tests
├── .github/workflows/
│   └── ci-cd.yml           # Pull request checks and production deployment
├── Dockerfile
├── requirements.txt
└── .env.example
```

## Run locally

Python 3.10–3.13 is recommended.

```bash
python -m venv .venv
# Windows PowerShell: .venv\Scripts\Activate.ps1
# Git Bash / macOS / Linux: source .venv/bin/activate
pip install -r requirements.txt
```

Create a `.env` file from `.env.example` and configure your model provider:

```env
MODEL=openai/gpt-4o-mini
OPENAI_API_KEY=your_openai_api_key
SERPER_API_KEY=your_serper_api_key
```

Start the application:

```bash
uvicorn backend.main:app --reload
```

Open [http://localhost:8000](http://localhost:8000). Health check: [http://localhost:8000/api/health](http://localhost:8000/api/health).

### Research and verification

- `SERPER_API_KEY` enables the Serper search tool for the Research Agent and Editor.
- Without it, the crew can still generate a report using model knowledge, but the UI and report explicitly warn that web research was not independently verified.
- Always open and review source links before publishing. AI-generated research is not a substitute for primary-source verification.

## Tests and quality checks

```bash
ruff check backend tests
python -m pytest -q
node --check frontend/script.js
docker build -t content-crew .
```

## CI/CD: GitHub Actions + Render

The workflow in `.github/workflows/ci-cd.yml` runs for pull requests targeting `main` and for pushes to `main`.

**Pull request checks**
- Install Python dependencies.
- Run Ruff lint checks.
- Run API tests.
- Validate frontend JavaScript syntax.
- Build the Docker image.

**Production deployment**
- A push to `main` triggers deployment only after the test/build job succeeds.
- The deploy job uses the GitHub Actions `production` environment.
- Configure required reviewers on that environment to require a human approval before the deployment job runs.
- Add a Render Deploy Hook as the repository secret `RENDER_DEPLOY_HOOK`.
- Create a Render Docker web service for this repository and disable Render's independent auto-deploy so GitHub Actions remains the deployment gate.

### Recommended repository protection

In GitHub, open **Settings → Branches → Add branch protection rule** for `main`:
- Require a pull request before merging.
- Require the CI test job to pass.
- Require at least one approval.
- Dismiss stale approvals when new commits are pushed.
- Restrict direct pushes to `main`.

In **Settings → Environments → production**, add required reviewers. This makes the deployment approval explicit rather than relying on an optional manual convention.

## API

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Service health and version |
| POST | `/api/generate` | Start a report generation job |
| GET | `/api/jobs/{job_id}` | Read progress, status or result |

Example request:

```json
{
  "topic": "Impact of Artificial Intelligence in Healthcare",
  "target_audience": "Healthcare professionals"
}
```

## Current limitations

- Job state is held in process memory and is lost when the server restarts; use Redis or a persistent task queue for multi-instance production deployments.
- Recent reports are stored in the current browser's local storage, not in a user account.
- Authentication and per-user rate limiting are not included; do not expose an unrestricted public endpoint.
- Model and search API usage may incur provider charges.
- Generated content requires human review before publication.

## License

Add a license file before distributing or reusing this project.
