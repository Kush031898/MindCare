"""Authentication helpers using PBKDF2 password hashing and HMAC-SHA256 signed tokens."""

from __future__ import annotations

from functools import wraps
import hashlib
import hmac
import secrets
import time
from typing import Any, Callable

from flask import g, jsonify, request
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer

from config import SECRET_KEY, TOKEN_TTL_SECONDS

_serializer = URLSafeTimedSerializer(SECRET_KEY, salt="mindcare-auth-v1")


def hash_password(password: str) -> str:
    """Hash a plaintext password using PBKDF2-HMAC-SHA256 with a random 16-byte salt."""
    salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000)
    return f"pbkdf2_sha256${salt}${dk.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Verify a plaintext password against a stored PBKDF2 hash."""
    try:
        scheme, salt, digest_hex = stored_hash.split("$", 2)
        if scheme != "pbkdf2_sha256":
            return False
        dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000)
        return hmac.compare_digest(dk.hex(), digest_hex)
    except Exception:
        return False


def create_access_token(user: dict[str, Any]) -> str:
    """Issue a signed timed token for the authenticated user."""
    payload = {
        "uid": user["id"],
        "email": user["email"],
        "role": user["role"],
        "full_name": user["full_name"],
        "iat": int(time.time()),
    }
    return _serializer.dumps(payload)


def decode_access_token(token: str) -> dict[str, Any] | None:
    """Decode and validate a signed token; returns None if invalid or expired."""
    try:
        return _serializer.loads(token, max_age=TOKEN_TTL_SECONDS)
    except (BadSignature, SignatureExpired):
        return None


def get_optional_user() -> dict[str, Any] | None:
    """Extract authenticated user payload from Authorization Bearer header if present."""
    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        return None
    token = auth_header[7:].strip()
    if not token:
        return None
    return decode_access_token(token)


def auth_required(roles: tuple[str, ...] | None = None) -> Callable:
    """Decorator enforcing valid Bearer token authentication and optional role membership."""
    def decorator(fn: Callable) -> Callable:
        @wraps(fn)
        def wrapper(*args: Any, **kwargs: Any):
            user = get_optional_user()
            if not user:
                return jsonify({"error": "Authentication required."}), 401
            if roles and user.get("role") not in roles:
                return jsonify({"error": "Insufficient role permissions."}), 403
            g.current_user = user
            return fn(*args, **kwargs)
        return wrapper
    return decorator
