import time

from fastapi.testclient import TestClient

from backend import main

client = TestClient(main.app)


def test_health():
    assert client.get("/api/health").json() == {"status": "ok"}


def test_frontend_is_served():
    assert "Content Crew" in client.get("/").text


def test_short_topic_rejected():
    assert client.post("/api/generate", json={"topic": "ai"}).status_code == 422


def test_generate_flow(monkeypatch):
    monkeypatch.setattr(main, "run_crew", lambda topic, on_step: {"article": topic})
    job_id = client.post("/api/generate", json={"topic": "AI in Healthcare"}).json()["id"]
    for _ in range(50):
        job = client.get(f"/api/jobs/{job_id}").json()
        if job["status"] != "running":
            break
        time.sleep(0.05)
    assert job["result"] == {"article": "AI in Healthcare"}
