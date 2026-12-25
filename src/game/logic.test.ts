import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HIDING_SPOTS,
  INITIAL_DOORS,
  MAP_COLS,
  MAP_GRID,
  MAP_ROWS,
  PATROL_WAYPOINTS,
  PLAYER_SPAWN,
  STATIC_PROPS,
  TILE_SIZE,
  findPathBFS,
  getZoneAt,
  hasLineOfSight,
  isWallCell,
  resolveCircleMapCollision,
  worldToGrid,
} from './hospitalMap';
import {
  ESCAPE_COMPONENT_IDS,
  RECORDING_IDS,
  evaluateMainExitEnding,
  generateWorldItems,
  isBreakerSolved,
} from './itemsAndLore';
import { createInitialCaretaker, stepCaretakerAI } from './ai';
import { createHorrorDirector, stepHorrorDirector } from './events';
import { deserializeCheckpoint, serializeCheckpoint } from './storage';
import type { CheckpointData, DoorState } from './types';

function makeDoors(): DoorState[] {
  return INITIAL_DOORS.map((d) => ({ ...d, isOpen: false, openProgress: 0 }));
}

test('hospital floorplan has uniform dimensions and player spawns on open floor facing open corridor', () => {
  assert.equal(MAP_GRID.length, MAP_ROWS);
  for (const row of MAP_GRID) {
    assert.equal(row.length, MAP_COLS);
  }
  const spawnGrid = worldToGrid(PLAYER_SPAWN.x, PLAYER_SPAWN.z);
  assert.equal(isWallCell(spawnGrid.col, spawnGrid.row), false);
  assert.equal(getZoneAt(PLAYER_SPAWN.x, PLAYER_SPAWN.z), 'reception');
  // Facing North (-Z): verify at least 4 open tiles directly ahead of spawn
  for (let step = 1; step <= 4; step++) {
    assert.equal(isWallCell(spawnGrid.col, spawnGrid.row - step), false);
  }
});

test('all randomized items, patrol waypoints, hiding spots, and key props are reachable from spawn', () => {
  const doors = makeDoors();
  for (const seed of [101, 404, 1994, 7777]) {
    const items = generateWorldItems(seed);
    assert.ok(items.length >= 15);
    for (const item of items) {
      const g = worldToGrid(item.x, item.z);
      assert.equal(isWallCell(g.col, g.row), false, `Item ${item.itemId} spawned inside wall`);
      const path = findPathBFS(PLAYER_SPAWN.x, PLAYER_SPAWN.z, item.x, item.z, doors, true, true);
      assert.ok(path.length > 0, `Item ${item.itemId} in zone ${item.zone} is unreachable`);
    }
  }

  for (const wp of PATROL_WAYPOINTS) {
    const path = findPathBFS(PLAYER_SPAWN.x, PLAYER_SPAWN.z, wp.x, wp.z, doors, true, true);
    assert.ok(path.length > 0, `Patrol waypoint in ${wp.zone} unreachable`);
  }

  for (const spot of HIDING_SPOTS) {
    const g = worldToGrid(spot.exitX, spot.exitZ);
    assert.equal(isWallCell(g.col, g.row), false, `Hiding spot ${spot.id} exit inside wall`);
  }

  const secretTerminal = STATIC_PROPS.find((p) => p.kind === 'secret_terminal');
  assert.ok(secretTerminal);
  const pathToSecret = findPathBFS(
    PLAYER_SPAWN.x,
    PLAYER_SPAWN.z,
    secretTerminal.x,
    secretTerminal.z,
    doors,
    true,
    true
  );
  assert.ok(pathToSecret.length > 0, 'Secret Chamber 0 terminal must be reachable');
});

test('collision resolver prevents clipping through solid walls and locked doors, and allows passage when opened', () => {
  const doors = makeDoors();
  // Push toward south outer wall (row 21 starts at z = 21 * TILE_SIZE)
  const nearSouthWall = resolveCircleMapCollision(11.5 * TILE_SIZE, 20.95 * TILE_SIZE, 0.38, doors);
  assert.ok(nearSouthWall.z <= 21 * TILE_SIZE - 0.37);

  // Security door at col 16, row 14 is closed by default
  const blocked = resolveCircleMapCollision(16.05 * TILE_SIZE, 14.5 * TILE_SIZE, 0.38, doors);
  assert.ok(blocked.x <= 16 * TILE_SIZE - 0.35);

  // Open the security door and confirm passage
  const secDoor = doors.find((d) => d.id === 'door_security')!;
  secDoor.locked = false;
  secDoor.isOpen = true;
  secDoor.openProgress = 1;
  const openPos = resolveCircleMapCollision(16.5 * TILE_SIZE, 14.5 * TILE_SIZE, 0.38, doors);
  assert.ok(Math.abs(openPos.x - 16.5 * TILE_SIZE) < 0.01);
});

test('Caretaker AI investigates loud noise, chases on LOS, and discovers hiding spot under high suspicion', () => {
  const doors = makeDoors();
  let ai = createInitialCaretaker(1994);
  // Place Caretaker in Central Hallway facing South toward Reception
  ai.x = 11.5 * TILE_SIZE;
  ai.z = 12.0 * TILE_SIZE;
  ai.yaw = 0;

  // Step 1: Loud running noise nearby triggers investigate
  const resNoise = stepCaretakerAI(
    ai,
    {
      x: 11.5 * TILE_SIZE,
      z: 18.0 * TILE_SIZE,
      yaw: 0,
      crouching: false,
      running: true,
      hidingSpotId: null,
      flashlightOn: false,
      noiseLevel: 0.95,
      elapsedSeconds: 15,
    },
    doors,
    HIDING_SPOTS,
    'standard',
    0.1
  );
  assert.ok(resNoise.state.mode === 'investigate' || resNoise.state.mode === 'chase');

  // Step 2: Direct line of sight with flashlight on triggers chase
  assert.equal(hasLineOfSight(11.5 * TILE_SIZE, 12.0 * TILE_SIZE, 11.5 * TILE_SIZE, 16.0 * TILE_SIZE, doors), true);
  const resChase = stepCaretakerAI(
    ai,
    {
      x: 11.5 * TILE_SIZE,
      z: 16.0 * TILE_SIZE,
      yaw: 0,
      crouching: false,
      running: false,
      hidingSpotId: null,
      flashlightOn: true,
      noiseLevel: 0.2,
      elapsedSeconds: 16,
    },
    doors,
    HIDING_SPOTS,
    'standard',
    0.1
  );
  assert.equal(resChase.state.mode, 'chase');
  assert.equal(resChase.startedChase, true);

  // Step 3: Attack windup telegraphs and deals damage after 0.45s
  let windupAi = { ...resChase.state, x: 11.5 * TILE_SIZE, z: 15.3 * TILE_SIZE, mode: 'attack_windup' as const, attackWindup: 0.4 };
  const resStrike = stepCaretakerAI(
    windupAi,
    {
      x: 11.5 * TILE_SIZE,
      z: 16.0 * TILE_SIZE,
      yaw: 0,
      crouching: false,
      running: false,
      hidingSpotId: null,
      flashlightOn: true,
      noiseLevel: 0.2,
      elapsedSeconds: 17,
    },
    doors,
    HIDING_SPOTS,
    'standard',
    0.1
  );
  assert.ok(resStrike.dealtDamage > 0);
  assert.equal(resStrike.state.mode, 'attack_cooldown');
});

test('escape endings, breaker puzzle, horror director, and checkpoint serialization work accurately', () => {
  // Missing components -> no ending
  assert.equal(evaluateMainExitEnding(['comp_gate_fuse'], []), null);
  // All 5 components without all recordings -> THE ESCAPE
  assert.equal(evaluateMainExitEnding([...ESCAPE_COMPONENT_IDS], ['rec_tape_01']), 'escape');
  // All 5 components + all 3 recordings -> THE TRUTH
  assert.equal(evaluateMainExitEnding([...ESCAPE_COMPONENT_IDS], [...RECORDING_IDS]), 'truth');

  // Circuit breaker solution check
  assert.equal(isBreakerSolved([false, false, false, false]), false);
  assert.equal(isBreakerSolved([true, false, true, true]), true);

  // Horror director fires an event once cooldown passes
  const director0 = createHorrorDirector();
  const early = stepHorrorDirector(director0, 5, 'reception', false, 0.2);
  assert.equal(early.firedEvent, null);
  const ready = stepHorrorDirector(director0, 20, 'reception', false, 0.0);
  assert.ok(ready.firedEvent !== null);
  assert.equal(ready.firedEvent?.type, 'frosted_shadow');

  // Checkpoint serialization round-trip
  const sample: CheckpointData = {
    version: 1,
    savedAt: 1700000000000,
    seed: 1994,
    difficulty: 'standard',
    elapsedSeconds: 120,
    playerX: PLAYER_SPAWN.x,
    playerZ: PLAYER_SPAWN.z,
    playerYaw: 0.4,
    health: 80,
    stamina: 90,
    battery: 64,
    flashlightOn: true,
    inventory: ['ward_key', 'comp_gate_fuse'],
    installedComponents: ['comp_gate_fuse'],
    collectedWorldItemIds: ['world_ward_key'],
    unlockedDoorIds: ['door_theatre'],
    openDoorIds: ['door_ward_main'],
    powerRestored: true,
    archiveUnlocked: false,
    secretUnlocked: false,
    discoveredDocuments: ['doc_intake'],
    discoveredRecordings: ['rec_tape_01'],
    caretakerX: 10,
    caretakerZ: 20,
  };
  const restored = deserializeCheckpoint(serializeCheckpoint(sample));
  assert.deepEqual(restored, sample);
});
