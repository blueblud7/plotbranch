# 🚀 PlotBranch MVP - 개발 시작 가이드

> **대상**: 개발팀
> **작성**: 2026-02-15
> **상태**: MVP (Phase 0 완료, Phase 1 준비)

---

## 📋 준비 사항

### 로컬 설정 전 필수 확인

1. **GitHub 권한**
   - [ ] 저장소 접근 권한 확인
   - [ ] SSH 키 설정 (또는 Personal Access Token)

2. **API 키 확보**
   - [ ] Anthropic API 키 (Claude)
   - [ ] Supabase 프로젝트 URL & 키
   - [ ] (선택) Stripe API 키 (결제)

3. **로컬 도구 설치**
   ```bash
   # macOS
   brew install node python@3.11 postgresql docker

   # Ubuntu/Debian
   sudo apt install nodejs python3.11 postgresql docker.io docker-compose

   # Windows (WSL2 권장)
   # - Windows Terminal
   # - WSL 2
   # - Docker Desktop
   # - NodeJS, Python 3.11
   ```

---

## 🏁 첫 실행 (5분)

### 1단계: 저장소 클론

```bash
cd /path/to/your/projects
git clone https://github.com/plotbranch/plotbranch-mvp.git
cd plotbranch-mvp

# 개발 브랜치로 전환 (있으면)
git checkout develop
```

### 2단계: 환경 변수 설정

```bash
# 루트 디렉토리
cp .env.example .env.local

# Frontend
cp frontend/.env.example frontend/.env.local

# Backend
cp backend/.env.example backend/.env.local
```

### 3단계: .env.local 파일 수정

**backend/.env.local**:
```env
DATABASE_URL=postgresql://plotbranch:dev_password@localhost:5432/plotbranch_dev
ANTHROPIC_API_KEY=sk-ant-YOUR_KEY_HERE
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_KEY=YOUR_KEY_HERE
SECRET_KEY=your-dev-secret-key-change-in-production
```

**frontend/.env.local**:
```env
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_KEY=YOUR_KEY_HERE
```

### 4단계: Docker로 시작 (권장)

```bash
# 모든 서비스 시작 (PostgreSQL, Backend, Frontend)
docker-compose up

# 또는 백그라운드 실행
docker-compose up -d
```

**첫 실행 시**: Backend 마이그레이션 자동 실행
```bash
# 만약 자동 실행 안 되면 수동 실행
docker-compose exec backend alembic upgrade head
```

### 5단계: 브라우저 확인

```
Frontend: http://localhost:3000
Backend:  http://localhost:8000
API Docs: http://localhost:8000/docs
```

✅ 완료! 로그인 페이지가 보이면 성공입니다.

---

## 💻 수동 설정 (Docker 없을 시)

### Backend 설정

```bash
cd backend

# 1. 가상 환경 생성 & 활성화
python3.11 -m venv venv
source venv/bin/activate  # macOS/Linux
# venv\Scripts\activate  # Windows

# 2. 의존성 설치
poetry install
# 또는
pip install -r requirements.txt

# 3. 데이터베이스 마이그레이션
alembic upgrade head

# 4. 개발 서버 실행
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### Frontend 설정

```bash
cd frontend

# 1. 의존성 설치
npm install

# 2. 개발 서버 실행
npm run dev
```

### PostgreSQL 설정 (별도 터미널)

```bash
# macOS (Homebrew)
brew services start postgresql@15

# Ubuntu/Debian
sudo service postgresql start

# 데이터베이스 생성
createdb -U postgres plotbranch_dev
psql -U postgres -d plotbranch_dev < docs/db_schema.sql
```

---

## 🔧 개발 워크플로우

### 일일 개발 시작

```bash
# 1. 저장소 최신화
git pull origin develop

# 2. Docker 시작 (첫 번 또는 변경 후)
docker-compose up -d

# 또는 수동 시작
# Terminal 1: Backend
cd backend && uvicorn app.main:app --reload

# Terminal 2: Frontend
cd frontend && npm run dev

# 3. 브라우저에서 http://localhost:3000 접속
```

### 기능 개발 흐름

```bash
# 1. 새 브랜치 생성
git checkout -b feature/branch-manager

# 2. 변경 사항 커밋
git add .
git commit -m "feat: add branch panel UI"

# 3. 테스트 실행
cd frontend && npm test
cd backend && pytest

# 4. Push & Pull Request
git push origin feature/branch-manager
# GitHub에서 PR 생성
```

### 커밋 메시지 규칙

```
<type>(<scope>): <subject>

<body>

<footer>
```

**Type**:
- `feat`: 새 기능
- `fix`: 버그 수정
- `docs`: 문서
- `style`: 포맷팅 (코드 로직 변화 없음)
- `refactor`: 코드 리팩토링
- `test`: 테스트
- `chore`: 빌드, 의존성 등

**예시**:
```
feat(editor): add Tiptap integration

- Integrate Tiptap ProseMirror editor
- Add toolbar with bold, italic, underline
- Connect to Zustand store for auto-save

Closes #42
```

---

## 🧪 테스트 실행

### Frontend 테스트

```bash
cd frontend

# 모든 테스트 실행
npm test

# 테스트 감시 모드
npm test -- --watch

# 커버리지 리포트
npm test -- --coverage
```

### Backend 테스트

```bash
cd backend

# 모든 테스트 실행
pytest

# 특정 파일 테스트
pytest tests/test_auth.py

# 커버리지 리포트
pytest --cov=app tests/
```

### E2E 테스트 (향후)

```bash
cd frontend

# Cypress 테스트
npm run test:e2e

# 특정 스펙 실행
npm run test:e2e -- --spec "cypress/e2e/editor.cy.ts"
```

---

## 🐛 일반적인 문제 해결

### 문제: "Cannot connect to database"

```bash
# 1. PostgreSQL 실행 확인
docker ps | grep postgres

# 2. 연결 테스트
psql -h localhost -U plotbranch -d plotbranch_dev

# 3. docker-compose 재시작
docker-compose down
docker-compose up --build
```

### 문제: "Port 5432 already in use"

```bash
# 충돌하는 프로세스 찾기
lsof -i :5432

# 프로세스 종료
kill -9 <PID>

# 또는 다른 포트 사용
# docker-compose.yml에서 "5432:5432" → "5433:5432"로 변경
```

### 문제: "Module not found" (Python)

```bash
# 가상환경 다시 생성
cd backend
rm -rf venv
python3.11 -m venv venv
source venv/bin/activate
poetry install
```

### 문제: "Module not found" (Node)

```bash
# node_modules 재설치
cd frontend
rm -rf node_modules package-lock.json
npm install
npm run dev
```

### 문제: "Alembic migration failed"

```bash
# 마이그레이션 상태 확인
alembic current

# 특정 버전으로 되돌리기
alembic downgrade -1

# 다시 업그레이드
alembic upgrade head
```

---

## 📊 코드 스타일 & 린팅

### Frontend (Prettier + ESLint)

```bash
cd frontend

# 코드 포맷팅
npm run format

# 린트 검사
npm run lint

# 린트 수정 (자동)
npm run lint -- --fix
```

### Backend (Black + isort)

```bash
cd backend

# 코드 포맷팅
black app/ tests/
isort app/ tests/

# 타입 체크
mypy app/

# 린트 검사
flake8 app/ tests/
```

---

## 🚀 배포 준비

### 로컬에서 프로덕션 빌드 테스트

```bash
# Frontend 빌드
cd frontend
npm run build
npm start

# 또는 Docker로
docker build -f Dockerfile -t plotbranch-frontend .
docker run -p 3000:3000 plotbranch-frontend

# Backend 빌드
cd ../backend
poetry build
# 또는 Docker로
docker build -f Dockerfile -t plotbranch-backend .
docker run -p 8000:8000 plotbranch-backend
```

### 환경별 설정

```bash
# Development
ENVIRONMENT=development
DEBUG=true

# Staging (프로덕션과 동일, 테스트 용)
ENVIRONMENT=staging
DEBUG=true

# Production
ENVIRONMENT=production
DEBUG=false
```

---

## 📚 주요 파일 & 디렉토리

### Frontend

| 경로 | 설명 |
|------|------|
| `app/` | Next.js App Router (페이지, 레이아웃) |
| `components/` | React 컴포넌트 |
| `lib/hooks/` | Custom React hooks |
| `lib/store/` | Zustand 상태 저장소 |
| `lib/api-client.ts` | API 통신 래퍼 |
| `styles/` | CSS (Tailwind, 커스텀) |

### Backend

| 경로 | 설명 |
|------|------|
| `app/main.py` | FastAPI 진입점 |
| `app/models/` | SQLAlchemy ORM 모델 |
| `app/schemas/` | Pydantic 요청/응답 스키마 |
| `app/routes/` | API 라우터 |
| `app/services/` | 비즈니스 로직 |
| `migrations/` | Alembic 데이터베이스 마이그레이션 |
| `tests/` | 테스트 코드 |

---

## 🔗 유용한 링크

- **Next.js 문서**: https://nextjs.org/docs
- **FastAPI 문서**: https://fastapi.tiangolo.com
- **Tiptap 문서**: https://tiptap.dev
- **Tailwind CSS**: https://tailwindcss.com
- **SQLAlchemy**: https://docs.sqlalchemy.org
- **PostgreSQL**: https://www.postgresql.org/docs/
- **Claude API**: https://docs.anthropic.com

---

## 💬 질문이나 도움이 필요하신가요?

1. **문서 확인**: `docs/` 디렉토리
2. **기존 이슈**: GitHub Issues 검색
3. **팀에 물어보기**: Discord / 이메일

---

**Happy coding! 🎉**
