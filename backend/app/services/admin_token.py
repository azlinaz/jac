import base64
import hashlib
import hmac
import json
import logging
import os
import secrets
import time

from dotenv import load_dotenv


logger = logging.getLogger(__name__)
load_dotenv()
_configured_secret = os.getenv("AICROS_ADMIN_TOKEN_SECRET")
if _configured_secret:
    _secret = _configured_secret.encode("utf-8")
    if len(_secret) < 32:
        raise RuntimeError("AICROS_ADMIN_TOKEN_SECRET must contain at least 32 bytes.")
else:
    _secret = secrets.token_bytes(32)
    logger.warning(
        "AICROS_ADMIN_TOKEN_SECRET is unset; admin analytics tokens will be invalidated when this process restarts."
    )


def _encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _decode(value: str) -> bytes:
    return base64.urlsafe_b64decode(value + "=" * (-len(value) % 4))


def issue_admin_token(admin_id: int) -> str:
    payload = json.dumps(
        {"sub": admin_id, "exp": int(time.time()) + 8 * 60 * 60},
        separators=(",", ":"),
    ).encode("utf-8")
    encoded_payload = _encode(payload)
    signature = hmac.new(_secret, encoded_payload.encode("ascii"), hashlib.sha256).digest()
    return f"{encoded_payload}.{_encode(signature)}"


def verify_admin_token(token: str) -> int | None:
    try:
        encoded_payload, encoded_signature = token.split(".", 1)
        expected_signature = hmac.new(
            _secret, encoded_payload.encode("ascii"), hashlib.sha256
        ).digest()
        if not hmac.compare_digest(_decode(encoded_signature), expected_signature):
            return None

        payload = json.loads(_decode(encoded_payload))
        admin_id = payload.get("sub")
        if not isinstance(admin_id, int) or payload.get("exp", 0) <= int(time.time()):
            return None
        return admin_id
    except (ValueError, TypeError, json.JSONDecodeError):
        return None
