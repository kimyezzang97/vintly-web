# Vintly Web

빈티지 숍 탐색·커뮤니티 플랫폼 **Vintly**의 사용자용 웹 프론트엔드 (Next.js App Router + TypeScript + Tailwind CSS).

- **연동 백엔드:** `D:\github\NewVintly` (PRD `https://vintly.co.kr` / DEV `https://kimyezzang.synology.me`)
- **디자인 기준:** `D:\github\vintly-app` 시안4 + 웜 브라운 테마 (`#FFFFFF`, `#F5F5F6`, `#261E1B`, `#6D462B`, `#F2E9E1`)
- **지도 SDK:** 네이버 지도 JS API v3

## 실행 방법

```bash
cp .env.example .env.local
# .env.local에 NEXT_PUBLIC_NAVER_MAP_CLIENT_ID 입력

npm install
npm run dev
```

## 검증

```bash
npm run typecheck
npm run lint
npm run test
npm run build
```
