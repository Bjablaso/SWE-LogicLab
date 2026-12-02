"""
Reads the Supabase access token from the Authorization header,
verifies it, and returns the matching row from our users table.

Any route that needs a logged-in user adds:
    user: User = Depends(get_current_user)
"""
import os

import jwt
from dotenv import load_dotenv
from fastapi import Depends, Header, HTTPException, status
from jwt import PyJWKClient
from sqlmodel import Session, select

from app.database import get_session
from app.models import Student, User
import ssl
import certifi
import uuid

from app.services.onboarding import save_onboarding_interests

load_dotenv()

SUPABASE_URL = os.getenv("SUPABASE_URL", "").rstrip("/")
ISSUER = f"{SUPABASE_URL}/auth/v1"

# Without SUPABASE_URL the rest of the API still runs; only logged-in routes answer 503
if not SUPABASE_URL:
    print("WARNING: SUPABASE_URL is not configured; login routes will return 503")

# Supabase's public keys (your project signs tokens with ES256)
_jwks_client = PyJWKClient(
    f"{ISSUER}/.well-known/jwks.json",
    ssl_context=ssl.create_default_context(cafile=certifi.where()),
)


def _unauthorized(detail: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=detail,
        headers={"WWW-Authenticate": "Bearer"},
    )


def verify_token(token: str) -> dict:
    """Check the token's signature, expiry, audience and issuer. Returns its claims."""
    if _jwks_client is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Login is not set up on this server (SUPABASE_URL is missing)",
        )
    try:
        signing_key = _jwks_client.get_signing_key_from_jwt(token)
        return jwt.decode(
            token,
            signing_key.key,
            algorithms=["ES256", "RS256"],
            audience="authenticated",      # tokens for logged-in users
            issuer=ISSUER,
        )
    except jwt.ExpiredSignatureError:
        raise _unauthorized("Session expired, log in again")
    except jwt.PyJWTError as e:
        print("TOKEN ERROR:", type(e).__name__, e)                 # debug
        print("TOKEN HEADER:", jwt.get_unverified_header(token))   # debug
        print("ISSUER EXPECTED:", ISSUER)                          # debug
        raise _unauthorized("Invalid token")


def get_current_user(
    authorization: str = Header(default=""),
    session: Session = Depends(get_session),
) -> User:
    # 1. Read the header:  Authorization: Bearer <token>
    if not authorization.startswith("Bearer "):
        raise _unauthorized("Not logged in")
    token = authorization.removeprefix("Bearer ").strip()

    # 2. Verify it and read who it is
    claims = verify_token(token)
    auth_id = uuid.UUID(claims["sub"])                     # Supabase user ID
    email = (claims.get("email") or "").lower()

    # 3. Find the matching user in our table
    user = session.exec(select(User).where(User.auth_id == auth_id)).first()
    if user is not None:
        return user

    # 3b. An older account with the same email (from the old /register): link it
    if email:
        user = session.exec(select(User).where(User.email == email)).first()
        if user is not None:
            user.auth_id = auth_id
            session.add(user)
            session.commit()
            session.refresh(user)
            return user

    # 4. First request from a brand-new account: create users + students rows
    meta = claims.get("user_metadata") or {}
    name = f"{meta.get('first_name', '')} {meta.get('last_name', '')}".strip()

    user = User(
        auth_id=auth_id,
        email=email or None,
        display_name=name or email or "Student",
        role="student",                           # roles are decided here, not by the app
    )
    session.add(user)
    session.flush()                               # assigns user.user_id
    session.add(Student(user_id=user.user_id))
    session.flush()                               # the student row must exist before its interests
    # Sign-up answers (sent with the Supabase sign-up) become the starting interests
    save_onboarding_interests(session, user.user_id, meta.get("onboarding"))
    session.commit()
    session.refresh(user)
    return user

def require_same_student(student_id: int, user: User = Depends(get_current_user)) -> int:
    if user.user_id != student_id:
        raise HTTPException(status_code=403, detail="Not your account")
    return student_id