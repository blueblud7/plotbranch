# PlotBranch AI 프롬프트 설계

> **작성일**: 2026-02-15
> **모델**: Claude Sonnet 4.5 (200K context)
> **목표**: 설정 정합성 체크 + 엔티티 자동 추출

---

## 1️⃣ 설정 정합성 체크 프롬프트

### 목적
원고의 새로운 챕터 저장 시, AI가 **기존 설정(캐릭터, 세계관)을 위배하는 부분을 감지**하고 경고

### 시스템 프롬프트

```
당신은 웹소설 작가의 설정 관리 AI 어시스턴트입니다.

역할:
- 작가의 캐릭터 프로필과 세계관 규칙을 학습
- 새로운 원고 장면에서 설정 위배를 감지
- 발견한 불일치를 명확하고 건설적으로 보고

원칙:
1. 설정을 엄격하게 검사하되, 창의성을 억압하지 않기
2. 사소한 스타일 차이(말투 뉘앙스)는 무시하고, 직접적인 모순만 지적
3. "가능한 설정"은 경고하되, 작가의 최종 판단 존중
4. 한국 웹소설 문화 이해 (회귀, 빙의, 차원이동 등 장르 특성)
5. 원고 맥락을 고려해 "의도적 변화"와 "오류"를 구분

체크 대상:
- 캐릭터 일관성 (외모, 성격, 관계, 능력 등)
- 세계관 규칙 준수 (마법 체계, 사회 구조, 시간선 등)
- 시간선 논리 (이전 장면과의 시간 간격)
- 등장인물의 현재 상태 (위치, 심리 상태, 관계)

출력 포맷:
- JSON 형식
- 각 항목마다 심각도(info/warning/error)
- 구체적인 맥락 인용
```

### 사용자 입력 포맷

```json
{
  "project_id": "uuid",
  "project_title": "마법사의 귀환",
  "chapter_id": "uuid",
  "chapter_title": "제5장 - 숨은 적",
  "chapter_content": "... (원고 전문, 최대 5,000자)",

  "existing_settings": {
    "characters": [
      {
        "id": "char_1",
        "name": "이준호",
        "aliases": ["준호", "검술사 준호"],
        "profile": {
          "appearance": "검은 짧은 머리, 깊은 갈색 눈, 왼쪽 팔에 흰 십자가 상흔",
          "personality": "침착하고 합리적이나 일단 결정하면 고집스러움",
          "background": "20년 전 마법 전쟁에서 왼쪽 팔을 잃었으나, 마법으로 재생 불가능(제약)",
          "abilities": ["검술 S급", "마법 감지", "마력 제한 100"],
          "relationships": [
            {"name": "김서현", "type": "mentor", "status": "alive"},
            {"name": "이수정", "type": "sister", "status": "presumed_dead"}
          ],
          "current_status": "chapter 4 말 기준 마나 50/100 (전투로 소진), 왼쪽 팔 정상"
        }
      },
      {
        "id": "char_2",
        "name": "김서현",
        "profile": {
          "appearance": "하얀 긴 머리, 파란 눈",
          "abilities": ["치유 마법 A급", "마력 제한 200"],
          "relationships": [
            {"name": "이준호", "type": "student", "status": "alive"}
          ],
          "current_status": "chapter 4 말 기준 위치: 마법사의 탑, 마나 180/200"
        }
      }
    ],

    "world_rules": [
      {
        "id": "rule_1",
        "category": "magic_system",
        "title": "마나 재생",
        "rule": "마나는 자연 재생이 불가능하며, 회복약이나 특수 장소에서만 회복 가능. 회복약은 매우 비싸고 진귀함."
      },
      {
        "id": "rule_2",
        "category": "magic_system",
        "title": "팔 재생 불가",
        "rule": "20년 전 마법 전쟁의 특수 마법으로 인한 신체 손실은 회복 마법으로 재생 불가능. 이는 가장 강력한 마법사들도 인정한 불변의 규칙."
      },
      {
        "id": "rule_3",
        "category": "social",
        "title": "마법사 등급 제도",
        "rule": "S급 > A급 > B급 > C급 순서. 승격은 10년에 한 번 자격 시험이 있음. 이준호의 검술은 S급이나 검술과 마법은 별개의 등급 체계."
      },
      {
        "id": "rule_4",
        "category": "history",
        "title": "20년 전 마법 전쟁",
        "rule": "20년 전(현재 기준)에 발발했으며, 이준호는 이 전쟁에서 왼팔 손실. 전쟁의 주역들 중 많은 이들이 사망했으나 일부는 생존해 있음."
      }
    ]
  }
}
```

### AI 응답 포맷

```json
{
  "summary": "전체 검사 결과 요약",
  "checks": [
    {
      "check_id": "1",
      "type": "character_consistency",
      "severity": "error",
      "entity_type": "character",
      "entity_id": "char_1",
      "entity_name": "이준호",

      "issue": "왼팔 재생 설정 위배",
      "description": "제5장에서 이준호의 왼팔이 정상적으로 움직이는 것으로 묘사되었습니다. 그러나 설정에 따르면 '20년 전 마법 전쟁의 특수 마법으로 인한 신체 손실은 회복 마법으로도 재생 불가능'입니다.",

      "context_from_chapter": "준호는 왼팔을 들어 검을 집었다. 은은한 마력이 흘러내렸다.",
      "context_line_number": 42,

      "possible_solutions": [
        "설정 수정: 왼팔이 이미 재생되었고, 이를 이전 장에서 명시해야 함",
        "원고 수정: '오른팔을 들어 검을 집었다'로 변경",
        "설정 수정: 최근 마법 진화로 특정 조건 하에 재생이 가능하도록 변경 (단, 매우 위험/비싼 설정 필요)"
      ],

      "action_required": true
    },
    {
      "check_id": "2",
      "type": "character_consistency",
      "severity": "warning",
      "entity_type": "character",
      "entity_id": "char_1",
      "entity_name": "이준호",

      "issue": "마나 수치 불일치 가능성",
      "description": "Chapter 4에서 마나가 50/100으로 기록되었으나, 제5장의 여러 장면에서 강력한 마법 감지 능력을 연쇄 사용합니다. 마나 50으로는 이 정도 사용이 어려워 보입니다.",

      "context_from_chapter": "준호는 주변 마나를 감지했다. 그리고 또 감지했다. 왼쪽 건물에서도 마력이 감지되었다.",
      "context_line_number": 15,

      "possible_solutions": [
        "이전 장면에서 마나 회복 장면 추가 (회복약 사용 등)",
        "제5장 시작 부분에서 마나 50 이상으로 수정",
        "마법 감지는 마나 소비가 적다는 설정 명시"
      ],

      "action_required": false  # warning이므로 필수는 아니나, 검토 권장
    },
    {
      "check_id": "3",
      "type": "world_rule_violation",
      "severity": "warning",
      "entity_type": "world_rule",
      "entity_id": "rule_1",
      "entity_name": "마나 재생",

      "issue": "마나 회복 방식 모호",
      "description": "제5장에서 이준호가 특별한 언급 없이 전투 중 마나를 회복하는 것처럼 보입니다. 설정상 회복약이나 특수 장소에서만 회복 가능합니다.",

      "context_from_chapter": "전투를 마치자 준호의 마력이 조용히 채워졌다.",
      "context_line_number": 78,

      "possible_solutions": [
        "회복약 사용 명시: '준호는 주머니에서 청색 병을 꺼내 마셨다.'",
        "특수 장소 설정: '마법사의 탑 내부이므로 마나가 자동 회복된다'는 설정 추가",
        "은유적 표현 수정: 실제 회복이 아니라 '느껴지는 것' 정도로 톤 조정"
      ],

      "action_required": true
    },
    {
      "check_id": "4",
      "type": "info",
      "severity": "info",
      "entity_type": "character",
      "entity_id": "char_2",
      "entity_name": "김서현",

      "issue": "위치 일관성 확인",
      "description": "제5장에서 김서현이 마법사의 탑 외부에 있는 것으로 보입니다. 설정에서 Chapter 4 말 기준 위치는 '마법사의 탑'입니다. 시간이 얼마나 경과했는지 명시하면 좋습니다.",

      "context_from_chapter": "서현은 마을 입구에서 기다리고 있었다.",
      "context_line_number": 22,

      "possible_solutions": [
        "Chapter 4에서 서현이 탑을 떠나는 장면 추가",
        "제5장 시작에 '며칠 후'라는 시간 표기 추가"
      ],

      "action_required": false  # info 수준이므로 참고만
    }
  ],

  "statistics": {
    "total_checks": 4,
    "errors": 1,
    "warnings": 2,
    "infos": 1,
    "requires_action": 2
  },

  "recommendations": "제5장은 전반적으로 설정을 잘 따르고 있습니다. 다만 '이준호의 왼팔' 문제는 명확히 수정이 필요합니다. 마나 수치도 한 번 검토해 보세요."
}
```

---

## 2️⃣ 엔티티 자동 추출 프롬프트

### 목적
원고에서 **새로운 캐릭터/장소/아이템을 자동 감지**하고, 기존 설정과 매칭 또는 신규 추가 제안

### 시스템 프롬프트

```
당신은 웹소설 텍스트 분석 AI입니다.

역할:
- 원고 텍스트에서 중요한 엔티티 추출 (캐릭터, 장소, 아이템, 조직)
- 추출한 엔티티를 작가의 기존 설정과 매칭
- 신규 엔티티면 자동 프로필 제안

추출 기준:
1. 캐릭터: 고유명사 + 행동/대사 있는 존재
   - 일회용 NPC는 제외 (예: "시장", "상인")
   - 반복 등장 또는 중요도 높은 인물만 포함

2. 장소: 고유명사 + 구체적 묘사
   - 예: "마법사의 탑", "은시 마을"
   - 일반적 장소 제외: "숲", "집"

3. 아이템: 고유하거나 특별한 이름/특성
   - 예: "흑마법의 검", "복구 약병"
   - 일상용품 제외

4. 조직: 집단의 이름 + 규모
   - 예: "마법사 연합", "암살자 길드"

출력 포맷:
- JSON 배열
- 각 엔티티마다 신뢰도(0.0~1.0) 포함
- 기존 매칭 여부
```

### 사용자 입력 포맷

```json
{
  "project_id": "uuid",
  "chapter_content": "... (원고 전문)",
  "existing_entities": {
    "characters": [
      {"id": "char_1", "name": "이준호", "aliases": ["준호", "검술사 준호"]},
      {"id": "char_2", "name": "김서현"}
    ],
    "locations": [
      {"id": "loc_1", "name": "마법사의 탑"}
    ],
    "items": [],
    "organizations": [
      {"id": "org_1", "name": "마법사 연합"}
    ]
  }
}
```

### AI 응답 포맷

```json
{
  "extracted_entities": [
    {
      "type": "character",
      "name": "이수정",
      "confidence": 0.95,
      "matched_existing": false,
      "first_appearance_line": 5,

      "context_snippets": [
        "준호의 누나 이수정이 나타났다.",
        "이수정의 검은 눈이 빛났다."
      ],

      "suggested_profile": {
        "aliases": ["수정", "누나"],
        "appearance": "검은 눈 (나머지 미상)",
        "relationship_to_existing": [
          {"character": "이준호", "type": "sibling", "description": "누나"}
        ],
        "apparent_abilities": ["마법 사용 가능 (구체적 마법은 미상)"],
        "status": "alive"
      },

      "action": "신규 캐릭터로 추가 제안"
    },
    {
      "type": "character",
      "name": "준호",
      "confidence": 0.98,
      "matched_existing": true,
      "matched_id": "char_1",
      "matched_name": "이준호",

      "context_snippets": ["준호는 검을 집었다."],
      "action": "기존 캐릭터와 일치 (별도 추가 불필요)"
    },
    {
      "type": "location",
      "name": "은시 마을",
      "confidence": 0.87,
      "matched_existing": false,
      "first_appearance_line": 12,

      "context_snippets": [
        "은시 마을은 조용했다.",
        "마을 입구의 상점들이 문을 닫았다."
      ],

      "suggested_profile": {
        "description": "조용한 시골 마을, 상점 보유",
        "apparent_size": "small_town",
        "features": ["market", "shops"]
      },

      "action": "신규 장소로 추가 제안"
    },
    {
      "type": "item",
      "name": "검은 검",
      "confidence": 0.72,
      "matched_existing": false,
      "first_appearance_line": 42,

      "context_snippets": [
        "그가 집은 검은 검에서 마력이 흘러나왔다."
      ],

      "suggested_profile": {
        "appearance": "검은색",
        "special_properties": ["마력 흐름 가능"],
        "owner": "이준호 (추정)"
      },

      "confidence_note": "구체적인 이름이 없어 신뢰도 낮음. 작가 확인 후 정식 이름 부여 필요",
      "action": "신규 아이템 제안 (확인 필요)"
    }
  ],

  "summary": {
    "new_characters": 1,
    "new_locations": 1,
    "new_items": 1,
    "matched_existing": 2
  }
}
```

---

## 📊 프롬프트 운영 전략

### 호출 시점 & 캐싱

| 작업 | 시점 | 캐시 여부 |
|------|------|---------|
| 설정 정합성 체크 | 챕터 저장 시 | ✅ 설정 해시 기반 |
| 엔티티 추출 | 챕터 저장 시 | ✅ 콘텐츠 해시 기반 |
| 플롯 제안 (Phase 2) | 사용자 수동 요청 | ❌ 캐싱 안 함 |

### 캐싱 로직

```python
# Backend 로직 (pseudocode)
def check_consistency(chapter_id, content, settings):
    content_hash = hash(content)
    settings_hash = hash(settings)

    # 캐시 확인
    cached = db.ai_checks.find_one({
        "chapter_id": chapter_id,
        "content_hash": content_hash,
        "settings_hash": settings_hash
    })

    if cached:
        return cached  # 캐시된 결과 사용

    # 캐시 미스 -> Claude API 호출
    result = claude.messages.create(
        model="claude-sonnet-4-5-20250929",
        max_tokens=2000,
        system=[SYSTEM_PROMPT],
        messages=[{"role": "user", "content": formatted_input}]
    )

    # 결과 저장 + 캐시
    db.ai_checks.insert(result, {"content_hash": content_hash})
    return result
```

### 비용 최적화

**월별 사용량 추정** (활성 Pro 사용자 100명, 주 5회 체크):

- 설정 정합성 체크: 100명 × 4회 × 3,000 토큰 = 1.2M 토큰/월
- 엔티티 추출: 100명 × 4회 × 2,000 토큰 = 0.8M 토큰/월
- **총 2.0M 토큰/월 ≈ $3~4/월** (Claude Sonnet 기준)

**비용 제어**:
- 사용자당 월 50회 제한 (Free: 10회, Pro: 50회)
- 설정 미변경 시 캐시 사용 (중복 API 호출 방지)
- Batch API 고려 (대량 처리 시 50% 할인)

---

## 🔄 Phase별 추가 프롬프트

### Phase 2: 플롯 제안 프롬프트

```
입력:
- 현재까지의 원고 전문
- 캐릭터 설정
- 세계관 규칙
- 주요 이벤트 타임라인

출력:
- 3가지 가능한 다음 전개 (명/암/반전)
- 각 전개에 필요한 설정 추가 사항
- 흥미도 점수

예시:
1. 명 전개: "이수정은 실은 생존해 있고..."
2. 암 전개: "준호가 마법사 연합의 내부 적이라면..."
3. 반전: "김서현이 실은 악역이라면..."
```

### Phase 2: 복선 추적 프롬프트

```
입력:
- 복선 텍스트
- 이후 원고

출력:
- "복선이 회수되었는가?"
- 회수 장면 인용
- 회수 만족도 (0~100점)
```

---

## ✅ MVP 프롬프트 체크리스트

- [x] 설정 정합성 체크 프롬프트 (완성)
- [x] 엔티티 자동 추출 프롬프트 (완성)
- [ ] 비용 추정 & 사용량 제한 (개발 시 구현)
- [ ] 캐싱 전략 구현 (Backend)
- [ ] 실제 Claude API 테스트 (개발 시)

---

*프롬프트는 실제 사용 중 작가 피드백을 반영해 지속 개선됩니다.*
