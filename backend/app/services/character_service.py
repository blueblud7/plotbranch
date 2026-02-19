"""
Character service
"""

from datetime import datetime
from typing import List, Optional
from uuid import UUID

from sqlalchemy.orm import Session

from app.models.character import Character
from app.schemas.character import CharacterCreate, CharacterProfile, CharacterUpdate


class CharacterService:
    """Character management service"""

    @staticmethod
    def create_character(db: Session, character_create: CharacterCreate) -> Character:
        """Create a new character"""
        character = Character(
            project_id=character_create.project_id,
            name=character_create.name,
            aliases=character_create.aliases,
            profile_json=character_create.profile.model_dump(),
        )
        db.add(character)
        db.commit()
        db.refresh(character)
        return character

    @staticmethod
    def get_character(db: Session, character_id: UUID) -> Optional[Character]:
        """Get character by ID"""
        return db.query(Character).filter(Character.id == character_id).first()

    @staticmethod
    def get_project_characters(db: Session, project_id: UUID) -> List[Character]:
        """Get all characters in a project"""
        return (
            db.query(Character)
            .filter(Character.project_id == project_id)
            .filter(Character.deleted_at.is_(None))
            .order_by(Character.created_at.desc())
            .all()
        )

    @staticmethod
    def update_character(
        db: Session, character: Character, character_update: CharacterUpdate
    ) -> Character:
        """Update a character"""
        if character_update.name is not None:
            character.name = character_update.name
        if character_update.aliases is not None:
            character.aliases = character_update.aliases
        if character_update.profile is not None:
            # 기존 profile_json과 병합
            existing = CharacterProfile(**(character.profile_json or {}))
            merged = existing.model_copy(
                update=character_update.profile.model_dump(exclude_none=True)
            )
            character.profile_json = merged.model_dump()

        db.commit()
        db.refresh(character)
        return character

    @staticmethod
    def delete_character(db: Session, character: Character) -> None:
        """Soft delete a character"""
        character.deleted_at = datetime.utcnow()
        db.commit()
