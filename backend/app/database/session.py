from datetime import datetime, timezone
import ssl
from urllib.parse import parse_qsl, quote, urlencode, urlsplit, urlunsplit
from sqlalchemy import create_engine, DateTime
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker
from app.core.config import get_settings

DEFAULT_LOCAL_MSSQL_URL = (
    "mssql+pyodbc://sa:Diaspark%401234@mssql:1433/DiasparkHiring"
    "?driver=ODBC+Driver+18+for+SQL+Server&TrustServerCertificate=yes"
)


def _normalize_mssql_url(url: str, *, driver: str, encrypt: str, trust_cert: str) -> str:
    if url.startswith("mssql://"):
        url = "mssql+pyodbc://" + url[len("mssql://") :]
    parts = urlsplit(url)
    query_items = parse_qsl(parts.query, keep_blank_values=True)
    existing_keys = {key.lower() for key, _ in query_items}
    if "driver" not in existing_keys and driver:
        query_items.append(("driver", driver))
    if "encrypt" not in existing_keys and encrypt:
        query_items.append(("Encrypt", encrypt))
    if "trustservercertificate" not in existing_keys and trust_cert:
        query_items.append(("TrustServerCertificate", trust_cert))
    return urlunsplit(
        (parts.scheme, parts.netloc, parts.path, urlencode(query_items), parts.fragment)
    )


def _build_database_url(settings) -> str:
    raw_url = settings.DATABASE_URL.strip()
    if "://" in raw_url:
        if raw_url.startswith("mysql://"):
            return "mysql+pymysql://" + raw_url[len("mysql://") :]
        if raw_url.startswith(("mssql://", "mssql+pyodbc://")):
            return _normalize_mssql_url(
                raw_url,
                driver=settings.DB_DRIVER.strip(),
                encrypt=settings.DB_ENCRYPT.strip(),
                trust_cert=settings.DB_TRUST_SERVER_CERT.strip(),
            )
        return raw_url

    db_host = settings.DB_HOST.strip()
    db_name = settings.DB_NAME.strip()
    db_user = settings.DB_USER.strip()
    db_password = settings.DB_PASSWORD
    if db_host and db_name and db_user:
        encoded_user = quote(db_user, safe="")
        encoded_password = quote(db_password, safe="")
        encoded_db = quote(db_name, safe="")
        db_port = settings.DB_PORT.strip()
        dialect = settings.DB_DIALECT.strip().lower()
        if not dialect:
            if db_port == "1433" or db_host.lower().endswith(".databaseasp.net"):
                dialect = "mssql"
            else:
                dialect = "mysql"

        if dialect in {"mssql", "sqlserver", "pyodbc"}:
            port = db_port or "1433"
            url = f"mssql+pyodbc://{encoded_user}:{encoded_password}@{db_host}:{port}/{encoded_db}"
            return _normalize_mssql_url(
                url,
                driver=settings.DB_DRIVER.strip(),
                encrypt=settings.DB_ENCRYPT.strip(),
                trust_cert=settings.DB_TRUST_SERVER_CERT.strip(),
            )

        port = db_port or "3306"
        return f"mysql+pymysql://{encoded_user}:{encoded_password}@{db_host}:{port}/{encoded_db}"

    return raw_url or DEFAULT_LOCAL_MSSQL_URL


settings = get_settings()

database_url = _build_database_url(settings)

connect_args = {}
engine_options = {}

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
