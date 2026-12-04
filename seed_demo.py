"""Optional demo-data loader: run with `python seed_demo.py`."""
from datetime import date, timedelta

from app import create_app, get_db, utc_now

DEMO_TASKS = [
    ("Powtórzyć kości kończyny górnej", "Anatomia", "Przejrzeć nazwy łacińskie i najważniejsze punkty orientacyjne.", 2, "high", "todo"),
    ("Przygotować notatki z fizjologii", "Fizjologia", "Uporządkować materiał z ostatniego wykładu.", 4, "medium", "in_progress"),
    ("Rozwiązać test z biologii komórki", "Histologia", "Wykonać zestaw pytań kontrolnych.", 1, "high", "todo"),
    ("Przeczytać rozdział o tkance łącznej", "Histologia", "Zwrócić uwagę na rodzaje komórek i włókien.", 6, "low", "todo"),
    ("Uzupełnić fiszki z biochemii", "Biochemia", "Dodać brakujące definicje do zestawu.", -1, "medium", "done"),
    ("Przygotować plan nauki na kolejny tydzień", "Organizacja", "Rozłożyć powtórki na krótkie bloki.", 3, "low", "in_progress"),
]


def main() -> None:
    app = create_app()
    with app.app_context():
        db = get_db()
        count = db.execute("SELECT COUNT(*) FROM tasks").fetchone()[0]
        if count:
            print(f"Baza zawiera już {count} zadań. Nie dodano danych demonstracyjnych.")
            return

        now = utc_now()
        for title, subject, description, offset, priority, status in DEMO_TASKS:
            due = (date.today() + timedelta(days=offset)).isoformat()
            db.execute(
                """INSERT INTO tasks (title, subject, description, due_date, priority, status, created_at, updated_at)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
                (title, subject, description, due, priority, status, now, now),
            )
        db.commit()
        print(f"Dodano {len(DEMO_TASKS)} przykładowych zadań.")


if __name__ == "__main__":
    main()
