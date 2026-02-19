# PlotBranch Frontend

> **Next.js 14 + React 18 + Tiptap + Zustand**

웹소설 작가를 위한 AI 기반 서사 관리 플랫폼의 프론트엔드

---

## 🚀 빠른 시작

```bash
# 의존성 설치
npm install

# 개발 서버 시작
npm run dev

# 프로덕션 빌드
npm run build
npm start
```

---

## 📁 디렉토리 구조

```
frontend/
├── app/                 # Next.js App Router
│   ├── (auth)/         # 인증 관련 페이지
│   ├── (app)/          # 메인 애플리케이션
│   ├── api/            # API 라우트
│   └── layout.tsx      # Root layout
├── components/         # React 컴포넌트
│   ├── layout/
│   ├── editor/
│   └── common/
├── lib/                # 유틸리티
│   ├── api-client.ts
│   ├── hooks/
│   ├── store/
│   └── utils/
├── styles/            # CSS
├── public/            # 정적 자산
└── package.json
```

---

## 🛠 주요 기술

- **Framework**: Next.js 14 (App Router)
- **UI**: React 18 + Tailwind CSS
- **Editor**: Tiptap (ProseMirror)
- **State**: Zustand
- **HTTP**: Axios
- **Auth**: Supabase
- **Icons**: Lucide React

---

## 📖 문서

- [DEVELOPMENT.md](../DEVELOPMENT.md) - 개발 가이드
- [UI/UX 설계](../docs/UI_UX_DESIGN.md)
- [와이어프레임](../docs/WIREFRAME_DETAILED.md)

---

## 🧪 테스트

```bash
# 모든 테스트 실행
npm test

# 감시 모드
npm test -- --watch

# 커버리지
npm test -- --coverage
```

---

## 📦 빌드 & 배포

```bash
# 프로덕션 빌드
npm run build

# 로컬에서 프로덕션 빌드 테스트
npm start

# Vercel 배포 (자동)
git push origin main
# Vercel에서 자동 배포됨
```

---

*Made with ❤️ for writers*
