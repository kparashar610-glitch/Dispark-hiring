from datetime import datetime, timezone
import os
import ssl
from urllib.parse import parse_qsl, quote, urlencode, urlsplit, urlunsplit
from sqlalchemy import create_engine, DateTime
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker
from app.core.config import get_settings

settings = get_settings()

database_url = settings.DATABASE_URL.strip()

# Fallback: build MySQL URL from individual DB_* env vars if DATABASE_URL has no scheme
if "://" not in database_url:
    db_host = os.getenv("DB_HOST", "").strip()
    db_port = os.getenv("DB_PORT", "3306").strip() or "3306"
    db_name = os.getenv("DB_NAME", "").strip()
    db_user = os.getenv("DB_USER", "").strip()
    db_password = os.getenv("DB_PASSWORD", "")
    if db_host and db_name and db_user:
        encoded_user = quote(db_user, safe="")
        encoded_password = quote(db_password, safe="")
        database_url = f"mysql+pymysql://{encoded_user}:{encoded_password}@{db_host}:{db_port}/{db_name}"

connect_args = {}
engine_options = {}

if database_url.startswith("mysql://"):
    database_url = "mysql+pymysql://" + database_url[len("mysql://") :]

if database_url.startswith("sqlite"):
    connect_args = {"check_same_thread": False}
else:
    if database_url.startswith("mysql+pymysql://"):
        parts = urlsplit(database_url)
        query_items = parse_qsl(parts.query, keep_blank_values=True)
        filtered_items = []
        wants_ssl = "aivencloud.com" in (parts.hostname or "").lower()
        has_ssl_ca = False
        for key, value in query_items:
            norm_key = key.lower().replace("_", "-")
            if norm_key == "ssl-mode":
                if value.upper() in {"REQUIRED", "VERIFY_CA", "VERIFY_IDENTITY"}:
                    wants_ssl = True
                continue
            if norm_key == "ssl-ca":
                has_ssl_ca = True
            filtered_items.append((key, value))
        if filtered_items != query_items:
            database_url = urlunsplit(
                (parts.scheme, parts.netloc, parts.path, urlencode(filtered_items), parts.fragment)
            )
        if wants_ssl and not has_ssl_ca:
            ssl_ctx = ssl.create_default_context()
            ssl_ctx.check_hostname = False
            ssl_ctx.verify_mode = ssl.CERT_NONE
            connect_args["ssl"] = ssl_ctx
    engine_options = {
        "pool_size": settings.DB_POOL_SIZE,
        "max_overflow": settings.DB_MAX_OVERFLOW,
        "pool_timeout": settings.DB_POOL_TIMEOUT,
        "pool_recycle": settings.DB_POOL_RECYCLE,
    }

engine = create_engine(
    database_url,
    pool_pre_ping=True,
    connect_args=connect_args,
    **engine_options,
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def utc_now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class Base(DeclarativeBase):
    pass


class TimestampMixin:
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=utc_now, nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=utc_now, onupdate=utc_now, nullable=False
    )


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
