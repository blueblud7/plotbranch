"""
Branch service
"""

from typing import List, Optional
from uuid import UUID

from sqlalchemy.orm import Session

from app.models.branch import Branch
from app.schemas.branch import BranchCreate, BranchUpdate


class BranchService:
    """Branch management service"""

    @staticmethod
    def create_branch(db: Session, branch_create: BranchCreate) -> Branch:
        """Create a new branch"""
        branch = Branch(
            project_id=branch_create.project_id,
            name=branch_create.name,
            description=branch_create.description,
            parent_branch_id=branch_create.parent_branch_id,
            is_main=branch_create.is_main,
        )
        db.add(branch)
        db.commit()
        db.refresh(branch)
        return branch

    @staticmethod
    def get_branch(db: Session, branch_id: UUID) -> Optional[Branch]:
        """Get branch by ID"""
        return db.query(Branch).filter(Branch.id == branch_id).first()

    @staticmethod
    def get_project_branches(db: Session, project_id: UUID) -> List[Branch]:
        """Get all branches for a project"""
        return (
            db.query(Branch)
            .filter(Branch.project_id == project_id)
            .filter(Branch.deleted_at.is_(None))
            .order_by(Branch.is_main.desc(), Branch.created_at)
            .all()
        )

    @staticmethod
    def get_main_branch(db: Session, project_id: UUID) -> Optional[Branch]:
        """Get the main branch for a project"""
        return (
            db.query(Branch)
            .filter(Branch.project_id == project_id)
            .filter(Branch.is_main.is_(True))
            .filter(Branch.deleted_at.is_(None))
            .first()
        )

    @staticmethod
    def update_branch(
        db: Session, branch: Branch, branch_update: BranchUpdate
    ) -> Branch:
        """Update a branch"""
        if branch_update.name is not None:
            branch.name = branch_update.name
        if branch_update.description is not None:
            branch.description = branch_update.description
        if branch_update.is_main is not None:
            branch.is_main = branch_update.is_main

        db.commit()
        db.refresh(branch)
        return branch

    @staticmethod
    def delete_branch(db: Session, branch: Branch) -> None:
        """Soft delete a branch"""
        from datetime import datetime

        branch.deleted_at = datetime.utcnow()
        db.commit()

    @staticmethod
    def update_word_count(db: Session, branch: Branch) -> None:
        """Update branch word count from its chapters"""
        from app.models.chapter import Chapter

        chapters = (
            db.query(Chapter)
            .filter(Chapter.branch_id == branch.id)
            .filter(Chapter.deleted_at.is_(None))
            .all()
        )
        branch.word_count = sum(ch.word_count for ch in chapters)
        branch.chapter_count = len(chapters)
        db.commit()
