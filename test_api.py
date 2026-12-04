"""Automated tests for the StudyTrack REST API and input validation."""
from datetime import date, timedelta

import pytest

from app import create_app


@pytest.fixture
def client(tmp_path):
    app = create_app(
        {
            "TESTING": True,
            "DATABASE": str(tmp_path / "test.sqlite3"),
        }
    )
    with app.test_client() as test_client:
        yield test_client


def task_payload(**overrides):
    payload = {
        "title": "Powtórzyć anatomię",
        "subject": "Anatomia",
        "description": "Rozdział o kończynie górnej",
        "due_date": (date.today() + timedelta(days=10)).isoformat(),
        "priority": "high",
        "status": "todo",
    }
    payload.update(overrides)
    return payload


def create_task(client, **overrides):
    response = client.post("/api/tasks", json=task_payload(**overrides))
    assert response.status_code == 201
    return response.get_json()["task"]


def test_health_endpoint_and_security_headers(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.get_json() == {"status": "ok", "application": "StudyTrack"}
    assert response.headers["X-Content-Type-Options"] == "nosniff"
    assert response.headers["X-Frame-Options"] == "DENY"
    assert "default-src 'self'" in response.headers["Content-Security-Policy"]


def test_home_page_is_rendered(client):
    response = client.get("/")
    assert response.status_code == 200
    assert b"StudyTrack" in response.data
    assert b"searchInput" in response.data


def test_create_list_and_stats(client):
    task = create_task(client)
    assert task["title"] == "Powtórzyć anatomię"

    listed = client.get("/api/tasks?q=anatomi")
    assert listed.status_code == 200
    assert listed.get_json()["total"] == 1

    stats = client.get("/api/stats").get_json()
    assert stats["total"] == 1
    assert stats["todo"] == 1
    assert stats["completion"] == 0


def test_create_uses_documented_defaults(client):
    response = client.post("/api/tasks", json={"title": "Nowe zadanie"})
    assert response.status_code == 201
    task = response.get_json()["task"]
    assert task["subject"] == ""
    assert task["description"] == ""
    assert task["due_date"] is None
    assert task["priority"] == "medium"
    assert task["status"] == "todo"


def test_validation_rejects_empty_title_and_invalid_status(client):
    empty_title = client.post("/api/tasks", json=task_payload(title="  "))
    assert empty_title.status_code == 400
    assert "title" in empty_title.get_json()["fields"]

    invalid_status = client.post("/api/tasks", json=task_payload(status="started"))
    assert invalid_status.status_code == 400
    assert "status" in invalid_status.get_json()["fields"]


def test_date_validation_accepts_only_real_iso_calendar_dates(client):
    valid = client.post("/api/tasks", json=task_payload(due_date="2026-12-10"))
    assert valid.status_code == 201

    for invalid_date in ("20261210", "2026-W50-4", "2026-02-30", "10-12-2026", 20261210):
        response = client.post("/api/tasks", json=task_payload(due_date=invalid_date))
        assert response.status_code == 400, invalid_date
        assert "due_date" in response.get_json()["fields"]


def test_update_and_delete_task(client):
    task = create_task(client)
    task_id = task["id"]

    updated = client.patch(f"/api/tasks/{task_id}", json={"status": "done"})
    assert updated.status_code == 200
    assert updated.get_json()["task"]["status"] == "done"

    deleted = client.delete(f"/api/tasks/{task_id}")
    assert deleted.status_code == 200
    assert client.get("/api/tasks").get_json()["total"] == 0


def test_patch_can_clear_optional_date_but_rejects_empty_update(client):
    task = create_task(client)
    cleared = client.patch(f"/api/tasks/{task['id']}", json={"due_date": None})
    assert cleared.status_code == 200
    assert cleared.get_json()["task"]["due_date"] is None

    empty = client.patch(f"/api/tasks/{task['id']}", json={})
    assert empty.status_code == 400


def test_patch_rejects_unknown_fields_and_invalid_types(client):
    task = create_task(client)
    unknown = client.patch(f"/api/tasks/{task['id']}", json={"created_at": "fake"})
    assert unknown.status_code == 400

    invalid_type = client.patch(f"/api/tasks/{task['id']}", json={"subject": None})
    assert invalid_type.status_code == 400
    assert "subject" in invalid_type.get_json()["fields"]


def test_filter_by_priority_and_missing_resource(client):
    create_task(client, priority="high")
    create_task(client, title="Czytanie", priority="low")

    response = client.get("/api/tasks?priority=low")
    assert response.status_code == 200
    assert response.get_json()["total"] == 1

    missing = client.patch("/api/tasks/999", json={"status": "done"})
    assert missing.status_code == 404


def test_invalid_filters_are_rejected(client):
    assert client.get("/api/tasks?status=started").status_code == 400
    assert client.get("/api/tasks?priority=urgent").status_code == 400


def test_search_treats_like_wildcards_as_literal_characters(client):
    create_task(client, title="Rachunek 100%", subject="Matematyka")
    create_task(client, title="Rachunek 100X", subject="Matematyka")
    create_task(client, title="Kod A_B", subject="Programowanie")
    create_task(client, title="Kod A-B", subject="Programowanie")
    create_task(client, title="Kod !A", subject="Programowanie")
    create_task(client, title="Kod A", subject="Programowanie")

    percent = client.get("/api/tasks?q=100%")
    assert percent.get_json()["total"] == 1
    assert percent.get_json()["tasks"][0]["title"] == "Rachunek 100%"

    underscore = client.get("/api/tasks?q=A_B")
    assert underscore.get_json()["total"] == 1
    assert underscore.get_json()["tasks"][0]["title"] == "Kod A_B"

    escape_char = client.get("/api/tasks?q=%21A")
    assert escape_char.get_json()["total"] == 1
    assert escape_char.get_json()["tasks"][0]["title"] == "Kod !A"


def test_stats_count_only_active_overdue_tasks_and_list_upcoming(client):
    yesterday = (date.today() - timedelta(days=1)).isoformat()
    tomorrow = (date.today() + timedelta(days=1)).isoformat()
    create_task(client, title="Zaległe", due_date=yesterday, status="in_progress")
    create_task(client, title="Zaległe ukończone", due_date=yesterday, status="done")
    create_task(client, title="Na jutro", due_date=tomorrow, status="todo")

    stats = client.get("/api/stats").get_json()
    assert stats["total"] == 3
    assert stats["overdue"] == 1
    assert [task["title"] for task in stats["upcoming"]] == ["Na jutro"]


def test_payload_size_limit_returns_json_413(client):
    response = client.post(
        "/api/tasks",
        data='{"title":"' + ("x" * (70 * 1024)) + '"}',
        content_type="application/json",
    )
    assert response.status_code == 413
    assert "error" in response.get_json()


def test_unknown_api_route_returns_json_404(client):
    response = client.get("/api/does-not-exist")
    assert response.status_code == 404
    assert "error" in response.get_json()


def test_unknown_api_method_returns_json_405(client):
    response = client.put("/api/tasks")
    assert response.status_code == 405
    assert "error" in response.get_json()


def test_factory_does_not_create_database_when_module_is_imported(tmp_path, monkeypatch):
    import importlib

    import app as app_module

    database_path = tmp_path / "must-not-be-created.sqlite3"
    monkeypatch.setenv("STUDYTRACK_DATABASE", str(database_path))
    importlib.reload(app_module)

    assert not database_path.exists()


def test_in_memory_database_persists_between_requests():
    app = create_app({"TESTING": True, "DATABASE": ":memory:"})
    try:
        with app.test_client() as memory_client:
            created = create_task(memory_client, title="Zadanie w pamięci")
            listed = memory_client.get("/api/tasks").get_json()
            assert listed["total"] == 1
            assert listed["tasks"][0]["id"] == created["id"]
    finally:
        app.extensions["studytrack_memory_keeper"].close()


def test_text_fields_are_trimmed_and_length_limits_are_enforced(client):
    response = client.post(
        "/api/tasks",
        json={
            "title": "  Powtórka  ",
            "subject": "  Anatomia  ",
            "description": "  Mięśnie kończyny górnej  ",
        },
    )
    assert response.status_code == 201
    task = response.get_json()["task"]
    assert task["title"] == "Powtórka"
    assert task["subject"] == "Anatomia"
    assert task["description"] == "Mięśnie kończyny górnej"

    too_long = client.post("/api/tasks", json=task_payload(title="x" * 101))
    assert too_long.status_code == 400
    assert "title" in too_long.get_json()["fields"]

    too_long_subject = client.post("/api/tasks", json=task_payload(subject="x" * 61))
    assert too_long_subject.status_code == 400
    assert "subject" in too_long_subject.get_json()["fields"]

    too_long_description = client.post(
        "/api/tasks", json=task_payload(description="x" * 501)
    )
    assert too_long_description.status_code == 400
    assert "description" in too_long_description.get_json()["fields"]


def test_api_rejects_non_object_json_payloads(client):
    response = client.post("/api/tasks", json=[{"title": "Nieprawidłowe"}])
    assert response.status_code == 400
    assert "body" in response.get_json()["fields"]


def test_partial_update_preserves_fields_not_in_the_patch(client):
    task = create_task(
        client,
        title="Anatomia",
        subject="Układ kostny",
        description="Powtórzyć kości czaszki",
        priority="high",
    )
    response = client.patch(
        f"/api/tasks/{task['id']}", json={"status": "in_progress"}
    )
    assert response.status_code == 200
    updated = response.get_json()["task"]
    assert updated["status"] == "in_progress"
    assert updated["title"] == "Anatomia"
    assert updated["subject"] == "Układ kostny"
    assert updated["description"] == "Powtórzyć kości czaszki"
    assert updated["priority"] == "high"


def test_combined_filters_and_upcoming_limit(client):
    for number in range(7):
        create_task(
            client,
            title=f"Anatomia {number}",
            subject="Anatomia",
            priority="high" if number < 6 else "low",
            due_date=(date.today() + timedelta(days=number + 1)).isoformat(),
        )

    filtered = client.get("/api/tasks?status=todo&priority=high").get_json()
    assert filtered["total"] == 6
    assert all(task["priority"] == "high" for task in filtered["tasks"])

    upcoming = client.get("/api/stats").get_json()["upcoming"]
    assert len(upcoming) == 5
    assert [task["title"] for task in upcoming] == [
        "Anatomia 0", "Anatomia 1", "Anatomia 2", "Anatomia 3", "Anatomia 4"
    ]


def test_deleting_nonexistent_task_returns_404(client):
    response = client.delete("/api/tasks/987654")
    assert response.status_code == 404



def test_search_is_case_insensitive_for_polish_characters(client):
    create_task(client, title="Łacińskie nazwy kości", subject="Anatomia")

    lowercase = client.get("/api/tasks?q=łacińskie")
    uppercase = client.get("/api/tasks?q=ŁACIŃSKIE")

    assert lowercase.get_json()["total"] == 1
    assert uppercase.get_json()["total"] == 1
