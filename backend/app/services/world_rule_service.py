"""
WorldRule service
"""

from datetime import datetime
from typing import List, Optional
from uuid import UUID

from sqlalchemy.orm import Session

from app.models.world_rule import WorldRule
from app.schemas.world_rule import WorldRuleCreate, WorldRuleUpdate


class WorldRuleService:
    """WorldRule management service"""

    @staticmethod
    def create_world_rule(db: Session, world_rule_create: WorldRuleCreate) -> WorldRule:
        """Create a new world rule"""
        world_rule = WorldRule(
            project_id=world_rule_create.project_id,
            category=world_rule_create.category,
            title=world_rule_create.title,
            rule_text=world_rule_create.rule_text,
        )
        db.add(world_rule)
        db.commit()
        db.refresh(world_rule)
        return world_rule

    @staticmethod
    def get_world_rule(db: Session, world_rule_id: UUID) -> Optional[WorldRule]:
        """Get world rule by ID"""
        return db.query(WorldRule).filter(WorldRule.id == world_rule_id).first()

    @staticmethod
    def get_project_world_rules(db: Session, project_id: UUID) -> List[WorldRule]:
        """Get all world rules in a project"""
        return (
            db.query(WorldRule)
            .filter(WorldRule.project_id == project_id)
            .filter(WorldRule.deleted_at.is_(None))
            .order_by(WorldRule.created_at.desc())
            .all()
        )

    @staticmethod
    def update_world_rule(
        db: Session, world_rule: WorldRule, world_rule_update: WorldRuleUpdate
    ) -> WorldRule:
        """Update a world rule"""
        if world_rule_update.category is not None:
            world_rule.category = world_rule_update.category
        if world_rule_update.title is not None:
            world_rule.title = world_rule_update.title
        if world_rule_update.rule_text is not None:
            world_rule.rule_text = world_rule_update.rule_text

        db.commit()
        db.refresh(world_rule)
        return world_rule

    @staticmethod
    def delete_world_rule(db: Session, world_rule: WorldRule) -> None:
        """Soft delete a world rule"""
        world_rule.deleted_at = datetime.utcnow()
        db.commit()
