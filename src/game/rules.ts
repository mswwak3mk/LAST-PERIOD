import { CHAPTERS, ITEM_CATALOG, PUZZLES, ZONES } from './content';
import {
  AABB,
  EndingId,
  EntityRuntime,
  FloorLevel,
  HorrorEventId,
  NavNode,
  PlayerProgress,
  SaveSlot,
  Vec3,
  ZoneDef,
} from './types';

export const PLAYER_RADIUS = 0.38;
export const PLAYER_STAND_HEIGHT = 1.65;
export const PLAYER_CROUCH_HEIGHT = 0.98;
export const FLOOR_HEIGHT = 4.2;
export const MAX_INVENTORY_SLOTS = 12;

export const INITIAL_SPAWN: Vec3 = { x: 18.8, y: 0, z: 13.8 }; // Dead-center in Classroom 2-A facing open doorway (z: 12.8..14.8)

export function createInitialProgress(): PlayerProgress {
  return {
    chapter: 1,
    highestChapterUnlocked: 1,
    position: { ...INITIAL_SPAWN },
    yaw: Math.PI * 0.5, // Facing West (-X) toward door & chalkboard aisle
    pitch: -0.04,
    health: 100,
    stamina: 100,
    battery: 88,
    flashlightOn: false,
    hasBackpack: false,
    crouching: false,
    hidingSpotId: null,
    powerRestored: false,
    chalkboardRevealed: false,
    room12Unlocked: false,
    secretRoomUnlocked: false,
    principalCalled: false,
    decisionMade: null,
    inventory: [
      { ...ITEM_CATALOG.flashlight, quantity: 1 },
      { ...ITEM_CATALOG.battery, quantity: 1 },
    ],
    maxInventorySlots: MAX_INVENTORY_SLOTS,
    documentsRead: [],
    recordingsHeard: [],
    puzzlesSolved: [],
    unlockedDoors: ['door_classroom_1'],
    triggeredEvents: [],
    openedLockers: [],
    foundPhotos: [],
    foundExams: [],
    foundMissingFiles: [],
    secretClues: [],
    bellCount: 0,
    playTimeSec: 0,
    lastSaveZone: 'classroom_1',
    lastSaveAt: Date.now(),
  };
}

export function createInitialEntity(): EntityRuntime {
  return {
    state: 'dormant',
    position: { x: -10, y: 0, z: -12 },
    yaw: 0,
    targetPos: { x: -10, y: 0, z: 10 },
    patrolIndex: 0,
    alertLevel: 0,
    searchTimer: 0,
    vanishTimer: 0,
    speed: 2.35,
    aggression: 0.25,
    lastHeardNoisePos: null,
    visibleToPlayer: false,
  };
}

export function getFloorFromY(y: number): FloorLevel {
  if (y < -2.0) return -1;
  if (y < 2.2) return 0;
  if (y < 6.4) return 1;
  return 2;
}

export function getZoneAt(pos: Vec3): ZoneDef {
  const floor = getFloorFromY(pos.y);
  // Check specific zones first, then generic corridors
  const matches = ZONES.filter(
    (z) =>
      z.floor === floor &&
      pos.x >= z.minX &&
      pos.x <= z.maxX &&
      pos.z >= z.minZ &&
      pos.z <= z.maxZ,
  );
  if (matches.length === 0) {
    if (floor === -1) return ZONES.find((z) => z.id === 'basement_main')!;
    if (floor === 1) return ZONES.find((z) => z.id === 'second_corridor')!;
    if (floor === 2) return ZONES.find((z) => z.id === 'rooftop')!;
    return ZONES.find((z) => z.id === 'assembly_yard')!;
  }
  matches.sort((a, b) => {
    const areaA = (a.maxX - a.minX) * (a.maxZ - a.minZ);
    const areaB = (b.maxX - b.minX) * (b.maxZ - b.minZ);
    return areaA - areaB;
  });
  return matches[0];
}

export function resolveCircleAABB(
  pos: Vec3,
  radius: number,
  colliders: AABB[],
  unlockedDoors: Set<string>,
  height = PLAYER_STAND_HEIGHT,
): Vec3 {
  let x = pos.x;
  let z = pos.z;
  const minY = pos.y + 0.1;
  const maxY = pos.y + height;

  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < colliders.length; i++) {
      const box = colliders[i];
      if (box.doorId && unlockedDoors.has(box.doorId)) continue;
      if (maxY <= box.minY || minY >= box.maxY) continue;

      const closestX = Math.max(box.minX, Math.min(x, box.maxX));
      const closestZ = Math.max(box.minZ, Math.min(z, box.maxZ));
      const dx = x - closestX;
      const dz = z - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        if (distSq > 0.00001) {
          const dist = Math.sqrt(distSq);
          const overlap = radius - dist;
          x += (dx / dist) * overlap;
          z += (dz / dist) * overlap;
        } else {
          // Inside box: push out along shortest axis
          const penLeft = Math.abs(x - box.minX);
          const penRight = Math.abs(box.maxX - x);
          const penBack = Math.abs(z - box.minZ);
          const penFront = Math.abs(box.maxZ - z);
          const minPen = Math.min(penLeft, penRight, penBack, penFront);
          if (minPen === penLeft) x = box.minX - radius;
          else if (minPen === penRight) x = box.maxX + radius;
          else if (minPen === penBack) z = box.minZ - radius;
          else z = box.maxZ + radius;
        }
      }
    }
  }
  return { x, y: pos.y, z };
}

export interface StairRamp {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  axis: 'x' | 'z';
  yStart: number; // at min axis
  yEnd: number; // at max axis
}

export function computeFloorElevation(pos: Vec3, ramps: StairRamp[]): number {
  for (const r of ramps) {
    if (
      pos.x >= r.minX &&
      pos.x <= r.maxX &&
      pos.z >= r.minZ &&
      pos.z <= r.maxZ
    ) {
      const t =
        r.axis === 'z'
          ? (pos.z - r.minZ) / (r.maxZ - r.minZ)
          : (pos.x - r.minX) / (r.maxX - r.minX);
      const clampedT = Math.max(0, Math.min(1, t));
      const rampY = r.yStart + (r.yEnd - r.yStart) * clampedT;
      if (Math.abs(pos.y - rampY) < 2.2) {
        return rampY;
      }
    }
  }
  // Snap to nearest floor plane when off ramps
  if (pos.y < -2.1) return -FLOOR_HEIGHT;
  if (pos.y < 2.1) return 0;
  if (pos.y < 6.3) return FLOOR_HEIGHT;
  return FLOOR_HEIGHT * 2;
}

export function addItemToInventory(
  progress: PlayerProgress,
  itemId: string,
  amount = 1,
): { ok: boolean; reason?: 'full' | 'unknown'; progress: PlayerProgress } {
  const def = ITEM_CATALOG[itemId];
  if (!def) return { ok: false, reason: 'unknown', progress };

  const nextInv = progress.inventory.map((i) => ({ ...i }));
  const existing = nextInv.find((i) => i.id === itemId);
  if (existing) {
    existing.quantity += amount;
    return { ok: true, progress: { ...progress, inventory: nextInv } };
  }
  if (nextInv.length >= progress.maxInventorySlots) {
    return { ok: false, reason: 'full', progress };
  }
  nextInv.push({ ...def, quantity: amount });
  return { ok: true, progress: { ...progress, inventory: nextInv } };
}

export function hasItem(progress: PlayerProgress, itemId: string): boolean {
  return progress.inventory.some((i) => i.id === itemId && i.quantity > 0);
}

export function useBattery(progress: PlayerProgress): { ok: boolean; progress: PlayerProgress } {
  if (progress.battery >= 99) return { ok: false, progress };
  const idx = progress.inventory.findIndex((i) => i.id === 'battery' && i.quantity > 0);
  if (idx === -1) return { ok: false, progress };
  const nextInv = progress.inventory.map((i) => ({ ...i }));
  nextInv[idx].quantity -= 1;
  if (nextInv[idx].quantity <= 0) nextInv.splice(idx, 1);
  return {
    ok: true,
    progress: {
      ...progress,
      battery: Math.min(100, progress.battery + 50),
      inventory: nextInv,
    },
  };
}

export function stepFlashlightAndStamina(
  battery: number,
  flashlightOn: boolean,
  stamina: number,
  sprinting: boolean,
  moving: boolean,
  dt: number,
): { battery: number; flashlightOn: boolean; stamina: number } {
  let nextBattery = battery;
  let nextOn = flashlightOn;
  if (nextOn) {
    nextBattery = Math.max(0, nextBattery - dt * 0.65);
    if (nextBattery <= 0) nextOn = false;
  }

  let nextStamina = stamina;
  if (sprinting && moving) {
    nextStamina = Math.max(0, nextStamina - dt * 22);
  } else {
    nextStamina = Math.min(100, nextStamina + dt * (moving ? 11 : 18));
  }
  return { battery: nextBattery, flashlightOn: nextOn, stamina: nextStamina };
}

export function validatePuzzleSubmission(
  puzzleId: string,
  submission: { code?: string; order?: string[]; switches?: boolean[] },
): boolean {
  const def = PUZZLES.find((p) => p.id === puzzleId);
  if (!def) return false;
  if (def.solutionCode !== undefined) {
    const clean = (submission.code ?? '').trim().toLowerCase();
    return clean === def.solutionCode.toLowerCase();
  }
  if (def.solutionOrder !== undefined) {
    const arr = submission.order ?? [];
    if (arr.length !== def.solutionOrder.length) return false;
    return arr.every((v, i) => v === def.solutionOrder![i]);
  }
  if (def.solutionSwitches !== undefined) {
    const sw = submission.switches ?? [];
    if (sw.length !== def.solutionSwitches.length) return false;
    return sw.every((v, i) => v === def.solutionSwitches![i]);
  }
  return false;
}

export function applyPuzzleSolved(
  progress: PlayerProgress,
  puzzleId: string,
): PlayerProgress {
  if (progress.puzzlesSolved.includes(puzzleId)) return progress;
  const def = PUZZLES.find((p) => p.id === puzzleId);
  let next: PlayerProgress = {
    ...progress,
    puzzlesSolved: [...progress.puzzlesSolved, puzzleId],
  };
  if (puzzleId === 'breaker_panel') {
    next.powerRestored = true;
  }
  if (puzzleId === 'schedule_chimes') {
    next.room12Unlocked = true;
  }
  if (puzzleId === 'archive_final_lock') {
    next.secretRoomUnlocked = true;
  }
  if (def?.unlockDoorId && !next.unlockedDoors.includes(def.unlockDoorId)) {
    next.unlockedDoors = [...next.unlockedDoors, def.unlockDoorId];
  }
  if (def?.rewardItemId) {
    const added = addItemToInventory(next, def.rewardItemId, 1);
    next = added.progress;
  }
  return advanceChapterIfReady(next);
}

export function advanceChapterIfReady(progress: PlayerProgress): PlayerProgress {
  let chapter = progress.chapter;
  if (chapter === 1 && progress.principalCalled) {
    chapter = 2;
  }
  if (chapter === 2 && (progress.puzzlesSolved.includes('teachers_key_cipher') || hasItem(progress, 'principal_key') || progress.room12Unlocked)) {
    chapter = 3;
  }
  if (chapter === 3 && (progress.documentsRead.includes('doc_principal_letter') || progress.puzzlesSolved.includes('old_pc_login') || progress.puzzlesSolved.includes('breaker_panel'))) {
    chapter = 4;
  }
  if (chapter === 4 && (progress.puzzlesSolved.includes('student_files_order') || hasItem(progress, 'main_gate_key'))) {
    chapter = 5;
  }
  if (chapter !== progress.chapter) {
    return {
      ...progress,
      chapter,
      highestChapterUnlocked: Math.max(progress.highestChapterUnlocked, chapter),
    };
  }
  return progress;
}

export function getCurrentObjective(progress: PlayerProgress): { ar: string; en: string } {
  const ch = CHAPTERS.find((c) => c.id === progress.chapter) ?? CHAPTERS[0];
  if (progress.chapter === 1 && !progress.hasBackpack) {
    return {
      ar: 'التقط حقيبتك المدرسية من المقعد ثم تفقد باب الفصل',
      en: 'Pick up your school backpack from the desk, then check the door',
    };
  }
  if (progress.chapter === 2 && !hasItem(progress, 'principal_key')) {
    return {
      ar: 'اجمع ملاحظة الحارس أبو صالح وتفقد الدور الثاني أو غرفة المعلمين',
      en: "Read Abu Saleh's note, inspect the 2nd floor, and check the teachers' room",
    };
  }
  if (progress.chapter === 3 && !progress.powerRestored) {
    return {
      ar: 'أعد تشغيل لوحة الكهرباء في غرفة الكهرباء لتشغيل معمل الحاسب',
      en: 'Restore power at the electrical room breaker panel to boot the PC lab',
    };
  }
  return ch.objective;
}

export function canTriggerEvent(
  progress: PlayerProgress,
  eventId: HorrorEventId,
  chapterMin: number,
  currentZoneId: string,
  requiredZoneId?: string,
): boolean {
  if (progress.triggeredEvents.includes(eventId)) return false;
  if (progress.chapter < chapterMin) return false;
  if (requiredZoneId && currentZoneId !== requiredZoneId) return false;
  return true;
}

export const SCHOOL_NAV_NODES: NavNode[] = [
  // Ground Floor (y = 0) Corridor Loop & Courtyard
  { id: 'g_se', x: 11.6, y: 0, z: 13.8, neighbors: ['g_e_mid', 'g_s_e', 'r_c2a'] },
  { id: 'g_e_mid', x: 11.6, y: 0, z: 3.0, neighbors: ['g_se', 'g_ne', 'g_cy_c', 'r_c2b', 'r_sci'] },
  { id: 'g_ne', x: 11.6, y: 0, z: -13.5, neighbors: ['g_e_mid', 'g_n_mid', 'r_pc', 'r_rest'] },
  { id: 'g_n_mid', x: 0.0, y: 0, z: -13.5, neighbors: ['g_ne', 'g_nw', 'g_cy_c', 'r_cant'] },
  { id: 'g_nw', x: -11.6, y: 0, z: -13.5, neighbors: ['g_n_mid', 'g_w_mid', 'r_lib', 'r_coun'] },
  { id: 'g_w_mid', x: -11.6, y: 0, z: 2.0, neighbors: ['g_nw', 'g_sw', 'g_cy_c', 'r_teach', 'r_vp'] },
  { id: 'g_sw', x: -11.6, y: 0, z: 13.5, neighbors: ['g_w_mid', 'g_s_w', 'r_prin'] },
  { id: 'g_s_w', x: -11.6, y: 0, z: 16.9, neighbors: ['g_sw', 'g_s_mid', 'r_guard'] },
  { id: 'g_s_mid', x: 0.0, y: 0, z: 16.9, neighbors: ['g_s_w', 'g_s_e', 'g_cy_c'] },
  { id: 'g_s_e', x: 11.6, y: 0, z: 16.9, neighbors: ['g_s_mid', 'g_se', 'r_elec'] },
  { id: 'g_cy_c', x: 0.0, y: 0, z: 0.0, neighbors: ['g_e_mid', 'g_n_mid', 'g_w_mid', 'g_s_mid', 'g_stair_bot'] },
  { id: 'g_stair_bot', x: 7.6, y: 0, z: 9.0, neighbors: ['g_cy_c', 'g_e_mid', 's_stair_top'] },

  // Ground Floor Rooms (linked behind doorId)
  { id: 'r_c2a', x: 17.5, y: 0, z: 13.8, neighbors: ['g_se'], doorId: 'door_classroom_1' },
  { id: 'r_c2b', x: 17.5, y: 0, z: 3.0, neighbors: ['g_e_mid'], doorId: 'door_classroom_2' },
  { id: 'r_sci', x: 17.5, y: 0, z: -7.0, neighbors: ['g_e_mid'], doorId: 'door_science_lab' },
  { id: 'r_pc', x: 17.5, y: 0, z: -17.0, neighbors: ['g_ne'], doorId: 'door_computer_lab' },
  { id: 'r_prin', x: -17.5, y: 0, z: 13.5, neighbors: ['g_sw'], doorId: 'door_principal' },
  { id: 'r_vp', x: -17.5, y: 0, z: 5.9, neighbors: ['g_w_mid'], doorId: 'door_vice_principal' },
  { id: 'r_teach', x: -17.5, y: 0, z: -3.0, neighbors: ['g_w_mid'], doorId: 'door_teachers_room' },
  { id: 'r_coun', x: -17.5, y: 0, z: -13.0, neighbors: ['g_nw', 'g_base_top'], doorId: 'door_counselor' },
  { id: 'r_lib', x: -8.6, y: 0, z: -19.0, neighbors: ['g_nw'], doorId: 'door_library' },
  { id: 'r_cant', x: 1.0, y: 0, z: -19.0, neighbors: ['g_n_mid'], doorId: 'door_canteen' },
  { id: 'r_rest', x: 10.2, y: 0, z: -19.0, neighbors: ['g_ne'], doorId: 'door_restrooms' },
  { id: 'r_guard', x: -9.3, y: 0, z: 20.5, neighbors: ['g_s_w'], doorId: 'door_guard_office' },
  { id: 'r_elec', x: 11.4, y: 0, z: 20.5, neighbors: ['g_s_e'], doorId: 'door_electrical' },
  { id: 'g_base_top', x: -19.0, y: 0, z: -12.6, neighbors: ['r_coun', 'b_base_bot'] },

  // Second Floor (y = 4.2)
  { id: 's_stair_top', x: 7.6, y: FLOOR_HEIGHT, z: 16.9, neighbors: ['g_stair_bot', 's_s_e', 's_s_mid'] },
  { id: 's_s_e', x: 11.6, y: FLOOR_HEIGHT, z: 16.9, neighbors: ['s_stair_top', 's_se', 'r_meet'] },
  { id: 's_se', x: 11.6, y: FLOOR_HEIGHT, z: 8.2, neighbors: ['s_s_e', 's_e_mid', 'r_2c'] },
  { id: 's_e_mid', x: 11.6, y: FLOOR_HEIGHT, z: -4.0, neighbors: ['s_se', 's_ne', 'r_elab'] },
  { id: 's_ne', x: 11.6, y: FLOOR_HEIGHT, z: -13.5, neighbors: ['s_e_mid', 's_n_mid', 'r_12'] },
  { id: 's_n_mid', x: 0.0, y: FLOOR_HEIGHT, z: -13.5, neighbors: ['s_ne', 's_nw', 'r_files', 'r_books'] },
  { id: 's_nw', x: -11.6, y: FLOOR_HEIGHT, z: -13.5, neighbors: ['s_n_mid', 's_w_mid', 'r_act'] },
  { id: 's_w_mid', x: -11.6, y: FLOOR_HEIGHT, z: 1.0, neighbors: ['s_nw', 's_sw', 'r_oldpc'] },
  { id: 's_sw', x: -11.6, y: FLOOR_HEIGHT, z: 11.5, neighbors: ['s_w_mid', 's_s_mid', 'r_res'] },
  { id: 's_s_mid', x: 0.0, y: FLOOR_HEIGHT, z: 16.9, neighbors: ['s_sw', 's_stair_top', 's_s_e'] },
  { id: 'r_12', x: 17.5, y: FLOOR_HEIGHT, z: -15.0, neighbors: ['s_ne'], doorId: 'door_room_12' },
  { id: 'r_elab', x: 17.5, y: FLOOR_HEIGHT, z: -4.0, neighbors: ['s_e_mid'], doorId: 'door_extra_lab' },
  { id: 'r_2c', x: 17.5, y: FLOOR_HEIGHT, z: 8.2, neighbors: ['s_se'], doorId: 'door_second_classrooms' },
  { id: 'r_meet', x: 17.5, y: FLOOR_HEIGHT, z: 19.0, neighbors: ['s_s_e'], doorId: 'door_meeting_room' },
  { id: 'r_act', x: -17.5, y: FLOOR_HEIGHT, z: -10.0, neighbors: ['s_nw'], doorId: 'door_activities' },
  { id: 'r_oldpc', x: -17.5, y: FLOOR_HEIGHT, z: 1.0, neighbors: ['s_w_mid'], doorId: 'door_old_pc_lab' },
  { id: 'r_res', x: -17.5, y: FLOOR_HEIGHT, z: 11.0, neighbors: ['s_sw'], doorId: 'door_learning_resources' },
  { id: 'r_books', x: -8.6, y: FLOOR_HEIGHT, z: -19.0, neighbors: ['s_n_mid'], doorId: 'door_book_storage' },
  { id: 'r_files', x: 4.3, y: FLOOR_HEIGHT, z: -19.0, neighbors: ['s_n_mid'], doorId: 'door_old_files' },

  // Basement (y = -4.2)
  { id: 'b_base_bot', x: -19.0, y: -FLOOR_HEIGHT, z: -22.2, neighbors: ['g_base_top', 'b_nw'] },
  { id: 'b_nw', x: -10.0, y: -FLOOR_HEIGHT, z: -18.0, neighbors: ['b_base_bot', 'b_main'] },
  { id: 'b_main', x: 0.0, y: -FLOOR_HEIGHT, z: -6.0, neighbors: ['b_nw', 'b_arch', 'b_00_ent'] },
  { id: 'b_arch', x: 15.0, y: -FLOOR_HEIGHT, z: -5.0, neighbors: ['b_main'] },
  { id: 'b_00_ent', x: 1.0, y: -FLOOR_HEIGHT, z: 7.5, neighbors: ['b_main', 'b_00'] },
  { id: 'b_00', x: 1.0, y: -FLOOR_HEIGHT, z: 14.0, neighbors: ['b_00_ent'], doorId: 'door_unmapped_room' },
];

const NAV_NODE_MAP = new Map<string, NavNode>(SCHOOL_NAV_NODES.map((n) => [n.id, n]));

function segmentIntersectsAABB2D(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  box: AABB,
): boolean {
  const dx = bx - ax;
  const dz = bz - az;
  let tMin = 0;
  let tMax = 1;

  if (Math.abs(dx) < 1e-6) {
    if (ax < box.minX || ax > box.maxX) return false;
  } else {
    const inv = 1 / dx;
    let t1 = (box.minX - ax) * inv;
    let t2 = (box.maxX - ax) * inv;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  }

  if (Math.abs(dz) < 1e-6) {
    if (az < box.minZ || az > box.maxZ) return false;
  } else {
    const inv = 1 / dz;
    let t1 = (box.minZ - az) * inv;
    let t2 = (box.maxZ - az) * inv;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  }

  return tMax > 0.01 && tMin < 0.99;
}

export function hasLineOfSight(
  from: Vec3,
  to: Vec3,
  colliders: AABB[],
  openDoors: Set<string>,
): boolean {
  if (Math.abs(from.y - to.y) > 2.2) return false;
  const eyeMin = Math.min(from.y, to.y) + 1.42;
  const eyeMax = Math.max(from.y, to.y) + 1.55;

  for (let i = 0; i < colliders.length; i++) {
    const box = colliders[i];
    if (box.transparentSight) continue;
    if (box.doorId && openDoors.has(box.doorId)) continue;
    if (box.maxY <= eyeMin || box.minY >= eyeMax) continue;
    if (segmentIntersectsAABB2D(from.x, from.z, to.x, to.z, box)) {
      return false;
    }
  }
  return true;
}

function findNearestNavNode(
  pos: Vec3,
  openDoors: Set<string>,
  colliders: AABB[],
): NavNode | null {
  let bestLos: NavNode | null = null;
  let bestLosDist = Infinity;
  let bestAny: NavNode | null = null;
  let bestAnyDist = Infinity;

  for (const node of SCHOOL_NAV_NODES) {
    if (node.doorId && !openDoors.has(node.doorId)) continue;
    if (Math.abs(node.y - pos.y) > 2.3) continue;
    const d = Math.hypot(node.x - pos.x, node.z - pos.z) + Math.abs(node.y - pos.y) * 2.5;
    if (d < bestAnyDist) {
      bestAnyDist = d;
      bestAny = node;
    }
    if (d < bestLosDist && hasLineOfSight(pos, node, colliders, openDoors)) {
      bestLosDist = d;
      bestLos = node;
    }
  }
  return bestLos ?? bestAny;
}

export function findNextNavTarget(
  from: Vec3,
  to: Vec3,
  openDoors: Set<string>,
  colliders: AABB[],
): Vec3 {
  if (Math.abs(from.y - to.y) < 1.8 && hasLineOfSight(from, to, colliders, openDoors)) {
    return to;
  }

  const start = findNearestNavNode(from, openDoors, colliders);
  const goal = findNearestNavNode(to, openDoors, colliders);
  if (!start || !goal) return to;
  if (start.id === goal.id) return to;

  const queue: string[] = [start.id];
  const cameFrom = new Map<string, string | null>([[start.id, null]]);

  while (queue.length > 0) {
    const curId = queue.shift()!;
    if (curId === goal.id) break;
    const cur = NAV_NODE_MAP.get(curId);
    if (!cur) continue;
    for (const nextId of cur.neighbors) {
      if (cameFrom.has(nextId)) continue;
      const nb = NAV_NODE_MAP.get(nextId);
      if (!nb) continue;
      if (nb.doorId && !openDoors.has(nb.doorId)) continue;
      cameFrom.set(nextId, curId);
      queue.push(nextId);
    }
  }

  if (!cameFrom.has(goal.id)) {
    return { x: start.x, y: start.y, z: start.z };
  }

  let stepId = goal.id;
  while (true) {
    const prev = cameFrom.get(stepId);
    if (!prev || prev === start.id) break;
    stepId = prev;
  }

  const startDist = Math.hypot(start.x - from.x, start.z - from.z);
  const chosen = startDist > 1.0 && !hasLineOfSight(from, NAV_NODE_MAP.get(stepId)!, colliders, openDoors)
    ? start
    : (NAV_NODE_MAP.get(stepId) ?? start);

  return { x: chosen.x, y: chosen.y, z: chosen.z };
}

export function stepEntityAI(
  entity: EntityRuntime,
  playerPos: Vec3,
  playerHiding: boolean,
  playerNoise: number, // 0..1 (sprint = 0.9, walk = 0.45, crouch = 0.1, idle = 0)
  chapter: number,
  patrolWaypoints: Vec3[],
  dt: number,
  colliders?: AABB[],
  openDoors?: Set<string>,
  ramps?: StairRamp[],
): { entity: EntityRuntime; caughtPlayer: boolean; panic: number } {
  const next: EntityRuntime = {
    ...entity,
    position: { ...entity.position },
    targetPos: { ...entity.targetPos },
    lastHeardNoisePos: entity.lastHeardNoisePos ? { ...entity.lastHeardNoisePos } : null,
  };

  // Scale aggression gently with chapter
  next.aggression = Math.min(1, 0.2 + (chapter - 1) * 0.2);
  next.speed = 2.0 + next.aggression * 1.65;

  const sameFloor = Math.abs(next.position.y - playerPos.y) < 2.2;
  const dx = playerPos.x - next.position.x;
  const dz = playerPos.z - next.position.z;
  const dist = Math.hypot(dx, dz);

  // Compute player panic level (drives heartbeat & vignette)
  const panicBase = sameFloor ? Math.max(0, 1 - dist / 18) : Math.max(0, (1 - dist / 14) * 0.35);
  const panic = next.state === 'dormant' || next.state === 'vanish' ? 0 : Math.min(1, panicBase * (next.state === 'chase' ? 1.15 : 0.7));

  if (next.state === 'dormant') {
    if (chapter >= 2) {
      next.state = 'patrol';
    }
    return { entity: next, caughtPlayer: false, panic: 0 };
  }

  if (next.state === 'vanish') {
    next.vanishTimer -= dt;
    next.visibleToPlayer = false;
    if (next.vanishTimer <= 0 && patrolWaypoints.length > 0) {
      const idx = (next.patrolIndex + 2) % patrolWaypoints.length;
      next.position = { ...patrolWaypoints[idx] };
      next.patrolIndex = idx;
      next.state = 'patrol';
      next.visibleToPlayer = true;
    }
    return { entity: next, caughtPlayer: false, panic: 0 };
  }

  next.visibleToPlayer = true;

  // Detection rules: walls and closed doors block sight!
  const doorSet = openDoors ?? new Set<string>();
  const clearSight = colliders
    ? hasLineOfSight(next.position, playerPos, colliders, doorSet)
    : true;
  const sightRange = playerHiding ? 2.4 : 12.5;
  const hearRange = 6 + playerNoise * 16;
  const hearsPlayer = sameFloor && dist < hearRange && playerNoise > 0.3;
  const seesPlayer =
    sameFloor &&
    dist < sightRange &&
    clearSight &&
    (!playerHiding || next.alertLevel > 82);

  if (seesPlayer) {
    next.alertLevel = Math.min(100, next.alertLevel + dt * 90);
    next.targetPos = { ...playerPos };
    next.state = 'chase';
    next.searchTimer = 6.0;
  } else if (hearsPlayer) {
    next.alertLevel = Math.min(100, next.alertLevel + dt * 45);
    next.lastHeardNoisePos = { ...playerPos };
    if (next.state !== 'chase') {
      next.state = 'investigate';
      next.targetPos = { ...playerPos };
      next.searchTimer = 5.0;
    }
  } else {
    next.alertLevel = Math.max(0, next.alertLevel - dt * 14);
  }

  // State machine execution
  let moveSpeed = next.speed;
  if (next.state === 'patrol') {
    moveSpeed = next.speed * 0.65;
    if (patrolWaypoints.length > 0) {
      const wp = patrolWaypoints[next.patrolIndex % patrolWaypoints.length];
      next.targetPos = { ...wp };
      if (Math.hypot(wp.x - next.position.x, wp.z - next.position.z) < 0.9 && Math.abs(wp.y - next.position.y) < 1.2) {
        next.patrolIndex = (next.patrolIndex + 1) % patrolWaypoints.length;
      }
    }
  } else if (next.state === 'investigate') {
    moveSpeed = next.speed * 0.85;
    if (Math.hypot(next.targetPos.x - next.position.x, next.targetPos.z - next.position.z) < 1.1) {
      next.state = 'search';
      next.searchTimer = 4.5;
    }
  } else if (next.state === 'chase') {
    moveSpeed = next.speed * 1.22;
    if (!seesPlayer) {
      next.searchTimer -= dt;
      if (next.searchTimer <= 0) {
        next.state = 'search';
        next.searchTimer = 4.0;
      }
    }
  } else if (next.state === 'search') {
    moveSpeed = next.speed * 0.4;
    next.yaw += dt * 1.4;
    next.searchTimer -= dt;
    if (next.searchTimer <= 0) {
      if (chapter >= 4 && Math.hypot(next.position.x - playerPos.x, next.position.z - playerPos.z) > 16) {
        next.state = 'vanish';
        next.vanishTimer = 5.0;
      } else {
        next.state = 'patrol';
      }
    }
  }

  // Navigate around walls/doors via connected school nav graph
  const steerTarget =
    colliders && next.state !== 'search'
      ? findNextNavTarget(next.position, next.targetPos, doorSet, colliders)
      : next.targetPos;

  const tdx = steerTarget.x - next.position.x;
  const tdz = steerTarget.z - next.position.z;
  const tDist = Math.hypot(tdx, tdz);
  if (tDist > 0.12 && next.state !== 'search') {
    const step = Math.min(tDist, moveSpeed * dt);
    const candidate: Vec3 = {
      x: next.position.x + (tdx / tDist) * step,
      y: next.position.y,
      z: next.position.z + (tdz / tDist) * step,
    };
    if (colliders) {
      const resolved = resolveCircleAABB(candidate, 0.34, colliders, doorSet, 1.85);
      next.position.x = resolved.x;
      next.position.z = resolved.z;
    } else {
      next.position.x = candidate.x;
      next.position.z = candidate.z;
    }
    next.yaw = Math.atan2(tdx, tdz);
  }

  // Align elevation cleanly along staircases or floor planes
  if (ramps && ramps.length > 0) {
    let onRamp = false;
    for (const r of ramps) {
      if (
        next.position.x >= r.minX &&
        next.position.x <= r.maxX &&
        next.position.z >= r.minZ &&
        next.position.z <= r.maxZ
      ) {
        const t =
          r.axis === 'z'
            ? (next.position.z - r.minZ) / (r.maxZ - r.minZ)
            : (next.position.x - r.minX) / (r.maxX - r.minX);
        const rampY = r.yStart + (r.yEnd - r.yStart) * Math.max(0, Math.min(1, t));
        if (Math.abs(next.position.y - rampY) < 2.3) {
          next.position.y = rampY;
          onRamp = true;
          break;
        }
      }
    }
    if (!onRamp) {
      const tdy = steerTarget.y - next.position.y;
      if (Math.abs(tdy) > 0.05 && Math.abs(tdy) < 1.5) {
        next.position.y += Math.sign(tdy) * Math.min(Math.abs(tdy), dt * 2.5);
      }
    }
  } else {
    const tdy = steerTarget.y - next.position.y;
    if (Math.abs(tdy) > 0.05) {
      next.position.y += Math.sign(tdy) * Math.min(Math.abs(tdy), dt * 2.2);
    }
  }

  const caughtPlayer =
    sameFloor &&
    next.state === 'chase' &&
    dist < 1.15 &&
    clearSight &&
    !playerHiding;

  return { entity: next, caughtPlayer, panic };
}

export function resolveEnding(
  progress: PlayerProgress,
  trigger: 'exit' | 'truth' | 'caught' | 'secret',
): EndingId {
  if (trigger === 'caught') {
    return 'last_period';
  }
  if (
    trigger === 'secret' &&
    (progress.secretRoomUnlocked || hasItem(progress, 'old_room_seal')) &&
    progress.secretClues.length >= 2
  ) {
    return 'secret';
  }
  if (
    trigger === 'truth' &&
    (hasItem(progress, 'missing_file_evidence') || progress.foundMissingFiles.length >= 2) &&
    progress.recordingsHeard.length >= 2
  ) {
    return 'truth';
  }
  return 'exit';
}

export function serializeSaveSlot(
  progress: PlayerProgress,
  unlockedEndings: EndingId[],
): string {
  const slot: SaveSlot = {
    version: 1,
    savedAt: Date.now(),
    progress,
    unlockedEndings: Array.from(new Set(unlockedEndings)),
  };
  return JSON.stringify(slot);
}

export function deserializeSaveSlot(raw: string | null): SaveSlot | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as SaveSlot;
    if (!parsed || parsed.version !== 1 || !parsed.progress) return null;
    if (typeof parsed.progress.chapter !== 'number') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function countSecretsFound(progress: PlayerProgress): number {
  return (
    progress.foundPhotos.length +
    progress.foundExams.length +
    progress.foundMissingFiles.length +
    progress.secretClues.length +
    (progress.room12Unlocked ? 1 : 0) +
    (progress.secretRoomUnlocked ? 1 : 0)
  );
}
