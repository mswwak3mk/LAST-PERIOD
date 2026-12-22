export type Language = 'ar' | 'en';
export type GraphicsQuality = 'low' | 'medium' | 'high';
export type GameScreen = 'title' | 'playing' | 'paused' | 'ending' | 'gameover';
export type FloorLevel = -1 | 0 | 1 | 2; // -1: Basement, 0: Ground/Outdoor, 1: Second Floor, 2: Rooftop

export interface BilingualText {
  ar: string;
  en: string;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface AABB {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  tag?: string;
  doorId?: string;
  transparentSight?: boolean;
}

export interface NavNode {
  id: string;
  x: number;
  y: number;
  z: number;
  neighbors: string[];
  doorId?: string;
}

export type ItemCategory =
  | 'flashlight'
  | 'key'
  | 'battery'
  | 'card'
  | 'tool'
  | 'evidence'
  | 'cassette'
  | 'document';

export interface InventoryItem {
  id: string;
  name: BilingualText;
  description: BilingualText;
  category: ItemCategory;
  quantity: number;
  consumable?: boolean;
  usableInPuzzle?: string;
}

export interface DocumentEntry {
  id: string;
  title: BilingualText;
  dateHijri: string;
  author: BilingualText;
  zoneId: string;
  body: BilingualText;
  isSecret?: boolean;
  clueCode?: string;
}

export interface RecordingEntry {
  id: string;
  title: BilingualText;
  speaker: BilingualText;
  dateHijri: string;
  durationSec: number;
  transcript: BilingualText;
  zoneId: string;
}

export interface SideQuest {
  id: string;
  title: BilingualText;
  description: BilingualText;
  targetCount: number;
  progressIds: string[];
  secret?: boolean;
}

export interface ChapterDef {
  id: number;
  title: BilingualText;
  subtitle: BilingualText;
  objective: BilingualText;
  ambientTone: 'dusk' | 'quiet' | 'tension' | 'basement' | 'finale';
}

export type PuzzleType =
  | 'teachers_key_cipher'
  | 'locker_code'
  | 'breaker_panel'
  | 'old_pc_login'
  | 'student_files_order'
  | 'schedule_chimes'
  | 'door_sequence'
  | 'torn_document'
  | 'teacher_notebook_pw'
  | 'archive_final_lock';

export interface PuzzleDef {
  id: string;
  type: PuzzleType;
  title: BilingualText;
  prompt: BilingualText;
  hint: BilingualText;
  zoneId: string;
  rewardItemId?: string;
  unlockDoorId?: string;
  solutionCode?: string;
  solutionOrder?: string[];
  solutionSwitches?: boolean[];
}

export type EndingId = 'exit' | 'truth' | 'last_period' | 'secret';

export interface EndingDef {
  id: EndingId;
  title: BilingualText;
  subtitle: BilingualText;
  epilogue: BilingualText;
}

export interface ZoneDef {
  id: string;
  floor: FloorLevel;
  category: 'ground' | 'second' | 'outdoor' | 'secret';
  name: BilingualText;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  lockedByDefault?: boolean;
  unlockHint?: BilingualText;
}

export type HorrorEventId =
  | 'bell_alone'
  | 'pa_principal_call'
  | 'ghost_teacher_voice'
  | 'shadow_corridor'
  | 'upstairs_footsteps'
  | 'classroom_door_shake'
  | 'falling_book'
  | 'pc_auto_boot'
  | 'chair_slide'
  | 'name_on_chalkboard'
  | 'lights_cut_wing'
  | 'student_cry_help'
  | 'guard_locked_voice'
  | 'frozen_clock_notice'
  | 'phantom_room_12'
  | 'break_bell_empty';

export interface HorrorEventDef {
  id: HorrorEventId;
  chapterMin: number;
  zoneId?: string;
  subtitle: BilingualText;
  speaker?: BilingualText;
  shakeIntensity: number;
  powerFlickerSec?: number;
  audioCue: string;
}

export type EntityAIState =
  | 'dormant'
  | 'patrol'
  | 'investigate'
  | 'chase'
  | 'search'
  | 'vanish';

export interface EntityRuntime {
  state: EntityAIState;
  position: Vec3;
  yaw: number;
  targetPos: Vec3;
  patrolIndex: number;
  alertLevel: number; // 0..100
  searchTimer: number;
  vanishTimer: number;
  speed: number;
  aggression: number; // 0..1 scaled by chapter
  lastHeardNoisePos: Vec3 | null;
  visibleToPlayer: boolean;
}

export interface GameSettings {
  sfxVolume: number; // 0..1
  musicVolume: number; // 0..1
  graphicsQuality: GraphicsQuality;
  gamma: number; // 0.25..1.40
  fogEnabled: boolean;
  mouseSensitivity: number; // 0.3..2.5
  fov: number; // 60..95
  resolutionScale: number; // 0.6..1.0
  language: Language;
  subtitles: boolean;
}

export interface PlayerProgress {
  chapter: number; // 1..5
  highestChapterUnlocked: number;
  position: Vec3;
  yaw: number;
  pitch: number;
  health: number; // 0..100
  stamina: number; // 0..100
  battery: number; // 0..100
  flashlightOn: boolean;
  hasBackpack: boolean;
  crouching: boolean;
  hidingSpotId: string | null;
  powerRestored: boolean;
  chalkboardRevealed: boolean;
  room12Unlocked: boolean;
  secretRoomUnlocked: boolean;
  principalCalled: boolean;
  decisionMade: 'leave' | 'confront' | 'stay' | null;
  inventory: InventoryItem[];
  maxInventorySlots: number;
  documentsRead: string[];
  recordingsHeard: string[];
  puzzlesSolved: string[];
  unlockedDoors: string[];
  triggeredEvents: HorrorEventId[];
  openedLockers: string[];
  foundPhotos: string[];
  foundExams: string[];
  foundMissingFiles: string[];
  secretClues: string[];
  bellCount: number;
  playTimeSec: number;
  lastSaveZone: string;
  lastSaveAt: number;
}

export interface SaveSlot {
  version: number;
  savedAt: number;
  progress: PlayerProgress;
  unlockedEndings: EndingId[];
}

export interface InteractPrompt {
  targetId: string;
  kind:
    | 'item'
    | 'document'
    | 'recording'
    | 'door'
    | 'puzzle'
    | 'hide'
    | 'save'
    | 'locker'
    | 'choice_exit'
    | 'choice_truth'
    | 'choice_secret'
    | 'phone'
    | 'chalkboard'
    | 'clock'
    | 'computer';
  label: BilingualText;
  hint?: BilingualText;
  locked?: boolean;
}

export interface ActiveSubtitle {
  speaker: BilingualText;
  text: BilingualText;
  kind: 'pa' | 'thought' | 'recording' | 'horror' | 'system';
  expiresAt: number;
}

export interface HudSnapshot {
  screen: GameScreen;
  chapter: number;
  zoneId: string;
  zoneName: BilingualText;
  floor: FloorLevel;
  objective: BilingualText;
  health: number;
  stamina: number;
  battery: number;
  flashlightOn: boolean;
  crouching: boolean;
  hiding: boolean;
  entityState: EntityAIState;
  entityDistance: number;
  panicLevel: number; // 0..1
  interactPrompt: InteractPrompt | null;
  subtitle: ActiveSubtitle | null;
  inventoryCount: number;
  maxInventorySlots: number;
  documentsCount: number;
  recordingsCount: number;
  puzzlesSolvedCount: number;
  totalPuzzles: number;
  powerRestored: boolean;
  isTouchDevice: boolean;
  pointerLocked: boolean;
  endingId: EndingId | null;
  playTimeSec: number;
  secretsFound: number;
  totalSecrets: number;
  saveFlashAt: number;
}

export interface DoorDef {
  id: string;
  zoneId: string;
  label: BilingualText;
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  axis: 'x' | 'z'; // wall normal direction
  locked: boolean;
  requiredItemId?: string;
  requiredPuzzleId?: string;
  startsOpen?: boolean;
  openAngle?: number;
  isMainGate?: boolean;
  isSecretPanel?: boolean;
}

export interface WorldPickupDef {
  id: string;
  kind: 'item' | 'document' | 'recording' | 'photo' | 'exam' | 'missing_file' | 'secret_clue';
  refId: string;
  zoneId: string;
  x: number;
  y: number;
  z: number;
  label: BilingualText;
  requiresPower?: boolean;
}
