import type {
  CctvCameraDef,
  DoorDef,
  DoorState,
  FloorMaterial,
  HidingSpotDef,
  PropDef,
  ZoneId,
} from './types';

export const TILE_SIZE = 2.5;
export const WALL_HEIGHT = 3.4;
export const MAP_COLS = 26;
export const MAP_ROWS = 22;

/**
 * 26 x 22 Hospital Floorplan Grid
 * '#' = Solid structural wall
 * '.' = Reception (tile)
 * 'W' = Patient Ward (tile)
 * 'O' = Operating Theatre (tile)
 * 'S' = Security Room (carpet)
 * 'B' = Basement Maintenance Tunnels (concrete / metal grate)
 * 'A' = Underground Archive (concrete)
 * 'X' = Secret Chamber 0 (metal)
 *
 * Every corridor is >= 2 tiles wide (5.0m) with clear doorways framed by solid wall jambs.
 * Row 0 is North (-Z), Row 21 is South (+Z). Col 0 is West (-X), Col 25 is East (+X).
 */
export const MAP_GRID: readonly string[] = [
  '##########################', // 0
  '#XXXXXX#AAAAAAAA#BBBBBBBB#', // 1  Secret Chamber (1-6), Archive (8-15), Basement N (17-24)
  '#XXXXXX#AAAAAAAA#BBBBBBBB#', // 2
  '#XXXXXXAAAAAAAAA#BBBBBBBB#', // 3  Secret sliding panel at col 7, row 3
  '#XXXXXX#AAAAAAAA#BBBBBBBB#', // 4
  '###########AA####BB#######', // 5  Archive blast door at col 11-12, Basement tunnel col 17-18
  '#OOOOOO#AAAAAAAA#BBBBBBBB#', // 6  Operating Theatre (1-6), Archive Vestibule (8-15), Basement (17-24)
  '#OOOOOO#...AA...#BBBBBBBB#', // 7
  '#OOOOOO#........#BBBBBBBB#', // 8
  '#OOOOOO..........BBBBBBBB#', // 9  Theatre door col 7 row 9; Basement heavy door col 16 row 9
  '#OOOOOO#........#BBBBBBBB#', // 10
  '###WW######..#######BB####', // 11 Ward upper hall col 3-4; Central spine col 11-12; East hall col 20-21
  '#WWWWWW#........#SSSSSSSS#', // 12 Patient Ward (1-6), Central Hall (8-15), Security Room (17-24)
  '#WWWWWW#........#SSSSSSSS#', // 13
  '#WWWWWW..........SSSSSSSS#', // 14 Ward door col 7 row 14; Security door col 16 row 14
  '#WWWWWW#........#SSSSSSSS#', // 15
  '#WWWWWW#........#SSSSSSSS#', // 16
  '#WWWWWW#........##########', // 17
  '#WWWWWW#.................#', // 18 Reception Lobby & East Wing
  '#WWWWWW#.................#', // 19
  '#WWWWWW#.................#', // 20 South wall has Main Exit Double Doors at col 11-12, row 21
  '##########################', // 21
];

export function gridToWorld(col: number, row: number): { x: number; z: number } {
  return {
    x: (col + 0.5) * TILE_SIZE,
    z: (row + 0.5) * TILE_SIZE,
  };
}

export function worldToGrid(x: number, z: number): { col: number; row: number } {
  return {
    col: Math.floor(x / TILE_SIZE),
    row: Math.floor(z / TILE_SIZE),
  };
}

export function getCell(col: number, row: number): string {
  if (row < 0 || row >= MAP_ROWS || col < 0 || col >= MAP_COLS) return '#';
  return MAP_GRID[row][col];
}

export function isWallCell(col: number, row: number): boolean {
  return getCell(col, row) === '#';
}

export function getZoneAt(x: number, z: number): ZoneId {
  const { col, row } = worldToGrid(x, z);
  const ch = getCell(col, row);
  switch (ch) {
    case 'W':
      return 'ward';
    case 'O':
      return 'theatre';
    case 'S':
      return 'security';
    case 'B':
      return 'basement';
    case 'A':
      return 'archive';
    case 'X':
      return 'secret';
    default:
      return 'reception';
  }
}

export const ZONE_NAMES: Record<ZoneId, string> = {
  reception: 'Reception Lobby',
  ward: 'Patient Ward B',
  theatre: 'Operating Theatre',
  security: 'Security Control',
  basement: 'Basement Tunnels',
  archive: 'Underground Archive',
  secret: 'Observation Chamber 0',
};

export function getFloorMaterialAt(x: number, z: number): FloorMaterial {
  const zone = getZoneAt(x, z);
  switch (zone) {
    case 'security':
      return 'carpet';
    case 'basement':
      return Math.floor(x / TILE_SIZE) % 3 === 0 ? 'metal' : 'concrete';
    case 'archive':
      return 'concrete';
    case 'secret':
      return 'metal';
    default:
      return 'tile';
  }
}

// Player spawns in Reception Lobby facing North (-Z) straight down the wide Central Hallway
// with the Reception Desk immediately ahead-right, frosted glass ahead-left, and Exit Console nearby.
export const PLAYER_SPAWN = {
  x: 11.5 * TILE_SIZE,
  z: 18.8 * TILE_SIZE,
  yaw: 0, // facing North (-Z) into the open Reception & Central Corridor
};

// Caretaker starts patrolling far North-West / Basement so player survives opening seconds safely
export const CARETAKER_SPAWN = {
  x: 3.5 * TILE_SIZE,
  z: 8.0 * TILE_SIZE,
};

export const INITIAL_DOORS: DoorDef[] = [
  {
    id: 'door_ward_main',
    label: 'Patient Ward Door',
    gridX: 7,
    gridZ: 14,
    orientation: 'ew',
    locked: false,
    zone: 'ward',
  },
  {
    id: 'door_theatre',
    label: 'Operating Theatre Door',
    gridX: 7,
    gridZ: 9,
    orientation: 'ew',
    locked: true,
    requiredItemId: 'ward_key',
    zone: 'theatre',
  },
  {
    id: 'door_security',
    label: 'Security Control Door',
    gridX: 16,
    gridZ: 14,
    orientation: 'ew',
    locked: true,
    requiredItemId: 'security_pass',
    zone: 'security',
  },
  {
    id: 'door_basement',
    label: 'Basement Maintenance Gate',
    gridX: 16,
    gridZ: 9,
    orientation: 'ew',
    locked: false,
    zone: 'basement',
  },
  {
    id: 'door_archive',
    label: 'Underground Archive Blast Door',
    gridX: 11,
    gridZ: 5,
    orientation: 'ns',
    locked: true,
    requiresPower: true,
    requiresSecurityUnlock: true,
    zone: 'archive',
  },
  {
    id: 'door_archive_east',
    label: 'Archive Blast Door (East Leaf)',
    gridX: 12,
    gridZ: 5,
    orientation: 'ns',
    locked: true,
    requiresPower: true,
    requiresSecurityUnlock: true,
    zone: 'archive',
  },
  {
    id: 'door_secret',
    label: 'Hidden Observation Panel',
    gridX: 7,
    gridZ: 3,
    orientation: 'ew',
    locked: true,
    isSecret: true,
    zone: 'secret',
  },
  {
    id: 'door_main_exit',
    label: 'Main Hospital Exit',
    gridX: 11,
    gridZ: 21,
    orientation: 'ns',
    locked: true,
    isExit: true,
    zone: 'reception',
  },
];

export const HIDING_SPOTS: HidingSpotDef[] = [
  {
    id: 'hide_reception_locker',
    label: 'Storage Locker',
    kind: 'locker',
    x: 23.8 * TILE_SIZE,
    z: 18.6 * TILE_SIZE,
    facingYaw: Math.PI / 2,
    exitX: 22.8 * TILE_SIZE,
    exitZ: 18.6 * TILE_SIZE,
    zone: 'reception',
  },
  {
    id: 'hide_ward_locker_1',
    label: 'Ward Locker 101',
    kind: 'locker',
    x: 1.45 * TILE_SIZE,
    z: 13.5 * TILE_SIZE,
    facingYaw: -Math.PI / 2,
    exitX: 2.3 * TILE_SIZE,
    exitZ: 13.5 * TILE_SIZE,
    zone: 'ward',
  },
  {
    id: 'hide_ward_bed_2',
    label: 'Under Ward Bed',
    kind: 'bed',
    x: 1.8 * TILE_SIZE,
    z: 18.5 * TILE_SIZE,
    facingYaw: -Math.PI / 2,
    exitX: 2.9 * TILE_SIZE,
    exitZ: 18.5 * TILE_SIZE,
    zone: 'ward',
  },
  {
    id: 'hide_theatre_locker',
    label: 'Scrubs Cabinet',
    kind: 'locker',
    x: 1.45 * TILE_SIZE,
    z: 7.0 * TILE_SIZE,
    facingYaw: -Math.PI / 2,
    exitX: 2.3 * TILE_SIZE,
    exitZ: 7.0 * TILE_SIZE,
    zone: 'theatre',
  },
  {
    id: 'hide_basement_locker',
    label: 'Maintenance Locker',
    kind: 'locker',
    x: 23.8 * TILE_SIZE,
    z: 7.2 * TILE_SIZE,
    facingYaw: Math.PI / 2,
    exitX: 22.8 * TILE_SIZE,
    exitZ: 7.2 * TILE_SIZE,
    zone: 'basement',
  },
  {
    id: 'hide_archive_locker',
    label: 'Archive Supply Locker',
    kind: 'locker',
    x: 15.1 * TILE_SIZE,
    z: 1.8 * TILE_SIZE,
    facingYaw: Math.PI / 2,
    exitX: 14.1 * TILE_SIZE,
    exitZ: 1.8 * TILE_SIZE,
    zone: 'archive',
  },
];

export const STATIC_PROPS: PropDef[] = [
  // Reception
  {
    id: 'prop_reception_desk',
    kind: 'reception_desk',
    x: 13.0 * TILE_SIZE,
    z: 16.2 * TILE_SIZE,
    rotationY: -0.18,
    zone: 'reception',
  },
  {
    id: 'prop_exit_console',
    kind: 'exit_console',
    x: 10.2 * TILE_SIZE,
    z: 20.1 * TILE_SIZE,
    rotationY: 0,
    zone: 'reception',
    label: 'Main Exit Lockdown Console',
  },
  {
    id: 'prop_reception_frosted',
    kind: 'frosted_glass',
    x: 9.1 * TILE_SIZE,
    z: 15.6 * TILE_SIZE,
    rotationY: Math.PI / 2,
    zone: 'reception',
  },
  {
    id: 'prop_reception_intercom',
    kind: 'intercom',
    x: 13.0 * TILE_SIZE,
    z: 16.2 * TILE_SIZE,
    rotationY: -0.18,
    zone: 'reception',
  },
  {
    id: 'prop_reception_gurney',
    kind: 'gurney',
    x: 9.4 * TILE_SIZE,
    z: 13.4 * TILE_SIZE,
    rotationY: 0.32,
    zone: 'reception',
  },
  {
    id: 'prop_reception_chair_1',
    kind: 'chair',
    x: 14.8 * TILE_SIZE,
    z: 13.6 * TILE_SIZE,
    rotationY: -0.6,
    zone: 'reception',
  },
  {
    id: 'prop_reception_chair_2',
    kind: 'chair',
    x: 18.8 * TILE_SIZE,
    z: 19.6 * TILE_SIZE,
    rotationY: -0.35,
    zone: 'reception',
  },
  // Patient Ward
  {
    id: 'prop_ward_bed_1',
    kind: 'bed',
    x: 2.2 * TILE_SIZE,
    z: 15.5 * TILE_SIZE,
    rotationY: Math.PI / 2,
    zone: 'ward',
  },
  {
    id: 'prop_ward_bed_2',
    kind: 'bed',
    x: 2.2 * TILE_SIZE,
    z: 18.5 * TILE_SIZE,
    rotationY: Math.PI / 2,
    zone: 'ward',
  },
  {
    id: 'prop_ward_iv_1',
    kind: 'iv_stand',
    x: 3.1 * TILE_SIZE,
    z: 16.2 * TILE_SIZE,
    rotationY: 0.5,
    zone: 'ward',
  },
  {
    id: 'prop_ward_wheelchair',
    kind: 'wheelchair',
    x: 5.1 * TILE_SIZE,
    z: 13.0 * TILE_SIZE,
    rotationY: 0.6,
    zone: 'ward',
  },
  {
    id: 'prop_ward_gurney',
    kind: 'gurney',
    x: 5.5 * TILE_SIZE,
    z: 18.8 * TILE_SIZE,
    rotationY: 0.15,
    zone: 'ward',
  },
  // Operating Theatre
  {
    id: 'prop_op_table',
    kind: 'operating_table',
    x: 3.8 * TILE_SIZE,
    z: 8.2 * TILE_SIZE,
    rotationY: 0,
    zone: 'theatre',
  },
  {
    id: 'prop_op_lamp',
    kind: 'surgical_lamp',
    x: 3.8 * TILE_SIZE,
    z: 8.2 * TILE_SIZE,
    rotationY: 0.4,
    zone: 'theatre',
  },
  {
    id: 'prop_op_frosted',
    kind: 'frosted_glass',
    x: 6.2 * TILE_SIZE,
    z: 7.2 * TILE_SIZE,
    rotationY: Math.PI / 2,
    zone: 'theatre',
  },
  {
    id: 'prop_op_iv',
    kind: 'iv_stand',
    x: 4.8 * TILE_SIZE,
    z: 7.5 * TILE_SIZE,
    rotationY: 0,
    zone: 'theatre',
  },
  // Security Room
  {
    id: 'prop_security_console',
    kind: 'security_console',
    x: 22.8 * TILE_SIZE,
    z: 14.0 * TILE_SIZE,
    rotationY: -Math.PI / 2,
    zone: 'security',
    label: 'CCTV Surveillance Terminal',
  },
  {
    id: 'prop_sec_cabinet',
    kind: 'filing_cabinet',
    x: 18.5 * TILE_SIZE,
    z: 12.6 * TILE_SIZE,
    rotationY: 0,
    zone: 'security',
  },
  // Basement
  {
    id: 'prop_breaker_panel',
    kind: 'breaker_panel',
    x: 23.9 * TILE_SIZE,
    z: 2.8 * TILE_SIZE,
    rotationY: -Math.PI / 2,
    zone: 'basement',
    label: 'Main Circuit Breaker Panel',
  },
  {
    id: 'prop_basement_elevator',
    kind: 'elevator',
    x: 20.5 * TILE_SIZE,
    z: 1.5 * TILE_SIZE,
    rotationY: 0,
    zone: 'basement',
  },
  {
    id: 'prop_basement_crate_1',
    kind: 'crate',
    x: 18.0 * TILE_SIZE,
    z: 2.2 * TILE_SIZE,
    rotationY: 0.2,
    zone: 'basement',
  },
  {
    id: 'prop_basement_crate_2',
    kind: 'crate',
    x: 23.4 * TILE_SIZE,
    z: 9.8 * TILE_SIZE,
    rotationY: -0.35,
    zone: 'basement',
  },
  // Underground Archive
  {
    id: 'prop_archive_cab_1',
    kind: 'filing_cabinet',
    x: 9.2 * TILE_SIZE,
    z: 1.8 * TILE_SIZE,
    rotationY: 0,
    zone: 'archive',
  },
  {
    id: 'prop_archive_cab_2',
    kind: 'filing_cabinet',
    x: 11.2 * TILE_SIZE,
    z: 1.8 * TILE_SIZE,
    rotationY: 0,
    zone: 'archive',
  },
  {
    id: 'prop_archive_cab_3',
    kind: 'filing_cabinet',
    x: 13.2 * TILE_SIZE,
    z: 1.8 * TILE_SIZE,
    rotationY: 0,
    zone: 'archive',
  },
  // Secret Chamber 0
  {
    id: 'prop_secret_terminal',
    kind: 'secret_terminal',
    x: 2.6 * TILE_SIZE,
    z: 2.8 * TILE_SIZE,
    rotationY: Math.PI / 2,
    zone: 'secret',
    label: 'Observation Chamber 0 Terminal',
  },
];

export const CCTV_CAMERAS: CctvCameraDef[] = [
  {
    id: 'cam_01',
    code: 'CAM 01',
    label: 'RECEPTION LOBBY',
    zone: 'reception',
    x: 15.2 * TILE_SIZE,
    y: 3.05,
    z: 19.6 * TILE_SIZE,
    lookX: 11.5 * TILE_SIZE,
    lookY: 1.1,
    lookZ: 15.0 * TILE_SIZE,
  },
  {
    id: 'cam_02',
    code: 'CAM 02',
    label: 'PATIENT WARD B',
    zone: 'ward',
    x: 6.2 * TILE_SIZE,
    y: 3.05,
    z: 12.6 * TILE_SIZE,
    lookX: 3.0 * TILE_SIZE,
    lookY: 1.1,
    lookZ: 17.5 * TILE_SIZE,
  },
  {
    id: 'cam_03',
    code: 'CAM 03',
    label: 'OPERATING THEATRE',
    zone: 'theatre',
    x: 6.2 * TILE_SIZE,
    y: 3.05,
    z: 6.6 * TILE_SIZE,
    lookX: 3.4 * TILE_SIZE,
    lookY: 1.0,
    lookZ: 8.8 * TILE_SIZE,
  },
  {
    id: 'cam_04',
    code: 'CAM 04',
    label: 'BASEMENT TUNNELS',
    zone: 'basement',
    x: 17.6 * TILE_SIZE,
    y: 3.05,
    z: 9.8 * TILE_SIZE,
    lookX: 21.8 * TILE_SIZE,
    lookY: 1.2,
    lookZ: 3.0 * TILE_SIZE,
  },
  {
    id: 'cam_05',
    code: 'CAM 05',
    label: 'ARCHIVE CORRIDOR',
    zone: 'archive',
    x: 8.8 * TILE_SIZE,
    y: 3.05,
    z: 4.3 * TILE_SIZE,
    lookX: 13.0 * TILE_SIZE,
    lookY: 1.2,
    lookZ: 2.0 * TILE_SIZE,
  },
];

export const PATROL_WAYPOINTS: Array<{ x: number; z: number; zone: ZoneId }> = [
  { x: 11.5 * TILE_SIZE, z: 14.5 * TILE_SIZE, zone: 'reception' },
  { x: 11.5 * TILE_SIZE, z: 9.2 * TILE_SIZE, zone: 'reception' },
  { x: 4.5 * TILE_SIZE, z: 14.5 * TILE_SIZE, zone: 'ward' },
  { x: 4.2 * TILE_SIZE, z: 17.5 * TILE_SIZE, zone: 'ward' },
  { x: 4.2 * TILE_SIZE, z: 9.0 * TILE_SIZE, zone: 'theatre' },
  { x: 19.5 * TILE_SIZE, z: 9.0 * TILE_SIZE, zone: 'basement' },
  { x: 20.5 * TILE_SIZE, z: 3.5 * TILE_SIZE, zone: 'basement' },
  { x: 19.5 * TILE_SIZE, z: 14.5 * TILE_SIZE, zone: 'security' },
  { x: 17.0 * TILE_SIZE, z: 19.0 * TILE_SIZE, zone: 'reception' },
  { x: 11.8 * TILE_SIZE, z: 3.0 * TILE_SIZE, zone: 'archive' },
];

export const WHEELCHAIR_SPOTS: Array<{ x: number; z: number; rotY: number }> = [
  { x: 5.1 * TILE_SIZE, z: 13.0 * TILE_SIZE, rotY: 0.6 },
  { x: 9.6 * TILE_SIZE, z: 12.6 * TILE_SIZE, rotY: -0.9 },
  { x: 13.4 * TILE_SIZE, z: 8.6 * TILE_SIZE, rotY: 2.3 },
  { x: 4.4 * TILE_SIZE, z: 16.5 * TILE_SIZE, rotY: 1.2 },
];

export function isBlockedByDoor(
  col: number,
  row: number,
  doors: ReadonlyArray<DoorState>,
  ignoreUnlockedDoors = false
): boolean {
  for (const d of doors) {
    if (d.gridX === col && d.gridZ === row) {
      if (d.isExit) return true; // Exit door triggers escape rather than walking off-map
      if (d.openProgress > 0.65) return false;
      if (ignoreUnlockedDoors && !d.locked) return false;
      return true;
    }
  }
  return false;
}

/**
 * Pure circle-vs-tile-grid collision resolver with smooth wall sliding.
 */
export function resolveCircleMapCollision(
  x: number,
  z: number,
  radius: number,
  doors: ReadonlyArray<DoorState>,
  ignoreUnlockedDoors = false
): { x: number; z: number } {
  let outX = x;
  let outZ = z;

  const minCol = Math.floor((outX - radius) / TILE_SIZE) - 1;
  const maxCol = Math.floor((outX + radius) / TILE_SIZE) + 1;
  const minRow = Math.floor((outZ - radius) / TILE_SIZE) - 1;
  const maxRow = Math.floor((outZ + radius) / TILE_SIZE) + 1;

  for (let row = minRow; row <= maxRow; row++) {
    for (let col = minCol; col <= maxCol; col++) {
      const solid =
        isWallCell(col, row) || isBlockedByDoor(col, row, doors, ignoreUnlockedDoors);
      if (!solid) continue;

      const boxMinX = col * TILE_SIZE;
      const boxMaxX = (col + 1) * TILE_SIZE;
      const boxMinZ = row * TILE_SIZE;
      const boxMaxZ = (row + 1) * TILE_SIZE;

      const closestX = Math.max(boxMinX, Math.min(outX, boxMaxX));
      const closestZ = Math.max(boxMinZ, Math.min(outZ, boxMaxZ));

      const dx = outX - closestX;
      const dz = outZ - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = radius - dist;
          outX += (dx / dist) * push;
          outZ += (dz / dist) * push;
        } else {
          // Center inside tile — push out along shallowest axis
          const penLeft = Math.abs(outX - boxMinX);
          const penRight = Math.abs(boxMaxX - outX);
          const penTop = Math.abs(outZ - boxMinZ);
          const penBottom = Math.abs(boxMaxZ - outZ);
          const minPen = Math.min(penLeft, penRight, penTop, penBottom);
          if (minPen === penLeft) outX = boxMinX - radius;
          else if (minPen === penRight) outX = boxMaxX + radius;
          else if (minPen === penTop) outZ = boxMinZ - radius;
          else outZ = boxMaxZ + radius;
        }
      }
    }
  }

  return { x: outX, z: outZ };
}

/**
 * Ray-marching Line-of-Sight check across the 2D tile grid.
 */
export function hasLineOfSight(
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  doors: ReadonlyArray<DoorState>
): boolean {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.05) return true;

  const steps = Math.ceil(dist / 0.35);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const px = x1 + dx * t;
    const pz = z1 + dz * t;
    const { col, row } = worldToGrid(px, pz);
    if (isWallCell(col, row) || isBlockedByDoor(col, row, doors, false)) {
      return false;
    }
  }
  return true;
}

/**
 * Grid BFS pathfinder returning a list of world coordinates from start to goal.
 * Respects locked doors unless `ignoreAllDoors` is true.
 */
export function findPathBFS(
  startX: number,
  startZ: number,
  goalX: number,
  goalZ: number,
  doors: ReadonlyArray<DoorState>,
  ignoreUnlockedDoors = true,
  ignoreAllDoors = false
): Array<{ x: number; z: number }> {
  const start = worldToGrid(startX, startZ);
  const goal = worldToGrid(goalX, goalZ);

  if (start.col === goal.col && start.row === goal.row) {
    return [{ x: goalX, z: goalZ }];
  }

  const key = (c: number, r: number) => `${c},${r}`;
  const queue: Array<{ col: number; row: number }> = [start];
  const visited = new Set<string>([key(start.col, start.row)]);
  const parent = new Map<string, { col: number; row: number }>();

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  let found = false;
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur.col === goal.col && cur.row === goal.row) {
      found = true;
      break;
    }
    for (const [dc, dr] of dirs) {
      const nc = cur.col + dc;
      const nr = cur.row + dr;
      if (nc < 0 || nc >= MAP_COLS || nr < 0 || nr >= MAP_ROWS) continue;
      const k = key(nc, nr);
      if (visited.has(k)) continue;
      if (isWallCell(nc, nr)) continue;
      if (!ignoreAllDoors && isBlockedByDoor(nc, nr, doors, ignoreUnlockedDoors)) {
        continue;
      }
      visited.add(k);
      parent.set(k, cur);
      queue.push({ col: nc, row: nr });
    }
  }

  if (!found) return [];

  const path: Array<{ x: number; z: number }> = [];
  let cur: { col: number; row: number } | undefined = goal;
  while (cur && !(cur.col === start.col && cur.row === start.row)) {
    path.push(gridToWorld(cur.col, cur.row));
    cur = parent.get(key(cur.col, cur.row));
  }
  path.reverse();
  return path;
}
