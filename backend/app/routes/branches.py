"""
Branches API routes
"""

from typing import List
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user
from app.models.user import User
from app.schemas.branch import BranchCreate, BranchResponse, BranchUpdate
from app.services.branch_service import BranchService

router = APIRouter()


@router.post("", response_model=BranchResponse, status_code=status.HTTP_201_CREATED)
async def create_branch(
    branch_create: BranchCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Create a new branch for a project

    - **project_id**: Project ID (required)
    - **name**: Branch name (required)
    - **description**: Branch description (optional)
    - **parent_branch_id**: Parent branch ID for branching (optional)
    - **is_main**: Whether this is the main branch (optional)

    Requires: Bearer token in Authorization header
    """
    try:
        branch = BranchService.create_branch(db, branch_create)
        return branch
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to create branch: {str(e)}",
        )


@router.get("/project/{project_id}", response_model=List[BranchResponse])
async def list_project_branches(
    project_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    List all branches for a project

    Requires: Bearer token in Authorization header
    """
    branches = BranchService.get_project_branches(db, project_id)
    return branches


@router.get("/{branch_id}", response_model=BranchResponse)
async def get_branch(
    branch_id: UUID,
    db: Session = Depends(get_db),
):
    """
    Get branch details by ID
    """
    branch = BranchService.get_branch(db, branch_id)
    if not branch:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Branch not found",
        )
    return branch


@router.put("/{branch_id}", response_model=BranchResponse)
async def update_branch(
    branch_id: UUID,
    branch_update: BranchUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Update branch details
    """
    branch = BranchService.get_branch(db, branch_id)
    if not branch:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Branch not found",
        )

    updated_branch = BranchService.update_branch(db, branch, branch_update)
    return updated_branch


@router.delete("/{branch_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_branch(
    branch_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Delete a branch (soft delete)
    """
    branch = BranchService.get_branch(db, branch_id)
    if not branch:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Branch not found",
        )

    BranchService.delete_branch(db, branch)
    return None
