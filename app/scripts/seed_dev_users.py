"""Seed or update dev users for role-based smoke/UAT checks.

Usage:
    python -m app.scripts.seed_dev_users

Optional overrides:
    export DEV_STUDENT_EMAIL=student@example.com
    export DEV_INSTRUCTOR_EMAIL=instructor@example.com
    export DEV_ADMIN_EMAIL=admin@example.com
    export DEV_USERS_PASSWORD='Secret123!'
"""

from __future__ import annotations

import os
from dataclasses import dataclass

from sqlalchemy import select

from app.core.security import hash_password
from app.db.session import SessionLocal
from app.domains.users.models import User


@dataclass(frozen=True)
class SeedUser:
    email: str
    role: str


def _resolve_seed_users() -> list[SeedUser]:
    return [
        SeedUser(email=os.getenv("DEV_STUDENT_EMAIL", "student@example.com"), role="student"),
        SeedUser(email=os.getenv("DEV_INSTRUCTOR_EMAIL", "instructor@example.com"), role="instructor"),
        SeedUser(email=os.getenv("DEV_ADMIN_EMAIL", "admin@example.com"), role="admin"),
    ]


def run() -> None:
    password = os.getenv("DEV_USERS_PASSWORD", "Secret123!")
    hashed_password = hash_password(password)

    with SessionLocal() as db:
        for seed in _resolve_seed_users():
            stmt = select(User).where(User.email == seed.email)
            user = db.scalars(stmt).first()

            if user is None:
                user = User(
                    email=seed.email,
                    hashed_password=hashed_password,
                    role=seed.role,
                    is_active=True,
                )
                db.add(user)
                action = "created"
            else:
                user.role = seed.role
                user.hashed_password = hashed_password
                user.is_active = True
                db.add(user)
                action = "updated"

            db.commit()
            db.refresh(user)
            print(f"[{action}] {user.email} -> role={user.role}, id={user.id}")


if __name__ == "__main__":
    run()
