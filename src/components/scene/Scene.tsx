import { useEffect } from 'react'
import { Canvas, useLoader } from '@react-three/fiber'
import { TextureLoader } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { CLASSES } from '../../data/classes'
import { STAGES } from '../../data/stages'
import { COLORS, CRATE, ENEMY, FEEL } from '../../config/game'
import { meteorPose } from '../../game/meteor'
import { drawnProps } from '../../game/scenery'
import { useGame } from '../../game/store'
import { world } from '../../game/world'
import { useTier } from '../../platform/quality'
import type { Bullet, Zone } from '../../types'
import { Ambient } from './Ambient'
import { BeamLayer } from './BeamLayer'
import { EntityLayer, FxLayer, SpriteLayer } from './EntityLayer'
import { Ground } from './Ground'
import { HealthBars } from './HealthBars'
import { ModelLayer } from './ModelLayer'
import { PerfProbe } from './PerfProbe'
import { Shadows } from './Shadows'
import { CameraRig, GameLoop, Sky, ViewSync, Warmup } from './rigs'
import {
  arrowFall,
  bannerLook,
  corpseLook,
  haloLook,
  markLook,
  slashLook,
  waveLook,
} from './effects'
import {
  ALL_PROPS,
  BULLET_MODELS,
  ENEMY_SIDES,
  GEM_SPRITES,
  HAND_HEIGHT,
  MAX_BULLETS,
  MAX_EFFECTS,
  MAX_GEMS,
  MAX_TERRAIN,
  SCATTER_FLY,
  SPRITE_ENEMIES,
  ZONE_SPRITES,
} from './sceneData'
import { LOD_MODELS, detailUrl, modelUrl, spriteUrl } from './shared'

useLoader.preload(TextureLoader, [
  ...ZONE_SPRITES.map(({ name }) => spriteUrl(name)),
  ...STAGES.map((stage) => spriteUrl(stage.ground)),
])

useLoader.preload(
  GLTFLoader,
  [
    ...Object.values(CLASSES).map((hero) => hero.model),
    'fx-sword',
    'fx-arrow',
    'fx-meteor',
    'crate',
    'chest',
    ...GEM_SPRITES.map(([name]) => name),
    ...BULLET_MODELS.map((bullet) => bullet.model),
    ...SPRITE_ENEMIES,
    ...STAGES.flatMap((stage) => stage.props),
  ].map(modelUrl),
)

function Hero() {
  const model = CLASSES[useGame((s) => s.classId)].model
  return <ModelLayer key={model} name={model} size={1.3} source={() => [world.player]} max={1} />
}

// fetch the light models in the background, so dropping to low quality mid run swaps them in
// without the scene waiting on a download
const LOD_PRELOAD_DELAY = 4000

export function Scene() {
  const tier = useTier()
  useEffect(() => {
    const timer = window.setTimeout(
      () =>
        useLoader.preload(
          GLTFLoader,
          [...LOD_MODELS].map((name) => detailUrl(name, true)),
        ),
      LOD_PRELOAD_DELAY,
    )
    return () => window.clearTimeout(timer)
  }, [])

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
          fly={SCATTER_FLY}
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
        fly={SCATTER_FLY}
        source={() => world.chests}
        max={MAX_EFFECTS}
      />
      <ModelLayer
        name="crate"
        size={1.3}
        fly={SCATTER_FLY}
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
      <EntityLayer source={() => world.particles} color="white" max={FEEL.maxParticles} />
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
      <FxLayer
        name="fx-slash"
        flat={0.45}
        size={1.3}
        animate={(bullet: Bullet) => ({ spin: -(bullet.angle ?? 0), fade: 0.9 })}
        source={() => world.bullets.filter((bullet) => bullet.kind === 'wavecut')}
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
        source={() =>
          world.zones.filter((zone) => zone.color === COLORS.rain && zone.age < zone.wait)
        }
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
        name="fx-meteor"
        size={0.4}
        fly={{ height: 0.6, look: (zone: Zone) => meteorPose(zone.age, zone.wait) }}
        source={() =>
          world.zones.filter((zone) => zone.color === COLORS.strike && zone.age < zone.wait)
        }
        max={MAX_EFFECTS}
      />
      <FxLayer
        name="fx-strike"
        flat={0.07}
        size={1.1}
        animate={markLook}
        source={() => world.hazards}
        max={MAX_EFFECTS}
      />
      <FxLayer
        name="fx-slash"
        flat={0.9}
        size={1.5}
        animate={slashLook}
        source={() => world.flashes.filter((f) => f.kind === 'slash')}
        max={MAX_EFFECTS}
      />
      <FxLayer
        name="fx-wave"
        flat={0.08}
        size={1.4}
        animate={waveLook}
        source={() => world.flashes.filter((f) => f.kind === 'ring')}
        max={MAX_EFFECTS}
      />
      <FxLayer name="fx-glow" flat={0.8} tinted size={2.6} source={() => world.shots} max={300} />
      <FxLayer name="fx-glow" flat={0.82} size={1.1} source={() => world.shots} max={300} />
      <Hero />
      <FxLayer
        name="fx-wave"
        flat={0.06}
        size={1.5}
        animate={() => ({ fade: 0.35 })}
        source={() => [world.player]}
        max={1}
      />
      <HealthBars />
      <Warmup />
    </Canvas>
  )
}
