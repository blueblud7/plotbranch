# 빠른 로그인 테스트 가이드

## 테스트용 계정 정보

### 계정 1
- **이메일**: testuser@example.com
- **비밀번호**: password123
- **상태**: ✅ 데이터베이스에 있음

### 계정 2
- **이메일**: apitest@example.com
- **비밀번호**: testpass123
- **상태**: ✅ 데이터베이스에 있음

## API 테스트 (curl)

### 로그인 테스트
```bash
curl -X POST http://localhost:8000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"testuser@example.com","password":"password123"}'
```

**기대 응답**: access_token과 user 정보

## 프론트엔드 테스트

### 1. 로그인 페이지 열기
http://localhost:3002/login

### 2. 위의 계정 정보로 로그인

### 3. 브라우저 개발자 도구 확인 (F12)
- **Network 탭**: POST /api/auth/login 요청 확인
  - Status: 200 OK여야 함
  - CORS 에러는 없는지 확인
- **Console 탭**: 에러 메시지 확인
- **Application 탭**: localStorage에 access_token 저장되는지 확인

## 문제 진단

### 만약 로그인이 실패하면:

1. **CORS 에러 (No 'Access-Control-Allow-Origin')**
   - 백엔드 CORS 설정 확인 필요

2. **404 에러**
   - API 주소가 잘못됐을 가능성

3. **401 에러**
   - 이메일/비밀번호가 틀렸거나 사용자가 없음

4. **네트워크 에러**
   - 백엔드가 실행 중인지 확인
   - http://localhost:8000/health 접속 확인

## 백엔드 상태 확인

### 헬스 체크
```bash
curl http://localhost:8000/health
```

응답:
```json
{
  "status": "ok",
  "environment": "development"
}
```

### 데이터베이스 확인
```bash
sqlite3 backend/plotbranch.db "SELECT COUNT(*) as user_count FROM users;"
```

## 도움이 필요하면

브라우저 개발자 도구의 **Network** 탭에서:
1. POST /api/auth/login 요청을 찾아서
2. 요청 전문(Request)과 응답 전문(Response)을 보여주세요
3. 응답 상태 코드도 알려주세요

그러면 정확히 뭐가 문제인지 알 수 있어요! 😊
