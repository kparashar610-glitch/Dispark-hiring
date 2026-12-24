from datetime import datetime, timedelta
from unittest.mock import Mock

import pytest
from sqlalchemy import create_engine, select

from app.database.reset_super_admin_password import reset_super_admin_password
from app.models.auth import Role, User, UserSession
from app.security.password import verify_password


@pytest.fixture
def database():
    test_engine = create_engine("sqlite://")
    for table in (Role.__table__, User.__table__, UserSession.__table__):
        table.create(test_engine)
    yield test_engine
    test_engine.dispose()


def test_reset_password_updates_super_admin_and_revokes_sessions(database):
    with database.begin() as connection:
        role_id = connection.execute(
            Role.__table__.insert().values(
                name="SUPER_ADMIN",
                display_name="Super Admin",
            )
        ).inserted_primary_key[0]
        user_id = connection.execute(
            User.__table__.insert().values(
                role_id=role_id,
                full_name="Super Admin",
                email="superadmin@example.com",
                password_hash="old-hash",
                account_status="ACTIVE",
                is_active=True,
            )
        ).inserted_primary_key[0]
        connection.execute(
            UserSession.__table__.insert().values(
                user_id=user_id,
                session_jti="active-session",
                refresh_token_hash="refresh-hash",
                is_active=True,
                expires_at=datetime.now() + timedelta(days=1),
            )
        )

        reset_super_admin_password(
            connection,
            email="SuperAdmin@example.com",
            password="a-strong-new-password",
        )

        password_hash = connection.execute(
            select(User.password_hash).where(User.id == user_id)
        ).scalar_one()
        session = connection.execute(
            select(UserSession.is_active, UserSession.revoked_at).where(
                UserSession.user_id == user_id
            )
        ).one()

    assert verify_password("a-strong-new-password", password_hash)
    assert session.is_active is False
    assert session.revoked_at is not None


def test_reset_password_refuses_unknown_super_admin(database):
    with database.begin() as connection:
        with pytest.raises(ValueError, match="No Super Admin account"):
            reset_super_admin_password(
                connection,
                email="unknown@example.com",
                password="a-strong-new-password",
            )


def test_reset_password_rejects_short_password_before_database_access():
    connection = Mock()
    with pytest.raises(ValueError, match="at least 12 characters"):
        reset_super_admin_password(
            connection,
            email="superadmin@example.com",
            password="short",
        )
    connection.execute.assert_not_called()
