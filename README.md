# Content Crew
AI content research and generation with five CrewAI agents.

## Run locally (Python 3.10 to 3.13)
    python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
    pip install -r requirements.txt
    cp .env.example .env    # add your keys
    uvicorn backend.main:app --reload
Open http://localhost:8000. Without SERPER_API_KEY there is no web search, so facts are unverified.

## CI/CD setup
1. Push to GitHub. Protect `main`: require a pull request, one approval and the `test` check.
2. On Render, create a Docker web service from the repo, add the keys, and turn Auto-Deploy off.
3. Copy its Deploy Hook into the GitHub secret `RENDER_DEPLOY_HOOK`.
4. Optional: add required reviewers to the `production` environment.

Flow: pull request, tests, approval, merge, tests, deploy.

## Limits
Jobs are kept in memory and are lost on restart. There is no login, so add one before sharing the URL widely.
