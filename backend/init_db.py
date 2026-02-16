#!/usr/bin/env python3
"""
Database initialization script for PlotBranch

This script creates all necessary database tables for local development.
Run this once to set up the database.
"""

import sys
import logging

# Setup logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

try:
    from app.database import init_db

    logger.info("Starting database initialization...")
    init_db()
    logger.info("✅ Database initialized successfully!")
    logger.info("You can now start the backend server.")
    sys.exit(0)

except Exception as e:
    logger.error(f"❌ Database initialization failed: {e}")
    import traceback
    traceback.print_exc()
    sys.exit(1)
