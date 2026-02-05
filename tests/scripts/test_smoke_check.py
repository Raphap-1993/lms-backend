import pytest
import httpx

from app.scripts.smoke_check import SmokeError, _expect_redirect_to


def test_expect_redirect_accepts_relative_location() -> None:
    response = httpx.Response(status_code=307, headers={"location": "/login?next=%2Fdashboard"})
    _expect_redirect_to(response, "/login", "relative redirect")


def test_expect_redirect_accepts_absolute_location() -> None:
    response = httpx.Response(
        status_code=307,
        headers={"location": "http://localhost:3000/login?next=%2Fdashboard"},
    )
    _expect_redirect_to(response, "/login", "absolute redirect")


def test_expect_redirect_rejects_wrong_prefix() -> None:
    response = httpx.Response(status_code=307, headers={"location": "/admin/dashboard"})
    with pytest.raises(SmokeError):
        _expect_redirect_to(response, "/login", "wrong redirect")
