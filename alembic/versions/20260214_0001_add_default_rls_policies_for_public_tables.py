"""add default rls policies for public tables

Revision ID: 20260214_0001
Revises: 20260213_0001
Create Date: 2026-02-14 00:00:00

"""

from __future__ import annotations

from alembic import op

# revision identifiers, used by Alembic.
revision = "20260214_0001"
down_revision = "20260213_0001"
branch_labels = None
depends_on = None

POLICY_NAME = "deny_client_access"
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


def _drop_policies() -> None:
    for table_name in PUBLIC_TABLES:
        op.execute(
            f'DROP POLICY IF EXISTS "{POLICY_NAME}" ON public."{table_name}"'
        )


def _create_policies_for_client_roles() -> None:
    op.execute(
        """
        DO $$
        DECLARE
            role_clause text;
            table_name text;
        BEGIN
            SELECT string_agg(format('%I', rolname), ', ')
              INTO role_clause
            FROM pg_roles
            WHERE rolname IN ('anon', 'authenticated');

            IF role_clause IS NULL THEN
                RAISE NOTICE
                    'No anon/authenticated roles found; skipping RLS policy creation';
                RETURN;
            END IF;

            FOREACH table_name IN ARRAY ARRAY[
                'alembic_version',
                'course_instructors',
                'courses',
                'enrollments',
                'integration_settings',
                'learning_events',
                'lessons',
                'password_reset_tokens',
                'progress',
                'refresh_tokens',
                'sections',
                'users'
            ]
            LOOP
                EXECUTE format(
                    'CREATE POLICY %I ON public.%I FOR ALL TO %s USING (false) WITH CHECK (false)',
                    'deny_client_access',
                    table_name,
                    role_clause
                );
            END LOOP;
        END;
        $$;
        """
    )


def upgrade() -> None:
    _drop_policies()
    _create_policies_for_client_roles()


def downgrade() -> None:
    _drop_policies()
