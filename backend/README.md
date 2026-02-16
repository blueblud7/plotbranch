# PlotBranch Backend

> **FastAPI + SQLAlchemy + PostgreSQL**

웹소설 작가를 위한 AI 기반 서사 관리 플랫폼의 백엔드

---

## 🚀 빠른 시작

```bash
# Poetry 의존성 설치
poetry install

# 또는 pip
pip install -r requirements.txt

# 환경 변수 설정
cp .env.example .env.local

# 데이터베이스 마이그레이션
alembic upgrade head

# 개발 서버 시작
uvicorn app.main:app --reload
```

---

## 📁 디렉토리 구조

```
backend/
├── app/
│   ├── __init__.py
│   ├── main.py              # FastAPI 진입점
│   ├── config.py            # 환경 설정
│   ├── database.py          # DB 연결
│   ├── security.py          # JWT, 암호화
│   ├── dependencies.py      # DI (Dependency Injection)
│   │
│   ├── models/              # SQLAlchemy ORM 모델
│   │   ├── __init__.py
│   │   ├── user.py
│   │   ├── project.py
│   │   ├── chapter.py
│   │   └── ...
│   │
│   ├── schemas/             # Pydantic 스키마
│   │   ├── __init__.py
│   │   ├── user.py
│   │   ├── project.py
│   │   └── ...
│   │
│   ├── routes/              # API 라우터
│   │   ├── __init__.py
│   │   ├── auth.py
│   │   ├── projects.py
│   │   ├── chapters.py
│   │   └── ...
│   │
│   └── services/            # 비즈니스 로직
│       ├── __init__.py
│       ├── auth_service.py
│       ├── project_service.py
│       ├── ai_service.py
│       └── ...
│
├── migrations/              # Alembic 마이그레이션
│   ├── env.py
│   ├── script.py.mako
│   └── versions/
│
├── tests/                   # 테스트
│   ├── conftest.py
│   ├── test_auth.py
│   └── ...
│
├── pyproject.toml          # Poetry 설정
├── requirements.txt        # pip 의존성
├── .env.example            # 환경 변수 예시
└── README.md
```

---

## 🛠 주요 기술

- **Framework**: FastAPI
- **Database**: PostgreSQL + SQLAlchemy
- **Migrations**: Alembic
- **Authentication**: JWT + Supabase
- **AI**: Claude API (Anthropic)
- **Validation**: Pydantic
- **Testing**: Pytest

---

## 📖 문서

- [DEVELOPMENT.md](../DEVELOPMENT.md) - 개발 가이드
- [DB 스키마](../docs/db_schema.sql)
- [API 레퍼런스](../docs/API_REFERENCE.md)

---

## 🧪 테스트

```bash
# 모든 테스트 실행
pytest

# 특정 파일 테스트
pytest tests/test_auth.py

# 커버리지 리포트
pytest --cov=app tests/
```

---

## 🔧 데이터베이스 마이그레이션

```bash
# 최신 마이그레이션 적용
alembic upgrade head

# 특정 버전으로 되돌리기
alembic downgrade -1

# 새 마이그레이션 생성
alembic revision --autogenerate -m "description"
```

---

## 📊 API 문서

개발 서버 실행 후:
- **Swagger UI**: http://localhost:8000/docs
- **ReDoc**: http://localhost:8000/redoc

---

## 🔐 환경 변수

[.env.example](.env.example) 참조

---

## 📦 배포

```bash
# 프로덕션 빌드
poetry build

# 또는 Docker
docker build -f Dockerfile -t plotbranch-backend .
docker run -p 8000:8000 plotbranch-backend
```

---

*Made with ❤️ for writers*
