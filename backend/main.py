import logging
import os
import uuid
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from fastapi import BackgroundTasks, FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, field_validator

load_dotenv()
logger = logging.getLogger(__name__)
app = FastAPI(title="Content Crew", version="3.0.0")

# Vercel Runtime Cache shares job state between serverless instances. The local
# dictionary is only a development/test fallback.
_local_jobs: dict[str, dict[str, Any]] = {}
_cache = None
JOB_TTL_SECONDS = 86_400
QUEUE_TOPIC = "content-crew-generate"


def _runtime_cache():
    global _cache
    if _cache is None and os.getenv("VERCEL"):
        from vercel.functions import RuntimeCache
        _cache = RuntimeCache()
    return _cache


def _job_key(job_id: str) -> str:
    return f"content-crew:job:{job_id}"


def get_job(job_id: str) -> dict[str, Any] | None:
    cache = _runtime_cache()
    if cache is not None:
        return cache.get(_job_key(job_id))
    job = _local_jobs.get(job_id)
    return dict(job) if job else None


def update_job(job_id: str, **values: Any) -> None:
    job = get_job(job_id)
    if job is None:
        return
    job.update(values)
    cache = _runtime_cache()
    if cache is not None:
        cache.set(_job_key(job_id), job, {"ttl": JOB_TTL_SECONDS})
    else:
        _local_jobs[job_id] = job


def create_job(job_id: str, topic: str, audience: str) -> None:
    job = {
        "status": "queued" if os.getenv("VERCEL") else "running",
        "step": 0,
        "result": None,
        "topic": topic,
        "target_audience": audience,
        "error": None,
    }
    cache = _runtime_cache()
    if cache is not None:
        cache.set(_job_key(job_id), job, {"ttl": JOB_TTL_SECONDS})
    else:
        _local_jobs[job_id] = job


def run_crew(topic: str, target_audience: str, on_step):
    from backend.crew import run_crew as real
    return real(topic, target_audience, on_step)


def work(job_id: str, topic: str, target_audience: str) -> None:
    update_job(job_id, status="running")
    try:
        result = run_crew(topic, target_audience, lambda n: update_job(job_id, step=n))
        update_job(job_id, result=result, status="done", error=None, step=5)
    except Exception:
        logger.exception("Crew run failed")
        update_job(
            job_id,
            status="failed",
            error="Generation failed. Check server logs and configured API keys.",
        )


class GenerateRequest(BaseModel):
    topic: str = Field(min_length=5, max_length=200)
    target_audience: str = Field(default="General audience", min_length=2, max_length=120)

    @field_validator("topic", "target_audience")
    @classmethod
    def strip_text(cls, value: str) -> str:
        return value.strip()


@app.get("/api/health")
def health():
    return {"status": "ok", "service": "content-crew", "version": app.version}


@app.post("/api/generate", status_code=202)
async def generate(req: GenerateRequest, background_tasks: BackgroundTasks):
    topic = req.topic.strip()
    audience = req.target_audience.strip()
    if len(topic) < 5:
        raise HTTPException(422, "Topic must contain at least 5 characters.")
    if len(audience) < 2:
        raise HTTPException(422, "Target audience must contain at least 2 characters.")

    job_id = uuid.uuid4().hex
    create_job(job_id, topic, audience)

    if os.getenv("VERCEL"):
        try:
            from vercel.queue import send
            await send(QUEUE_TOPIC, {
                "job_id": job_id,
                "topic": topic,
                "target_audience": audience,
            })
        except Exception as exc:
            logger.exception("Could not enqueue generation job")
            update_job(job_id, status="failed", error="Could not queue this job. Please retry.")
            raise HTTPException(503, "Background queue is unavailable. Please retry.") from exc
    else:
        # BackgroundTasks is suitable for local development only. Production
        # work is always handed to Vercel Queues.
        background_tasks.add_task(work, job_id, topic, audience)

    return {"id": job_id}


@app.get("/api/jobs/{job_id}")
def status(job_id: str):
    job = get_job(job_id)
    if job is None:
        raise HTTPException(404, "Job not found or its status has expired.")
    return job


app.mount("/", StaticFiles(directory=Path(__file__).parent.parent / "frontend", html=True))
