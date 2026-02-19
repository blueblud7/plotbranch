"""
AI Chat - Streaming chat endpoint for writing assistant
"""

import json
import logging
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.dependencies import get_current_user, get_db
from app.models.user import User
from app.services.ai_service import AIService

logger = logging.getLogger(__name__)

router = APIRouter()


class ChatRequest(BaseModel):
    project_id: str
    chapter_id: Optional[str] = None
    chapter_content: Optional[str] = None
    message: str
    action: Optional[str] = None  # "continue", "style_feedback", "dialogue", "scene_description"


@router.post("/api/ai/chat")
async def ai_chat_stream(
    request: ChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Streaming AI chat endpoint for writing assistance"""
    try:
        stream = AIService.chat_stream(
            db=db,
            project_id=request.project_id,
            chapter_id=request.chapter_id,
            chapter_content=request.chapter_content or "",
            message=request.message,
            action=request.action,
        )

        return StreamingResponse(
            stream,
            media_type="text/event-stream",
            headers={
                "Cache-Control": "no-cache",
                "Connection": "keep-alive",
                "X-Accel-Buffering": "no",
            },
        )
    except Exception as e:
        logger.error(f"AI chat error: {str(e)}")
        raise HTTPException(status_code=500, detail="AI 채팅 중 오류가 발생했습니다")
