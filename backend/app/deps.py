from __future__ import annotations

from fastapi import Depends, HTTPException, Security, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import AgencyAgent, Property, User, UserRole
from app.security import decode_access_token

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Security(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
            headers={"WWW-Authenticate": "Bearer"},
        )
    payload = decode_access_token(credentials.credentials)
    try:
        user_id = int(payload["sub"])
    except (KeyError, ValueError, TypeError) as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token") from exc
    user = db.get(User, user_id)
    if user is None or not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Account is not active")
    return user


def get_optional_user(
    credentials: HTTPAuthorizationCredentials | None = Security(bearer_scheme),
    db: Session = Depends(get_db),
) -> User | None:
    if credentials is None:
        return None
    try:
        payload = decode_access_token(credentials.credentials)
        user = db.get(User, int(payload["sub"]))
    except Exception:
        return None
    if user is None or not user.is_active:
        return None
    return user


def require_roles(*roles: UserRole):
    allowed = set(roles)

    def dependency(user: User = Depends(get_current_user)) -> User:
        if user.role not in allowed:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient permissions")
        return user

    return dependency


def require_admin(user: User = Depends(get_current_user)) -> User:
    if user.role != UserRole.admin:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Administrators only")
    return user


def user_agency_ids(user: User, db: Session) -> list[int]:
    return [
        membership.agency_id
        for membership in db.query(AgencyAgent)
        .filter(AgencyAgent.user_id == user.id, AgencyAgent.is_active.is_(True))
        .all()
    ]


def can_manage_property_db(user: User, property_: Property, db: Session) -> bool:
    if user.role == UserRole.admin:
        return True
    if property_.owner_user_id == user.id and user.role == UserRole.owner:
        return True
    if property_.agency_id is not None and property_.agency_id in user_agency_ids(user, db):
        return True
    return False


# Kept as a small indirection so authorization checks stay explicit in routers.
def db_query_membership(_user_id: int, _agency_id: int):  # pragma: no cover
    return None