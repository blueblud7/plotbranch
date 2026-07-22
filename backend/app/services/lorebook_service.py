"""
Lorebook Service — SillyTavern의 World Info(설정집) 방식 컨텍스트 주입.

기존의 '전량 얕은 덤프' 대신, 현재 씬에 실제로 등장하는 캐릭터/세계관만
풀 디테일로 골라 주입한다. always-on 항목(핵심 인물 등)은 항상 포함.

원리:
  - 각 항목(캐릭터/세계관 규칙)에 키워드(트리거)와 always_on 플래그를 부여
  - 생성 시점의 씬 텍스트를 스캔 → 키워드가 등장하면 해당 항목을 주입
  - 토큰(문자) 예산 안에서 always-on → 매칭 순으로 채움

저장: 별도 테이블 없이 WorldRule 내부 카테고리 `_lorebook`(title=`config`)에
항목별 오버라이드({entities: {id: {always_on, keywords, enabled}}})만 저장.
항목 본문은 Character/WorldRule 원본에서 매번 렌더링한다(중복 저장 회피).
"""

import json
import logging
from datetime import datetime
from typing import Optional

from sqlalchemy.orm import Session

from app.models.character import Character
from app.models.world_rule import WorldRule

logger = logging.getLogger(__name__)

CAT_LOREBOOK = "_lorebook"
CORE_ROLES = ("주인공", "주연", "주요", "메인")
# 문자 수 기준 대략 예산 (한국어 ~1.5자/토큰 가정, 넉넉히)
DEFAULT_BUDGET_CHARS = 3500


class LorebookService:
    # ------------------------------------------------------------------ #
    # config 저장소 (프로젝트당 단일 blob)
    # ------------------------------------------------------------------ #
    @staticmethod
    def get_config(db: Session, project_id: str) -> dict:
        rule = db.query(WorldRule).filter(
            WorldRule.project_id == project_id,
            WorldRule.category == CAT_LOREBOOK,
            WorldRule.title == "config",
            WorldRule.deleted_at.is_(None),
        ).first()
        if not rule:
            return {"entities": {}}
        try:
            data = json.loads(rule.rule_text)
            data.setdefault("entities", {})
            return data
        except Exception:
            return {"entities": {}}

    @staticmethod
    def save_config(db: Session, project_id: str, entities: dict) -> dict:
        clean = {}
        for eid, cfg in (entities or {}).items():
            if not isinstance(cfg, dict):
                continue
            kw = cfg.get("keywords")
            clean[str(eid)] = {
                "always_on": bool(cfg.get("always_on")) if cfg.get("always_on") is not None else None,
                "keywords": [str(k).strip() for k in kw if str(k).strip()] if isinstance(kw, list) else None,
                "enabled": False if cfg.get("enabled") is False else True,
            }
        data = {"entities": clean}
        payload = json.dumps(data, ensure_ascii=False)
        rule = db.query(WorldRule).filter(
            WorldRule.project_id == project_id,
            WorldRule.category == CAT_LOREBOOK,
            WorldRule.title == "config",
        ).first()
        if rule:
            rule.rule_text = payload
            rule.deleted_at = None
            rule.updated_at = datetime.utcnow()
        else:
            db.add(WorldRule(project_id=project_id, category=CAT_LOREBOOK, title="config", rule_text=payload))
        db.commit()
        return data

    # ------------------------------------------------------------------ #
    # 항목 렌더링 (원본 → 주입 텍스트)
    # ------------------------------------------------------------------ #
    @staticmethod
    def _render_character(c: Character) -> str:
        p = c.profile_json if isinstance(c.profile_json, dict) else {}
        lines = [f"■ {c.name}" + (f" ({p['role']})" if p.get("role") else "")]
        appearance = p.get("appearance") or {}
        if isinstance(appearance, dict):
            appr = ", ".join(
                f"{v}" for k, v in appearance.items()
                if v and k in ("age", "gender", "hair", "eyes", "special_marks")
            )
            if appr:
                lines.append(f"  외모: {appr}")
        pers = p.get("personality") or {}
        if isinstance(pers, dict):
            traits = pers.get("traits") or []
            bits = []
            if traits:
                bits.append("성격: " + ", ".join(traits[:4]))
            if pers.get("desires"):
                bits.append(f"동기: {pers['desires']}")
            if pers.get("speech_style"):
                bits.append(f"말투: {pers['speech_style']}")
            if bits:
                lines.append("  " + " / ".join(bits))
        bg = p.get("background") or {}
        if isinstance(bg, dict):
            if bg.get("occupation"):
                lines.append(f"  직업: {bg['occupation']}")
            if bg.get("secrets"):
                lines.append(f"  비밀: {bg['secrets']}")
        arc = p.get("arc") or {}
        if isinstance(arc, dict) and (arc.get("goal") or arc.get("flaw")):
            arc_bits = []
            if arc.get("goal"):
                arc_bits.append(f"목표: {arc['goal']}")
            if arc.get("flaw"):
                arc_bits.append(f"결함: {arc['flaw']}")
            lines.append("  서사: " + " / ".join(arc_bits))
        return "\n".join(lines)

    @staticmethod
    def _render_rule(r: WorldRule) -> str:
        title = r.title or r.category
        return f"■ [{r.category}] {title}: {r.rule_text}"

    # ------------------------------------------------------------------ #
    # 후보 항목 수집 (config 오버라이드 병합)
    # ------------------------------------------------------------------ #
    @staticmethod
    def _collect_entries(db: Session, project_id: str) -> list:
        config = LorebookService.get_config(db, project_id).get("entities", {})
        entries = []

        characters = db.query(Character).filter(
            Character.project_id == project_id,
            Character.deleted_at.is_(None),
        ).all()
        for c in characters:
            cfg = config.get(str(c.id), {})
            if cfg.get("enabled") is False:
                continue
            p = c.profile_json if isinstance(c.profile_json, dict) else {}
            role = p.get("role") or ""
            aliases = [a.strip() for a in (c.aliases or "").split(",") if a.strip()]
            default_kw = [c.name] + aliases
            keywords = cfg.get("keywords") if cfg.get("keywords") else default_kw
            always = cfg.get("always_on")
            if always is None:
                always = role in CORE_ROLES
            entries.append({
                "id": str(c.id), "kind": "character", "name": c.name,
                "role": role, "keywords": keywords, "always_on": bool(always),
                "text": LorebookService._render_character(c),
                "using_default_kw": not bool(cfg.get("keywords")),
            })

        rules = db.query(WorldRule).filter(
            WorldRule.project_id == project_id,
            WorldRule.deleted_at.is_(None),
        ).all()
        for r in rules:
            if (r.category or "").startswith("_"):  # 내부 카테고리 제외
                continue
            cfg = config.get(str(r.id), {})
            if cfg.get("enabled") is False:
                continue
            default_kw = [r.title] if r.title else []
            keywords = cfg.get("keywords") if cfg.get("keywords") else default_kw
            always = cfg.get("always_on")
            if always is None:
                always = False
            entries.append({
                "id": str(r.id), "kind": "world_rule", "name": r.title or r.category,
                "role": r.category, "keywords": keywords, "always_on": bool(always),
                "text": LorebookService._render_rule(r),
                "using_default_kw": not bool(cfg.get("keywords")),
            })
        return entries

    # ------------------------------------------------------------------ #
    # 핵심: 씬 텍스트로 관련 항목 선택
    # ------------------------------------------------------------------ #
    @staticmethod
    def select(db: Session, project_id: str, scene_text: str, budget_chars: int = DEFAULT_BUDGET_CHARS) -> dict:
        entries = LorebookService._collect_entries(db, project_id)
        scene_lower = (scene_text or "").lower()

        for e in entries:
            matched_kw = [kw for kw in e["keywords"] if kw and kw.lower() in scene_lower]
            e["matched_keywords"] = matched_kw
            e["triggered"] = e["always_on"] or bool(matched_kw)

        # always-on 먼저, 그 다음 키워드 매칭 (예산 소진까지)
        ordered = [e for e in entries if e["always_on"]] + \
                  [e for e in entries if not e["always_on"] and e["matched_keywords"]]

        included, skipped, used = [], [], 0
        for e in ordered:
            cost = len(e["text"]) + 1
            if used + cost > budget_chars and included:
                skipped.append(e)
                continue
            included.append(e)
            used += cost

        # 예산 때문에 빠진 트리거 항목
        for e in entries:
            if e["triggered"] and e not in included and e not in skipped:
                skipped.append(e)

        return {"included": included, "skipped": skipped, "used_chars": used, "all": entries}

    @staticmethod
    def build_context(db: Session, project_id: str, scene_text: str, budget_chars: int = DEFAULT_BUDGET_CHARS) -> dict:
        """프롬프트에 삽입할 설정집 블록 텍스트를 만든다."""
        result = LorebookService.select(db, project_id, scene_text, budget_chars)
        included = result["included"]
        if not included:
            return {"text": "", "included_names": [], "used_chars": 0}

        chars = [e for e in included if e["kind"] == "character"]
        rules = [e for e in included if e["kind"] == "world_rule"]
        blocks = []
        if chars:
            blocks.append("## 관련 등장인물\n" + "\n".join(e["text"] for e in chars))
        if rules:
            blocks.append("## 관련 세계관 설정\n" + "\n".join(e["text"] for e in rules))
        return {
            "text": "\n\n".join(blocks),
            "included_names": [e["name"] for e in included],
            "used_chars": result["used_chars"],
        }

    @staticmethod
    def preview(db: Session, project_id: str, scene_text: str, budget_chars: int = DEFAULT_BUDGET_CHARS) -> dict:
        """UI 테스트용: 어떤 항목이 트리거/포함/제외되는지 요약."""
        result = LorebookService.select(db, project_id, scene_text, budget_chars)

        def summ(e):
            return {
                "id": e["id"], "kind": e["kind"], "name": e["name"],
                "always_on": e["always_on"], "matched_keywords": e["matched_keywords"],
                "chars": len(e["text"]),
            }

        return {
            "included": [summ(e) for e in result["included"]],
            "skipped": [summ(e) for e in result["skipped"]],
            "used_chars": result["used_chars"],
            "budget_chars": budget_chars,
        }

    @staticmethod
    def list_entries(db: Session, project_id: str) -> dict:
        """설정집 UI용 전체 항목 + 현재 설정(키워드/always_on/enabled)."""
        config = LorebookService.get_config(db, project_id).get("entities", {})
        entries = LorebookService._collect_entries(db, project_id)
        out = []
        for e in entries:
            cfg = config.get(e["id"], {})
            out.append({
                "id": e["id"], "kind": e["kind"], "name": e["name"], "role": e["role"],
                "always_on": e["always_on"],
                "keywords": e["keywords"],
                "using_default_kw": e["using_default_kw"],
                "enabled": cfg.get("enabled", True) is not False,
                "preview": e["text"][:160],
            })
        return {"entries": out}
