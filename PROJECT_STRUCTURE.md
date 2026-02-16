# PlotBranch 프로젝트 구조 설계

> **작성일**: 2026-02-15
> **대상**: MVP 개발팀
> **상태**: 실행 준비 완료

---

## 📁 전체 디렉토리 구조

```
plotbranch-mvp/
│
├── frontend/                    # Next.js 14 + React 18
│   ├── app/                     # App Router
│   │   ├── layout.tsx          # Root layout
│   │   ├── page.tsx            # Landing / Dashboard redirect
│   │   ├── (auth)/
│   │   │   ├── login/
│   │   │   ├── signup/
│   │   │   └── callback/
│   │   ├── (app)/
│   │   │   ├── dashboard/      # 프로젝트 목록
│   │   │   ├── editor/
│   │   │   │   ├── [projectId]/
│   │   │   │   │   ├── layout.tsx
│   │   │   │   │   └── page.tsx
│   │   │   │   └── api/        # Editor API routes
│   │   │   └── settings/
│   │   ├── api/                # API routes
│   │   │   ├── auth/
│   │   │   ├── projects/
│   │   │   ├── chapters/
│   │   │   ├── branches/
│   │   │   ├── ai/
│   │   │   └── webhooks/
│   │   └── error.tsx, not-found.tsx
│   │
│   ├── components/
│   │   ├── layout/
│   │   │   ├── Header.tsx
│   │   │   ├── BranchPanel.tsx
│   │   │   ├── AISidebar.tsx
│   │   │   └── Footer.tsx
│   │   ├── editor/
│   │   │   ├── Editor.tsx      # Tiptap 통합
│   │   │   ├── EditorToolbar.tsx
│   │   │   └── EditorStatusBar.tsx
│   │   ├── common/
│   │   │   ├── Button.tsx
│   │   │   ├── Modal.tsx
│   │   │   ├── Dropdown.tsx
│   │   │   └── Toast.tsx
│   │   └── sections/
│   │       ├── AuthSection.tsx
│   │       ├── DashboardSection.tsx
│   │       └── EditorSection.tsx
│   │
│   ├── lib/
│   │   ├── api-client.ts       # Axios/Fetch 래퍼
│   │   ├── auth.ts             # Supabase Auth
│   │   ├── hooks/
│   │   │   ├── useProject.ts
│   │   │   ├── useEditor.ts
│   │   │   ├── useAI.ts
│   │   │   └── useAuth.ts
│   │   ├── store/              # Zustand
│   │   │   ├── editorStore.ts
│   │   │   ├── projectStore.ts
│   │   │   └── aiStore.ts
│   │   ├── utils/
│   │   │   ├── formatting.ts
│   │   │   ├── validation.ts
│   │   │   └── constants.ts
│   │   └── types/
│   │       ├── index.ts        # 모든 타입 정의
│   │       ├── api.ts
│   │       └── models.ts
│   │
│   ├── styles/
│   │   ├── globals.css
│   │   ├── variables.css       # Tailwind vars
│   │   └── editor.css          # Tiptap 커스텀
│   │
│   ├── public/
│   │   ├── logo.svg
│   │   ├── favicon.ico
│   │   └── images/
│   │
│   ├── .env.example
│   ├── .env.local              # 로컬 개발용 (git ignored)
│   ├── package.json
│   ├── package-lock.json
│   ├── tsconfig.json
│   ├── next.config.js
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   ├── jest.config.js
│   ├── README.md
│   └── .gitignore
│
├── backend/                    # FastAPI + Python 3.11
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py            # FastAPI 앱 진입점
│   │   ├── config.py          # 설정 관리
│   │   ├── dependencies.py    # DI (데이터베이스, 인증)
│   │   │
│   │   ├── models/            # SQLAlchemy ORM models
│   │   │   ├── __init__.py
│   │   │   ├── user.py
│   │   │   ├── project.py
│   │   │   ├── branch.py
│   │   │   ├── chapter.py
│   │   │   ├── character.py
│   │   │   ├── world_rule.py
│   │   │   ├── ai_check.py
│   │   │   └── ...
│   │   │
│   │   ├── schemas/           # Pydantic request/response schemas
│   │   │   ├── __init__.py
│   │   │   ├── user.py
│   │   │   ├── project.py
│   │   │   ├── chapter.py
│   │   │   ├── ai.py
│   │   │   └── ...
│   │   │
│   │   ├── routes/            # API 라우터
│   │   │   ├── __init__.py
│   │   │   ├── auth.py        # /api/auth/*
│   │   │   ├── projects.py    # /api/projects/*
│   │   │   ├── branches.py    # /api/branches/*
│   │   │   ├── chapters.py    # /api/chapters/*
│   │   │   ├── characters.py  # /api/characters/*
│   │   │   ├── world_rules.py # /api/world-rules/*
│   │   │   └── ai.py          # /api/ai/*
│   │   │
│   │   ├── services/          # 비즈니스 로직
│   │   │   ├── __init__.py
│   │   │   ├── auth_service.py
│   │   │   ├── project_service.py
│   │   │   ├── chapter_service.py
│   │   │   ├── ai_service.py  # Claude API 호출
│   │   │   ├── snapshot_service.py
│   │   │   └── ...
│   │   │
│   │   ├── database.py        # SQLAlchemy 설정, Session
│   │   ├── security.py        # JWT, 암호화
│   │   └── constants.py       # 상수
│   │
│   ├── migrations/            # Alembic 마이그레이션
│   │   ├── env.py
│   │   ├── script.py.mako
│   │   └── versions/
│   │       └── 001_initial.py
│   │
│   ├── tests/
│   │   ├── conftest.py        # Pytest 설정
│   │   ├── test_auth.py
│   │   ├── test_projects.py
│   │   ├── test_chapters.py
│   │   └── ...
│   │
│   ├── .env.example
│   ├── .env.local             # git ignored
│   ├── pyproject.toml         # Poetry 설정
│   ├── poetry.lock
│   ├── Dockerfile
│   ├── requirements.txt       # 대체 용도
│   ├── README.md
│   ├── CONTRIBUTING.md
│   └── .gitignore
│
├── docs/                      # 설계 문서 (이미 생성됨)
│   ├── db_schema.sql
│   ├── DB_SCHEMA_DESIGN.md
│   ├── ai_prompts.md
│   ├── UI_UX_DESIGN.md
│   ├── WIREFRAME_DETAILED.md
│   ├── PROJECT_STRUCTURE.md
│   ├── API_REFERENCE.md       # (작성 예정)
│   └── DEVELOPMENT_GUIDE.md   # (작성 예정)
│
├── .github/
│   ├── workflows/
│   │   ├── frontend-test.yml
│   │   ├── backend-test.yml
│   │   └── deploy.yml
│   └── ISSUE_TEMPLATE/
│
├── docker-compose.yml         # 로컬 개발 환경
├── .gitignore
├── .env.example
├── README.md                  # 프로젝트 전체 가이드
├── DEVELOPMENT.md             # 개발 시작 가이드
└── LICENSE
```

---

## 🔧 핵심 설정 파일

### 1. Frontend (package.json)

```json
{
  "name": "plotbranch-frontend",
  "version": "0.0.1",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "next lint",
    "test": "jest",
    "test:watch": "jest --watch",
    "format": "prettier --write ."
  },
  "dependencies": {
    "next": "^14.0.0",
    "react": "^18.2.0",
    "react-dom": "^18.2.0",
    "typescript": "^5.3.0",
    "@tiptap/react": "^2.1.0",
    "@tiptap/starter-kit": "^2.1.0",
    "@tiptap/extension-link": "^2.1.0",
    "zustand": "^4.4.0",
    "axios": "^1.6.0",
    "@supabase/supabase-js": "^2.38.0",
    "tailwindcss": "^3.3.0",
    "lucide-react": "^0.292.0",
    "sonner": "^1.2.0",
    "clsx": "^2.0.0"
  },
  "devDependencies": {
    "@types/node": "^20.0.0",
    "@types/react": "^18.2.0",
    "@types/jest": "^29.5.0",
    "@testing-library/react": "^14.1.0",
    "@testing-library/jest-dom": "^6.1.0",
    "jest": "^29.7.0",
    "jest-environment-jsdom": "^29.7.0",
    "prettier": "^3.1.0",
    "eslint": "^8.54.0",
    "eslint-config-next": "^14.0.0"
  }
}
```

### 2. Backend (pyproject.toml)

```toml
[tool.poetry]
name = "plotbranch-backend"
version = "0.0.1"
description = "PlotBranch backend - AI-powered story management"
authors = ["PlotBranch Team"]

[tool.poetry.dependencies]
python = "^3.11"
fastapi = "^0.104.0"
uvicorn = "^0.24.0"
sqlalchemy = "^2.0.0"
alembic = "^1.12.0"
psycopg2-binary = "^2.9.0"
pydantic = "^2.4.0"
pydantic-settings = "^2.0.0"
python-jose = "^3.3.0"
passlib = "^1.7.0"
python-dotenv = "^1.0.0"
pydantic-core = "^2.10.0"
httpx = "^0.25.0"
anthropic = "^0.7.0"
pgvector = "^0.2.0"

[tool.poetry.group.dev.dependencies]
pytest = "^7.4.0"
pytest-asyncio = "^0.21.0"
pytest-cov = "^4.1.0"
black = "^23.12.0"
isort = "^5.13.0"
flake8 = "^6.1.0"
mypy = "^1.7.0"

[build-system]
requires = ["poetry-core"]
build-backend = "poetry.core.masonry.api"
```

---

## 📊 개발 단계별 우선순위

### Phase A: 기반 (Week 1-2)
**목표**: API 기반 & 기본 UI 완성

**Backend**:
- [ ] FastAPI 앱 스켈레톤
- [ ] PostgreSQL 연결 & 마이그레이션
- [ ] 인증 API (회원가입, 로그인, JWT)
- [ ] 프로젝트 CRUD API
- [ ] 챕터 CRUD API (저장/로드)

**Frontend**:
- [ ] Next.js 프로젝트 셋업
- [ ] 로그인/회원가입 페이지
- [ ] 대시보드 (프로젝트 목록)
- [ ] 기본 에디터 레이아웃
- [ ] API 통신 라이브러리

### Phase B: 브랜치 & AI (Week 3-4)
**목표**: 브랜치 관리 & AI 기본 통합

**Backend**:
- [ ] 브랜치 CRUD API
- [ ] 스냅샷 자동 생성 로직
- [ ] 캐릭터/세계관 설정 API
- [ ] Claude API 통합 (설정 정합성 체크)
- [ ] 벡터 임베딩 저장

**Frontend**:
- [ ] Branch Panel UI
- [ ] AI Sidebar (경고 표시)
- [ ] 설정 탭 (캐릭터/세계관)
- [ ] Tiptap 에디터 통합
- [ ] 자동 저장 로직

### Phase C: 마무리 (Week 5-6)
**목표**: 모달 & 에지 케이스 처리

**Backend**:
- [ ] 브랜치 병합 로직
- [ ] 엔티티 자동 추출 (AI)
- [ ] 에러 처리 & 로깅
- [ ] API 문서 (Swagger)

**Frontend**:
- [ ] 모달 UI (신규 챕터, 브랜치, 병합)
- [ ] 스냅샷 히스토리
- [ ] 브랜치 비교 뷰
- [ ] 에러 처리 & Toast 알림
- [ ] 반응형 디버깅

### Phase D: 배포 준비 (Week 7-8)
**목표**: 프로덕션 준비 & 성능 최적화

- [ ] 유닛 테스트 (Backend)
- [ ] E2E 테스트 (Cypress)
- [ ] 성능 프로파일링
- [ ] 보안 감사
- [ ] 배포 스크립트 (Vercel, Railway)
- [ ] 모니터링 설정 (Sentry)

---

## 🚀 로컬 개발 환경 설정

### Docker Compose (docker-compose.yml)

```yaml
version: '3.8'

services:
  postgres:
    image: postgres:15-alpine
    environment:
      POSTGRES_USER: plotbranch
      POSTGRES_PASSWORD: dev_password
      POSTGRES_DB: plotbranch_dev
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U plotbranch"]
      interval: 10s
      timeout: 5s
      retries: 5

  backend:
    build:
      context: ./backend
      dockerfile: Dockerfile
    environment:
      DATABASE_URL: postgresql://plotbranch:dev_password@postgres:5432/plotbranch_dev
      ENVIRONMENT: development
      ANTHROPIC_API_KEY: ${ANTHROPIC_API_KEY}
    ports:
      - "8000:8000"
    volumes:
      - ./backend:/app
    command: uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
    depends_on:
      postgres:
        condition: service_healthy

  frontend:
    build:
      context: ./frontend
      dockerfile: Dockerfile.dev
    environment:
      NEXT_PUBLIC_API_URL: http://localhost:8000
      NEXT_PUBLIC_SUPABASE_URL: ${NEXT_PUBLIC_SUPABASE_URL}
      NEXT_PUBLIC_SUPABASE_KEY: ${NEXT_PUBLIC_SUPABASE_KEY}
    ports:
      - "3000:3000"
    volumes:
      - ./frontend:/app
    command: npm run dev
    depends_on:
      - backend

volumes:
  postgres_data:
```

---

## 📚 API 라우트 구조

### 인증 (`/api/auth/`)
- `POST /api/auth/signup` - 회원가입
- `POST /api/auth/login` - 로그인
- `POST /api/auth/logout` - 로그아웃
- `POST /api/auth/refresh` - 토큰 갱신
- `GET /api/auth/me` - 현재 사용자 정보

### 프로젝트 (`/api/projects/`)
- `GET /api/projects` - 프로젝트 목록
- `POST /api/projects` - 새 프로젝트 생성
- `GET /api/projects/{id}` - 프로젝트 상세
- `PUT /api/projects/{id}` - 프로젝트 수정
- `DELETE /api/projects/{id}` - 프로젝트 삭제

### 브랜치 (`/api/branches/`)
- `GET /api/branches?project_id={id}` - 브랜치 목록
- `POST /api/branches` - 새 브랜치 생성
- `GET /api/branches/{id}` - 브랜치 상세
- `PUT /api/branches/{id}` - 브랜치 수정
- `DELETE /api/branches/{id}` - 브랜치 삭제
- `POST /api/branches/{id}/merge` - 브랜치 병합

### 챕터 (`/api/chapters/`)
- `GET /api/chapters?branch_id={id}` - 챕터 목록
- `POST /api/chapters` - 새 챕터 생성
- `GET /api/chapters/{id}` - 챕터 상세 (콘텐츠 포함)
- `PUT /api/chapters/{id}` - 챕터 업데이트
- `DELETE /api/chapters/{id}` - 챕터 삭제

### AI (`/api/ai/`)
- `POST /api/ai/check-consistency` - 설정 정합성 체크
- `POST /api/ai/extract-entities` - 엔티티 자동 추출
- `POST /api/ai/suggest-plot` - 플롯 제안 (Phase 2)

### 캐릭터 (`/api/characters/`)
- `GET /api/characters?project_id={id}` - 캐릭터 목록
- `POST /api/characters` - 새 캐릭터 추가
- `GET /api/characters/{id}` - 캐릭터 상세
- `PUT /api/characters/{id}` - 캐릭터 수정
- `DELETE /api/characters/{id}` - 캐릭터 삭제

### 세계관 규칙 (`/api/world-rules/`)
- `GET /api/world-rules?project_id={id}` - 규칙 목록
- `POST /api/world-rules` - 새 규칙 추가
- `PUT /api/world-rules/{id}` - 규칙 수정
- `DELETE /api/world-rules/{id}` - 규칙 삭제

---

## 🔐 환경 변수

### Frontend (.env.local)

```env
# API
NEXT_PUBLIC_API_URL=http://localhost:8000

# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_KEY=your-anon-key

# App
NEXT_PUBLIC_APP_NAME=PlotBranch
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

### Backend (.env.local)

```env
# Database
DATABASE_URL=postgresql://user:password@localhost:5432/plotbranch_dev

# API Keys
ANTHROPIC_API_KEY=sk-ant-...

# JWT
SECRET_KEY=your-secret-key-here
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30

# CORS
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:3001

# Environment
ENVIRONMENT=development
DEBUG=true
```

---

## 🏁 시작 명령어

### 1. 저장소 클론 & 의존성 설치

```bash
# Backend 의존성
cd backend
poetry install

# Frontend 의존성
cd ../frontend
npm install
```

### 2. 데이터베이스 설정

```bash
cd backend
# Alembic 마이그레이션
alembic upgrade head
```

### 3. 개발 서버 시작

```bash
# Docker Compose 사용 (권장)
docker-compose up

# 또는 수동 실행
# Terminal 1: Backend
cd backend
uvicorn app.main:app --reload

# Terminal 2: Frontend
cd frontend
npm run dev
```

### 4. 브라우저 접속

- Frontend: http://localhost:3000
- Backend API: http://localhost:8000
- API Docs: http://localhost:8000/docs

---

## ✅ 개발 체크리스트

### 프로젝트 초기화 시
- [ ] Git 저장소 초기화
- [ ] README.md 작성
- [ ] .gitignore 설정
- [ ] GitHub 이슈/PR 템플릿 생성
- [ ] CI/CD 파이프라인 설정

### 개발 시작 전
- [ ] 로컬 환경 변수 설정
- [ ] Docker Desktop 실행
- [ ] 데이터베이스 마이그레이션 완료
- [ ] 초기 테스트 실행

### 배포 전
- [ ] 모든 테스트 통과
- [ ] 성능 프로파일링
- [ ] 보안 감사 (OWASP Top 10)
- [ ] 환경별 설정 검증

---

*이 구조는 MVP 개발 중 팀 피드백을 반영해 지속 조정됩니다.*
