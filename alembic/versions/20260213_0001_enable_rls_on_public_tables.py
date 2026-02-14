"""enable row level security on public tables

Revision ID: 20260213_0001
Revises: 20260206_0002
Create Date: 2026-02-13 00:00:00

"""

from __future__ import annotations

from alembic import op

# revision identifiers, used by Alembic.
revision = "20260213_0001"
down_revision = "20260206_0002"
branch_labels = None
depends_on = None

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


def _enable_rls_for_existing_tables() -> None:
    for table_name in PUBLIC_TABLES:
        op.execute(
            f'ALTER TABLE IF EXISTS public."{table_name}" ENABLE ROW LEVEL SECURITY'
        )


def _disable_rls_for_existing_tables() -> None:
    for table_name in PUBLIC_TABLES:
        op.execute(
            f'ALTER TABLE IF EXISTS public."{table_name}" DISABLE ROW LEVEL SECURITY'
        )


def _create_event_trigger_best_effort() -> None:
    """Configure auto-RLS trigger when role privileges allow it."""
    op.execute(
        """
        DO $$
        BEGIN
            BEGIN
                EXECUTE 'DROP EVENT TRIGGER IF EXISTS lms_ensure_rls';
                EXECUTE $ddl$
                    CREATE EVENT TRIGGER lms_ensure_rls
                    ON ddl_command_end
                    WHEN TAG IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
                    EXECUTE FUNCTION public.lms_rls_auto_enable();
                $ddl$;
            EXCEPTION
                WHEN insufficient_privilege THEN
                    RAISE NOTICE
                        'lms_ensure_rls: skipped (insufficient privilege)';
            END;
        END;
        $$;
        """
    )


def _drop_event_trigger_best_effort() -> None:
    op.execute(
        """
        DO $$
        BEGIN
            BEGIN
                EXECUTE 'DROP EVENT TRIGGER IF EXISTS lms_ensure_rls';
            EXCEPTION
                WHEN insufficient_privilege THEN
                    RAISE NOTICE
                        'lms_ensure_rls drop: skipped (insufficient privilege)';
            END;
        END;
        $$;
        """
    )


def upgrade() -> None:
    _enable_rls_for_existing_tables()

    # Keep future tables safe: auto-enable RLS on new public tables.
    op.execute(
        """
        CREATE OR REPLACE FUNCTION public.lms_rls_auto_enable()
        RETURNS EVENT_TRIGGER
        LANGUAGE plpgsql
        SECURITY DEFINER
        SET search_path = pg_catalog
        AS $$
        DECLARE
            cmd record;
        BEGIN
            FOR cmd IN
                SELECT *
                FROM pg_event_trigger_ddl_commands()
                WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
                  AND object_type IN ('table', 'partitioned table')
            LOOP
                IF cmd.schema_name IS NOT NULL
                    AND cmd.schema_name IN ('public')
                    AND cmd.schema_name NOT IN ('pg_catalog', 'information_schema')
                    AND cmd.schema_name NOT LIKE 'pg_toast%'
                    AND cmd.schema_name NOT LIKE 'pg_temp%'
                THEN
                    BEGIN
                        EXECUTE format(
                            'ALTER TABLE IF EXISTS %s ENABLE ROW LEVEL SECURITY',
                            cmd.object_identity
                        );
                    EXCEPTION
                        WHEN OTHERS THEN
                            RAISE LOG
                                'lms_rls_auto_enable: failed to enable RLS on %',
                                cmd.object_identity;
                    END;
                END IF;
            END LOOP;
        END;
        $$;
        """
    )

    _create_event_trigger_best_effort()


def downgrade() -> None:
    _drop_event_trigger_best_effort()
    op.execute("DROP FUNCTION IF EXISTS public.lms_rls_auto_enable()")
    _disable_rls_for_existing_tables()
