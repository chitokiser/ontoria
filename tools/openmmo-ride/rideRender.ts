// 온토리아 기마 시트 렌더러 (적용자: Claude) — OpenMMO 캐릭터 + horse.glb + ride 애니메이션 + RiderMotion
import * as THREE from 'three/webgpu'
import { createCharacterModelRoot } from './lib/utils/characterAnimationUtils'
import { getCharacterModelPath } from './lib/utils/modelPaths'
import { loadGLB, configureGLTFRenderer } from './lib/utils/gltfCache'
import { RectAreaLightNode } from 'three/webgpu'
import { RectAreaLightTexturesLib } from 'three/addons/lights/RectAreaLightTexturesLib.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
RectAreaLightNode.setLTC(RectAreaLightTexturesLib.init())
import {
  loadCharacterModel,
  applyCharacterArmor,
  loadCharacterAnimationPack,
} from './lib/utils/characterModel'
import { HorseMount, HORSE_MODEL_PATH, RIDING_ANIMATION_PATH } from './lib/utils/horseMount'
import { RiderMotion } from './lib/utils/riderMotion'
import { updateValkyrieWings } from './lib/effects/valkyrie-wings'
import { mainHandBoneFor, poseMainHandProp, poseOffHandProp, forearmLength } from './lib/utils/handProps'
import { modularSwordAttachment } from './lib/utils/characterModel'
import { findBoneByName } from './lib/utils/characterAnimationUtils'

declare global {
  interface Window {
    __ride: any
  }
}

const qs = new URLSearchParams(location.search)
const W = Number(qs.get('w') || 400)
const H = Number(qs.get('h') || 300)
const REF_H = Number(qs.get('refh') || 300)

const renderer = new THREE.WebGPURenderer({ antialias: true, alpha: true, forceWebGL: true })
renderer.setPixelRatio(1)
renderer.setSize(W, H)
renderer.setClearColor(0x000000, 0)
document.body.appendChild(renderer.domElement)
const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(30, W / H, 0.1, 100)
const hemi = new THREE.HemisphereLight('#fff3e6', '#9294a0', Number(qs.get('hemi') || 0.45))
scene.add(hemi)
const back = new THREE.DirectionalLight('#dbe7ff', 0.6)
back.position.set(-3, 3.5, -3)
scene.add(back)
const keyL = new THREE.RectAreaLight('#fff2e3', Number(qs.get('key') || 3.5), 3, 2.5)
keyL.position.set(-1.8, 2.5, 3.5)
keyL.lookAt(0, 1.55, 0)
const fillL = new THREE.RectAreaLight('#edf4ff', 1.4, 3, 3)
fillL.position.set(1.8, 1.7, 3)
fillL.lookAt(0, 1.45, 0)
scene.add(keyL, fillL)
configureGLTFRenderer(renderer as any)
await renderer.init()
{
  const pm = new THREE.PMREMGenerator(renderer as any)
  scene.environment = pm.fromScene(new RoomEnvironment()).texture
  scene.environmentIntensity = Number(qs.get('env') || 0.18)
}

let mount: HorseMount | null = null
let motion: RiderMotion | null = null
let riderGroup = new THREE.Group()
let modelGroup = new THREE.Group()
let mixer: THREE.AnimationMixer | null = null
let charRoot: THREE.Group | null = null
let wingBeat = 0
const seat = new THREE.Vector3()

async function setup(opts: { cls: string; gender: 'male' | 'female'; hair?: string; face?: string; armor: Record<string, string | null>; weapon?: string | null }) {
  scene.remove(modelGroup)
  modelGroup = new THREE.Group()
  riderGroup = new THREE.Group()
  scene.add(modelGroup)
  const path = getCharacterModelPath(opts.cls as any, opts.gender)
  const [ch, horse, rider] = await Promise.all([
    loadCharacterModel(path, { face: (opts.face || 'default') as any }),
    loadGLB(HORSE_MODEL_PATH),
    loadCharacterAnimationPack(path, RIDING_ANIMATION_PATH),
  ])
  const { modelRoot } = createCharacterModelRoot(ch.scene)
  await applyCharacterArmor(modelRoot, opts.armor as any, { face: opts.face || 'default', hair: opts.hair, hair_color_original: true, eye_color_original: true, ...(opts as any).appearance } as any)
  charRoot = modelRoot
  mount = new HorseMount(horse as any)
  modelGroup.add(mount.root)
  riderGroup.add(modelRoot)
  modelGroup.add(riderGroup)
  motion = new RiderMotion(modelRoot)
  mixer = new THREE.AnimationMixer(modelRoot)
  const clip = (rider as any).animations.find((c: THREE.AnimationClip) => c.name === 'ride')
  if (clip) mixer.clipAction(clip).play()
  wingBeat = (opts as any).wing ?? 0
  const held: THREE.Object3D[] = []
  const o = opts as any
  if (o.main) {
    const g = await loadGLB(`/models/${o.main.model}`)
    const obj = (g as any).scene.clone(true)
    const bone = mainHandBoneFor(o.main.item)
    const sock = modularSwordAttachment(modelRoot, o.main.model)
    if (!sock) poseMainHandProp(obj, o.main.item, bone === 'LeftHand' ? forearmLength(modelRoot, bone, path + ':' + bone) : undefined, path)
    if (o.main.scale) obj.scale.multiplyScalar(o.main.scale)
    if (o.main.rot) { const [rx, ry, rz] = o.main.rot.map((d: number) => (d * Math.PI) / 180); obj.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz))) }
    if (o.main.shift) obj.translateOnAxis(new THREE.Vector3(...o.main.shift).normalize(), new THREE.Vector3(...o.main.shift).length())
    ;(sock ?? findBoneByName(modelRoot, bone))?.add(obj)
    held.push(obj)
  }
  if (o.off) {
    const g = await loadGLB(`/models/${o.off.model}`)
    const obj = (g as any).scene.clone(true)
    poseOffHandProp(obj, o.off.model, path)
    findBoneByName(modelRoot, 'LeftHand')?.add(obj)
    held.push(obj)
  }
  if (o.mask) {
    const keep = new Set<THREE.Object3D>()
    for (const h of held) h.traverse((x) => keep.add(x))
    modelGroup.traverse((x: any) => {
      if (!x.isMesh || keep.has(x)) return
      const mats = Array.isArray(x.material) ? x.material : [x.material]
      const nm = mats.map((m: any) => { const c = m.clone(); c.colorWrite = false; return c })
      x.material = Array.isArray(x.material) ? nm : nm[0]
    })
  }
  return { ok: true, clip: !!clip }
}

// 말·기수 한 프레임: speed 8 = 질주, 0 = 대기. phase(0~1) = 질주 보폭 위치
function pose(speed: number, phase: number, warm = 3.0) {
  if (!mount || !mixer || !motion || !charRoot) return
  // 처음부터 다시: 같은 시간 → 같은 그림
  ;(mount as any).mixer.stopAllAction?.()
  ;(mount as any).current = null
  ;(mount as any).previousRotation = null
  ;(mount as any).riderFacingYaw = 0
  ;(mount as any).mixer.setTime(0)
  const step = 1 / 60
  const stride = 20 / 30
  const target = warm + phase * stride
  let t = 0
  motion.restore()
  while (t < target - 1e-6) {
    const dt = Math.min(step, target - t)
    mount.update(dt, speed, 0)
    t += dt
  }
  mixer.setTime(speed > 0 ? target : 0)
  mount.root.updateWorldMatrix(true, true)
  mount.seat.getWorldPosition(seat)
  riderGroup.position.copy(modelGroup.worldToLocal(seat.clone()))
  riderGroup.position.y += mount.riderBaseOffsetY
  motion.restore()
  mixer.update(0)
  { const tt = Math.acos(1 - 2 * wingBeat) / (4 * Math.PI); updateValkyrieWings(charRoot, 0, { getClip: () => ({ name: 'walk', duration: 1 }), time: tt } as any) }
  motion.apply(mount.riderHipLift, mount.riderHandLift, mount.riderIdleWeight, mount.riderFacingYaw)
}

async function shot(yaw: number, speed: number, phase: number, cam: { y: number; d: number; look: number; fov?: number }) {
  modelGroup.rotation.y = yaw
  camera.fov = cam.fov ?? 30
  camera.aspect = W / REF_H
  camera.setViewOffset(W, REF_H, 0, 0, W, H)
  camera.updateProjectionMatrix()
  camera.position.set(0, cam.y, cam.d)
  camera.lookAt(0, cam.look, 0)
  pose(speed, phase)
  modelGroup.updateWorldMatrix(true, true)
  await renderer.renderAsync(scene, camera)
  return renderer.domElement.toDataURL('image/png')
}

window.__ride = { setup, shot, renderer, scene, THREE, get charRoot() { return charRoot } }
;(document.getElementById('status') as HTMLElement).textContent = 'ready'
