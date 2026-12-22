import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addItemToInventory,
  advanceChapterIfReady,
  applyPuzzleSolved,
  computeFloorElevation,
  countSecretsFound,
  createInitialEntity,
  createInitialProgress,
  deserializeSaveSlot,
  findNextNavTarget,
  getZoneAt,
  hasLineOfSight,
  resolveCircleAABB,
  resolveEnding,
  SCHOOL_NAV_NODES,
  serializeSaveSlot,
  stepEntityAI,
  stepFlashlightAndStamina,
  useBattery,
  validatePuzzleSubmission,
} from './rules';
import { PUZZLES, ZONES } from './content';

test('player spawns in Classroom 2-A with valid inventory and clear starting state', () => {
  const p = createInitialProgress();
  const zone = getZoneAt(p.position);
  assert.equal(zone.id, 'classroom_1');
  assert.equal(p.chapter, 1);
  assert.equal(p.inventory.length, 2);
  assert.equal(p.health, 100);
  assert.equal(p.unlockedDoors.includes('door_classroom_1'), true);
  assert.equal(p.position.z, 13.8);
});

test('inventory enforces capacity limit and battery consumes cleanly', () => {
  let p = createInitialProgress();
  p.maxInventorySlots = 3;
  const r1 = addItemToInventory(p, 'principal_key', 1);
  assert.equal(r1.ok, true);
  p = r1.progress;

  const r2 = addItemToInventory(p, 'room12_key', 1);
  assert.equal(r2.ok, false);
  assert.equal(r2.reason, 'full');

  // Drain battery and recharge
  p.battery = 25;
  const bat = useBattery(p);
  assert.equal(bat.ok, true);
  assert.equal(bat.progress.battery, 75);
});

test('collision solver pushes player outside solid walls and lets unlocked doors pass', () => {
  const walls = [
    { minX: 0, maxX: 1, minY: 0, maxY: 3, minZ: -5, maxZ: 5 },
    { minX: 4, maxX: 5, minY: 0, maxY: 3, minZ: -2, maxZ: 2, doorId: 'door_principal' },
  ];
  const blocked = resolveCircleAABB({ x: 1.1, y: 0, z: 0 }, 0.4, walls, new Set());
  assert.ok(blocked.x >= 1.4 - 0.001, `expected x >= 1.4, got ${blocked.x}`);

  const throughLocked = resolveCircleAABB({ x: 3.8, y: 0, z: 0 }, 0.4, walls, new Set());
  assert.ok(throughLocked.x <= 3.6 + 0.001);

  const throughUnlocked = resolveCircleAABB({ x: 3.8, y: 0, z: 0 }, 0.4, walls, new Set(['door_principal']));
  assert.equal(throughUnlocked.x, 3.8);
});

test('staircase ramp interpolates ground -> second floor -> rooftop elevation smoothly', () => {
  const ramps = [
    { minX: -2, maxX: 2, minZ: 0, maxZ: 8, axis: 'z' as const, yStart: 0, yEnd: 4.2 },
  ];
  assert.equal(computeFloorElevation({ x: 0, y: 0, z: 0 }, ramps), 0);
  assert.ok(Math.abs(computeFloorElevation({ x: 0, y: 1.5, z: 4 }, ramps) - 2.1) < 0.01);
  assert.ok(Math.abs(computeFloorElevation({ x: 0, y: 3.8, z: 8 }, ramps) - 4.2) < 0.01);
});

test('flashlight battery and stamina step properly', () => {
  const res = stepFlashlightAndStamina(1, true, 10, true, true, 2);
  assert.equal(res.battery, 0);
  assert.equal(res.flashlightOn, false);
  assert.equal(res.stamina, 0);
});

test('all 10 puzzles validate correctly and advance chapter/unlocks', () => {
  assert.equal(PUZZLES.length, 10);
  assert.equal(validatePuzzleSubmission('teachers_key_cipher', { code: '4172' }), true);
  assert.equal(validatePuzzleSubmission('teachers_key_cipher', { code: '9999' }), false);
  assert.equal(validatePuzzleSubmission('breaker_panel', { switches: [true, false, true, true] }), true);
  assert.equal(validatePuzzleSubmission('breaker_panel', { switches: [true, true, true, true] }), false);
  assert.equal(validatePuzzleSubmission('old_pc_login', { code: 'saeed1421' }), true);
  assert.equal(validatePuzzleSubmission('student_files_order', { order: ['104', '218', '309'] }), true);
  assert.equal(validatePuzzleSubmission('student_files_order', { order: ['309', '218', '104'] }), false);
  assert.equal(validatePuzzleSubmission('torn_document', { order: ['A', 'B', 'C'] }), true);
  assert.equal(validatePuzzleSubmission('archive_final_lock', { code: '00' }), true);

  let p = createInitialProgress();
  p.principalCalled = true;
  p = advanceChapterIfReady(p);
  assert.equal(p.chapter, 2);

  p = applyPuzzleSolved(p, 'teachers_key_cipher');
  assert.equal(p.chapter, 3);
  assert.ok(p.unlockedDoors.includes('door_principal'));

  p = applyPuzzleSolved(p, 'breaker_panel');
  assert.equal(p.powerRestored, true);
  assert.equal(p.chapter, 4);

  p = applyPuzzleSolved(p, 'student_files_order');
  assert.equal(p.chapter, 5);
  assert.ok(p.unlockedDoors.includes('door_main_gate'));
});

test('Entity AI transitions dormant -> patrol -> chase -> search and respects hiding', () => {
  const waypoints = [
    { x: 0, y: 0, z: 0 },
    { x: 10, y: 0, z: 0 },
  ];
  let entity = createInitialEntity();
  entity.position = { x: 0, y: 0, z: 0 };

  // Chapter 1 stays dormant
  const s1 = stepEntityAI(entity, { x: 1, y: 0, z: 0 }, false, 0.8, 1, waypoints, 0.5);
  assert.equal(s1.entity.state, 'dormant');

  // Chapter 2 activates patrol
  const s2 = stepEntityAI(s1.entity, { x: 20, y: 0, z: 0 }, false, 0, 2, waypoints, 0.5);
  assert.equal(s2.entity.state, 'patrol');

  // Sees unhidden player within range -> chase
  const s3 = stepEntityAI(s2.entity, { x: 5, y: 0, z: 0 }, false, 0.5, 3, waypoints, 0.5);
  assert.equal(s3.entity.state, 'chase');
  assert.ok(s3.panic > 0.3);

  // Player hiding at medium distance is safe
  const s4 = stepEntityAI(createInitialEntity(), { x: 6, y: 0, z: 0 }, true, 0, 3, waypoints, 0.5);
  assert.notEqual(s4.caughtPlayer, true);
});

test('all 4 endings resolve deterministically and save/load roundtrips cleanly', () => {
  let p = createInitialProgress();
  assert.equal(resolveEnding(p, 'exit'), 'exit');
  assert.equal(resolveEnding(p, 'caught'), 'last_period');

  p.foundMissingFiles = ['f1', 'f2'];
  p.recordingsHeard = ['r1', 'r2'];
  assert.equal(resolveEnding(p, 'truth'), 'truth');

  p.secretRoomUnlocked = true;
  p.secretClues = ['s1', 's2'];
  assert.equal(resolveEnding(p, 'secret'), 'secret');
  assert.ok(countSecretsFound(p) >= 5);

  const raw = serializeSaveSlot(p, ['exit', 'truth']);
  const loaded = deserializeSaveSlot(raw);
  assert.ok(loaded);
  assert.equal(loaded!.progress.foundMissingFiles.length, 2);
  assert.deepEqual(loaded!.unlockedEndings, ['exit', 'truth']);
  assert.equal(deserializeSaveSlot('{broken'), null);
});

test('every requested school zone category exists', () => {
  const ground = ZONES.filter((z) => z.category === 'ground');
  const second = ZONES.filter((z) => z.category === 'second');
  const outdoor = ZONES.filter((z) => z.category === 'outdoor');
  const secret = ZONES.filter((z) => z.category === 'secret');
  assert.ok(ground.length >= 18);
  assert.ok(second.length >= 10);
  assert.ok(outdoor.length >= 10);
  assert.ok(secret.length >= 5);
});

test('hasLineOfSight respects solid walls, glass windows, and door open states', () => {
  const colliders = [
    { minX: 13.8, maxX: 14.2, minY: 0, maxY: 3.8, minZ: 10, maxZ: 12.8 },
    { minX: 13.8, maxX: 14.2, minY: 0, maxY: 2.6, minZ: 12.8, maxZ: 14.8, doorId: 'door_classroom_1' },
    { minX: 23.8, maxX: 24.2, minY: 0, maxY: 3.8, minZ: 10, maxZ: 14, transparentSight: true },
  ];

  // Blocked by solid wall
  assert.equal(
    hasLineOfSight({ x: 11.6, y: 0, z: 11.4 }, { x: 18, y: 0, z: 11.4 }, colliders, new Set()),
    false,
  );

  // Blocked by closed door, clear when door is open
  assert.equal(
    hasLineOfSight({ x: 11.6, y: 0, z: 13.8 }, { x: 18, y: 0, z: 13.8 }, colliders, new Set()),
    false,
  );
  assert.equal(
    hasLineOfSight({ x: 11.6, y: 0, z: 13.8 }, { x: 18, y: 0, z: 13.8 }, colliders, new Set(['door_classroom_1'])),
    true,
  );

  // Glass window collider allows sight
  assert.equal(
    hasLineOfSight({ x: 20, y: 0, z: 12 }, { x: 27, y: 0, z: 12 }, colliders, new Set()),
    true,
  );
});

test('Entity AI respects wall collisions, cannot catch through solid walls, and navigates via SCHOOL_NAV_NODES', () => {
  const wallColliders = [
    { minX: 13.8, maxX: 14.2, minY: 0, maxY: 3.8, minZ: -20, maxZ: 12.8 },
    { minX: 13.8, maxX: 14.2, minY: 0, maxY: 2.6, minZ: 12.8, maxZ: 14.8, doorId: 'door_classroom_1' },
    { minX: 13.8, maxX: 14.2, minY: 0, maxY: 3.8, minZ: 14.8, maxZ: 24 },
  ];

  // Entity in corridor (x=13.2, z=8), player directly behind solid wall (x=14.8, z=8)
  let entity = createInitialEntity();
  entity.state = 'patrol';
  entity.position = { x: 13.2, y: 0, z: 8 };
  const res = stepEntityAI(
    entity,
    { x: 14.8, y: 0, z: 8 },
    false,
    0,
    3,
    [{ x: 11.6, y: 0, z: 13.8 }],
    0.5,
    wallColliders,
    new Set(),
  );
  // Wall blocks sight -> entity stays in patrol, does not jump into chase or catch player
  assert.equal(res.entity.state, 'patrol');
  assert.equal(res.caughtPlayer, false);
  // Wall collision keeps entity on corridor side (x <= 13.8 - 0.34)
  assert.ok(res.entity.position.x <= 13.5, `entity tunneled near wall: x=${res.entity.position.x}`);

  // Pathfinding routes from corridor (g_e_mid) into Classroom 2-A (r_c2a) via g_se when door_classroom_1 is open
  const nextHop = findNextNavTarget(
    { x: 11.6, y: 0, z: 3.0 },
    { x: 17.5, y: 0, z: 13.8 },
    new Set(['door_classroom_1']),
    wallColliders,
  );
  assert.ok(Math.abs(nextHop.x - 11.6) < 0.2 && Math.abs(nextHop.z - 13.8) < 0.2, `expected hop g_se, got ${JSON.stringify(nextHop)}`);

  // Verify every nav node neighbor resolves to a valid node
  const ids = new Set(SCHOOL_NAV_NODES.map((n) => n.id));
  for (const node of SCHOOL_NAV_NODES) {
    for (const nb of node.neighbors) {
      assert.ok(ids.has(nb), `missing nav neighbor ${nb} referenced by ${node.id}`);
    }
  }
});

test('no puzzle hint leaks its solution code, sequence, or switch combination', () => {
  for (const puzzle of PUZZLES) {
    const ar = puzzle.hint.ar.toLowerCase();
    const en = puzzle.hint.en.toLowerCase();
    if (puzzle.solutionCode) {
      const code = puzzle.solutionCode.toLowerCase();
      assert.equal(ar.includes(code), false, `Arabic hint leaks code for ${puzzle.id}`);
      assert.equal(en.includes(code), false, `English hint leaks code for ${puzzle.id}`);
    }
    if (puzzle.solutionOrder) {
      const joined = puzzle.solutionOrder.join('').toLowerCase();
      assert.equal(ar.includes(joined), false, `Arabic hint leaks order for ${puzzle.id}`);
      assert.equal(en.includes(joined), false, `English hint leaks order for ${puzzle.id}`);
      for (const part of puzzle.solutionOrder) {
        if (part.length >= 2) {
          assert.equal(ar.includes(part.toLowerCase()), false, `Arabic hint leaks token ${part} for ${puzzle.id}`);
          assert.equal(en.includes(part.toLowerCase()), false, `English hint leaks token ${part} for ${puzzle.id}`);
        }
      }
    }
    assert.equal(en.includes('on · off'), false, `English hint leaks switches for ${puzzle.id}`);
    assert.equal(ar.includes('تشغيل · إيقاف'), false, `Arabic hint leaks switches for ${puzzle.id}`);
  }
});
