"""
Story Guardian Service

작가가 스토리라인을 무너뜨리지 않도록 보조하는 시스템.
4개 모듈로 구성:
  A. 스토리 계획 (Story Plan)      — 프로젝트 단위 '계획된 전개'의 기준선
  B. 이탈 감지 (Deviation Guard)   — 작성 챕터 vs 계획 비트 대조
  C. 캐릭터 서사 가디언            — 아크 골격 생성 + 미등장/모순/정체 진단
  D. 복선 추적 (Foreshadow Ledger) — 심은 떡밥과 회수 여부 대장

별도 테이블 없이 기존 WorldRule의 내부 카테고리(_story_plan, _foreshadow)와
Character.profile_json.arc, AICheck(check_type='plot_deviation') 를 재활용한다.
"""

import json
import logging
import uuid as _uuid
from datetime import datetime
from typing import Optional
from uuid import UUID

from sqlalchemy.orm import Session

from app.config import settings
from app.models.ai_check import AICheck
from app.models.chapter import Chapter
from app.models.character import Character
from app.models.world_rule import WorldRule
from app.services.ai_service import AIService, MODEL, client

logger = logging.getLogger(__name__)

# 내부(밑줄) 카테고리 — 세계관 목록에는 노출되지 않는 시스템 데이터
CAT_STORY_PLAN = "_story_plan"
CAT_FORESHADOW = "_foreshadow"


def _new_id() -> str:
    return str(_uuid.uuid4())


def _parse_json_block(text: str) -> dict:
    """LLM 응답에서 첫 번째 JSON 오브젝트를 추출·파싱."""
    if not text:
        raise ValueError("빈 응답")
    j_start = text.find("{")
    j_end = text.rfind("}") + 1
    return json.loads(text[j_start:j_end])


class StoryGuardianService:
    """스토리 일관성·서사 보조 시스템"""

    # ------------------------------------------------------------------ #
    # 내부 JSON 블롭 저장소 (프로젝트당 단일 WorldRule)
    # ------------------------------------------------------------------ #
    @staticmethod
    def _read_blob(db: Session, project_id: str, category: str, key: str, default_key: str) -> dict:
        rule = db.query(WorldRule).filter(
            WorldRule.project_id == project_id,
            WorldRule.category == category,
            WorldRule.title == key,
            WorldRule.deleted_at.is_(None),
        ).first()
        if not rule:
            return {default_key: []}
        try:
            data = json.loads(rule.rule_text)
            if default_key not in data:
                data[default_key] = []
            return data
        except Exception:
            return {default_key: []}

    @staticmethod
    def _write_blob(db: Session, project_id: str, category: str, key: str, data: dict) -> None:
        rule = db.query(WorldRule).filter(
            WorldRule.project_id == project_id,
            WorldRule.category == category,
            WorldRule.title == key,
        ).first()
        payload = json.dumps(data, ensure_ascii=False)
        if rule:
            rule.rule_text = payload
            rule.deleted_at = None
            rule.updated_at = datetime.utcnow()
        else:
            db.add(WorldRule(
                project_id=project_id,
                category=category,
                title=key,
                rule_text=payload,
            ))
        db.commit()

    # ================================================================== #
    # 공통 컨텍스트 헬퍼
    # ================================================================== #
    @staticmethod
    def _character_lines(db: Session, project_id: str, limit: int = 12) -> str:
        chars = db.query(Character).filter(
            Character.project_id == project_id,
            Character.deleted_at.is_(None),
        ).all()
        lines = []
        for c in chars[:limit]:
            p = c.profile_json if isinstance(c.profile_json, dict) else {}
            role = p.get("role") or ""
            desires = (p.get("personality") or {}).get("desires") if isinstance(p.get("personality"), dict) else None
            extra = f" — 목표: {desires}" if desires else ""
            lines.append(f"- {c.name}{f' ({role})' if role else ''}{extra}")
        return "\n".join(lines)

    @staticmethod
    def _digest_context(db: Session, project_id: str, max_chars: int = 6000) -> str:
        digests = AIService.get_progression(db, project_id)
        if not digests:
            return ""
        return json.dumps(digests, ensure_ascii=False, indent=1)[:max_chars]

    # ================================================================== #
    # A. 스토리 계획 (Story Plan)
    # ================================================================== #
    @staticmethod
    def get_story_plan(db: Session, project_id: str) -> dict:
        data = StoryGuardianService._read_blob(db, project_id, CAT_STORY_PLAN, "plan", "beats")
        data["beats"] = sorted(data.get("beats", []), key=lambda b: b.get("order", 0))
        return data

    @staticmethod
    def save_story_plan(db: Session, project_id: str, beats: list) -> dict:
        normalized = []
        for i, b in enumerate(beats):
            normalized.append({
                "id": b.get("id") or _new_id(),
                "act": b.get("act") or "",
                "title": (b.get("title") or f"비트 {i+1}")[:200],
                "summary": b.get("summary") or "",
                "intent": b.get("intent") or "",
                "character_goals": b.get("character_goals") or "",
                "chapter_hint": b.get("chapter_hint") or "",
                "status": b.get("status") if b.get("status") in ("planned", "in_progress", "written", "done") else "planned",
                "order": i,
            })
        data = {"beats": normalized}
        StoryGuardianService._write_blob(db, project_id, CAT_STORY_PLAN, "plan", data)
        return data

    @staticmethod
    def generate_story_plan(
        db: Session,
        project_id: str,
        count: int = 8,
        instruction: Optional[str] = None,
        premise: Optional[str] = None,
    ) -> dict:
        """프로젝트 전제 + 등장인물 + 기존 진행을 바탕으로 매크로 비트(전체 줄거리 뼈대) 생성."""
        if not settings.OPENAI_API_KEY:
            return {"error": "API 키가 설정되지 않았습니다"}

        char_block = StoryGuardianService._character_lines(db, project_id)
        char_block = f"## 등장인물\n{char_block}\n\n" if char_block else ""

        digest_ctx = StoryGuardianService._digest_context(db, project_id, 3000)
        digest_block = f"## 지금까지 실제 전개 (다이제스트)\n{digest_ctx}\n\n" if digest_ctx else ""

        premise_block = f"## 작품 전제/시놉시스\n{premise}\n\n" if premise else ""
        instruction_block = f"## 추가 지시\n{instruction}\n\n" if instruction else ""

        prompt = f"""당신은 장편 소설의 구조를 설계하는 스토리 아키텍트입니다.
아래 정보를 바탕으로 이야기 전체를 관통하는 매크로 비트(전체 줄거리 뼈대)를 {count}개 안팎으로 설계하세요.
각 비트는 '실제로 무엇을 쓸지'가 아니라 '무엇이 일어나야 하는가(계획)'입니다.

{premise_block}{char_block}{digest_block}{instruction_block}각 비트에 포함할 것:
- act: 구조상 위치 (예: 발단/전개/위기/절정/결말 중 하나)
- title: 짧은 비트 제목
- summary: 이 구간에서 계획상 일어나야 하는 일
- intent: 작가 의도 (이 비트가 이야기에 왜 필요한가)
- character_goals: 이 구간에서 주요 캐릭터들의 목표/변화
- chapter_hint: 예상 챕터 범위 (예: "1-3화")

---
반드시 아래 JSON 형식으로만 응답하세요 (다른 텍스트 없이):
{{
  "beats": [
    {{
      "act": "발단",
      "title": "...",
      "summary": "...",
      "intent": "...",
      "character_goals": "...",
      "chapter_hint": "1-3화"
    }}
  ]
}}"""

        try:
            response = client.chat.completions.create(
                model=MODEL,
                max_completion_tokens=3000,
                messages=[{"role": "user", "content": prompt}],
            )
            data = _parse_json_block(response.choices[0].message.content)
            raw = data.get("beats", [])
            beats = []
            for i, b in enumerate(raw):
                beats.append({
                    "id": _new_id(),
                    "act": b.get("act") or "",
                    "title": (b.get("title") or f"비트 {i+1}")[:200],
                    "summary": b.get("summary") or "",
                    "intent": b.get("intent") or "",
                    "character_goals": b.get("character_goals") or "",
                    "chapter_hint": b.get("chapter_hint") or "",
                    "status": "planned",
                    "order": i,
                })
            return {"beats": beats}
        except Exception as e:
            logger.error(f"Story plan generation failed: {str(e)}")
            return {"error": f"스토리 계획 생성 중 오류가 발생했습니다: {str(e)}"}

    # ================================================================== #
    # B. 이탈 감지 (Deviation Guard)
    # ================================================================== #
    @staticmethod
    def detect_deviation(db: Session, chapter_id: UUID, project_id: str) -> dict:
        """작성된 챕터 내용을 스토리 계획과 대조해 이탈 지점을 찾는다."""
        if not settings.OPENAI_API_KEY:
            return {"error": "API 키가 설정되지 않았습니다"}

        chapter = db.query(Chapter).filter(Chapter.id == chapter_id).first()
        if not chapter:
            return {"error": "챕터를 찾을 수 없습니다"}

        chapter_text = AIService._extract_text_from_json(chapter.content_json or {})
        if not chapter_text.strip():
            return {"error": "챕터 내용이 없습니다. 먼저 본문을 작성하세요."}

        plan = StoryGuardianService.get_story_plan(db, project_id)
        beats = plan.get("beats", [])
        if not beats:
            return {"error": "스토리 계획이 없습니다. 먼저 '스토리 계획'을 생성하세요."}

        plan_text = json.dumps(
            [{"title": b["title"], "act": b.get("act", ""), "summary": b.get("summary", ""),
              "intent": b.get("intent", ""), "chapter_hint": b.get("chapter_hint", "")} for b in beats],
            ensure_ascii=False, indent=1,
        )

        prompt = f"""당신은 소설의 스토리 일관성을 지키는 편집자입니다.
작가가 세워둔 '계획된 전개(비트)'와 실제로 작성한 챕터를 대조해, 계획에서 벗어난 지점을 찾아내세요.
사소한 표현 차이가 아니라 '스토리라인이 무너질 수 있는' 실질적 이탈에 집중하세요.
(예: 계획과 반대되는 캐릭터 선택, 건너뛴 핵심 사건, 계획에 없던 큰 전개, 설정 모순)

## 계획된 비트들
{plan_text}

## 실제 작성된 챕터: [{chapter.title}]
{chapter_text[:5000]}

---
반드시 아래 JSON 형식으로만 응답하세요:
{{
  "matched_beat": "이 챕터가 대응하는 계획 비트 제목 (없으면 null)",
  "aligned": true,
  "deviations": [
    {{
      "severity": "warning",
      "planned": "계획상 이렇게 되어야 함",
      "actual": "실제로는 이렇게 됨",
      "impact": "이 이탈이 이후 스토리에 미칠 영향",
      "suggestion": "계획을 수정하거나 본문을 고치는 방향 제안"
    }}
  ]
}}
severity는 info | warning | error 중 하나. 이탈이 없으면 deviations는 빈 배열, aligned는 true."""

        try:
            response = client.chat.completions.create(
                model=MODEL,
                max_completion_tokens=2000,
                messages=[{"role": "user", "content": prompt}],
            )
            data = _parse_json_block(response.choices[0].message.content)
            deviations = data.get("deviations") or []
            matched = data.get("matched_beat")
            aligned = bool(data.get("aligned")) and len(deviations) == 0

            # 기존 plot_deviation 체크는 정리 후 재생성 (이 챕터에 한해)
            db.query(AICheck).filter(
                AICheck.chapter_id == chapter_id,
                AICheck.check_type == "plot_deviation",
                AICheck.resolved.is_(False),
            ).delete()

            saved = []
            for d in deviations:
                sev = d.get("severity") if d.get("severity") in ("info", "warning", "error") else "warning"
                desc_parts = []
                if d.get("planned"):
                    desc_parts.append(f"계획: {d['planned']}")
                if d.get("actual"):
                    desc_parts.append(f"실제: {d['actual']}")
                if d.get("impact"):
                    desc_parts.append(f"영향: {d['impact']}")
                if d.get("suggestion"):
                    desc_parts.append(f"제안: {d['suggestion']}")
                description = "\n".join(desc_parts) or "스토리 계획에서 이탈이 감지되었습니다."
                check = AICheck(
                    chapter_id=chapter_id,
                    project_id=project_id,
                    check_type="plot_deviation",
                    severity=sev,
                    entity_type="story_plan",
                    entity_name=matched or None,
                    description=description,
                )
                db.add(check)
                saved.append({
                    "severity": sev,
                    "planned": d.get("planned"),
                    "actual": d.get("actual"),
                    "impact": d.get("impact"),
                    "suggestion": d.get("suggestion"),
                })
            db.commit()

            return {
                "matched_beat": matched,
                "aligned": aligned,
                "deviations": saved,
            }
        except Exception as e:
            db.rollback()
            logger.error(f"Deviation detection failed: {str(e)}")
            return {"error": f"이탈 감지 중 오류가 발생했습니다: {str(e)}"}

    # ================================================================== #
    # C. 캐릭터 서사 가디언
    # ================================================================== #
    @staticmethod
    def generate_character_arc(
        db: Session,
        character_id: UUID,
        project_id: str,
        instruction: Optional[str] = None,
    ) -> dict:
        """캐릭터 프로필 + 실제 전개를 바탕으로 서사(아크) 골격을 채운다."""
        if not settings.OPENAI_API_KEY:
            return {"error": "API 키가 설정되지 않았습니다"}

        character = db.query(Character).filter(Character.id == character_id).first()
        if not character:
            return {"error": "캐릭터를 찾을 수 없습니다"}

        profile = character.profile_json if isinstance(character.profile_json, dict) else {}
        profile_str = json.dumps(profile, ensure_ascii=False)[:2500]

        digest_ctx = StoryGuardianService._digest_context(db, project_id, 3000)
        digest_block = f"## 지금까지의 전개 (다이제스트)\n{digest_ctx}\n\n" if digest_ctx else ""
        instruction_block = f"## 추가 지시\n{instruction}\n\n" if instruction else ""

        prompt = f"""당신은 캐릭터 서사 설계 전문가입니다.
캐릭터 [{character.name}]의 서사(아크)를 설계하세요. 서사는 '목표 → 결함/시련 → 변화 → 해소'의 흐름입니다.

## 캐릭터 프로필
{profile_str}

{digest_block}{instruction_block}---
반드시 아래 JSON 형식으로만 응답하세요:
{{
  "goal": "외적 목표 (이 인물이 원하는 것, want)",
  "need": "내적 필요 (진짜 필요한 것, need — want와 다를수록 좋음)",
  "flaw": "극복해야 할 결함",
  "milestones": [
    {{"stage": "단계 이름", "chapter_hint": "예상 위치 (예: 3-5화)", "change": "이 단계의 변화"}}
  ],
  "resolution": "서사의 종착점 (이 인물이 어떻게 변하는가)"
}}"""

        try:
            response = client.chat.completions.create(
                model=MODEL,
                max_completion_tokens=1800,
                messages=[{"role": "user", "content": prompt}],
            )
            data = _parse_json_block(response.choices[0].message.content)
            milestones = []
            for m in (data.get("milestones") or []):
                if not isinstance(m, dict):
                    continue
                milestones.append({
                    "stage": (m.get("stage") or "")[:120],
                    "chapter_hint": m.get("chapter_hint") or None,
                    "change": m.get("change") or None,
                })
            arc = {
                "goal": data.get("goal") or None,
                "need": data.get("need") or None,
                "flaw": data.get("flaw") or None,
                "milestones": milestones,
                "resolution": data.get("resolution") or None,
            }

            # profile_json.arc 에 병합 저장
            profile["arc"] = arc
            character.profile_json = profile
            character.updated_at = datetime.utcnow()
            db.commit()

            return {"arc": arc}
        except Exception as e:
            db.rollback()
            logger.error(f"Character arc generation failed: {str(e)}")
            return {"error": f"캐릭터 서사 생성 중 오류가 발생했습니다: {str(e)}"}

    @staticmethod
    def diagnose_characters(db: Session, project_id: str) -> dict:
        """
        캐릭터별 서사 건강 진단.
        - 코드 기반: n챕터 미등장 (다이제스트의 등장 여부로 계산)
        - AI 기반: 성격 모순 / 성장 정체 (선택적, 다이제스트가 있을 때만)
        """
        characters = db.query(Character).filter(
            Character.project_id == project_id,
            Character.deleted_at.is_(None),
        ).all()
        if not characters:
            return {"diagnostics": []}

        digests = AIService.get_progression(db, project_id)
        total_chapters = len(digests)
        latest_order = max((d.get("order_index", 0) for d in digests), default=0)

        # 캐릭터별 마지막 등장 order_index 계산
        last_seen: dict = {}
        appear_count: dict = {}
        for d in digests:
            order = d.get("order_index", 0)
            for c in (d.get("characters") or []):
                name = (c.get("name") or "").strip()
                if not name:
                    continue
                appear_count[name] = appear_count.get(name, 0) + 1
                if order >= last_seen.get(name, -1):
                    last_seen[name] = order

        diagnostics = []
        for ch in characters:
            profile = ch.profile_json if isinstance(ch.profile_json, dict) else {}
            role = profile.get("role") or ""
            has_arc = bool(profile.get("arc"))
            aliases = [a.strip() for a in (ch.aliases or "").split(",") if a.strip()]
            names_to_match = [ch.name] + aliases

            seen_order = max((last_seen.get(n, -1) for n in names_to_match), default=-1)
            count = sum(appear_count.get(n, 0) for n in names_to_match)

            issues = []
            if total_chapters > 0:
                if seen_order < 0:
                    issues.append({
                        "type": "absent",
                        "severity": "info",
                        "message": "아직 어떤 챕터 다이제스트에도 등장하지 않았습니다.",
                    })
                else:
                    gap = latest_order - seen_order
                    # 주요 인물이 3챕터 이상 미등장이면 경고
                    threshold = 3 if role in ("주인공", "주연", "주요") else 5
                    if gap >= threshold:
                        issues.append({
                            "type": "missing",
                            "severity": "warning" if role in ("주인공", "주연", "주요") else "info",
                            "message": f"{gap}개 챕터째 등장이 없습니다 (마지막 등장 이후).",
                        })
            if not has_arc:
                issues.append({
                    "type": "no_arc",
                    "severity": "info",
                    "message": "서사(아크)가 아직 설계되지 않았습니다. 'AI 서사 생성'으로 채울 수 있습니다.",
                })

            diagnostics.append({
                "character_id": str(ch.id),
                "name": ch.name,
                "role": role,
                "appearances": count,
                "last_seen_order": seen_order if seen_order >= 0 else None,
                "has_arc": has_arc,
                "issues": issues,
            })

        return {
            "diagnostics": diagnostics,
            "total_chapters": total_chapters,
        }

    # ================================================================== #
    # D. 복선 추적 (Foreshadow Ledger)
    # ================================================================== #
    @staticmethod
    def get_foreshadows(db: Session, project_id: str) -> dict:
        return StoryGuardianService._read_blob(db, project_id, CAT_FORESHADOW, "ledger", "items")

    @staticmethod
    def save_foreshadows(db: Session, project_id: str, items: list) -> dict:
        normalized = []
        for it in items:
            normalized.append({
                "id": it.get("id") or _new_id(),
                "label": (it.get("label") or "무제 복선")[:200],
                "setup": it.get("setup") or "",
                "setup_chapter": it.get("setup_chapter") or "",
                "payoff": it.get("payoff") or "",
                "payoff_chapter": it.get("payoff_chapter") or "",
                "status": it.get("status") if it.get("status") in ("planted", "paid", "abandoned") else "planted",
                "importance": it.get("importance") if it.get("importance") in ("high", "medium", "low") else "medium",
                "notes": it.get("notes") or "",
            })
        data = {"items": normalized}
        StoryGuardianService._write_blob(db, project_id, CAT_FORESHADOW, "ledger", data)
        return data

    @staticmethod
    def scan_foreshadows(db: Session, project_id: str) -> dict:
        """실제 전개(다이제스트)를 훑어 심어진 복선/떡밥 후보를 추출한다 (기존 대장에 추가 제안)."""
        if not settings.OPENAI_API_KEY:
            return {"error": "API 키가 설정되지 않았습니다"}

        digest_ctx = StoryGuardianService._digest_context(db, project_id, 6000)
        if not digest_ctx:
            return {"error": "분석할 챕터 다이제스트가 없습니다. 먼저 다이제스트를 생성하세요."}

        existing = StoryGuardianService.get_foreshadows(db, project_id).get("items", [])
        existing_labels = ", ".join(it.get("label", "") for it in existing) or "(없음)"

        prompt = f"""당신은 웹소설 복선(떡밥)을 관리하는 편집자입니다.
아래 챕터별 전개를 읽고, '나중에 회수되어야 할 복선/떡밥/미해결 요소'를 찾아내세요.
(예: 의미심장하게 등장한 사물, 떡밥성 대사, 밝혀지지 않은 정체/비밀, 예고된 사건)

## 이미 대장에 기록된 복선 (중복 제외)
{existing_labels}

## 챕터별 전개
{digest_ctx}

---
반드시 아래 JSON 형식으로만 응답하세요:
{{
  "items": [
    {{
      "label": "복선 이름 (짧게)",
      "setup": "어디서 어떻게 심어졌는가",
      "setup_chapter": "심어진 챕터 (알면)",
      "importance": "high | medium | low",
      "status": "planted"
    }}
  ]
}}"""

        try:
            response = client.chat.completions.create(
                model=MODEL,
                max_completion_tokens=2000,
                messages=[{"role": "user", "content": prompt}],
            )
            data = _parse_json_block(response.choices[0].message.content)
            suggestions = []
            for it in (data.get("items") or []):
                if not isinstance(it, dict) or not it.get("label"):
                    continue
                suggestions.append({
                    "id": _new_id(),
                    "label": it.get("label")[:200],
                    "setup": it.get("setup") or "",
                    "setup_chapter": it.get("setup_chapter") or "",
                    "payoff": "",
                    "payoff_chapter": "",
                    "status": "planted",
                    "importance": it.get("importance") if it.get("importance") in ("high", "medium", "low") else "medium",
                    "notes": "",
                })
            return {"suggestions": suggestions}
        except Exception as e:
            logger.error(f"Foreshadow scan failed: {str(e)}")
            return {"error": f"복선 스캔 중 오류가 발생했습니다: {str(e)}"}
