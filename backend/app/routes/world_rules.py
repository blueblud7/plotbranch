"""
World Rules API routes
"""

from typing import List
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas.world_rule import (
    WorldRuleCreate,
    WorldRuleListResponse,
    WorldRuleResponse,
    WorldRuleUpdate,
)
from app.services.world_rule_service import WorldRuleService

router = APIRouter()


@router.post("", response_model=WorldRuleResponse, status_code=status.HTTP_201_CREATED)
async def create_world_rule(
    world_rule_create: WorldRuleCreate,
    db: Session = Depends(get_db),
):
    """
    Create a new world rule

    - **project_id**: Parent project ID (required)
    - **category**: Rule category (required, e.g., magic_system, geography, history)
    - **title**: Rule title (optional)
    - **rule_text**: Rule description (required)
    """
    try:
        world_rule = WorldRuleService.create_world_rule(db, world_rule_create)
        return world_rule
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create world rule",
        )


@router.get("/project/{project_id}", response_model=List[WorldRuleListResponse])
async def list_project_world_rules(
    project_id: UUID,
    db: Session = Depends(get_db),
):
    """
    List all world rules in a project
    """
    world_rules = WorldRuleService.get_project_world_rules(db, project_id)
    return world_rules


@router.get("/{world_rule_id}", response_model=WorldRuleResponse)
async def get_world_rule(
    world_rule_id: UUID,
    db: Session = Depends(get_db),
):
    """
    Get world rule details by ID
    """
    world_rule = WorldRuleService.get_world_rule(db, world_rule_id)
    if not world_rule:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="World rule not found",
        )
    return world_rule


@router.put("/{world_rule_id}", response_model=WorldRuleResponse)
async def update_world_rule(
    world_rule_id: UUID,
    world_rule_update: WorldRuleUpdate,
    db: Session = Depends(get_db),
):
    """
    Update world rule details

    - **category**: Rule category (optional)
    - **title**: Rule title (optional)
    - **rule_text**: Rule description (optional)
    """
    world_rule = WorldRuleService.get_world_rule(db, world_rule_id)
    if not world_rule:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="World rule not found",
        )

    updated_world_rule = WorldRuleService.update_world_rule(
        db, world_rule, world_rule_update
    )
    return updated_world_rule


@router.delete("/{world_rule_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_world_rule(
    world_rule_id: UUID,
    db: Session = Depends(get_db),
):
    """
    Delete a world rule (soft delete)
    """
    world_rule = WorldRuleService.get_world_rule(db, world_rule_id)
    if not world_rule:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="World rule not found",
        )

    WorldRuleService.delete_world_rule(db, world_rule)
    return None
