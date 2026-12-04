// ============================================================
// ⚔️ 전투 연출 강화 (Combat FX) — 적용자: Claude (v0.152)
//  - 피해 숫자 팝업(치명타 확대·흔들림), 타격 스파크·피격 번쩍임·넉백
//  - 몬스터 공격 시 돌진(런지) + 할퀴기 자국, 유저 피격 시 붉은 화면 테두리 + 캐릭터 흔들림
//  - 스킬 시전: 시전 마법진 + 화면 색 번쩍임 + 스킬별 잔상(번개 다중 낙뢰·빙결 파편·화염 잔불·메테오 균열)
//  - 처치: 파편 폭발 + 금화 튐
//  모든 요소는 지도 컨테이너 안에 절대 좌표로 붙고, 짧은 수명 뒤 스스로 제거됩니다(동시 개수 상한).
// ============================================================

let _map = null;
let _layer = null;
const MAX_LIVE = 140;
let live = 0;

export function initCombatFx(map) {
  _map = map;
  _layer = document.createElement("div");
  _layer.className = "cfx-layer";
  map.getContainer().appendChild(_layer);
}

function pt(lat, lng) {
  if (!_map || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return _map.latLngToContainerPoint([lat, lng]);
}

function add(el, lifeMs) {
  if (!_layer || live >= MAX_LIVE) return null;
  live++;
  _layer.appendChild(el);
  setTimeout(() => { el.remove(); live--; }, lifeMs);
  return el;
}

function div(cls, x, y, style = "") {
  const el = document.createElement("div");
  el.className = cls;
  el.style.cssText = `left:${x}px;top:${y}px;${style}`;
  return el;
}

function reduceMotion() {
  try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (_) { return false; }
}

// 피해 숫자 팝업
export function fxDamageNumber(lat, lng, value, opts = {}) {
  const p = pt(lat, lng);
  if (!p) return;
  const { crit = false, taken = false, heal = false, label = "" } = opts;
  const dx = (Math.random() - 0.5) * 34;
  const cls = `cfx-dmg${crit ? " crit" : ""}${taken ? " taken" : ""}${heal ? " heal" : ""}`;
  const el = div(cls, p.x, p.y - 26, `--dx:${dx}px;`);
  el.innerHTML = `${crit ? `<span class="cfx-crit-lbl">CRITICAL!</span>` : ""}${label ? `<span class="cfx-src">${label}</span>` : ""}${heal ? "+" : "-"}${Number(value).toLocaleString()}`;
  add(el, crit ? 1150 : 900);
}

// 타격 스파크 (방사형 선 + 충격파 링)
export function fxImpact(lat, lng, color = "#fde68a", big = false) {
  const p = pt(lat, lng);
  if (!p) return;
  const n = big ? 10 : 7;
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * 360 + Math.random() * 25;
    const len = (big ? 34 : 22) + Math.random() * 14;
    add(div("cfx-spark", p.x, p.y - 12, `--ang:${ang}deg;--len:${len}px;background:linear-gradient(90deg, #fff, ${color});`), 320);
  }
  add(div("cfx-ring", p.x, p.y - 12, `border-color:${color};${big ? "--sz:96px;" : ""}`), 380);
}

// 대상 마커 피격 번쩍임 + 넉백(공격자 반대 방향으로 살짝 밀림)
export function fxKnockback(markerEl, fromLat, fromLng, toLat, toLng, strength = 7) {
  if (!markerEl || reduceMotion()) return;
  const a = pt(fromLat, fromLng), b = pt(toLat, toLng);
  if (!a || !b) return;
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const kx = ((b.x - a.x) / len) * strength, ky = ((b.y - a.y) / len) * strength;
  const inner = markerEl.querySelector(".wm-marker") || markerEl.firstElementChild;
  if (!inner) return;
  inner.style.setProperty("--kx", `${kx}px`);
  inner.style.setProperty("--ky", `${ky}px`);
  inner.classList.remove("cfx-knock");
  void inner.offsetWidth;
  inner.classList.add("cfx-knock");
  setTimeout(() => inner.classList.remove("cfx-knock"), 260);
}

// 몬스터 → 대상 돌진 + 할퀴기 자국
export function fxLunge(markerEl, fromLat, fromLng, toLat, toLng, color = "#ef4444") {
  const a = pt(fromLat, fromLng), b = pt(toLat, toLng);
  if (markerEl && a && b && !reduceMotion()) {
    const inner = markerEl.querySelector(".wm-marker") || markerEl.firstElementChild;
    if (inner) {
      const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const reach = Math.min(18, len * 0.6);
      inner.style.setProperty("--lx", `${((b.x - a.x) / len) * reach}px`);
      inner.style.setProperty("--ly", `${((b.y - a.y) / len) * reach}px`);
      inner.classList.remove("cfx-lunge");
      void inner.offsetWidth;
      inner.classList.add("cfx-lunge");
      setTimeout(() => inner.classList.remove("cfx-lunge"), 360);
    }
  }
  if (b) {
    const rot = Math.random() * 60 - 30;
    setTimeout(() => add(div("cfx-claw", b.x, b.y - 16, `--rot:${rot}deg;--c:${color};`), 420), 120);
  }
}

// 유저 피격: 붉은 화면 테두리 + 캐릭터 흔들림 (피해 비율에 따라 강도)
export function fxPlayerHurt(playerEl, dmg, maxHp) {
  const ratio = Math.max(0.05, Math.min(1, dmg / Math.max(1, maxHp)));
  const v = document.createElement("div");
  v.className = "cfx-vignette";
  v.style.setProperty("--a", String(Math.min(0.85, 0.3 + ratio * 2.2)));
  document.body.appendChild(v);
  setTimeout(() => v.remove(), 420);
  if (playerEl && !reduceMotion()) {
    const inner = playerEl.querySelector(".wm-marker") || playerEl.firstElementChild;
    if (inner) {
      inner.classList.remove("cfx-hurt");
      void inner.offsetWidth;
      inner.classList.add("cfx-hurt");
      setTimeout(() => inner.classList.remove("cfx-hurt"), 320);
    }
  }
}

const SKILL_TINT = { slash: "#e2e8f0", lightning: "#7dd3fc", ice: "#a5f3fc", fire: "#fb923c", meteor: "#f97316" };

// 스킬 시전: 발밑 마법진 + 화면 색 번쩍임 + 스킬별 잔상
export function fxSkillCast(skillId, lat, lng, color, radiusPx = 120) {
  const p = pt(lat, lng);
  if (!p) return;
  const c = color || SKILL_TINT[skillId] || "#fde68a";
  add(div("cfx-circle", p.x, p.y, `--c:${c};--sz:${Math.max(70, Math.min(260, radiusPx * 1.2))}px;`), 900);
  const fl = document.createElement("div");
  fl.className = "cfx-flash";
  fl.style.setProperty("--c", c);
  document.body.appendChild(fl);
  setTimeout(() => fl.remove(), 360);

  if (skillId === "lightning") {
    for (let i = 0; i < 4; i++) {
      const ox = (Math.random() - 0.5) * radiusPx * 1.4, oy = (Math.random() - 0.5) * radiusPx * 0.9;
      setTimeout(() => {
        add(div("cfx-bolt", p.x + ox, p.y + oy, `--h:${180 + Math.random() * 120}px;`), 300);
        fxImpact(_map.containerPointToLatLng([p.x + ox, p.y + oy]).lat, _map.containerPointToLatLng([p.x + ox, p.y + oy]).lng, "#7dd3fc", false);
      }, i * 85);
    }
  } else if (skillId === "ice") {
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * 360;
      add(div("cfx-shard", p.x, p.y - 6, `--ang:${ang}deg;--dist:${radiusPx * (0.6 + Math.random() * 0.4)}px;`), 650);
    }
  } else if (skillId === "fire") {
    for (let i = 0; i < 10; i++) {
      const ox = (Math.random() - 0.5) * radiusPx * 1.2, oy = (Math.random() - 0.5) * radiusPx * 0.7;
      setTimeout(() => add(div("cfx-ember", p.x + ox, p.y + oy), 1100), i * 40);
    }
  } else if (skillId === "meteor") {
    setTimeout(() => {
      add(div("cfx-crack", p.x, p.y, `--sz:${Math.max(120, radiusPx * 1.3)}px;`), 1500);
      for (let i = 0; i < 16; i++) {
        const ang = Math.random() * 360;
        add(div("cfx-debris", p.x, p.y - 4, `--ang:${ang}deg;--dist:${40 + Math.random() * radiusPx}px;`), 750);
      }
    }, 380);
  } else if (skillId === "slash") {
    add(div("cfx-sweep", p.x, p.y - 12, `--c:${c};`), 330);
  }
}

// 처치: 파편 폭발 + 금화 튐
export function fxKill(lat, lng, color = "#fde047", coins = 5) {
  const p = pt(lat, lng);
  if (!p) return;
  fxImpact(lat, lng, color, true);
  for (let i = 0; i < coins; i++) {
    const dx = (Math.random() - 0.5) * 70;
    add(div("cfx-coin", p.x, p.y - 14, `--dx:${dx}px;--h:${30 + Math.random() * 26}px;animation-delay:${i * 35}ms;`), 800);
  }
  add(div("cfx-soul", p.x, p.y - 14), 900);
}
