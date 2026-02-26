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
                    "polish": "다음 텍스트를 작가의 문체를 유지하면서 더 자연스럽고 매끄럽게 다듬어주세요.",
                    "expand": "다음 텍스트를 2-3배로 확장하여 묘사와 감정을 풍부하게 만들어주세요.",
                    "shorten": "다음 텍스트의 핵심만 남기고 간결하게 압축해주세요.",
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
    def generate_plot_stream(
        db: Session,
        project_id: str,
        title: str,
        genre: str,
        synopsis: str,
        chapter_count: int,
    ) -> Generator[str, None, None]:
        """
        Stream a plot structure generation response.

        Yields:
            SSE-formatted JSON chunks with chapter plot data
        """
        if not settings.ANTHROPIC_API_KEY:
            yield "data: API 키가 설정되지 않았습니다.\n\n"
            yield "data: [DONE]\n\n"
            return

        try:
            characters = db.query(Character).filter(
                Character.project_id == project_id
            ).all()
            world_rules = db.query(WorldRule).filter(
                WorldRule.project_id == project_id,
                WorldRule.deleted_at == None,
            ).all()

            # Build context
            char_info = ""
            if characters:
                lines = []
                for c in characters:
                    info = f"- {c.name}"
                    if c.profile_json:
                        profile = c.profile_json if isinstance(c.profile_json, dict) else {}
                        if profile.get("role"):
                            info += f" ({profile['role']})"
                    lines.append(info)
                char_info = "\n등장인물:\n" + "\n".join(lines)

            world_info = ""
            if world_rules:
                non_style = [r for r in world_rules if r.category != "_ai_style"]
                if non_style:
                    lines = [f"- [{r.category}] {r.title or ''}: {r.rule_text[:80]}" for r in non_style]
                    world_info = "\n세계관 설정:\n" + "\n".join(lines)

            system_prompt = f"""당신은 전문 소설 플로터입니다. 시놉시스를 바탕으로 {chapter_count}챕터 구조를 JSON으로 생성하세요.
장르: {genre}
{char_info}
{world_info}

반드시 아래 JSON 형식으로만 응답하세요 (다른 텍스트 없이):
{{
  "chapters": [
    {{
      "index": 1,
      "title": "챕터 제목",
      "summary": "2-3문장으로 이 챕터에서 일어나는 일 요약",
      "key_events": ["핵심 사건 1", "핵심 사건 2", "핵심 사건 3"]
    }}
  ]
}}"""

            user_message = f"제목: {title}\n\n시놉시스:\n{synopsis}\n\n위 시놉시스를 바탕으로 {chapter_count}개 챕터의 플롯 구조를 생성해주세요."

            with client.messages.stream(
                model="claude-sonnet-4-5-20250929",
                max_tokens=4000,
                system=system_prompt,
                messages=[{"role": "user", "content": user_message}],
            ) as stream:
                for text in stream.text_stream:
                    yield f"data: {json.dumps({'text': text}, ensure_ascii=False)}\n\n"

            yield "data: [DONE]\n\n"

        except Exception as e:
            logger.error(f"Plot generation failed: {str(e)}")
            yield f"data: {json.dumps({'text': f'오류가 발생했습니다: {str(e)}'}, ensure_ascii=False)}\n\n"
            yield "data: [DONE]\n\n"

    @staticmethod
    def generate_world_stream(
        project_id: str,
        genre: str,
        setting_desc: str,
        keywords: str,
        tone: str,
        extra: str,
    ) -> Generator[str, None, None]:
        """
        Stream world-building content generation.
        Output format uses ## headers per category so client can parse and save.
        """
        if not settings.ANTHROPIC_API_KEY:
            yield "data: API 키가 설정되지 않았습니다.\n\n"
            yield "data: [DONE]\n\n"
            return

        try:
            keywords_line = f"- 핵심 키워드: {keywords}" if keywords else ""
            extra_line = f"- 추가 요청: {extra}" if extra else ""
            tone_line = f"- 분위기/톤: {tone}" if tone else ""

            prompt = f"""다음 조건으로 소설의 세계관을 상세하게 구축해주세요.

**기본 정보**
- 장르: {genre}
- 배경 설명: {setting_desc}
{tone_line}
{keywords_line}
{extra_line}

아래 6개 카테고리를 **반드시 모두** 작성하세요.
각 카테고리는 `## 카테고리명` 형식으로 시작하고, 구체적이고 독창적인 내용을 담아주세요.
작가가 바로 참고할 수 있도록 명확하고 실용적으로 작성해주세요.

## 배경/지리
(세계의 공간 구조, 주요 지역, 자연환경, 핵심 장소 설명)

## 사회/정치 체계
(권력 구조, 계급, 주요 세력/국가/조직, 갈등 구도)

## 마법/기술 체계
(세계를 지배하는 특수한 능력·기술·법칙, 제약, 비용, 희귀성)

## 역사/신화
(세계가 현재 모습이 된 역사적 사건, 전설, 금기, 고대의 비밀)

## 문화/관습
(일상 생활, 언어, 종교·신앙, 가치관, 금기, 사회적 규범)

## 핵심 갈등/규칙
(세계를 움직이는 핵심 갈등, 반드시 지켜야 할 세계관 규칙, 복선 요소)"""

            with client.messages.stream(
                model="claude-sonnet-4-5-20250929",
                max_tokens=4000,
                messages=[{"role": "user", "content": prompt}],
            ) as stream:
                for text in stream.text_stream:
                    yield f"data: {json.dumps({'text': text}, ensure_ascii=False)}\n\n"

            yield "data: [DONE]\n\n"

        except Exception as e:
            logger.error(f"World generation failed: {str(e)}")
            yield f"data: {json.dumps({'text': f'오류가 발생했습니다: {str(e)}'}, ensure_ascii=False)}\n\n"
            yield "data: [DONE]\n\n"

    @staticmethod
    def analyze_style(db: Session, project_id: str) -> dict:
        """
        Analyze writing style from existing chapters and save to WorldRule.

        Returns:
            dict with pov, sentence_style, tone, summary
        """
        if not settings.ANTHROPIC_API_KEY:
            return {"error": "API 키가 설정되지 않았습니다."}

        try:
            # Collect text from all chapters in the project
            from app.models.branch import Branch
            branches = db.query(Branch).filter(
                Branch.project_id == project_id,
                Branch.deleted_at == None,
            ).all()

            all_text = ""
            for branch in branches:
                chapters = db.query(Chapter).filter(
                    Chapter.branch_id == branch.id,
                    Chapter.deleted_at == None,
                ).all()
                for chapter in chapters:
                    if chapter.content_json:
                        content = chapter.content_json
                        if isinstance(content, dict) and content.get("content"):
                            for node in content["content"]:
                                if node.get("type") in ("paragraph", "heading") and node.get("content"):
                                    for c in node["content"]:
                                        if c.get("text"):
                                            all_text += c["text"] + " "
                                all_text += "\n"
                    if len(all_text) >= 5000:
                        break
                if len(all_text) >= 5000:
                    break

            all_text = all_text[:5000].strip()

            if not all_text:
                return {"error": "분석할 챕터 텍스트가 없습니다. 먼저 글을 작성해주세요."}

            prompt = f"""다음 소설 텍스트의 문체를 분석해 JSON으로만 반환하세요 (다른 텍스트 없이):

텍스트:
---
{all_text}
---

JSON 형식:
{{
  "pov": "1인칭 또는 3인칭 또는 전지적",
  "sentence_style": "단문 위주 또는 중문 위주 또는 장문 위주",
  "tone": "구어체 또는 문어체 또는 시적 또는 담담",
  "summary": "AI 프롬프트에 삽입할 한 줄 문체 설명 (예: 3인칭 전지적 시점, 간결한 단문, 감정 절제된 담담한 문체)"
}}"""

            message = client.messages.create(
                model="claude-sonnet-4-5-20250929",
                max_tokens=500,
                messages=[{"role": "user", "content": prompt}],
            )

            response_text = message.content[0].text
            json_start = response_text.find("{")
            json_end = response_text.rfind("}") + 1
            style_data = json.loads(response_text[json_start:json_end])

            # Upsert style profile into WorldRule
            existing = db.query(WorldRule).filter(
                WorldRule.project_id == project_id,
                WorldRule.category == "_ai_style",
            ).first()

            style_json = json.dumps(style_data, ensure_ascii=False)

            if existing:
                existing.rule_text = style_json
                from datetime import datetime
                existing.updated_at = datetime.utcnow()
            else:
                new_rule = WorldRule(
                    project_id=project_id,
                    category="_ai_style",
                    title="AI 문체 프로필",
                    rule_text=style_json,
                )
                db.add(new_rule)

            db.commit()
            return style_data

        except Exception as e:
            logger.error(f"Style analysis failed: {str(e)}")
            return {"error": f"문체 분석 중 오류가 발생했습니다: {str(e)}"}

    @staticmethod
    def analyze_reference(db: Session, project_id: str, reference_text: str, source_title: str) -> dict:
        """
        Analyze a reference text's writing techniques and save to WorldRule.

        Args:
            db: Database session
            project_id: Current project ID
            reference_text: The reference text to analyze
            source_title: Title/source of the reference

        Returns:
            dict with analysis results
        """
        if not settings.ANTHROPIC_API_KEY:
            return {"error": "API 키가 설정되지 않았습니다."}

        try:
            prompt = f"""다음 소설 텍스트의 글쓰기 기법을 분석해 JSON으로만 반환하세요 (다른 텍스트 없이):

텍스트:
---
{reference_text[:5000]}
---

JSON 형식:
{{
  "narrative_techniques": "서사 기법 분석 (복선, 갈등 구조, 반전 등)",
  "descriptive_style": "묘사 기법 (감각, 비유, 공간감 등)",
  "dialogue_style": "대화 기법 (서브텍스트, 캐릭터 구별, 감정 전달 등)",
  "pov_and_voice": "시점과 화법 (시점 종류, 거리감, 내면 묘사 등)",
  "pacing": "리듬과 문장 (문장 호흡, 완급 조절, 단락 구성 등)",
  "summary": "이 레퍼런스에서 배울 핵심 기법 한 줄 요약"
}}"""

            message = client.messages.create(
                model="claude-sonnet-4-5-20250929",
                max_tokens=1000,
                messages=[{"role": "user", "content": prompt}],
            )

            response_text = message.content[0].text
            json_start = response_text.find("{")
            json_end = response_text.rfind("}") + 1
            analysis = json.loads(response_text[json_start:json_end])

            # Build stored JSON structure
            stored_data = {
                "source_title": source_title,
                "original_text": reference_text[:500],
                "analysis": analysis,
            }

            # Save as WorldRule with category="_ai_reference"
            new_rule = WorldRule(
                project_id=project_id,
                category="_ai_reference",
                title=source_title,
                rule_text=json.dumps(stored_data, ensure_ascii=False),
            )
            db.add(new_rule)
            db.commit()
            db.refresh(new_rule)

            return {
                "id": str(new_rule.id),
                "source_title": source_title,
                "analysis": analysis,
            }

        except Exception as e:
            logger.error(f"Reference analysis failed: {str(e)}")
            return {"error": f"레퍼런스 분석 중 오류가 발생했습니다: {str(e)}"}

    @staticmethod
    def compare_with_reference(db: Session, project_id: str, reference_id: str, user_text: str) -> dict:
        """
        Compare user's text with a saved reference analysis.

        Args:
            db: Database session
            project_id: Current project ID
            reference_id: ID of the saved reference WorldRule
            user_text: User's writing to compare

        Returns:
            dict with comparison results
        """
        if not settings.ANTHROPIC_API_KEY:
            return {"error": "API 키가 설정되지 않았습니다."}

        try:
            # Load reference from DB
            reference_rule = db.query(WorldRule).filter(
                WorldRule.id == reference_id,
                WorldRule.project_id == project_id,
                WorldRule.category == "_ai_reference",
                WorldRule.deleted_at == None,
            ).first()

            if not reference_rule:
                return {"error": "레퍼런스를 찾을 수 없습니다."}

            stored_data = json.loads(reference_rule.rule_text)
            reference_analysis = stored_data.get("analysis", {})

            prompt = f"""레퍼런스 분석 결과:
{json.dumps(reference_analysis, ensure_ascii=False, indent=2)}

내 글:
---
{user_text[:3000]}
---

위 레퍼런스의 기법과 비교해 내 글을 분석하세요. JSON으로만 반환 (다른 텍스트 없이):
{{
  "narrative": {{ "score": "A~D", "feedback": "..." }},
  "description": {{ "score": "A~D", "feedback": "..." }},
  "dialogue": {{ "score": "A~D", "feedback": "..." }},
  "pov": {{ "score": "A~D", "feedback": "..." }},
  "pacing": {{ "score": "A~D", "feedback": "..." }},
  "overall_advice": "종합 개선 포인트 2-3줄"
}}"""

            message = client.messages.create(
                model="claude-sonnet-4-5-20250929",
                max_tokens=1500,
                messages=[{"role": "user", "content": prompt}],
            )

            response_text = message.content[0].text
            json_start = response_text.find("{")
            json_end = response_text.rfind("}") + 1
            comparison = json.loads(response_text[json_start:json_end])

            return {
                "reference_title": stored_data.get("source_title", ""),
                "comparison": comparison,
            }

        except Exception as e:
            logger.error(f"Reference comparison failed: {str(e)}")
            return {"error": f"비교 분석 중 오류가 발생했습니다: {str(e)}"}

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

        # Inject style profile if available
        style_rule = next((r for r in world_rules if r.category == "_ai_style"), None)
        if style_rule:
            try:
                style_data = json.loads(style_rule.rule_text)
                summary = style_data.get("summary", "")
                if summary:
                    parts.append(f"\n이 작가의 문체: {summary}. 동일한 스타일을 유지하세요.")
            except Exception:
                pass

        # Inject reference technique summaries if available
        ref_rules = [r for r in world_rules if r.category == "_ai_reference"]
        if ref_rules:
            summaries = []
            for r in ref_rules:
                try:
                    data = json.loads(r.rule_text)
                    s = data.get("analysis", {}).get("summary", "")
                    if s:
                        summaries.append(s)
                except Exception:
                    pass
            if summaries:
                parts.append(f"\n참고 레퍼런스 기법: {', '.join(summaries)}. 이 기법들을 적절히 활용하세요.")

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

        non_internal_rules = [r for r in world_rules if not r.category.startswith("_ai_")]
        if non_internal_rules:
            rule_info = [f"- [{r.category}] {r.title or ''}: {r.rule_text[:100]}" for r in non_internal_rules]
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
