import time

from fastapi.testclient import TestClient

from backend import main

client = TestClient(main.app)


def test_health():
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_frontend_is_served():
    response = client.get("/")
    assert response.status_code == 200
    assert "Content Crew" in response.text


def test_short_topic_rejected():
    assert client.post("/api/generate", json={"topic": "ai"}).status_code == 422


def test_generate_flow(monkeypatch):
    def fake_crew(topic, target_audience, on_step):
        on_step(1)
        return {"article": topic, "target_audience": target_audience}

    monkeypatch.setattr(main, "run_crew", fake_crew)
    response = client.post(
        "/api/generate",
        json={"topic": "AI in Healthcare", "target_audience": "Healthcare professionals"},
    )
    assert response.status_code == 202
    job_id = response.json()["id"]
    for _ in range(50):
        job = client.get(f"/api/jobs/{job_id}").json()
        if job["status"] != "running":
            break
        time.sleep(0.05)
    assert job["status"] == "done"
    assert job["step"] == 1
    assert job["result"]["article"] == "AI in Healthcare"
    assert job["result"]["target_audience"] == "Healthcare professionals"


def test_unknown_job_returns_404():
    assert client.get("/api/jobs/not-a-real-job").status_code == 404
