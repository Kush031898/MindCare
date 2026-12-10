"""Authentication and strict email/Gmail validation endpoints backed by MongoDB."""

from __future__ import annotations

from datetime import datetime, timezone
import re

import dns.exception
import dns.resolver
from flask import Blueprint, g, jsonify, request
from pymongo.errors import DuplicateKeyError

import db
from auth import auth_required, create_access_token, hash_password, verify_password

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")

_EMAIL_REGEX = re.compile(r"^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$")
_GMAIL_LOCAL_REGEX = re.compile(r"^[a-z0-9.]+$")
_DOMAIN_TYPO_SUGGESTIONS = {
    "gmial.com": "gmail.com",
    "gmal.com": "gmail.com",
    "gamil.com": "gmail.com",
    "gnail.com": "gmail.com",
    "gmaill.com": "gmail.com",
    "gmail.con": "gmail.com",
    "gmail.cm": "gmail.com",
    "gmail.co": "gmail.com",
    "yaho.com": "yahoo.com",
    "yahooo.com": "yahoo.com",
    "outlok.com": "outlook.com",
    "hotmal.com": "hotmail.com",
}
_BLOCKED_FAKE_DOMAINS = {
    "mailinator.com",
    "tempmail.com",
    "temp-mail.org",
    "10minutemail.com",
    "guerrillamail.com",
    "yopmail.com",
    "throwawaymail.com",
    "fakeinbox.com",
    "trashmail.com",
    "sharklasers.com",
    "getnada.com",
    "dispostable.com",
    "example.com",
    "example.org",
    "example.net",
    "test.com",
    "fake.com",
}


def _check_domain_mx(domain: str) -> str | None:
    """Verify domain has valid DNS MX records (rejects nonexistent or non-mail domains)."""
    try:
        answers = dns.resolver.resolve(domain, "MX", lifetime=2.5)
        # Null MX record ("0 .") means domain explicitly does not accept email
        for rdata in answers:
            if str(rdata.exchange).strip(".") == "":
                return f"Email domain '{domain}' does not accept emails."
        return None
    except dns.resolver.NXDOMAIN:
        return f"Email domain '{domain}' does not exist."
    except dns.resolver.NoAnswer:
        return f"Email domain '{domain}' has no mail exchange (MX) server."
    except (dns.resolver.NoNameservers, dns.exception.Timeout):
        # Allow if local machine has no DNS connectivity
        return None


def _validate_and_normalize_email(raw_email: str) -> tuple[str | None, str | None]:
    """Validate email syntax, domain typos, fake/disposable domains, Gmail rules, and DNS MX."""
    email = str(raw_email or "").strip().lower()
    if not email or len(email) > 160:
        return None, "Please enter a valid email address."
    if any(ch.isspace() for ch in email) or not _EMAIL_REGEX.match(email):
        return None, "Invalid email format. Example: name@gmail.com"

    local, domain = email.split("@", 1)
    if local.startswith(".") or local.endswith(".") or ".." in local:
        return None, "Email username cannot start/end with a dot or contain consecutive dots."
    if domain.startswith(".") or domain.endswith(".") or ".." in domain:
        return None, "Email domain format is invalid."

    if domain in _DOMAIN_TYPO_SUGGESTIONS:
        suggested = _DOMAIN_TYPO_SUGGESTIONS[domain]
        return None, f"Did you mean '{local}@{suggested}'? Please check your email domain."

    if domain in _BLOCKED_FAKE_DOMAINS:
        return None, "Temporary, fake, or placeholder email domains are not allowed."

    if domain in ("gmail.com", "googlemail.com"):
        base_local = local.split("+", 1)[0]
        if not base_local or not _GMAIL_LOCAL_REGEX.match(base_local):
            return None, "Gmail addresses may only contain letters, numbers, dots (.), and an optional +alias."
        dotless = base_local.replace(".", "")
        if len(dotless) < 6 or len(dotless) > 30:
            return None, "Gmail usernames must be between 6 and 30 characters (excluding dots)."
        if len(set(dotless)) == 1:
            return None, "Please enter a valid Gmail username (repeated single-character addresses are not allowed)."

    mx_err = _check_domain_mx(domain)
    if mx_err:
        return None, mx_err

    return email, None


def _public_user(doc: dict) -> dict:
    return {
        "id": doc["id"],
        "full_name": doc["full_name"],
        "email": doc["email"],
        "role": doc["role"],
        "department": doc.get("department"),
    }


@auth_bp.post("/login")
def login():
    data = request.get_json(silent=True) or {}
    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))
    if not email or not password:
        return jsonify({"error": "Email and password are required."}), 400
    if not _EMAIL_REGEX.match(email):
        return jsonify({"error": "Please enter a valid email address."}), 400

    user = db.get_collection("users").find_one({"email": email}, {"_id": 0})
    if not user or not verify_password(password, user["password_hash"]):
        return jsonify({"error": "Invalid email or password."}), 401

    pub = _public_user(user)
    token = create_access_token(pub)
    return jsonify({
        "token": token,
        "user": pub,
        "db_backend": db.ACTIVE_BACKEND,
    })


@auth_bp.post("/register")
def register():
    data = request.get_json(silent=True) or {}
    full_name = str(data.get("full_name", "")).strip()
    raw_email = str(data.get("email", ""))
    password = str(data.get("password", ""))
    requested_role = str(data.get("role", "patient")).strip().lower()
    role = requested_role if requested_role in ("clinician", "researcher", "patient") else "patient"
    department = None if role == "patient" else (str(data.get("department") or "").strip() or "Neuropsychiatry Unit")

    if len(full_name) < 2:
        return jsonify({"error": "Full name must be at least 2 characters."}), 400

    email, email_err = _validate_and_normalize_email(raw_email)
    if email_err or not email:
        return jsonify({"error": email_err or "Invalid email address."}), 400

    if len(password) < 6 or not any(c.isalpha() for c in password) or not any(c.isdigit() for c in password):
        return jsonify({
            "error": "Password must be at least 6 characters and include both a letter and a number."
        }), 400

    users_col = db.get_collection("users")
    if users_col.find_one({"email": email}, {"_id": 1}):
        return jsonify({"error": "An account with this email already exists."}), 409

    uid = db.next_id("users")
    user_doc = {
        "id": uid,
        "full_name": full_name,
        "email": email,
        "password_hash": hash_password(password),
        "role": role,
        "department": department,
        "created_at": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S"),
    }
    try:
        users_col.insert_one(user_doc)
    except DuplicateKeyError:
        return jsonify({"error": "An account with this email already exists."}), 409

    pub = _public_user(user_doc)
    token = create_access_token(pub)
    return jsonify({"token": token, "user": pub, "db_backend": db.ACTIVE_BACKEND}), 201


@auth_bp.get("/me")
@auth_required()
def me():
    user = db.get_collection("users").find_one(
        {"id": g.current_user["uid"]},
        {"_id": 0, "password_hash": 0},
    )
    if not user:
        return jsonify({"error": "User not found."}), 404
    return jsonify({"user": user, "db_backend": db.ACTIVE_BACKEND})
