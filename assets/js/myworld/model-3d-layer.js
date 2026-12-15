// ============================================================
// ⛵ 실시간 3D glTF/GLB 범선 렌더러 (Dedicated Three.js 3/4 Isometric Overlay · v0.450)
//  - 에셋: /assets/models/myworld/ship_t/ship_t.glb (Ship T by gogiart · CC-BY-4.0 · Draco WebP 0.98MB)
//  - 지도 모드(3D 다크/주간/구글맵)와 무관하게 Leaflet 지도 위 정확한 화면 좌표에 3/4 쿼터뷰 3D 범선 실시간 렌더링
//  - 진행 방위 360° 부드러운 회전 + 파도 흔들림 애니메이션 · 모델 로딩 중에는 기존 2D 스프라이트로 자동 폴백
// ============================================================

const SHIP_GLB_URL = "/assets/models/myworld/ship_t/ship_t.glb?v=0.450";
const DRACO_DECODER_URL = "https://www.gstatic.com/draco/versioned/decoders/1.5.7/";

export function initModel3dLayer(ctx) {
  const { state, map, map3dCtrl, oceanVoyageApi, distMeters } = ctx;

  let THREE = null;
  let shipProto = null;
  let loadStarted = false;
  let ready = false;
  let canvas = null;
  let renderer = null;
  let scene = null;
  let camera = null;
  let myShipGroup = null;
  const otherShipGroups = new Map(); // uid -> THREE.Group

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

  async function ensureThreeAndModel() {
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
      renderer.setClearColor(0x000000, 0);

      scene = new THREE.Scene();
      const w = window.innerWidth;
      const h = window.innerHeight;
      camera = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, -2000, 2000);
      camera.position.set(0, 0, 1000);
      camera.lookAt(0, 0, 0);
      resizeRenderer();
      window.addEventListener("resize", resizeRenderer);

      // 선명한 3D 조명 (다크 바다 배경에서도 범선 선체·돛 디테일이 입체적으로 돋보이도록)
      scene.add(new THREE.AmbientLight(0xdbeafe, 1.35));
      const hemi = new THREE.HemisphereLight(0xfef9c3, 0x1e3a5f, 1.25);
      scene.add(hemi);
      const sun = new THREE.DirectionalLight(0xfffbeb, 2.0);
      sun.position.set(220, 320, 420);
      scene.add(sun);
      const rim = new THREE.DirectionalLight(0x38bdf8, 1.15);
      rim.position.set(-280, -140, 240);
      scene.add(rim);

      const draco = new DRACOLoader();
      draco.setDecoderPath(DRACO_DECODER_URL);
      const loader = new GLTFLoader();
      loader.setDRACOLoader(draco);

      loader.load(
        SHIP_GLB_URL,
        (gltf) => {
          const root = gltf.scene;
          const box = new THREE.Box3().setFromObject(root);
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          box.getSize(size);
          box.getCenter(center);

          const maxDim = Math.max(size.x, size.y, size.z, 0.001);
          const normScale = 1 / maxDim;

          // 모델 중심 원점화 & 앞방향(+Z) 정렬
          const inner = new THREE.Group();
          root.position.set(-center.x, -box.min.y - size.y * 0.25, -center.z);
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

          shipProto = inner;
          ready = true;
          startRenderLoop();
        },
        undefined,
        (err) => {
          console.warn("[model-3d-layer] ship_t.glb load failed:", err);
        }
      );
    } catch (e) {
      console.warn("[model-3d-layer] Three.js init failed:", e);
    }
  }

  function makeShipHolder() {
    // 3/4 쿼터뷰 틸트 컨테이너 + 내부 회전 그룹
    const holder = new THREE.Group();
    const tilt = new THREE.Group();
    tilt.rotation.x = 0.62; // ~35.5° 쿼터뷰 내려다보기 각도 (선체+돛이 입체적으로 보임)
    const spinner = new THREE.Group();
    spinner.add(shipProto.clone(true));
    tilt.add(spinner);
    holder.add(tilt);
    holder.userData = { tilt, spinner };
    return holder;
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
    if (!ready || !shipProto || !renderer || !scene || !camera || !canvas) return;

    const os = state.player?.oceanState;
    const sailing = Boolean(oceanVoyageApi?.isSailing?.());
    const hasAnchored = Boolean(
      os?.hasShip && !sailing
      && Number.isFinite(Number(os.shipLat)) && Number.isFinite(Number(os.shipLng))
    );
    const zoom = map?.getZoom?.() ?? 15;
    const pxSize = Math.max(62, Math.min(124, 96 * Math.pow(1.12, zoom - 15)));
    let anyVisible = false;

    // 1) 내 범선 (항해 중 또는 정박 중)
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
    return Boolean(ready && shipProto && renderer);
  }

  function tick() {
    const os = state.player?.oceanState;
    const need3d = Boolean(
      os?.hasShip
      || (state.otherPlayers || []).some((op) => op?.ocean_state?.hasShip)
    );
    if (need3d && !loadStarted) {
      ensureThreeAndModel();
    }
    if (ready) {
      updateHeading();
    }
  }

  return {
    tick,
    isShip3dActive
  };
}
