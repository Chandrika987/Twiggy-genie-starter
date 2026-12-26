import hashlib
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session
from .database import get_db
from .models import User, UserToken

bearer = HTTPBearer(auto_error=False)

def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()

def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
    db: Session = Depends(get_db),
) -> User:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(status_code=401, detail="Bearer token required")
    token_row = db.query(UserToken).filter(
        UserToken.token_hash == hash_token(credentials.credentials),
        UserToken.revoked_at.is_(None),
    ).first()
    if token_row is None:
        raise HTTPException(status_code=401, detail="Invalid bearer token")
    return db.get(User, token_row.user_id)
