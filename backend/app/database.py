"""
Database configuration and session management
"""

import logging
import uuid as uuid_lib
from typing import Optional

from sqlalchemy import create_engine, event, TypeDecorator, String
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker

from app.config import settings

logger = logging.getLogger(__name__)


class GUID(TypeDecorator):
    """Platform-independent GUID type that uses CHAR(32) on all databases and converts
    Python uuid.UUID objects to/from string for storage."""

    impl = String
    cache_ok = True

    def load_dialect_impl(self, dialect):
        return dialect.type_descriptor(String(32))

    def process_bind_param(self, value: Optional[uuid_lib.UUID], dialect) -> Optional[str]:
        if value is None:
            return value
        elif isinstance(value, uuid_lib.UUID):
            return value.hex
        else:
            return uuid_lib.UUID(value).hex

    def process_result_value(self, value: Optional[str], dialect) -> Optional[uuid_lib.UUID]:
        if value is None:
            return value
        else:
            return uuid_lib.UUID(value)

# Create database engine
engine = create_engine(
    settings.DATABASE_URL,
    echo=settings.DEBUG,
    future=True,
    pool_pre_ping=True,  # Verify connections before using them
    pool_recycle=3600,  # Recycle connections every hour
)

# Session factory
SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine,
)

# Base class for ORM models
Base = declarative_base()


def get_db():
    """
    Dependency injection function to get database session

    Usage:
        @app.get("/items")
        def get_items(db: Session = Depends(get_db)):
            return db.query(Item).all()
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# Optional: Add connection pool event listeners for better debugging
@event.listens_for(engine, "connect")
def receive_connect(dbapi_conn, connection_record):
    """Configure database connection on connect"""
    # Enable pgvector extension if using PostgreSQL
    if settings.DATABASE_URL.startswith("postgresql://"):
        cursor = dbapi_conn.cursor()
        try:
            cursor.execute("CREATE EXTENSION IF NOT EXISTS vector")
            cursor.execute("CREATE EXTENSION IF NOT EXISTS uuid-ossp")
        except Exception as e:
            logger.debug(f"Could not create extensions: {e}")
        cursor.close()


def init_db():
    """
    Initialize database with all tables

    Usage:
        from app.database import init_db
        init_db()  # Run once to create all tables
    """
    logger.info("Initializing database...")
    Base.metadata.create_all(bind=engine)
    logger.info("Database initialized successfully")


def drop_db():
    """
    Drop all tables from database

    WARNING: This will delete all data!
    """
    logger.warning("Dropping all database tables...")
    Base.metadata.drop_all(bind=engine)
    logger.warning("All tables dropped")


if __name__ == "__main__":
    # Allow running as a script for initialization
    import sys

    if len(sys.argv) > 1:
        if sys.argv[1] == "init":
            init_db()
        elif sys.argv[1] == "drop":
            drop_db()
    else:
        init_db()
