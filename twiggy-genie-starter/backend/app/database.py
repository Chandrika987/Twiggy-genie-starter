from sqlalchemy import create_engine, inspect, text
from sqlalchemy.engine import make_url
from sqlalchemy.orm import DeclarativeBase, sessionmaker
from .config import settings

database_url = make_url(settings.database_url)
if database_url.drivername in {"postgres", "postgresql"}:
    # Render provides postgresql:// URLs. Pin the installed psycopg 3 driver;
    # SQLAlchemy otherwise defaults to psycopg2 for that scheme.
    database_url = database_url.set(drivername="postgresql+psycopg")

connect_args = {"check_same_thread": False} if database_url.get_backend_name() == "sqlite" else {}
engine_options = {"pool_pre_ping": True, "connect_args": connect_args}
if database_url.get_backend_name() == "postgresql":
    engine_options.update(
        pool_size=settings.db_pool_size,
        max_overflow=settings.db_max_overflow,
        pool_timeout=settings.db_pool_timeout,
        pool_recycle=1800,
    )
engine = create_engine(database_url, **engine_options)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)

class Base(DeclarativeBase):
    pass


def run_migrations():
    """Apply additive migrations; serialize the PostgreSQL check/alter step."""
    if engine.dialect.name == "postgresql":
        with engine.begin() as connection:
            # Render may start multiple workers together. Hold a transaction
            # advisory lock so only one worker applies this migration at once.
            connection.execute(
                text("SELECT pg_advisory_xact_lock(CAST(:key AS BIGINT))"),
                {"key": 731904221},
            )
            inspector = inspect(connection)
            if "order_confirmations" in inspector.get_table_names():
                connection.execute(text(
                    "ALTER TABLE order_confirmations "
                    "ADD COLUMN IF NOT EXISTS delivery_address VARCHAR NOT NULL DEFAULT ''"
                ))
        return

    inspector = inspect(engine)
    if "order_confirmations" in inspector.get_table_names():
        columns = {column["name"] for column in inspector.get_columns("order_confirmations")}
        if "delivery_address" not in columns:
            with engine.begin() as connection:
                connection.execute(text(
                    "ALTER TABLE order_confirmations "
                    "ADD COLUMN delivery_address VARCHAR NOT NULL DEFAULT ''"
                ))

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
