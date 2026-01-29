from app.core.security import hash_password, verify_password


def test_hash_and_verify_password() -> None:
    password = "correct-horse-battery-staple"
    hashed = hash_password(password)

    assert isinstance(hashed, str)
    assert verify_password(password, hashed) is True


def test_hash_and_verify_long_password() -> None:
    long_password = "a" * 80
    hashed = hash_password(long_password)

    assert verify_password(long_password, hashed) is True


def test_verify_fails_with_wrong_password() -> None:
    password = "correct-horse-battery-staple"
    hashed = hash_password(password)

    assert verify_password("wrong-password", hashed) is False


def test_long_password_consistency() -> None:
    long_password = "b" * 80
    hashed_one = hash_password(long_password)
    hashed_two = hash_password(long_password)

    assert verify_password(long_password, hashed_one) is True
    assert verify_password(long_password, hashed_two) is True


def test_same_prefix_different_suffix_fails() -> None:
    prefix = "x" * 72
    long_password_one = prefix + "1" * 20
    long_password_two = prefix + "2" * 20
    hashed = hash_password(long_password_one)

    assert verify_password(long_password_two, hashed) is False
