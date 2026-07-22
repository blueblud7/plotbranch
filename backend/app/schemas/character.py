"""
Character Pydantic schemas
"""

from datetime import datetime
from typing import Any, Dict, List, Optional
from uuid import UUID

from pydantic import BaseModel, Field


class CharacterAppearance(BaseModel):
    """외모 정보"""

    age: Optional[str] = Field(None, description="나이 (예: '20대 초반', '약 18세')")
    gender: Optional[str] = Field(None, description="성별")
    height: Optional[str] = Field(None, description="키 (예: '170cm', '큰 편')")
    weight: Optional[str] = Field(None, description="체형/몸무게 (예: '마른 편', '80kg')")
    hair: Optional[str] = Field(None, description="머리카락 (색상, 길이, 스타일)")
    eyes: Optional[str] = Field(None, description="눈 (색상, 모양 등)")
    face: Optional[str] = Field(None, description="얼굴 특징")
    body: Optional[str] = Field(None, description="체형 특징")
    clothing_style: Optional[str] = Field(None, description="복장 스타일")
    special_marks: Optional[str] = Field(None, description="특이사항 (흉터, 문신, 점 등)")


class CharacterPersonality(BaseModel):
    """성격 정보"""

    traits: List[str] = Field(default_factory=list, description="성격 특성 (예: ['외향적', '낙천적'])")
    strengths: List[str] = Field(default_factory=list, description="장점")
    weaknesses: List[str] = Field(default_factory=list, description="단점/결점")
    values: Optional[str] = Field(None, description="가치관/신념")
    fears: Optional[str] = Field(None, description="두려움/약점")
    desires: Optional[str] = Field(None, description="욕망/목표/동기")
    speech_style: Optional[str] = Field(None, description="말투/말버릇")


class CharacterBackground(BaseModel):
    """배경/설정 정보"""

    backstory: Optional[str] = Field(None, description="과거 이야기")
    occupation: Optional[str] = Field(None, description="직업/역할/직위")
    birthplace: Optional[str] = Field(None, description="출신지/고향")
    family: Optional[str] = Field(None, description="가족 관계")
    skills: List[str] = Field(default_factory=list, description="능력/기술")
    secrets: Optional[str] = Field(None, description="비밀/숨겨진 사실")


class ArcMilestone(BaseModel):
    """캐릭터 서사의 한 단계(변화 지점)"""

    stage: str = Field(..., description="단계 이름 (예: '거절', '각성', '희생')")
    chapter_hint: Optional[str] = Field(None, description="예상/실제 챕터 위치 (예: '3-5화')")
    change: Optional[str] = Field(None, description="이 단계에서 일어나는 내적/외적 변화")


class CharacterArc(BaseModel):
    """캐릭터 서사(아크) 골격 — 목표 → 시련 → 변화"""

    goal: Optional[str] = Field(None, description="외적 목표 (want)")
    need: Optional[str] = Field(None, description="내적 필요 (need)")
    flaw: Optional[str] = Field(None, description="극복해야 할 결함")
    milestones: List[ArcMilestone] = Field(default_factory=list, description="변화 단계들")
    resolution: Optional[str] = Field(None, description="서사의 종착/해소")


class CharacterProfile(BaseModel):
    """캐릭터 전체 프로필"""

    appearance: CharacterAppearance = Field(default_factory=CharacterAppearance)
    personality: CharacterPersonality = Field(default_factory=CharacterPersonality)
    background: CharacterBackground = Field(default_factory=CharacterBackground)
    role: Optional[str] = Field(None, description="작품 내 역할 (예: '주인공', '조력자', '빌런')")
    notes: Optional[str] = Field(None, description="작가 메모/기타")
    image_url: Optional[str] = Field(None, description="AI 생성 캐릭터 이미지 URL")
    arc: Optional[CharacterArc] = Field(None, description="캐릭터 서사 골격")
    extra: Dict[str, Any] = Field(default_factory=dict, description="추가 자유 입력")


class CharacterCreate(BaseModel):
    """Character creation schema"""

    project_id: UUID
    name: str = Field(..., min_length=1, max_length=255)
    aliases: Optional[str] = Field(None, description="별명/다른 이름 (쉼표 구분)")
    profile: CharacterProfile = Field(default_factory=CharacterProfile)


class CharacterResponse(BaseModel):
    """Character response schema"""

    id: UUID
    project_id: UUID
    name: str
    aliases: Optional[str]
    profile: CharacterProfile
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

    @classmethod
    def from_orm_with_profile(cls, obj):
        """profile_json → CharacterProfile 변환"""
        profile_data = obj.profile_json or {}
        return cls(
            id=obj.id,
            project_id=obj.project_id,
            name=obj.name,
            aliases=obj.aliases,
            profile=CharacterProfile(**profile_data),
            created_at=obj.created_at,
            updated_at=obj.updated_at,
        )


class CharacterUpdate(BaseModel):
    """Character update schema"""

    name: Optional[str] = Field(None, min_length=1, max_length=255)
    aliases: Optional[str] = None
    profile: Optional[CharacterProfile] = None

    class Config:
        from_attributes = True


class CharacterListResponse(BaseModel):
    """Character list response (요약)"""

    id: UUID
    project_id: UUID
    name: str
    aliases: Optional[str]
    role: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True
