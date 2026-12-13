// OpenMMO 스타일 캐릭터 생성 · 캐릭터 상태창 · 가방(인벤토리) UI
// 캐릭터 이미지는 OpenMMO(https://github.com/Julian-adv/OpenMMO) 3D 모델을 렌더한 것이다.
// 아이템 아이콘·얼굴/머리 썸네일도 OpenMMO 에셋을 사용한다.

const IMG = "../assets/images/openmmo/";
const PORTRAIT_ROOT = `${IMG}portraits/`;
const ITEM_ROOT = `${IMG}items/`;
const APPEAR_ROOT = `${IMG}appearance/`;

// 온토리아 직업 → OpenMMO 외형
const CLASS_VISUAL = {
  valkyrie_knight: { female: "valkyrie", male: "knighthelm" },
  paladin_knight: { female: "knight", male: "knight" },
  cleric_priest: { female: "priest", male: "priest" },
  bard_minstrel: { female: "bard", male: "bard" },
  valkyrie_ranger: { female: "ranger", male: "ranger" },
  valkyrie_mage: { female: "rogue", male: "rogue" }
};

export const FACE_OPTIONS = {
  female: [
    { value: "default", label: "기본", thumb: "female-face-default" },
    { value: "custom", label: "시크", thumb: "female-face-custom" },
    { value: "elegant", label: "우아", thumb: "female-face-elegant" }
  ],
  male: [
    { value: "default", label: "기본", thumb: "face-default" },
    { value: "rugged", label: "거친", thumb: "face-rugged" },
    { value: "ranger", label: "순찰자", thumb: "face-ranger" }
  ]
};

export const HAIR_OPTIONS = {
  female: [
    { value: "long", label: "긴 생머리", thumb: "female-hair-long" },
    { value: "bob", label: "단발", thumb: "female-hair-bob" },
    { value: "ponytail", label: "포니테일", thumb: "female-hair-ponytail" },
    { value: "long_bangs", label: "앞머리 장발", thumb: "female-hair-long-bangs" },
    { value: "long_wavy", label: "웨이브", thumb: "female-hair-long-wavy" },
    { value: "twintail", label: "트윈테일", thumb: "female-hair-twintail" }
  ],
  male: [
    { value: "crop", label: "짧은 머리", thumb: "hair-crop" },
    { value: "wavy_bone", label: "웨이브", thumb: "hair-wavy-bone" },
    { value: "ranger", label: "장발", thumb: "hair-ranger" },
    { value: "none", label: "민머리", thumb: "face-default" }
  ]
};

const DEFAULT_HAIR = { valkyrie: "long", ranger: "ponytail" };

export function defaultAppearance(classId, gender) {
  const g = gender === "male" ? "male" : "female";
  const vis = CLASS_VISUAL[classId]?.[g] || (g === "male" ? "knight" : "valkyrie");
  return {
    face: "default",
    hair: g === "male" ? "crop" : DEFAULT_HAIR[vis] || "bob"
  };
}

function normalizeAppearance(classId, gender, appearance) {
  const g = gender === "male" ? "male" : "female";
  const def = defaultAppearance(classId, g);
  const face = FACE_OPTIONS[g].some((o) => o.value === appearance?.face) ? appearance.face : def.face;
  const hair = HAIR_OPTIONS[g].some((o) => o.value === appearance?.hair) ? appearance.hair : def.hair;
  return { face, hair };
}

// 투구 착용 시 외형: 날개 투구 계열 / 왕관 계열
const HELM_LOOK = { winged_helm: "winged", valhalla_crown: "crown" };
export function getHelmLook(p) {
  const uid = p?.equipment?.helmet;
  if (!uid) return null;
  const it = (p.inventory || []).find((x) => x.uid === uid);
  return it ? HELM_LOOK[it.itemId] || "winged" : null;
}

export function getPortraitUrl(classId, gender, appearance, helm = null) {
  const g = gender === "male" ? "male" : "female";
  const vis = CLASS_VISUAL[classId]?.[g] || (g === "male" ? "knight" : "valkyrie");
  const a = normalizeAppearance(classId, g, appearance);
  if (helm) return `${PORTRAIT_ROOT}${g}_${vis === "knighthelm" ? "knight" : vis}_${a.face}_h-${helm}.webp`;
  if (vis === "knighthelm") return `${PORTRAIT_ROOT}${g}_knighthelm_${a.face}.webp`;
  return `${PORTRAIT_ROOT}${g}_${vis}_${a.face}_${a.hair}.webp`;
}

export function getPlayerPortraitUrl(p) {
  return getPortraitUrl(p?.charClass, p?.gender, p?.appearance, getHelmLook(p));
}

// 장비 아이콘 (ITEM_CATALOG id → OpenMMO 아이콘)
const ITEM_ICON = {
  valkyrie_spear: "spear_icon",
  hunter_bow: "bow",
  silver_halberd: "steel_longsword",
  flame_lance: "rune_blade",
  elven_longbow: "crypt_warbow",
  dragon_slayer: "great_sword",
  valhalla_bow: "shadow_bow",
  iron_mail: "chain_mail",
  paladin_plate: "plate_armor",
  aegis_armor: "valkyrie_top",
  winged_helm: "valkyrie_helmet",
  valhalla_crown: "helm_of_brilliance",
  silver_necklace: "silver_necklace",
  earth_amulet: "earth_amulet",
  moon_earring: "ring_of_teleport_control",
  rune_earring: "cross_shield_ring",
  leather_gloves: "leather_gloves",
  plate_gauntlets: "plate_gauntlets",
  wool_cape: "wool_cape",
  shadow_cloak: "invisibility_cloak",
  wooden_shield: "shield_wooden",
  raven_shield: "shield_raven",
  mirror_shield: "mirror_shield",
  cross_belt: "ornate_cross_belt",
  iron_leggings: "iron_leggings",
  plate_greaves: "plate_greaves",
  leather_boots: "leather_boots",
  valkyrie_boots: "valkyrie_boots",
  ruby_ring: "gold_ring",
  imperial_signet: "rift_ring"
};

export function getItemIconUrl(itemId) {
  const icon = ITEM_ICON[itemId];
  return icon ? `${ITEM_ROOT}${icon}.webp` : "";
}

// 가방에 함께 보여줄 소모품
const CONSUMABLES = [
  { key: "hpPotion", name: "빨간 물약 (HP)", icon: "healing_potion", desc: "HP를 회복합니다." },
  { key: "mpPotion", name: "파란 물약 (MP)", icon: "healing_potion", tint: "hue-rotate(210deg) saturate(1.45)", desc: "MP 200을 즉시 보충합니다. (상점 판매)" },
  { key: "greenPotion", name: "신속의 초록 물약", icon: "green_potion", desc: "60초 동안 이동 속도 ×1.8." },
  { key: "magicStone", name: "마정석", icon: "blackvein_crystal_shard", desc: "T3↑ 필드 사냥 전용 · 사망 시 10개 제자리 부활 · 공성병기·길드 창설(500개)." },
  { key: "weaponScroll", name: "무기 마법서", icon: "scroll_of_enchant_weapon", desc: "무기 인챈트에 사용합니다." },
  { key: "armorScroll", name: "갑옷 마법서", icon: "scroll_of_enchant_armor", desc: "방어구·장신구 인챈트에 사용합니다." },
  { key: "protectScroll", name: "보호 주문서", icon: "protect_scroll", desc: "인챈트 실패 시 장비 파괴를 막습니다. (단, 강화 수치는 +0으로 초기화)" },
  { key: "soulshot", name: "정령탄", icon: "terraclash_token", desc: "공격 시 1개 소모 · 피해 ×1.5." },
  { key: "arrow", name: "화살", icon: "iron_arrow", desc: "활 장착 시 1발씩 소모." },
  { key: "mapFragment", name: "보물 지도 조각", icon: "map_fragment", desc: "펼치면 반경 1km 안 어딘가에 보물이 묻힙니다. (🗺️ 버튼)" }
];

const GRADE = {
  common: { label: "일반", cls: "g-common" },
  rare: { label: "희귀", cls: "g-rare" },
  epic: { label: "영웅", cls: "g-epic" },
  legend: { label: "전설", cls: "g-legend" }
};
const SLOT_LABEL = {
  weapon: "무기", armor: "갑옷", helmet: "투구", ring: "반지", ring1: "반지", ring2: "반지",
  necklace: "목걸이", earring: "귀걸이", earring1: "귀걸이", earring2: "귀걸이", gloves: "장갑",
  cloak: "망토", shield: "방패", belt: "허리띠", greaves: "각반", boots: "신발"
};
const GRADE_ORDER = { legend: 0, epic: 1, rare: 2, common: 3 };
const SLOT_ORDER = { weapon: 0, shield: 1, helmet: 2, armor: 3, cloak: 4, gloves: 5, belt: 6, greaves: 7, boots: 8, necklace: 9, earring: 10, ring: 11 };

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// ------------------------------------------------------------
// 캐릭터 생성 화면
// ------------------------------------------------------------
function roll4d6DropLowest() {
  const d = [0, 0, 0, 0].map(() => 1 + Math.floor(Math.random() * 6)).sort((a, b) => a - b);
  return d[1] + d[2] + d[3];
}
function rollToBonus(r) {
  return r >= 16 ? 2 : r >= 12 ? 1 : 0;
}

/**
 * OpenMMO 스타일 캐릭터 생성 화면을 띄운다.
 * onConfirm({ name, classId, gender, appearance, bonus }) 가 false를 반환하면 화면을 유지한다.
 */
export function openOpenmmoCharCreate({ classes, initialClass = "valkyrie_knight", initialGender = "female", onConfirm }) {
  document.getElementById("omoCreate")?.remove();
  const classList = Object.values(classes);
  const st = {
    classId: classes[initialClass] ? initialClass : classList[0].id,
    gender: initialGender === "male" ? "male" : "female",
    appearance: null,
    rolls: null,
    bonus: null
  };
  st.appearance = defaultAppearance(st.classId, st.gender);
  let hairTouched = false;

  const root = document.createElement("div");
  root.id = "omoCreate";
  root.className = "omo-create";
  root.innerHTML = `
    <div class="omo-create-bg"></div>
    <header class="omo-create-head">
      <h2>캐릭터 생성</h2>
      <p>실제 GPS 위치의 영지를 정복하고 본진을 건설하세요 · 현장 접속 영지에서는 전투력 2배</p>
    </header>
    <aside class="omo-create-classes" aria-label="직업">
      <div class="omo-lbl">직업</div>
      <div class="omo-class-list" id="omoClassList"></div>
    </aside>
    <section class="omo-create-stage">
      <div class="omo-stage-light"></div>
      <div class="omo-platform"></div>
      <img class="omo-stage-img" id="omoStageImg" alt="캐릭터 미리보기" />
      <div class="omo-class-info" id="omoClassInfo"></div>
    </section>
    <aside class="omo-create-appear" aria-label="외형">
      <div class="omo-panel-title">외형</div>
      <div class="omo-lbl">얼굴</div>
      <div class="omo-thumb-grid" id="omoFaceGrid"></div>
      <div class="omo-lbl">머리 모양</div>
      <div class="omo-thumb-grid" id="omoHairGrid"></div>
      <div class="omo-note" id="omoHairNote"></div>
    </aside>
    <footer class="omo-create-foot">
      <div class="omo-field">
        <div class="omo-lbl">성별</div>
        <div class="omo-seg" id="omoGender">
          <button type="button" data-g="male">남성</button>
          <button type="button" data-g="female">여성</button>
        </div>
      </div>
      <div class="omo-field omo-field-name">
        <div class="omo-lbl">이름</div>
        <input id="omoName" maxlength="14" autocomplete="off" placeholder="캐릭터 이름 입력 (2~14자)" />
      </div>
      <div class="omo-roll" id="omoRoll"></div>
      <div class="omo-actions">
        <button type="button" class="omo-btn" id="omoRollBtn">🎲 굴리기</button>
        <button type="button" class="omo-btn primary" id="omoCreateBtn">생성</button>
      </div>
    </footer>
  `;
  document.body.appendChild(root);
  const $ = (id) => root.querySelector(`#${id}`);

  const renderClasses = () => {
    $("omoClassList").innerHTML = classList.map((c) => `
      <button type="button" class="omo-class-btn ${c.id === st.classId ? "on" : ""}" data-cls="${c.id}">
        <span class="ic">${c.icon}</span><span>${esc(c.name)}</span>
      </button>`).join("");
    $("omoClassList").querySelectorAll("[data-cls]").forEach((b) => {
      b.onclick = () => {
        st.classId = b.dataset.cls;
        if (!hairTouched) st.appearance = { ...st.appearance, hair: defaultAppearance(st.classId, st.gender).hair };
        renderAll();
      };
    });
  };
  const renderThumbs = (gridId, options, key) => {
    $(gridId).innerHTML = options.map((o) => `
      <button type="button" class="omo-thumb ${st.appearance[key] === o.value ? "on" : ""}" data-v="${o.value}" title="${esc(o.label)}">
        <img src="${APPEAR_ROOT}${o.thumb}.webp" alt="${esc(o.label)}" loading="lazy" />
        <span>${esc(o.label)}</span>
      </button>`).join("");
    $(gridId).querySelectorAll("[data-v]").forEach((b) => {
      b.onclick = () => {
        st.appearance = { ...st.appearance, [key]: b.dataset.v };
        if (key === "hair") hairTouched = true;
        renderAll();
      };
    });
  };
  const renderStage = () => {
    const img = $("omoStageImg");
    const url = getPortraitUrl(st.classId, st.gender, st.appearance);
    if (img.getAttribute("src") !== url) {
      img.classList.add("swap");
      const pre = new Image();
      pre.onload = pre.onerror = () => { img.src = url; img.classList.remove("swap"); };
      pre.src = url;
    }
    const c = classes[st.classId];
    const s = c.baseStats;
    const b = st.bonus || { str: 0, dex: 0, vit: 0, int: 0 };
    const v = (k) => `${s[k] + b[k]}${b[k] ? `<em>+${b[k]}</em>` : ""}`;
    $("omoClassInfo").innerHTML = `
      <div class="nm">${c.icon} ${esc(c.name)}</div>
      <div class="rl">${esc(c.role)}</div>
      <p>${esc(c.desc)}</p>
      <div class="st"><span>힘 ${v("str")}</span><span>민첩 ${v("dex")}</span><span>체질 ${v("vit")}</span><span>지능 ${v("int")}</span></div>`;
  };
  const renderRoll = () => {
    if (!st.rolls) {
      $("omoRoll").innerHTML = `<span class="hint">주사위를 굴려 보너스 능력치를 정하세요 (4d6 중 최솟값 제외 · 12 이상 +1, 16 이상 +2)</span>`;
      return;
    }
    const names = { str: "힘", dex: "민첩", vit: "체질", int: "지능" };
    $("omoRoll").innerHTML = Object.keys(names).map((k) => `
      <div class="die"><b>${st.rolls[k]}</b><small>${names[k]}${st.bonus[k] ? ` +${st.bonus[k]}` : ""}</small></div>`).join("");
  };
  const renderAll = () => {
    const g = st.gender;
    st.appearance = normalizeAppearance(st.classId, g, st.appearance);
    $("omoGender").querySelectorAll("[data-g]").forEach((b) => b.classList.toggle("on", b.dataset.g === g));
    renderClasses();
    const helm = CLASS_VISUAL[st.classId]?.[g] === "knighthelm";
    renderThumbs("omoFaceGrid", FACE_OPTIONS[g], "face");
    renderThumbs("omoHairGrid", HAIR_OPTIONS[g], "hair");
    $("omoHairGrid").classList.toggle("dim", helm);
    $("omoHairNote").textContent = helm ? "이 직업은 투구를 쓰고 있어 머리 모양이 가려집니다." : "";
    renderStage();
    renderRoll();
  };

  $("omoGender").querySelectorAll("[data-g]").forEach((b) => {
    b.onclick = () => {
      if (st.gender === b.dataset.g) return;
      st.gender = b.dataset.g;
      hairTouched = false;
      st.appearance = defaultAppearance(st.classId, st.gender);
      renderAll();
    };
  });
  $("omoRollBtn").onclick = () => {
    const r = { str: roll4d6DropLowest(), dex: roll4d6DropLowest(), vit: roll4d6DropLowest(), int: roll4d6DropLowest() };
    st.rolls = r;
    st.bonus = Object.fromEntries(Object.entries(r).map(([k, x]) => [k, rollToBonus(x)]));
    root.querySelector(".omo-roll").classList.remove("pop");
    void root.offsetWidth;
    root.querySelector(".omo-roll").classList.add("pop");
    renderAll();
  };
  $("omoCreateBtn").onclick = () => {
    const name = ($("omoName").value || "").trim();
    if (name.length < 2) {
      $("omoName").classList.add("err");
      $("omoName").focus();
      setTimeout(() => $("omoName").classList.remove("err"), 900);
      return;
    }
    const ok = onConfirm?.({
      name,
      classId: st.classId,
      gender: st.gender,
      appearance: { ...st.appearance },
      bonus: st.bonus || { str: 0, dex: 0, vit: 0, int: 0 }
    });
    if (ok === false) return;
    root.classList.add("closing");
    setTimeout(() => root.remove(), 260);
  };
  $("omoName").addEventListener("keydown", (e) => { if (e.key === "Enter") $("omoCreateBtn").click(); });

  // 다른 직업 이미지 미리 받아두기
  setTimeout(() => {
    classList.forEach((c) => { const im = new Image(); im.src = getPortraitUrl(c.id, st.gender, defaultAppearance(c.id, st.gender)); });
  }, 600);

  renderAll();
  if (window.innerWidth > 820) setTimeout(() => $("omoName").focus(), 120);
  return root;
}

// ------------------------------------------------------------
// 캐릭터 상태창 (능력치 + 장비 인형)
// ------------------------------------------------------------
function invItem(p, uid) {
  return uid ? (p.inventory || []).find((x) => x.uid === uid) : null;
}

function slotHtml(p, slot, catalog, pos) {
  const eq = p.equipment || {};
  const it = invItem(p, eq[slot] ?? (slot === "ring1" ? eq.ring : null));
  const meta = it ? catalog[it.itemId] : null;
  if (!meta) {
    return `<button type="button" class="omo-slot empty ${pos}" data-slot-open="${slot}" title="${SLOT_LABEL[slot]} 비어 있음"><span class="sl">${SLOT_LABEL[slot]}</span></button>`;
  }
  const g = GRADE[meta.grade] || GRADE.common;
  return `
    <button type="button" class="omo-slot ${pos} ${g.cls}" data-slot-open="${slot}" title="${esc(meta.name)}${it.enchant ? ` +${it.enchant}` : ""}">
      ${it.enchant ? `<span class="enc">+${it.enchant}</span>` : ""}
      <img src="${getItemIconUrl(meta.id)}" alt="${esc(meta.name)}" />
    </button>`;
}

/**
 * 상태창 HTML. 기존 [data-alloc] 핸들러를 그대로 사용한다.
 */
export function renderCharacterPanelHTML({ p, d, cls, expNeeded, catalog, gpsBuff }) {
  const expPct = expNeeded > 0 ? Math.min(100, (p.exp / expNeeded) * 100) : 0;
  const hp = Math.min(Math.round(p.hp ?? d.maxHp), d.maxHp);
  const mp = Math.min(Math.round(p.mp ?? d.maxMp), d.maxMp);
  const stat = (k, label) => `
    <div class="omo-cell">
      <span class="k">${label}</span><b>${p.stats[k]}</b>
      ${p.statPoints > 0 ? `<button type="button" class="omo-plus" data-alloc="${k}" title="${label} +1">+</button>` : ""}
    </div>`;
  return `
    <div class="omo-char">
      <div class="omo-char-head">
        <div class="omo-lv"><small>LV</small>${p.level}</div>
        <div class="omo-who">
          <div class="nm">${esc(p.charName)}</div>
          <div class="cl">${cls.icon} ${esc(cls.name)} · ${p.gender === "male" ? "남성" : "여성"}</div>
        </div>
        ${gpsBuff ? `<span class="omo-buff">📍 GPS 2배</span>` : ""}
      </div>
      <div class="omo-grid">
        <div class="omo-cell"><span class="k">체력</span><b class="hp">${hp.toLocaleString()}/${d.maxHp.toLocaleString()}</b></div>
        <div class="omo-cell"><span class="k">마나</span><b class="mp">${mp.toLocaleString()}/${d.maxMp.toLocaleString()}</b></div>
        <div class="omo-cell"><span class="k">공격</span><b class="atk">${d.atk.toLocaleString()}</b></div>
        <div class="omo-cell"><span class="k">방어</span><b class="def">${d.def.toLocaleString()}</b></div>
        <div class="omo-cell"><span class="k">치명타 확률</span><b>${Math.round(d.critChance * 100)}%</b></div>
        <div class="omo-cell"><span class="k">스킬 위력</span><b>×${d.spellPower.toFixed(2)}</b></div>
        ${stat("str", "힘")}
        ${stat("dex", "민첩")}
        ${stat("vit", "체질")}
        ${stat("int", "지능")}
      </div>
      ${p.statPoints > 0 ? `<div class="omo-points">남은 능력치 포인트 <b>${p.statPoints}</b> — + 버튼으로 분배하세요</div>` : ""}
      <div class="omo-xp">
        <div class="row"><span>경험치</span><span>${Math.floor(p.exp).toLocaleString()} / ${expNeeded.toLocaleString()} (${Math.floor(expPct)}%)</span></div>
        <div class="bar"><i style="width:${expPct.toFixed(1)}%"></i></div>
      </div>
      <div class="omo-doll">
        <img class="omo-doll-img" src="${getPlayerPortraitUrl(p)}" alt="" onerror="this.style.visibility='hidden'" />
        ${[
          ["helmet", "s-c1"], ["necklace", "s-c2"], ["armor", "s-c3"], ["belt", "s-c4"], ["greaves", "s-c5"], ["boots", "s-c6"],
          ["earring1", "s-l1"], ["gloves", "s-l2"], ["weapon", "s-l3"], ["ring1", "s-l4"],
          ["earring2", "s-r1"], ["cloak", "s-r2"], ["shield", "s-r3"], ["ring2", "s-r4"]
        ].map(([k, pos]) => slotHtml(p, k, catalog, pos)).join("")}
      </div>
      <div class="omo-doll-hint">장비 칸을 누르면 가방에서 해당 장비를 보여줍니다.</div>
    </div>`;
}

// ------------------------------------------------------------
// 가방 (인벤토리 격자)
// ------------------------------------------------------------
/**
 * 가방 HTML. 상세 패널 버튼은 기존 [data-equip] / [data-go-ench] / [data-sell] 핸들러를 그대로 쓴다.
 */
export function renderBagHTML({ p, catalog, getStats, getSellPrice, sort = "slot", selectedUid = null, cols = 6, minCells = 24 }) {
  const items = (p.inventory || []).filter((it) => catalog[it.itemId]);
  const equippedUids = new Set(Object.values(p.equipment || {}).filter(Boolean));
  items.sort((a, b) => {
    const ma = catalog[a.itemId], mb = catalog[b.itemId];
    if (sort === "grade") return (GRADE_ORDER[ma.grade] ?? 9) - (GRADE_ORDER[mb.grade] ?? 9) || (b.enchant || 0) - (a.enchant || 0);
    if (sort === "enchant") return (b.enchant || 0) - (a.enchant || 0) || (GRADE_ORDER[ma.grade] ?? 9) - (GRADE_ORDER[mb.grade] ?? 9);
    return (SLOT_ORDER[ma.slot] ?? 9) - (SLOT_ORDER[mb.slot] ?? 9) || (GRADE_ORDER[ma.grade] ?? 9) - (GRADE_ORDER[mb.grade] ?? 9);
  });
  const cons = CONSUMABLES.filter((c) => (p.consumables?.[c.key] || 0) > 0);
  const sel = selectedUid && items.some((x) => x.uid === selectedUid) ? selectedUid : null;

  const cells = items.map((it) => {
    const m = catalog[it.itemId];
    const g = GRADE[m.grade] || GRADE.common;
    return `
      <button type="button" class="omo-cell-item ${g.cls} ${equippedUids.has(it.uid) ? "eq" : ""} ${sel === it.uid ? "sel" : ""}" data-bag-sel="${it.uid}" title="${esc(m.name)}">
        <img src="${getItemIconUrl(m.id)}" alt="${esc(m.name)}" loading="lazy" />
        ${it.enchant ? `<span class="enc">+${it.enchant}</span>` : ""}
        ${equippedUids.has(it.uid) ? `<span class="eqm">E</span>` : ""}
      </button>`;
  });
  cons.forEach((c) => {
    const n = p.consumables[c.key];
    cells.push(`
      <div class="omo-cell-item cons" title="${esc(c.name)} — ${esc(c.desc)}">
        <img src="${ITEM_ROOT}${c.icon}.webp" alt="${esc(c.name)}" loading="lazy"${c.tint ? ` style="filter:${c.tint};"` : ""} />
        <span class="qty">${n >= 10000 ? `${Math.floor(n / 1000)}k` : n.toLocaleString()}</span>
      </div>`);
  });
  if (p.hasHorseReins) {
    cells.push(`<div class="omo-cell-item cons" title="말고삐 — 말 탑승/하차"><img src="${ITEM_ROOT}horse_reins.webp" alt="말고삐" loading="lazy" /></div>`);
  }
  const total = Math.max(minCells, Math.ceil(cells.length / cols) * cols);
  while (cells.length < total) cells.push(`<div class="omo-cell-item empty"></div>`);

  const details = items.map((it) => {
    const m = catalog[it.itemId];
    const g = GRADE[m.grade] || GRADE.common;
    const s = getStats(it);
    const equipped = equippedUids.has(it.uid);
    const lines = [
      s.atk ? `공격 +${s.atk}` : "", s.def ? `방어 +${s.def}` : "", s.hp ? `체력 +${s.hp}` : "", s.mp ? `마나 +${s.mp}` : "",
      m.rangeM ? `사거리 ${m.rangeM}m` : ""
    ].filter(Boolean).join(" · ");
    return `
      <div class="omo-detail ${sel === it.uid ? "on" : ""}" data-detail="${it.uid}">
        <img src="${getItemIconUrl(m.id)}" alt="" />
        <div class="tx">
          <div class="nm ${g.cls}">${esc(m.name)}${it.enchant ? ` <span class="encx">+${it.enchant}</span>` : ""}</div>
          <div class="sub">${g.label} ${SLOT_LABEL[m.slot] || ""}${equipped ? " · 장착중" : ""}</div>
          <div class="ln">${lines || "효과 없음"}</div>
        </div>
        <div class="bt">
          ${equipped
            ? `<button type="button" class="m-mini" data-unequip="${it.uid}">해제</button>`
            : `<button type="button" class="m-mini" data-equip="${it.uid}">장착</button>`}
          <button type="button" class="m-mini" data-go-ench="${it.uid}" style="border-color:#c084fc;color:#d8b4fe;">인챈트</button>
          ${equipped ? "" : `<button type="button" class="m-mini" data-sell="${it.uid}" style="border-color:#ef4444;color:#fca5a5;">매각 ${getSellPrice(it)}골드</button>`}
          ${equipped ? "" : `<button type="button" class="m-mini" data-drop-ground="${it.uid}" style="border-color:#a3a3a3;color:#e5e5e5;">⬇️ 바닥에 버리기</button>`}
        </div>
      </div>`;
  }).join("");

  return `
    <div class="omo-bag">
      <div class="omo-bag-head">
        <span class="t">가방</span>
        <span class="cnt">${items.length + cons.length + (p.hasHorseReins ? 1 : 0)} / ${total}칸</span>
        <select class="omo-sort" data-bag-sort>
          <option value="slot" ${sort === "slot" ? "selected" : ""}>종류순</option>
          <option value="grade" ${sort === "grade" ? "selected" : ""}>등급순</option>
          <option value="enchant" ${sort === "enchant" ? "selected" : ""}>강화순</option>
        </select>
      </div>
      <div class="omo-bag-grid" style="--cols:${cols}">${cells.join("")}</div>
      <div class="omo-details">${details || ""}${sel ? "" : `<div class="omo-detail-empty">아이템을 누르면 상세 정보 · <strong>더블클릭(더블탭)으로 즉시 장착 / 해제</strong>할 수 있습니다.</div>`}</div>
    </div>`;
}

/** 가방 선택·정렬·더블클릭 장착/해제 상호작용 */
export function bindBag(container, { onSort, onSelect, onUnequip, onToggleEquip } = {}) {
  container.querySelectorAll("[data-unequip]").forEach((b) => { b.onclick = () => onUnequip?.(b.dataset.unequip); });
  let lastTapUid = null;
  let lastTapAt = 0;
  container.querySelectorAll("[data-bag-sel]").forEach((cell) => {
    cell.onclick = () => {
      const uid = cell.dataset.bagSel;
      const now = Date.now();
      if (onToggleEquip && lastTapUid === uid && now - lastTapAt <= 380) {
        lastTapUid = null;
        lastTapAt = 0;
        onToggleEquip(uid, cell.classList.contains("eq"));
        return;
      }
      lastTapUid = uid;
      lastTapAt = now;
      container.querySelectorAll("[data-bag-sel]").forEach((c) => c.classList.toggle("sel", c === cell));
      container.querySelectorAll("[data-detail]").forEach((dd) => dd.classList.toggle("on", dd.dataset.detail === uid));
      container.querySelector(".omo-detail-empty")?.remove();
      onSelect?.(uid);
    };
  });
  const sortSel = container.querySelector("[data-bag-sort]");
  if (sortSel) sortSel.onchange = () => onSort?.(sortSel.value);
}

// ------------------------------------------------------------
// 지도 위 캐릭터 스프라이트 (OpenMMO 모델 렌더 시트 → 프레임 blob URL)
// 시트: 8열 × 4행 (0 대기 4 · 1 달리기 8 · 2 공격 6 · 3 사망 6)
// ------------------------------------------------------------
const MAP_ROOT = `${IMG}map/`;
const MAP_ROWS = { idle: [0, 4], walk: [1, 8], run: [1, 8], attack: [2, 6], die: [3, 6] };
const mapSheets = new Map();

export function getMapSheetUrl(classId, gender, appearance, helm = null) {
  const g = gender === "male" ? "male" : "female";
  const vis = CLASS_VISUAL[classId]?.[g] || (g === "male" ? "knight" : "valkyrie");
  if (helm) return `${MAP_ROOT}${g}_${vis === "knighthelm" ? "knight" : vis}_h-${helm}.webp`;
  if (vis === "knighthelm") return `${MAP_ROOT}male_knighthelm.webp`;
  const a = normalizeAppearance(classId, g, appearance);
  return `${MAP_ROOT}${g}_${vis}_${a.hair}.webp`;
}

function loadMapSheet(url) {
  let entry = mapSheets.get(url);
  if (entry) return entry;
  entry = { ready: false, failed: false, frames: [], img: null, cw: 0, ch: 0 };
  mapSheets.set(url, entry);
  const img = new Image();
  img.onload = () => {
    const cw = img.naturalWidth / 8, ch = img.naturalHeight / 4;
    entry.img = img; entry.cw = cw; entry.ch = ch;
    const jobs = [];
    for (let r = 0; r < 4; r++) {
      entry.frames[r] = [];
      for (let c = 0; c < 8; c++) {
        const cv = document.createElement("canvas");
        cv.width = cw; cv.height = ch;
        cv.getContext("2d").drawImage(img, c * cw, r * ch, cw, ch, 0, 0, cw, ch);
        jobs.push(new Promise((res) => cv.toBlob((b) => { entry.frames[r][c] = b ? URL.createObjectURL(b) : cv.toDataURL(); res(); }, "image/png")));
      }
    }
    Promise.all(jobs).then(() => { entry.ready = true; });
  };
  img.onerror = () => { entry.failed = true; };
  img.src = url;
  return entry;
}

// ------------------------------------------------------------
// 손에 든 무기·방패 레이어 (적용자: Claude)
//  assets/images/openmmo/held/{map|ride}/{몸 m|f|v}_{spear|sword|bow|wooden|raven|mirror}.webp
//  몸통은 깊이만 남기고 무기/방패만 렌더한 투명 레이어 → 몸 뒤로 가는 부분은 자동으로 가려짐.
//  지도·기마 시트와 칸 배치가 같아 같은 칸끼리 겹쳐 그린다.
// ------------------------------------------------------------
const HELD_ROOT = `${IMG}held/`;
const HELD_SHIELD = { wooden_shield: "wooden", raven_shield: "raven", mirror_shield: "mirror" };
function equippedItemId(p, slot) {
  const uid = p?.equipment?.[slot];
  if (!uid) return null;
  return (p.inventory || []).find((x) => x.uid === uid)?.itemId || null;
}
/** 장착 무기/방패 → 그릴 레이어 목록 (방패 먼저, 무기 위). 활은 양손이라 방패를 들지 않음. */
export function getHeldLayers(p) {
  const w = equippedItemId(p, "weapon");
  const sh = equippedItemId(p, "shield");
  const wk = !w ? null : /bow/.test(w) ? "bow" : /spear|halberd|lance|pike/.test(w) ? "spear" : "sword";
  const out = [];
  if (sh && HELD_SHIELD[sh] && wk !== "bow") out.push(HELD_SHIELD[sh]);
  if (wk) out.push(wk);
  return out;
}
function heldBody(p) {
  if (p?.gender === "male") return "m";
  return (CLASS_VISUAL[p?.charClass]?.female || "valkyrie") === "valkyrie" ? "v" : "f";
}
const heldImgs = new Map();
function heldImg(kind, body, layer) {
  const url = `${HELD_ROOT}${kind}/${body}_${layer}.webp`;
  let e = heldImgs.get(url);
  if (!e) {
    e = { img: new Image(), ok: false, failed: false };
    e.img.onload = () => { e.ok = true; };
    e.img.onerror = () => { e.failed = true; };
    e.img.src = url;
    heldImgs.set(url, e);
  }
  return e;
}
const heldFrames = new Map();
/** 기본 프레임 위에 무기/방패를 합성한 URL. 준비 중이면 기본 프레임을 그대로 돌려준다. */
function withHeld(baseUrl, baseImg, kind, p, col, row, cw, ch, sheetKey) {
  const layers = getHeldLayers(p);
  if (!layers.length || !baseImg || !baseUrl) return baseUrl;
  const ck = `${sheetKey}|${kind}|${row}|${col}|${layers.join("+")}`;
  const hit = heldFrames.get(ck);
  if (hit) return hit.url || baseUrl;
  const body = heldBody(p);
  const imgs = layers.map((l) => heldImg(kind, body, l));
  if (imgs.some((e) => !e.ok && !e.failed)) return baseUrl;
  const slot = { url: null };
  heldFrames.set(ck, slot);
  const cv = document.createElement("canvas");
  cv.width = cw; cv.height = ch;
  const ctx = cv.getContext("2d");
  ctx.drawImage(baseImg, col * cw, row * ch, cw, ch, 0, 0, cw, ch);
  for (const e of imgs) if (e.ok) ctx.drawImage(e.img, col * cw, row * ch, cw, ch, 0, 0, cw, ch);
  cv.toBlob((b) => { slot.url = b ? URL.createObjectURL(b) : cv.toDataURL(); }, "image/png");
  return baseUrl;
}

/** 지도용 프레임 URL. 시트가 아직 준비되지 않았으면 null (기존 스프라이트로 대체). */
export function getMapFrameUrl(p, anim, tick) {
  if (!p) return null;
  const sheetUrl = getMapSheetUrl(p.charClass, p.gender, p.appearance, getHelmLook(p));
  const entry = loadMapSheet(sheetUrl);
  if (!entry.ready) return null;
  const [row, n] = MAP_ROWS[anim] || MAP_ROWS.idle;
  const i = anim === "die" ? Math.min(n - 1, Math.max(0, tick)) : ((tick % n) + n) % n;
  const base = entry.frames[row]?.[i] || null;
  return withHeld(base, entry.img, "map", p, i, row, entry.cw, entry.ch, sheetUrl);
}


// ------------------------------------------------------------
// 말 탄 모습: 말만 렌더한 프레임 + 내 캐릭터 상반신(지도 시트 대기 프레임)을 안장 위치에 합성
// ------------------------------------------------------------
const HORSE_ROOT = "../assets/images/worldmap/mounts/openmmo/";
const HORSE_SEATS = {"right_run_0":[102.6,93.1],"right_run_1":[102.7,91.5],"right_run_2":[102.4,92.6],"right_run_3":[102.3,94.9],"right_run_4":[102.7,95.0],"right_run_5":[103.2,95.2],"right_run_6":[103.1,94.9],"right_run_7":[102.5,94.0],"right_idle":[103.0,89.0],"down_run_0":[101.1,85.0],"down_run_1":[101.2,83.9],"down_run_2":[101.2,84.5],"down_run_3":[101.4,86.4],"down_run_4":[101.2,86.7],"down_run_5":[101.1,87.1],"down_run_6":[101.2,86.8],"down_run_7":[101.1,85.7],"down_idle":[100.2,81.9],"up_run_0":[100.9,75.6],"up_run_1":[100.8,74.3],"up_run_2":[100.8,75.3],"up_run_3":[100.6,77.3],"up_run_4":[100.8,77.1],"up_run_5":[100.9,76.9],"up_run_6":[100.8,76.7],"up_run_7":[100.9,76.4],"up_idle":[101.8,71.9]};
const horseImgs = new Map();
const riderFrames = new Map();

function horseImg(key) {
  let im = horseImgs.get(key);
  if (!im) { im = new Image(); im.src = `${HORSE_ROOT}horse_${key}.webp`; horseImgs.set(key, im); }
  return im;
}

function riderCrop(entry) {
  if (entry.rider !== undefined) return entry.rider;
  entry.rider = null;
  const img = entry.img, cw = entry.cw, ch = entry.ch;
  if (!img) return null;
  const hipY = Math.round(ch * 0.54);
  const cv = document.createElement("canvas");
  cv.width = cw; cv.height = hipY;
  const ctx = cv.getContext("2d");
  ctx.drawImage(img, 0, 0, cw, hipY, 0, 0, cw, hipY);
  const data = ctx.getImageData(0, hipY - 8, cw, 8).data;
  let minX = cw, maxX = -1;
  for (let y = 0; y < 8; y++) for (let x = 0; x < cw; x++) if (data[(y * cw + x) * 4 + 3] > 60) { if (x < minX) minX = x; if (x > maxX) maxX = x; }
  // 하반신(골반 아래 다리) — 말 옆구리에 늘어뜨려 그리기 위해 따로 잘라 둠 (적용자: Claude)
  const legH = Math.round(ch * 0.92) - hipY;
  const lg = document.createElement("canvas");
  lg.width = cw; lg.height = Math.max(1, legH);
  lg.getContext("2d").drawImage(img, 0, hipY, cw, legH, 0, 0, cw, legH);
  entry.rider = { canvas: cv, legs: lg, hipX: maxX >= minX ? (minX + maxX) / 2 : cw / 2, hipY, hipW: maxX >= minX ? maxX - minX + 1 : 10 };
  return entry.rider;
}

/**
 * 다리 표현: 서 있는 프레임의 하반신을 말 위 자세로 변형해 그린다.
 *  - 옆모습(right): 허벅지를 앞으로 약간 기울이고 종아리를 늘어뜨린 한쪽 다리(가까운 쪽)
 *  - 앞/뒤(down/up): 두 다리를 가로로 벌려 말 몸통 양옆에 걸친 모습
 */
function drawRiderLegs(ctx, rider, view, hx, hy, k, runFrame) {
  const lg = rider.legs;
  if (!lg) return;
  const w = lg.width, h = lg.height;
  const bob = runFrame >= 0 ? [0, 1, 2, 1, 0, -1, -2, -1][runFrame] * 0.04 : 0;
  ctx.save();
  if (view === "right") {
    // 골반을 축으로 앞쪽(+x)으로 기울인 다리, 세로는 살짝 짧게 (안장에 앉은 무릎 굽힘 느낌)
    ctx.translate(hx + 2 * k, hy - 2 * k);
    ctx.rotate(-0.42 + bob);
    ctx.drawImage(lg, -rider.hipX * k, 0, w * k, h * k * 0.82);
  } else {
    // 비스듬한 앞/뒤 모습: 두 다리를 몸통 폭보다 넓게 벌려(가로 확대) 말 옆구리에 걸치고, 무릎 굽힘만큼 짧게
    ctx.translate(hx, hy - 3 * k);
    ctx.rotate((view === "down" ? -0.12 : 0.1) + bob);
    ctx.drawImage(lg, -rider.hipX * k * 1.3, 0, w * k * 1.3, h * k * 0.74);
  }
  ctx.restore();
}

// ------------------------------------------------------------
// 기마 시트 (적용자: Claude): OpenMMO 말 + 내 캐릭터를 'ride' 애니메이션으로 함께 3D 렌더한 시트
//  assets/images/openmmo/ride/<지도 시트와 같은 이름>.webp
//  9열(대기, 질주 0~7) × 5행(오른쪽, 오른쪽아래, 오른쪽위, 아래, 위), 칸 196×200. 왼쪽 3방향은 반전.
// ------------------------------------------------------------
const rideSheets = new Map();
// v0.311 (적용자: Claude): 5행(오른쪽, 오른쪽아래, 오른쪽위, 아래, 위) × 칸 196×200 = 8방향(왼쪽 3방향은 반전).
//  예전 3행 시트(오른쪽, 아래=오른쪽아래, 위=오른쪽위)도 그대로 읽는다.
const RIDE_ROWS5 = { e: 0, se: 1, ne: 2, s: 3, n: 4 };
const RIDE_ROWS3 = { e: 0, se: 1, ne: 2, s: 1, n: 2 };
const RIDE_MIRROR = { w: "e", nw: "ne", sw: "se", right: "e", left: "e", down: "se", up: "ne" };
function rideRow(entry, dir) {
  const d = RIDE_MIRROR[dir] || dir;
  return (entry.rows === 5 ? RIDE_ROWS5 : RIDE_ROWS3)[d] ?? 0;
}
function loadRideSheet(url) {
  let entry = rideSheets.get(url);
  if (entry) return entry;
  entry = { ready: false, failed: false, frames: [], img: null, rows: 3 };
  rideSheets.set(url, entry);
  const img = new Image();
  img.onload = () => {
    entry.img = img;
    const cw = img.naturalWidth / 9;
    const rows = img.naturalHeight >= cw * 4 ? 5 : 3;
    const ch = img.naturalHeight / rows;
    entry.rows = rows; entry.cw = cw; entry.ch = ch;
    const jobs = [];
    for (let r = 0; r < rows; r++) {
      entry.frames[r] = [];
      for (let c = 0; c < 9; c++) {
        const cv = document.createElement("canvas");
        cv.width = cw; cv.height = ch;
        cv.getContext("2d").drawImage(img, c * cw, r * ch, cw, ch, 0, 0, cw, ch);
        jobs.push(new Promise((res) => cv.toBlob((b) => { entry.frames[r][c] = b ? URL.createObjectURL(b) : cv.toDataURL(); res(); }, "image/png")));
      }
    }
    Promise.all(jobs).then(() => { entry.ready = true; });
  };
  img.onerror = () => { entry.failed = true; };
  img.src = url;
  return entry;
}

/** 말 탄 내 캐릭터 프레임 URL. 준비 전이면 null (기존 기마 이미지로 대체). */
// 🐉 드래곤 기수(말 없이 기마 자세만 렌더한 3/4 시점) — assets/images/openmmo/dragonride/<지도 시트와 같은 이름>.webp (v0.150)
export function getDragonRiderUrl(p) {
  if (!p) return null;
  return getMapSheetUrl(p.charClass, p.gender, p.appearance, getHelmLook(p)).replace("/openmmo/map/", "/openmmo/dragonride/");
}

export function getRiderFrameUrl(p, dir, moving, tick) {
  if (!p) return null;
  const rideUrl = getMapSheetUrl(p.charClass, p.gender, p.appearance, getHelmLook(p)).replace("/openmmo/map/", "/openmmo/ride/");
  const rs = loadRideSheet(rideUrl);
  if (rs.ready) {
    const row = rideRow(rs, dir);
    const col = moving ? 1 + (((tick % 8) + 8) % 8) : 0;
    const base = rs.frames[row]?.[col] || null;
    return withHeld(base, rs.img, "ride", p, col, row, rs.cw, rs.ch, rideUrl);
  }
  if (!rs.failed) return null;
  // 시트가 없을 때만 예전 방식(말 프레임 + 상반신 합성)으로 대체
  const sheetUrl = getMapSheetUrl(p.charClass, p.gender, p.appearance, getHelmLook(p));
  const entry = loadMapSheet(sheetUrl);
  if (!entry.ready) return null;
  const view = /^n/.test(dir) || dir === "up" ? "up" : /^s/.test(dir) || dir === "down" ? "down" : "right";
  const key = moving ? `${view}_run_${((tick % 8) + 8) % 8}` : `${view}_idle`;
  const ck = `${sheetUrl}|${key}`;
  const cached = riderFrames.get(ck);
  if (cached) return cached.url || null;
  const hi = horseImg(key);
  if (!hi.complete || !hi.naturalWidth) return null;
  const rider = riderCrop(entry);
  if (!rider) return null;
  const slot = { url: null };
  riderFrames.set(ck, slot);
  const cv = document.createElement("canvas");
  cv.width = hi.naturalWidth; cv.height = hi.naturalHeight;
  const ctx = cv.getContext("2d");
  ctx.drawImage(hi, 0, 0);
  const [sx, sy] = HORSE_SEATS[key] || [cv.width / 2, cv.height / 2];
  const k = 1.35;
  const hipPX = sx, hipPY = sy + 6;
  drawRiderLegs(ctx, rider, view, hipPX, hipPY, k, moving ? ((tick % 8) + 8) % 8 : -1);
  ctx.drawImage(rider.canvas, Math.round(hipPX - rider.hipX * k), Math.round(hipPY - rider.hipY * k), rider.canvas.width * k, rider.canvas.height * k);
  cv.toBlob((b) => { slot.url = b ? URL.createObjectURL(b) : cv.toDataURL(); }, "image/png");
  return null;
}


/** 캐릭터 버튼용 얼굴 아바타 스타일 (포트레이트 440×660 기준 얼굴 위치) */
export function getAvatarStyle(p, sizePx = 40) {
  const male = p?.gender === "male";
  const [fx, fy] = male ? [224, 122] : [219, 140];
  const k = sizePx / 92;
  return {
    backgroundImage: `url("${getPlayerPortraitUrl(p)}")`,
    backgroundSize: `${Math.round(440 * k)}px ${Math.round(660 * k)}px`,
    backgroundPosition: `${Math.round(sizePx / 2 - fx * k)}px ${Math.round(sizePx / 2 - fy * k)}px`
  };
}
