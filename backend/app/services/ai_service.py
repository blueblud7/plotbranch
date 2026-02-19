"""
AI Service - Claude API integration for story consistency checks and writing assistant
"""

import json
import logging
from typing import Generator, List, Optional
from uuid import UUID

from sqlalchemy.orm import Session
from anthropic import Anthropic

from app.config import settings
from app.models.ai_check import AICheck
from app.models.chapter import Chapter
from app.models.character import Character
from app.models.world_rule import WorldRule

logger = logging.getLogger(__name__)

# Initialize Anthropic client
client = Anthropic()


class AIService:
    """AI consistency check and writing assistant service using Claude API"""

    @staticmethod
    def chat_stream(
        db: Session,
        project_id: str,
        chapter_id: Optional[str],
        chapter_content: str,
        message: str,
        action: Optional[str] = None,
    ) -> Generator[str, None, None]:
        """
        Stream a chat response for writing assistance.

        Args:
            db: Database session
            project_id: Current project ID
            chapter_id: Current chapter ID
            chapter_content: Current chapter text
            message: User message
            action: Optional quick action type

        Yields:
            SSE-formatted text chunks
        """
        if not settings.ANTHROPIC_API_KEY:
            yield "data: API 키가 설정되지 않았습니다.\n\n"
            yield "data: [DONE]\n\n"
            return

        try:
            # Load project context
            characters = db.query(Character).filter(
                Character.project_id == project_id
            ).all()
            world_rules = db.query(WorldRule).filter(
                WorldRule.project_id == project_id
            ).all()

            # Build system prompt
            system_prompt = AIService._build_chat_system_prompt(
                characters=characters,
                world_rules=world_rules,
                chapter_content=chapter_content,
            )

            # Build user message with action context
            user_message = message
            if action:
                action_context = {
                    "continue": "현재 글에 이어서 자연스럽게 다음 내용을 작성해주세요. 기존 문체와 분위기를 유지하세요.",
                    "style_feedback": "현재 글의 문체를 분석하고, 강점과 개선할 점을 구체적으로 알려주세요.",
                    "dialogue": "현재 챕터의 대화 부분을 분석하고, 더 자연스럽고 캐릭터에 맞는 대화를 제안해주세요.",
                    "scene_description": "현재 장면의 배경, 분위기, 감각적 묘사를 더 풍부하게 만들어주세요.",
                }
                if action in action_context:
                    user_message = f"[작업: {action_context[action]}]\n\n{message}"

            # Stream response
            with client.messages.stream(
                model="claude-sonnet-4-5-20250929",
                max_tokens=2000,
                system=system_prompt,
                messages=[
                    {"role": "user", "content": user_message},
                ],
            ) as stream:
                for text in stream.text_stream:
                    yield f"data: {json.dumps({'text': text}, ensure_ascii=False)}\n\n"

            yield "data: [DONE]\n\n"

        except Exception as e:
            logger.error(f"AI chat stream failed: {str(e)}")
            yield f"data: {json.dumps({'text': f'오류가 발생했습니다: {str(e)}'}, ensure_ascii=False)}\n\n"
            yield "data: [DONE]\n\n"

    @staticmethod
    def _build_chat_system_prompt(
        characters: list,
        world_rules: list,
        chapter_content: str,
    ) -> str:
        """Build system prompt for chat with project context"""
        parts = [
            "당신은 소설 작가를 돕는 AI 글쓰기 어시스턴트입니다.",
            "한국어로 대답하세요. 작가의 문체와 스타일을 존중하면서 도움을 제공하세요.",
            "이어쓰기를 할 때는 기존 문체, 시점, 분위기를 유지하세요.",
        ]

        if characters:
            char_info = []
            for c in characters:
                info = f"- {c.name}"
                if c.profile_json:
                    profile = c.profile_json if isinstance(c.profile_json, dict) else {}
                    if profile.get("role"):
                        info += f" ({profile['role']})"
                char_info.append(info)
            parts.append(f"\n등장인물:\n" + "\n".join(char_info))

        if world_rules:
            rule_info = [f"- [{r.category}] {r.title or ''}: {r.rule_text[:100]}" for r in world_rules]
            parts.append(f"\n세계관 규칙:\n" + "\n".join(rule_info))

        if chapter_content:
            truncated = chapter_content[:2000]
            parts.append(f"\n현재 작성 중인 챕터 내용:\n---\n{truncated}\n---")

        return "\n".join(parts)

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
        """
        if not settings.ANTHROPIC_API_KEY:
            logger.warning("ANTHROPIC_API_KEY not set, skipping AI check")
            return []

        try:
            prompt = AIService._build_consistency_check_prompt(
                chapter_content,
                characters,
                world_rules,
            )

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

            response_text = message.content[0].text
            checks = AIService._parse_consistency_checks(response_text)

            chapter = db.query(Chapter).filter(Chapter.id == chapter_id).first()
            if not chapter:
                logger.error(f"Chapter {chapter_id} not found")
                return []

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
