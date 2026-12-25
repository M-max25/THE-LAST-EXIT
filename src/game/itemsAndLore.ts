import { TILE_SIZE } from './hospitalMap';
import type { EndingType, GameItemDef, WorldItemInstance, ZoneId } from './types';

export const ESCAPE_COMPONENT_IDS = [
  'comp_gate_fuse',
  'comp_override_card',
  'comp_valve_wheel',
  'comp_battery_pack',
  'comp_master_key',
] as const;

export const RECORDING_IDS = ['rec_tape_01', 'rec_tape_02', 'rec_tape_03'] as const;

export const ITEM_DEFS: Record<string, GameItemDef> = {
  // 5 Escape Components
  comp_gate_fuse: {
    id: 'comp_gate_fuse',
    name: 'Heavy Gate Fuse',
    category: 'component',
    description: 'High-amperage ceramic fuse required to energize the Reception Main Exit lock.',
    accentColor: '#d97706',
  },
  comp_override_card: {
    id: 'comp_override_card',
    name: 'Lockdown Override Card',
    category: 'component',
    description: 'Director-level magnetic strip card for clearing the Main Exit lockdown state.',
    accentColor: '#38bdf8',
  },
  comp_valve_wheel: {
    id: 'comp_valve_wheel',
    name: 'Hydraulic Valve Wheel',
    category: 'component',
    description: 'Cast-iron pressure release wheel that unseals the main exit hydraulic deadbolts.',
    accentColor: '#dc2626',
  },
  comp_battery_pack: {
    id: 'comp_battery_pack',
    name: 'Auxiliary Cell Pack',
    category: 'component',
    description: 'Industrial 24V backup power cell needed to drive the Main Exit motor.',
    accentColor: '#22c55e',
  },
  comp_master_key: {
    id: 'comp_master_key',
    name: 'Master Exit Key',
    category: 'component',
    description: 'Heavy brass skeleton key archived under Ward B. The final seal on the exit.',
    accentColor: '#eab308',
  },

  // Progression Keys & Tools
  ward_key: {
    id: 'ward_key',
    name: 'Surgical Wing Key',
    category: 'key',
    description: 'Stamped steel key labeled "OPERATING THEATRE — AUTHORIZED STAFF ONLY".',
    accentColor: '#cbd5e1',
  },
  security_pass: {
    id: 'security_pass',
    name: 'Security Control Pass',
    category: 'key',
    description: 'Laminated badge granting entry to the East Wing CCTV Surveillance Room.',
    accentColor: '#60a5fa',
  },
  breaker_fuse: {
    id: 'breaker_fuse',
    name: 'Substation Relay Fuse',
    category: 'key',
    description: 'Replacement relay cartridge for the Basement Circuit Breaker Panel.',
    accentColor: '#f97316',
  },
  archive_cipher: {
    id: 'archive_cipher',
    name: 'Observation Panel Key',
    category: 'key',
    description: 'Unmarked iron key hidden inside Dr. Vance’s case files. Opens the secret archive wall.',
    accentColor: '#a855f7',
  },

  // Consumables
  battery_cell: {
    id: 'battery_cell',
    name: 'AA Battery Pack',
    category: 'consumable',
    description: 'Restores +45% flashlight battery charge when used from Inventory.',
    accentColor: '#facc15',
  },
  medical_bandage: {
    id: 'medical_bandage',
    name: 'Sterile Field Bandage',
    category: 'consumable',
    description: 'Stops bleeding and restores +45 Health when used from Inventory.',
    accentColor: '#f87171',
  },

  // Hidden Documents
  doc_intake: {
    id: 'doc_intake',
    name: 'Reception Intake Log — Nov 1994',
    category: 'document',
    description: 'Yellowed admission sheet found near Reception.',
    clueText:
      'SUBJECT 09 ADMITTED UNDER SEALED ORDER. Memory suppression complete. Do not leave the Surgical Wing key unattended in Ward B — Orderly unit responds to loud footsteps and metallic doors.',
    accentColor: '#d6d3d1',
  },
  doc_ward_memo: {
    id: 'doc_ward_memo',
    name: 'Nurse Halvorsen’s Memo',
    category: 'document',
    description: 'Torn notebook page stuffed beneath a ward mattress.',
    clueText:
      'He doesn’t sleep. When the lights stutter, kill your flashlight and slip inside a locker or beneath a bed—just make sure he didn’t see you enter. Check the Operating Theatre for the Security Pass.',
    accentColor: '#d6d3d1',
  },
  doc_basement_schematic: {
    id: 'doc_basement_schematic',
    name: 'Basement Power Schematic',
    category: 'document',
    description: 'Oil-stained maintenance diagram.',
    clueText:
      'Archive Blast Doors require BOTH Basement Breaker power restoration AND manual override from the Security CCTV terminal. Emergency crimson lamps engage whenever voltage drops.',
    accentColor: '#d6d3d1',
  },
  doc_chamber_zero: {
    id: 'doc_chamber_zero',
    name: 'Sealed Directive: Chamber 0',
    category: 'document',
    description: 'Redacted administrative order discovered in the Underground Archive.',
    clueText:
      'Behind the western archive wall lies Observation Chamber 0. If a subject uncovers all three clinical tapes before leaving, they break the conditioning. If they touch the Chamber 0 Reset Terminal, the building cycles again.',
    accentColor: '#f59e0b',
  },

  // 3 Hidden Recordings (Unlocks Ending 2: THE TRUTH)
  rec_tape_01: {
    id: 'rec_tape_01',
    name: 'Audio Tape #01 — "The Caretaker"',
    category: 'recording',
    description: 'Microcassette labeled DR. VANCE / SESSION 14.',
    transcript: [
      '[TAPE HISS — STATIC CRACKLE]',
      'Dr. Vance: "The facility closed six years ago, yet Orderly #04 never left his post."',
      'Dr. Vance: "His frame elongated after the isolation trials. He listens to the halls... and resets anyone who wakes up inside Reception."',
    ],
    accentColor: '#ef4444',
  },
  rec_tape_02: {
    id: 'rec_tape_02',
    name: 'Audio Tape #02 — "Subject 09"',
    category: 'recording',
    description: 'Microcassette recovered from surgical storage.',
    transcript: [
      '[DISTANT METAL SCRAPING]',
      'Dr. Vance: "If you are listening to this, check your own wrist tag. You were never a trespasser."',
      'Dr. Vance: "You are Subject 09. Every time you fail to leave Blackwood, they wipe your memory and lay you back on the Reception floor."',
    ],
    accentColor: '#ef4444',
  },
  rec_tape_03: {
    id: 'rec_tape_03',
    name: 'Audio Tape #03 — "The Architecture"',
    category: 'recording',
    description: 'Final cracked cassette buried in the Underground Archive.',
    transcript: [
      '[FLUORESCENT HUM — SLOW FOOTSTEPS]',
      'Dr. Vance: "The corridors shift because the building tests who can endure the dark without becoming like him."',
      'Dr. Vance: "Take all three tapes past the Main Exit. Expose Blackwood Institute before the doors lock again."',
    ],
    accentColor: '#ef4444',
  },
};

/**
 * Simple deterministic PRNG (Mulberry32) so randomized item spawns are reproducible per seed.
 */
export function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface SpawnAnchor {
  x: number;
  y: number;
  z: number;
  zone: ZoneId;
}

const ANCHOR_POOLS: Record<string, SpawnAnchor[]> = {
  // Always reachable from Reception/Ward without locked doors
  ward_key: [
    { x: 4.5 * TILE_SIZE, y: 0.78, z: 16.0 * TILE_SIZE, zone: 'ward' },
    { x: 2.8 * TILE_SIZE, y: 0.78, z: 13.0 * TILE_SIZE, zone: 'ward' },
    { x: 5.4 * TILE_SIZE, y: 0.78, z: 19.2 * TILE_SIZE, zone: 'ward' },
  ],
  // Placed inside Operating Theatre (unlocked by Ward Key)
  security_pass: [
    { x: 3.8 * TILE_SIZE, y: 0.96, z: 8.2 * TILE_SIZE, zone: 'theatre' },
    { x: 2.2 * TILE_SIZE, y: 0.85, z: 9.8 * TILE_SIZE, zone: 'theatre' },
  ],
  // Placed in Basement / Ward
  breaker_fuse: [
    { x: 18.4 * TILE_SIZE, y: 0.85, z: 8.2 * TILE_SIZE, zone: 'basement' },
    { x: 21.6 * TILE_SIZE, y: 0.85, z: 7.4 * TILE_SIZE, zone: 'basement' },
  ],
  // 5 Escape Components spread intelligently across the 6 hospital zones
  comp_gate_fuse: [
    { x: 20.6 * TILE_SIZE, y: 0.85, z: 18.8 * TILE_SIZE, zone: 'reception' },
    { x: 13.3 * TILE_SIZE, y: 1.12, z: 16.2 * TILE_SIZE, zone: 'reception' },
  ],
  comp_override_card: [
    { x: 21.0 * TILE_SIZE, y: 0.85, z: 15.2 * TILE_SIZE, zone: 'security' },
    { x: 19.2 * TILE_SIZE, y: 0.85, z: 13.4 * TILE_SIZE, zone: 'security' },
  ],
  comp_valve_wheel: [
    { x: 18.5 * TILE_SIZE, y: 0.75, z: 3.6 * TILE_SIZE, zone: 'basement' },
    { x: 22.8 * TILE_SIZE, y: 0.75, z: 4.2 * TILE_SIZE, zone: 'basement' },
  ],
  comp_battery_pack: [
    { x: 2.4 * TILE_SIZE, y: 0.85, z: 6.8 * TILE_SIZE, zone: 'theatre' },
    { x: 5.2 * TILE_SIZE, y: 0.85, z: 10.0 * TILE_SIZE, zone: 'theatre' },
  ],
  comp_master_key: [
    { x: 11.8 * TILE_SIZE, y: 0.88, z: 2.6 * TILE_SIZE, zone: 'archive' },
    { x: 13.8 * TILE_SIZE, y: 0.88, z: 3.5 * TILE_SIZE, zone: 'archive' },
  ],
  // Secret Chamber key inside Archive
  archive_cipher: [
    { x: 9.2 * TILE_SIZE, y: 0.9, z: 2.8 * TILE_SIZE, zone: 'archive' },
    { x: 14.5 * TILE_SIZE, y: 0.9, z: 4.0 * TILE_SIZE, zone: 'archive' },
  ],
};

/**
 * Generates randomized, always-solvable item placements across Blackwood Institute.
 */
export function generateWorldItems(seed: number): WorldItemInstance[] {
  const rng = createSeededRng(seed);
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rng() * arr.length)];
  const items: WorldItemInstance[] = [];

  for (const [itemId, anchors] of Object.entries(ANCHOR_POOLS)) {
    const a = pick(anchors);
    items.push({
      id: `world_${itemId}`,
      itemId,
      x: a.x,
      y: a.y,
      z: a.z,
      zone: a.zone,
      collected: false,
    });
  }

  // Fixed atmospheric story documents & 3 audio recordings
  const fixedLore: Array<{ id: string; itemId: string; x: number; y: number; z: number; zone: ZoneId }> = [
    { id: 'world_doc_intake', itemId: 'doc_intake', x: 12.6 * TILE_SIZE, y: 1.12, z: 16.3 * TILE_SIZE, zone: 'reception' },
    { id: 'world_doc_ward', itemId: 'doc_ward_memo', x: 3.4 * TILE_SIZE, y: 0.78, z: 15.2 * TILE_SIZE, zone: 'ward' },
    { id: 'world_doc_basement', itemId: 'doc_basement_schematic', x: 22.0 * TILE_SIZE, y: 0.82, z: 8.6 * TILE_SIZE, zone: 'basement' },
    { id: 'world_doc_chamber', itemId: 'doc_chamber_zero', x: 10.6 * TILE_SIZE, y: 0.88, z: 3.8 * TILE_SIZE, zone: 'archive' },
    { id: 'world_rec_01', itemId: 'rec_tape_01', x: 5.5 * TILE_SIZE, y: 0.82, z: 17.8 * TILE_SIZE, zone: 'ward' },
    { id: 'world_rec_02', itemId: 'rec_tape_02', x: 4.8 * TILE_SIZE, y: 0.88, z: 6.8 * TILE_SIZE, zone: 'theatre' },
    { id: 'world_rec_03', itemId: 'rec_tape_03', x: 12.8 * TILE_SIZE, y: 0.88, z: 2.3 * TILE_SIZE, zone: 'archive' },
    // Useful batteries & bandages
    { id: 'world_bat_1', itemId: 'battery_cell', x: 17.5 * TILE_SIZE, y: 0.75, z: 18.6 * TILE_SIZE, zone: 'reception' },
    { id: 'world_bat_2', itemId: 'battery_cell', x: 19.0 * TILE_SIZE, y: 0.82, z: 6.8 * TILE_SIZE, zone: 'basement' },
    { id: 'world_bat_3', itemId: 'battery_cell', x: 20.8 * TILE_SIZE, y: 0.82, z: 12.8 * TILE_SIZE, zone: 'security' },
    { id: 'world_med_1', itemId: 'medical_bandage', x: 2.8 * TILE_SIZE, y: 0.78, z: 17.0 * TILE_SIZE, zone: 'ward' },
    { id: 'world_med_2', itemId: 'medical_bandage', x: 2.5 * TILE_SIZE, y: 0.82, z: 9.2 * TILE_SIZE, zone: 'theatre' },
  ];

  for (const entry of fixedLore) {
    items.push({ ...entry, collected: false });
  }

  return items;
}

export function hasAllEscapeComponents(installedComponents: ReadonlyArray<string>): boolean {
  return ESCAPE_COMPONENT_IDS.every((id) => installedComponents.includes(id));
}

export function hasAllRecordings(discoveredRecordings: ReadonlyArray<string>): boolean {
  return RECORDING_IDS.every((id) => discoveredRecordings.includes(id));
}

export function evaluateMainExitEnding(
  installedComponents: ReadonlyArray<string>,
  discoveredRecordings: ReadonlyArray<string>
): EndingType | null {
  if (!hasAllEscapeComponents(installedComponents)) return null;
  if (hasAllRecordings(discoveredRecordings)) return 'truth';
  return 'escape';
}

export function isBreakerSolved(switches: ReadonlyArray<boolean>): boolean {
  // Exact 4-switch pattern: ON, OFF, ON, ON (indicated on basement schematic & voltage meter = 120V)
  return (
    switches.length === 4 &&
    switches[0] === true &&
    switches[1] === false &&
    switches[2] === true &&
    switches[3] === true
  );
}
