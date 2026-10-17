import type { Texture } from 'three'

export interface ClassDef {
  name: string
  icon: string
  description: string
  model: string
  start: string
  weapons: string[]
  traits: Partial<Record<StatKey, number>>
  traitText: string
}

export type EnemyBehavior = 'chase' | 'march' | 'charge'

export interface EnemyDef {
  color: string
  radius: number
  hp: number
  speed: number
  damage: number
  xp: number
  chest?: boolean
  boss?: boolean
  behavior?: EnemyBehavior
  sides?: number
  sprite?: string
  attacks?: AttackDef[]
  keep?: number
}

export type AttackKind = 'shot' | 'fan' | 'ring' | 'slam' | 'rain'

export interface AttackDef {
  kind: AttackKind
  every: number
  range: number
  damage: number
  count?: number
  speed?: number
  size?: number
  color?: string
}

export type Pattern = 'scatter' | 'swarm' | 'ring' | 'line'

export interface Wave {
  from: number
  enemy: string
  interval: number
  pattern?: Pattern
  count?: number
}

export interface StageDef {
  name: string
  icon: string
  background: string
  ground: string
  props: string[]
  hpScale: number
  waves: Wave[]
}

export interface WeaponStats {
  damage: number
  cooldown: number
  count: number
  size: number
  speed: number
  duration: number
  pierce: number
  bounce: number
  homing: number
  splash: number
  echo: number
  wave: number
  cluster: number
  slow: number
}

export type StatKey =
  | 'damage'
  | 'cooldown'
  | 'speed'
  | 'magnet'
  | 'maxHp'
  | 'xpGain'
  | 'area'
  | 'armor'
  | 'regen'
  | 'shield'

export type WeaponBehaviorKind =
  'projectile' | 'orbit' | 'aura' | 'pool' | 'strike' | 'melee' | 'chain' | 'plant'

export interface BaseDef {
  name: string
  icon: string
  description: string
}

export type CoreStats = Pick<WeaponStats, 'damage' | 'cooldown' | 'count' | 'size'>

export type Upgrade = Partial<WeaponStats> & { note?: string }

export interface WeaponDef extends BaseDef {
  kind: 'weapon'
  behavior: WeaponBehaviorKind
  base: WeaponStats
  upgrades: Upgrade[]
  evolve: string
}

export interface ItemDef extends BaseDef {
  kind: 'item'
  stat: StatKey
  perLevel: number
  maxLevel: number
}

export type UpgradeDef = WeaponDef | ItemDef

export type Action = 'up' | 'down' | 'left' | 'right'

export type Keys = Record<Action, string>

export interface Body {
  x: number
  z: number
  radius: number
  color?: string
  lift?: number
  angle?: number
  px?: number
  pz?: number
  look?: number
  fx?: number
  fz?: number
  walk?: number
  gait?: number
  scale?: number
  cast?: { kind: string; angle: number; age: number }
}

export type OscillatorShape = OscillatorType

export type Sound =
  | 'shoot'
  | 'hit'
  | 'kill'
  | 'gem'
  | 'levelUp'
  | 'hurt'
  | 'crate'
  | 'chest'
  | 'select'
  | 'boss'
  | 'bossDeath'
  | 'stage'
  | 'death'
  | 'whistle'
  | 'boom'
  | 'zap'
  | 'frost'
  | 'bash'
  | 'plant'
  | 'ricochet'
  | 'swing'
  | 'awaken'

export type AxisPair = [number, number]

export interface QualityTier {
  particles: number
  ambient: number
  shadows: boolean
  mist: boolean
  dpr: number
  // use the lighter models from public/models/lod
  lod: boolean
}

export interface Point {
  x: number
  z: number
}

export interface ZoneOptions {
  radius: number
  damage: number
  life: number
  color: string
  delay?: number
  tick?: number
  angle?: number
  slow?: number
  minor?: boolean
  stun?: number
}

export type GameStatus = 'menu' | 'playing' | 'paused' | 'choosing' | 'dead'

export interface CardOffer {
  title: string
  cards: Card[]
  pending: PendingChoice
}

export type PendingChoice = { title: string; kind: 'levelUp' | 'chest' | 'crate' }

export interface Score {
  time: number
  level: number
  kills: number
  hero?: string
  stage?: number
}

export interface Best {
  time: number
  kills: number
  level: number
  stage: number
}

export interface Summary {
  by: string
  damage: Record<string, number>
}

export interface Checkpoint {
  classId: string
  seed: number
  levels: Levels
  level: number
  xp: number
  time: number
  stage: number
  stageSince: number
  kills: number
  hp: number
  shield: number
  rerolls: number
}

export type Quality = 'auto' | 'low' | 'medium' | 'high'

export interface GameStore {
  status: GameStatus
  classId: string
  setClass: (id: string) => void
  stage: number
  stageSince: number
  rerolls: number
  fov: number
  keys: Keys
  board: Score[]
  muted: boolean
  volume: number
  musicVolume: number
  reduceEffects: boolean
  hintsSeen: boolean
  showNumbers: boolean
  shake: boolean
  hudScale: number
  quality: Quality
  autoTier: number
  records: Record<string, Best>
  checkpoint: Checkpoint | null
  summary: Summary | null
  lastRank: number | null
  seed: number
  kills: number
  boss: number | null
  hp: number
  shield: number
  xp: number
  level: number
  time: number
  levels: Levels
  offer: CardOffer | null
  queue: PendingChoice[]
  start: (seed: number) => void
  toMenu: () => void
  nextStage: () => void
  reroll: () => void
  setFov: (fov: number) => void
  setKey: (action: Action, code: string) => void
  resetKeys: () => void
  setClock: (time: number, kills: number) => void
  setBoss: (ratio: number | null) => void
  togglePause: () => void
  toggleMute: () => void
  setVolume: (volume: number) => void
  setMusicVolume: (volume: number) => void
  toggleReduceEffects: () => void
  toggleNumbers: () => void
  toggleShake: () => void
  setHudScale: (scale: number) => void
  setQuality: (quality: Quality) => void
  dropTier: () => void
  skip: () => void
  saveCheckpoint: () => void
  resume: () => void
  markHintsSeen: () => void
  hurt: (amount: number) => void
  heal: (amount: number) => void
  rechargeShield: (amount: number) => void
  gainXp: (amount: number) => void
  openChest: () => void
  openCrate: () => void
  choose: (card: Card) => void
}

export interface TerrainLayer {
  cell: number
  chance: number
  minRadius: number
  maxRadius: number
  seed: number
}

export type Levels = Record<string, number>

export interface Card {
  id: string
  kind: UpgradeDef['kind'] | 'heal' | 'random'
  name: string
  icon: string
  level: number
  description: string
  changes?: string[]
  synergy?: string
}

export type DefOf<K extends UpgradeDef['kind']> = Extract<UpgradeDef, { kind: K }>

export interface SlotInfo {
  name: string
  level: string
  description: string
  lines: string[]
  perks: string[]
  next?: string
}

export type WeaponBehavior = (id: string, stats: WeaponStats, dt: number) => void

export interface WeaponStyle {
  aim?: 'strongest' | 'random'
  volley?: boolean
  spread?: number
  life?: number
  pierce?: number
  ramp?: number
  boomerang?: boolean
}

export interface Mortal extends Body {
  hp: number
  maxHp: number
  flash: number
}

export interface Enemy extends Mortal {
  def: EnemyDef
  vx: number
  vz: number
  timer: number
  dash: boolean
  slow?: number
  atk?: number[]
  aiming?: { index: number; left: number }
  pause?: number
  stride?: number
  warned?: boolean
}

export interface Corpse extends Body {
  sprite: string
  age: number
  span: number
}

export interface Bullet extends Body {
  kind: string
  vx: number
  vz: number
  life: number
  damage: number
  pierce: number
  bounce: number
  homing: number
  splash: number
  hit: Set<Mortal>
  boomerang?: boolean
  back?: boolean
  span?: number
  ramp?: number
  ox?: number
  oz?: number
}

export interface Gem extends Body {
  value: number
}

export interface Particle extends Body {
  vx: number
  vz: number
  life: number
  maxLife: number
  size: number
  rise?: number
  swirl?: { cx: number; cz: number; angle: number; radius: number; spin: number }
}

export interface Zone extends Body {
  life: number
  age: number
  span: number
  wait: number
  timer: number
  tick: number
  damage: number
  slow?: number
  minor?: boolean
  stun?: number
  weapon?: string
}

export interface EnemyShot extends Body {
  vx: number
  vz: number
  life: number
  damage: number
  by?: string
}

export interface Hazard extends Body {
  damage: number
  age: number
  wait: number
  span: number
  done: boolean
  by?: string
}

export interface Flash extends Body {
  kind: 'slash' | 'ring'
  age: number
  span: number
  wait: number
  life: number
}

export interface Floater {
  x: number
  z: number
  amount: number
  age: number
  big: boolean
  target: Mortal
}

export interface Beam {
  points: { x: number; z: number }[]
  life: number
  maxLife: number
}

export interface Later {
  at: number
  run: () => void
}

export interface Transition {
  from: number
  x: number
  z: number
  age: number
}

export interface EdgeMark {
  at: Body
  kind: 'boss' | 'chest' | 'danger' | 'gem'
}

export interface TouchPoint {
  originX: number
  originY: number
  x: number
  y: number
}

export interface PinchState {
  distance: number
  fov: number
}

export interface AmbientDrift {
  count: number
  colors: string[]
  size: [number, number]
  glow?: boolean
  rise: number
  drift: [number, number]
  sway: number
  height: [number, number]
  twinkle?: boolean
}

export interface AmbientMood {
  drifts: AmbientDrift[]
  mist?: { color: string; opacity: number; drift: [number, number] }
}

export interface FireSpec {
  color: string
  height: number
  glow: number
  sparks: number
}

export type Timed = Pick<Zone, 'x' | 'z' | 'age' | 'wait' | 'span' | 'life'> & { angle?: number }

export interface Look {
  scale?: number
  fade?: number
  spin?: number
  lift?: number
  dx?: number
}

export interface EntityLayerProps {
  source: () => Body[]
  color: string
  max: number
  flat?: number
  opacity?: number
  sides?: number
  texture?: Texture
  soft?: boolean
  size?: number
  tinted?: boolean
  additive?: boolean
  animate?: (body: never) => Look
}

export interface ModelLayerProps {
  name: string
  shadow?: boolean
  ghost?: boolean
  source: () => Body[]
  max: number
  size?: number
  attacker?: boolean
  fly?: {
    height: number
    grounded?: boolean
    scatter?: boolean
    spin?: number
    turn?: number
    pitch?: number
    tilt?: number
    roll?: number
    look?: (body: never) => Look
  }
}

export interface MenuMote {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  age: number
  life: number
  phase: number
  spark: boolean
}

export type ScreenPanel = 'heroes' | 'hall' | 'chain' | 'options'

export interface GaitProfile {
  stride: number
  swing: number
  bob: number
  sway: number
  lean: number
}

export interface CastSpec {
  duration: number
  face: boolean
  arms: number
  lunge?: number
  hop?: number
  squash?: number
}

export interface ZoneSpriteSpec {
  key: string
  name: string
  color: string
  look: (zone: Zone) => Look
  flat: boolean
  glow?: boolean
}

export interface BulletModelSpec {
  kind: string
  model: string
  size: number
  fly: {
    height?: number
    roll?: number
    pitch?: number
    spin?: number
    look?: (b: Bullet) => Look
  }
}

export type SpriteLayerProps = Omit<EntityLayerProps, 'texture'> & { name: string }

export type FxLayerProps = Omit<SpriteLayerProps, 'color' | 'soft' | 'additive'>

export type EnemyBase = Omit<EnemyDef, 'sprite' | 'attacks' | 'keep'>

export type BarVariant = 'hp' | 'xp' | 'boss'

export interface BarProps {
  value: number
  variant: BarVariant
  shield?: number
}

export interface IconProps {
  icon: string
}

export interface MenuFxProps {
  paused: boolean
}

export interface SlotsProps {
  kind: 'weapon' | 'item'
}

export interface ToggleProps {
  label: string
  checked: boolean
  onChange: () => void
}

export interface SliderProps {
  label: string
  min: number
  max: number
  step: number
  value: number
  onChange: (value: number) => void
}

export interface MenuButtonProps {
  label: string
  onClick: () => void
  primary?: boolean
}

export interface OnchainEntry {
  address: `0x${string}`
  score: number
}

export interface SubmitScoreState {
  status: 'idle' | 'signing' | 'confirming' | 'done' | 'failed'
  hash?: `0x${string}`
  message?: string
  submit: (score: number) => void
  reset: () => void
}

export interface SubmitScoreProps {
  score: Pick<Score, 'time' | 'kills' | 'level'>
}
