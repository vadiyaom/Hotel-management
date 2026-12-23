from datetime import datetime, timezone
from typing import List, Optional
from uuid import uuid4

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.exceptions import AppException
from app.core.security import get_optional_user, require_role
from app.models.chat import ChatMessage, ChatSession
from app.models.user import User
from app.schemas.chat import (
    ChatMessageItem,
    ChatMessageRequest,
    ChatMessageResponse,
    ChatSessionSummary,
)
from app.services.chatbot_service import generate_concierge_reply

router = APIRouter(prefix="/chat", tags=["AI Concierge"])


@router.post("/message", response_model=ChatMessageResponse)
def send_chat_message(
    payload: ChatMessageRequest,
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    text = payload.message.strip()
    if not text:
        raise AppException(400, "Message cannot be empty.", "EMPTY_MESSAGE")

    session = None
    if payload.session_token:
        candidate = (
            db.query(ChatSession)
            .filter(ChatSession.session_token == payload.session_token.strip())
            .first()
        )
        if candidate:
            # Never let another user append to or hijack someone else's session
            if candidate.user_id is None:
                if current_user:
                    candidate.user_id = current_user.id
                session = candidate
            elif current_user and (candidate.user_id == current_user.id or current_user.role == "admin"):
                session = candidate

    if session is None:
        session = ChatSession(
            session_token=uuid4().hex,
            user_id=current_user.id if current_user else None,
        )
        db.add(session)
        db.flush()

    history = (
        db.query(ChatMessage)
        .filter(ChatMessage.session_id == session.id)
        .order_by(ChatMessage.created_at.asc(), ChatMessage.id.asc())
        .all()
    )

    reply_text, provider, actions = generate_concierge_reply(
        db,
        message=text,
        history=history,
        user=current_user,
    )

    now = datetime.now(timezone.utc)
    user_msg = ChatMessage(session_id=session.id, role="user", content=text, created_at=now)
    bot_msg = ChatMessage(session_id=session.id, role="assistant", content=reply_text, created_at=now)
    session.updated_at = now
    db.add_all([user_msg, bot_msg])
    db.commit()

    return ChatMessageResponse(
        session_token=session.session_token,
        reply=reply_text,
        provider=provider,
        suggested_actions=actions,
        created_at=now,
    )


@router.get("/sessions/{session_token}/history", response_model=List[ChatMessageItem])
def get_public_session_history(
    session_token: str,
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    session = db.query(ChatSession).filter(ChatSession.session_token == session_token).first()
    if not session:
        return []
    if session.user_id is not None:
        if not current_user or (current_user.id != session.user_id and current_user.role != "admin"):
            raise AppException(403, "You do not have access to this chat session.", "FORBIDDEN")
    return (
        db.query(ChatMessage)
        .filter(ChatMessage.session_id == session.id)
        .order_by(ChatMessage.created_at.asc(), ChatMessage.id.asc())
        .all()
    )


@router.get("/sessions", response_model=List[ChatSessionSummary])
def list_chat_sessions(
    _admin: User = Depends(require_role(["admin"])),
    db: Session = Depends(get_db),
):
    sessions = (
        db.query(ChatSession)
        .options(joinedload(ChatSession.user), joinedload(ChatSession.messages))
        .order_by(ChatSession.updated_at.desc())
        .all()
    )
    results = []
    for s in sessions:
        msgs = s.messages or []
        last_preview = msgs[-1].content[:120] if msgs else ""
        results.append(
            ChatSessionSummary(
                id=s.id,
                session_token=s.session_token,
                user_id=s.user_id,
                user_name=s.user.full_name if s.user else "Anonymous Visitor",
                user_email=s.user.email if s.user else None,
                message_count=len(msgs),
                last_message_preview=last_preview,
                created_at=s.created_at,
                updated_at=s.updated_at,
            )
        )
    return results


@router.get("/sessions/{session_id}/messages", response_model=List[ChatMessageItem])
def get_admin_session_messages(
    session_id: int,
    _admin: User = Depends(require_role(["admin"])),
    db: Session = Depends(get_db),
):
    session = db.query(ChatSession).filter(ChatSession.id == session_id).first()
    if not session:
        raise AppException(404, "Chat session not found.", "SESSION_NOT_FOUND")
    return (
        db.query(ChatMessage)
        .filter(ChatMessage.session_id == session.id)
        .order_by(ChatMessage.created_at.asc(), ChatMessage.id.asc())
        .all()
    )


@router.delete("/sessions/{session_id}")
def delete_chat_session(
    session_id: int,
    _admin: User = Depends(require_role(["admin"])),
    db: Session = Depends(get_db),
):
    session = db.query(ChatSession).filter(ChatSession.id == session_id).first()
    if not session:
        raise AppException(404, "Chat session not found.", "SESSION_NOT_FOUND")
    db.delete(session)
    db.commit()
    return {"deleted": True, "id": session_id}
