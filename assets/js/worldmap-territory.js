// 영지 디펜스: 자동 수익 · 몬스터 습격 · 아처/캐논 타워 · 수리 · GP 상점
// 타워 에셋·연출·발사음은 bestclubvn /merchants 에서 가져옴
const IMG = "../assets/images/towers/";
const TOWERS = {
  ARCHER: { name: "아처 타워", icon: "🏹", img: `${IMG}tower.png`, cooldown: 2000, dmg: 220, flight: 340 },
  CANNON: { name: "캐논 타워", icon: "💣", img: `${IMG}tower2.png`, cooldown: 4000, dmg: 880, flight: 580 }
};
const TOWER_RANGE_M = 30;
const TOWER_OFFSETS = [[0.00016, 0], [-0.0001, 0.00018], [-0.0001, -0.00018]];
const OFFLINE_DAMAGE = [50, 25, 10, 0];
const STRUCTS = {
  TREE:   { icon: "🌳", name: "돈나무", mine: "내 돈나무", gold: 1200, gp: 35 },
  MINE:   { icon: "⛏️", name: "금광",   mine: "내 금광",   gold: 1800, gp: 55 },
  HARBOR: { icon: "⚓", name: "항구",   mine: "내 항구",   gold: 2400, gp: 75 }
};
const GOODS = [
  ["TREE", "🌳 GP 돈나무", 1000, "하루 35 GP"],
  ["MINE", "⛏️ GP 금광", 1500, "하루 55 GP"],
  ["HARBOR", "⚓ GP 항구", 2000, "하루 75 GP"],
  ["ARCHER", "🏹 아처 타워", 300, "2초마다 발사"],
  ["CANNON", "💣 캐논 타워", 300, "4초마다 강한 한 발"]
];

export function initTerritory(ctx) {
  const { map, L, supabase, state, banner, floatText, makeObjIcon, makeSpriteIcon, updateHUD, attackMonster,
          totalAtk, exclusive, flushSave, applyServerGold, renderStructureMarker, spawnRaider, distMeters,
          huntRadius, sfx } = ctx;
  const $ = (id) => document.getElementById(id);
  const raids = new Map();        // structureId -> { damage, startedAt, done }
  const towerMarkers = new Map(); // structureId -> [{ marker, kind, lat, lng, lastShotAt }]
  let ready = false;
  let busy = false;
  let items = {};
  const pendingBuy = {}; // 응답을 못 받은 구매는 같은 요청 ID로 재시도

  function decorate(s) {
    if (!ready) return;
    const meta = STRUCTS[s.struct_type];
    const broken = s.hp <= 0;
    s.marker.setIcon(makeObjIcon(broken ? "🪨" : meta.icon, broken ? "💥 수리 필요" : `${meta.mine} ❤️${s.hp}`, broken ? "boss" : "player"));
    const old = towerMarkers.get(s.id) || [];
    old.forEach((t) => map.removeLayer(t.marker));
    towerMarkers.set(s.id, (s.towers || []).slice(0, 3).map((kind, i) => {
      const lat = s.lat + TOWER_OFFSETS[i][0], lng = s.lng + TOWER_OFFSETS[i][1];
      const icon = L.divIcon({ className: "", html: `<img class="tower-img" src="${TOWERS[kind].img}" alt="${TOWERS[kind].name}">`, iconSize: [38, 38], iconAnchor: [19, 19] });
      return { kind, lat, lng, lastShotAt: old[i]?.lastShotAt || 0, marker: L.marker([lat, lng], { icon, interactive: false, zIndexOffset: 700 }).addTo(map) };
    }));
  }

  function applyStructure(row) {
    let s = state.structures.find((x) => x.id === row.id);
    if (s) Object.assign(s, row); else { s = row; state.structures.unshift(s); }
    renderStructureMarker(s);
    return s;
  }

  async function sync() {
    if (!state.authenticated || !supabase || document.hidden) return;
    let due = [];
    await exclusive(async () => {
      const { data, error } = await supabase.rpc("worldmap_sync_territory");
      if (error || !data?.ok) return; // SQL 적용 전에는 예전 방식 유지
      const first = !ready;
      ready = true;
      applyServerGold(Number(data.goldEarned || 0));
      state.gpBalance = Number(data.gpBalance ?? state.gpBalance);
      (data.structures || []).forEach(applyStructure);
      due = (data.structures || []).filter((r) => r.raidDue).map((r) => r.id);
      if (data.brokenNow > 0) banner(`💥 자리를 비운 사이 시설 ${data.brokenNow}곳이 부서졌습니다! 눌러서 수리하세요.`);
      else if ((data.goldEarned > 0 && first) || data.gpGranted > 0) {
        banner(`💰 영지 수익 입금 +${Number(data.goldEarned).toLocaleString()}G${data.gpGranted ? ` · +${data.gpGranted}GP` : ""}${data.offlineRaids ? ` (부재 중 습격 ${data.offlineRaids}회)` : ""}`);
      }
      updateHUD();
    });
    // 습격 시각은 서버가 판단 (기기 시계를 믿지 않음)
    state.structures.filter((s) => due.includes(s.id)).forEach(startRaid);
  }

  function startRaid(s) {
    if (raids.has(s.id)) return;
    const raid = { damage: 0, startedAt: Date.now(), done: false };
    raids.set(s.id, raid);
    // 사냥 반경 밖의 시설은 갈 수 없으므로 타워만으로 방어
    if (distMeters(state.player.gpsAnchorLat, state.player.gpsAnchorLng, s.lat, s.lng) > huntRadius - 80) {
      raid.damage = OFFLINE_DAMAGE[(s.towers || []).length];
      finishRaid(s.id);
      return;
    }
    for (let i = 0; i < 3; i++) spawnRaider(s);
    sfx.hurt();
    banner("🚨 몬스터가 내 시설을 습격합니다! 눌러서 처치하세요!");
  }

  function step(m, now) {
    const s = state.structures.find((x) => x.id === m.raid);
    if (!s || now < m.frozenUntil) return;
    if (distMeters(m.lat, m.lng, s.lat, s.lng) > 14) {
      const dy = s.lat - m.lat, dx = s.lng - m.lng, len = Math.hypot(dx, dy) || 1;
      m.lat += (dy / len) * 0.000012;
      m.lng += (dx / len) * 0.000012;
      m.anim = "walk";
      m.marker.setLatLng([m.lat, m.lng]);
    } else if (now - m.lastAtkAt >= 2000) {
      m.lastAtkAt = now;
      m.anim = "attack";
      m.animUntil = now + 500;
      const raid = raids.get(m.raid);
      if (raid) raid.damage = Math.min(50, raid.damage + 3);
      floatText(s.lat, s.lng, "-3", "#f43f5e");
    }
  }

  function fx(className, point, life, extra = "") {
    const el = document.createElement("div");
    el.className = className;
    el.style.cssText = `left:${point.x}px;top:${point.y}px;${extra}`;
    map.getContainer().appendChild(el);
    if (life) setTimeout(() => el.remove(), life);
    return el;
  }

  function shoot(tower, target) {
    const cfg = TOWERS[tower.kind];
    const cannon = tower.kind === "CANNON";
    const a = map.latLngToContainerPoint([tower.lat, tower.lng]);
    const b = map.latLngToContainerPoint([target.lat, target.lng]);
    const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    fx(cannon ? "cannon-muzzle" : "tower-launch-ring", a, cannon ? 280 : 400);
    const proj = fx(cannon ? "cannon-proj" : "tower-proj", a, 0, cannon ? "" : `transform:translate(-50%,-50%) rotate(${angle}deg);`);
    requestAnimationFrame(() => requestAnimationFrame(() => { proj.style.left = `${b.x}px`; proj.style.top = `${b.y}px`; }));
    sfx[cannon ? "cannonShot" : "towerShot"]();
    setTimeout(() => {
      proj.remove();
      fx(cannon ? "cannon-blast" : "tower-impact", b, cannon ? 480 : 420);
      if (cannon) sfx.cannonHit();
      damage(target, cfg.dmg);
    }, cfg.flight);
  }

  function damage(m, dmg) {
    if (m.dead) return;
    m.hp -= dmg;
    floatText(m.lat, m.lng, `-${dmg}`, "#c084fc");
    if (m.hp <= 0) remove(m);
    else m.marker.setIcon(makeSpriteIcon(m.id, m.name, m.cfg, "hit", "boss", (m.hp / m.maxHp) * 100));
  }

  function remove(m) {
    m.dead = true;
    map.removeLayer(m.marker);
    state.monsters = state.monsters.filter((x) => x !== m);
  }

  // 타워 발사와 습격 종료 판정 (메인 루프에서 호출)
  function tick(now) {
    for (const [id, raid] of raids) {
      if (raid.done) continue;
      const alive = state.monsters.filter((m) => m.raid === id && !m.dead);
      for (const tower of towerMarkers.get(id) || []) {
        if (now - tower.lastShotAt < TOWERS[tower.kind].cooldown) continue;
        const target = alive
          .map((m) => [distMeters(tower.lat, tower.lng, m.lat, m.lng), m])
          .filter(([d]) => d <= TOWER_RANGE_M)
          .sort((x, y) => x[0] - y[0])[0]?.[1];
        if (target) { tower.lastShotAt = now; shoot(tower, target); }
      }
      const timedOut = now - raid.startedAt > 90000;
      if (!alive.length || raid.damage >= 50 || timedOut) {
        if (timedOut) raid.damage = Math.min(50, raid.damage + alive.length * 10);
        finishRaid(id);
      }
    }
  }

  async function finishRaid(id) {
    const raid = raids.get(id);
    if (!raid || raid.done) return;
    raid.done = true;
    state.monsters.filter((m) => m.raid === id).forEach(remove);
    const s = state.structures.find((x) => x.id === id);
    // 접속해 있다고 부재 중보다 불리해지지 않게 함
    const dmg = Math.min(raid.damage, OFFLINE_DAMAGE[(s?.towers || []).length]);
    try {
      const { data } = await supabase.rpc("worldmap_resolve_raid", { p_struct_id: id, p_damage: dmg });
      if (!data?.ok) return;
      const after = applyStructure(data.structure);
      banner(after.hp <= 0 ? "💥 시설이 부서졌습니다! 쌓인 수익을 잃었습니다. 눌러서 수리하세요."
        : dmg === 0 ? "🛡️ 완벽 방어 성공!" : `🛡️ 습격 종료 · 시설 체력 ${after.hp}/100`);
    } finally {
      raids.delete(id);
    }
  }

  // 버튼 연타 방지 + 서버 처리
  async function act(fn) {
    if (busy) return;
    busy = true;
    document.body.classList.add("territory-busy");
    try { await exclusive(fn); }
    finally { busy = false; document.body.classList.remove("territory-busy"); updateHUD(); }
  }

  const fail = (data, error) => banner(`⚠️ ${data?.error || error?.message || "처리 실패"}`);

  function openStruct(id) {
    const s = state.structures.find((x) => x.id === id);
    if (!s) return;
    const meta = STRUCTS[s.struct_type];
    const towers = s.towers || [];
    const nextMin = Math.max(0, Math.round((new Date(s.next_raid_at) - Date.now()) / 60000));
    $("structTitle").textContent = `${meta.icon} ${meta.mine}`;
    $("structInfo").innerHTML = `
      체력 <strong>${s.hp}/100</strong> · 타워 <strong>${towers.length}/3</strong> ${towers.map((k) => TOWERS[k].icon).join("")}<br>
      시간당 <strong>${meta.gold.toLocaleString()} G</strong>${s.is_gp ? ` · 하루 <strong>${meta.gp} GP</strong>` : " (골드 전용 시설)"}${s.hp <= 0 ? ' <span style="color:#fda4af;">부서져 중단</span>' : ""}<br>
      다음 습격: ${s.hp <= 0 ? "-" : `약 ${nextMin}분 뒤`}<br>
      <small style="color:#94a3b8;">부재 중 습격 피해: 타워 0개 50 · 1개 25 · 2개 10 · 3개 0</small>`;
    for (const [kind, btnId] of [["ARCHER", "installArcherBtn"], ["CANNON", "installCannonBtn"]]) {
      const b = $(btnId);
      const have = items[kind] || 0;
      b.disabled = towers.length >= 3 || have <= 0;
      b.textContent = `${TOWERS[kind].icon} ${TOWERS[kind].name} 설치 (보유 ${have})`;
      b.onclick = () => act(async () => {
        const { data, error } = await supabase.rpc("worldmap_install_tower", { p_struct_id: id, p_kind: kind });
        if (error || !data?.ok) return fail(data, error);
        items = data.items || items;
        applyStructure(data.structure);
        sfx.chest();
        openStruct(id);
      });
    }
    const repair = $("repairBtn");
    repair.disabled = s.hp >= 100;
    repair.textContent = s.hp >= 100 ? "🔧 수리 불필요" : `🔧 수리 (${((100 - s.hp) * 3).toLocaleString()} G)`;
    repair.onclick = () => act(async () => {
      await flushSave(); // 서버 골드를 최신으로 맞춘 뒤 차감
      const { data, error } = await supabase.rpc("worldmap_repair_structure", { p_struct_id: id });
      if (error || !data?.ok) return fail(data, error);
      applyServerGold(-Number(data.cost));
      applyStructure(data.structure);
      sfx.chest();
      openStruct(id);
    });
    $("structModal").classList.add("open");
  }

  function renderShop() {
    const box = $("gpShop");
    if (!box) return;
    if (!ready) {
      box.innerHTML = `<div class="gp-note">${state.authenticated ? "GP 상점 준비 중입니다." : "로그인하면 GP 상점을 이용할 수 있습니다."}</div>`;
      return;
    }
    box.innerHTML = `<div class="gp-note">보유 GP: <strong>${Number(state.gpBalance).toLocaleString()}</strong> · 타워는 시설을 눌러 설치합니다.</div>` +
      GOODS.map(([item, label, price, note]) => `<div class="gear-row">
        <span>${label} <small>${note} · 보유 ${items[item] || 0}</small></span>
        <span>${STRUCTS[item] && items[item] > 0 ? `<button class="m-mini eq" type="button" data-gp-place="${item}">설치</button> ` : ""}<button class="m-mini" type="button" data-gp-buy="${item}">${price.toLocaleString()} GP</button></span>
      </div>`).join("");
  }

  // 캐시된 옛 HTML에는 요소가 없을 수 있음
  $("gpShop")?.addEventListener("click", (e) => {
    const buy = e.target.closest("[data-gp-buy]");
    const place = e.target.closest("[data-gp-place]");
    if (buy) {
      const item = buy.dataset.gpBuy;
      act(async () => {
        const requestId = (pendingBuy[item] ||= crypto.randomUUID());
        const { data, error } = await supabase.rpc("worldmap_buy_item", { p_item: item, p_request_id: requestId });
        if (data) delete pendingBuy[item];
        if (error || !data?.ok) return fail(data, error);
        items = data.items || items;
        state.gpBalance = Number(data.gpBalance ?? state.gpBalance);
        sfx.chest();
        banner("🛍️ 구매 완료!");
        renderShop();
      });
    } else if (place) {
      act(async () => {
        const { data, error } = await supabase.rpc("worldmap_place_gp_structure", { p_type: place.dataset.gpPlace, p_lat: state.player.lat, p_lng: state.player.lng });
        if (error || !data?.ok) return fail(data, error);
        items = data.items || items;
        applyStructure(data.structure);
        sfx.chest();
        $("shopModal").classList.remove("open");
        banner(`${STRUCTS[data.structure.struct_type].icon} 현재 위치에 설치했습니다!`);
      });
    }
  });
  $("closeStructBtn")?.addEventListener("click", () => $("structModal").classList.remove("open"));
  $("structModal")?.addEventListener("click", (e) => { if (e.target === e.currentTarget) e.currentTarget.classList.remove("open"); });

  setInterval(sync, 60000);

  return {
    sync, decorate, openStruct, renderShop, step, tick,
    placeLegacy: (type) => act(async () => {
      const { data, error } = await supabase.rpc("worldmap_place_legacy_structure", { p_type: type, p_lat: state.player.lat, p_lng: state.player.lng });
      if (error || !data?.ok) return fail(data, error);
      items = data.items || items;
      applyStructure(data.structure);
      sfx.chest();
      banner(`${STRUCTS[type].icon} ${STRUCTS[type].name} 영구 설치 완료! (골드 전용)`);
    }),
    legacyCount: (type) => (ready ? items[`${type}_LEGACY`] || 0 : null),
    isReady: () => ready,
    setItems: (v) => { items = v || {}; updateHUD(); }
  };
}
