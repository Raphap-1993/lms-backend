from fastapi import HTTPException

from app.core.observability import (
    get_audit_logs,
    log_exception,
    reset_audit_logs,
    reset_correlation_id,
    set_correlation_id,
)


def test_error_taxonomy_logged_and_audited(monkeypatch):
    captured = {}

    def _fake_log(level, message, **fields):
        if message == "unhandled_exception":
            captured.update(fields)

    monkeypatch.setattr("app.core.observability.log_structured", _fake_log)
    reset_audit_logs()
    token = set_correlation_id("cid-err")

    log_exception(HTTPException(status_code=404, detail="not found"))

    reset_correlation_id(token)

    assert captured["error_code"] == "CONTENT_NOT_FOUND"
    logs = get_audit_logs()
    assert logs[-1]["error_code"] == "CONTENT_NOT_FOUND"
