"""
AI Service - Claude API integration for story consistency checks
"""

import json
import logging
from typing import List, Optional
from uuid import UUID

from sqlalchemy.orm import Session
from anthropic import Anthropic

from app.config import settings
from app.models.ai_check import AICheck
from app.models.chapter import Chapter

logger = logging.getLogger(__name__)

# Initialize Anthropic client
client = Anthropic()


class AIService:
    """AI consistency check service using Claude API"""

    @staticmethod
    def check_consistency(
        db: Session,
        chapter_id: UUID,
        chapter_content: str,
        characters: List[dict],
        world_rules: List[dict],
    ) -> List[dict]:
        """
        Check chapter content for consistency with character and world rule settings

        Args:
            db: Database session
            chapter_id: Chapter being checked
            chapter_content: Plain text content of chapter
            characters: List of character profiles
            world_rules: List of world rules

        Returns:
            List of consistency check results
        """
        if not settings.ANTHROPIC_API_KEY:
            logger.warning("ANTHROPIC_API_KEY not set, skipping AI check")
            return []

        try:
            # Build prompt
            prompt = AIService._build_consistency_check_prompt(
                chapter_content,
                characters,
                world_rules,
            )

            # Call Claude API
            message = client.messages.create(
                model="claude-sonnet-4-5-20250929",
                max_tokens=2000,
                messages=[
                    {
                        "role": "user",
                        "content": prompt,
                    }
                ],
            )

            # Parse response
            response_text = message.content[0].text
            checks = AIService._parse_consistency_checks(response_text)

            # Get chapter to retrieve project_id
            chapter = db.query(Chapter).filter(Chapter.id == chapter_id).first()
            if not chapter:
                logger.error(f"Chapter {chapter_id} not found")
                return []

            # Store checks in database
            for check in checks:
                ai_check = AICheck(
                    chapter_id=chapter_id,
                    project_id=chapter.project_id,
                    check_type=check.get("check_type"),
                    severity=check.get("severity", "info"),
                    entity_type=check.get("entity_type"),
                    entity_name=check.get("entity_name"),
                    description=check.get("description"),
                    context_snippet=check.get("context_snippet"),
                )
                db.add(ai_check)

            db.commit()
            return checks

        except Exception as e:
            logger.error(f"AI consistency check failed: {str(e)}")
            return []

    @staticmethod
    def extract_entities(
        db: Session,
        chapter_id: UUID,
        chapter_content: str,
        existing_entities: dict,
    ) -> List[dict]:
        """
        Extract new entities (characters, locations, items) from chapter

        Args:
            db: Database session
            chapter_id: Chapter to analyze
            chapter_content: Chapter text content
            existing_entities: Existing entities to match against

        Returns:
            List of extracted entities
        """
        if not settings.ANTHROPIC_API_KEY:
            return []

        try:
            prompt = AIService._build_entity_extraction_prompt(
                chapter_content,
                existing_entities,
            )

            message = client.messages.create(
                model="claude-sonnet-4-5-20250929",
                max_tokens=1500,
                messages=[
                    {
                        "role": "user",
                        "content": prompt,
                    }
                ],
            )

            response_text = message.content[0].text
            entities = AIService._parse_extracted_entities(response_text)
            return entities

        except Exception as e:
            logger.error(f"Entity extraction failed: {str(e)}")
            return []

    @staticmethod
    def _build_consistency_check_prompt(
        chapter_content: str,
        characters: List[dict],
        world_rules: List[dict],
    ) -> str:
        """Build consistency check prompt for Claude"""
        characters_str = json.dumps(characters, ensure_ascii=False, indent=2)
        rules_str = json.dumps(world_rules, ensure_ascii=False, indent=2)

        return f"""
당신은 웹소설 설정 검증 AI입니다.

다음 챕터의 내용을 분석하고, 기존 캐릭터 설정과 세계관 규칙을 위반하는 부분을 찾아주세요.

**캐릭터 설정:**
{characters_str}

**세계관 규칙:**
{rules_str}

**분석할 챕터:**
{chapter_content[:3000]}

JSON 형식으로 결과를 반환해주세요:
{{
  "checks": [
    {{
      "check_type": "character_consistency" | "world_rule_violation" | "timeline_conflict",
      "severity": "error" | "warning" | "info",
      "entity_type": "character" | "world_rule",
      "entity_name": "...",
      "description": "문제 설명",
      "context_snippet": "해당 문장"
    }}
  ]
}}
"""

    @staticmethod
    def _build_entity_extraction_prompt(
        chapter_content: str,
        existing_entities: dict,
    ) -> str:
        """Build entity extraction prompt for Claude"""
        return f"""
이 장면에서 새로운 인물, 장소, 아이템을 찾아주세요.

기존 인물: {json.dumps(existing_entities.get('characters', []), ensure_ascii=False)}

**장면:**
{chapter_content[:2000]}

JSON 형식으로 반환해주세요:
{{
  "entities": [
    {{
      "type": "character" | "location" | "item",
      "name": "...",
      "confidence": 0.95,
      "context": "발견된 맥락"
    }}
  ]
}}
"""

    @staticmethod
    def _parse_consistency_checks(response_text: str) -> List[dict]:
        """Parse Claude response for consistency checks"""
        try:
            # Extract JSON from response
            json_start = response_text.find("{")
            json_end = response_text.rfind("}") + 1
            json_str = response_text[json_start:json_end]

            data = json.loads(json_str)
            return data.get("checks", [])
        except Exception as e:
            logger.error(f"Failed to parse consistency checks: {str(e)}")
            return []

    @staticmethod
    def _parse_extracted_entities(response_text: str) -> List[dict]:
        """Parse Claude response for extracted entities"""
        try:
            json_start = response_text.find("{")
            json_end = response_text.rfind("}") + 1
            json_str = response_text[json_start:json_end]

            data = json.loads(json_str)
            return data.get("entities", [])
        except Exception as e:
            logger.error(f"Failed to parse entities: {str(e)}")
            return []
