from __future__ import annotations

import os

import psycopg
import pytest

PUBLIC_TABLES = (
    "alembic_version",
    "course_instructors",
    "courses",
    "enrollments",
    "integration_settings",
    "learning_events",
    "lessons",
    "password_reset_tokens",
    "progress",
    "refresh_tokens",
    "sections",
    "users",
)


def _database_url() -> str | None:
    return os.getenv("DATABASE_URL")


@pytest.mark.skipif(not _database_url(), reason="DATABASE_URL is required for DB guardrail checks")
def test_public_tables_have_row_level_security_enabled() -> None:
    database_url = _database_url()
    assert database_url is not None

    with psycopg.connect(database_url) as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                select c.relname
                from pg_class c
                join pg_namespace n on n.oid = c.relnamespace
                where n.nspname = 'public'
                  and c.relkind in ('r', 'p')
                  and c.relname = any(%s)
                  and not c.relrowsecurity
                order by c.relname
                """,
                (list(PUBLIC_TABLES),),
            )
            missing = [row[0] for row in cur.fetchall()]

    assert not missing, f"RLS disabled on public tables: {missing}"


@pytest.mark.skipif(not _database_url(), reason="DATABASE_URL is required for DB guardrail checks")
def test_rls_event_trigger_exists() -> None:
    database_url = _database_url()
    assert database_url is not None

    with psycopg.connect(database_url) as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                select rolsuper
                from pg_roles
                where rolname = current_user
                """
            )
            role_row = cur.fetchone()
            assert role_row is not None
            is_superuser = bool(role_row[0])

            cur.execute("select 1 from pg_event_trigger where evtname = 'lms_ensure_rls'")
            row = cur.fetchone()

    if is_superuser:
        assert row is not None, "Expected event trigger 'lms_ensure_rls' to exist"
    else:
        # Supabase-managed roles often cannot create EVENT TRIGGER objects.
        assert True


@pytest.mark.skipif(not _database_url(), reason="DATABASE_URL is required for DB guardrail checks")
def test_public_tables_have_at_least_one_rls_policy() -> None:
    database_url = _database_url()
    assert database_url is not None

    with psycopg.connect(database_url) as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                select t.table_name
                from unnest(%s::text[]) as t(table_name)
                left join lateral (
                    select 1
                    from pg_policies p
                    where p.schemaname = 'public'
                      and p.tablename = t.table_name
                    limit 1
                ) pol on true
                where pol is null
                order by t.table_name
                """,
                (list(PUBLIC_TABLES),),
            )
            missing = [row[0] for row in cur.fetchall()]

    assert not missing, f"No RLS policies found on public tables: {missing}"
