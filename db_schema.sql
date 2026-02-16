-- PlotBranch Database Schema
-- PostgreSQL 15+
-- Created: 2026-02-15

-- Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "vector";

-- ============================================================================
-- 1. 사용자 & 인증
-- ============================================================================

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email VARCHAR(255) UNIQUE NOT NULL,
  name VARCHAR(255) NOT NULL,
  plan VARCHAR(50) NOT NULL DEFAULT 'free', -- 'free' | 'pro' | 'studio'
  stripe_customer_id VARCHAR(255) UNIQUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at TIMESTAMP
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_plan ON users(plan);


-- ============================================================================
-- 2. 프로젝트 (작품)
-- ============================================================================

CREATE TABLE projects (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  genre VARCHAR(100), -- '판타지' | '로맨스' | '무협' | '일상' 등
  status VARCHAR(50) NOT NULL DEFAULT 'draft', -- 'draft' | 'writing' | 'completed'

  -- 통계
  total_word_count INT DEFAULT 0,
  chapter_count INT DEFAULT 0,

  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at TIMESTAMP
);

CREATE INDEX idx_projects_user_id ON projects(user_id);
CREATE INDEX idx_projects_status ON projects(status);


-- ============================================================================
-- 3. 브랜치
-- ============================================================================

CREATE TABLE branches (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  parent_branch_id UUID REFERENCES branches(id) ON DELETE SET NULL,

  is_main BOOLEAN NOT NULL DEFAULT FALSE,
  -- is_main=TRUE인 브랜치는 project당 정확히 1개만 존재

  word_count INT DEFAULT 0,
  chapter_count INT DEFAULT 0,

  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at TIMESTAMP
);

CREATE INDEX idx_branches_project_id ON branches(project_id);
CREATE INDEX idx_branches_parent_branch_id ON branches(parent_branch_id);
CREATE UNIQUE INDEX idx_branches_main_per_project ON branches(project_id)
  WHERE is_main = TRUE AND deleted_at IS NULL;


-- ============================================================================
-- 4. 챕터 (에피소드)
-- ============================================================================

CREATE TABLE chapters (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  branch_id UUID NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,

  title VARCHAR(255) NOT NULL,
  order_index INT NOT NULL, -- 브랜치 내에서의 순서

  -- 콘텐츠 저장 (JSON 형식: Tiptap ProseMirror 구조)
  content_json JSONB NOT NULL DEFAULT '{"type":"doc","content":[]}',
  plain_text TEXT, -- 전문 검색용 역정규화 필드
  word_count INT DEFAULT 0,

  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at TIMESTAMP
);

CREATE INDEX idx_chapters_branch_id ON chapters(branch_id);
CREATE INDEX idx_chapters_project_id ON chapters(project_id);
CREATE INDEX idx_chapters_order ON chapters(branch_id, order_index);
CREATE INDEX idx_chapters_plain_text ON chapters USING GIN(to_tsvector('korean', plain_text));


-- ============================================================================
-- 5. 스냅샷 (자동/수동 저장점)
-- ============================================================================

CREATE TABLE snapshots (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  chapter_id UUID NOT NULL REFERENCES chapters(id) ON DELETE CASCADE,
  branch_id UUID NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,

  trigger_type VARCHAR(50) NOT NULL,
  -- 'auto_wordcount' (2,000자 마다) | 'auto_event_tag' (사건 태그) |
  -- 'manual' (사용자 수동) | 'branch_point' (브랜치 생성 시점)

  content_json JSONB NOT NULL, -- 스냅샷 시점의 전체 챕터 content
  word_count INT,
  metadata JSONB DEFAULT '{}', -- 추가 정보 (예: auto_wordcount면 횟수 기록)

  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_snapshots_chapter_id ON snapshots(chapter_id);
CREATE INDEX idx_snapshots_branch_id ON snapshots(branch_id);
CREATE INDEX idx_snapshots_trigger_type ON snapshots(trigger_type);


-- ============================================================================
-- 6. 캐릭터 (엔티티)
-- ============================================================================

CREATE TABLE characters (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,

  name VARCHAR(255) NOT NULL,
  aliases VARCHAR(1024), -- 다른 이름들 (쉼표 구분)

  profile_json JSONB NOT NULL DEFAULT '{}',
  -- {
  --   "appearance": "...",
  --   "personality": "...",
  --   "background": "...",
  --   "abilities": ["..."],
  --   "relationships": [{"name": "...", "type": "...", "description": "..."}],
  --   "voice_style": "..."
  -- }

  embedding VECTOR(1536), -- Claude Embeddings (3-small 기준)

  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at TIMESTAMP
);

CREATE INDEX idx_characters_project_id ON characters(project_id);
CREATE INDEX idx_characters_embedding ON characters USING ivfflat(embedding vector_cosine_ops);


-- ============================================================================
-- 7. 세계관 규칙
-- ============================================================================

CREATE TABLE world_rules (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,

  category VARCHAR(50) NOT NULL,
  -- 'magic_system' | 'geography' | 'history' | 'social' | 'technology' | 'other'

  title VARCHAR(255),
  rule_text TEXT NOT NULL, -- 규칙 내용

  embedding VECTOR(1536), -- 벡터 검색용

  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at TIMESTAMP
);

CREATE INDEX idx_world_rules_project_id ON world_rules(project_id);
CREATE INDEX idx_world_rules_category ON world_rules(category);
CREATE INDEX idx_world_rules_embedding ON world_rules USING ivfflat(embedding vector_cosine_ops);


-- ============================================================================
-- 8. AI 경고 & 정합성 체크 결과
-- ============================================================================

CREATE TABLE ai_checks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  chapter_id UUID NOT NULL REFERENCES chapters(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,

  check_type VARCHAR(50) NOT NULL,
  -- 'character_consistency' | 'world_rule_violation' | 'timeline_conflict' | 'entity_mismatch'

  severity VARCHAR(20) NOT NULL DEFAULT 'info',
  -- 'info' | 'warning' | 'error'

  entity_type VARCHAR(50), -- 'character' | 'world_rule' | 'timeline' | 'entity'
  entity_id UUID, -- 해당 엔티티 ID (characters.id 등)
  entity_name VARCHAR(255), -- 해당 엔티티 이름 (빠른 참조)

  description TEXT NOT NULL, -- 경고 메시지
  context_snippet TEXT, -- 원고에서의 인용 (최대 500자)
  context_span JSONB, -- { "start": line_num, "end": line_num } 형태

  resolved BOOLEAN DEFAULT FALSE,
  resolved_at TIMESTAMP,

  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_ai_checks_chapter_id ON ai_checks(chapter_id);
CREATE INDEX idx_ai_checks_project_id ON ai_checks(project_id);
CREATE INDEX idx_ai_checks_severity ON ai_checks(severity);
CREATE INDEX idx_ai_checks_resolved ON ai_checks(resolved);


-- ============================================================================
-- 9. 엔티티 등장 추적
-- ============================================================================

CREATE TABLE entity_appearances (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  chapter_id UUID NOT NULL REFERENCES chapters(id) ON DELETE CASCADE,

  entity_type VARCHAR(50) NOT NULL,
  -- 'character' | 'location' | 'item' | 'organization'

  entity_id UUID, -- 연결된 엔티티 ID (characters.id 등, 자동 감지된 것은 NULL)
  entity_name VARCHAR(255) NOT NULL,

  -- 첫 등장인지, 재등장인지 추적
  is_first_appearance BOOLEAN,

  paragraph_index INT, -- 챕터 내 단락 인덱스
  context_snippet TEXT, -- 발췌 (최대 300자)

  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_entity_appearances_project_id ON entity_appearances(project_id);
CREATE INDEX idx_entity_appearances_chapter_id ON entity_appearances(chapter_id);
CREATE INDEX idx_entity_appearances_entity ON entity_appearances(entity_type, entity_name);


-- ============================================================================
-- 10. AI 사용량 & 비용 추적
-- ============================================================================

CREATE TABLE ai_usage_log (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,

  operation_type VARCHAR(50) NOT NULL,
  -- 'consistency_check' | 'entity_extraction' | 'plot_suggestion'

  input_tokens INT,
  output_tokens INT,
  total_cost DECIMAL(10, 6), -- USD

  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_ai_usage_user_id ON ai_usage_log(user_id);
CREATE INDEX idx_ai_usage_project_id ON ai_usage_log(project_id);
CREATE INDEX idx_ai_usage_date ON ai_usage_log(created_at);


-- ============================================================================
-- 11. 브랜치 병합 이력
-- ============================================================================

CREATE TABLE branch_merges (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  source_branch_id UUID NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  target_branch_id UUID NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,

  merge_type VARCHAR(50) NOT NULL DEFAULT 'full',
  -- 'full' (전체 병합) | 'selective' (선택적 챕터만)

  merged_chapter_ids UUID[] DEFAULT '{}', -- selective인 경우 병합된 챕터 IDs

  merged_by_user_id UUID REFERENCES users(id),
  merge_notes TEXT,

  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_branch_merges_source ON branch_merges(source_branch_id);
CREATE INDEX idx_branch_merges_target ON branch_merges(target_branch_id);


-- ============================================================================
-- 12. 복선(떡밥) 추적 (Phase 2, 미리 설계)
-- ============================================================================

CREATE TABLE foreshadowing (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  chapter_id UUID NOT NULL REFERENCES chapters(id) ON DELETE CASCADE,

  hint_text TEXT NOT NULL, -- 복선 텍스트
  status VARCHAR(50) NOT NULL DEFAULT 'pending',
  -- 'pending' (미회수) | 'resolved' (회수완료) | 'abandoned' (폐기)

  resolved_chapter_id UUID REFERENCES chapters(id) ON DELETE SET NULL,
  resolution_notes TEXT,

  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_foreshadowing_project_id ON foreshadowing(project_id);
CREATE INDEX idx_foreshadowing_status ON foreshadowing(status);


-- ============================================================================
-- 13. 팀 & 협업 (Phase 3, 미리 설계)
-- ============================================================================

CREATE TABLE teams (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,

  name VARCHAR(255) NOT NULL,
  slug VARCHAR(100) UNIQUE,

  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE team_members (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,

  role VARCHAR(50) NOT NULL DEFAULT 'member',
  -- 'owner' | 'editor' | 'viewer'

  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX idx_team_members_unique ON team_members(team_id, user_id);


CREATE TABLE project_access (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,

  access_level VARCHAR(50) NOT NULL DEFAULT 'viewer',
  -- 'owner' | 'editor' | 'viewer'

  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX idx_project_access_unique ON project_access(project_id, user_id);


-- ============================================================================
-- 14. 트리거 & 자동화
-- ============================================================================

-- 챕터 업데이트 시 branch의 word_count 자동 동기화
CREATE OR REPLACE FUNCTION update_branch_stats()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE branches
  SET word_count = (
    SELECT COALESCE(SUM(word_count), 0)
    FROM chapters
    WHERE branch_id = NEW.branch_id AND deleted_at IS NULL
  ),
  updated_at = CURRENT_TIMESTAMP
  WHERE id = NEW.branch_id;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_update_branch_stats
AFTER INSERT OR UPDATE ON chapters
FOR EACH ROW
EXECUTE FUNCTION update_branch_stats();


-- 브랜치 업데이트 시 project의 word_count 동기화 (메인 브랜치만)
CREATE OR REPLACE FUNCTION update_project_stats()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE projects
  SET total_word_count = (
    SELECT COALESCE(SUM(word_count), 0)
    FROM branches
    WHERE project_id = NEW.project_id AND is_main = TRUE AND deleted_at IS NULL
  ),
  chapter_count = (
    SELECT COUNT(*)
    FROM chapters
    WHERE branch_id IN (
      SELECT id FROM branches WHERE project_id = NEW.project_id AND is_main = TRUE AND deleted_at IS NULL
    ) AND deleted_at IS NULL
  ),
  updated_at = CURRENT_TIMESTAMP
  WHERE id = NEW.project_id;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_update_project_stats
AFTER INSERT OR UPDATE ON branches
FOR EACH ROW
WHEN (NEW.is_main = TRUE)
EXECUTE FUNCTION update_project_stats();


-- ============================================================================
-- 15. 뷰 (자주 사용되는 쿼리)
-- ============================================================================

-- 프로젝트의 메인 브랜치 조회
CREATE VIEW v_main_branches AS
SELECT * FROM branches WHERE is_main = TRUE AND deleted_at IS NULL;

-- 각 프로젝트의 최신 AI 체크 결과
CREATE VIEW v_latest_ai_checks AS
SELECT DISTINCT ON (chapter_id, check_type)
  *
FROM ai_checks
WHERE resolved = FALSE
ORDER BY chapter_id, check_type, created_at DESC;

-- 각 프로젝트의 완벽하지 않은 브랜치 (스냅샷 없는 챕터 있는 브랜치)
CREATE VIEW v_branches_need_snapshots AS
SELECT DISTINCT b.id, b.project_id, b.name
FROM branches b
JOIN chapters c ON c.branch_id = b.id
LEFT JOIN snapshots s ON s.chapter_id = c.id
WHERE b.deleted_at IS NULL AND c.deleted_at IS NULL
GROUP BY b.id
HAVING COUNT(DISTINCT CASE WHEN s.id IS NULL THEN c.id END) > 0;
