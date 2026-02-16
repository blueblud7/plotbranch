"""
Project service
"""

from typing import List, Optional
from uuid import UUID

from sqlalchemy.orm import Session

from app.models.project import Project
from app.schemas.project import ProjectCreate, ProjectUpdate


class ProjectService:
    """Project management service"""

    @staticmethod
    def create_project(db: Session, user_id: UUID, project_create: ProjectCreate) -> Project:
        """Create a new project"""
        project = Project(
            user_id=user_id,
            title=project_create.title,
            description=project_create.description,
            genre=project_create.genre,
            status="draft",
        )
        db.add(project)
        db.commit()
        db.refresh(project)
        return project

    @staticmethod
    def get_project(db: Session, project_id: UUID) -> Optional[Project]:
        """Get project by ID"""
        return db.query(Project).filter(Project.id == project_id).first()

    @staticmethod
    def get_user_projects(db: Session, user_id: UUID) -> List[Project]:
        """Get all projects for a user"""
        return (
            db.query(Project)
            .filter(Project.user_id == user_id)
            .filter(Project.deleted_at.is_(None))
            .order_by(Project.updated_at.desc())
            .all()
        )

    @staticmethod
    def update_project(
        db: Session, project: Project, project_update: ProjectUpdate
    ) -> Project:
        """Update a project"""
        if project_update.title is not None:
            project.title = project_update.title
        if project_update.description is not None:
            project.description = project_update.description
        if project_update.genre is not None:
            project.genre = project_update.genre
        if project_update.status is not None:
            project.status = project_update.status

        db.commit()
        db.refresh(project)
        return project

    @staticmethod
    def delete_project(db: Session, project: Project) -> None:
        """Soft delete a project"""
        from datetime import datetime

        project.deleted_at = datetime.utcnow()
        db.commit()

    @staticmethod
    def update_word_count(db: Session, project: Project) -> None:
        """Update project word count from main branch"""
        # This will be called after chapters are updated
        total_words = 0
        chapter_count = 0

        from app.models.branch import Branch
        from app.models.chapter import Chapter

        main_branch = (
            db.query(Branch)
            .filter(Branch.project_id == project.id)
            .filter(Branch.is_main.is_(True))
            .first()
        )

        if main_branch:
            chapters = (
                db.query(Chapter)
                .filter(Chapter.branch_id == main_branch.id)
                .filter(Chapter.deleted_at.is_(None))
                .all()
            )
            total_words = sum(ch.word_count for ch in chapters)
            chapter_count = len(chapters)

        project.total_word_count = total_words
        project.chapter_count = chapter_count
        db.commit()
