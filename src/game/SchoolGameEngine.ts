import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SchoolAudioEngine } from './audio';
import {
  DEFAULT_SETTINGS,
  DOCUMENTS,
  HORROR_EVENTS,
  PUZZLES,
  RECORDINGS,
} from './content';
import {
  addItemToInventory,
  advanceChapterIfReady,
  applyPuzzleSolved,
  canTriggerEvent,
  computeFloorElevation,
  countSecretsFound,
  createInitialEntity,
  createInitialProgress,
  deserializeSaveSlot,
  getCurrentObjective,
  getZoneAt,
  hasItem,
  PLAYER_CROUCH_HEIGHT,
  PLAYER_RADIUS,
  PLAYER_STAND_HEIGHT,
  resolveCircleAABB,
  resolveEnding,
  serializeSaveSlot,
  stepEntityAI,
  stepFlashlightAndStamina,
  useBattery,
} from './rules';
import { createSchoolTextures, SchoolTextureSet } from './textures';
import {
  ActiveSubtitle,
  EndingId,
  EntityRuntime,
  GameScreen,
  GameSettings,
  HorrorEventId,
  HudSnapshot,
  InteractPrompt,
  PlayerProgress,
} from './types';
import { BuiltWorld, buildSaudiSchoolWorld, InteractableObject } from './worldBuilder';

const SAVE_KEY = 'last_period_1428_save_v1';
const SETTINGS_KEY = 'last_period_1428_settings_v1';

// Zero-GC scratch objects outside animation loop
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _move = new THREE.Vector3();
const _rayOrigin = new THREE.Vector2(0, 0);
const _up = new THREE.Vector3(0, 1, 0);
const _camTarget = new THREE.Vector3();

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onOpenPuzzle: (puzzleId: string) => void;
  onOpenDocument: (docId: string) => void;
  onOpenRecording: (recId: string) => void;
  onToggleInventory: () => void;
  onPauseRequest: () => void;
  onStateChange: (screen: GameScreen) => void;
  onEnding: (endingId: EndingId) => void;
}

export class SchoolGameEngine {
  private mount: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: SchoolTextureSet;
  private world: BuiltWorld;
  private audio: SchoolAudioEngine;
  private flashlight: THREE.SpotLight;
  private flashlightTarget: THREE.Object3D;
  private raycaster = new THREE.Raycaster();
  private isSoftwareGl: boolean;

  private screen: GameScreen = 'title';
  private settings: GameSettings;
  private progress: PlayerProgress;
  private entity: EntityRuntime;
  private unlockedEndings: EndingId[] = [];
  private currentEnding: EndingId | null = null;
  private activeSubtitle: ActiveSubtitle | null = null;
  private currentPrompt: InteractPrompt | null = null;
  private currentInteractable: InteractableObject | null = null;
  private panicLevel = 0;
  private powerFlickerTimer = 0;
  private saveFlashAt = 0;
  private trauma = 0;
  private walkBobPhase = 0;
  private titleTime = 0;
  private lastHudPush = 0;
  private lastTimestamp = 0;
  private frameId = 0;
  private disposed = false;
  private pointerLocked = false;
  private isDraggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private isTouchDevice = false;
  private touchMoveX = 0;
  private touchMoveZ = 0;
  private modalOpen = false;
  private muted = false;

  private keys = new Set<string>();
  private resizeObserver: ResizeObserver;
  private eventCheckTimer = 0;
  private preHidePos = { x: 18.8, y: 0, z: 12.8 };
  private shadowAnimTimer = 0;
  private rattleDoorId: string | null = null;
  private rattleTimer = 0;
  private bookFallTimer = 0;
  private bookHasFallen = false;
  private chairSlideTimer = 0;
  private chairHasSlid = false;
  private openDoorsScratch = new Set<string>();

  constructor(mount: HTMLElement, callbacks: EngineCallbacks) {
    this.mount = mount;
    this.callbacks = callbacks;
    this.settings = this.loadSettings();
    this.progress = createInitialProgress();
    this.entity = createInitialEntity();
    this.audio = new SchoolAudioEngine();
    this.audio.setVolumes(this.settings.sfxVolume, this.settings.musicVolume);
    this.isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

    // Detect software WebGL (SwiftShader / llvmpipe) strictly for rendering cost pacing
    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    // Initialize WebGLRenderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.22 + this.settings.gamma * 0.68;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.applyQualitySettings();

    const rect = mount.getBoundingClientRect();
    const w = Math.max(320, rect.width || window.innerWidth);
    const h = Math.max(240, rect.height || window.innerHeight);
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('data-testid', 'game-canvas');
    mount.appendChild(this.renderer.domElement);

    // Scene & dark 1428 AH dusk horror atmospheric fog
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b1019);
    this.scene.fog = this.settings.fogEnabled ? new THREE.FogExp2(0x0b1019, 0.040) : null;

    // Zero-dependency procedural studio environment reflection (RoomEnvironment)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.12;
    pmrem.dispose();

    // Camera
    this.camera = new THREE.PerspectiveCamera(this.settings.fov, w / h, 0.1, 180);

    // Strong warm Flashlight SpotLight attached to camera rig — essential for exploring!
    this.flashlight = new THREE.SpotLight(0xffe6b8, 0, 34, Math.PI * 0.25, 0.45, 1.25);
    this.flashlightTarget = new THREE.Object3D();
    this.scene.add(this.flashlight);
    this.scene.add(this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;

    // Build textures & 3D school world
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createSchoolTextures(maxAniso);
    this.world = buildSaudiSchoolWorld(this.scene, this.textures, this.isSoftwareGl);

    // Check existing save for unlocked endings
    const save = this.loadSaveSlot();
    if (save) {
      this.unlockedEndings = save.unlockedEndings;
      this.progress.highestChapterUnlocked = Math.max(1, save.progress.highestChapterUnlocked);
    }

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind events
    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(mount);

    this.setScreen('title');
    this.lastTimestamp = performance.now();
    this.pushHud(true);
    this.loop(this.lastTimestamp);
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    this.renderer.domElement.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
  }

  private onContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private onWindowBlur = (): void => {
    this.keys.clear();
    this.isDraggingLook = false;
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.keys.clear();
      this.isDraggingLook = false;
    }
  };

  private onPointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.pushHud(true);
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (this.screen !== 'playing' || this.modalOpen) return;
    this.audio.init();
    this.isDraggingLook = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    // Try pointer lock for desktop FPS feel; drag-look seamlessly works if denied/headless
    try {
      if (!this.isTouchDevice && !this.pointerLocked) {
        this.renderer.domElement.requestPointerLock?.();
      }
    } catch {
      // Ignore in sandboxed iframe or headless environments
    }
  };

  private onMouseUp = (): void => {
    this.isDraggingLook = false;
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (this.screen !== 'playing' || this.modalOpen) return;
    const sens = 0.0022 * this.settings.mouseSensitivity;
    if (this.pointerLocked) {
      this.progress.yaw -= e.movementX * sens;
      this.progress.pitch = Math.max(-1.25, Math.min(1.25, this.progress.pitch - e.movementY * sens));
    } else if (this.isDraggingLook) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.progress.yaw -= dx * sens * 1.3;
      this.progress.pitch = Math.max(-1.25, Math.min(1.25, this.progress.pitch - dy * sens * 1.3));
    }
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(code)) {
      e.preventDefault();
    }
    if (this.screen === 'title' && (code === 'Enter' || code === 'Space')) {
      this.startNewGame();
      return;
    }
    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }
    if (code === 'Escape' || code === 'KeyP') {
      if (this.screen === 'playing' && !this.modalOpen) {
        this.pauseGame();
      } else if (this.screen === 'paused') {
        this.resumeGame();
      }
      return;
    }
    if (this.screen !== 'playing') return;

    if (code === 'Tab' || code === 'KeyI') {
      this.callbacks.onToggleInventory();
      return;
    }
    if (this.modalOpen) return;

    if (!this.keys.has(code)) {
      if (code === 'KeyF') this.toggleFlashlight();
      if (code === 'KeyC') this.toggleCrouch();
      if (code === 'KeyE') this.tryInteract();
      if (code === 'KeyB') this.useBatteryItem();
    }
    this.keys.add(code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  public handleResize(): void {
    if (this.disposed) return;
    const rect = this.mount.getBoundingClientRect();
    const w = Math.max(320, rect.width || window.innerWidth);
    const h = Math.max(240, rect.height || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.fov = this.settings.fov;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private setScreen(screen: GameScreen): void {
    this.screen = screen;
    document.body.dataset.state = screen === 'ending' ? 'gameover' : screen;
    if (screen !== 'playing') {
      this.keys.clear();
      this.isDraggingLook = false;
      try {
        if (document.pointerLockElement) document.exitPointerLock?.();
      } catch {
        // Ignore
      }
    }
    this.callbacks.onStateChange(screen);
    this.pushHud(true);
  }

  public setModalOpen(open: boolean): void {
    this.modalOpen = open;
    if (open) {
      this.keys.clear();
      this.isDraggingLook = false;
      try {
        if (document.pointerLockElement) document.exitPointerLock?.();
      } catch {
        // Ignore
      }
    }
  }

  public startNewGame(startChapter = 1, fromUserGesture = true): void {
    if (fromUserGesture) {
      this.audio.init();
      this.audio.playClick();
    }
    const unlockedPrev = this.progress.highestChapterUnlocked;
    this.progress = createInitialProgress();
    this.progress.chapter = startChapter;
    this.progress.highestChapterUnlocked = Math.max(unlockedPrev, startChapter);
    if (startChapter >= 2) {
      this.progress.hasBackpack = true;
      this.progress.principalCalled = true;
      this.progress.position = { x: 11.6, y: 4.2, z: 10.0 };
      this.progress.yaw = Math.PI;
    }
    if (startChapter >= 3) {
      this.progress.position = { x: -11.6, y: 0, z: 12.0 };
      this.progress.yaw = Math.PI / 2;
    }
    if (startChapter >= 4) {
      this.progress.position = { x: 0, y: -4.2, z: -2.0 };
      this.progress.yaw = Math.PI;
    }
    if (startChapter >= 5) {
      this.progress.position = { x: -11.6, y: 0, z: 14.0 };
      this.progress.yaw = 0;
    }
    this.entity = createInitialEntity();
    this.currentEnding = null;
    this.activeSubtitle = null;
    this.modalOpen = false;
    this.resetWorldDynamicProps();
    this.setScreen('playing');
    if (startChapter === 1) {
      this.triggerSubtitle(
        { ar: 'خالد', en: 'Khalid' },
        {
          ar: 'يا ساتر... الساعة صارت 01:42؟ وين راحوا الطلاب والأستاذ؟ لازم آخذ شنطتي وأشوف البوابة.',
          en: 'It is 1:42 already? Where did all the students and teachers go? Better grab my bag and check the gate.',
        },
        'thought',
        6,
      );
    }
  }

  private resetWorldDynamicProps(): void {
    this.shadowAnimTimer = 0;
    this.rattleDoorId = null;
    this.rattleTimer = 0;
    this.bookFallTimer = 0;
    this.bookHasFallen = this.progress.triggeredEvents.includes('falling_book');
    this.chairSlideTimer = 0;
    this.chairHasSlid = this.progress.triggeredEvents.includes('chair_slide');
    this.world.shadowFigure.visible = false;
    this.world.shadowFigure.position.set(11.6, 0, -10.5);
    this.world.fallingBook.position.set(
      -11.0,
      this.bookHasFallen ? 0.04 : 1.25,
      this.bookHasFallen ? -20.1 : -20.78,
    );
    this.world.fallingBook.rotation.set(this.bookHasFallen ? 0 : 0.18, this.bookHasFallen ? 0.75 : 0.2, 0);
    this.world.slidingChair.position.set(17.2, 0, this.chairHasSlid ? 2.85 : 1.3);
    this.world.slidingChair.rotation.y = this.chairHasSlid ? 0.34 : 0;
    const crtOn = this.progress.powerRestored || this.progress.triggeredEvents.includes('pc_auto_boot');
    for (const mat of this.world.crtScreens) {
      mat.emissiveIntensity = crtOn ? 1.1 : 0.06;
    }
    this.world.doors.forEach((d) => {
      const openNow = !!d.def.startsOpen;
      d.isOpen = openNow;
      const angle = openNow ? (d.def.openAngle ?? -Math.PI * 0.48) : 0;
      d.currentAngle = angle;
      d.targetAngle = angle;
      const baseRot = d.def.axis === 'z' ? Math.PI / 2 : 0;
      d.pivot.rotation.y = baseRot + angle;
    });
  }

  public continueGame(): boolean {
    const slot = this.loadSaveSlot();
    if (!slot) return false;
    this.audio.init();
    this.progress = { ...createInitialProgress(), ...slot.progress };
    this.unlockedEndings = slot.unlockedEndings;
    this.entity = createInitialEntity();
    this.currentEnding = null;
    this.modalOpen = false;
    this.resetWorldDynamicProps();
    this.setScreen('playing');
    return true;
  }

  public pauseGame(): void {
    if (this.screen === 'playing') this.setScreen('paused');
  }

  public resumeGame(): void {
    if (this.screen === 'paused') this.setScreen('playing');
  }

  public returnToTitle(): void {
    this.modalOpen = false;
    this.setScreen('title');
  }

  public reloadLastSave(): void {
    if (!this.continueGame()) {
      this.startNewGame(1);
    }
  }

  public toggleMute(): void {
    this.muted = !this.muted;
    this.audio.setMuted(this.muted);
  }

  public toggleFlashlight(): void {
    this.audio.init();
    this.audio.playClick();
    if (this.progress.battery <= 0.1) {
      this.progress.flashlightOn = false;
      this.triggerSubtitle(
        { ar: 'خالد', en: 'Khalid' },
        { ar: 'البطارية فاضية! لازم ألاقي بطارية احتياطية.', en: 'Battery is dead! I need a spare cell.' },
        'thought',
        3,
      );
      return;
    }
    this.progress.flashlightOn = !this.progress.flashlightOn;
    this.pushHud(true);
  }

  public toggleCrouch(): void {
    this.progress.crouching = !this.progress.crouching;
    this.pushHud(true);
  }

  public useBatteryItem(): boolean {
    const res = useBattery(this.progress);
    if (res.ok) {
      this.progress = res.progress;
      this.audio.playPickup();
      this.triggerSubtitle(
        { ar: 'النظام', en: 'System' },
        { ar: 'تم تبديل البطارية وشحن المصباح.', en: 'Battery swapped and flashlight recharged.' },
        'system',
        2.6,
      );
      this.pushHud(true);
      return true;
    }
    return false;
  }

  public setTouchMove(x: number, z: number): void {
    this.touchMoveX = x;
    this.touchMoveZ = z;
  }

  public rotateTouch(dyaw: number, dpitch: number): void {
    if (this.screen !== 'playing' || this.modalOpen) return;
    this.progress.yaw -= dyaw * 0.005 * this.settings.mouseSensitivity;
    this.progress.pitch = Math.max(-1.25, Math.min(1.25, this.progress.pitch - dpitch * 0.005 * this.settings.mouseSensitivity));
  }

  public getProgress(): PlayerProgress {
    return this.progress;
  }

  public getSettings(): GameSettings {
    return this.settings;
  }

  public hasSaveFile(): boolean {
    return this.loadSaveSlot() !== null;
  }

  public getUnlockedEndings(): EndingId[] {
    return this.unlockedEndings;
  }

  public updateSettings(next: GameSettings): void {
    this.settings = { ...next };
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
    } catch {
      // Ignore storage errors
    }
    this.audio.setVolumes(this.settings.sfxVolume, this.settings.musicVolume);
    this.camera.fov = this.settings.fov;
    this.camera.updateProjectionMatrix();
    this.applyQualitySettings();
    document.documentElement.lang = this.settings.language;
    document.documentElement.dir = this.settings.language === 'ar' ? 'rtl' : 'ltr';
  }

  private applyQualitySettings(): void {
    const q = this.settings.graphicsQuality;
    const baseRatio = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2);
    const scale = q === 'low' ? 0.75 : q === 'medium' ? 0.9 : 1.0;
    this.renderer.setPixelRatio(baseRatio * scale * this.settings.resolutionScale);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && q !== 'low';
    this.renderer.toneMappingExposure = 0.22 + this.settings.gamma * 0.68;
    if (this.scene) {
      this.scene.fog = this.settings.fogEnabled ? new THREE.FogExp2(0x0b1019, q === 'low' ? 0.046 : 0.040) : null;
      this.scene.environmentIntensity = q === 'high' ? 0.14 : 0.08;
    }
  }

  public saveCheckpoint(zoneId?: string): void {
    this.progress.lastSaveZone = zoneId ?? getZoneAt(this.progress.position).id;
    this.progress.lastSaveAt = Date.now();
    this.saveFlashAt = Date.now();
    try {
      localStorage.setItem(
        SAVE_KEY,
        serializeSaveSlot(this.progress, this.unlockedEndings),
      );
    } catch {
      // Ignore storage errors
    }
    this.audio.playPickup();
    this.triggerSubtitle(
      { ar: 'حفظ', en: 'Saved' },
      { ar: 'تم حفظ تقدمك في دفتر الحضور.', en: 'Progress saved in the attendance ledger.' },
      'system',
      3.0,
    );
    this.pushHud(true);
  }

  public notifyPuzzleSolved(puzzleId: string): void {
    const prevChapter = this.progress.chapter;
    this.progress = applyPuzzleSolved(this.progress, puzzleId);
    if (puzzleId === 'teachers_key_cipher') {
      this.openDoorById('door_principal');
    } else if (puzzleId === 'schedule_chimes') {
      this.openDoorById('door_room_12');
      this.triggerHorrorEvent('phantom_room_12');
    } else if (puzzleId === 'student_files_order') {
      this.openDoorById('door_main_gate');
    } else if (puzzleId === 'archive_final_lock') {
      this.openDoorById('door_unmapped_room');
    } else if (puzzleId === 'breaker_panel') {
      this.triggerHorrorEvent('pc_auto_boot');
    }
    if (this.progress.chapter > prevChapter) {
      this.saveCheckpoint();
    }
    this.pushHud(true);
  }

  public notifyDocumentRead(docId: string): void {
    if (!this.progress.documentsRead.includes(docId)) {
      this.progress.documentsRead = [...this.progress.documentsRead, docId];
      this.progress = advanceChapterIfReady(this.progress);
      this.saveCheckpoint();
    }
    this.pushHud(true);
  }

  public notifyRecordingHeard(recId: string): void {
    if (!this.progress.recordingsHeard.includes(recId)) {
      this.progress.recordingsHeard = [...this.progress.recordingsHeard, recId];
    }
    const rec = RECORDINGS.find((r) => r.id === recId);
    if (rec && this.settings.language === 'ar') {
      this.audio.playPAChime(rec.transcript.ar);
    } else {
      this.audio.playPAChime();
    }
    this.pushHud(true);
  }

  private openDoorById(doorId: string): void {
    const d = this.world.doors.get(doorId);
    if (!d) return;
    d.def.locked = false;
    d.isOpen = true;
    d.targetAngle = d.def.openAngle ?? -Math.PI * 0.48;
    if (!this.progress.unlockedDoors.includes(doorId)) {
      this.progress.unlockedDoors = [...this.progress.unlockedDoors, doorId];
    }
    this.audio.playDoor(false);
  }

  public tryInteract(): void {
    if (!this.currentInteractable || this.screen !== 'playing' || this.modalOpen) return;
    this.audio.init();
    const target = this.currentInteractable;

    if (target.kind === 'hide') {
      if (this.progress.hidingSpotId) {
        this.progress.hidingSpotId = null;
        if (target.hideExitPos) this.progress.position = { ...target.hideExitPos };
        else this.progress.position = { ...this.preHidePos };
        this.audio.playDoor(false);
      } else {
        this.preHidePos = { ...this.progress.position };
        this.progress.hidingSpotId = target.refId;
        if (target.hideInsidePos) this.progress.position = { ...target.hideInsidePos };
        this.audio.playDoor(false);
        this.triggerSubtitle(
          { ar: 'خالد', en: 'Khalid' },
          { ar: 'أهدأ... لا تتنفس بصوت عالٍ. اضغط E للخروج.', en: 'Quiet... hold your breath. Press E to exit.' },
          'thought',
          3.2,
        );
      }
      this.pushHud(true);
      return;
    }

    if (target.kind === 'save') {
      this.saveCheckpoint(target.refId);
      return;
    }

    if (target.kind === 'door' && target.doorId) {
      const dm = this.world.doors.get(target.doorId);
      if (!dm) return;
      const unlocked = !dm.def.locked || this.progress.unlockedDoors.includes(target.doorId);
      const hasKey = !dm.def.requiredItemId || hasItem(this.progress, dm.def.requiredItemId);
      if (!unlocked && !hasKey) {
        this.audio.playDoor(true);
        if (target.doorId === 'door_main_gate' && !this.progress.principalCalled) {
          this.progress.principalCalled = true;
          this.progress = advanceChapterIfReady(this.progress);
          this.triggerHorrorEvent('pa_principal_call');
          this.saveCheckpoint();
        } else {
          this.triggerSubtitle(
            { ar: 'الباب مغلق', en: 'Locked' },
            { ar: 'هذا الباب مقفل حالياً. ابحث عن المفتاح أو اللغز المرتبط به.', en: 'This door is locked. Find the matching key or puzzle.' },
            'system',
            3.2,
          );
        }
        return;
      }
      if (!this.progress.unlockedDoors.includes(target.doorId)) {
        this.progress.unlockedDoors = [...this.progress.unlockedDoors, target.doorId];
      }
      dm.isOpen = !dm.isOpen;
      dm.targetAngle = dm.isOpen ? (dm.def.openAngle ?? -Math.PI * 0.48) : 0;
      this.audio.playDoor(false);
      return;
    }

    if (target.kind === 'document') {
      this.audio.playPickup();
      this.callbacks.onOpenDocument(target.refId);
      return;
    }

    if (target.kind === 'recording') {
      this.audio.playPickup();
      this.callbacks.onOpenRecording(target.refId);
      return;
    }

    if (target.kind === 'puzzle') {
      const pz = PUZZLES.find((p) => p.id === target.refId);
      if (pz && this.progress.puzzlesSolved.includes(pz.id)) {
        this.triggerSubtitle(
          { ar: 'تم الحل', en: 'Solved' },
          { ar: 'تم فتح هذا اللغز مسبقاً.', en: 'This puzzle has already been solved.' },
          'system',
          2.5,
        );
        return;
      }
      this.callbacks.onOpenPuzzle(target.refId);
      return;
    }

    if (target.kind === 'item') {
      const rid = target.refId;
      if (rid === 'backpack') {
        this.progress.hasBackpack = true;
        target.mesh.visible = false;
        this.audio.playPickup();
        this.triggerHorrorEvent('bell_alone');
        this.triggerSubtitle(
          { ar: 'خالد', en: 'Khalid' },
          { ar: 'أخذت حقيبتي. غريبة... جوالي بدون إشارة، لازم أنزل للبوابة الرئيسية.', en: 'Got my bag. Weird... my phone has no signal. Better head to the main gate.' },
          'thought',
          4.5,
        );
        this.pushHud(true);
        return;
      }
      if (rid.startsWith('exam_')) {
        if (!this.progress.foundExams.includes(rid)) this.progress.foundExams.push(rid);
      } else if (rid.startsWith('photo_')) {
        if (!this.progress.foundPhotos.includes(rid)) this.progress.foundPhotos.push(rid);
      } else if (rid.startsWith('missing_')) {
        if (!this.progress.foundMissingFiles.includes(rid)) this.progress.foundMissingFiles.push(rid);
      } else if (rid.startsWith('secret_clue_')) {
        if (!this.progress.secretClues.includes(rid)) this.progress.secretClues.push(rid);
      } else {
        const res = addItemToInventory(this.progress, rid, 1);
        if (!res.ok && res.reason === 'full') {
          this.triggerSubtitle(
            { ar: 'الحقيبة ممتلئة', en: 'Bag Full' },
            { ar: 'لا توجد مساحة كافية في الحقيبة المدرسية.', en: 'Not enough room in your school bag.' },
            'system',
            2.6,
          );
          return;
        }
        this.progress = res.progress;
      }
      target.mesh.visible = false;
      this.audio.playPickup();
      this.triggerSubtitle(
        { ar: 'تم الالتقاط', en: 'Collected' },
        target.label,
        'system',
        2.5,
      );
      this.pushHud(true);
      return;
    }

    if (target.kind === 'choice_exit') {
      const endId = resolveEnding(this.progress, 'exit');
      this.finishEnding(endId);
      return;
    }
    if (target.kind === 'choice_truth') {
      const endId = resolveEnding(this.progress, 'truth');
      this.finishEnding(endId);
      return;
    }
    if (target.kind === 'choice_secret') {
      const endId = resolveEnding(this.progress, 'secret');
      this.finishEnding(endId);
    }
  }

  private finishEnding(endingId: EndingId): void {
    this.currentEnding = endingId;
    if (!this.unlockedEndings.includes(endingId)) {
      this.unlockedEndings = [...this.unlockedEndings, endingId];
    }
    try {
      localStorage.setItem(SAVE_KEY, serializeSaveSlot(this.progress, this.unlockedEndings));
    } catch {
      // Ignore
    }
    this.setScreen('ending');
    this.callbacks.onEnding(endingId);
  }

  private triggerHorrorEvent(eventId: HorrorEventId): void {
    const def = HORROR_EVENTS.find((e) => e.id === eventId);
    if (!def || this.progress.triggeredEvents.includes(eventId)) return;
    this.progress.triggeredEvents = [...this.progress.triggeredEvents, eventId];
    this.trauma = Math.min(1, this.trauma + def.shakeIntensity);
    if (def.powerFlickerSec) this.powerFlickerTimer = def.powerFlickerSec;
    if (eventId === 'name_on_chalkboard') {
      this.progress.chalkboardRevealed = true;
      this.world.chalkboardMeshes.forEach((m) => {
        (m.material as THREE.MeshStandardMaterial).map = this.textures.chalkboardKhalid;
        (m.material as THREE.MeshStandardMaterial).needsUpdate = true;
      });
    } else if (eventId === 'shadow_corridor') {
      this.shadowAnimTimer = 2.4;
      this.world.shadowFigure.position.set(11.6, 0, -10.5);
      this.world.shadowFigure.visible = true;
    } else if (eventId === 'classroom_door_shake') {
      let nearestId: string | null = null;
      let nearestDist = Infinity;
      this.world.doors.forEach((dm, id) => {
        if (!dm.isOpen && !dm.def.isMainGate && Math.abs(dm.def.y - this.progress.position.y) < 2.2) {
          const d = Math.hypot(dm.def.x - this.progress.position.x, dm.def.z - this.progress.position.z);
          if (d < nearestDist) {
            nearestDist = d;
            nearestId = id;
          }
        }
      });
      if (nearestId) {
        this.rattleDoorId = nearestId;
        this.rattleTimer = 2.2;
      }
    } else if (eventId === 'falling_book') {
      this.bookFallTimer = 0.75;
    } else if (eventId === 'chair_slide') {
      this.chairSlideTimer = 1.6;
    } else if (eventId === 'pc_auto_boot') {
      for (const mat of this.world.crtScreens) {
        mat.emissiveIntensity = 1.15;
      }
    }
    this.audio.playCue(
      def.audioCue,
      this.settings.language === 'ar' && def.audioCue === 'pa' ? def.subtitle.ar : undefined,
    );
    this.triggerSubtitle(
      def.speaker ?? { ar: 'صوت غامض', en: 'Eerie Sound' },
      def.subtitle,
      def.audioCue === 'pa' ? 'pa' : 'horror',
      6.0,
    );
  }

  private triggerSubtitle(
    speaker: { ar: string; en: string },
    text: { ar: string; en: string },
    kind: ActiveSubtitle['kind'],
    durationSec: number,
  ): void {
    this.activeSubtitle = {
      speaker,
      text,
      kind,
      expiresAt: Date.now() + durationSec * 1000,
    };
    this.pushHud(true);
  }

  private pollGamepad(dt: number): { moveX: number; moveZ: number; sprinting: boolean } {
    const pads = navigator.getGamepads?.();
    const gp = pads?.[0];
    if (!gp) return { moveX: 0, moveZ: 0, sprinting: false };
    const lx = Math.abs(gp.axes[0] ?? 0) > 0.16 ? gp.axes[0] : 0;
    const lz = Math.abs(gp.axes[1] ?? 0) > 0.16 ? gp.axes[1] : 0;
    const rx = Math.abs(gp.axes[2] ?? 0) > 0.18 ? gp.axes[2] : 0;
    const ry = Math.abs(gp.axes[3] ?? 0) > 0.18 ? gp.axes[3] : 0;
    this.progress.yaw -= rx * dt * 2.1 * this.settings.mouseSensitivity;
    this.progress.pitch = Math.max(-1.25, Math.min(1.25, this.progress.pitch - ry * dt * 1.6 * this.settings.mouseSensitivity));
    return { moveX: lx, moveZ: lz, sprinting: Boolean(gp.buttons[10]?.pressed || gp.buttons[4]?.pressed) };
  }

  private updateRaycastPrompt(): void {
    if (this.progress.hidingSpotId) {
      const spot = this.world.interactables.find((i) => i.kind === 'hide' && i.refId === this.progress.hidingSpotId);
      this.currentInteractable = spot ?? null;
      this.currentPrompt = {
        targetId: spot?.id ?? 'hide',
        kind: 'hide',
        label: { ar: 'الخروج من الخزانة', en: 'Exit locker' },
      };
      return;
    }

    this.raycaster.setFromCamera(_rayOrigin, this.camera);
    let best: InteractableObject | null = null;
    let bestDist = 3.2;
    for (let i = 0; i < this.world.interactables.length; i++) {
      const obj = this.world.interactables[i];
      if (!obj.mesh.visible) continue;
      const dx = obj.position.x - this.camera.position.x;
      const dy = obj.position.y - this.camera.position.y;
      const dz = obj.position.z - this.camera.position.z;
      const d = Math.hypot(dx, dy, dz);
      if (d > bestDist) continue;
      const hits = this.raycaster.intersectObject(obj.mesh, true);
      if (hits.length > 0 && hits[0].distance < bestDist) {
        best = obj;
        bestDist = hits[0].distance;
      }
    }
    this.currentInteractable = best;
    if (best) {
      let hint = best.hint;
      if (best.kind === 'door' && best.doorId) {
        const dm = this.world.doors.get(best.doorId);
        if (dm) {
          const unlocked = !dm.def.locked || this.progress.unlockedDoors.includes(best.doorId);
          const hasKey = !dm.def.requiredItemId || hasItem(this.progress, dm.def.requiredItemId);
          if (dm.isOpen) {
            hint = { ar: 'إغلاق', en: 'Close' };
          } else if (unlocked || hasKey) {
            hint = { ar: 'فتح', en: 'Open' };
          } else {
            hint = { ar: 'مقفل', en: 'Locked' };
          }
        }
      }
      this.currentPrompt = {
        targetId: best.id,
        kind: best.kind,
        label: best.label,
        hint,
      };
    } else {
      this.currentPrompt = null;
    }
  }

  private updatePlaying(dt: number): void {
    if (this.modalOpen) return;

    this.progress.playTimeSec += dt;
    const gp = this.pollGamepad(dt);

    // Input axes
    let inputForward = -this.touchMoveZ - gp.moveZ;
    let inputRight = this.touchMoveX + gp.moveX;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inputForward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inputForward -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) inputRight += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) inputRight -= 1;

    const moving = !this.progress.hidingSpotId && (Math.abs(inputForward) > 0.05 || Math.abs(inputRight) > 0.05);
    const wantsSprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || gp.sprinting;
    const sprinting = moving && wantsSprint && !this.progress.crouching && this.progress.stamina > 4;

    const fs = stepFlashlightAndStamina(
      this.progress.battery,
      this.progress.flashlightOn,
      this.progress.stamina,
      sprinting,
      moving,
      dt,
    );
    this.progress.battery = fs.battery;
    this.progress.flashlightOn = fs.flashlightOn;
    this.progress.stamina = fs.stamina;

    if (moving) {
      _forward.set(-Math.sin(this.progress.yaw), 0, -Math.cos(this.progress.yaw));
      _right.set(Math.cos(this.progress.yaw), 0, -Math.sin(this.progress.yaw));
      _move.set(0, 0, 0).addScaledVector(_forward, inputForward).addScaledVector(_right, inputRight);
      if (_move.lengthSq() > 1) _move.normalize();

      const speed = sprinting ? 6.1 : this.progress.crouching ? 2.15 : 3.9;
      const nextPos = {
        x: this.progress.position.x + _move.x * speed * dt,
        y: this.progress.position.y,
        z: this.progress.position.z + _move.z * speed * dt,
      };
      // Match passable collision strictly to doors that are visually OPEN
      const openDoorsSet = new Set<string>();
      this.world.doors.forEach((dm, id) => {
        if (dm.isOpen) openDoorsSet.add(id);
      });
      const resolved = resolveCircleAABB(
        nextPos,
        PLAYER_RADIUS,
        this.world.colliders,
        openDoorsSet,
        this.progress.crouching ? PLAYER_CROUCH_HEIGHT : PLAYER_STAND_HEIGHT,
      );
      resolved.y = computeFloorElevation(resolved, this.world.ramps);
      this.progress.position = resolved;
      this.walkBobPhase += dt * (sprinting ? 12 : this.progress.crouching ? 5.5 : 8.5);
    }

    // Update camera transform with smooth crouch + bob + decaying trauma shake
    const targetEyeY = this.progress.position.y + (this.progress.crouching ? PLAYER_CROUCH_HEIGHT : PLAYER_STAND_HEIGHT);
    const bob = moving ? Math.sin(this.walkBobPhase) * (sprinting ? 0.065 : 0.032) : Math.sin(performance.now() * 0.0016) * 0.008;
    this.trauma = Math.max(0, this.trauma - dt * 1.45);
    const shake = this.trauma * this.trauma;
    const shakeX = (Math.random() - 0.5) * shake * 0.14;
    const shakeY = (Math.random() - 0.5) * shake * 0.14;

    this.camera.position.set(
      this.progress.position.x + shakeX,
      THREE.MathUtils.damp(this.camera.position.y, targetEyeY + bob, 14, dt) + shakeY,
      this.progress.position.z,
    );
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.progress.yaw;
    this.camera.rotation.x = this.progress.pitch;

    // Update flashlight
    this.flashlight.position.copy(this.camera.position);
    _camTarget.set(0, 0, -1).applyEuler(this.camera.rotation).add(this.camera.position);
    this.flashlightTarget.position.copy(_camTarget);
    const batFactor = this.progress.battery < 15 ? 0.55 + Math.random() * 0.45 : 1.0;
    this.flashlight.intensity = this.progress.flashlightOn ? 18.0 * batFactor : 0;

    // Zone & Dynamic Horror Event Director
    const zone = getZoneAt(this.progress.position);
    this.eventCheckTimer += dt;
    if (this.eventCheckTimer > 0.6) {
      this.eventCheckTimer = 0;
      for (const ev of HORROR_EVENTS) {
        if (ev.id === 'bell_alone' || ev.id === 'pa_principal_call' || ev.id === 'phantom_room_12' || ev.id === 'pc_auto_boot') {
          continue; // story-driven
        }
        if (ev.zoneId && canTriggerEvent(this.progress, ev.id, ev.chapterMin, zone.id, ev.zoneId)) {
          this.triggerHorrorEvent(ev.id);
          break;
        }
      }
      if (zone.id === 'ground_corridor' && this.progress.hasBackpack && !this.progress.principalCalled) {
        this.progress.principalCalled = true;
        this.progress = advanceChapterIfReady(this.progress);
        this.triggerHorrorEvent('pa_principal_call');
        this.saveCheckpoint();
      }
    }

    // Build current openDoors set once for player + Entity wall/door checks
    this.openDoorsScratch.clear();
    this.world.doors.forEach((dm, id) => {
      if (dm.isOpen) this.openDoorsScratch.add(id);
    });

    // Entity AI step (with real wall/door line-of-sight & BFS pathfinding!)
    const noise = !moving ? 0 : sprinting ? 0.92 : this.progress.crouching ? 0.12 : 0.45;
    const aiRes = stepEntityAI(
      this.entity,
      this.progress.position,
      Boolean(this.progress.hidingSpotId),
      noise,
      this.progress.chapter,
      this.world.patrolWaypoints,
      dt,
      this.world.colliders,
      this.openDoorsScratch,
      this.world.ramps,
    );
    this.entity = aiRes.entity;
    this.panicLevel = aiRes.panic;

    this.world.entityGroup.visible = this.entity.visibleToPlayer;
    if (this.entity.visibleToPlayer) {
      this.world.entityGroup.position.set(this.entity.position.x, this.entity.position.y, this.entity.position.z);
      this.world.entityGroup.rotation.y = this.entity.yaw;
      const sway = Math.sin(performance.now() * 0.005) * 0.18;
      this.world.entityArms[0].rotation.x = sway;
      this.world.entityArms[1].rotation.x = -sway;
    }

    if (aiRes.caughtPlayer) {
      this.finishEnding('last_period');
      return;
    }

    // Audio ambient & footsteps
    this.audio.updateAmbient(dt, this.panicLevel, moving, sprinting, this.progress.crouching, zone.category === 'outdoor');

    // Raycast interactables
    this.updateRaycastPrompt();
  }

  private updateWorldAmbient(dt: number): void {
    // Ceiling fans rotating slowly
    for (const fan of this.world.ceilingFans) {
      fan.rotation.y += dt * (this.progress.powerRestored ? 4.2 : 1.1);
    }
    // Gentle desert wind wave on Saudi flag
    this.world.flagMesh.rotation.y = Math.sin(performance.now() * 0.0022) * 0.12;
    // Dust drift
    this.world.dustPoints.rotation.y += dt * 0.015;
    // Smooth door swing animation + horror rattle
    if (this.rattleTimer > 0) {
      this.rattleTimer = Math.max(0, this.rattleTimer - dt);
      if (this.rattleTimer === 0) this.rattleDoorId = null;
    }
    this.world.doors.forEach((d, id) => {
      const baseRot = d.def.axis === 'z' ? Math.PI / 2 : 0;
      if (this.rattleDoorId === id && this.rattleTimer > 0 && !d.isOpen) {
        const shakeAngle = Math.sin(performance.now() * 0.055) * 0.09;
        d.pivot.rotation.y = baseRot + shakeAngle;
      } else if (Math.abs(d.currentAngle - d.targetAngle) > 0.003 || Math.abs(d.pivot.rotation.y - (baseRot + d.targetAngle)) > 0.003) {
        d.currentAngle = THREE.MathUtils.damp(d.currentAngle, d.targetAngle, 7, dt);
        d.pivot.rotation.y = baseRot + d.currentAngle;
      }
    });

    // Physical 3D horror animations
    if (this.shadowAnimTimer > 0) {
      this.shadowAnimTimer = Math.max(0, this.shadowAnimTimer - dt);
      const t = 1 - this.shadowAnimTimer / 2.4;
      this.world.shadowFigure.position.set(11.6, 0, -10.5 + t * 9.0);
      if (this.shadowAnimTimer === 0) {
        this.world.shadowFigure.visible = false;
      }
    }
    if (this.bookFallTimer > 0) {
      this.bookFallTimer = Math.max(0, this.bookFallTimer - dt);
      const t = 1 - this.bookFallTimer / 0.75;
      const eased = t * t;
      this.world.fallingBook.position.set(-11.0, 1.25 - eased * 1.21, -20.78 + t * 0.68);
      this.world.fallingBook.rotation.set(0.18 * (1 - t), 0.2 + t * 0.55, t * 0.1);
      if (this.bookFallTimer === 0) this.bookHasFallen = true;
    }
    if (this.chairSlideTimer > 0) {
      this.chairSlideTimer = Math.max(0, this.chairSlideTimer - dt);
      const t = 1 - this.chairSlideTimer / 1.6;
      const eased = 1 - Math.pow(1 - t, 3);
      this.world.slidingChair.position.set(17.2, 0, 1.3 + eased * 1.55);
      this.world.slidingChair.rotation.y = eased * 0.34;
      if (this.chairSlideTimer === 0) this.chairHasSlid = true;
    }

    // Flickering fluorescent tubes
    if (this.powerFlickerTimer > 0) {
      this.powerFlickerTimer = Math.max(0, this.powerFlickerTimer - dt);
    }
    const now = performance.now() * 0.001;
    for (let i = 0; i < this.world.fluorescentLights.length; i++) {
      const f = this.world.fluorescentLights[i];
      const flicker =
        this.powerFlickerTimer > 0
          ? Math.random() > 0.55 ? 0.05 : 0.75
          : Math.sin(now * 2.5 + i * 3.1) > 0.96 ? 0.3 : 1.0;
      const mult = this.progress.powerRestored ? 1.25 : 0.9;
      f.mat.emissiveIntensity = f.baseEmissive * flicker * mult;
    }
    for (let i = 0; i < this.world.localLights.length; i++) {
      const ll = this.world.localLights[i];
      const flicker = this.powerFlickerTimer > 0 ? (Math.random() > 0.5 ? 0.15 : 0.85) : 1.0;
      ll.light.intensity = ll.baseIntensity * flicker * (this.progress.powerRestored ? 1.2 : 1.0);
    }

    // Expire subtitle
    if (this.activeSubtitle && Date.now() > this.activeSubtitle.expiresAt) {
      this.activeSubtitle = null;
    }
  }

  private updateTitleCamera(dt: number): void {
    this.titleTime += dt;
    // Live atmospheric camera tour drifting smoothly down the center of the Saudi corridor
    const cx = 11.4 + Math.sin(this.titleTime * 0.22) * 0.5;
    const cz = 8.2 - Math.sin(this.titleTime * 0.14) * 5.2;
    this.camera.position.set(cx, 1.72, cz);
    this.camera.lookAt(11.4, 1.55, cz - 14.0);
    this.flashlight.intensity = 0;
  }

  private pushHud(force = false): void {
    const now = performance.now();
    if (!force && now - this.lastHudPush < 110) return;
    this.lastHudPush = now;
    const zone = getZoneAt(this.progress.position);
    const entityDist = Math.hypot(
      this.entity.position.x - this.progress.position.x,
      this.entity.position.z - this.progress.position.z,
    );
    this.callbacks.onHudUpdate({
      screen: this.screen,
      chapter: this.progress.chapter,
      zoneId: zone.id,
      zoneName: zone.name,
      floor: zone.floor,
      objective: getCurrentObjective(this.progress),
      health: Math.round(this.progress.health),
      stamina: Math.round(this.progress.stamina),
      battery: Math.round(this.progress.battery),
      flashlightOn: this.progress.flashlightOn,
      crouching: this.progress.crouching,
      hiding: Boolean(this.progress.hidingSpotId),
      entityState: this.entity.state,
      entityDistance: Math.round(entityDist),
      panicLevel: this.panicLevel,
      interactPrompt: this.currentPrompt,
      subtitle: this.activeSubtitle,
      inventoryCount: this.progress.inventory.length,
      maxInventorySlots: this.progress.maxInventorySlots,
      documentsCount: this.progress.documentsRead.length,
      recordingsCount: this.progress.recordingsHeard.length,
      puzzlesSolvedCount: this.progress.puzzlesSolved.length,
      totalPuzzles: PUZZLES.length,
      powerRestored: this.progress.powerRestored,
      isTouchDevice: this.isTouchDevice,
      pointerLocked: this.pointerLocked,
      endingId: this.currentEnding,
      playTimeSec: Math.round(this.progress.playTimeSec),
      secretsFound: countSecretsFound(this.progress),
      totalSecrets: 13,
      saveFlashAt: this.saveFlashAt,
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private loop = (timestamp: number): void => {
    if (this.disposed) return;
    const rawDt = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.updateWorldAmbient(dt);
    if (this.screen === 'title') {
      this.updateTitleCamera(dt);
    } else if (this.screen === 'playing') {
      this.updatePlaying(dt);
    }

    this.renderer.render(this.scene, this.camera);
    this.pushHud(false);

    if (this.isSoftwareGl) {
      this.afterDraw(() => this.loop(performance.now()));
    } else {
      this.frameId = requestAnimationFrame(this.loop);
    }
  };

  private loadSaveSlot() {
    try {
      return deserializeSaveSlot(localStorage.getItem(SAVE_KEY));
    } catch {
      return null;
    }
  }

  private loadSettings(): GameSettings {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return { ...DEFAULT_SETTINGS };
      return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<GameSettings>) };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    this.renderer.domElement.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.world.dispose();
    this.textures.disposeAll();
    this.audio.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.mount) {
      this.mount.removeChild(this.renderer.domElement);
    }
  }
}

export { DOCUMENTS, _up };
