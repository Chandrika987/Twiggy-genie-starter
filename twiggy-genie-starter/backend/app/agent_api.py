"""HTTP API for persisted Genie conversations."""
import uuid
import logging
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy.orm import Session

from .auth import bearer, get_current_user
from .database import get_db
from .llm_agent import AgentUnavailable, configured_agent
from .models import AgentConversation, User
from .schemas import AgentConversationResponse, AgentMessageRequest

router = APIRouter(prefix="/api/agent", tags=["Genie agent"])
logger = logging.getLogger(__name__)


def get_agent():
    return configured_agent()


@router.get("/status")
def agent_status():
    """Report whether provider credentials are present without exposing them."""
    from .config import settings
    return {
        "provider": settings.llm_provider,
        "model": settings.llm_model,
        "configured": bool(settings.llm_api_key),
        "mcp_url": settings.twiggy_mcp_url,
        "delivery_eta": "route-based delivery estimate unavailable",
    }


@router.post("/conversations", response_model=AgentConversationResponse)
def create_conversation(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    conversation = AgentConversation(id=uuid.uuid4().hex, user_id=current_user.id, messages=[])
    db.add(conversation)
    db.commit()
    db.refresh(conversation)
    return {"conversation_id":conversation.id,"user_id":conversation.user_id,"created_at":conversation.created_at.isoformat()}


@router.post("/conversations/{conversation_id}/messages")
async def send_message(
    conversation_id: str,
    payload: AgentMessageRequest,
    credentials: HTTPAuthorizationCredentials = Depends(bearer),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    agent=Depends(get_agent),
):
    conversation = db.query(AgentConversation).filter(
        AgentConversation.id == conversation_id,
        AgentConversation.user_id == current_user.id,
    ).first()
    if conversation is None:
        raise HTTPException(status_code=404, detail="Conversation not found.")
    try:
        result = await agent.handle(conversation, current_user, credentials.credentials, payload.message)
    except AgentUnavailable as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Genie provider or MCP request failed")
        raise HTTPException(
            status_code=502,
            detail="Genie could not reach its configured provider or MCP server.",
        ) from exc
    conversation.updated_at = datetime.utcnow()
    db.commit()
    return result
