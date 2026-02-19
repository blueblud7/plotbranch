# 📖 PlotBranch MVP

> **AI-Powered Story Management for Web Novel Writers**

Git의 형상 관리 개념을 도입한 AI 기반 서사 관리 및 플롯 가이드 솔루션

🌐 [Website](https://plotbranch.com) | 📚 [Docs](./docs) | 🐛 [Issues](https://github.com/plotbranch/plotbranch-mvp/issues)

---

## ✨ 핵심 기능

### 1. 🌳 브랜치 기반 원고 관리
- **메인 + 무제한 사이드 브랜치** - "만약 다르게 전개됐다면?" 사이드 스토리 자유롭게 탐색
- **자동 스냅샷** - 2,000자 도달 또는 주요 사건 시점에 자동 저장
- **브랜치 비교 & 선택적 병합** - 어떤 부분을 메인에 반영할지 정확히 제어

### 2. 🤖 AI 설정 정합성 체크
- **캐릭터 프로필** - 이름, 외모, 성격, 관계, 능력 등 등록
- **세계관 규칙** - 마법 체계, 사회 구조, 시간선 등 관리
- **실시간 경고** - 설정 위배 감지 시 즉시 사이드바 알림
  - 예: "3장에서 주인공 눈 색이 '갈색'이었는데, 현재 '파란색'?"
  - 예: "마나 30인데 100이 필요한 마법 사용?"

### 3. 📝 스마트 에디터
- **리치 텍스트 편집** (Tiptap 기반)
- **실시간 자동 저장** + 클라우드 동기화 (Pro)
- **글자 수 목표 설정** & 진행도 시각화
- **엔티티 자동 감지** - 새로운 캐릭터/장소 자동 추출

---

## 🚀 빠른 시작

### 시스템 요구사항
- Node.js 18+
- Python 3.11+
- PostgreSQL 15+
- Docker & Docker Compose (권장)

### 개발 환경 설정

```bash
# 1. 저장소 클론
git clone https://github.com/plotbranch/plotbranch-mvp.git
cd plotbranch-mvp

# 2. 환경 변수 설정
cp .env.example .env.local
# .env.local 파일 수정 (API 키 등)

# 3. Docker로 시작 (권장)
docker-compose up

# 또는 수동 설정
# Terminal 1: Backend
cd backend
poetry install
alembic upgrade head
uvicorn app.main:app --reload

# Terminal 2: Frontend
cd frontend
npm install
npm run dev
```

### 브라우저에서 접속

| 서비스 | URL | 설명 |
|--------|-----|------|
| **Frontend** | http://localhost:3000 | PlotBranch UI |
| **Backend** | http://localhost:8000 | FastAPI 서버 |
| **API Docs** | http://localhost:8000/docs | Swagger UI |
| **Database** | localhost:5432 | PostgreSQL |

---

## 📁 프로젝트 구조

```
plotbranch-mvp/
├── frontend/              # Next.js 14 + React 18 + Tiptap
├── backend/               # FastAPI + SQLAlchemy + PostgreSQL
├── docs/                  # 설계 문서 & API 문서
├── docker-compose.yml     # 로컬 개발 환경
└── README.md
```

상세 구조: [PROJECT_STRUCTURE.md](./docs/PROJECT_STRUCTURE.md)

---

## 🛠 기술 스택

### Frontend
- **프레임워크**: Next.js 14 (App Router)
- **스타일**: Tailwind CSS + shadcn/ui
- **상태 관리**: Zustand
- **에디터**: Tiptap (ProseMirror 기반)
- **인증**: Supabase Auth
- **HTTP**: Axios

### Backend
- **프레임워크**: FastAPI
- **ORM**: SQLAlchemy 2.0
- **데이터베이스**: PostgreSQL 15 + pgvector
- **마이그레이션**: Alembic
- **AI**: Claude API (Anthropic)
- **인증**: JWT + Supabase
- **테스트**: Pytest

### DevOps
- **컨테이너**: Docker & Docker Compose
- **배포**: Vercel (Frontend) + Railway/Fly.io (Backend)
- **모니터링**: Sentry (선택)
- **CI/CD**: GitHub Actions

---

## 📚 문서

| 문서 | 설명 |
|------|------|
| [DEVELOPMENT.md](./DEVELOPMENT.md) | 개발 시작 가이드 |
| [DB 스키마](./docs/db_schema.sql) | PostgreSQL 스키마 |
| [AI 프롬프트](./docs/ai_prompts.md) | Claude API 프롬프트 |
| [UI/UX 설계](./docs/UI_UX_DESIGN.md) | 전체 UI 설계 |
| [와이어프레임](./docs/WIREFRAME_DETAILED.md) | 상세 와이어프레임 |
| [API 레퍼런스](./docs/API_REFERENCE.md) | API 문서 (개발 중) |

---

## 📅 로드맵

| Phase | 기간 | 목표 |
|-------|------|------|
| **0** | 2주 | ✅ 기획 & 설계 (완료) |
| **1** | 6-8주 | MVP 개발 (진행 중) |
| **2** | 4-6주 | 복선 추적, 플롯 제안, 시각화 |
| **3** | 4-6주 | 공동 집필, 팀 협업 |
| **4** | 지속 | 마켓플레이스, API, 모바일 |

상세 로드맵: [프로젝트 로드맵](./docs/roadmap.md)

---

## 💰 가격 모델

| 티어 | 가격 | 기능 |
|------|------|------|
| **Free** | ₩0 | 에디터, 로컬 저장, 단일 브랜치, AI 월 10회 |
| **Pro** | ₩9,900~14,900/월 | 무제한 브랜치, AI 무제한, 복선 추적, 클라우드 동기화 |
| **Studio** | ₩49,000+/월/팀 | 공동 집필, 팀 설정집, IP 관리 |

---

## 🤝 기여하기

이 프로젝트에 기여하고 싶으신가요?

1. Fork this repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

자세한 내용: [CONTRIBUTING.md](./CONTRIBUTING.md)

---

## 📞 지원

- 📧 이메일: support@plotbranch.com
- 💬 Discord: [PlotBranch Community](https://discord.gg/plotbranch)
- 🐛 버그 신고: [GitHub Issues](https://github.com/plotbranch/plotbranch-mvp/issues)

---

## 📄 라이선스

이 프로젝트는 MIT 라이선스 하에 있습니다 - 자세한 내용은 [LICENSE](./LICENSE) 파일을 참조하세요.

---

## 🙏 감사의 말

- Claude API (Anthropic) - AI 엔진
- Tiptap - 리치 텍스트 에디터
- Supabase - 백엔드 인프라
- Next.js & FastAPI 커뮤니티

---

**Made with ❤️ for web novel writers worldwide**
