"""
AI Service - OpenAI GPT-4o-mini integration for story consistency checks and writing assistant
"""

import json
import logging
from typing import Generator, List, Optional
from uuid import UUID

from sqlalchemy.orm import Session
from openai import OpenAI

from app.config import settings
from app.models.ai_check import AICheck
from app.models.chapter import Chapter
from app.models.character import Character
from app.models.world_rule import WorldRule
from app.services.lorebook_service import LorebookService

logger = logging.getLogger(__name__)

MODEL = settings.AI_MODEL

# Initialize OpenAI client
client = OpenAI(api_key=settings.OPENAI_API_KEY)


def _is_reasoning_model(model: str) -> bool:
    """gpt-5*, o1/o3/o4* 등 추론(reasoning) 모델 여부."""
    m = (model or "").lower()
    return m.startswith("gpt-5") or m.startswith("o1") or m.startswith("o3") or m.startswith("o4")


def create_completion(**kwargs):
    """모든 OpenAI 채팅 호출을 통과시키는 중앙 래퍼.

    모델 종류에 따라 파라미터를 정규화한다:
      - 추론 모델(gpt-5* 등): max_tokens→max_completion_tokens, reasoning_effort='minimal' 주입,
        temperature 제거(기본값만 허용). minimal이면 추론 토큰≈0이라 출력 예산이 보장됨.
      - 비추론 모델(gpt-4o-mini 등): max_completion_tokens→max_tokens, reasoning_effort 제거.
    이 정규화가 없으면 gpt-5-nano가 추론 토큰으로 예산을 소진해 '빈 응답'이 발생한다.
    """
    model = kwargs.get("model") or settings.AI_MODEL
    kwargs["model"] = model

    if _is_reasoning_model(model):
        if "max_tokens" in kwargs:
            kwargs["max_completion_tokens"] = kwargs.pop("max_tokens")
        if "max_completion_tokens" in kwargs:
            # JSON/구조화 출력 잘림 방지용 하한
            kwargs["max_completion_tokens"] = max(int(kwargs["max_completion_tokens"]), 1024)
        kwargs.setdefault("reasoning_effort", "minimal")
        kwargs.pop("temperature", None)
    else:
        if "max_completion_tokens" in kwargs:
            kwargs["max_tokens"] = kwargs.pop("max_completion_tokens")
        kwargs.pop("reasoning_effort", None)

    return client.chat.completions.create(**kwargs)


class AIService:
    """AI consistency check and writing assistant service using OpenAI API"""

    @staticmethod
    def chat_stream(
        db: Session,
        project_id: str,
        chapter_id: Optional[str],
        chapter_content: str,
        message: str,
        action: Optional[str] = None,
        temperature: Optional[float] = None,
        length: Optional[str] = None,
    ) -> Generator[str, None, None]:
        if not settings.OPENAI_API_KEY:
            yield "data: API 키가 설정되지 않았습니다.\n\n"
            yield "data: [DONE]\n\n"
            return

        try:
            try:
                UUID(str(project_id))
                valid_uuid = True
            except (ValueError, AttributeError):
                valid_uuid = False

            if valid_uuid:
                world_rules = db.query(WorldRule).filter(
                    WorldRule.project_id == project_id
                ).all()
            else:
                world_rules = []

            system_prompt = AIService._build_chat_system_prompt(
                world_rules=world_rules,
                chapter_content=chapter_content,
                db=db if valid_uuid else None,
                project_id=project_id if valid_uuid else None,
                scene_hint=message,
            )

            # Length settings for "continue" action
            length_config = {
                "short":  {"tokens": 400,  "guide": "1~2 문단(200자 내외) 분량으로 간결하게"},
                "medium": {"tokens": 800,  "guide": "3~4 문단(500자 내외) 분량으로"},
                "long":   {"tokens": 1500, "guide": "6~8 문단(1000자 이상) 분량으로 풍부하게"},
            }
            # Action-specific token limits (when not "continue")
            action_token_defaults = {
                "dialogue":        1000,
                "scene_description": 800,
                "tension":          900,
                "transition":       600,
                "inner_monologue":  700,
                "polish":           600,
                "expand":          1500,
                "shorten":          400,
                "style_feedback":   800,
            }

            if action == "continue":
                cfg = length_config.get(length or "medium")
                max_tokens = cfg["tokens"]
                length_guide = cfg["guide"]
            else:
                max_tokens = action_token_defaults.get(action, 800)
                length_guide = ""

            user_message = message
            if action:
                action_context = {
                    "continue": f"현재 글에 이어서 자연스럽게 다음 내용을 {length_guide} 작성해주세요. 기존 문체와 분위기를 유지하세요.",
                    "style_feedback": "현재 글의 문체를 분석하고, 강점과 개선할 점을 구체적으로 알려주세요.",
                    "dialogue": "현재 상황에서 자연스러운 캐릭터 대화 장면을 작성해주세요. 각 캐릭터의 말투와 성격을 반영하세요.",
                    "scene_description": "현재 장면의 배경, 공간, 감각적 분위기를 풍부하게 묘사해주세요.",
                    "tension": "현재 장면의 긴장감과 갈등을 고조시키는 내용을 이어 써주세요. 캐릭터의 충돌이나 위기감을 높여주세요.",
                    "transition": "현재 장면을 자연스럽게 마무리하고 다음 장면으로 전환하는 내용을 써주세요.",
                    "inner_monologue": "주인공의 내면 심리, 감정, 생각을 깊이 있게 묘사해주세요. 1인칭 시점으로 내면을 표현하세요.",
                    "polish": "다음 텍스트를 작가의 문체를 유지하면서 더 자연스럽고 매끄럽게 다듬어주세요.",
                    "expand": "다음 텍스트를 2-3배로 확장하여 묘사와 감정을 풍부하게 만들어주세요.",
                    "shorten": "다음 텍스트의 핵심만 남기고 간결하게 압축해주세요.",
                }
                if action in action_context:
                    user_message = f"[작업: {action_context[action]}]\n\n{message}"

            create_kwargs: dict = dict(
                model=MODEL,
                max_completion_tokens=max_tokens,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_message},
                ],
                stream=True,
            )
            stream = create_completion(**create_kwargs)
            for chunk in stream:
                text = chunk.choices[0].delta.content
                if text:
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
        if not settings.OPENAI_API_KEY:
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

            stream = create_completion(
                model=MODEL,
                max_completion_tokens=4000,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_message},
                ],
                stream=True,
            )
            for chunk in stream:
                text = chunk.choices[0].delta.content
                if text:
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
        if not settings.OPENAI_API_KEY:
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

            stream = create_completion(
                model=MODEL,
                max_completion_tokens=4000,
                messages=[{"role": "user", "content": prompt}],
                stream=True,
            )
            for chunk in stream:
                text = chunk.choices[0].delta.content
                if text:
                    yield f"data: {json.dumps({'text': text}, ensure_ascii=False)}\n\n"

            yield "data: [DONE]\n\n"

        except Exception as e:
            logger.error(f"World generation failed: {str(e)}")
            yield f"data: {json.dumps({'text': f'오류가 발생했습니다: {str(e)}'}, ensure_ascii=False)}\n\n"
            yield "data: [DONE]\n\n"

    @staticmethod
    def analyze_style(db: Session, project_id: str) -> dict:
        if not settings.OPENAI_API_KEY:
            return {"error": "API 키가 설정되지 않았습니다."}

        try:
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

            response = create_completion(
                model=MODEL,
                max_completion_tokens=500,
                messages=[{"role": "user", "content": prompt}],
            )

            response_text = response.choices[0].message.content
            json_start = response_text.find("{")
            json_end = response_text.rfind("}") + 1
            style_data = json.loads(response_text[json_start:json_end])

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
        if not settings.OPENAI_API_KEY:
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

            response = create_completion(
                model=MODEL,
                max_completion_tokens=1000,
                messages=[{"role": "user", "content": prompt}],
            )

            response_text = response.choices[0].message.content
            json_start = response_text.find("{")
            json_end = response_text.rfind("}") + 1
            analysis = json.loads(response_text[json_start:json_end])

            stored_data = {
                "source_title": source_title,
                "original_text": reference_text[:500],
                "analysis": analysis,
            }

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
        if not settings.OPENAI_API_KEY:
            return {"error": "API 키가 설정되지 않았습니다."}

        try:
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

            response = create_completion(
                model=MODEL,
                max_completion_tokens=1500,
                messages=[{"role": "user", "content": prompt}],
            )

            response_text = response.choices[0].message.content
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
        world_rules: list,
        chapter_content: str,
        db: Optional[Session] = None,
        project_id: Optional[str] = None,
        scene_hint: str = "",
    ) -> str:
        """시스템 프롬프트 구성.

        프롬프트 캐싱을 위해 '안정 프리픽스 → 가변 후미' 순서로 배치한다:
          1) 고정 지시문 + 작가 문체 + 레퍼런스 기법   (거의 안 변함 → 캐시 프리픽스)
          2) 설정집(Lorebook) 선택 주입 — 현재 씬에 등장하는 항목만  (가변)
          3) 현재 챕터 본문                                          (가변, 맨 뒤)
        설정집은 캐릭터/세계관 '전량 얕은 덤프' 대신 씬 관련 항목만 풀 디테일로 넣는다.
        """
        # ---- 1) 안정 프리픽스 ----
        parts = [
            "당신은 소설 작가를 돕는 AI 글쓰기 어시스턴트입니다.",
            "한국어로 대답하세요. 작가의 문체와 스타일을 존중하면서 도움을 제공하세요.",
            "이어쓰기를 할 때는 기존 문체, 시점, 분위기를 유지하세요.",
        ]

        style_rule = next((r for r in world_rules if r.category == "_ai_style"), None)
        if style_rule:
            try:
                style_data = json.loads(style_rule.rule_text)
                summary = style_data.get("summary", "")
                if summary:
                    parts.append(f"\n이 작가의 문체: {summary}. 동일한 스타일을 유지하세요.")
            except Exception:
                pass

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

        # ---- 2) 설정집 선택 주입 (Lorebook) ----
        lore_text = ""
        if db is not None and project_id:
            try:
                scene_text = (chapter_content or "") + "\n" + (scene_hint or "")
                lore = LorebookService.build_context(db, project_id, scene_text)
                lore_text = lore.get("text", "")
            except Exception as e:
                logger.warning(f"Lorebook injection skipped: {e}")

        if lore_text:
            parts.append("\n" + lore_text)
        else:
            # 폴백: 설정집이 비어있으면 최소한 인물 이름/역할이라도 (기존 동작 유지)
            characters = []
            if db is not None and project_id:
                try:
                    characters = db.query(Character).filter(
                        Character.project_id == project_id,
                        Character.deleted_at.is_(None),
                    ).all()
                except Exception:
                    characters = []
            if characters:
                char_info = []
                for c in characters:
                    info = f"- {c.name}"
                    profile = c.profile_json if isinstance(c.profile_json, dict) else {}
                    if profile.get("role"):
                        info += f" ({profile['role']})"
                    char_info.append(info)
                parts.append("\n등장인물:\n" + "\n".join(char_info))

        # ---- 3) 현재 챕터 본문 (가변, 맨 뒤) ----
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
        if not settings.OPENAI_API_KEY:
            return []

        try:
            prompt = AIService._build_consistency_check_prompt(
                chapter_content, characters, world_rules,
            )

            response = create_completion(
                model=MODEL,
                max_completion_tokens=2000,
                messages=[{"role": "user", "content": prompt}],
            )

            response_text = response.choices[0].message.content
            checks = AIService._parse_consistency_checks(response_text)

            chapter = db.query(Chapter).filter(Chapter.id == chapter_id).first()
            if not chapter:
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
        if not settings.OPENAI_API_KEY:
            return []

        try:
            prompt = AIService._build_entity_extraction_prompt(
                chapter_content, existing_entities,
            )

            response = create_completion(
                model=MODEL,
                max_completion_tokens=1500,
                messages=[{"role": "user", "content": prompt}],
            )

            response_text = response.choices[0].message.content
            return AIService._parse_extracted_entities(response_text)

        except Exception as e:
            logger.error(f"Entity extraction failed: {str(e)}")
            return []

    @staticmethod
    def _extract_text_from_json(content_json: dict, max_chars: int = 6000) -> str:
        parts: list[str] = []

        def traverse(node):
            if isinstance(node, dict):
                if "text" in node:
                    parts.append(node["text"])
                if "content" in node:
                    for child in node["content"]:
                        traverse(child)
                    if node.get("type") in ("paragraph", "heading", "blockquote"):
                        parts.append("\n")
            elif isinstance(node, list):
                for item in node:
                    traverse(item)

        traverse(content_json)
        return "".join(parts).strip()[:max_chars]

    @staticmethod
    def deep_check_chapter(db: Session, chapter_id: UUID, project_id: str) -> dict:
        if not settings.OPENAI_API_KEY:
            return {"error": "API 키가 설정되지 않았습니다"}

        chapter = db.query(Chapter).filter(Chapter.id == chapter_id).first()
        if not chapter:
            return {"error": "챕터를 찾을 수 없습니다"}

        chapter_text = AIService._extract_text_from_json(chapter.content_json or {})
        if not chapter_text.strip():
            return {"error": "챕터 내용이 없습니다"}

        characters = db.query(Character).filter(
            Character.project_id == project_id,
            Character.deleted_at.is_(None),
        ).all()
        char_profiles = []
        for c in characters:
            p = c.profile_json if isinstance(c.profile_json, dict) else {}
            pers = p.get("personality", {})
            char_profiles.append({
                "name": c.name,
                "aliases": c.aliases or "",
                "role": p.get("role", ""),
                "speech_style": pers.get("speech_style", ""),
                "traits": pers.get("traits", []),
                "weaknesses": pers.get("weaknesses", []),
            })

        prev_chapters = (
            db.query(Chapter)
            .filter(
                Chapter.branch_id == chapter.branch_id,
                Chapter.order_index < chapter.order_index,
                Chapter.deleted_at.is_(None),
            )
            .order_by(Chapter.order_index.desc())
            .limit(3)
            .all()
        )
        prev_ctx = "\n\n".join(
            f"[{pc.title}]\n{AIService._extract_text_from_json(pc.content_json or {}, 600)}"
            for pc in reversed(prev_chapters)
        ) or "없음 (첫 챕터)"

        style_rule = db.query(WorldRule).filter(
            WorldRule.project_id == project_id,
            WorldRule.category == "_ai_style",
        ).first()
        style_summary = ""
        if style_rule:
            try:
                style_summary = json.loads(style_rule.rule_text).get("summary", "")
            except Exception:
                pass

        prompt = f"""당신은 웹소설 심층 검증 전문가입니다.
아래 챕터를 세 가지 관점에서 분석하세요.

## 캐릭터 프로필
{json.dumps(char_profiles, ensure_ascii=False, indent=2)}

## 이전 챕터 내용 (플롯 맥락)
{prev_ctx}

## 확립된 문체 스타일
{style_summary or "미설정"}

## 분석 대상 챕터: [{chapter.title}]
{chapter_text[:4000]}

---
반드시 아래 JSON 형식으로만 응답하세요. 문제가 없으면 빈 배열 []을 사용하세요:
{{
  "voice_issues": [
    {{
      "character": "캐릭터 이름",
      "severity": "error|warning|info",
      "description": "말투·성격 불일치 설명",
      "snippet": "해당 대사 또는 행동 (원문 인용)"
    }}
  ],
  "plot_issues": [
    {{
      "severity": "error|warning|info",
      "description": "이전 챕터와 모순되는 내용 설명",
      "snippet": "해당 문장 (원문 인용)"
    }}
  ],
  "style_issues": [
    {{
      "severity": "warning|info",
      "description": "문체 일관성 문제 설명",
      "snippet": "해당 문장 (원문 인용)"
    }}
  ],
  "overall": "전반적인 평가 한 줄"
}}"""

        try:
            response = create_completion(
                model=MODEL,
                max_completion_tokens=2500,
                messages=[{"role": "user", "content": prompt}],
            )
            text = response.choices[0].message.content
            j_start = text.find("{")
            j_end = text.rfind("}") + 1
            result = json.loads(text[j_start:j_end])

            chapter_uuid = chapter.id
            proj_uuid = chapter.project_id
            for issue in result.get("voice_issues", []):
                db.add(AICheck(
                    chapter_id=chapter_uuid, project_id=proj_uuid,
                    check_type="voice_consistency",
                    severity=issue.get("severity", "warning"),
                    entity_type="character",
                    entity_name=issue.get("character"),
                    description=issue.get("description", ""),
                    context_snippet=issue.get("snippet", "")[:500],
                ))
            for issue in result.get("plot_issues", []):
                db.add(AICheck(
                    chapter_id=chapter_uuid, project_id=proj_uuid,
                    check_type="plot_continuity",
                    severity=issue.get("severity", "warning"),
                    description=issue.get("description", ""),
                    context_snippet=issue.get("snippet", "")[:500],
                ))
            for issue in result.get("style_issues", []):
                db.add(AICheck(
                    chapter_id=chapter_uuid, project_id=proj_uuid,
                    check_type="style_consistency",
                    severity=issue.get("severity", "info"),
                    description=issue.get("description", ""),
                    context_snippet=issue.get("snippet", "")[:500],
                ))
            db.commit()
            return result

        except Exception as e:
            logger.error(f"Deep check failed: {str(e)}")
            return {"error": str(e)}

    @staticmethod
    def generate_chapter_digest(db: Session, chapter_id: UUID, project_id: str) -> dict:
        if not settings.OPENAI_API_KEY:
            return {"error": "API 키가 설정되지 않았습니다"}

        chapter = db.query(Chapter).filter(Chapter.id == chapter_id).first()
        if not chapter:
            return {"error": "챕터를 찾을 수 없습니다"}

        chapter_text = AIService._extract_text_from_json(chapter.content_json or {})
        if not chapter_text.strip():
            return {"error": "챕터 내용이 없습니다"}

        prompt = f"""당신은 소설 편집자입니다. 아래 챕터를 분석해 JSON으로만 반환하세요.

## 챕터: [{chapter.title}]
{chapter_text[:5000]}

---
JSON 형식:
{{
  "summary": "챕터 전체를 2-3문장으로 요약",
  "characters": [
    {{
      "name": "캐릭터 이름",
      "actions": "이 챕터에서 한 주요 행동",
      "emotion": "감정 상태 (예: 분노, 슬픔, 결의)",
      "development": "캐릭터 변화나 발전 (없으면 null)"
    }}
  ],
  "plot_events": [
    "핵심 사건 1",
    "핵심 사건 2"
  ],
  "turning_point": "이 챕터의 가장 중요한 전환점 (없으면 null)"
}}"""

        try:
            response = create_completion(
                model=MODEL,
                max_completion_tokens=1500,
                messages=[{"role": "user", "content": prompt}],
            )
            text = response.choices[0].message.content
            j_start = text.find("{")
            j_end = text.rfind("}") + 1
            digest = json.loads(text[j_start:j_end])
            digest["chapter_id"] = str(chapter_id)
            digest["chapter_title"] = chapter.title
            digest["order_index"] = chapter.order_index

            key = f"digest_{str(chapter_id)}"
            existing = db.query(WorldRule).filter(
                WorldRule.project_id == project_id,
                WorldRule.category == "_chapter_digest",
                WorldRule.title == key,
            ).first()

            digest_json = json.dumps(digest, ensure_ascii=False)
            if existing:
                existing.rule_text = digest_json
                from datetime import datetime
                existing.updated_at = datetime.utcnow()
            else:
                db.add(WorldRule(
                    project_id=project_id,
                    category="_chapter_digest",
                    title=key,
                    rule_text=digest_json,
                ))
            db.commit()
            return digest

        except Exception as e:
            logger.error(f"Digest generation failed: {str(e)}")
            return {"error": str(e)}

    @staticmethod
    def get_progression(db: Session, project_id: str) -> list:
        rules = db.query(WorldRule).filter(
            WorldRule.project_id == project_id,
            WorldRule.category == "_chapter_digest",
            WorldRule.deleted_at.is_(None),
        ).all()

        digests = []
        for r in rules:
            try:
                d = json.loads(r.rule_text)
                digests.append(d)
            except Exception:
                continue
        return sorted(digests, key=lambda x: x.get("order_index", 0))

    @staticmethod
    def generate_arc_summary_stream(
        db: Session,
        project_id: str,
        focus: str = "both",
    ) -> Generator[str, None, None]:
        if not settings.OPENAI_API_KEY:
            yield "data: API 키가 설정되지 않았습니다.\n\n"
            yield "data: [DONE]\n\n"
            return

        digests = AIService.get_progression(db, project_id)
        if not digests:
            yield "data: 아직 생성된 챕터 다이제스트가 없습니다. 먼저 각 챕터의 '다이제스트 생성'을 실행하세요.\n\n"
            yield "data: [DONE]\n\n"
            return

        digest_text = json.dumps(digests, ensure_ascii=False, indent=2)

        if focus == "characters":
            instruction = "각 캐릭터가 챕터별로 어떻게 변화하고 성장했는지 캐릭터별로 서술하세요."
        elif focus == "plot":
            instruction = "챕터 순서대로 이야기의 핵심 흐름과 전환점을 서술하세요."
        else:
            instruction = "캐릭터의 변화와 플롯의 흐름을 통합하여 이야기 전체의 발전을 서술하세요."

        prompt = f"""당신은 소설 분석 전문가입니다.
아래 챕터별 다이제스트를 바탕으로 이야기의 진행을 분석하세요.

지침: {instruction}

## 챕터별 다이제스트
{digest_text[:8000]}

---
한국어로, 친절하고 통찰력 있게 작성하세요. 마크다운 헤딩(##)을 활용해 구조화하세요."""

        try:
            stream = create_completion(
                model=MODEL,
                max_completion_tokens=3000,
                messages=[{"role": "user", "content": prompt}],
                stream=True,
            )
            for chunk in stream:
                text = chunk.choices[0].delta.content
                if text:
                    yield f"data: {json.dumps({'text': text}, ensure_ascii=False)}\n\n"
            yield "data: [DONE]\n\n"
        except Exception as e:
            logger.error(f"Arc summary failed: {str(e)}")
            yield f"data: {json.dumps({'text': f'오류: {str(e)}'}, ensure_ascii=False)}\n\n"
            yield "data: [DONE]\n\n"

    @staticmethod
    def generate_beats(
        db: Session,
        chapter_id: UUID,
        project_id: str,
        count: int = 5,
        instruction: Optional[str] = None,
    ) -> dict:
        """챕터 내용/제목/씬메타를 바탕으로 비트(아웃라인 단위) 목록을 생성"""
        if not settings.OPENAI_API_KEY:
            return {"error": "API 키가 설정되지 않았습니다"}

        chapter = db.query(Chapter).filter(Chapter.id == chapter_id).first()
        if not chapter:
            return {"error": "챕터를 찾을 수 없습니다"}

        chapter_text = AIService._extract_text_from_json(chapter.content_json or {}, 4000)

        scene_meta = chapter.scene_meta if isinstance(chapter.scene_meta, dict) else {}
        scene_meta_str = ""
        if scene_meta:
            parts = []
            if scene_meta.get("pov"): parts.append(f"POV: {scene_meta['pov']}")
            if scene_meta.get("location"): parts.append(f"장소: {scene_meta['location']}")
            if scene_meta.get("time_setting"): parts.append(f"시간: {scene_meta['time_setting']}")
            if scene_meta.get("tone"): parts.append(f"톤: {scene_meta['tone']}")
            if parts:
                scene_meta_str = "## 씬 메타\n" + ", ".join(parts) + "\n\n"

        digest_rule = db.query(WorldRule).filter(
            WorldRule.project_id == project_id,
            WorldRule.category == "_chapter_digest",
            WorldRule.title == f"digest_{str(chapter_id)}",
        ).first()
        digest_summary = ""
        if digest_rule:
            try:
                d = json.loads(digest_rule.rule_text)
                if d.get("summary"):
                    digest_summary = f"## 챕터 다이제스트\n{d['summary']}\n\n"
            except Exception:
                pass

        characters = db.query(Character).filter(
            Character.project_id == project_id,
            Character.deleted_at.is_(None),
        ).all()
        char_lines = []
        for c in characters[:10]:
            p = c.profile_json if isinstance(c.profile_json, dict) else {}
            role = p.get("role", "")
            char_lines.append(f"- {c.name}{f' ({role})' if role else ''}")
        char_block = ("## 등장인물\n" + "\n".join(char_lines) + "\n\n") if char_lines else ""

        existing_block = ""
        if chapter_text.strip():
            existing_block = f"## 현재 챕터 내용 (초안 또는 일부)\n{chapter_text[:3000]}\n\n"

        instruction_block = f"## 추가 지시\n{instruction}\n\n" if instruction else ""

        prompt = f"""당신은 소설의 챕터를 비트(scene/beat) 단위로 쪼개는 플로터입니다.
챕터 [{chapter.title}]를 {count}개 안팎의 비트로 분해하세요. 각 비트는:
- 단일 장면 또는 의미 단위 (장소·시점 변화 또는 갈등 단계 기준)
- 30-100자 정도의 요약 (그 비트에서 무엇이 일어나는가)
- 적절한 분량 추정 (target_words)
- 이미 작성된 부분이라면 status는 "written", 미작성이면 "draft"

{char_block}{scene_meta_str}{digest_summary}{existing_block}{instruction_block}---
반드시 아래 JSON 형식으로만 응답하세요 (다른 텍스트 없이):
{{
  "beats": [
    {{
      "title": "비트 제목 (짧고 명료하게)",
      "summary": "이 비트에서 일어나는 일",
      "target_words": 500,
      "status": "draft"
    }}
  ]
}}"""

        try:
            response = create_completion(
                model=MODEL,
                max_completion_tokens=2500,
                messages=[{"role": "user", "content": prompt}],
            )
            text = response.choices[0].message.content
            j_start = text.find("{")
            j_end = text.rfind("}") + 1
            data = json.loads(text[j_start:j_end])
            raw_beats = data.get("beats", [])

            import uuid as _uuid
            beats = []
            for i, b in enumerate(raw_beats):
                beats.append({
                    "id": str(_uuid.uuid4()),
                    "title": (b.get("title") or f"비트 {i+1}")[:200],
                    "summary": b.get("summary") or "",
                    "target_words": b.get("target_words") if isinstance(b.get("target_words"), int) else None,
                    "status": b.get("status") if b.get("status") in ("draft", "written", "done") else "draft",
                    "order": i,
                })

            return {"beats": beats}

        except Exception as e:
            logger.error(f"Beat generation failed: {str(e)}")
            return {"error": f"비트 생성 중 오류가 발생했습니다: {str(e)}"}

    @staticmethod
    def _build_consistency_check_prompt(
        chapter_content: str,
        characters: List[dict],
        world_rules: List[dict],
    ) -> str:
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
        try:
            json_start = response_text.find("{")
            json_end = response_text.rfind("}") + 1
            data = json.loads(response_text[json_start:json_end])
            return data.get("checks", [])
        except Exception as e:
            logger.error(f"Failed to parse consistency checks: {str(e)}")
            return []

    @staticmethod
    def _parse_extracted_entities(response_text: str) -> List[dict]:
        try:
            json_start = response_text.find("{")
            json_end = response_text.rfind("}") + 1
            data = json.loads(response_text[json_start:json_end])
            return data.get("entities", [])
        except Exception as e:
            logger.error(f"Failed to parse entities: {str(e)}")
            return []
