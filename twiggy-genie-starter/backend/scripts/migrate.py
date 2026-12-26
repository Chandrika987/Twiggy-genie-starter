"""Apply additive, idempotent schema migrations without replacing user data."""
from app.database import run_migrations


def migrate() -> None:
    run_migrations()
    print("Additive database migrations are current")


if __name__ == "__main__":
    migrate()
