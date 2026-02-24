"""Seed/update official Icaro module quizzes into an existing course.

Usage:
    python -m app.scripts.seed_icaro_official_quizzes --course-title Icaro
    python -m app.scripts.seed_icaro_official_quizzes --course-id <uuid>
    python -m app.scripts.seed_icaro_official_quizzes --dry-run
    python -m app.scripts.seed_icaro_official_quizzes --course-id <uuid> --section-order-offset 1

Behavior:
- Reads quiz modules from app/scripts/data/icaro_official_quizzes.json
- Maps each module to a course section by `section_order_index`
- Auto-shifts by +1 when the course has an INTRO section at order 1
- Upserts one quiz lesson per module by title + section
- Leaves existing video lessons untouched
"""

from __future__ import annotations

import argparse
import json
import uuid
from pathlib import Path
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.domains.courses.models import Course
from app.domains.lessons.models import Lesson
from app.domains.sections.models import Section

FIXTURE_PATH = Path(__file__).resolve().parent / "data" / "icaro_official_quizzes.json"
QUESTION_NAMESPACE = uuid.UUID("e199fc8f-4069-4c2a-acf2-060dbc7527ff")


class SeedError(Exception):
    """Raised when the import process cannot continue safely."""


def load_fixture(path: Path) -> dict[str, Any]:
    with path.open("r", encoding="utf-8") as handle:
        payload = json.load(handle)

    if not isinstance(payload, dict):
        raise SeedError("Fixture root must be a JSON object")

    modules = payload.get("modules")
    if not isinstance(modules, list) or not modules:
        raise SeedError("Fixture must include a non-empty 'modules' list")

    return payload


def build_quiz_content(module: dict[str, Any]) -> dict[str, Any]:
    module_key = _required_str(module, "module_key")
    raw_questions = module.get("questions")
    if not isinstance(raw_questions, list) or not raw_questions:
        raise SeedError(f"Module '{module_key}' must include a non-empty 'questions' list")

    built_questions: list[dict[str, Any]] = []
    for index, raw_question in enumerate(raw_questions, start=1):
        if not isinstance(raw_question, dict):
            raise SeedError(f"Module '{module_key}' question #{index} must be an object")
        built_questions.append(_build_question(module_key, index, raw_question))

    passing_score_raw = module.get("passing_score", 70)
    if not isinstance(passing_score_raw, int) or passing_score_raw < 0 or passing_score_raw > 100:
        raise SeedError(f"Module '{module_key}' has invalid passing_score")

    content: dict[str, Any] = {
        "passing_score": passing_score_raw,
        "questions": built_questions,
        "official_source": "icaro_official_v1",
        "module_key": module_key,
    }

    time_limit = module.get("time_limit_seconds")
    if time_limit is not None:
        if not isinstance(time_limit, int) or time_limit <= 0:
            raise SeedError(f"Module '{module_key}' has invalid time_limit_seconds")
        content["time_limit_seconds"] = time_limit

    return content


def _required_str(payload: dict[str, Any], key: str) -> str:
    value = payload.get(key)
    if not isinstance(value, str) or not value.strip():
        raise SeedError(f"Missing or invalid '{key}'")
    return value.strip()


def _required_int(payload: dict[str, Any], key: str) -> int:
    value = payload.get(key)
    if not isinstance(value, int):
        raise SeedError(f"Missing or invalid '{key}'")
    return value


def _build_question(module_key: str, index: int, question: dict[str, Any]) -> dict[str, Any]:
    question_id = str(uuid.uuid5(QUESTION_NAMESPACE, f"{module_key}:{index}"))
    prompt = _required_str(question, "prompt")
    kind = _required_str(question, "kind")

    if kind == "single_choice":
        options_map = _normalize_options(question.get("options"), module_key, index)
        answer_key = _required_str(question, "answer").lower()
        if answer_key not in options_map:
            raise SeedError(
                f"Module '{module_key}' question #{index} answer key '{answer_key}' not in options"
            )

        return {
            "id": question_id,
            "type": "multiple_choice",
            "question": prompt,
            "options": list(options_map.values()),
            "allow_multiple": False,
            "correct_answer": options_map[answer_key],
        }

    if kind == "multiple_select":
        options_map = _normalize_options(question.get("options"), module_key, index)
        raw_answers = question.get("answers")
        if not isinstance(raw_answers, list) or not raw_answers:
            raise SeedError(f"Module '{module_key}' question #{index} must include non-empty 'answers'")

        answer_values: list[str] = []
        seen_keys: set[str] = set()
        for raw_answer in raw_answers:
            if not isinstance(raw_answer, str) or not raw_answer.strip():
                raise SeedError(f"Module '{module_key}' question #{index} has invalid answer key")
            answer_key = raw_answer.strip().lower()
            if answer_key not in options_map:
                raise SeedError(
                    f"Module '{module_key}' question #{index} answer key '{answer_key}' not in options"
                )
            if answer_key in seen_keys:
                continue
            seen_keys.add(answer_key)
            answer_values.append(options_map[answer_key])

        if not answer_values:
            raise SeedError(f"Module '{module_key}' question #{index} resolved empty answers")

        return {
            "id": question_id,
            "type": "multiple_choice",
            "question": prompt,
            "options": list(options_map.values()),
            "allow_multiple": True,
            "correct_answer": answer_values,
        }

    if kind == "true_false":
        raw_answer = question.get("answer")
        if not isinstance(raw_answer, bool):
            raise SeedError(f"Module '{module_key}' question #{index} true_false answer must be boolean")

        return {
            "id": question_id,
            "type": "multiple_choice",
            "question": prompt,
            "options": ["True", "False"],
            "allow_multiple": False,
            "correct_answer": "True" if raw_answer else "False",
        }

    raise SeedError(f"Module '{module_key}' question #{index} has unsupported kind '{kind}'")


def _normalize_options(
    raw_options: Any,
    module_key: str,
    index: int,
) -> dict[str, str]:
    if not isinstance(raw_options, list) or len(raw_options) < 2:
        raise SeedError(f"Module '{module_key}' question #{index} must include at least 2 options")

    options_map: dict[str, str] = {}
    for raw_option in raw_options:
        if not isinstance(raw_option, dict):
            raise SeedError(f"Module '{module_key}' question #{index} option must be an object")

        key = _required_str(raw_option, "key").lower()
        text = _required_str(raw_option, "text")
        if key in options_map:
            raise SeedError(f"Module '{module_key}' question #{index} duplicated option key '{key}'")
        options_map[key] = text

    return options_map


def _resolve_course(
    db: Session,
    *,
    course_id: uuid.UUID | None,
    course_title: str,
) -> Course:
    if course_id is not None:
        found = db.scalars(select(Course).where(Course.id == course_id)).first()
        if found is None:
            raise SeedError(f"Course not found by id={course_id}")
        return found

    pattern = f"%{course_title.strip().lower()}%"
    stmt = select(Course).where(func.lower(Course.title).like(pattern)).order_by(Course.created_at.asc())
    matches = list(db.scalars(stmt).all())

    if not matches:
        raise SeedError(f"Course not found by title pattern='{course_title}'")
    if len(matches) > 1:
        joined = ", ".join(f"{row.title} ({row.id})" for row in matches)
        raise SeedError(
            "Multiple courses matched title pattern. Use --course-id explicitly. "
            f"Matches: {joined}"
        )

    return matches[0]


def _load_sections_by_order(db: Session, course_id: uuid.UUID) -> dict[int, Section]:
    stmt = (
        select(Section)
        .where(Section.course_id == course_id)
        .order_by(Section.order_index.asc())
    )
    sections = list(db.scalars(stmt).all())
    return {section.order_index: section for section in sections}


def _resolve_section_order_offset(
    *,
    modules_count: int,
    sections_by_order: dict[int, Section],
    explicit_offset: int | None,
) -> int:
    if explicit_offset is not None:
        if explicit_offset < 0:
            raise SeedError("section_order_offset must be >= 0")
        return explicit_offset

    first_section = sections_by_order.get(1)
    if first_section is None:
        return 0

    if len(sections_by_order) != modules_count + 1:
        return 0

    normalized_title = first_section.title.strip().lower()
    if normalized_title.startswith("intro"):
        return 1
    return 0


def _find_existing_quiz(db: Session, section_id: uuid.UUID, quiz_title: str) -> Lesson | None:
    stmt = (
        select(Lesson)
        .where(Lesson.section_id == section_id)
        .where(Lesson.lesson_type == "quiz")
        .where(func.lower(Lesson.title) == quiz_title.strip().lower())
        .order_by(Lesson.created_at.asc())
    )
    return db.scalars(stmt).first()


def _find_existing_quiz_in_course(db: Session, course_id: uuid.UUID, quiz_title: str) -> Lesson | None:
    stmt = (
        select(Lesson)
        .join(Section, Section.id == Lesson.section_id)
        .where(Section.course_id == course_id)
        .where(Lesson.lesson_type == "quiz")
        .where(func.lower(Lesson.title) == quiz_title.strip().lower())
        .order_by(Lesson.created_at.asc())
    )
    matches = list(db.scalars(stmt).all())
    if len(matches) > 1:
        raise SeedError(
            f"Found multiple quizzes with title='{quiz_title.strip()}' in course={course_id}. "
            "Deduplicate manually before importing."
        )
    return matches[0] if matches else None


def _next_section_order_index(db: Session, section_id: uuid.UUID) -> int:
    current_max = db.execute(
        select(func.coalesce(func.max(Lesson.order_index), 0)).where(Lesson.section_id == section_id)
    ).scalar_one()
    return int(current_max) + 1


def _preferred_quiz_order_index(db: Session, section_id: uuid.UUID) -> int:
    preferred_order_index = 2
    occupied = db.execute(
        select(func.count())
        .select_from(Lesson)
        .where(Lesson.section_id == section_id)
        .where(Lesson.order_index == preferred_order_index)
    ).scalar_one()
    if int(occupied or 0) == 0:
        return preferred_order_index
    return _next_section_order_index(db, section_id)


def run(
    *,
    course_id: uuid.UUID | None,
    course_title: str,
    fixture_path: Path,
    dry_run: bool,
    section_order_offset: int | None = None,
) -> None:
    from app.db.session import SessionLocal

    fixture = load_fixture(fixture_path)
    modules = fixture["modules"]

    created = 0
    updated = 0
    unchanged = 0

    with SessionLocal() as db:
        course = _resolve_course(db, course_id=course_id, course_title=course_title)
        sections_by_order = _load_sections_by_order(db, course.id)
        effective_section_order_offset = _resolve_section_order_offset(
            modules_count=len(modules),
            sections_by_order=sections_by_order,
            explicit_offset=section_order_offset,
        )
        if effective_section_order_offset > 0:
            print(
                "[info] "
                f"applying section_order_offset={effective_section_order_offset} "
                "for module -> section mapping"
            )

        validated_modules: list[dict[str, Any]] = []
        for module in modules:
            if not isinstance(module, dict):
                raise SeedError("Each module in fixture must be an object")
            validated_modules.append(module)

        ordered_modules = sorted(
            validated_modules,
            key=lambda payload: _required_int(payload, "module_number"),
            reverse=True,
        )

        for module in ordered_modules:

            module_number = _required_int(module, "module_number")
            fixture_section_order_index = _required_int(module, "section_order_index")
            section_order_index = fixture_section_order_index + effective_section_order_offset
            module_title = _required_str(module, "module_title")
            quiz_title = (
                module.get("quiz_title")
                if isinstance(module.get("quiz_title"), str) and module.get("quiz_title", "").strip()
                else f"Advanced Quiz - Module {module_number}: {module_title}"
            )
            is_required = bool(module.get("is_required", True))

            section = sections_by_order.get(section_order_index)
            if section is None:
                raise SeedError(
                    f"Module {module_number} expected section with order_index={section_order_index} "
                    f"(fixture={fixture_section_order_index}, offset={effective_section_order_offset}), "
                    "but it does not exist in the course"
                )

            content = build_quiz_content(module)
            existing = _find_existing_quiz(db, section.id, quiz_title)
            if existing is None:
                existing = _find_existing_quiz_in_course(db, course.id, quiz_title)

            if existing is None:
                lesson = Lesson(
                    section_id=section.id,
                    title=quiz_title.strip(),
                    lesson_type="quiz",
                    content=content,
                    order_index=_preferred_quiz_order_index(db, section.id),
                    is_required=is_required,
                )
                db.add(lesson)
                created += 1
                print(
                    f"[create] module={module_number} section_order={section_order_index} "
                    f"quiz='{quiz_title.strip()}'"
                )
                continue

            changed = False
            normalized_title = quiz_title.strip()
            if existing.section_id != section.id:
                existing.section_id = section.id
                existing.order_index = _preferred_quiz_order_index(db, section.id)
                changed = True
            if existing.title != normalized_title:
                existing.title = normalized_title
                changed = True
            if existing.is_required != is_required:
                existing.is_required = is_required
                changed = True
            if existing.content != content:
                existing.content = content
                changed = True

            if changed:
                db.add(existing)
                updated += 1
                print(
                    f"[update] module={module_number} section_order={section_order_index} "
                    f"quiz='{normalized_title}'"
                )
            else:
                unchanged += 1
                print(
                    f"[skip] module={module_number} section_order={section_order_index} "
                    f"quiz='{normalized_title}'"
                )

        if dry_run:
            db.rollback()
            print("[dry-run] transaction rolled back")
        else:
            db.commit()

    print(
        "[summary] "
        f"created={created} updated={updated} unchanged={unchanged} dry_run={dry_run}"
    )


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Seed official Icaro quizzes into an existing course")
    parser.add_argument(
        "--course-id",
        type=uuid.UUID,
        default=None,
        help="Target course UUID. Recommended when multiple courses can match by title.",
    )
    parser.add_argument(
        "--course-title",
        type=str,
        default="Icaro",
        help="Course title pattern when --course-id is not supplied.",
    )
    parser.add_argument(
        "--fixture-path",
        type=Path,
        default=FIXTURE_PATH,
        help="Path to the quiz fixture JSON.",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Validate and print actions without persisting DB changes.",
    )
    parser.add_argument(
        "--section-order-offset",
        type=int,
        default=None,
        help=(
            "Optional offset added to fixture section_order_index values. "
            "When omitted, script auto-detects +1 if section #1 looks like an introduction."
        ),
    )
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    run(
        course_id=args.course_id,
        course_title=args.course_title,
        fixture_path=args.fixture_path,
        dry_run=args.dry_run,
        section_order_offset=args.section_order_offset,
    )


if __name__ == "__main__":
    main()
