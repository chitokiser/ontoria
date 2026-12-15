// ============================================================
// 오른쪽 도구 버튼 묶기 (적용자: Claude, 2026-12-04)
//  비슷한 기능끼리 버튼 하나로 묶고, 열린 창 위쪽에 탭 줄을 붙여 같은 묶음 안에서 바로 오간다.
//  - 묶음의 대표 버튼(🏰 ⚔️ 🎯 🤝)은 원래 버튼 그대로 두고, 나머지 버튼은 숨긴 채 DOM에 남겨
//    기존 열기 로직·배지 갱신 코드를 전혀 바꾸지 않는다.
//  - 숨긴 버튼의 배지(알림 수)는 대표 버튼의 작은 점 배지로 모아 보여 준다.
//  - 📡 GPS · 🛰️ 지도 · 🔊 소리 · 📘 가이드는 ⚙️ 설정 버튼의 작은 메뉴로 옮긴다.
// ============================================================
(() => {
  const GROUPS = [
    { head: "openTerrBtn", tabs: [["openTerrBtn", "🏰 영지 관리"], ["openEmpireBtn", "👑 내 영지 목록"], ["openArmyBtn", "🪖 소환·귀환"]] },
    { head: "openRpgBtn", tabs: [["openRpgBtn", "⚔️ 캐릭터"], ["openMarketBtn", "🏪 거래소"]] },
    { head: "openMissionBtn", tabs: [["openMissionBtn", "🎯 미션"], ["openBossRaidBtn", "🐉 보스 레이드"], ["openMainStationBtn", "🚂 메인역 특급"], ["openSeasonBtn", "🏆 시즌 랭킹"]] },
    { head: "openGuildBtn", tabs: [["openGuildBtn", "🤝 길드"], ["openBountyBtn", "💀 현상수배"], ["openCombatLogBtn", "📜 전투 기록"]] }
  ];
  const SETTINGS = [["gpsBtn", "GPS 위치 동기화"], ["layerBtn", "지도 종류 전환"], ["soundBtn", "효과음 켜기/끄기"], ["openGuideBtn", "게임 가이드"]];

  const $ = (id) => document.getElementById(id);
  const btnModal = new Map(); // 버튼 id -> 열리는 모달 id (처음 열 때 알아냄)
  const btnGroup = new Map(); // 버튼 id -> 묶음
  GROUPS.forEach((g) => g.tabs.forEach(([id]) => btnGroup.set(id, g)));

  function setup() {
    const dock = document.querySelector(".tool-dock");
    if (!dock || dock.dataset.grouped) return;
    dock.dataset.grouped = "1";

    const store = document.createElement("div");
    store.hidden = true;
    store.id = "dockHiddenButtons";
    dock.appendChild(store);

    // 1) 묶음 멤버(대표 제외) 숨기기 + 대표 버튼 안내 문구
    GROUPS.forEach((g) => {
      const head = $(g.head);
      if (!head) return;
      head.title = `${g.tabs.map((t) => t[1]).join(" · ")}`;
      head.style.position = "relative";
      const dot = document.createElement("span");
      dot.className = "grp-dot";
      dot.style.display = "none";
      head.appendChild(dot);
      g.dot = dot;
      g.tabs.forEach(([id]) => {
        if (id === g.head) return;
        const b = $(id);
        if (b) store.appendChild(b);
      });
    });

    // 2) ⚙️ 설정 버튼 + 메뉴
    const gear = document.createElement("button");
    gear.className = "round-btn";
    gear.type = "button";
    gear.id = "openSettingsMenuBtn";
    gear.title = "설정 · GPS · 지도 · 소리 · 가이드";
    gear.textContent = "⚙️";
    const menu = document.createElement("div");
    menu.className = "dock-menu";
    menu.id = "dockSettingsMenu";
    SETTINGS.forEach(([id, label]) => {
      const src = $(id);
      if (!src) return;
      const item = document.createElement("button");
      item.type = "button";
      item.className = "dock-menu-item";
      item.dataset.target = id;
      item.innerHTML = `<span class="ic"></span><span>${label}</span>`;
      item.addEventListener("click", (e) => {
        e.stopPropagation();
        src.click();
        refreshMenu();
        if (id === "openGuideBtn") menu.classList.remove("open");
      });
      menu.appendChild(item);
      store.appendChild(src);
    });
    const findMe = $("findMeBtn");
    if (findMe && findMe.nextSibling) dock.insertBefore(gear, findMe.nextSibling);
    else dock.insertBefore(gear, store);
    document.body.appendChild(menu);

    function refreshMenu() {
      menu.querySelectorAll(".dock-menu-item").forEach((it) => {
        const src = $(it.dataset.target);
        it.querySelector(".ic").textContent = (src?.textContent || "").trim().slice(0, 2) || "•";
        it.classList.toggle("on", Boolean(src?.classList.contains("on") || src?.classList.contains("active")));
      });
    }
    gear.addEventListener("click", (e) => {
      e.stopPropagation();
      const r = gear.getBoundingClientRect();
      menu.style.top = `${Math.max(8, Math.min(window.innerHeight - 220, r.top - 6))}px`;
      menu.style.right = `${Math.round(window.innerWidth - r.left + 8)}px`;
      refreshMenu();
      menu.classList.toggle("open");
    });
    document.addEventListener("click", (e) => {
      if (!menu.contains(e.target)) menu.classList.remove("open");
    });

    // 3) 열린 창에 탭 줄 붙이기
    GROUPS.forEach((g) => g.tabs.forEach(([id]) => {
      const b = $(id);
      if (!b) return;
      b.addEventListener("click", () => {
        const before = new Set([...document.querySelectorAll(".modal-bg.open")].map((m) => m.id));
        setTimeout(() => {
          const opened = [...document.querySelectorAll(".modal-bg.open")].find((m) => !before.has(m.id)) ||
            (btnModal.get(id) ? $(btnModal.get(id)) : null);
          if (opened?.id) {
            btnModal.set(id, opened.id);
            attachTabs(opened, g, id);
          }
        }, 60);
      }, true);
    }));

    // 4) 숨긴 버튼 배지를 대표 버튼 점 배지로 모으기
    const updateDots = () => {
      GROUPS.forEach((g) => {
        if (!g.dot) return;
        const head = $(g.head);
        // 캐릭터 버튼은 얼굴 이미지를 갱신할 때 내용을 비우므로 점 배지를 다시 붙인다
        if (head && !head.contains(g.dot)) head.appendChild(g.dot);
        let n = 0, alert = false;
        g.tabs.forEach(([id]) => {
          if (id === g.head) return;
          const badge = $(id)?.querySelector(".slot-badge");
          if (!badge || badge.style.display === "none") return;
          const v = parseInt(badge.textContent, 10);
          if (Number.isFinite(v) && v > 0) n += v; else alert = true;
        });
        g.dot.style.display = n || alert ? "" : "none";
        g.dot.textContent = n ? String(n) : "!";
      });
    };
    new MutationObserver(updateDots).observe(store, { subtree: true, attributes: true, childList: true, characterData: true });
    updateDots();
    setInterval(updateDots, 3000);
  }

  function attachTabs(modal, group, activeId) {
    const card = modal.querySelector(".modal-card") || modal.firstElementChild;
    if (!card) return;
    let strip = card.querySelector(":scope > .dock-tabs");
    if (!strip) {
      strip = document.createElement("div");
      strip.className = "dock-tabs";
      card.insertBefore(strip, card.firstChild);
    }
    strip.innerHTML = "";
    group.tabs.forEach(([id, label]) => {
      if (!$(id)) return;
      const t = document.createElement("button");
      t.type = "button";
      t.textContent = label;
      if (id === activeId) t.classList.add("active");
      const badge = $(id)?.querySelector(".slot-badge");
      if (id !== activeId && badge && badge.style.display !== "none") {
        const d = document.createElement("i");
        d.textContent = badge.textContent || "!";
        t.appendChild(d);
      }
      t.addEventListener("click", () => {
        if (id === activeId) return;
        group.tabs.forEach(([gid]) => {
          const mid = btnModal.get(gid);
          if (mid) $(mid)?.classList.remove("open");
        });
        modal.classList.remove("open");
        $(id).click();
      });
      strip.appendChild(t);
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setup);
  else setup();
})();
