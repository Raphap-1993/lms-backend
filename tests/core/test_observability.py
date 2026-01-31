from fastapi import HTTPException
from sqlalchemy.exc import SQLAlchemyError

from app.core.observability import normalize_exception, reset_correlation_id, set_correlation_id


def test_normalize_exception_domain_error() -> None:
    token = set_correlation_id("cid-789")
    result = normalize_exception(HTTPException(status_code=404, detail="not found"))

    assert result["error_type"] == "domain_error"
    assert result["safe_message"] == "Request could not be processed"
    assert result["correlation_id"] == "cid-789"

    reset_correlation_id(token)


def test_normalize_exception_infrastructure_error() -> None:
    result = normalize_exception(SQLAlchemyError("db error"))

    assert result["error_type"] == "infrastructure_error"
    assert result["safe_message"] == "Service temporarily unavailable"


def test_normalize_exception_unexpected_error() -> None:
    result = normalize_exception(RuntimeError("boom"))

    assert result["error_type"] == "unexpected_error"
    assert result["safe_message"] == "Unexpected error"
