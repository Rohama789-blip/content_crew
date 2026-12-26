import logging

from vercel.queue import subscribe

from backend.crew import run_crew
from backend.main import get_job, update_job

logger = logging.getLogger(__name__)


@subscribe(topic="content-crew-generate")
def process_generation(payload: dict[str, str]) -> None:
    """Process one durable Vercel Queue message."""
    job_id = payload["job_id"]
    topic = payload["topic"]
    audience = payload["target_audience"]
    existing = get_job(job_id)\n    if existing and existing.get("status") == "done":\n        return\n    update_job(job_id, status="running")

    try:
        result = run_crew(
            topic,
            audience,
            lambda step: update_job(job_id, step=step),
        )
        update_job(job_id, status="done", step=5, result=result, error=None)
    except Exception:
        logger.exception("Queued five-agent generation failed for job %s", job_id)
        update_job(
            job_id,
            status="failed",
            error="Generation failed. Check server logs and configured API keys.",
        )
        raise
