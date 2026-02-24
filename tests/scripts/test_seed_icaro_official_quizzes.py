import uuid
from types import SimpleNamespace

import pytest

from app.scripts import seed_icaro_official_quizzes as script


def test_fixture_contains_expected_modules() -> None:
    fixture = script.load_fixture(script.FIXTURE_PATH)

    assert fixture["course_hint"] == "Icaro"
    assert len(fixture["modules"]) == 7
    assert fixture["modules"][0]["module_key"] == "module_1_neska_neska"


def test_build_quiz_content_maps_single_multi_and_true_false() -> None:
    fixture = script.load_fixture(script.FIXTURE_PATH)
    module = fixture["modules"][0]

    content = script.build_quiz_content(module)

    assert content["passing_score"] == 70
    assert len(content["questions"]) == 10

    single_choice = content["questions"][0]
    assert single_choice["type"] == "multiple_choice"
    assert single_choice["allow_multiple"] is False
    assert isinstance(single_choice["correct_answer"], str)

    multi_select = content["questions"][1]
    assert multi_select["allow_multiple"] is True
    assert isinstance(multi_select["correct_answer"], list)
    assert len(multi_select["correct_answer"]) == 3

    true_false = content["questions"][3]
    assert true_false["options"] == ["True", "False"]
    assert true_false["correct_answer"] == "True"


def test_build_quiz_content_generates_deterministic_question_ids() -> None:
    fixture = script.load_fixture(script.FIXTURE_PATH)
    module = fixture["modules"][0]

    content = script.build_quiz_content(module)

    expected_first = str(uuid.uuid5(script.QUESTION_NAMESPACE, "module_1_neska_neska:1"))
    expected_second = str(uuid.uuid5(script.QUESTION_NAMESPACE, "module_1_neska_neska:2"))

    assert content["questions"][0]["id"] == expected_first
    assert content["questions"][1]["id"] == expected_second


def test_resolve_section_order_offset_detects_intro_section() -> None:
    sections_by_order = {
        1: SimpleNamespace(order_index=1, title="INTRODUCTION"),
        2: SimpleNamespace(order_index=2, title="MODULE 1"),
        3: SimpleNamespace(order_index=3, title="MODULE 2"),
        4: SimpleNamespace(order_index=4, title="MODULE 3"),
        5: SimpleNamespace(order_index=5, title="MODULE 4"),
        6: SimpleNamespace(order_index=6, title="MODULE 5"),
        7: SimpleNamespace(order_index=7, title="MODULE 6"),
        8: SimpleNamespace(order_index=8, title="MODULE 7"),
    }

    offset = script._resolve_section_order_offset(
        modules_count=7,
        sections_by_order=sections_by_order,
        explicit_offset=None,
    )

    assert offset == 1


def test_resolve_section_order_offset_uses_explicit_override() -> None:
    sections_by_order = {
        1: SimpleNamespace(order_index=1, title="INTRODUCTION"),
        2: SimpleNamespace(order_index=2, title="MODULE 1"),
        3: SimpleNamespace(order_index=3, title="MODULE 2"),
        4: SimpleNamespace(order_index=4, title="MODULE 3"),
        5: SimpleNamespace(order_index=5, title="MODULE 4"),
        6: SimpleNamespace(order_index=6, title="MODULE 5"),
        7: SimpleNamespace(order_index=7, title="MODULE 6"),
        8: SimpleNamespace(order_index=8, title="MODULE 7"),
    }

    offset = script._resolve_section_order_offset(
        modules_count=7,
        sections_by_order=sections_by_order,
        explicit_offset=0,
    )

    assert offset == 0


def test_resolve_section_order_offset_rejects_negative_override() -> None:
    with pytest.raises(script.SeedError, match="section_order_offset must be >= 0"):
        script._resolve_section_order_offset(
            modules_count=7,
            sections_by_order={},
            explicit_offset=-1,
        )
