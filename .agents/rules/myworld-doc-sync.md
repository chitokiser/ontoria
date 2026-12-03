---
description: 마이월드(My World) 개발 기획 및 정책 변경 시 개발가이드(docs/MYWORLD_DEV_GUIDE.md) 필수 동기화 규칙
globs:
  - "games/worldmap.html"
  - "assets/js/myworld/**"
  - "supabase/myworld_renewal.sql"
---

# 마이월드(My World) 개발가이드 동기화 필수 규칙

`games/worldmap.html`, `assets/js/myworld/*`, `supabase/myworld_renewal.sql`에서 **기획, 정책, 경제/밸런스 수치, 전투/영지 규칙, 에셋 경로, DB 스키마**를 추가하거나 변경할 때는 누락 방지를 위해 **반드시 같은 작업 안에서 `docs/MYWORLD_DEV_GUIDE.md`를 함께 업데이트**해야 합니다.

## 필수 업데이트 항목
1. 변경된 내용이 속한 본문 섹션(타일 공식, 수역 구분, 영지 점령/티어, 시설 한도/GP/돈나무 진화, OpenMMO RPG/인챈트, 에셋 매핑, Supabase DB)의 수치와 설명을 최신화합니다.
2. `docs/MYWORLD_DEV_GUIDE.md` 하단의 **9.1 기획 · 정책 변경 이력 (Changelog)** 표에 날짜, 버전, 구분, 변경 전/후 요약, 관련 파일을 한 줄 추가합니다.
3. 사용자에게 완료 보고 시 변경된 정책이 `docs/MYWORLD_DEV_GUIDE.md`에 반영되었음을 명시합니다.
