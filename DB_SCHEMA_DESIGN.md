# PlotBranch Database Schema 설계 문서

> **작성일**: 2026-02-15
> **상태**: Phase 0 검토 중
> **기술 스택**: PostgreSQL 15+ + pgvector + Tiptap (JSON 저장)

---

## 📋 테이블 구조 개요

```
┌──────────────────────────────────────────┐
│          Users & Auth                    │
│  users, teams, team_members              │
└──────────────┬───────────────────────────┘
               │
┌──────────────┴───────────────────────────┐
│         Projects (작품)                  │
│  projects, branches, chapters            │
└──────────────┬───────────────────────────┘
               │
       ┌───────┴────────┐
       │                │
    ┌──▼──────────┐  ┌──▼──────────────┐
    │  Content    │  │  Entities       │
    │ snapshots   │  │ characters      │
    │             │  │ world_rules     │
    └─────────────┘  │ foreshadowing   │
                     │ entity_...      │
                     └─────────────────┘
                            │
                     ┌──────▼──────────┐
                     │   AI Tracking   │
                     │ ai_checks       │
                     │ ai_usage_log    │
                     └─────────────────┘
```

---

## 🎯 핵심 설계 결정

### 1. 콘텐츠 저장 방식: JSONB

```json
// Tiptap ProseMirror 구조로 저장
{
  "type": "doc",
  "content": [
    {
      "type": "paragraph",
      "content": [
        { "type": "text", "text": "제1장 시작" }
      ]
    },
    {
      "type": "paragraph",
      "attrs": { "class": "important-note" },
      "content": [...]
    }
  ]
}
```

**선택 이유**:
- ✅ Tiptap 네이티브 형식 (직렬화/역직렬화 오버헤드 없음)
- ✅ GIN 인덱스로 텍스트 검색 가능 (전문 검색)
- ✅ 유연한 커스텀 마크업 지원 (주석, 복선 태그, 캐릭터 명시 등)

**트레이드오프**:
- ❌ 행 크기 증가 가능 (대장편 원고는 문제 가능)
- 🔧 **대응**: 장기 계획으로 Chapter를 더 작은 단위로 분할 (Phase 2)

---

### 2. 벡터 임베딩 (pgvector)

```sql
embedding VECTOR(1536)  -- Claude Embeddings (3-small: 1536차원)
```

**사용 목적**:
- 캐릭터/세계관 설정 → 벡터화 → 원고 문장과 유사도 비교
- 예: 챕터 저장 시 "이 문장이 어떤 캐릭터와 관련있나?" 빠르게 검색

**선택 이유**:
- ✅ pgvector는 PostgreSQL 내장 (별도 서비스 불필요)
- ✅ HNSW, IVFFlat 인덱스 지원 (빠른 유사도 검색)
- ✅ Claude API 임베딩과 호환 (1536차원)

**마이그레이션 경로**:
- MVP: pgvector로 충분 (프로젝트당 ~500 벡터)
- Phase 2 확장: 필요시 Pinecone으로 마이그레이션

---

### 3. 브랜치 & 스냅샷 전략

#### 브랜치 구조
```
Main Branch (is_main=TRUE)
├─ 사이드 브랜치 1 (parent_branch_id=Main)
│  ├─ 사이드 브랜치 1-1
│  └─ 사이드 브랜치 1-2
└─ 사이드 브랜치 2
```

**설계 포인트**:
- 각 branch는 독립적인 `chapters` 세트 보유
- `parent_branch_id`로 트리 구조 표현
- 프로젝트당 메인 브랜치 정확히 1개 (UNIQUE 제약)

#### 스냅샷 자동 생성 트리거

| 이벤트 | 트리거 타입 | 설명 |
|--------|-----------|------|
| 챕터 저장 시 2,000자 초과 | `auto_wordcount` | 2,000자마다 자동 스냅샷 |
| 사건 태그 추가 | `auto_event_tag` | 주요 사건 지점 명시 저장 |
| 사용자 수동 저장 | `manual` | Ctrl+S 또는 "저장" 버튼 |
| 브랜치 생성 | `branch_point` | 분기점 자동 보존 |

**구현 방식** (Backend 로직):
```python
# FastAPI 엔드포인트에서
if chapter.word_count % 2000 == 0 and chapter.word_count > last_snapshot_wordcount:
    create_snapshot(chapter_id, 'auto_wordcount')
```

---

### 4. AI 체크 & 경고 시스템

#### ai_checks 테이블

```sql
check_type: 'character_consistency' | 'world_rule_violation' | 'timeline_conflict'
severity: 'info' | 'warning' | 'error'
```

**실행 시점**:
- 챕터 저장 시 Claude API 호출 → 설정과 비교
- 캐시: 동일 설정 내용이면 재검사 안 함 (비용 절감)

**저장 데이터**:
```json
{
  "check_type": "character_consistency",
  "entity_id": "uuid_of_character",
  "entity_name": "김서현",
  "description": "3장에서 눈 색이 '갈색'이었는데, 현재 문장에서 '파란색'으로 묘사됨",
  "context_snippet": "김서현의 파란 눈이 반짝였다...",
  "severity": "warning"
}
```

---

### 5. 엔티티 추적 (자동 감지)

#### entity_appearances 테이블

AI가 원고에서 인물/장소/아이템을 **자동 감지**해서 기록:

```sql
entity_type: 'character' | 'location' | 'item' | 'organization'
entity_id: NULL  -- 기존 캐릭터면 참조, 신규면 NULL
is_first_appearance: TRUE/FALSE
```

**사용 시나리오**:
- 챕터 저장 → AI: "김서현(캐릭터)" 감지 → entity_appearances 기록
- 신규 엔티티면 "이걸 캐릭터로 등록하시겠어요?" 사이드바 제안

---

### 6. 데이터 정규화 & 역정규화 전략

#### 역정규화: word_count 중복 저장

```sql
chapters.word_count        -- 각 챕터 단어 수
branches.word_count        -- 브랜치 전체 합계 (트리거로 자동 동기화)
projects.total_word_count  -- 프로젝트 메인 브랜치 합계
```

**이유**: 자주 읽는 데이터 (대시보드, UI) → 실시간 SUM() 쿼리 피함

#### 트리거로 일관성 유지

```sql
-- 챕터 UPDATE → branches 자동 업데이트
CREATE TRIGGER trg_update_branch_stats
```

---

### 7. 인덱싱 전략

#### 핵심 인덱스

| 테이블 | 컬럼 | 타입 | 이유 |
|--------|------|------|------|
| chapters | branch_id, order_index | B-tree | 브랜치 내 챕터 순서 조회 |
| chapters | plain_text | GIN (tsvector) | 전문 검색 (한글) |
| characters | project_id | B-tree | 프로젝트별 캐릭터 조회 |
| characters | embedding | IVFFlat | 벡터 유사도 검색 |
| ai_checks | chapter_id, resolved | B-tree | 해결되지 않은 경고 조회 |
| world_rules | embedding | IVFFlat | 규칙 유사도 검색 |

#### 조심스러운 인덱스 (성능 모니터링)

- `branch_merges.merged_chapter_ids` (UUID 배열): 머지 시 필요하지만 빈도 낮음 → 부분 인덱스 고려

---

### 8. 제약 조건 & 데이터 무결성

#### Unique Constraints

```sql
-- 프로젝트당 메인 브랜치 최대 1개
UNIQUE INDEX idx_branches_main_per_project
  ON branches(project_id) WHERE is_main = TRUE AND deleted_at IS NULL

-- 팀 내 멤버 중복 방지
UNIQUE ON team_members(team_id, user_id)

-- 프로젝트 접근 권한 중복 방지
UNIQUE ON project_access(project_id, user_id)
```

#### Foreign Keys

모든 FK는 `ON DELETE CASCADE` 또는 `ON DELETE SET NULL`:
- CASCADE: 프로젝트 삭제 → 모든 브랜치/챕터 삭제
- SET NULL: 캐릭터 삭제 → ai_checks의 entity_id = NULL

---

## 🔮 Phase별 추가 설계

### Phase 2: 복선 추적

```sql
CREATE TABLE foreshadowing (
  -- 이미 스키마에 포함됨
  status: 'pending' | 'resolved' | 'abandoned'
  resolved_chapter_id: 회수 지점의 챕터 ID
)
```

### Phase 3: 협업

```sql
CREATE TABLE teams, team_members, project_access
-- 이미 스키마에 포함됨
```

---

## 📊 마이그레이션 전략

### 스키마 버전 관리

```
migrations/
├── 001_initial_schema.sql      (Phase 0)
├── 002_add_ai_system.sql        (Phase 1)
├── 003_add_foreshadowing.sql    (Phase 2)
├── 004_add_collaboration.sql    (Phase 3)
└── 005_optimize_indexes.sql     (성능 최적화)
```

**마이그레이션 도구**: Alembic (Python) 또는 Migrate (Rust)

---

## ⚠️ 주의사항 & 향후 개선

### 현재 리스크

1. **JSONB 행 크기**: 30,000자 이상 원고 → 성능 저하 가능
   - 대응: Phase 2에서 chapters를 sections으로 분할

2. **벡터 차원**: 1536은 충분하지만, 더 큰 모델 사용 시 변경 필요
   - 대응: 마이그레이션 전에 pgvector 인덱스 재생성

3. **AI 비용**: 매 챕터마다 체크하면 OpenAI 비용 급증
   - 대응: 캐싱, 필터링, 사용자당 월 한도 설정

### 향후 최적화

| 항목 | 시기 | 설명 |
|------|------|------|
| 파티셔닝 | Phase 2 | chapters 테이블을 project_id로 파티셔닝 |
| 읽기 복제본 | Phase 3 | 주요 쿼리용 읽기 전용 복제본 |
| 전문 검색 개선 | Phase 2 | 한글 형태소 분석기 (Mecab) 도입 |
| 증분 벡터 업데이트 | Phase 2 | 전체 재계산 대신 변경분만 업데이트 |

---

## 🚀 배포 & 초기화

### 로컬 개발 환경

```bash
# PostgreSQL 시작
docker run --name plotbranch-db -e POSTGRES_PASSWORD=dev \
  -p 5432:5432 -d postgres:15

# 스키마 적용
psql -h localhost -U postgres -d postgres < db_schema.sql

# pgvector 확장 확인
psql -h localhost -U postgres -c "CREATE EXTENSION vector;"
```

### 프로덕션 배포 (Railway/Fly.io)

```bash
# 1. PostgreSQL 클러스터 생성 (managed service)
# 2. 마이그레이션 실행
# 3. 읽기 복제본 구성 (선택)
```

---

*스키마 검토 및 피드백 환영합니다.*
