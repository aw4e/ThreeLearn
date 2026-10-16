import { useEffect, useRef } from 'react'
import type { PerspectiveCamera } from 'three'
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber'
import { Color, Fog, TextureLoader } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { ENEMIES } from '../data/enemies'
import { STAGES } from '../data/stages'
import { CAMERA, COLORS, CRATE, ENEMY, FEEL, FOG, TIMESTEP, TRANSITION, clampFov } from '../game/config'
import { drawnProps } from '../game/scenery'
import { useTier } from '../game/quality'
import { useGame } from '../game/store'
import { step } from '../game/systems'
import { drawX, drawZ, snapshot, world } from '../game/world'
import type { Bullet, Zone } from '../game/world'
import { EntityLayer, SpriteLayer } from './EntityLayer'
import type { Look } from './EntityLayer'
import { CLASSES } from '../data/classes'
import { BeamLayer } from './BeamLayer'
import { arrowFall, bannerLook, corpseLook, haloLook, blastLook, markLook, poolLook, slashLook, steadyLook, waveLook } from './effects'
import { meteorPose } from '../game/meteor'
import { Ambient } from './Ambient'
import { Ground } from './Ground'
import { HealthBars } from './HealthBars'
import { ModelLayer } from './ModelLayer'
import { PerfProbe } from './PerfProbe'
import { Shadows } from './Shadows'
import { view } from './view'

const MAX_TERRAIN = 400
const ENEMY_SIDES = [24, 3, 4, 6, 8]
const SPRITE_ENEMIES = [...new Set(Object.values(ENEMIES).flatMap((def) => def.sprite ?? []))]
// Weapon zones, each drawn as one or more animated sprites
const ZONE_SPRITES: { key: string; name: string; color: string; look: (zone: Zone) => Look; flat: boolean; glow?: boolean }[] = [
  { key: 'wave', name: 'fx-wave', color: COLORS.pulse, look: waveLook, flat: true, glow: true },
  { key: 'pool', name: 'fx-oil', color: COLORS.pool, look: poolLook, flat: true },
  { key: 'mark', name: 'fx-strike', color: COLORS.strike, look: markLook, flat: true, glow: true },
  { key: 'blast', name: 'fx-wave', color: COLORS.strike, look: blastLook, flat: true, glow: true },
  { key: 'slash', name: 'fx-slash', color: COLORS.slash, look: slashLook, flat: true, glow: true },
  { key: 'bash', name: 'fx-wave', color: COLORS.bash, look: blastLook, flat: true, glow: true },
  { key: 'frost', name: 'fx-wave', color: COLORS.frost, look: waveLook, flat: true, glow: true },
  { key: 'bannerring', name: 'fx-wave', color: COLORS.banner, look: steadyLook, flat: true, glow: true },
  { key: 'trap', name: 'fx-trap', color: COLORS.trap, look: steadyLook, flat: true },
  { key: 'poison', name: 'fx-poison', color: COLORS.poison, look: poolLook, flat: true },
  { key: 'rainmark', name: 'fx-strike', color: COLORS.rain, look: markLook, flat: true, glow: true },
  { key: 'rainblast', name: 'fx-wave', color: COLORS.rain, look: blastLook, flat: true, glow: true },
]
// Projectile models by weapon id: a size that suits how thin it is, and how fast it spins along its length
const BULLET_MODELS: { kind: string; model: string; size: number; fly: { height?: number; roll?: number; pitch?: number; spin?: number; look?: (b: Bullet) => Look } }[] = [
  { kind: 'pulse', model: 'fx-pulse', size: 3, fly: {} },
  { kind: 'orb', model: 'fx-orb', size: 1.0, fly: { height: 0.45, roll: 9, look: (b: Bullet) => ({ lift: Math.abs(Math.sin(b.life * 8)) * 0.4 }) } },
  { kind: 'arrow', model: 'fx-arrow', size: 3.2, fly: {} },
  { kind: 'ricochet', model: 'fx-arrow', size: 3.2, fly: {} },
  { kind: 'barrage', model: 'fx-arrow', size: 3, fly: {} },
  { kind: 'swordthrow', model: 'fx-sword', size: 2.4, fly: { pitch: Math.PI / 2, spin: 14 } },
]
// How high above the ground bolts and swords are held
const HAND_HEIGHT = 0.85
// Gem sprites by the color of their tier, the plain gem has no tier color
const GEM_SPRITES: [string, string | undefined][] = [
  ['gem-1', undefined],
  ['gem-3', '#b04dff'],
  ['gem-8', '#ffd24d'],
  ['gem-50', '#ff4d4d'],
]
const ALL_PROPS = [...new Set(STAGES.flatMap((stage) => stage.props))]
const MAX_BULLETS = 300
const MAX_GEMS = 1000
const MAX_EFFECTS = 60

function GameLoop() {
  const spare = useRef(0)

  useFrame((_, frame) => {
    world.frame++
    const { dt, maxSteps } = TIMESTEP
    if (useGame.getState().status !== 'playing') {
      spare.current = 0
      world.alpha = 1
      return
    }

    spare.current = Math.min(spare.current + frame, dt * maxSteps)
    while (spare.current >= dt) {
      snapshot()
      step(dt)
      spare.current -= dt
      if (useGame.getState().status !== 'playing') {
        spare.current = 0
        break
      }
    }
    world.alpha = spare.current / dt
  })
  return null
}

// The wheel and a two finger pinch both widen or narrow the field of view
function CameraRig() {
  const canvas = useThree((s) => s.gl.domElement)

  useEffect(() => {
    const onWheel = (event: WheelEvent) => {
      const { fov, setFov } = useGame.getState()
      setFov(clampFov(fov + event.deltaY * CAMERA.zoomStep))
    }
    canvas.addEventListener('wheel', onWheel, { passive: true })
    return () => canvas.removeEventListener('wheel', onWheel)
  }, [canvas])

  useFrame(({ camera }) => {
    const x = drawX(world.player)
    const z = drawZ(world.player)
    const perspective = camera as PerspectiveCamera
    const { fov } = useGame.getState()
    if (perspective.fov !== fov) {
      perspective.fov = fov
      perspective.updateProjectionMatrix()
    }
    camera.position.set(x, CAMERA.height, z + CAMERA.distance)
    camera.lookAt(x, 0, z)

    // Shake moves the camera but not its target, so the view wobbles
    // The sim decays shake only while playing, so a menu or card offer must not keep it shaking
    const { reduceEffects, shake: shakes, status } = useGame.getState()
    const shake = reduceEffects || !shakes || status !== 'playing' ? 0 : world.shake * FEEL.shakeSize
    camera.position.x += (Math.random() - 0.5) * 2 * shake
    camera.position.y += (Math.random() - 0.5) * 2 * shake
  })
  return null
}

// The color behind the world fades from one stage to the next along with the ground
function Sky() {
  useFrame(({ scene }) => {
    const now = new Color(STAGES[useGame.getState().stage].background)
    const t = world.transition
    if (t) now.lerp(new Color(STAGES[t.from].background), 1 - Math.min(1, (t.age * TRANSITION.speed) / 60))
    scene.background = now
    if (!scene.fog) scene.fog = new Fog(now, FOG.near, FOG.far)
    scene.fog.color.copy(now)
  })
  return null
}

// Load every sprite up front, so changing stage never blanks the scene
const url = (name: string) => `${import.meta.env.BASE_URL}sprites/${name}.png`
const ALL_SPRITES = [
  ...ZONE_SPRITES.map(({ name }) => name),
  ...STAGES.map((stage) => stage.ground),
]
useLoader.preload(TextureLoader, ALL_SPRITES.map(url))
// Characters are 3D models made in tools/blender/sprites.py
const modelUrl = (name: string) => `${import.meta.env.BASE_URL}models/${name}.glb`
useLoader.preload(
  GLTFLoader,
  [
    ...Object.values(CLASSES).map((hero) => hero.model),
    'fx-sword', 'fx-arrow', 'icon-meteor', 'crate', 'chest',
    ...GEM_SPRITES.map(([name]) => name),
    ...BULLET_MODELS.map((bullet) => bullet.model),
    ...SPRITE_ENEMIES,
    ...STAGES.flatMap((stage) => stage.props),
  ].map(modelUrl),
)

// Hands the camera and canvas size to the HUD
function ViewSync() {
  useFrame(({ camera, size }) => {
    view.camera = camera
    view.width = size.width
    view.height = size.height
  })
  return null
}

// The hero is drawn as the model of the class chosen for this run
function Hero() {
  const model = CLASSES[useGame((s) => s.classId)].model
  return <ModelLayer key={model} name={model} size={1.3} source={() => [world.player]} max={1} />
}

export function Scene() {
  const tier = useTier()
  // The sim is frozen outside of play and a menu, card offer or pause screen sits on top, so
  // the world is not redrawn there. The last frame stays on screen and the whole GPU goes to the
  // interface, which matters on integrated graphics. A resize still draws once.
  const live = useGame((s) => s.status === 'playing')
  return (
    <Canvas
      className="canvas"
      frameloop={live ? 'always' : 'demand'}
      camera={{ fov: useGame.getState().fov }}
      dpr={[1, tier.dpr]}
      gl={{ stencil: true }}
    >
      <color attach="background" args={[STAGES[0].background]} />
      <Sky />
      <ambientLight intensity={1.7} />
      <directionalLight position={[-6, 10, 5]} intensity={2.2} />
      <GameLoop />
      <PerfProbe />
      <ViewSync />
      <CameraRig />
      <Ground />
      {ALL_PROPS.map((name) => (
        <ModelLayer
          key={name}
          name={name}
          fly={{ height: 0, grounded: true, scatter: true }}
          shadow={tier.shadows}
          source={() => drawnProps().filter((b) => b.color === name)}
          max={MAX_TERRAIN}
        />
      ))}
      {ZONE_SPRITES.map(({ key, name, color, look, flat, glow }) => (
        <SpriteLayer
          key={key}
          name={name}
          flat={flat ? 0.05 : undefined}
          soft={flat}
          additive={glow}
          size={flat ? 1.1 : 1}
          animate={look}
          source={() => world.zones.filter((zone) => zone.color === color)}
          color="white"
          max={MAX_EFFECTS}
        />
      ))}
      <Shadows />
      <Ambient />
      {GEM_SPRITES.map(([name, tint]) => (
        <ModelLayer
          key={name}
          name={name}
          size={1.4}
          fly={{ height: 0.25, grounded: true, spin: 1.6 }}
          source={() => world.gems.filter((gem) => gem.color === tint)}
          max={MAX_GEMS}
        />
      ))}
      <ModelLayer
        name="chest"
        size={1.3}
        fly={{ height: 0, grounded: true, scatter: true }}
        source={() => world.chests}
        max={MAX_EFFECTS}
      />
      <ModelLayer
        name="crate"
        size={1.3}
        fly={{ height: 0, grounded: true, scatter: true }}
        source={() => world.crates}
        max={CRATE.max + 1}
      />
      {ENEMY_SIDES.map((sides) => (
        <EntityLayer
          key={sides}
          sides={sides}
          source={() => world.enemies.filter((e) => !e.def.sprite && (e.def.sides ?? 24) === sides)}
          color="white"
          max={ENEMY.maxCount + 1}
        />
      ))}
      {SPRITE_ENEMIES.map((name) => (
        <ModelLayer
          key={name}
          name={name}
          size={1.3}
          attacker
          source={() => world.enemies.filter((e) => e.def.sprite === name)}
          max={ENEMY.maxCount + 1}
        />
      ))}
      {SPRITE_ENEMIES.map((name) => (
        <ModelLayer
          key={`gone-${name}`}
          name={name}
          size={1.3}
          ghost
          fly={{ height: 0, grounded: true, spin: 7, look: corpseLook }}
          source={() => world.corpses.filter((c) => c.sprite === name)}
          max={80}
        />
      ))}
      <SpriteLayer
        name="fx-wave"
        flat={0}
        soft
        tinted
        size={0.9}
        animate={haloLook}
        source={() => world.corpses}
        color="#ffd84a"
        max={80}
      />
      <EntityLayer
        source={() => world.particles}
        color="white"
        max={FEEL.maxParticles}
      />
      {BULLET_MODELS.map(({ kind, model, size, fly }) => (
        <ModelLayer
          key={kind}
          name={model}
          size={size}
          fly={{ height: HAND_HEIGHT, ...fly }}
          source={() => world.bullets.filter((bullet) => bullet.kind === kind)}
          max={MAX_BULLETS}
        />
      ))}
      <SpriteLayer
        name="fx-slash"
        flat={0.45}
        soft
        additive
        size={1.3}
        animate={(bullet: Bullet) => ({ spin: -(bullet.angle ?? 0), fade: 0.9 })}
        source={() => world.bullets.filter((bullet) => bullet.kind === 'wavecut')}
        color="white"
        max={MAX_BULLETS}
      />
      <ModelLayer
        name="prop-court-banner"
        size={0.3}
        fly={{ height: 0, grounded: true, look: bannerLook }}
        source={() => world.zones.filter((zone) => zone.color === COLORS.banner)}
        max={MAX_EFFECTS}
      />
      <BeamLayer />
      <ModelLayer
        name="fx-arrow"
        size={0.5}
        fly={{ height: 0.4, tilt: -Math.PI / 2, look: arrowFall }}
        source={() => world.zones.filter((zone) => zone.color === COLORS.rain && zone.age < zone.wait)}
        max={MAX_EFFECTS}
      />
      <ModelLayer
        name="fx-sword"
        size={1.6}
        fly={{ height: HAND_HEIGHT * 0.8, turn: Math.PI / 2, pitch: Math.PI / 2 }}
        source={() => world.blades}
        max={MAX_EFFECTS}
      />
      <ModelLayer
        name="icon-meteor"
        size={0.4}
        fly={{ height: 0.6, look: (zone: Zone) => meteorPose(zone.age, zone.wait) }}
        source={() => world.zones.filter((zone) => zone.color === COLORS.strike && zone.age < zone.wait)}
        max={MAX_EFFECTS}
      />
      <SpriteLayer
        name="fx-strike"
        flat={0.07}
        soft
        additive
        size={1.1}
        animate={markLook}
        source={() => world.hazards}
        color="white"
        max={MAX_EFFECTS}
      />
      <SpriteLayer
        name="fx-slash"
        flat={0.9}
        soft
        additive
        size={1.5}
        animate={slashLook}
        source={() => world.flashes.filter((f) => f.kind === 'slash')}
        color="white"
        max={MAX_EFFECTS}
      />
      <SpriteLayer
        name="fx-wave"
        flat={0.08}
        soft
        additive
        size={1.4}
        animate={waveLook}
        source={() => world.flashes.filter((f) => f.kind === 'ring')}
        color="white"
        max={MAX_EFFECTS}
      />
      {/* An enemy shot is a glow in its own color with a white heart */}
      <SpriteLayer name="fx-glow" flat={0.8} soft additive tinted size={2.6} source={() => world.shots} color="white" max={300} />
      <SpriteLayer name="fx-glow" flat={0.82} soft additive size={1.1} source={() => world.shots} color="white" max={300} />
      <Hero />
      {/* A ring on the ground keeps the hero findable when a crowd covers it */}
      <SpriteLayer
        name="fx-wave"
        flat={0.06}
        soft
        additive
        size={1.5}
        animate={() => ({ fade: 0.35 })}
        source={() => [world.player]}
        color="white"
        max={1}
      />
      <HealthBars />
    </Canvas>
  )
}
