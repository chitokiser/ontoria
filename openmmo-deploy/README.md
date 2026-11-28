# ONETORIA × OpenMMO VPS 배포 가이드

`Julian-adv/OpenMMO` (상업용 라이선스 협의 완료)를 **ONETORIA Supabase UGP 원장**과 연동하여 VPS/클라우드 서버에 배포하는 패키지입니다.

## 1. 권장 서버 사양
- **무료 추천**: Oracle Cloud Always Free (ARM Ampere 4vCPU / 24GB RAM — 평생 무료)
- **유료 추천**: Hetzner Cloud / Vultr / DigitalOcean Ubuntu 24.04 LTS (2vCPU / 4GB RAM 이상, 월 $5~$10)
- **에셋 분리**: 대용량 3D 모델(`.glb`) 및 BGM(`.mp3`)은 `nginx/nginx.conf`에서 Hugging Face 데이터셋 또는 **Cloudflare R2**로 리다이렉트하여 VPS 디스크/트래픽 부담 제거

## 2. VPS 5분 배포 순서

```bash
# 1) Docker & Compose 설치 (Ubuntu)
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER

# 2) 저장소 클론 및 배포 폴더 이동
git clone https://github.com/chitokiser/ontoria.git
cd ontoria/openmmo-deploy

# 3) 환경변수 설정
cp .env.example .env
nano .env   # SUPABASE_SERVICE_ROLE_KEY 및 BRIDGE_SECRET 입력

# 4) 지형 스냅샷 폴더 생성 (OpenMMO terrain-gen으로 베이크한 파일 배치)
mkdir -p terrain certs

# 5) 전체 스택 실행 (Login + Game + UGP Bridge + Nginx)
docker compose up -d --build
docker compose ps
```

## 3. 방화벽 오픈 (UFW / 클라우드 보안 그룹)
- `80/tcp`, `443/tcp` (Nginx HTTPS & WebSocket `/ws`)

## 4. ONETORIA UGP 브리지 동작 테스트

```bash
# 헬스 체크
curl http://localhost/ugp-bridge/health

# 보스 처치 보상 테스트 (내부 컨테이너 또는 서버에서 호출)
curl -X POST http://localhost:10008/api/openmmo/reward \
  -H "Content-Type: application/json" \
  -H "X-Onetoria-Secret: YOUR_BRIDGE_SECRET" \
  -d '{"email":"player@example.com","eventType":"BOSS_KILL","eventId":"boss_001","score":1500}'
```

정상 응답 시 해당 회원의 Supabase `ugp_ledger`, `ugp_accounts`, `onetoria_users(EXP/레벨)`에 즉시 적립됩니다.

## 5. 커스텀 3D 에셋 (Cloudflare R2 연결)
1. Cloudflare R2 무료 버킷(10GB 무료, Egress 0원) 생성 후 퍼블릭 도메인 연결 (예: `https://assets.onetoria.io`)
2. `nginx/nginx.conf`의 `/models/` 및 `/audio/` 리다이렉트 주소를 `https://assets.onetoria.io/...`로 변경 후 `docker compose restart nginx`
