// ============================================================
// 마이월드 (My World) 인터랙티브 도움말 챗봇 (FAQ + 키워드 검색)
// ============================================================

export const HELP_FAQ_LIST = [
  {
    id: "autoplay",
    chip: "🤖 자동 사냥(AUTO)?",
    title: "🤖 AI 자동 플레이 · 자리 비움 보상",
    keywords: ["자동", "오토", "auto", "자동사냥", "자동 사냥", "방치", "오프라인", "자리비움", "자리 비움", "봇", "ai"],
    answer:
      "1️⃣ 화면 <strong>왼쪽 아래 🤖 AUTO</strong> 버튼을 누르면 AI가 대신 플레이합니다: 주변 몬스터 사냥 · 전리품 줍기 · 물약 사용 · 안전 강화(무기 +5 / 방어구 +3까지만) · 스탯 배분 · 다 자란 돈나무 수확 · 골드 여유분으로 시설 배치.\n" +
      "➕ 빨간 물약·화살·초록 물약이 떨어지면 <strong>상점에서 자동 구매</strong>(파란 물약·정령탄은 설정에서 켜기), 버프 스킬·파란 물약 자동 사용, 먼 거리는 <strong>말 자동 탑승</strong>(말고삐 보유 시)과 초록 물약으로 빠르게 이동합니다.\n" +
      "2️⃣ 버튼을 <strong>길게 누르거나 ⚙️</strong>를 누르면 무엇을 자동으로 할지, 건설에 쓰지 않고 남겨둘 골드를 정할 수 있어요.\n" +
      "3️⃣ 게임을 꺼도 <strong>최대 8시간치 사냥 보상</strong>(골드·경험치)이 쌓여 다시 접속하면 받습니다. AUTO를 켠 채로 떠나면 ×1.5!\n" +
      "🛡️ 자동 모드는 <strong>다른 유저 공격 · 성 공격 · 선전포고 · 마정석/보호 주문서 사용</strong>을 절대 하지 않습니다. 지도를 직접 누르면 잠시 손을 뗐다가 다시 이어갑니다.",
    action: null
  },
  {
    id: "enchant",
    chip: "✨ 인챈트 하는법?",
    title: "✨ 장비 인챈트(강화) 하는 법",
    keywords: ["인챈트", "강화", "업글", "업그레이드", "무기서", "갑옷서", "보호서", "파괴", "주문서", "강화서", "enchant"],
    answer:
      "1️⃣ 우측 <strong>⚔️ 캐릭터 → ✨ 인챈트</strong> 탭으로 이동하세요.\n" +
      "2️⃣ 강화할 무기나 방어구를 선택하고 <strong>📜 무기 마법서 / 🛡️ 갑옷 마법서</strong>로 강화합니다.\n" +
      "3️⃣ 안전 구간 이후에는 실패 시 파괴 위험이 있으므로, 중요한 장비는 반드시 <strong>✨ 보호 주문서</strong>를 체크하고 강화하세요! (보호서 사용 시 실패해도 장비는 사라지지 않으며 강화 수치만 +0으로 초기화됩니다)\n" +
      "💡 <strong>꿀팁:</strong> 주문서는 몬스터 사냥·일일/주간 미션·4시간 보급 상자에서 얻을 수 있으며, 보호 주문서는 T5 이상 사냥과 주간/출석 보상으로 얻는 희귀 자원입니다.",
    action: { label: "⚔️ 캐릭터(인챈트) 바로 열기", btnId: "openRpgBtn" }
  },
  {
    id: "weapon",
    chip: "⚔️ 무기·장비 사는법?",
    title: "⚔️ 무기·방어구·소모품 구매하는 법",
    keywords: ["무기", "장비", "사는법", "구매", "상점", "갑옷", "활", "칼", "검", "방패", "거래소", "매각", "팔기", "장착"],
    answer:
      "1️⃣ 우측 <strong>⚔️ 캐릭터 → 🎒 장비/매각</strong> 탭 아래쪽 상점에서 무기·방어구·빨간물약·정령탄·화살·말고삐를 골드로 구매할 수 있습니다.\n" +
      "2️⃣ 가방의 장비는 <strong>더블클릭(모바일 더블탭)</strong>으로 즉시 장착/해제할 수 있습니다.\n" +
      "3️⃣ 다른 유저가 올린 고강화 장비나 희귀 장비는 <strong>⚔️ 캐릭터 → 🏪 거래소</strong>에서 구매하거나 내 장비를 판매할 수 있습니다.\n" +
      "4️⃣ <strong>보스 전용 희귀 16종 장비</strong>는 레이드 시작 1시간 전~후 1시간에 보스 옆에 나타나는 <strong>🧙‍♂️ 희귀 상인 NPC</strong>에게 💎 마정석으로 구매합니다.",
    action: { label: "🎒 상점·인벤토리 바로 열기", btnId: "openRpgBtn" }
  },
  {
    id: "siege",
    chip: "🏰 공성전 하는법?",
    title: "🏰 선전포고 & 공성전 하는 법",
    keywords: ["공성", "선전포고", "점령", "캐슬", "성", "학익진", "길드소환", "수비대", "대포", "투석기", "병력"],
    answer:
      "1️⃣ 적 성(AI 또는 타 유저 성)을 클릭해 <strong>📯 선전포고</strong>를 합니다. (선착순 독점 · <strong>10분 준비 후 30분간 공성 개시</strong>)\n" +
      "2️⃣ 공성 시간이 되면 성 위의 타이머가 <strong>🔥 공성전</strong>으로 바뀌고 상단에 대형 캐슬 HP 바가 나타납니다.\n" +
      "3️⃣ 성 주변의 <strong>수비 아처탑·캐논탑·경비대</strong>를 먼저 제압한 뒤 캐슬을 공격하세요! 모든 스킬(⚔️⚡❄️🔥☄️)과 정령탄(×1.5)이 캐슬에 적중합니다.\n" +
      "4️⃣ <strong>🏰 영지 → 🪖 군단 지휘</strong>에서 경비대·이동식 대포·투석기를 소환하면 <strong>🦅 학익진</strong> 진형으로 자동 돌격합니다.\n" +
      "5️⃣ 길드에 가입되어 있다면 상단 공성 바의 <strong>📯 길드원 공성 소환</strong> 버튼으로 길드원을 즉시 부를 수 있습니다!",
    action: { label: "🪖 군단 지휘 열기", btnId: "openArmyBtn" }
  },
  {
    id: "raid",
    chip: "🐉 레이드 보스 하는법?",
    title: "🐉 월드 보스 & 영주 소환 레이드 하는 법",
    keywords: ["레이드", "보스", "월드보스", "마정석", "희귀상인", "성당", "바르칸", "테라클래시", "드래곤", "빙결트롤", "그림자군주", "입장료"],
    answer:
      "1️⃣ <strong>정시 월드 보스:</strong> 매일 <strong>12시 · 20시 · 22시</strong>에 출현하며, 상단 붉은 배너의 <strong>⚡ 레이드 참전</strong> 버튼으로 즉시 워프할 수 있습니다.\n" +
      "2️⃣ <strong>영주 소환 레이드 5종 (🎯 퀘스트 → 🐉 보스 레이드):</strong>\n" +
      " • ❄️ 빙결 트롤 군주 (돈나무 50개 · 1일 쿨 · 💎50 · 입장료 1,000골드)\n" +
      " • 🪨 테라클래시 (매장량 100만+ 금광 · 2일 쿨 · 💎100 · 입장료 2,000골드)\n" +
      " • 🐉 고대 드래곤 (Lv.10 아처타워 10개 · 3일 쿨 · 💎200 · 입장료 4,000골드)\n" +
      " • 👤 그림자 군주 (Lv.10 캐논타워 10개 · 4일 쿨 · 💎400 · 입장료 8,000골드)\n" +
      " • 😈 바르칸 군주 (⛪ 성당 소유 · 5일 쿨 · 💎800 · 입장료 16,000골드)\n" +
      "3️⃣ 기여도 순위에 따라 <strong>💎 마정석</strong> 보상을 받으며, 레이드 전후 1시간 동안 보스 옆 <strong>🧙‍♂️ 희귀 상인 NPC</strong>가 열립니다!",
    action: { label: "🐉 보스 레이드 창 열기", btnId: "openBossRaidBtn" }
  },
  {
    id: "gold",
    chip: "🌳 돈나무·금광 골드 버는법?",
    title: "💰 골드 버는 법 (돈나무 · 금광 · 무역항 · 사냥)",
    keywords: ["골드", "돈", "돈나무", "금광", "광부", "항구", "무역항", "배", "수익", "수확", "버는법", "경제"],
    answer:
      "1️⃣ <strong>🌳 돈나무 (하단 🏗️ → 🌳):</strong> 1,000 골드로 심으면 새 묘목이 심어질 때마다 기존 나무가 +50 골드씩 자라며 <strong>최대 10,000 골드</strong>까지 수확 가능합니다.\n" +
      "2️⃣ <strong>⛏️ 금광 (하단 🏗️ → ⛏️):</strong> 500 골드로 건설하면 광부가 채굴해 성으로 자동 납품합니다. 금광을 클릭해 광부를 최대 5명까지 추가 고용할 수 있습니다.\n" +
      "3️⃣ <strong>⚓ 무역항:</strong> 강·바다·호수 영지에 건설(800 골드) 후 무역선/고깃배를 건조하면 배당 수익이 누적됩니다.\n" +
      "4️⃣ <strong>🚶 도보 원정 & 몬스터 사냥:</strong> 몬스터 처치·황금 고블린 포획·도보 원정(100m당 100골드)·일일 미션으로도 골드를 벌 수 있습니다!",
    action: { label: "🏰 영지 관리 열기", btnId: "openTerrBtn" }
  },
  {
    id: "consumables",
    chip: "⚡ 정령탄·물약 사용법?",
    title: "⚡ 정령탄 · ❤️ 빨간물약 · 🧪 초록물약 사용법",
    keywords: ["정령탄", "정탄", "물약", "빨간물약", "포션", "초록물약", "화살", "회복", "hp", "mp", "소모품"],
    answer:
      "1️⃣ <strong>❤️ HP 빨간 물약:</strong> 하단 바의 <strong>💚 포션 슬롯</strong>을 누르거나 키보드 <strong>6 또는 Q</strong>를 누르면 레벨과 관계없이 <strong>HP 2,500</strong>을 즉시 회복합니다. (상점 개당 50 골드 · 사냥 드롭)\n" +
      "2️⃣ <strong>⚡ 정령탄(정탄):</strong> 하단 <strong>🎒 버프 그룹 → ⚡ 정탄</strong>을 ON으로 켜두면 모든 공격(몬스터·공성·레이드·기승 포함) 시 1개씩 소모되며 <strong>피해 ×1.5 + 폭발 연출</strong>이 발동합니다!\n" +
      "3️⃣ <strong>🧪 초록 물약:</strong> 하단 <strong>🎒 → 🧪</strong> 클릭 시 60초간 이동 속도 1.8배 상승!\n" +
      "4️⃣ <strong>🏹 화살:</strong> 활 장착 시 원거리 사격에 필요하며 상점에서 구매할 수 있습니다.",
    action: { label: "🎒 상점에서 소모품 보기", btnId: "openRpgBtn" }
  },
  {
    id: "class_skills",
    chip: "⚔️ 직업별 스킬은?",
    title: "⚔️ 직업별 스킬 · MP 소모 · 단축키",
    keywords: ["스킬", "직업", "mp", "마나", "단축키", "궁극기", "버프", "힐"],
    answer:
      "하단 스킬칸 5개는 <strong>내 직업 전용 스킬</strong>로 채워집니다. 키보드 <strong>1~5</strong>로도 쓸 수 있어요.\n" +
      "· 1번 기본기는 MP 없이 사용, 2~5번은 <strong>최대 MP의 12~40%</strong>를 소모합니다. MP는 초당 조금씩 회복되니 아껴 쓰세요.\n" +
      "· 발키리: 천둥 창격 · 방패 돌진(기절) · 전장의 함성(공격 ×1.35) · 발할라 메테오(성채 피해 ×1.5)\n" +
      "· 기사: 대지 강타 · 철벽 방어(방어 ×2) · 도발의 외침(기절) · 성검 심판\n" +
      "· 사제: 치유의 빛(HP 30% 회복) · 정화의 섬광 · 신의 축복(공방 ×1.25) · 천상의 심판\n" +
      "· 음유시인: 화살비 · 불협화음(묶기) · 전투의 노래(공격 ×1.3) · 폭풍의 선율\n" +
      "· 레인저: 관통 화살 · 덫 설치(묶기) · 독화살 · 매의 눈 폭격\n" +
      "· 아크메이지: 빙결 폭풍 · 화염 폭발 · 연쇄 번개 · 메테오 스톰",
    action: null
  },
  {
    id: "mounts",
    chip: "🐴 말·드래곤 타는법?",
    title: "🐴 말고삐 & 🐉 드래곤 고삐 탑승법",
    keywords: ["말", "말고삐", "드래곤", "고삐", "탈것", "기마", "비행", "이동속도", "속도", "빠르게"],
    answer:
      "1️⃣ <strong>🐴 말고삐:</strong> RPG 상점에서 <strong>1,200 골드</strong>에 1회 구매 후 하단 <strong>🎒 → 🐴</strong> 버튼으로 탑승/하차! 이동 속도 <strong>×3(시속 60km)</strong>, 10m당 1 골드 소모.\n" +
      "2️⃣ <strong>🐉 드래곤 고삐:</strong> 영지 <strong>10개 이상</strong> 보유한 영주만 🧙‍♂️ 희귀 상인에게 <strong>💎 마정석 500개</strong>로 구매 가능! 하단 <strong>🎒 → 🐉</strong> 탑승 시 <strong>시속 100km 비행(물 위 통과) + 🔥 화염 브레스(피해 ×1.5)</strong>, 10m당 10 골드 소모.\n" +
      "⚠️ 도보 원정 모드(🚶)가 켜져 있을 때는 탈것 탑승이 제한됩니다.",
    action: { label: "⚔️ 상점(말고삐) 열기", btnId: "openRpgBtn" }
  },
  {
    id: "guild",
    chip: "🤝 길드·동맹 합동 공성?",
    title: "🤝 길드(연맹) 가입 & 합동 공성·방어",
    keywords: ["길드", "연맹", "동맹", "합동", "길드원", "방어", "지원", "무료이동", "워프"],
    answer:
      "1️⃣ 우측 <strong>🤝 대인 → 🤝 길드</strong>에서 길드를 창설하거나 기존 길드에 가입할 수 있습니다.\n" +
      "2️⃣ <strong>길드 혜택:</strong>\n" +
      " • 길드원 영지끼리 <strong>⚡ 무료 자유 이동(워프)</strong> 가능\n" +
      " • 동맹 성·타워·경비대·길드원 간 오사(아군 공격) 원천 차단\n" +
      " • 동맹 성이 공격받을 때 <strong>🛡️ 방어 출동</strong> 및 내 병력 지원 소환 가능\n" +
      " • 선전포고 시 같은 길드원이 공성권을 공유하며 <strong>📯 길드원 공성 소환</strong>으로 즉시 집결!",
    action: { label: "🤝 길드 창 열기", btnId: "openGuildBtn" }
  },
  {
    id: "walk",
    chip: "🚶 도보 원정 모드란?",
    title: "🚶 도보 원정 모드 (실제 걷기 사냥)",
    keywords: ["도보", "원정", "걷기", "만보기", "gps", "2배", "4배", "버프", "산책"],
    answer:
      "1️⃣ 하단 <strong>🎒 버프 그룹 → 🚶 도보원정</strong> 버튼으로 켜는 실제 걷기 사냥 모드입니다.\n" +
      "2️⃣ 켜기만 해도 <strong>공격력·방어력 ×2</strong>, 원정 중 2km 걸으면 최대 <strong>×4</strong>까지 상승합니다!\n" +
      "3️⃣ 실제 이동 <strong>100m당 100 골드</strong> 지급 (하루 최대 10km · 10,000 골드).\n" +
      "⚠️ 시속 20km 초과(차량 이동 등) 구간은 무효 처리되며, 지도 클릭 이동 대신 실제 GPS 주변 60m 목표만 공격합니다."
  },
  {
    id: "death",
    chip: "💀 죽었을 때 부활·드롭?",
    title: "💀 사망 시 패널티 · 부활 · 캐슬 안전지대",
    keywords: ["사망", "죽", "부활", "안전지대", "눕", "피", "체력", "드롭", "떨어", "패널티"],
    answer:
      "1️⃣ HP가 0이 되면 캐릭터가 바닥에 쓰러지며 <strong>부활 모달</strong>이 열립니다.\n" +
      "2️⃣ 사망 시 소지품 일부(물약 15%·미장착 장비 1개)가 바닥에 떨어져 10분간 남으므로 부활 후 다시 주울 수 있습니다.\n" +
      "3️⃣ <strong>캐슬 중심 반경 100m</strong>는 몬스터 접근 금지 안전지대이므로 부활 직후 몬스터에게 다시 죽지 않습니다.\n" +
      "💡 평시 방어 중인 적 경비병은 영지 경계를 벗어나면 추격을 즉시 중단합니다."
  },
  {
    id: "loot",
    chip: "🎁 바닥 아이템 줍기(F)?",
    title: "🎁 바닥 전리품 줍기 & 단축키 F",
    keywords: ["줍기", "바닥", "아이템", "전리품", "f키", "단축키", "드랍", "버리기", "루팅"],
    answer:
      "1️⃣ 몬스터를 처치하면 물약·마정석·주문서·장비가 <strong>지도 바닥에 직접 떨어집니다</strong>.\n" +
      "2️⃣ 반경 20m 안에서 키보드 <strong>F 키</strong>를 누르거나 화면의 <strong>🖐️ 줍기</strong> 버튼(또는 바닥 아이템 직접 클릭)으로 한 번에 주울 수 있습니다.\n" +
      "3️⃣ 몬스터 드롭은 <strong>2분 후</strong> 사라지니 빠르게 회수하세요! 가방에서 <strong>⬇️ 바닥에 버리기</strong>도 가능합니다."
  },
  {
    id: "exchange",
    chip: "💱 골드 ↔ GP 환전 방법?",
    title: "💱 마이월드 골드 ↔ ONETORIA GP 환전",
    keywords: ["환전", "gp", "마이페이지", "출금", "입금", "정산", "지갑", "코인"],
    answer:
      "1️⃣ 마이월드 인게임 화폐는 <strong>골드</strong>이며, 게임 종료 후 <strong>✕ 나가기</strong> 버튼을 누르면 서버에 안전하게 정산됩니다.\n" +
      "2️⃣ 메인 사이트의 <strong>마이페이지(mypage.html)</strong> → <strong>🗺️ 마이월드 골드 ↔ ONETORIA GP 환전</strong> 패널에서 1:1로 자유롭게 환전할 수 있습니다.\n" +
      "3️⃣ 💎 마정석은 메인 사이트 <strong>ONUT ↔ 마정석 브리지</strong>에서 1 ONUT = 1 마정석으로 교환합니다. (GP → USDT 출금은 지원하지 않으며, USDT는 금고에서 GP 충전에만 사용됩니다)"
  },
  {
    id: "beginner",
    chip: "🌱 초보자 시작 가이드?",
    title: "🌱 초보자 빠른 시작 4단계",
    keywords: ["초보", "처음", "시작", "어떻게", "뭐해", "가이드", "튜토리얼", "영지", "타일", "1티어", "t1"],
    answer:
      "1️⃣ <strong>주변 8방향 타일 확인:</strong> 처음 접속해도 내 GPS 주변 3×3(9칸)이 모두 보입니다. 기존 영주 영지 옆의 <strong>1티어(T1) AI 영지</strong>를 골라 이동하세요!\n" +
      "2️⃣ <strong>첫 수도 점령:</strong> T1 AI 성에 선전포고 후 점령하면 <strong>본진(수도) + 기본 돈나무 5그루 + 금광 1개</strong>가 자동 설치됩니다.\n" +
      "3️⃣ <strong>GPS 2배 버프 활용:</strong> 내 실제 GPS 위치 영지에서는 전투력이 <strong>2배(×2.0)</strong> 적용됩니다.\n" +
      "4️⃣ <strong>🎯 퀘스트 탭:</strong> 초보자 6단계 가이드·일일 출석·4시간 보급 상자를 챙기면 빠르게 성장합니다!",
    action: { label: "🎯 미션 & 초보자 가이드 열기", btnId: "openMissionBtn" }
  },
  {
    id: "bounty_season",
    chip: "🏆 시즌 랭킹 & 현상수배?",
    title: "🏆 주간 시즌 랭킹 & 💀 현상수배",
    keywords: ["랭킹", "시즌", "왕관", "칭호", "현상수배", "현상금", "악명", "복수", "pvp", "황금고블린", "고블린"],
    answer:
      "1️⃣ <strong>🏆 주간 시즌 랭킹 (🎯 → 🏆):</strong> 최다 영지·최고 레벨·주간 보스 딜량 TOP 3에게 매주 일요일 24시 결산 보상과 전용 칭호·왕관 오라를 지급합니다.\n" +
      "2️⃣ <strong>💀 현상수배 (🤝 → 💀):</strong> PvP 처치·타 영지 침공으로 악명이 30 이상이면 현상수배 영주가 되며, 처치 시 누적 현상금을 획득합니다. 복수 현상금도 걸 수 있습니다.\n" +
      "3️⃣ <strong>✨ 황금 고블린:</strong> 필드 몬스터 처치 시 5% 확률로 출현! 20초 안에 잡으면 2,000~4,000 골드 + 💎 마정석 1~2개를 드롭합니다!",
    action: { label: "🏆 시즌 랭킹 열기", btnId: "openSeasonBtn" }
  }
];

function normalizeText(str) {
  return String(str || "")
    .toLowerCase()
    .replace(/[?!.,~'"()\[\]{}\s]+/g, "");
}

export function findBestHelpFaq(query) {
  const raw = String(query || "").trim();
  if (!raw) return null;
  const norm = normalizeText(raw);
  const tokens = raw.toLowerCase().split(/[\s?!.,/]+/).filter((t) => t.length >= 1);

  let best = null;
  let bestScore = 0;

  for (const item of HELP_FAQ_LIST) {
    let score = 0;
    if (normalizeText(item.chip) === norm || normalizeText(item.title) === norm) {
      score += 100;
    }
    for (const kw of item.keywords) {
      const nkw = normalizeText(kw);
      if (!nkw) continue;
      if (norm.includes(nkw)) {
        score += nkw.length >= 3 ? 18 : 12;
      } else {
        for (const tk of tokens) {
          if (tk.length >= 2 && (nkw.includes(tk) || tk.includes(nkw))) {
            score += 8;
          }
        }
      }
    }
    if (score > bestScore) {
      bestScore = score;
      best = item;
    }
  }

  return bestScore >= 8 ? best : null;
}

export function initHelpChatbot({ onTriggerBtn } = {}) {
  const logEl = document.getElementById("helpChatLog");
  const chipsEl = document.getElementById("helpQuickChips");
  const inputEl = document.getElementById("helpChatInput");
  const sendBtn = document.getElementById("helpChatSendBtn");
  const tabBtns = document.querySelectorAll("[data-guide-tab]");
  const chatPane = document.getElementById("guideTabChat");
  const rulesPane = document.getElementById("guideTabRules");
  if (!logEl || !chipsEl || !inputEl || !sendBtn) return;

  function switchTab(tab) {
    tabBtns.forEach((b) => b.classList.toggle("active", b.dataset.guideTab === tab));
    if (chatPane) chatPane.style.display = tab === "chat" ? "flex" : "none";
    if (rulesPane) rulesPane.style.display = tab === "rules" ? "block" : "none";
  }
  tabBtns.forEach((b) => {
    b.onclick = () => switchTab(b.dataset.guideTab);
  });

  function appendMsg(role, html, action = null) {
    const row = document.createElement("div");
    row.className = `help-msg ${role}`;
    const bubble = document.createElement("div");
    bubble.className = "help-bubble";
    bubble.innerHTML = html.replace(/\n/g, "<br>");
    if (action && action.btnId) {
      const actBtn = document.createElement("button");
      actBtn.type = "button";
      actBtn.className = "help-act-btn";
      actBtn.textContent = action.label;
      actBtn.onclick = () => {
        document.getElementById("guideModal")?.classList.remove("open");
        if (typeof onTriggerBtn === "function") onTriggerBtn(action.btnId);
        else document.getElementById(action.btnId)?.click();
      };
      bubble.appendChild(actBtn);
    }
    row.appendChild(bubble);
    logEl.appendChild(row);
    logEl.scrollTop = logEl.scrollHeight;
  }

  function handleQuestion(text, presetItem = null) {
    const q = String(text || "").trim();
    if (!q) return;
    appendMsg("user", q.replace(/</g, "&lt;").replace(/>/g, "&gt;"));
    const match = presetItem || findBestHelpFaq(q);
    if (match) {
      appendMsg("bot", `<strong>${match.title}</strong>\n${match.answer}`, match.action || null);
    } else {
      appendMsg(
        "bot",
        "🤔 아직 정확한 답변을 찾지 못했어요! 아래 <strong>예상 질문 버튼</strong>을 눌러보시거나, 키워드(예: <em>인챈트, 무기, 공성, 레이드, 돈나무, 정령탄, 말, 드래곤, 길드, 도보, 부활, 환전</em>)로 질문해 주세요!"
      );
    }
  }

  // 예상 질문 칩 렌더링
  chipsEl.innerHTML = "";
  HELP_FAQ_LIST.forEach((item) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "help-chip";
    btn.textContent = item.chip;
    btn.onclick = () => handleQuestion(item.chip, item);
    chipsEl.appendChild(btn);
  });

  // 초기 인사말
  if (logEl.children.length === 0) {
    appendMsg(
      "bot",
      "👋 안녕하세요! <strong>마이월드 도우미</strong>입니다.\n궁금한 내용을 입력하거나 아래 <strong>자주 묻는 질문</strong>을 눌러보세요! (예: <em>인챈트 하는법? 무기 사는법? 공성 하는법? 레이드 하는법?</em>)"
    );
  }

  const submitInput = () => {
    const val = inputEl.value.trim();
    if (!val) return;
    inputEl.value = "";
    handleQuestion(val);
  };
  sendBtn.onclick = submitInput;
  inputEl.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      submitInput();
    }
  });
}
