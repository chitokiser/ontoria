// 마이월드 (My World) — Handcrafted Dark-Fantasy Vector SVG HUD & Skill Icon System
// OS 시스템 이모지를 전면 대체하여 모바일·PC 어디서나 일관되고 한눈에 구분되는 프리미엄 RPG 아이콘 제공

const DEFS_ID = "mwIconSvgDefs";

/**
 * 공통 메탈릭 · 아케인 그라데이션 <defs>를 document.body에 1회 주입
 */
export function ensureHudIconDefs() {
  if (typeof document === "undefined" || document.getElementById(DEFS_ID)) return;
  const wrap = document.createElement("div");
  wrap.innerHTML = `<svg id="${DEFS_ID}" aria-hidden="true" style="position:absolute;width:0;height:0;overflow:hidden;pointer-events:none">
    <defs>
      <linearGradient id="mw-g-gold" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#fef08a"/>
        <stop offset="48%" stop-color="#f59e0b"/>
        <stop offset="100%" stop-color="#b45309"/>
      </linearGradient>
      <linearGradient id="mw-g-steel" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#f8fafc"/>
        <stop offset="50%" stop-color="#94a3b8"/>
        <stop offset="100%" stop-color="#475569"/>
      </linearGradient>
      <linearGradient id="mw-g-cyan" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#a5f3fc"/>
        <stop offset="50%" stop-color="#38bdf8"/>
        <stop offset="100%" stop-color="#0284c7"/>
      </linearGradient>
      <linearGradient id="mw-g-crimson" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#fda4af"/>
        <stop offset="48%" stop-color="#f43f5e"/>
        <stop offset="100%" stop-color="#9f1239"/>
      </linearGradient>
      <linearGradient id="mw-g-fire" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#fef08a"/>
        <stop offset="45%" stop-color="#f97316"/>
        <stop offset="100%" stop-color="#dc2626"/>
      </linearGradient>
      <linearGradient id="mw-g-emerald" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#86efac"/>
        <stop offset="50%" stop-color="#10b981"/>
        <stop offset="100%" stop-color="#047857"/>
      </linearGradient>
      <linearGradient id="mw-g-violet" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#f0abfc"/>
        <stop offset="50%" stop-color="#a855f7"/>
        <stop offset="100%" stop-color="#6d28d9"/>
      </linearGradient>
      <linearGradient id="mw-g-frost" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#ffffff"/>
        <stop offset="45%" stop-color="#7dd3fc"/>
        <stop offset="100%" stop-color="#0369a1"/>
      </linearGradient>
      <linearGradient id="mw-g-holy" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#ffffff"/>
        <stop offset="55%" stop-color="#fde047"/>
        <stop offset="100%" stop-color="#ca8a04"/>
      </linearGradient>
    </defs>
  </svg>`;
  document.body.prepend(wrap.firstElementChild);
}

function svg(body, cls = "") {
  return `<svg class="mw-ic ${cls}" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${body}</svg>`;
}

// ============================================================
// 1. HUD & Tool Dock Custom Vector Icons
// ============================================================
export const HUD_ICONS = {
  // 영지 관리 (성채)
  territory: svg(`
    <path d="M4 20V9h3V6h2v2h2V6h2v2h2V6h2v3h3v11H4Z" fill="url(#mw-g-gold)" stroke="#1e1204" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M9.5 20v-4.5a2.5 2.5 0 0 1 5 0V20" fill="#1e1204"/>
    <path d="M7 12h1.5M15.5 12H17" stroke="#fef9c3" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M12 6V2.5M12 2.5l4 1.4-4 1.4" stroke="#fef08a" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
  `),

  // 캐릭터 / RPG (교차 검 & 방패 문장)
  rpg: svg(`
    <path d="M12 3l7 3v5.5c0 4.4-2.9 7.8-7 9.5-4.1-1.7-7-5.1-7-9.5V6l7-3Z" fill="url(#mw-g-cyan)" stroke="#082f49" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M12 5.5l4.5 2v4c0 3-1.9 5.3-4.5 6.6-2.6-1.3-4.5-3.6-4.5-6.6v-4l4.5-2Z" fill="#0f172a" fill-opacity="0.45"/>
    <path d="M12 7.5v9M9 11h6" stroke="#f0f9ff" stroke-width="1.8" stroke-linecap="round"/>
  `),

  // 내 위치 (정밀 조준 나침반)
  locate: svg(`
    <circle cx="12" cy="12" r="6.5" stroke="url(#mw-g-gold)" stroke-width="2"/>
    <path d="M12 2.5v3.2M12 18.3v3.2M2.5 12h3.2M18.3 12h3.2" stroke="#fef08a" stroke-width="2" stroke-linecap="round"/>
    <path d="M12 8.8l3.2 3.2-3.2 3.2-3.2-3.2L12 8.8Z" fill="#fef08a" stroke="#451a03" stroke-width="0.9"/>
  `),

  // 내 수도 본진 워프 (왕관 첨탑 성채)
  capital: svg(`
    <path d="M12 2.5l2.2 4.5h-4.4L12 2.5Z" fill="#fef08a"/>
    <path d="M6 20V10l6-3.5L18 10v10H6Z" fill="url(#mw-g-gold)" stroke="#271303" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M3.5 20v-6.5L6 12v8H3.5ZM20.5 20v-6.5L18 12v8h2.5Z" fill="#d97706" stroke="#271303" stroke-width="1.1" stroke-linejoin="round"/>
    <path d="M10 20v-4a2 2 0 1 1 4 0v4" fill="#1e1204"/>
    <circle cx="12" cy="11.2" r="1.4" fill="#fffbeb"/>
  `),

  // 그룹 1: 콘텐츠·이벤트 (빛나는 4각 별 문장)
  group_content: svg(`
    <path d="M12 2.5l2.5 6.8 6.8 2.7-6.8 2.7L12 21.5l-2.5-6.8L2.7 12l6.8-2.7L12 2.5Z" fill="url(#mw-g-violet)" stroke="#fef08a" stroke-width="1.2" stroke-linejoin="round"/>
    <circle cx="12" cy="12" r="2.3" fill="#fef9c3"/>
  `),

  // 프리즌 어비스 (고딕 얼음 첨탑 던전)
  frozen_abyss: svg(`
    <path d="M12 2.2L15.2 9h-1.4l1.8 4.8h-1.4l2.3 6.7h-9l2.3-6.7H8.4L10.2 9H8.8L12 2.2Z" fill="url(#mw-g-frost)" stroke="#082f49" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M10.3 20.5v-3.5a1.7 1.7 0 0 1 3.4 0v3.5" fill="#0c4a6e"/>
    <ellipse cx="12" cy="5.8" rx="6.2" ry="1.8" stroke="#7dd3fc" stroke-width="1.2" stroke-opacity="0.85"/>
  `),

  // 용의 둥지 (브로모 화산 & 화염룡 던전)
  dragon_lair: svg(`
    <path d="M3.5 20.5L9.5 7.5l2.5 2.4 2.5-2.4 6 13H3.5Z" fill="url(#mw-g-crimson)" stroke="#450a0a" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M9.5 7.5C9.5 4.8 11.2 3 12 2.2c.8.8 2.5 2.6 2.5 5.3 0 1.3-.9 2.4-2.5 2.4s-2.5-1.1-2.5-2.4Z" fill="#fde047" stroke="#f97316" stroke-width="1"/>
    <path d="M9.8 20.5v-4.2a2.2 2.2 0 0 1 4.4 0v4.2" fill="#450a0a"/>
  `),

  // 보스 레이드 (뿔 달린 드래곤/보스 해골)
  boss_raid: svg(`
    <path d="M5 6.5C3.5 9 4 12 6.5 13.5l1.5 5 4 2 4-2 1.5-5C20 12 20.5 9 19 6.5c-1.8 2-3.5 2.5-7 2.5s-5.2-.5-7-2.5Z" fill="url(#mw-g-crimson)" stroke="#2a0710" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M6 7L4 3l4.5 2.5M18 7l2-4-4.5 2.5" stroke="#fde047" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M8.5 13.2l2 1.2-2 1M15.5 13.2l-2 1.2 2 1" stroke="#fef08a" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
  `),

  // 경기장 / 이어달리기 (콜로세움 트랙 & 월계관)
  relay: svg(`
    <ellipse cx="12" cy="14" rx="8.5" ry="5.5" fill="url(#mw-g-gold)" fill-opacity="0.22" stroke="url(#mw-g-gold)" stroke-width="1.8"/>
    <ellipse cx="12" cy="14" rx="4.8" ry="2.6" stroke="#fde68a" stroke-width="1.2" stroke-dasharray="2.5 2"/>
    <path d="M12 3.5v7M12 3.5l5 1.8-5 2" stroke="#fef08a" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
  `),

  // 나이트클럽 (네온 사운드 이퀄라이저 & 스파크)
  nightclub: svg(`
    <rect x="4" y="13" width="2.8" height="7" rx="1.4" fill="url(#mw-g-cyan)"/>
    <rect x="8.4" y="8" width="2.8" height="12" rx="1.4" fill="url(#mw-g-violet)"/>
    <rect x="12.8" y="5" width="2.8" height="15" rx="1.4" fill="#f472b6"/>
    <rect x="17.2" y="10.5" width="2.8" height="9.5" rx="1.4" fill="url(#mw-g-cyan)"/>
    <path d="M5.5 5.5l.8 1.7 1.7.8-1.7.8-.8 1.7-.8-1.7L3 8l1.7-.8.8-1.7Z" fill="#fef08a"/>
  `),

  // 일일 미션 (퀘스트 스크롤 & 완료 인장)
  mission: svg(`
    <path d="M6.5 4h11a1.5 1.5 0 0 1 1.5 1.5V19a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19V5.5A1.5 1.5 0 0 1 6.5 4Z" fill="#1e293b" stroke="url(#mw-g-gold)" stroke-width="1.6"/>
    <path d="M8.5 9h7M8.5 12.5h4.5" stroke="#cbd5e1" stroke-width="1.5" stroke-linecap="round"/>
    <circle cx="15.5" cy="15.5" r="3.4" fill="url(#mw-g-gold)" stroke="#0f172a" stroke-width="1"/>
    <path d="M14.2 15.5l1 1 2-2" stroke="#1e1204" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
  `),

  // 거래소 (황금 천칭 저울)
  market: svg(`
    <path d="M12 4v15M7 20h10M5.5 7.5h13" stroke="url(#mw-g-gold)" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M6.5 7.5L4 13.5h5L6.5 7.5ZM17.5 7.5L15 13.5h5l-2.5-6Z" stroke="#fde68a" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M4 13.5a2.5 2.5 0 0 0 5 0H4ZM15 13.5a2.5 2.5 0 0 0 5 0h-5Z" fill="url(#mw-g-cyan)"/>
    <circle cx="12" cy="4.5" r="1.5" fill="#fef08a"/>
  `),

  // 그룹 2: 제국·전투 (황금 제국 왕관)
  group_empire: svg(`
    <path d="M3.5 17.5L5 8l4.2 3.8L12 5.5l2.8 6.3L19 8l1.5 9.5H3.5Z" fill="url(#mw-g-gold)" stroke="#271303" stroke-width="1.2" stroke-linejoin="round"/>
    <rect x="4" y="18" width="16" height="2.4" rx="1.2" fill="#f59e0b" stroke="#271303" stroke-width="1"/>
    <circle cx="12" cy="13.5" r="1.5" fill="#f43f5e"/>
  `),

  // 내 영지 목록 (영토 깃발 & 육각 영지)
  empire: svg(`
    <path d="M12 13.5l7 2.8-7 3.7-7-3.7 7-2.8Z" fill="url(#mw-g-gold)" fill-opacity="0.35" stroke="url(#mw-g-gold)" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M10 15.5V4.5" stroke="#fef08a" stroke-width="1.9" stroke-linecap="round"/>
    <path d="M10 5l8.5 2.7L10 10.6V5Z" fill="url(#mw-g-crimson)" stroke="#fef08a" stroke-width="1" stroke-linejoin="round"/>
  `),

  // 군대 소환 (전쟁 투구)
  army: svg(`
    <path d="M12 3.5c-4.4 0-7.5 3.1-7.5 7.5v5.5l3.5 2.5v-4.5h8V19l3.5-2.5V11c0-4.4-3.1-7.5-7.5-7.5Z" fill="url(#mw-g-steel)" stroke="#0f172a" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M12 3.5V14M7.5 11h9" stroke="#0f172a" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M9 3.5c1.5-1.4 4.5-1.4 6 0" stroke="url(#mw-g-crimson)" stroke-width="2.2" stroke-linecap="round"/>
  `),

  // 길드 / 연맹 (에메랄드 동맹 방패)
  guild: svg(`
    <path d="M12 3l7 3v5.5c0 4.5-2.9 7.8-7 9.5-4.1-1.7-7-5-7-9.5V6l7-3Z" fill="url(#mw-g-emerald)" stroke="#022c22" stroke-width="1.2" stroke-linejoin="round"/>
    <circle cx="9.8" cy="11.5" r="2.3" stroke="#ecfdf5" stroke-width="1.6"/>
    <circle cx="14.2" cy="11.5" r="2.3" stroke="#fef08a" stroke-width="1.6"/>
  `),

  // 주간 시즌 랭킹 (황금 트로피)
  season: svg(`
    <path d="M7.5 4.5h9v5c0 2.7-2 4.8-4.5 4.8s-4.5-2.1-4.5-4.8v-5Z" fill="url(#mw-g-gold)" stroke="#271303" stroke-width="1.2"/>
    <path d="M7.5 6.5H5a2 2 0 0 0 2 3.5M16.5 6.5H19a2 2 0 0 1-2 3.5" stroke="#fde047" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M12 14.3V18M8.5 19.5h7" stroke="#fde047" stroke-width="2" stroke-linecap="round"/>
    <path d="M12 7l.7 1.4 1.5.2-1.1 1 .3 1.5-1.4-.7-1.4.7.3-1.5-1.1-1 1.5-.2L12 7Z" fill="#fffbeb"/>
  `),

  // 현상수배 (크림슨 표적 해골)
  bounty: svg(`
    <circle cx="12" cy="12" r="8.2" stroke="url(#mw-g-crimson)" stroke-width="1.6" stroke-dasharray="3 2"/>
    <path d="M12 6.8c-2.6 0-4.6 1.9-4.6 4.4 0 1.4.6 2.5 1.6 3.3V16h6v-1.5c1-.8 1.6-1.9 1.6-3.3 0-2.5-2-4.4-4.6-4.4Z" fill="#f8fafc" stroke="#450a0a" stroke-width="1"/>
    <circle cx="10.3" cy="11.2" r="1.1" fill="#dc2626"/>
    <circle cx="13.7" cy="11.2" r="1.1" fill="#dc2626"/>
    <path d="M10.5 16v1.5M12 16v1.5M13.5 16v1.5" stroke="#450a0a" stroke-width="1.1"/>
  `),

  // 전투 로그 (교차 검 연대기)
  combat_log: svg(`
    <path d="M6 4.5h12v15H6v-15Z" fill="#1e293b" stroke="url(#mw-g-steel)" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M9 9.5l6 6M15 9.5l-6 6" stroke="url(#mw-g-gold)" stroke-width="1.9" stroke-linecap="round"/>
    <path d="M8.5 6.8h7" stroke="#94a3b8" stroke-width="1.4" stroke-linecap="round"/>
  `),

  // 그룹 3: 지도·위치 (접힌 전술 지도)
  group_map: svg(`
    <path d="M3.5 6.5l5.5-2 6 2 5.5-2v13l-5.5 2-6-2-5.5 2v-13Z" fill="url(#mw-g-cyan)" fill-opacity="0.25" stroke="url(#mw-g-cyan)" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M9 4.5v13M15 6.5v13" stroke="#7dd3fc" stroke-width="1.3"/>
    <circle cx="12" cy="11" r="2" fill="#fef08a"/>
  `),

  // GPS 동기화 (위성 신호 비콘)
  gps: svg(`
    <circle cx="12" cy="12" r="2.4" fill="#fef08a"/>
    <path d="M8.2 8.2a5.4 5.4 0 0 0 0 7.6M15.8 8.2a5.4 5.4 0 0 1 0 7.6" stroke="url(#mw-g-cyan)" stroke-width="1.7" stroke-linecap="round"/>
    <path d="M5.4 5.4a9.3 9.3 0 0 0 0 13.2M18.6 5.4a9.3 9.3 0 0 1 0 13.2" stroke="#38bdf8" stroke-opacity="0.7" stroke-width="1.5" stroke-linecap="round"/>
  `),

  // 3D 맵 (아이소메트릭 3D 큐브 빌딩)
  map3d: svg(`
    <path d="M12 3.5L20 7.8v8.4L12 20.5 4 16.2V7.8L12 3.5Z" fill="url(#mw-g-cyan)" fill-opacity="0.24" stroke="url(#mw-g-cyan)" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M12 12l8-4.2M12 12L4 7.8M12 12v8.5" stroke="#bae6fd" stroke-width="1.5" stroke-linejoin="round"/>
  `),

  // 구글맵 레이어 전환 (겹쳐진 지도 레이어)
  map_layer: svg(`
    <path d="M12 4.5L20.5 9 12 13.5 3.5 9 12 4.5Z" fill="url(#mw-g-emerald)" stroke="#022c22" stroke-width="1.1" stroke-linejoin="round"/>
    <path d="M4.5 13l7.5 4 7.5-4" stroke="#7dd3fc" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M4.5 16.5l7.5 4 7.5-4" stroke="#38bdf8" stroke-opacity="0.7" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
  `),

  // 그룹 4: 설정 (정밀 기어)
  group_sys: svg(`
    <path d="M12 8.8a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4Z" stroke="#fef08a" stroke-width="1.7"/>
    <path d="M19.4 13.2v-2.4l-2-.5a5.6 5.6 0 0 0-.6-1.4l1.1-1.7-1.7-1.7-1.7 1.1a5.6 5.6 0 0 0-1.4-.6l-.5-2h-2.4l-.5 2a5.6 5.6 0 0 0-1.4.6L6.2 5.5 4.5 7.2l1.1 1.7a5.6 5.6 0 0 0-.6 1.4l-2 .5v2.4l2 .5c.1.5.3 1 .6 1.4l-1.1 1.7 1.7 1.7 1.7-1.1c.4.3.9.5 1.4.6l.5 2h2.4l.5-2c.5-.1 1-.3 1.4-.6l1.7 1.1 1.7-1.7-1.1-1.7c.3-.4.5-.9.6-1.4l2-.5Z" stroke="url(#mw-g-steel)" stroke-width="1.5" stroke-linejoin="round"/>
  `),

  // 효과음 ON
  sound_on: svg(`
    <path d="M4.5 9.5h3.5l4.5-4v13l-4.5-4H4.5v-5Z" fill="url(#mw-g-cyan)" stroke="#082f49" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M15.8 8.8a4.5 4.5 0 0 1 0 6.4M18.3 6.5a7.8 7.8 0 0 1 0 11" stroke="#bae6fd" stroke-width="1.7" stroke-linecap="round"/>
  `),

  // 효과음 OFF
  sound_off: svg(`
    <path d="M4.5 9.5h3.5l4.5-4v13l-4.5-4H4.5v-5Z" fill="#64748b" stroke="#0f172a" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M15.5 9.5l5 5M20.5 9.5l-5 5" stroke="#fb7185" stroke-width="2" stroke-linecap="round"/>
  `),

  // 가이드 / 도감 (마법서 코덱스)
  guide: svg(`
    <path d="M5 4.5A2.5 2.5 0 0 1 7.5 2H19v17.5H7.5A2.5 2.5 0 0 0 5 22V4.5Z" fill="url(#mw-g-cyan)" fill-opacity="0.28" stroke="url(#mw-g-cyan)" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M5 19.5A2.5 2.5 0 0 1 7.5 17H19" stroke="#bae6fd" stroke-width="1.5"/>
    <path d="M9.5 7h6M9.5 10.5h4.5" stroke="#fef08a" stroke-width="1.6" stroke-linecap="round"/>
  `),

  // 하단 그룹: 버프 · 탈것 (날개 달린 크리스탈 문장)
  group_buff: svg(`
    <path d="M12 3l4.5 7-4.5 11-4.5-11L12 3Z" fill="url(#mw-g-cyan)" stroke="#082f49" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M7.5 10L3 8l2 4.5 3.5 1M16.5 10L21 8l-2 4.5-3.5 1" stroke="url(#mw-g-gold)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M12 5.5v12" stroke="#e0f2fe" stroke-width="1.1"/>
  `),

  // 하단 그룹: 빠른 건설 (망치 & 렌치 교차)
  group_build: svg(`
    <path d="M6.5 17.5L15 9l2.5 2.5-8.5 8.5-2.5-2.5Z" fill="url(#mw-g-gold)" stroke="#271303" stroke-width="1.1" stroke-linejoin="round"/>
    <path d="M13 6l5 5-2 2-5-5 2-2Z" fill="url(#mw-g-steel)" stroke="#0f172a" stroke-width="1.1" stroke-linejoin="round"/>
    <path d="M5.5 7.5l3-3 3.5 3.5-3 3-3.5-3.5Z" fill="url(#mw-g-gold)" stroke="#271303" stroke-width="1.1" stroke-linejoin="round"/>
  `),

  // 도보 원정 (날개 달린 부츠)
  walk: svg(`
    <path d="M8 4h5v7l4.5 2.2c1.2.6 2 1.8 2 3.1V18H6.5v-4.5L8 10V4Z" fill="url(#mw-g-emerald)" stroke="#022c22" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M4 9.5l3.5-1.5M3.5 13l3.5-1" stroke="#fef08a" stroke-width="1.7" stroke-linecap="round"/>
    <path d="M6.5 18h13" stroke="#fef08a" stroke-width="1.6" stroke-linecap="round"/>
  `),

  // 드래곤 탑승 (비상하는 드래곤 실루엣)
  dragon: svg(`
    <path d="M3.5 14c2-4.5 5.5-7 8.5-6.5 2-2.5 5-3.5 8.5-2.5-1.8 1.8-2.2 3.4-1.5 5-2 .2-3.3 1.2-4 2.8 1.8 1.2 3 3 3.5 5.2-2.6-.5-4.7-1.6-6.2-3.2-1.8 1.8-4.5 2.6-8.8 1.7 1.3-.8 2-1.6 0-2.5Z" fill="url(#mw-g-fire)" stroke="#450a0a" stroke-width="1.2" stroke-linejoin="round"/>
    <circle cx="16.2" cy="8.2" r="1" fill="#fef08a"/>
  `),

  // 돈나무 (황금빛 잎 & 코인 나무)
  tree: svg(`
    <path d="M12 20v-7.5" stroke="#b45309" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M8.5 20h7" stroke="#d97706" stroke-width="1.8" stroke-linecap="round"/>
    <circle cx="12" cy="8.2" r="4.8" fill="url(#mw-g-emerald)" stroke="#022c22" stroke-width="1.1"/>
    <circle cx="7.8" cy="11.2" r="3.4" fill="url(#mw-g-emerald)" stroke="#022c22" stroke-width="1.1"/>
    <circle cx="16.2" cy="11.2" r="3.4" fill="url(#mw-g-emerald)" stroke="#022c22" stroke-width="1.1"/>
    <circle cx="12" cy="7.5" r="1.4" fill="#fde047"/>
    <circle cx="8.2" cy="11" r="1.2" fill="#fde047"/>
    <circle cx="15.8" cy="11" r="1.2" fill="#fde047"/>
  `),

  // 금광 (황금 곡괭이)
  mine: svg(`
    <path d="M6 18.5L16.2 8.3" stroke="url(#mw-g-gold)" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M8.5 5.2c3.8-.8 7.5.6 10.3 3.4.8.8 1.4 1.7 1.8 2.6l-2.6 1.2c-.8-1.4-2-2.6-3.4-3.4-1.4-.8-3-1.2-4.6-1.2L8.5 5.2Z" fill="url(#mw-g-steel)" stroke="#0f172a" stroke-width="1.1" stroke-linejoin="round"/>
    <path d="M16.5 16.5l2 2.5h-4l2-2.5Z" fill="#fde047"/>
  `),

  // 마이페이지 (유저 프로필 문장)
  mypage: svg(`
    <circle cx="12" cy="8.5" r="3.6" fill="url(#mw-g-cyan)"/>
    <path d="M5.5 19.5c.8-3.6 3.2-5.5 6.5-5.5s5.7 1.9 6.5 5.5" stroke="url(#mw-g-cyan)" stroke-width="2" stroke-linecap="round"/>
  `, "mw-ic-sm"),

  // 나가기 (포털 도어)
  exit: svg(`
    <path d="M10 5H6.5A1.5 1.5 0 0 0 5 6.5v11A1.5 1.5 0 0 0 6.5 19H10" stroke="#fca5a5" stroke-width="2" stroke-linecap="round"/>
    <path d="M14 8.5L18.5 12 14 15.5M18 12H9.5" stroke="#fb7185" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  `, "mw-ic-sm"),

  // 아이템 줍기 (보물 상자/반짝임)
  pickup: svg(`
    <path d="M4.5 10.5h15v8a1.5 1.5 0 0 1-1.5 1.5H6a1.5 1.5 0 0 1-1.5-1.5v-8Z" fill="url(#mw-g-gold)" stroke="#271303" stroke-width="1.2"/>
    <path d="M4.5 10.5l2-4.5h11l2 4.5" fill="#d97706" stroke="#271303" stroke-width="1.2" stroke-linejoin="round"/>
    <rect x="10.5" y="10.5" width="3" height="3.8" rx="0.8" fill="#fef9c3"/>
  `, "mw-ic-sm"),

  // 영지 위기 (경고 방패)
  crisis: svg(`
    <path d="M12 3l7 3v5.5c0 4.5-2.9 7.8-7 9.5-4.1-1.7-7-5-7-9.5V6l7-3Z" fill="url(#mw-g-crimson)" stroke="#450a0a" stroke-width="1.2"/>
    <path d="M12 8v5" stroke="#fff" stroke-width="2.1" stroke-linecap="round"/>
    <circle cx="12" cy="16" r="1.2" fill="#fff"/>
  `, "mw-ic-sm")
};

export function getHudIconSvg(key) {
  return HUD_ICONS[key] || HUD_ICONS.group_content;
}

// ============================================================
// 2. All 30 Class Skill Custom Vector Icons + Elemental Themes
// ============================================================
const SKILL_SVGS = {
  // --- 발키리 (Valkyrie) ---
  vk_slash: [
    "sk-gold",
    svg(`
      <path d="M19.5 4.5L9.5 14.5M19.5 4.5l-4.2.8-6.8 6.8" stroke="url(#mw-g-gold)" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M7.5 12.5l4 4M5 19l3.5-3.5" stroke="#fef08a" stroke-width="2.1" stroke-linecap="round"/>
      <path d="M5.5 7.5c2.5-2.5 7.5-3 11.5-.5" stroke="#fde047" stroke-opacity="0.7" stroke-width="1.4" stroke-linecap="round"/>
    `)
  ],
  vk_spear: [
    "sk-cyan",
    svg(`
      <path d="M13.5 2.5L6 13h5.5l-1 8.5L18 11h-5.5l1-8.5Z" fill="url(#mw-g-cyan)" stroke="#082f49" stroke-width="1.2" stroke-linejoin="round"/>
      <path d="M12.5 6.5l-3 5h3.2" stroke="#ffffff" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
    `)
  ],
  vk_bash: [
    "sk-steel",
    svg(`
      <path d="M12 3.5l7 2.8v5.2c0 4.3-2.9 7.5-7 9.2-4.1-1.7-7-4.9-7-9.2V6.3l7-2.8Z" fill="url(#mw-g-steel)" stroke="#0f172a" stroke-width="1.3"/>
      <path d="M12 7v8M8.5 11h7" stroke="#fef08a" stroke-width="1.8" stroke-linecap="round"/>
    `)
  ],
  vk_cry: [
    "sk-gold",
    svg(`
      <path d="M5 14.5l11-6v10l-11-4Z" fill="url(#mw-g-gold)" stroke="#271303" stroke-width="1.2" stroke-linejoin="round"/>
      <path d="M18.2 9.5a5 5 0 0 1 0 8M20.3 7.5a8 8 0 0 1 0 12" stroke="#fef08a" stroke-width="1.6" stroke-linecap="round"/>
    `)
  ],
  vk_meteor: [
    "sk-crimson",
    svg(`
      <path d="M18.5 4.5L12 11M20 8.5l-5 5M14.5 3.5l-4.5 4.5" stroke="#fde047" stroke-width="1.8" stroke-linecap="round"/>
      <circle cx="9.5" cy="14.5" r="5.2" fill="url(#mw-g-fire)" stroke="#450a0a" stroke-width="1.2"/>
      <circle cx="8.5" cy="13.5" r="1.8" fill="#fef9c3"/>
    `)
  ],

  // --- 기사 (Paladin Knight) ---
  pk_slash: [
    "sk-steel",
    svg(`
      <path d="M18.5 4L8.5 14l2.5 2.5L21 6.5 18.5 4Z" fill="url(#mw-g-steel)" stroke="#0f172a" stroke-width="1.1"/>
      <path d="M6.5 12.5l5 5M4.5 19.5l3.5-3.5" stroke="url(#mw-g-gold)" stroke-width="2.1" stroke-linecap="round"/>
    `)
  ],
  pk_quake: [
    "sk-fire",
    svg(`
      <path d="M12 3.5v8.5M12 12l-4-3.5M12 12l4-3.5" stroke="url(#mw-g-gold)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M3.5 17.5l4-3 3 2.5 3.5-3.5 3 2.5 3.5-2" stroke="url(#mw-g-fire)" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
    `)
  ],
  pk_wall: [
    "sk-steel",
    svg(`
      <path d="M4.5 7h3v2.5h3V7h3v2.5h3V7h3v12.5h-15V7Z" fill="url(#mw-g-steel)" stroke="#0f172a" stroke-width="1.2" stroke-linejoin="round"/>
      <path d="M4.5 13.5h15M10 13.5v6M14 13.5v6" stroke="#334155" stroke-width="1.2"/>
    `)
  ],
  pk_taunt: [
    "sk-gold",
    svg(`
      <circle cx="12" cy="12" r="7.5" stroke="url(#mw-g-gold)" stroke-width="1.8" stroke-dasharray="3 2"/>
      <path d="M12 7v6.5" stroke="#fef08a" stroke-width="2.4" stroke-linecap="round"/>
      <circle cx="12" cy="16.8" r="1.4" fill="#fef08a"/>
    `)
  ],
  pk_judge: [
    "sk-holy",
    svg(`
      <path d="M12 2.5l2 5.5v10l-2 3-2-3V8l2-5.5Z" fill="url(#mw-g-holy)" stroke="#422006" stroke-width="1.2" stroke-linejoin="round"/>
      <path d="M6.5 10.5h11" stroke="#fef08a" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M5 6.5l2.5 2M19 6.5l-2.5 2" stroke="#fef9c3" stroke-width="1.5" stroke-linecap="round"/>
    `)
  ],

  // --- 사제 (Cleric Priest) ---
  cp_smite: [
    "sk-holy",
    svg(`
      <path d="M12 2.5l2.2 6.8 6.8 2.7-6.8 2.7L12 21.5l-2.2-6.8L3 12l6.8-2.7L12 2.5Z" fill="url(#mw-g-holy)" stroke="#422006" stroke-width="1.1"/>
    `)
  ],
  cp_heal: [
    "sk-emerald",
    svg(`
      <path d="M9.5 4.5h5v5h5v5h-5v5h-5v-5h-5v-5h5v-5Z" fill="url(#mw-g-emerald)" stroke="#022c22" stroke-width="1.2" stroke-linejoin="round"/>
      <circle cx="12" cy="12" r="1.8" fill="#ecfdf5"/>
    `)
  ],
  cp_flash: [
    "sk-holy",
    svg(`
      <circle cx="12" cy="12" r="4.2" fill="url(#mw-g-holy)"/>
      <path d="M12 2.5v3.2M12 18.3v3.2M2.5 12h3.2M18.3 12h3.2M5.3 5.3l2.3 2.3M16.4 16.4l2.3 2.3M18.7 5.3l-2.3 2.3M7.6 16.4l-2.3 2.3" stroke="#fef08a" stroke-width="1.8" stroke-linecap="round"/>
    `)
  ],
  cp_bless: [
    "sk-holy",
    svg(`
      <path d="M12 4.5c-3.8 0-6.8 2.4-6.8 5.4 0 2.5 1.8 4.4 4.3 5.2L12 20l2.5-4.9c2.5-.8 4.3-2.7 4.3-5.2 0-3-3-5.4-6.8-5.4Z" fill="url(#mw-g-holy)" fill-opacity="0.3" stroke="url(#mw-g-holy)" stroke-width="1.7"/>
      <path d="M12 7.5v5M9.5 10h5" stroke="#fffbeb" stroke-width="1.8" stroke-linecap="round"/>
    `)
  ],
  cp_heaven: [
    "sk-holy",
    svg(`
      <path d="M12 2.5v19M5.5 7.5l6.5 3.5 6.5-3.5M4.5 12.5l7.5 3 7.5-3" stroke="url(#mw-g-holy)" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="12" cy="6" r="2.2" fill="#ffffff"/>
    `)
  ],

  // --- 음유시인 (Bard Minstrel) ---
  bm_shot: [
    "sk-emerald",
    svg(`
      <circle cx="12" cy="12" r="7.5" stroke="url(#mw-g-emerald)" stroke-width="1.7"/>
      <circle cx="12" cy="12" r="3.6" stroke="#a7f3d0" stroke-width="1.5"/>
      <circle cx="12" cy="12" r="1.4" fill="#fef08a"/>
    `)
  ],
  bm_rain: [
    "sk-emerald",
    svg(`
      <path d="M7 4.5l-2 12M12 3.5l-2 13M17 5.5l-2 12" stroke="url(#mw-g-emerald)" stroke-width="1.9" stroke-linecap="round"/>
      <path d="M4.2 14.5l.8 2.5 2-1.5M9.2 14.5l.8 2.5 2-1.5M14.2 15.5l.8 2.5 2-1.5" stroke="#fef08a" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
    `)
  ],
  bm_discord: [
    "sk-violet",
    svg(`
      <path d="M9.5 16.5V6.5l8-2v10" stroke="url(#mw-g-violet)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="7.5" cy="16.8" r="2.3" fill="url(#mw-g-violet)"/>
      <circle cx="15.5" cy="14.8" r="2.3" fill="#f0abfc"/>
      <path d="M4 9.5l3 1.5-2.5 2" stroke="#fde047" stroke-width="1.5" stroke-linecap="round"/>
    `)
  ],
  bm_song: [
    "sk-violet",
    svg(`
      <path d="M10 17V5.5l7.5 2.5v3.5L10 9" fill="url(#mw-g-violet)" stroke="#f5d0fe" stroke-width="1.4" stroke-linejoin="round"/>
      <circle cx="8" cy="17.2" r="2.5" fill="url(#mw-g-gold)"/>
      <path d="M15.5 13.5l1 2 2 1-2 1-1 2-1-2-2-1 2-1 1-2Z" fill="#fef08a"/>
    `)
  ],
  bm_storm: [
    "sk-violet",
    svg(`
      <path d="M4.5 7.5h15M6.5 11.5h11M8.5 15.5h7M10.5 19.2h3" stroke="url(#mw-g-violet)" stroke-width="2.1" stroke-linecap="round"/>
      <path d="M16 5.5l2.5 2-2.5 2" stroke="#7dd3fc" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
    `)
  ],

  // --- 레인저 (Valkyrie Ranger) ---
  vr_aim: [
    "sk-emerald",
    svg(`
      <circle cx="12" cy="12" r="6.8" stroke="url(#mw-g-emerald)" stroke-width="1.8"/>
      <path d="M12 2.5v3.5M12 18v3.5M2.5 12H6M18 12h3.5" stroke="#86efac" stroke-width="1.8" stroke-linecap="round"/>
      <circle cx="12" cy="12" r="1.8" fill="#fef08a"/>
    `)
  ],
  vr_pierce: [
    "sk-emerald",
    svg(`
      <path d="M4.5 19.5L19 5M19 5h-5.5M19 5v5.5" stroke="url(#mw-g-emerald)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M6 14l4 4" stroke="#fef08a" stroke-width="1.8" stroke-linecap="round"/>
    `)
  ],
  vr_trap: [
    "sk-emerald",
    svg(`
      <path d="M4.5 14.5c0-4 3.4-7 7.5-7s7.5 3 7.5 7" stroke="url(#mw-g-steel)" stroke-width="2" stroke-linecap="round"/>
      <path d="M6.5 14.5l1.5-2.5 2 2.5 2-3 2 3 2-2.5 1.5 2.5" stroke="url(#mw-g-emerald)" stroke-width="1.7" stroke-linejoin="round"/>
      <path d="M4 17.5h16" stroke="#94a3b8" stroke-width="2" stroke-linecap="round"/>
    `)
  ],
  vr_poison: [
    "sk-emerald",
    svg(`
      <path d="M12 3.5c3.5 4.8 6 8.2 6 11.2a6 6 0 1 1-12 0c0-3 2.5-6.4 6-11.2Z" fill="url(#mw-g-emerald)" stroke="#022c22" stroke-width="1.2"/>
      <path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5" stroke="#fef08a" stroke-width="1.6" stroke-linecap="round"/>
    `)
  ],
  vr_hawk: [
    "sk-emerald",
    svg(`
      <path d="M3 10.5c3.5-3.2 6.5-3.2 9 0 2.5-3.2 5.5-3.2 9 0-2.5 2-4.8 3.2-6.5 3.6L12 19.5l-2.5-5.4C7.8 13.7 5.5 12.5 3 10.5Z" fill="url(#mw-g-emerald)" stroke="#022c22" stroke-width="1.2" stroke-linejoin="round"/>
      <circle cx="12" cy="11.5" r="1.4" fill="#fef08a"/>
    `)
  ],

  // --- 아크메이지 (Valkyrie Mage) ---
  vm_bolt: [
    "sk-violet",
    svg(`
      <circle cx="12" cy="12" r="5.5" fill="url(#mw-g-violet)" stroke="#f5d0fe" stroke-width="1.3"/>
      <circle cx="10.5" cy="10.5" r="1.8" fill="#ffffff" fill-opacity="0.8"/>
      <path d="M12 3v2M12 19v2M3 12h2M19 12h2" stroke="#c084fc" stroke-width="1.6" stroke-linecap="round"/>
    `)
  ],
  vm_ice: [
    "sk-frost",
    svg(`
      <path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9" stroke="url(#mw-g-frost)" stroke-width="1.9" stroke-linecap="round"/>
      <path d="M9.5 5.2L12 7l2.5-1.8M9.5 18.8L12 17l2.5 1.8" stroke="#e0f2fe" stroke-width="1.4" stroke-linecap="round"/>
      <circle cx="12" cy="12" r="2.2" fill="#ffffff"/>
    `)
  ],
  vm_fire: [
    "sk-fire",
    svg(`
      <path d="M12.5 3c.5 3.4-2.2 5.2-2.2 7.5 0 1.4 1 2.2 2 2.2 1.4 0 2.2-1.3 2.2-3 2.5 1.8 4 4.3 4 7a6.5 6.5 0 1 1-13 0c0-3.8 2.8-6.8 7-13.7Z" fill="url(#mw-g-fire)" stroke="#450a0a" stroke-width="1.2" stroke-linejoin="round"/>
      <path d="M12 13.5c1.5 1.2 2 2.4 2 3.5a2 2 0 1 1-4 0c0-1.1.7-2.2 2-3.5Z" fill="#fef08a"/>
    `)
  ],
  vm_chain: [
    "sk-cyan",
    svg(`
      <path d="M14.5 2.5L7 12h5l-1.5 9.5L18 11.5h-5l1.5-9Z" fill="url(#mw-g-cyan)" stroke="#082f49" stroke-width="1.2" stroke-linejoin="round"/>
      <path d="M4 7l2.5 1M19.5 15l-2.5 1" stroke="#fef08a" stroke-width="1.6" stroke-linecap="round"/>
    `)
  ],
  vm_meteor: [
    "sk-crimson",
    svg(`
      <path d="M19 4L11.5 11.5M20.5 8.5l-5 5M14.5 3.5L10 8" stroke="#fde047" stroke-width="1.8" stroke-linecap="round"/>
      <circle cx="9.2" cy="14.8" r="5.3" fill="url(#mw-g-crimson)" stroke="#450a0a" stroke-width="1.2"/>
      <circle cx="8.2" cy="13.8" r="2" fill="#fef08a"/>
    `)
  ]
};

/**
 * 스킬 ID에 맞는 커스텀 SVG와 속성 테마 클래스를 반환
 */
export function getSkillIconMeta(skillId) {
  const entry = SKILL_SVGS[skillId];
  if (entry) return { theme: entry[0], svg: entry[1] };
  return { theme: "sk-gold", svg: SKILL_SVGS.vk_slash[1] };
}

const INITIAL_SKILL_MAP = {
  slash: "vk_slash",
  lightning: "vk_spear",
  ice: "vm_ice",
  fire: "vm_fire",
  meteor: "vk_meteor"
};

/**
 * DOM 내 모든 [data-hud-icon] 호스트 요소 및 초기 스킬 슬롯에 커스텀 SVG 아이콘을 일괄 주입
 */
export function applyHudIcons(root = document) {
  ensureHudIconDefs();
  if (!root || !root.querySelectorAll) return;
  root.querySelectorAll("[data-hud-icon]").forEach((host) => {
    const key = host.dataset.hudIcon;
    if (!key) return;
    host.innerHTML = getHudIconSvg(key);
  });
  root.querySelectorAll(".skill-dock [data-skill]").forEach((btn) => {
    if (btn.querySelector(".mw-ic")) return;
    const mapped = INITIAL_SKILL_MAP[btn.dataset.skill] || btn.dataset.skill;
    const meta = getSkillIconMeta(mapped);
    btn.insertAdjacentHTML("afterbegin", meta.svg);
  });
}
