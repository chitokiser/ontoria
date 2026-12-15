// ============================================================
// ⛵ 실시간 3D glTF/GLB 범선 + 🐋 플리오사우루스(대왕고래) 렌더러 (Three.js 3/4 Isometric Overlay · v0.451)
//  - 범선: /assets/models/myworld/ship_t/ship_t.glb (Ship T by gogiart · CC-BY-4.0 · 0.98MB)
//  - 대왕고래: /assets/models/myworld/pliosaur/pliosaur.glb (Pliosaur by Spinnee · CC-BY-4.0 · 0.34MB)
//    · 평소(비전투): WebGL 수면 클리핑으로 머리쪽만 수면 위로 살짝 노출 + 물결 파동
//    · 교전/피격 시: 수면 위로 거대하게 솟아올라 범선 쪽으로 회전·돌진 반격 액션 연출!
// ============================================================

const SHIP_GLB_URL = "/assets/models/myworld/ship_t/ship_t.glb?v=0.450";
const PLIOSAUR_GLB_URL = "/assets/models/myworld/pliosaur/pliosaur.glb?v=0.451";
const DRACO_DECODER_URL = "https://www.gstatic.com/draco/versioned/decoders/1.5.7/";

export function initModel3dLayer(ctx) {
  const { state, map, map3dCtrl, oceanVoyageApi, distMeters } = ctx;

  let THREE = null;
  let shipProto = null;
  let pliosaurProto = null;
  let loadStarted = false;
  let shipReady = false;
  let pliosaurReady = false;
  let canvas = null;
  let renderer = null;
  let scene = null;
  let camera = null;
  let myShipGroup = null;
  const otherShipGroups = new Map(); // uid -> THREE.Group
  const pliosaurGroups = new Map();  // mobId -> { holder, clipPlane, emerge, headingRad }

  let smoothHeadingRad = Math.PI * 0.25;
  let lastLat = null;
  let lastLng = null;
  let rafId = null;

  function ensureCanvas() {
    if (canvas) return canvas;
    canvas = document.createElement("canvas");
    canvas.id = "mwShip3dOverlayCanvas";
    canvas.style.cssText = `
      position: fixed; inset: 0; width: 100vw; height: 100dvh;
      pointer-events: none; z-index: 445; display: none;
    `;
    document.body.appendChild(canvas);
    return canvas;
  }

  function resizeRenderer() {
    if (!renderer || !camera || !canvas) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.left = -w / 2;
    camera.right = w / 2;
    camera.top = h / 2;
    camera.bottom = -h / 2;
    camera.updateProjectionMatrix();
  }

  function normalizeModel(root, yBias = 0.25) {
    const box = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    const normScale = 1 / maxDim;

    const inner = new THREE.Group();
    root.position.set(-center.x, -box.min.y - size.y * yBias, -center.z);
    if (size.x > size.z * 1.15) {
      root.rotation.y = Math.PI / 2;
    }
    inner.add(root);
    inner.scale.setScalar(normScale);

    root.traverse((obj) => {
      if (obj.isMesh && obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          if (m.metalness !== undefined) m.metalness = Math.min(0.28, m.metalness);
          if (m.roughness !== undefined) m.roughness = Math.max(0.45, m.roughness);
        });
      }
    });
    return inner;
  }

  async function ensureThreeAndModels() {
    if (loadStarted) return;
    loadStarted = true;
    try {
      const [threeMod, gltfMod, dracoMod] = await Promise.all([
        import("https://esm.sh/three@0.169.0"),
        import("https://esm.sh/three@0.169.0/examples/jsm/loaders/GLTFLoader.js"),
        import("https://esm.sh/three@0.169.0/examples/jsm/loaders/DRACOLoader.js")
      ]);
      THREE = threeMod;
      const { GLTFLoader } = gltfMod;
      const { DRACOLoader } = dracoMod;

      ensureCanvas();
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.localClippingEnabled = true; // 🌊 플리오사우루스 수면 아래 몸통 클리핑(머리만 노출)
      renderer.setClearColor(0x000000, 0);

      scene = new THREE.Scene();
      const w = window.innerWidth;
      const h = window.innerHeight;
      camera = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, -2000, 2000);
      camera.position.set(0, 0, 1000);
      camera.lookAt(0, 0, 0);
      resizeRenderer();
      window.addEventListener("resize", resizeRenderer);

      scene.add(new THREE.AmbientLight(0xdbeafe, 1.35));
      scene.add(new THREE.HemisphereLight(0xfef9c3, 0x1e3a5f, 1.25));
      const sun = new THREE.DirectionalLight(0xfffbeb, 2.0);
      sun.position.set(220, 320, 420);
      scene.add(sun);
      const rim = new THREE.DirectionalLight(0x38bdf8, 1.2);
      rim.position.set(-280, -140, 240);
      scene.add(rim);

      const draco = new DRACOLoader();
      draco.setDecoderPath(DRACO_DECODER_URL);
      const loader = new GLTFLoader();
      loader.setDRACOLoader(draco);

      // 1) 범선 ship_t.glb 로드
      loader.load(
        SHIP_GLB_URL,
        (gltf) => {
          shipProto = normalizeModel(gltf.scene, 0.25);
          shipReady = true;
          startRenderLoop();
        },
        undefined,
        (err) => console.warn("[model-3d-layer] ship_t.glb load failed:", err)
      );

      // 2) 대왕고래 대체 플리오사우루스 pliosaur.glb 로드
      loader.load(
        PLIOSAUR_GLB_URL,
        (gltf) => {
          pliosaurProto = normalizeModel(gltf.scene, 0.45);
          pliosaurReady = true;
          // 이미 떠 있는 2D 고래 아이콘 즉시 숨김
          document.querySelectorAll(".ov-whale-2d-img").forEach((el) => { el.style.opacity = "0"; });
          startRenderLoop();
        },
        undefined,
        (err) => console.warn("[model-3d-layer] pliosaur.glb load failed:", err)
      );
    } catch (e) {
      console.warn("[model-3d-layer] Three.js init failed:", e);
    }
  }

  function makeShipHolder() {
    const holder = new THREE.Group();
    const tilt = new THREE.Group();
    tilt.rotation.x = 0.62;
    const spinner = new THREE.Group();
    spinner.add(shipProto.clone(true));
    tilt.add(spinner);
    holder.add(tilt);
    holder.userData = { tilt, spinner };
    return holder;
  }

  function makePliosaurEntry() {
    const holder = new THREE.Group();
    const tilt = new THREE.Group();
    tilt.rotation.x = 0.56;
    const spinner = new THREE.Group();
    const model = pliosaurProto.clone(true);

    // 각 개체 전용 수면 클리핑 플레인 (화면 Y축 기준 수면 아래 몸통 숨김 → 평소 머리만 노출!)
    const clipPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    model.traverse((obj) => {
      if (obj.isMesh && obj.material) {
        const cloneMat = (m) => {
          const cm = m.clone();
          cm.clippingPlanes = [clipPlane];
          cm.clipShadows = true;
          return cm;
        };
        obj.material = Array.isArray(obj.material) ? obj.material.map(cloneMat) : cloneMat(obj.material);
      }
    });

    // 수면 파문 링 (머리/몸통이 물 위로 솟을 때 생동감 있는 하얀 물거품 링)
    const ringGeo = new THREE.RingGeometry(0.22, 0.34, 28);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd, transparent: true, opacity: 0.48, side: THREE.DoubleSide, depthWrite: false
    });
    const rippleRing = new THREE.Mesh(ringGeo, ringMat);
    rippleRing.rotation.x = -Math.PI / 2;
    rippleRing.position.y = -0.02;

    spinner.add(model);
    tilt.add(spinner);
    tilt.add(rippleRing);
    holder.add(tilt);

    return {
      holder, tilt, spinner, model, clipPlane, rippleRing,
      emerge: 0, // 0 = 머리만 노출, 1 = 교전 시 수면 위로 솟아오름
      headingRad: Math.random() * Math.PI * 2
    };
  }

  function placeShipAtLatLng(holder, lat, lng, headingRad, pxSize, wavePhase) {
    if (!map || !Number.isFinite(lat) || !Number.isFinite(lng)) {
      holder.visible = false;
      return false;
    }
    const pt = map.latLngToContainerPoint([lat, lng]);
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (!pt || pt.x < -140 || pt.y < -140 || pt.x > w + 140 || pt.y > h + 140) {
      holder.visible = false;
      return false;
    }
    holder.visible = true;
    holder.position.set(pt.x - w / 2, h / 2 - pt.y + 8, 0);
    holder.scale.setScalar(pxSize);
    const { tilt, spinner } = holder.userData;
    const nowSec = performance.now() * 0.001 + wavePhase;
    tilt.rotation.x = 0.62 + Math.sin(nowSec * 2.1) * 0.045;
    tilt.rotation.z = Math.cos(nowSec * 1.7) * 0.055;
    spinner.rotation.y = headingRad;
    return true;
  }

  function updateHeading() {
    if (!Number.isFinite(state.pos?.lat) || !Number.isFinite(state.pos?.lng)) return;
    let targetRad = null;
    if (Number.isFinite(state.pos.targetLat) && Number.isFinite(state.pos.targetLng)) {
      const d = distMeters(state.pos.lat, state.pos.lng, state.pos.targetLat, state.pos.targetLng);
      if (d > 3) {
        const dLat = state.pos.targetLat - state.pos.lat;
        const dLng = (state.pos.targetLng - state.pos.lng) * Math.cos((state.pos.lat * Math.PI) / 180);
        targetRad = Math.atan2(dLng, -dLat);
      }
    } else if (lastLat !== null && distMeters(lastLat, lastLng, state.pos.lat, state.pos.lng) > 2) {
      const dLat = state.pos.lat - lastLat;
      const dLng = (state.pos.lng - lastLng) * Math.cos((state.pos.lat * Math.PI) / 180);
      targetRad = Math.atan2(dLng, -dLat);
    }
    lastLat = state.pos.lat;
    lastLng = state.pos.lng;
    if (targetRad !== null) {
      let diff = targetRad - smoothHeadingRad;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      smoothHeadingRad += diff * 0.16;
    }
  }

  function renderFrame() {
    rafId = requestAnimationFrame(renderFrame);
    if (!renderer || !scene || !camera || !canvas) return;

    const nowMs = Date.now();
    const nowSec = performance.now() * 0.001;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const zoom = map?.getZoom?.() ?? 15;
    const pxSize = Math.max(62, Math.min(124, 96 * Math.pow(1.12, zoom - 15)));
    let anyVisible = false;

    // 1) 내 범선 (항해 중 또는 정박 중)
    if (shipReady && shipProto) {
      const os = state.player?.oceanState;
      const sailing = Boolean(oceanVoyageApi?.isSailing?.());
      const hasAnchored = Boolean(
        os?.hasShip && !sailing
        && Number.isFinite(Number(os.shipLat)) && Number.isFinite(Number(os.shipLng))
      );
      if (sailing || hasAnchored) {
        if (!myShipGroup) {
          myShipGroup = makeShipHolder();
          scene.add(myShipGroup);
        }
        const myLat = sailing ? state.pos.lat : Number(os.shipLat);
        const myLng = sailing ? state.pos.lng : Number(os.shipLng);
        if (placeShipAtLatLng(myShipGroup, myLat, myLng, smoothHeadingRad, pxSize, 0)) {
          anyVisible = true;
        }
      } else if (myShipGroup) {
        myShipGroup.visible = false;
      }

      // 2) 멀티플레이어 타 유저 범선
      const activeOthers = new Set();
      let idx = 1;
      for (const op of (state.otherPlayers || [])) {
        const opOs = op?.ocean_state;
        const opLat = op.displayLat ?? op.last_lat;
        const opLng = op.displayLng ?? op.last_lng;
        const opSailing = Boolean(
          opOs?.hasShip && (opOs.sailing || map3dCtrl?.isPointOnWater?.(opLat, opLng) === true)
          && Number(op.hp ?? 1) > 0 && !op.dragon_mounted
        );
        if (!opSailing || !Number.isFinite(opLat) || !Number.isFinite(opLng)) continue;
        activeOthers.add(op.user_id);
        let g = otherShipGroups.get(op.user_id);
        if (!g) {
          g = makeShipHolder();
          scene.add(g);
          otherShipGroups.set(op.user_id, g);
        }
        const opHeading = op.flip ? -Math.PI * 0.5 : Math.PI * 0.5;
        if (placeShipAtLatLng(g, opLat, opLng, opHeading, pxSize * 0.94, idx * 1.3)) {
          anyVisible = true;
        }
        idx++;
      }
      for (const [uid, g] of otherShipGroups.entries()) {
        if (!activeOthers.has(uid)) {
          scene.remove(g);
          otherShipGroups.delete(uid);
        }
      }
    }

    // 3) 🐋 3D 플리오사우루스(대왕고래): 평소 머리만 수면 위 노출 → 범선이 공격 시 솟아올라 범선 돌진 반격!
    if (pliosaurReady && pliosaurProto && map) {
      const mobs = oceanVoyageApi?.getActiveSeaMobs?.() || [];
      const activeWhaleIds = new Set();
      const shipPt = (Number.isFinite(state.pos?.lat) && Number.isFinite(state.pos?.lng))
        ? map.latLngToContainerPoint([state.pos.lat, state.pos.lng])
        : null;

      for (const m of mobs) {
        if (m.species !== "whale" || m.dead) continue;
        activeWhaleIds.add(m.id);
        let ent = pliosaurGroups.get(m.id);
        if (!ent) {
          ent = makePliosaurEntry();
          scene.add(ent.holder);
          pliosaurGroups.set(m.id, ent);
        }

        const pt = map.latLngToContainerPoint([m.lat, m.lng]);
        if (!pt || pt.x < -160 || pt.y < -160 || pt.x > w + 160 || pt.y > h + 160) {
          ent.holder.visible = false;
          continue;
        }
        ent.holder.visible = true;
        anyVisible = true;

        // 비전투(emerge → 0: 머리만 노출) vs 교전/피격(emerge → 1: 수면 위로 솟아오름!)
        const isFighting = Boolean(m.aggro);
        const targetEmerge = isFighting ? 1.0 : 0.0;
        ent.emerge += (targetEmerge - ent.emerge) * 0.1;

        // 범선 쪽 방향 계산
        let dirX = 0, dirY = 0;
        if (shipPt) {
          const dx = shipPt.x - pt.x;
          const dy = shipPt.y - pt.y;
          const len = Math.hypot(dx, dy) || 1;
          dirX = dx / len;
          dirY = dy / len;
          if (isFighting) {
            const targetH = Math.atan2(dx, dy);
            let diff = targetH - ent.headingRad;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            ent.headingRad += diff * 0.16;
          } else {
            ent.headingRad += 0.004; // 평소 천천히 주위를 경계
          }
        }

        // 공격 돌진(Lunge) 애니메이션: 0 → 1 → 0 포물선 돌진!
        let lungeFrac = 0;
        if (m.lungeUntil && nowMs < m.lungeUntil) {
          const dur = Math.max(200, (m.lungeUntil - (m.lungeAt || (m.lungeUntil - 750))));
          const t = Math.max(0, Math.min(1, (nowMs - (m.lungeAt || (m.lungeUntil - dur))) / dur));
          lungeFrac = Math.sin(t * Math.PI); // 0 -> 1(최대 돌진) -> 0(복귀)
        }

        const tierScale = m.tier >= 10 ? 1.32 : m.tier >= 7 ? 1.18 : m.tier >= 4 ? 1.06 : 0.94;
        const mobPx = pxSize * 1.18 * tierScale;
        const baseX = pt.x - w / 2 + dirX * lungeFrac * 34;
        const baseY = h / 2 - pt.y + 4 - dirY * lungeFrac * 34;

        // 수면 클리핑 높이: 평소에는 머리 끝(~상단 28%)만 보이게 깊이 잠기고, 교전·돌진 시 수면 위로 솟구침!
        const waterLineScreenY = h / 2 - pt.y - 2;
        ent.clipPlane.constant = -(waterLineScreenY - ent.emerge * 18 - lungeFrac * 20);

        // 모델 배치: 평소 머리만 삐죽(코를 위로 들고 잠김), 교전 시 몸을 일으켜 범선을 향해 덮침!
        const bob = Math.sin(nowSec * 2.2 + (m.tier || 1)) * 3.5;
        const submergeOffset = -mobPx * 0.24 * (1 - ent.emerge) + lungeFrac * 16 + bob;
        ent.holder.position.set(baseX, baseY + submergeOffset, 10);
        ent.holder.scale.setScalar(mobPx);

        // 평소: 고개를 위로 들고 머리만 수면 위(-0.55 rad) / 교전·돌진: 앞으로 덮치는 각도(+0.28 rad)
        const pitch = -0.55 * (1 - ent.emerge) + 0.28 * lungeFrac;
        ent.model.rotation.x = pitch;
        ent.spinner.rotation.y = ent.headingRad;

        // 수면 파문 링 크기 & 맥동
        const ringPulse = 1 + Math.sin(nowSec * (isFighting ? 5.2 : 2.0)) * 0.14 + lungeFrac * 0.45;
        ent.rippleRing.scale.setScalar((0.75 + ent.emerge * 0.55) * ringPulse);
        ent.rippleRing.material.opacity = 0.35 + ent.emerge * 0.25 + lungeFrac * 0.3;
        ent.rippleRing.position.y = -submergeOffset / Math.max(1, mobPx);
      }

      for (const [id, ent] of pliosaurGroups.entries()) {
        if (!activeWhaleIds.has(id)) {
          scene.remove(ent.holder);
          pliosaurGroups.delete(id);
        }
      }
    }

    canvas.style.display = anyVisible ? "block" : "none";
    if (anyVisible) {
      renderer.render(scene, camera);
    }
  }

  function startRenderLoop() {
    if (rafId !== null) return;
    rafId = requestAnimationFrame(renderFrame);
  }

  function isShip3dActive() {
    return Boolean(shipReady && shipProto && renderer);
  }

  function isPliosaur3dActive() {
    return Boolean(pliosaurReady && pliosaurProto && renderer);
  }

  function tick() {
    const os = state.player?.oceanState;
    const hasWhales = (oceanVoyageApi?.getActiveSeaMobs?.() || []).some((m) => m.species === "whale");
    const need3d = Boolean(
      os?.hasShip
      || hasWhales
      || (state.otherPlayers || []).some((op) => op?.ocean_state?.hasShip)
    );
    if (need3d && !loadStarted) {
      ensureThreeAndModels();
    }
    if (shipReady) {
      updateHeading();
    }
  }

  return {
    tick,
    isShip3dActive,
    isPliosaur3dActive
  };
}
