"""StudyTrack - student task planner built with Flask, JavaScript and SQLite."""
from __future__ import annotations

import os
import re
import sqlite3
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Any

from flask import Flask, current_app, g, jsonify, render_template, request

BASE_DIR = Path(__file__).resolve().parent
ALLOWED_STATUSES = {"todo", "in_progress", "done"}
ALLOWED_PRIORITIES = {"low", "medium", "high"}
EDITABLE_FIELDS = {"title", "subject", "description", "due_date", "priority", "status"}
ISO_DATE_PATTERN = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def get_db() -> sqlite3.Connection:
    """Return a SQLite connection scoped to the current Flask request/context."""
    if "db" not in g:
        database_target = str(current_app.config["DATABASE_TARGET"])
        connection = sqlite3.connect(
            database_target,
            timeout=5,
            uri=bool(current_app.config.get("DATABASE_IS_URI", False)),
        )
        connection.row_factory = sqlite3.Row
        connection.create_function(
            "CASEFOLD",
            1,
            lambda value: value.casefold() if isinstance(value, str) else value,
            deterministic=True,
        )
        connection.execute("PRAGMA foreign_keys = ON")
        connection.execute("PRAGMA busy_timeout = 5000")
        g.db = connection
    return g.db


def close_db(_error: BaseException | None = None) -> None:
    """Close the connection associated with the current Flask context."""
    connection = g.pop("db", None)
    if connection is not None:
        connection.close()


def init_db() -> None:
    """Create the database schema and enable WAL for file-backed databases."""
    db = get_db()
    if not current_app.config.get("DATABASE_IS_MEMORY", False):
        db.execute("PRAGMA journal_mode = WAL")
    schema = (BASE_DIR / "schema.sql").read_text(encoding="utf-8")
    db.executescript(schema)
    db.commit()


def utc_now() -> str:
    """Return a timezone-aware UTC timestamp in ISO 8601 format."""
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def row_to_dict(row: sqlite3.Row) -> dict[str, Any]:
    return {key: row[key] for key in row.keys()}


def validate_task_payload(
    payload: Any, *, partial: bool = False
) -> tuple[dict[str, Any] | None, dict[str, str] | None]:
    """Validate API input and return normalized values or field-level errors."""
    if not isinstance(payload, dict):
        return None, {"body": "Oczekiwano danych w formacie JSON."}

    unknown = set(payload) - EDITABLE_FIELDS
    if unknown:
        return None, {"body": f"Nieobsługiwane pola: {', '.join(sorted(unknown))}."}

    values: dict[str, Any] = {}
    errors: dict[str, str] = {}

    if not partial or "title" in payload:
        title = payload.get("title", "")
        if not isinstance(title, str) or not title.strip():
            errors["title"] = "Podaj nazwę zadania."
        elif len(title.strip()) > 100:
            errors["title"] = "Nazwa może mieć maksymalnie 100 znaków."
        else:
            values["title"] = title.strip()

    if not partial or "subject" in payload:
        subject = payload.get("subject", "")
        if not isinstance(subject, str):
            errors["subject"] = "Przedmiot musi być tekstem."
        elif len(subject.strip()) > 60:
            errors["subject"] = "Przedmiot może mieć maksymalnie 60 znaków."
        else:
            values["subject"] = subject.strip()

    if not partial or "description" in payload:
        description = payload.get("description", "")
        if not isinstance(description, str):
            errors["description"] = "Opis musi być tekstem."
        elif len(description.strip()) > 500:
            errors["description"] = "Opis może mieć maksymalnie 500 znaków."
        else:
            values["description"] = description.strip()

    if not partial or "due_date" in payload:
        due_date = payload.get("due_date")
        if due_date is None or due_date == "":
            values["due_date"] = None
        elif not isinstance(due_date, str) or not ISO_DATE_PATTERN.fullmatch(due_date):
            errors["due_date"] = "Termin musi mieć format RRRR-MM-DD."
        else:
            try:
                parsed_date = date.fromisoformat(due_date)
            except ValueError:
                errors["due_date"] = "Podana data kalendarzowa nie istnieje."
            else:
                # Reject permissive or non-canonical representations explicitly.
                if parsed_date.isoformat() != due_date:
                    errors["due_date"] = "Termin musi mieć format RRRR-MM-DD."
                else:
                    values["due_date"] = due_date

    if not partial or "priority" in payload:
        priority = payload.get("priority", "medium")
        if not isinstance(priority, str) or priority not in ALLOWED_PRIORITIES:
            errors["priority"] = "Nieprawidłowy priorytet."
        else:
            values["priority"] = priority

    if not partial or "status" in payload:
        status = payload.get("status", "todo")
        if not isinstance(status, str) or status not in ALLOWED_STATUSES:
            errors["status"] = "Nieprawidłowy status zadania."
        else:
            values["status"] = status

    return (None, errors) if errors else (values, None)


def create_app(test_config: dict[str, Any] | None = None) -> Flask:
    """Application factory; importing this module does not create a database."""
    app = Flask(__name__)
    app.config.from_mapping(
        DATABASE=os.environ.get(
            "STUDYTRACK_DATABASE",
            str(Path(app.instance_path) / "studytrack.sqlite3"),
        ),
        MAX_CONTENT_LENGTH=64 * 1024,
    )
    if test_config:
        app.config.update(test_config)

    # SQLite closes request-scoped connections. A shared-cache URI plus a keeper
    # connection makes the optional :memory: setting persist for the app lifetime.
    configured_database = str(app.config["DATABASE"])
    if configured_database == ":memory:":
        memory_uri = f"file:studytrack_{id(app)}?mode=memory&cache=shared"
        app.config["DATABASE_TARGET"] = memory_uri
        app.config["DATABASE_IS_URI"] = True
        app.config["DATABASE_IS_MEMORY"] = True
        app.extensions["studytrack_memory_keeper"] = sqlite3.connect(
            memory_uri, uri=True, check_same_thread=False
        )
    else:
        app.config["DATABASE_TARGET"] = configured_database
        app.config["DATABASE_IS_URI"] = False
        app.config["DATABASE_IS_MEMORY"] = False
        Path(configured_database).expanduser().parent.mkdir(parents=True, exist_ok=True)

    # Flask 2.3+ uses the JSON provider instead of the removed JSON_AS_ASCII option.
    app.json.ensure_ascii = False
    app.json.sort_keys = False

    Path(app.instance_path).mkdir(parents=True, exist_ok=True)
    app.teardown_appcontext(close_db)
    with app.app_context():
        init_db()

    @app.after_request
    def add_security_headers(response):
        """Apply a restrictive policy suitable for this same-origin local app."""
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.headers.setdefault(
            "Permissions-Policy",
            "camera=(), microphone=(), geolocation=()",
        )
        response.headers.setdefault(
            "Content-Security-Policy",
            "default-src 'self'; "
            "base-uri 'self'; "
            "form-action 'self'; "
            "frame-ancestors 'none'; "
            "object-src 'none'; "
            "script-src 'self'; "
            "style-src 'self' 'unsafe-inline'; "
            "img-src 'self' data:; "
            "connect-src 'self'",
        )
        return response

    @app.get("/")
    def index():
        return render_template("index.html")

    @app.get("/api/health")
    def health():
        # Also checks that a lightweight query against the configured DB succeeds.
        get_db().execute("SELECT 1").fetchone()
        return jsonify({"status": "ok", "application": "StudyTrack"})

    @app.get("/api/tasks")
    def list_tasks():
        status = request.args.get("status", "all")
        priority = request.args.get("priority", "all")
        query = request.args.get("q", "").strip()[:100]

        if status != "all" and status not in ALLOWED_STATUSES:
            return jsonify({"error": "Nieprawidłowy filtr statusu."}), 400
        if priority != "all" and priority not in ALLOWED_PRIORITIES:
            return jsonify({"error": "Nieprawidłowy filtr priorytetu."}), 400

        conditions: list[str] = []
        params: list[Any] = []
        if status != "all":
            conditions.append("status = ?")
            params.append(status)
        if priority != "all":
            conditions.append("priority = ?")
            params.append(priority)
        if query:
            # Treat %, _ and ! as literal characters instead of LIKE wildcards.
            escaped_query = query.casefold().replace("!", "!!").replace("%", "!%").replace("_", "!_")
            conditions.append(
                "(CASEFOLD(title) LIKE ? ESCAPE '!' OR CASEFOLD(subject) LIKE ? ESCAPE '!' "
                "OR CASEFOLD(description) LIKE ? ESCAPE '!')"
            )
            pattern = f"%{escaped_query}%"
            params.extend([pattern, pattern, pattern])

        where_sql = f"WHERE {' AND '.join(conditions)}" if conditions else ""
        rows = get_db().execute(
            f"""SELECT * FROM tasks {where_sql}
                ORDER BY CASE status WHEN 'todo' THEN 0 WHEN 'in_progress' THEN 1 ELSE 2 END,
                         CASE priority WHEN 'high' THEN 0 WHEN 'medium' THEN 1 ELSE 2 END,
                         CASE WHEN due_date IS NULL THEN 1 ELSE 0 END,
                         due_date ASC, created_at DESC""",
            params,
        ).fetchall()
        tasks = [row_to_dict(row) for row in rows]
        return jsonify({"tasks": tasks, "total": len(tasks)})

    @app.get("/api/stats")
    def get_stats():
        today = date.today().isoformat()
        db = get_db()
        counts = db.execute(
            """SELECT COUNT(*) AS total,
                      SUM(CASE WHEN status = 'todo' THEN 1 ELSE 0 END) AS todo,
                      SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) AS in_progress,
                      SUM(CASE WHEN status = 'done' THEN 1 ELSE 0 END) AS done,
                      SUM(CASE WHEN status != 'done' AND due_date IS NOT NULL AND due_date < ? THEN 1 ELSE 0 END) AS overdue
               FROM tasks""",
            (today,),
        ).fetchone()
        upcoming = db.execute(
            """SELECT id, title, subject, due_date, priority, status FROM tasks
               WHERE status != 'done' AND due_date IS NOT NULL AND due_date >= ?
               ORDER BY due_date ASC, CASE priority WHEN 'high' THEN 0 WHEN 'medium' THEN 1 ELSE 2 END, id ASC LIMIT 5""",
            (today,),
        ).fetchall()
        result = {
            key: int(counts[key] or 0)
            for key in ("total", "todo", "in_progress", "done", "overdue")
        }
        result["completion"] = (
            round((result["done"] / result["total"]) * 100)
            if result["total"]
            else 0
        )
        result["upcoming"] = [row_to_dict(row) for row in upcoming]
        return jsonify(result)

    @app.post("/api/tasks")
    def create_task():
        values, errors = validate_task_payload(request.get_json(silent=True))
        if errors:
            return jsonify({"error": "Nie udało się dodać zadania.", "fields": errors}), 400

        now = utc_now()
        cursor = get_db().execute(
            """INSERT INTO tasks (title, subject, description, due_date, priority, status, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                values["title"], values["subject"], values["description"],
                values["due_date"], values["priority"], values["status"], now, now,
            ),
        )
        get_db().commit()
        task = get_db().execute(
            "SELECT * FROM tasks WHERE id = ?", (cursor.lastrowid,)
        ).fetchone()
        return jsonify({"task": row_to_dict(task)}), 201

    @app.patch("/api/tasks/<int:task_id>")
    def update_task(task_id: int):
        db = get_db()
        current = db.execute(
            "SELECT * FROM tasks WHERE id = ?", (task_id,)
        ).fetchone()
        if current is None:
            return jsonify({"error": "Nie znaleziono zadania."}), 404

        payload = request.get_json(silent=True)
        values, errors = validate_task_payload(payload, partial=True)
        if errors:
            return jsonify({"error": "Nie udało się zapisać zmian.", "fields": errors}), 400
        if not values:
            return jsonify({"error": "Nie przekazano żadnych zmian."}), 400

        merged = row_to_dict(current)
        merged.update(values)
        _full_values, full_errors = validate_task_payload(
            {key: merged[key] for key in EDITABLE_FIELDS}
        )
        if full_errors:
            return jsonify({"error": "Nieprawidłowe dane zadania.", "fields": full_errors}), 400

        assignments = ", ".join(f"{field} = ?" for field in values)
        params = [values[field] for field in values]
        params.extend([utc_now(), task_id])
        db.execute(
            f"UPDATE tasks SET {assignments}, updated_at = ? WHERE id = ?",
            params,
        )
        db.commit()
        updated = db.execute(
            "SELECT * FROM tasks WHERE id = ?", (task_id,)
        ).fetchone()
        return jsonify({"task": row_to_dict(updated)})

    @app.delete("/api/tasks/<int:task_id>")
    def delete_task(task_id: int):
        db = get_db()
        cursor = db.execute("DELETE FROM tasks WHERE id = ?", (task_id,))
        db.commit()
        if cursor.rowcount == 0:
            return jsonify({"error": "Nie znaleziono zadania."}), 404
        return jsonify({"message": "Zadanie zostało usunięte."})

    @app.errorhandler(413)
    def payload_too_large(_error):
        return jsonify({"error": "Przesłane dane są zbyt duże."}), 413

    @app.errorhandler(404)
    def not_found(error):
        if request.path.startswith("/api/"):
            return jsonify({"error": "Nie znaleziono zasobu API."}), 404
        return error

    @app.errorhandler(405)
    def method_not_allowed(_error):
        if request.path.startswith("/api/"):
            return jsonify({"error": "Niedozwolona metoda żądania."}), 405
        return "Niedozwolona metoda żądania.", 405

    @app.errorhandler(500)
    def internal_server_error(_error):
        current_app.logger.exception("Nieobsłużony błąd aplikacji")
        if request.path.startswith("/api/"):
            return jsonify({"error": "Wystąpił wewnętrzny błąd serwera."}), 500
        return "Wystąpił wewnętrzny błąd serwera.", 500

    return app


if __name__ == "__main__":
    application = create_app()
    application.run(
        host=os.environ.get("STUDYTRACK_HOST", "127.0.0.1"),
        port=int(os.environ.get("PORT", "5000")),
        debug=False,
    )
