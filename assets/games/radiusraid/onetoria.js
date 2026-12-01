// ONETORIA bridge for Radius Raid (MIT, Jack Rugile)
(function () {
  "use strict";
  var W = 800, H = 600;

  // ---- 화면 맞춤 (800x600 캔버스를 창 크기에 맞게 확대/축소) ----
  window.__rrFit = function () {
    var wrap = document.getElementById("wrap");
    if (!wrap) return;
    var s = Math.min(window.innerWidth / W, window.innerHeight / H);
    $.otScale = s;
    wrap.style.width = W + "px"; wrap.style.height = H + "px";
    wrap.style.margin = "0";
    wrap.style.transform = "translate(" + (-W * s / 2) + "px," + (-H * s / 2) + "px) scale(" + s + ")";
    var inner = document.getElementById("wrap-inner");
    if (inner) { inner.style.width = W + "px"; inner.style.height = H + "px"; }
  };

  // ---- 점수 연동 ----
  var st = { score: 0, kills: 0, level: 1 }, running = false, lastSent = -1;
  function snap() {
    st.score = Math.floor($.score || 0); st.kills = $.kills || 0;
    st.level = ($.level && $.level.current != null) ? $.level.current + 1 : 1;
  }
  function post(type, extra) {
    snap();
    var m = { source: "onetoria-radiusraid", type: type, score: st.score, kills: st.kills, level: st.level };
    if (extra) for (var k in extra) m[k] = extra[k];
    try { parent.postMessage(m, "*"); } catch (e) {}
  }
  function wrapSetState() {
    var orig = $.setState;
    $.setState = function (next) {
      var prev = $.state;
      var r = orig.apply(this, arguments);
      if (next === "play" && (prev === "menu" || prev === "gameover" || prev === "")) {
        running = true; window.__RR_USED = 1; document.body.classList.add("playing"); lastSent = -1; post("start");
      } else if (next === "play") {
        document.body.classList.add("playing");
      }
      if (next === "pause") document.body.classList.remove("playing");
      if (next === "gameover" && running) { running = false; document.body.classList.remove("playing"); post("finish", { result: "gameover" }); }
      if (next === "menu" && running) { running = false; document.body.classList.remove("playing"); post("finish", { result: "quit" }); }
      return r;
    };
  }
  setInterval(function () {
    if (!running || $.state !== "play") return;
    snap();
    if (st.score !== lastSent) { lastSent = st.score; post("progress"); }
  }, 400);

  // 부모 페이지에서 새 도전 시작 시: 진행 중이던 판을 끝내고 메뉴로
  window.addEventListener("message", function (e) {
    var d = e.data;
    if (!d || d.source !== "onetoria-shell") return;
    if (d.type === "reset" && $.setState) { running = false; document.body.classList.remove("playing"); $.setState("menu"); }
  });

  // ---- 모바일 터치: 왼쪽 = 이동 스틱, 오른쪽 = 그 지점 조준 + 사격 ----
  var isTouch = ("ontouchstart" in window) || navigator.maxTouchPoints > 0;
  if (isTouch && matchMedia("(pointer: coarse)").matches) document.body.classList.add("touch");
  var stickId = null, aimId = null, sx = 0, sy = 0;
  var stick = document.getElementById("stick"), knob = document.getElementById("knob"), aimDot = document.getElementById("aimDot");
  function setAim(x, y, down) { $.mouse.ax = x; $.mouse.ay = y; if ($.mousescreen) $.mousescreen(); $.mouse.down = down ? 1 : 0; }
  function keysFrom(dx, dy) {
    var k = $.keys.state, t = 14;
    k.left = dx < -t ? 1 : 0; k.right = dx > t ? 1 : 0; k.up = dy < -t ? 1 : 0; k.down = dy > t ? 1 : 0;
  }
  var tz = document.getElementById("touch");
  tz.addEventListener("pointerdown", function (e) {
    if (e.pointerType === "mouse") return;
    e.preventDefault();
    var left = e.clientX < window.innerWidth * 0.45;
    if ($.state === "play" && left && stickId === null) {
      stickId = e.pointerId; sx = e.clientX; sy = e.clientY;
      stick.style.left = sx + "px"; stick.style.top = sy + "px"; stick.style.display = "block"; knob.style.transform = "";
    } else if (aimId === null) {
      aimId = e.pointerId; setAim(e.clientX, e.clientY, true);
      aimDot.style.left = e.clientX + "px"; aimDot.style.top = e.clientY + "px"; aimDot.style.display = $.state === "play" ? "block" : "none";
    }
  });
  tz.addEventListener("pointermove", function (e) {
    if (e.pointerId === stickId) {
      var dx = e.clientX - sx, dy = e.clientY - sy, d = Math.hypot(dx, dy), m = 45;
      if (d > m) { dx = dx / d * m; dy = dy / d * m; }
      knob.style.transform = "translate(" + dx + "px," + dy + "px)"; keysFrom(dx, dy);
    } else if (e.pointerId === aimId) {
      setAim(e.clientX, e.clientY, true); aimDot.style.left = e.clientX + "px"; aimDot.style.top = e.clientY + "px";
    }
  });
  function end(e) {
    if (e.pointerId === stickId) { stickId = null; stick.style.display = "none"; keysFrom(0, 0); }
    if (e.pointerId === aimId) { aimId = null; $.mouse.down = 0; aimDot.style.display = "none"; }
  }
  tz.addEventListener("pointerup", end); tz.addEventListener("pointercancel", end);

  window.addEventListener("load", function () {
    // game.js의 load 핸들러($.init) 다음에 실행됨
    setTimeout(function () { wrapSetState(); window.__RR_READY = 1; }, 0);
  });
})();
