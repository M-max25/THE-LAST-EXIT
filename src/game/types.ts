export type GameScreen = 'title' | 'playing' | 'paused' | 'gameover';

export type PlayPhase = 'cinematic' | 'explore' | 'cctv' | 'breaker' | 'inventory' | 'note';

export type Difficulty = 'story' | 'standard' | 'nightmare';

export type EndingType = 'escape' | 'truth' | 'loop' | 'caught';

export type ZoneId =
  | 'reception'
  | 'ward'
  | 'theatre'
  | 'security'
  | 'basement'
  | 'archive'
  | 'secret';

export type FloorMaterial = 'tile' | 'concrete' | 'metal' | 'carpet';

export type ItemCategory = 'component' | 'key' | 'consumable' | 'document' | 'recording';

export interface GameItemDef {
  id: string;
  name: string;
  category: ItemCategory;
  description: string;
  clueText?: string;
  transcript?: string[];
  accentColor: string;
}

export interface WorldItemInstance {
  id: string;
  itemId: string;
  x: number;
  y: number;
  z: number;
  zone: ZoneId;
  collected: boolean;
}

export interface DoorDef {
  id: string;
  label: string;
  gridX: number;
  gridZ: number;
  orientation: 'ns' | 'ew'; // ns = doorway traverses N-S (door panel stretches along X), ew = traverses E-W (stretches along Z)
  locked: boolean;
  requiredItemId?: string;
  requiresPower?: boolean;
  requiresSecurityUnlock?: boolean;
  isExit?: boolean;
  isSecret?: boolean;
  zone: ZoneId;
}

export interface DoorState extends DoorDef {
  openProgress: number; // 0 = closed, 1 = open
  isOpen: boolean;
}

export interface HidingSpotDef {
  id: string;
  label: string;
  kind: 'locker' | 'bed';
  x: number;
  z: number;
  facingYaw: number; // direction player looks out from inside
  exitX: number;
  exitZ: number;
  zone: ZoneId;
}

export interface PropDef {
  id: string;
  kind:
    | 'reception_desk'
    | 'bed'
    | 'operating_table'
    | 'surgical_lamp'
    | 'wheelchair'
    | 'filing_cabinet'
    | 'security_console'
    | 'breaker_panel'
    | 'exit_console'
    | 'elevator'
    | 'frosted_glass'
    | 'intercom'
    | 'secret_terminal'
    | 'iv_stand'
    | 'crate'
    | 'chair'
    | 'gurney';
  x: number;
  z: number;
  rotationY: number;
  zone: ZoneId;
  label?: string;
}

export interface CctvCameraDef {
  id: string;
  code: string;
  label: string;
  zone: ZoneId;
  x: number;
  y: number;
  z: number;
  lookX: number;
  lookY: number;
  lookZ: number;
}

export type CaretakerMode =
  | 'patrol'
  | 'investigate'
  | 'search'
  | 'chase'
  | 'stalk'
  | 'attack_windup'
  | 'attack_cooldown';

export interface CaretakerState {
  x: number;
  z: number;
  yaw: number;
  mode: CaretakerMode;
  targetX: number;
  targetZ: number;
  waypointIndex: number;
  patrolRoute: Array<{ x: number; z: number; zone: ZoneId }>;
  stateTimer: number;
  suspicion: number; // 0..1
  stalkVisible: boolean;
  stalkTimer: number;
  headTilt: number;
  stridePhase: number;
  attackWindup: number;
  lastHeardX: number | null;
  lastHeardZ: number | null;
  checkingHidingSpotId: string | null;
  distanceToPlayer: number;
}

export type HorrorEventType =
  | 'frosted_shadow'
  | 'intercom_voice'
  | 'distant_door_open'
  | 'corridor_blackout'
  | 'ghost_elevator'
  | 'wheelchair_move'
  | 'distant_figure';

export interface ActiveHorrorEvent {
  type: HorrorEventType;
  startedAt: number;
  duration: number;
  subtitle?: string;
  targetId?: string;
  x?: number;
  z?: number;
}

export interface GameSettings {
  difficulty: Difficulty;
  sensitivity: number; // 0.4..2.0
  volume: number; // 0..1
  crtEffect: boolean;
  brightness: number; // 0.8..1.4
}

export interface CheckpointData {
  version: number;
  savedAt: number;
  seed: number;
  difficulty: Difficulty;
  elapsedSeconds: number;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  health: number;
  stamina: number;
  battery: number;
  flashlightOn: boolean;
  inventory: string[];
  installedComponents: string[];
  collectedWorldItemIds: string[];
  unlockedDoorIds: string[];
  openDoorIds: string[];
  powerRestored: boolean;
  archiveUnlocked: boolean;
  secretUnlocked: boolean;
  discoveredDocuments: string[];
  discoveredRecordings: string[];
  caretakerX: number;
  caretakerZ: number;
}

export interface HudSnapshot {
  screen: GameScreen;
  phase: PlayPhase;
  zone: ZoneId;
  zoneName: string;
  health: number;
  maxHealth: number;
  stamina: number;
  battery: number;
  flashlightOn: boolean;
  crouching: boolean;
  hiding: boolean;
  running: boolean;
  stealthState: 'hidden' | 'quiet' | 'exposed' | 'hunted';
  componentsInstalled: number;
  componentsCollected: number;
  totalComponents: number;
  recordingsFound: number;
  documentsFound: number;
  powerRestored: boolean;
  archiveUnlocked: boolean;
  secretUnlocked: boolean;
  emergencyLighting: boolean;
  promptText: string | null;
  subtitle: string | null;
  toast: string | null;
  threatIntensity: number; // 0..1 proximity distortion
  damageFlash: number; // 0..1
  cinematicStep: number; // 0..4
  cinematicProgress: number;
  elapsedSeconds: number;
  pointerLocked: boolean;
  caretakerMode: CaretakerMode;
  activeNoteId: string | null;
  ending: EndingType | null;
  breakerSwitches: boolean[];
  inventory: string[];
  installedComponents: string[];
  discoveredDocuments: string[];
  discoveredRecordings: string[];
  hasCheckpoint: boolean;
  muted: boolean;
}
