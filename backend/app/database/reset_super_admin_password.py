import getpass
import sys

from email_validator import EmailNotValidError, validate_email
from sqlalchemy import func, select, text, update
from sqlalchemy.engine import Connection
from sqlalchemy.exc import SQLAlchemyError

from app.database.session import engine
from app.models.auth import Role, User, UserSession
from app.security.password import hash_password


def reset_super_admin_password(
    connection: Connection,
    *,
    email: str,
    password: str,
) -> None:
    if len(password) < 12:
        raise ValueError("Use a password with at least 12 characters.")

    normalized_email = email.strip().lower()
    account = connection.execute(
        select(User.id)
        .join(Role, Role.id == User.role_id)
        .where(
            func.lower(User.email) == normalized_email,
            Role.name == "SUPER_ADMIN",
        )
    ).first()
    if account is None:
        raise ValueError("No Super Admin account matches that email.")

    super_admin_id = account.id
    updated = connection.execute(
        update(User)
        .where(User.id == account.id)
        .values(
            password_hash=hash_password(password),
            updated_at=func.current_timestamp(),
        )
    )
    if updated.rowcount != 1:
        raise RuntimeError("The Super Admin password was not updated.")

    connection.execute(
        update(UserSession)
        .where(UserSession.user_id == super_admin_id)
        .values(
            is_active=False,
            revoked_at=func.coalesce(
                UserSession.revoked_at, func.current_timestamp()
            ),
            updated_at=func.current_timestamp(),
        )
    )


def main() -> int:
    try:
        email = validate_email(
            input("Super Admin email: ").strip(),
            check_deliverability=False,
        ).normalized.lower()
    except EmailNotValidError:
        print("Enter a valid email address.", file=sys.stderr)
        return 1

    password = getpass.getpass("New password (minimum 12 characters): ")
    confirmation = getpass.getpass("Confirm new password: ")
    if password != confirmation:
        print("Passwords do not match.", file=sys.stderr)
        return 1
    if len(password) < 12:
        print("Use a password with at least 12 characters.", file=sys.stderr)
        return 1

    try:
        with engine.begin() as connection:
            if connection.dialect.name == "mssql":
                database_name = connection.execute(
                    text("SELECT DB_NAME()")
                ).scalar_one()
                expected_database = engine.url.database
            elif connection.dialect.name == "mysql":
                database_name = connection.execute(
                    text("SELECT DATABASE()")
                ).scalar_one()
                expected_database = engine.url.database
            else:
                print(
                    f"Unsupported database dialect: {connection.dialect.name}.",
                    file=sys.stderr,
                )
                return 1

            database_matches = (
                database_name.casefold() == expected_database.casefold()
                if connection.dialect.name == "mysql"
                and database_name
                and expected_database
                else database_name == expected_database
            )
            if not expected_database or not database_matches:
                print(
                    "Connected database does not match the configured application database.",
                    file=sys.stderr,
                )
                return 1
            reset_super_admin_password(
                connection,
                email=email,
                password=password,
            )
    except ValueError as exc:
        print(str(exc), file=sys.stderr)
        return 1
    except SQLAlchemyError as exc:
        print(
            f"Database operation failed: {type(exc).__name__}. "
            "Check that the configured database server is running, reachable, "
            "and has the application schema.",
            file=sys.stderr,
        )
        return 1

    print("Super Admin password updated; existing sessions were revoked.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
