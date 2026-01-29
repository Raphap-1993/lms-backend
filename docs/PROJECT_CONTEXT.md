# LMS Backend – Project Context

This is a backend for a Learning Management System (LMS).

## Tech Stack
- Python 3.11
- FastAPI
- SQLAlchemy 2.x (modern ORM usage)
- Pydantic v2 + pydantic-settings
- PostgreSQL via Supabase
- psycopg v3
- Alembic for migrations

## Architecture Principles
- Clean architecture
- Explicit imports (no magic)
- SQLAlchemy 2.x style (Mapped, mapped_column)
- No direct table creation, only migrations
- Centralized configuration via Settings
- Production-ready code only

## Current Status
- Database connection working
- Engine tested with SELECT 1
- Project opened in VS Code
- Ready to create first real domain models

## First Domain to Build
Users (auth-ready, LMS oriented)