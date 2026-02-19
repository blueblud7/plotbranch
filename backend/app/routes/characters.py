"""
Characters API routes
"""

from typing import List
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas.character import (
    CharacterCreate,
    CharacterListResponse,
    CharacterResponse,
    CharacterUpdate,
)
from app.services.character_service import CharacterService

router = APIRouter()


@router.post("", response_model=CharacterResponse, status_code=status.HTTP_201_CREATED)
async def create_character(
    character_create: CharacterCreate,
    db: Session = Depends(get_db),
):
    """
    캐릭터 생성

    - **name**: 이름 (필수)
    - **aliases**: 별명/다른 이름 (쉼표 구분, 선택)
    - **profile.appearance**: 외모 정보
    - **profile.personality**: 성격 정보
    - **profile.background**: 배경/설정 정보
    - **profile.role**: 작품 내 역할
    - **profile.notes**: 작가 메모
    """
    try:
        character = CharacterService.create_character(db, character_create)
        return CharacterResponse.from_orm_with_profile(character)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to create character: {str(e)}",
        )


@router.get("/project/{project_id}", response_model=List[CharacterListResponse])
async def list_project_characters(
    project_id: UUID,
    db: Session = Depends(get_db),
):
    """
    프로젝트 내 전체 캐릭터 목록 (요약)
    """
    characters = CharacterService.get_project_characters(db, project_id)
    result = []
    for c in characters:
        profile_data = c.profile_json or {}
        result.append(CharacterListResponse(
            id=c.id,
            project_id=c.project_id,
            name=c.name,
            aliases=c.aliases,
            role=profile_data.get("role"),
            created_at=c.created_at,
            updated_at=c.updated_at,
        ))
    return result


@router.get("/{character_id}", response_model=CharacterResponse)
async def get_character(
    character_id: UUID,
    db: Session = Depends(get_db),
):
    """
    캐릭터 상세 정보 조회
    """
    character = CharacterService.get_character(db, character_id)
    if not character:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Character not found",
        )
    return CharacterResponse.from_orm_with_profile(character)


@router.put("/{character_id}", response_model=CharacterResponse)
async def update_character(
    character_id: UUID,
    character_update: CharacterUpdate,
    db: Session = Depends(get_db),
):
    """
    캐릭터 정보 수정

    - **name**: 이름 (선택)
    - **aliases**: 별명 (선택)
    - **profile**: 프로필 (부분 업데이트 지원)
    """
    character = CharacterService.get_character(db, character_id)
    if not character:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Character not found",
        )

    updated = CharacterService.update_character(db, character, character_update)
    return CharacterResponse.from_orm_with_profile(updated)


@router.delete("/{character_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_character(
    character_id: UUID,
    db: Session = Depends(get_db),
):
    """
    캐릭터 삭제 (soft delete)
    """
    character = CharacterService.get_character(db, character_id)
    if not character:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Character not found",
        )

    CharacterService.delete_character(db, character)
    return None
