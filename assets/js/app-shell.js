// ONETORIA 앱 셸 — 모바일(≤900px) 하단 탭바 + 웹 버전 관리 (탑 메뉴 왼쪽 표시)
//   웹 버전은 마이월드 게임 버전과 별도로 관리합니다 (v0.05부터 분리 관리).
//   버전 업데이트 시 아래 WEB_VERSION 1곳만 올리면 모든 웹 페이지 상단 좌측에 자동 반영됩니다.
(() => {
  const WEB_VERSION = "v0.08";
  window.ONETORIA_WEB_VERSION = WEB_VERSION;

  if (/\/games\//.test(location.pathname)) return;

  // 상단 메뉴 왼쪽(.navbar .nav-brand)에 웹 버전 배지 자동 표시/동기화
  const mountWebVersionBadge = () => {
    if (!document.getElementById("onetoriaWebVerStyle")) {
      const st = document.createElement("style");
      st.id = "onetoriaWebVerStyle";
      st.textContent = `
        .web-ver-pill {
          display: inline-flex; align-items: center; vertical-align: middle;
          margin-left: 6px; padding: 1px 6px; border-radius: 999px;
          font-family: "JetBrains Mono", monospace; font-size: 0.64rem; font-weight: 800;
          letter-spacing: 0.02em; line-height: 1.35;
          color: #38bdf8; background: rgba(56, 189, 248, 0.14);
          border: 1px solid rgba(56, 189, 248, 0.42);
        }
      `;
      document.head.appendChild(st);
    }
    const existing = document.querySelectorAll(".web-ver-pill, #webVersionTag");
    if (existing.length > 0) {
      existing.forEach((el) => { el.textContent = WEB_VERSION; });
      return;
    }
    const brandName = document.querySelector("header.navbar .nav-brand-name, .navbar .nav-brand-name");
    if (brandName) {
      const pill = document.createElement("span");
      pill.id = "webVersionTag";
      pill.className = "web-ver-pill";
      pill.title = "ONETORIA 웹 버전 (마이월드 게임 버전과 별도 관리)";
      pill.textContent = WEB_VERSION;
      brandName.appendChild(pill);
    }
  };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountWebVersionBadge);
  } else {
    mountWebVersionBadge();
  }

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
