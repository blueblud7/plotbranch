"""
AI Routes - Claude API integration endpoints
"""

from typing import List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user
from app.models.user import User
from app.models.chapter import Chapter
from app.models.character import Character
from app.models.world_rule import WorldRule
from app.services.ai_service import AIService
from app.schemas.user import UserResponse

router = APIRouter(prefix="/api/ai", tags=["ai"])


class ConsistencyCheckRequest:
    """Request schema for consistency checks"""
    chapter_id: str
    chapter_content: str
    characters: List[dict]
    world_rules: List[dict]


@router.post("/check-consistency")
async def check_consistency(
    data: dict,
    db: Session = Depends(get_db),
    current_user: UserResponse = Depends(get_current_user),
):
    """
    Check chapter content for consistency with character and world rule settings
    """
    try:
        chapter_id = UUID(data.get("chapter_id"))
        chapter_content = data.get("chapter_content", "")
        characters = data.get("characters", [])
        world_rules = data.get("world_rules", [])

        # Verify chapter belongs to current user
        chapter = db.query(Chapter).filter(Chapter.id == chapter_id).first()
        if not chapter:
            raise HTTPException(status_code=404, detail="Chapter not found")

        # Verify project belongs to current user
        if chapter.branch.project.user_id != current_user.id:
            raise HTTPException(status_code=403, detail="Unauthorized")

        # Run AI consistency check
        checks = AIService.check_consistency(
            db=db,
            chapter_id=chapter_id,
            chapter_content=chapter_content,
            characters=characters,
            world_rules=world_rules,
        )

        return {
            "success": True,
            "checks": checks,
        }

    except ValueError as e:
        raise HTTPException(status_code=400, detail=f"Invalid chapter ID: {str(e)}")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Consistency check failed: {str(e)}")


@router.post("/generate-beats")
async def generate_beats(
    data: dict,
    db: Session = Depends(get_db),
    current_user: UserResponse = Depends(get_current_user),
):
    """
    Generate outline beats for a chapter from its summary/digest/content
    """
    try:
        chapter_id = UUID(data.get("chapter_id"))
        count = int(data.get("count") or 5)
        instruction = data.get("instruction")

        chapter = db.query(Chapter).filter(Chapter.id == chapter_id).first()
        if not chapter:
            raise HTTPException(status_code=404, detail="Chapter not found")
        if chapter.branch.project.user_id != current_user.id:
            raise HTTPException(status_code=403, detail="Unauthorized")

        result = AIService.generate_beats(
            db=db,
            chapter_id=chapter_id,
            project_id=str(chapter.project_id),
            count=max(2, min(count, 12)),
            instruction=instruction,
        )

        if "error" in result:
            raise HTTPException(status_code=500, detail=result["error"])

        return {"success": True, "beats": result["beats"]}

    except HTTPException:
        raise
    except ValueError as e:
        raise HTTPException(status_code=400, detail=f"Invalid chapter ID: {str(e)}")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Beat generation failed: {str(e)}")


@router.post("/extract-entities")
async def extract_entities(
    data: dict,
    db: Session = Depends(get_db),
    current_user: UserResponse = Depends(get_current_user),
):
    """
    Extract new entities (characters, locations, items) from chapter content
    """
    try:
        chapter_id = UUID(data.get("chapter_id"))
        chapter_content = data.get("chapter_content", "")
        existing_entities = data.get("existing_entities", {})

        # Verify chapter belongs to current user
        chapter = db.query(Chapter).filter(Chapter.id == chapter_id).first()
        if not chapter:
            raise HTTPException(status_code=404, detail="Chapter not found")

        # Verify project belongs to current user
        if chapter.branch.project.user_id != current_user.id:
            raise HTTPException(status_code=403, detail="Unauthorized")

        # Run entity extraction
        entities = AIService.extract_entities(
            db=db,
            chapter_id=chapter_id,
            chapter_content=chapter_content,
            existing_entities=existing_entities,
        )

        return {
            "success": True,
            "entities": entities,
        }

    except ValueError as e:
        raise HTTPException(status_code=400, detail=f"Invalid chapter ID: {str(e)}")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Entity extraction failed: {str(e)}")
