import logging
import threading
import uuid
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, field_validator

load_dotenv()
logger = logging.getLogger(__name__)
app = FastAPI(title="Content Crew", version="2.0.0")
jobs: dict[str, dict] = {}
lock = threading.Lock()
MAX_RUNNING = 2


class GenerateRequest(BaseModel):
    topic: str = Field(min_length=5, max_length=200)
    target_audience: str = Field(default="General audience", min_length=2, max_length=120)

    @field_validator("topic", "target_audience")
    @classmethod
    def strip_text(cls, value: str) -> str:
        return value.strip()


def run_crew(topic: str, target_audience: str, on_step):
    from backend.crew import run_crew as real
    return real(topic, target_audience, on_step)


def work(job_id: str, topic: str, target_audience: str):
    try:
        result = run_crew(topic, target_audience, lambda n: update_job(job_id, step=n))
        update_job(job_id, result=result, status="done", error=None)
    except Exception:
        logger.exception("Crew run failed")
        update_job(job_id, status="failed", error="Generation failed. Check server logs and API keys.")


def update_job(job_id: str, **values):
    with lock:
        if job_id in jobs:
            jobs[job_id].update(values)


@app.get("/api/health")
def health():
    return {"status": "ok", "service": "content-crew", "version": app.version}


@app.post("/api/generate", status_code=202)
def generate(req: GenerateRequest):
    topic = req.topic.strip()
    audience = req.target_audience.strip()
    if len(topic) < 5:
        raise HTTPException(422, "Topic must contain at least 5 characters.")
    if len(audience) < 2:
        raise HTTPException(422, "Target audience must contain at least 2 characters.")
    with lock:
        if sum(job["status"] == "running" for job in jobs.values()) >= MAX_RUNNING:
            raise HTTPException(429, "The crew is busy. Try again in a few minutes.")
        job_id = uuid.uuid4().hex
        jobs[job_id] = {
            "status": "running", "step": 0, "result": None,
            "topic": topic, "target_audience": audience, "error": None,
        }
    threading.Thread(target=work, args=(job_id, topic, audience), daemon=True).start()
    return {"id": job_id}


@app.get("/api/jobs/{job_id}")
def status(job_id: str):
    with lock:
        job = jobs.get(job_id)
        if job is None:
            raise HTTPException(404, "Job not found")
        return dict(job)


app.mount("/", StaticFiles(directory=Path(__file__).parent.parent / "frontend", html=True))
