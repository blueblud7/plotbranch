"""
Snapshots API routes
"""

from typing import List
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas.snapshot import (
    SnapshotCreate,
    SnapshotListResponse,
    SnapshotResponse,
)
from app.services.snapshot_service import SnapshotService

router = APIRouter()


@router.post("/manual", response_model=SnapshotResponse, status_code=status.HTTP_201_CREATED)
async def create_manual_snapshot(
    snapshot_create: SnapshotCreate,
    db: Session = Depends(get_db),
):
    """
    Create a manual snapshot of the current chapter state

    - **chapter_id**: Chapter to snapshot (required)
    - **trigger_type**: How snapshot was triggered (optional, defaults to "manual")
    - **metadata**: Additional metadata (optional)
    """
    try:
        # Override trigger_type to manual if creating through this endpoint
        snapshot = SnapshotService.create_snapshot(
            db,
            snapshot_create.chapter_id,
            "manual",
            snapshot_create.metadata,
        )
        return snapshot
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(e),
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create snapshot",
        )


@router.get("/chapter/{chapter_id}", response_model=List[SnapshotListResponse])
async def list_chapter_snapshots(
    chapter_id: UUID,
    db: Session = Depends(get_db),
):
    """
    List all snapshots for a chapter (ordered by creation time, newest first)
    """
    snapshots = SnapshotService.get_chapter_snapshots(db, chapter_id)
    return snapshots


@router.get("/{snapshot_id}", response_model=SnapshotResponse)
async def get_snapshot(
    snapshot_id: UUID,
    db: Session = Depends(get_db),
):
    """
    Get snapshot details by ID (with full content)
    """
    snapshot = SnapshotService.get_snapshot(db, snapshot_id)
    if not snapshot:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Snapshot not found",
        )
    return snapshot


@router.post("/{snapshot_id}/restore", response_model=SnapshotResponse)
async def restore_snapshot(
    snapshot_id: UUID,
    db: Session = Depends(get_db),
):
    """
    Restore a chapter to a previous snapshot state.
    Automatically creates a backup snapshot before restoring.
    """
    try:
        # Get the original snapshot to return it
        original_snapshot = SnapshotService.get_snapshot(db, snapshot_id)
        if not original_snapshot:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Snapshot not found",
            )

        # Restore the chapter
        SnapshotService.restore_snapshot(db, snapshot_id)

        # Return the original snapshot that was restored
        return original_snapshot
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(e),
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to restore snapshot",
        )
