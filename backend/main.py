import logging
import threading
import uuid
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

load_dotenv()
app = FastAPI(title="Content Crew")
jobs: dict[str, dict] = {}  # in memory: run a single server process
lock = threading.Lock()
MAX_RUNNING = 2  # limits API spend


class Request(BaseModel):
    topic: str = Field(min_length=5, max_length=200)


def run_crew(topic, on_step):
    from backend.crew import run_crew as real  # lazy: keeps tests fast
    return real(topic, on_step)


def work(job_id: str, topic: str):
    job = jobs[job_id]
    try:
        job["result"] = run_crew(topic, lambda n: job.update(step=n))
        job["status"] = "done"
    except Exception:
        logging.exception("Crew run failed")
        job["status"] = "failed"


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.post("/api/generate", status_code=202)
def generate(req: Request):
    topic = req.topic.strip()
    if len(topic) < 5:
        raise HTTPException(422, "Topic is too short")
    with lock:
        if sum(j["status"] == "running" for j in jobs.values()) >= MAX_RUNNING:
            raise HTTPException(429, "The crew is busy. Try again in a few minutes.")
        job_id = uuid.uuid4().hex
        jobs[job_id] = {"status": "running", "step": 0, "result": None}
    threading.Thread(target=work, args=(job_id, topic), daemon=True).start()
    return {"id": job_id}


@app.get("/api/jobs/{job_id}")
def status(job_id: str):
    if job_id not in jobs:
        raise HTTPException(404, "Job not found")
    return jobs[job_id]


app.mount("/", StaticFiles(directory=Path(__file__).parent.parent / "frontend", html=True))
