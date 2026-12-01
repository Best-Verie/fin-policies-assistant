from app import auth


def test_password_hash_round_trip():
    stored = auth.hash_password("correct horse battery")
    assert stored.startswith("scrypt$")
    assert "correct horse" not in stored
    assert auth.verify_password("correct horse battery", stored)
    assert not auth.verify_password("wrong password!", stored)


def test_each_hash_has_its_own_salt():
    assert auth.hash_password("same password here") != auth.hash_password("same password here")


def test_bad_stored_values_never_verify():
    assert not auth.verify_password("x", None)
    assert not auth.verify_password("x", "")
    assert not auth.verify_password("x", "bcrypt$whatever")
    assert not auth.verify_password("x", "scrypt$not$enough")


def test_password_rules():
    auth.check_password_rules("long enough pw")
    try:
        auth.check_password_rules("short")
    except ValueError as exc:
        assert "at least" in str(exc)
    else:
        raise AssertionError("short password accepted")
