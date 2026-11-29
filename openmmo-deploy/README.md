# ONETORIA × OpenMMO VPS 배포 가이드

`Julian-adv/OpenMMO` (상업용 라이선스 협의 완료)를 **ONETORIA Supabase UGP 원장**과 연동하여 VPS/클라우드 서버에 배포하는 패키지입니다.

## 1. Windows에서 바로 실행하기 (Docker Desktop)

### 방법 A: 더블클릭 원클릭 실행 (추천)
1. **Docker Desktop** 실행
2. `openmmo-deploy` 폴더 안의 **`start-windows.bat`** 더블클릭
   - 처음 실행 시 `.env` 파일이 메모장으로 자동 열립니다 → `SUPABASE_SERVICE_ROLE_KEY`와 `BRIDGE_SECRET` 입력 후 저장
3. **`start-windows.bat`** 한 번 더 더블클릭 → `openmmo-login`, `openmmo-game`, `ugp-bridge`, `nginx` 4개 컨테이너 자동 기동!
4. 종료할 때는 **`stop-windows.bat`** 더블클릭

### 방법 B: PowerShell 명령어
```powershell
cd "G:\내 드라이브\project\onetoria\openmmo-deploy"
Copy-Item .env.example .env
notepad .env   # SUPABASE_SERVICE_ROLE_KEY, BRIDGE_SECRET 입력 후 저장
New-Item -ItemType Directory -Force terrain, certs | Out-Null
docker compose up -d --build
docker compose ps
```

### 외부 접속(공인 도메인) 연결 팁 (Windows PC / Windows 서버)
- **Cloudflare Tunnel (`cloudflared`)**을 쓰면 공유기 포트포워딩이나 고정 IP 없이도 무료 HTTPS 도메인(`https://mmo.onetoria.io`)으로 Windows의 `http://localhost:80`을 안전하게 외부 공개할 수 있습니다.

---

## 2. Linux VPS (Oracle Cloud / Hetzner / Vultr) 배포 순서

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
