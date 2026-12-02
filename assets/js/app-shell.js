// ONETORIA 앱 셸 — 모바일(≤900px)에서 네이티브 앱처럼 보이는 하단 탭바
//   홈 · 게임 · 대회 · Bank · 마이 / 현재 화면 표시 / 홈에서는 스크롤 위치에 따라 홈↔Bank 전환
//   게임 플레이 화면(/games/…)에는 붙이지 않습니다.
(() => {
  if (/\/games\//.test(location.pathname)) return;
  if (document.getElementById("appTabbar")) return;

  const ICONS = {
    home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
    game: '<rect x="2.5" y="7" width="19" height="11" rx="5.5"/><path d="M7 11v3M5.5 12.5h3"/><circle cx="16" cy="11.5" r="1" fill="currentColor" stroke="none"/><circle cx="18" cy="13.5" r="1" fill="currentColor" stroke="none"/>',
    trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7M10 17h4"/>',
    bank: '<path d="M3 9.5 12 4l9 5.5M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3.5 20.5h17"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'
  };

  const path = location.pathname.replace(/\/+$/, "") || "/";
  const onHome = path === "/" || /\/index(\.html)?$/.test(path);
  const tabs = [
    { key: "home", label: "홈", href: onHome ? "#top" : "./index.html", icon: ICONS.home, match: () => onHome },
    { key: "games", label: "게임", href: "./games.html", icon: ICONS.game, match: () => /\/games(\.html)?$/.test(path) },
    { key: "tournaments", label: "대회", href: "./tournaments.html", icon: ICONS.trophy, match: () => /\/tournaments(\.html)?$/.test(path) },
    { key: "bank", label: "Bank", href: onHome ? "#onut-bank" : "./index.html#onut-bank", icon: ICONS.bank, match: () => false },
    { key: "my", label: "마이", href: "./mypage.html", icon: ICONS.user, match: () => /\/mypage(\.html)?$/.test(path) }
  ];

  const nav = document.createElement("nav");
  nav.id = "appTabbar";
  nav.className = "app-tabbar";
  nav.setAttribute("aria-label", "주요 메뉴");
  nav.innerHTML = tabs.map((t) => `
    <a href="${t.href}" class="app-tab" data-tab="${t.key}"${t.match() ? ' aria-current="page"' : ""}>
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${t.icon}</svg>
      <span>${t.label}</span>
    </a>`).join("");
  document.body.appendChild(nav);
  document.body.classList.add("has-tabbar");

  const setActive = (key) => {
    nav.querySelectorAll(".app-tab").forEach((a) => {
      if (a.dataset.tab === key) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
  };

  // 홈 화면: ONUT Bank 섹션을 보는 동안에는 Bank 탭을 활성화
  if (onHome) {
    const bank = document.getElementById("onut-bank");
    if (bank && "IntersectionObserver" in window) {
      new IntersectionObserver((entries) => {
        for (const e of entries) setActive(e.isIntersecting ? "bank" : "home");
      }, { rootMargin: "-45% 0px -45% 0px" }).observe(bank);
    }
    nav.querySelector('[data-tab="home"]').addEventListener("click", (e) => {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: "smooth" });
      history.replaceState(null, "", location.pathname + location.search);
    });
  }
})();
