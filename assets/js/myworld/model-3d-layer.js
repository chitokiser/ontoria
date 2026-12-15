// ============================================================
// ⛵ 실시간 3D glTF/GLB 범선 렌더러 (MapLibre GL + Three.js · v0.449)
//  - 에셋: assets/models/myworld/ship_t/ship_t.glb (Ship T by gogiart · CC-BY-4.0 · Draco WebP 0.98MB)
//  - MapLibre GL Custom WebGL Layer 위에 Three.js로 유저 범선(항해/정박) 및 타 유저 범선을 실시간 3D 렌더링
//  - 3D 맵 비활성화 또는 모델 로딩 중에는 기존 2D 스프라이트로 자동 폴백 (무중단 호환)
// ============================================================

const SHIP_GLB_URL = "../assets/models/myworld/ship_t/ship_t.glb?v=0.449";
const DRACO_DECODER_URL = "https://www.gstatic.com/draco/versioned/decoders/1.5.7/";
const LAYER_ID = "mw-3d-ship-layer";

export function initModel3dLayer(ctx) {
  const { state, map3dCtrl, oceanVoyageApi, distMeters } = ctx;

  let THREE = null;
  let shipProto = null;     // 정규화된 THREE.Group 원본
  let shipNormScale = 1;    // 모델 길이 = 1m 기준 정규화 스케일
  let loadStarted = false;
  let ready = false;
  let attachedGlMap = null;
  let renderer = null;
  let scene = null;
  let camera = null;
  let myShipMesh = null;
  const otherShipMeshes = new Map(); // uid -> THREE.Object3D

  let smoothHeadingRad = 0;
  let lastLat = null;
  let lastLng = null;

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

          const maxHoriz = Math.max(size.x, size.z, 0.001);
          shipNormScale = 1 / maxHoriz;

          // 모델 중심을 원점으로, 바닥(흘수선)을 Y=0으로 정렬하고 MapLibre Z-up 좌표계에 맞춤
          const pivot = new THREE.Group();
          root.position.set(-center.x, -box.min.y, -center.z);
          // 모델이 X축으로 길면 Z축(앞방향)으로 정렬
          if (size.x > size.z * 1.15) {
            root.rotation.y = Math.PI / 2;
          }
          pivot.add(root);

          // 외곽 재질 밝기 보정 (다크 RPG 맵 위에서도 선명하게 보이도록)
          root.traverse((obj) => {
            if (obj.isMesh && obj.material) {
              const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
              mats.forEach((m) => {
                if (m.metalness !== undefined) m.metalness = Math.min(0.35, m.metalness);
                if (m.roughness !== undefined) m.roughness = Math.max(0.45, m.roughness);
              });
            }
          });

          shipProto = pivot;
          ready = true;
          attachLayerIfNeeded();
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

  function getMercatorCoord(glMap, lat, lng, altM = 0) {
    const ml = window.maplibregl;
    if (ml?.MercatorCoordinate?.fromLngLat) {
      return ml.MercatorCoordinate.fromLngLat([lng, lat], altM);
    }
    return null;
  }

  function updateHeading() {
    if (!Number.isFinite(state.pos?.lat) || !Number.isFinite(state.pos?.lng)) return;
    let targetRad = null;
    if (Number.isFinite(state.pos.targetLat) && Number.isFinite(state.pos.targetLng)) {
      const d = distMeters(state.pos.lat, state.pos.lng, state.pos.targetLat, state.pos.targetLng);
      if (d > 3) {
        const dLat = state.pos.targetLat - state.pos.lat;
        const dLng = (state.pos.targetLng - state.pos.lng) * Math.cos((state.pos.lat * Math.PI) / 180);
        targetRad = Math.atan2(dLng, dLat);
      }
    } else if (lastLat !== null && distMeters(lastLat, lastLng, state.pos.lat, state.pos.lng) > 2) {
      const dLat = state.pos.lat - lastLat;
      const dLng = (state.pos.lng - lastLng) * Math.cos((state.pos.lat * Math.PI) / 180);
      targetRad = Math.atan2(dLng, dLat);
    }
    lastLat = state.pos.lat;
    lastLng = state.pos.lng;
    if (targetRad !== null) {
      let diff = targetRad - smoothHeadingRad;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      smoothHeadingRad += diff * 0.22;
    }
  }

  function buildCustomLayer(glMap) {
    return {
      id: LAYER_ID,
      type: "custom",
      renderingMode: "3d",
      onAdd(mapInst, gl) {
        camera = new THREE.Camera();
        scene = new THREE.Scene();

        // 따뜻한 태양광 + 다크 해역 반사광 (범선 디테일 선명화)
        const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 1.45);
        scene.add(hemi);
        const sun = new THREE.DirectionalLight(0xfffbeb, 1.85);
        sun.position.set(40, -60, 120).normalize();
        scene.add(sun);
        const rim = new THREE.DirectionalLight(0x38bdf8, 0.85);
        rim.position.set(-50, 70, 60).normalize();
        scene.add(rim);

        renderer = new THREE.WebGLRenderer({
          canvas: mapInst.getCanvas(),
          context: gl,
          antialias: true
        });
        renderer.autoClear = false;
      },
      render(gl, matrix) {
        if (!ready || !shipProto || !renderer || !scene || !camera) return;

        const os = state.player?.oceanState;
        const sailing = Boolean(oceanVoyageApi?.isSailing?.());
        const hasAnchored = Boolean(
          os?.hasShip && !sailing
          && Number.isFinite(Number(os.shipLat)) && Number.isFinite(Number(os.shipLng))
        );
        const showMyShip = sailing || hasAnchored;
        const myLat = sailing ? state.pos.lat : Number(os?.shipLat);
        const myLng = sailing ? state.pos.lng : Number(os?.shipLng);

        const zoom = glMap.getZoom?.() ?? 15;
        // 줌아웃 시에도 범선이 잘 보이도록 줌 비례 월드 크기 보정 (줌 15 기준 약 62m)
        const shipWorldLenM = Math.max(26, Math.min(420, 62 * Math.pow(2, 15 - zoom)));
        const nowSec = performance.now() * 0.001;

        // 1) 내 범선 배치
        if (showMyShip && Number.isFinite(myLat) && Number.isFinite(myLng)) {
          if (!myShipMesh) {
            myShipMesh = shipProto.clone(true);
            scene.add(myShipMesh);
          }
          myShipMesh.visible = true;
          const mc = getMercatorCoord(glMap, myLat, myLng, 0);
          if (mc) {
            const s = mc.meterInMercatorCoordinateUnits() * shipWorldLenM * shipNormScale;
            myShipMesh.position.set(mc.x, mc.y, mc.z || 0);
            // MapLibre: +X 동, +Y 남, +Z 위 -> Three.js Y-up 모델을 Z-up으로 회전(+90° X)
            const wavePitch = Math.sin(nowSec * 2.1) * 0.04;
            const waveRoll = Math.cos(nowSec * 1.6) * 0.05;
            myShipMesh.rotation.order = "ZXY";
            myShipMesh.rotation.set(Math.PI / 2 + wavePitch, waveRoll, -smoothHeadingRad + Math.PI);
            myShipMesh.scale.set(s, s, s);
          }
        } else if (myShipMesh) {
          myShipMesh.visible = false;
        }

        // 2) 멀티플레이어 타 유저 범선 배치
        const activeOtherIds = new Set();
        for (const op of (state.otherPlayers || [])) {
          const opOs = op?.ocean_state;
          const opLat = op.displayLat ?? op.last_lat;
          const opLng = op.displayLng ?? op.last_lng;
          const opSailing = Boolean(
            opOs?.hasShip && (opOs.sailing || map3dCtrl?.isPointOnWater?.(opLat, opLng) === true)
            && Number(op.hp ?? 1) > 0 && !op.dragon_mounted
          );
          if (!opSailing || !Number.isFinite(opLat) || !Number.isFinite(opLng)) continue;
          activeOtherIds.add(op.user_id);
          let mesh = otherShipMeshes.get(op.user_id);
          if (!mesh) {
            mesh = shipProto.clone(true);
            scene.add(mesh);
            otherShipMeshes.set(op.user_id, mesh);
          }
          mesh.visible = true;
          const mc = getMercatorCoord(glMap, opLat, opLng, 0);
          if (mc) {
            const s = mc.meterInMercatorCoordinateUnits() * shipWorldLenM * shipNormScale;
            mesh.position.set(mc.x, mc.y, mc.z || 0);
            mesh.rotation.order = "ZXY";
            mesh.rotation.set(Math.PI / 2 + Math.sin(nowSec * 2.0 + 1.1) * 0.04, 0, Math.PI);
            mesh.scale.set(s, s, s);
          }
        }
        for (const [uid, mesh] of otherShipMeshes.entries()) {
          if (!activeOtherIds.has(uid)) {
            scene.remove(mesh);
            otherShipMeshes.delete(uid);
          }
        }

        camera.projectionMatrix = new THREE.Matrix4().fromArray(matrix);
        renderer.resetState();
        renderer.render(scene, camera);
        glMap.triggerRepaint();
      }
    };
  }

  function attachLayerIfNeeded() {
    if (!ready || !map3dCtrl?.isActive?.()) return;
    const glMap = map3dCtrl.getGlMap?.();
    if (!glMap || !glMap.isStyleLoaded?.()) return;
    if (attachedGlMap !== glMap) {
      attachedGlMap = glMap;
      myShipMesh = null;
      otherShipMeshes.clear();
    }
    if (!glMap.getLayer(LAYER_ID)) {
      try {
        glMap.addLayer(buildCustomLayer(glMap));
      } catch (e) {
        console.warn("[model-3d-layer] addLayer failed:", e);
      }
    }
  }

  function isShip3dActive() {
    if (!ready || !map3dCtrl?.isActive?.()) return false;
    const glMap = map3dCtrl.getGlMap?.();
    return Boolean(glMap && glMap.getLayer?.(LAYER_ID));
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
      attachLayerIfNeeded();
    }
  }

  return {
    tick,
    isShip3dActive
  };
}
