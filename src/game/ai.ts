import {
  CARETAKER_SPAWN,
  PATROL_WAYPOINTS,
  findPathBFS,
  hasLineOfSight,
  resolveCircleMapCollision,
} from './hospitalMap';
import { createSeededRng } from './itemsAndLore';
import type {
  CaretakerState,
  Difficulty,
  DoorState,
  HidingSpotDef,
  ZoneId,
} from './types';

export interface DifficultyProfile {
  patrolSpeed: number;
  investigateSpeed: number;
  chaseSpeed: number;
  visionRange: number;
  hearingMultiplier: number;
  attackDamage: number;
  batteryDrainMultiplier: number;
  hideDiscoverThreshold: number;
}

export const DIFFICULTY_PROFILES: Record<Difficulty, DifficultyProfile> = {
  story: {
    patrolSpeed: 1.55,
    investigateSpeed: 2.15,
    chaseSpeed: 3.15,
    visionRange: 11.5,
    hearingMultiplier: 0.72,
    attackDamage: 25,
    batteryDrainMultiplier: 0.65,
    hideDiscoverThreshold: 0.92,
  },
  standard: {
    patrolSpeed: 1.9,
    investigateSpeed: 2.55,
    chaseSpeed: 3.85,
    visionRange: 14.5,
    hearingMultiplier: 1.0,
    attackDamage: 38,
    batteryDrainMultiplier: 1.0,
    hideDiscoverThreshold: 0.72,
  },
  nightmare: {
    patrolSpeed: 2.25,
    investigateSpeed: 3.0,
    chaseSpeed: 4.35,
    visionRange: 17.5,
    hearingMultiplier: 1.35,
    attackDamage: 52,
    batteryDrainMultiplier: 1.35,
    hideDiscoverThreshold: 0.52,
  },
};

export interface PlayerPerceptionSnapshot {
  x: number;
  z: number;
  yaw: number;
  crouching: boolean;
  running: boolean;
  hidingSpotId: string | null;
  flashlightOn: boolean;
  noiseLevel: number; // 0..1 (walking ~0.25, running ~0.9, door/breaker ~1.0)
  noiseOriginX?: number;
  noiseOriginZ?: number;
  elapsedSeconds: number;
}

export interface CaretakerStepResult {
  state: CaretakerState;
  dealtDamage: number;
  startedChase: boolean;
  startedWindup: boolean;
  pulledFromHiding: boolean;
  footstepTriggered: boolean;
  vanishedStalk: boolean;
}

export function createInitialCaretaker(seed: number): CaretakerState {
  const rng = createSeededRng(seed + 7919);
  const route = [...PATROL_WAYPOINTS];
  // Fisher-Yates shuffle so patrol route changes every playthrough
  for (let i = route.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = route[i];
    route[i] = route[j];
    route[j] = tmp;
  }

  return {
    x: CARETAKER_SPAWN.x,
    z: CARETAKER_SPAWN.z,
    yaw: 0,
    mode: 'patrol',
    targetX: route[0].x,
    targetZ: route[0].z,
    waypointIndex: 0,
    patrolRoute: route,
    stateTimer: 0,
    suspicion: 0,
    stalkVisible: false,
    stalkTimer: 16,
    headTilt: 0,
    stridePhase: 0,
    attackWindup: 0,
    lastHeardX: null,
    lastHeardZ: null,
    checkingHidingSpotId: null,
    distanceToPlayer: 30,
  };
}

function normalizeAngle(a: number): number {
  let out = a;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out < -Math.PI) out += Math.PI * 2;
  return out;
}

function isPlayerLookingAt(
  playerX: number,
  playerZ: number,
  playerYaw: number,
  targetX: number,
  targetZ: number,
  maxAngleRad = 0.72
): boolean {
  // Camera forward vector in Three.js with yaw=0 looking along -Z is (-sin(yaw), -cos(yaw))
  const fwdX = -Math.sin(playerYaw);
  const fwdZ = -Math.cos(playerYaw);
  const dx = targetX - playerX;
  const dz = targetZ - playerZ;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.01) return true;
  const dot = (dx * fwdX + dz * fwdZ) / dist;
  return Math.acos(Math.max(-1, Math.min(1, dot))) <= maxAngleRad;
}

/**
 * Pure step function for The Caretaker's adaptive horror AI.
 */
export function stepCaretakerAI(
  prev: CaretakerState,
  player: PlayerPerceptionSnapshot,
  doors: ReadonlyArray<DoorState>,
  hidingSpots: ReadonlyArray<HidingSpotDef>,
  difficulty: Difficulty,
  dt: number
): CaretakerStepResult {
  const profile = DIFFICULTY_PROFILES[difficulty];
  const next: CaretakerState = { ...prev };

  let dealtDamage = 0;
  let startedChase = false;
  let startedWindup = false;
  let pulledFromHiding = false;
  let footstepTriggered = false;
  let vanishedStalk = false;

  const dxPlayer = player.x - next.x;
  const dzPlayer = player.z - next.z;
  const dist = Math.hypot(dxPlayer, dzPlayer);
  next.distanceToPlayer = dist;

  // Grace period in the first 6 seconds so player survives opening without input
  const graceActive = player.elapsedSeconds < 6.0;

  // Effective vision range scales with player flashlight and crouch posture
  let effectiveVision = profile.visionRange;
  if (player.flashlightOn) effectiveVision *= 1.28;
  else effectiveVision *= 0.65;
  if (player.crouching) effectiveVision *= 0.72;
  if (player.hidingSpotId) effectiveVision *= 0.2;

  const los = !graceActive && dist <= effectiveVision && hasLineOfSight(next.x, next.z, player.x, player.z, doors);
  const angleToPlayer = Math.atan2(dxPlayer, dzPlayer);
  const inFrontCone = Math.abs(normalizeAngle(angleToPlayer - next.yaw)) < 1.18 || dist < 3.5;

  const canSeePlayer = los && inFrontCone && !player.hidingSpotId;

  // Hearing check
  const hearingRadius = player.noiseLevel * 18.0 * profile.hearingMultiplier;
  const heardNoise =
    !graceActive &&
    player.noiseLevel > 0.18 &&
    dist <= hearingRadius;

  if (heardNoise) {
    next.lastHeardX = player.noiseOriginX ?? player.x;
    next.lastHeardZ = player.noiseOriginZ ?? player.z;
    next.suspicion = Math.min(1, next.suspicion + dt * (0.45 + player.noiseLevel * 0.65));
  } else if (!canSeePlayer) {
    next.suspicion = Math.max(0, next.suspicion - dt * 0.08);
  }

  // If player dives into a hiding spot while Caretaker has high suspicion or LOS nearby, Caretaker notes it
  if (player.hidingSpotId && dist < 10.5 && (prev.mode === 'chase' || next.suspicion >= profile.hideDiscoverThreshold)) {
    next.checkingHidingSpotId = player.hidingSpotId;
    next.targetX = player.x;
    next.targetZ = player.z;
    if (next.mode === 'patrol' || next.mode === 'investigate') {
      next.mode = 'search';
      next.stateTimer = 7.5;
    }
  }

  // Unnatural twitching head tilt oscillation
  const twitchWave = Math.sin(player.elapsedSeconds * 2.3) * 0.14 + Math.sin(player.elapsedSeconds * 7.9) * 0.08;
  next.headTilt = next.mode === 'chase' || next.mode === 'attack_windup' ? twitchWave * 1.9 : twitchWave;

  // State transitions
  if (next.mode === 'attack_cooldown') {
    next.stateTimer -= dt;
    if (next.stateTimer <= 0) {
      next.mode = canSeePlayer ? 'chase' : 'search';
      next.stateTimer = 5.0;
    }
  } else if (next.mode === 'attack_windup') {
    next.attackWindup += dt;
    // Face player during telegraph
    next.yaw = Math.atan2(dxPlayer, dzPlayer);
    if (next.attackWindup >= 0.45) {
      if (dist <= 2.6 && !graceActive) {
        dealtDamage = profile.attackDamage;
      }
      next.attackWindup = 0;
      next.mode = 'attack_cooldown';
      next.stateTimer = 2.4;
    }
  } else if (next.mode === 'stalk') {
    // Distant silent stalking — stands watching until player looks away or closes in
    next.yaw = Math.atan2(dxPlayer, dzPlayer);
    next.stateTimer -= dt;
    const playerLooking = isPlayerLookingAt(player.x, player.z, player.yaw, next.x, next.z, 0.68);
    if (playerLooking) {
      next.stalkVisible = true;
    }
    if ((next.stalkVisible && !playerLooking) || next.stateTimer <= 0) {
      // Vanish to another patrol waypoint when player looks away!
      const farPoint = next.patrolRoute.find((p) => Math.hypot(p.x - player.x, p.z - player.z) > 16) ?? next.patrolRoute[0];
      next.x = farPoint.x;
      next.z = farPoint.z;
      next.mode = 'patrol';
      next.stalkVisible = false;
      next.stalkTimer = 26;
      vanishedStalk = true;
    } else if (dist < 7.0 && los && !player.hidingSpotId) {
      next.mode = 'chase';
      startedChase = true;
    }
  } else {
    // Active locomotion states: patrol, investigate, search, chase
    if (canSeePlayer) {
      if (next.mode !== 'chase') startedChase = true;
      next.mode = 'chase';
      next.targetX = player.x;
      next.targetZ = player.z;
      next.stateTimer = 6.0;
      next.suspicion = Math.min(1, next.suspicion + dt * 0.9);
    } else if (next.mode === 'chase') {
      next.stateTimer -= dt;
      if (next.stateTimer <= 0) {
        next.mode = 'search';
        next.stateTimer = 7.0;
      }
    } else if (heardNoise && next.lastHeardX !== null && next.lastHeardZ !== null) {
      next.mode = 'investigate';
      next.targetX = next.lastHeardX;
      next.targetZ = next.lastHeardZ;
      next.stateTimer = 8.0;
    } else if (next.mode === 'investigate') {
      next.stateTimer -= dt;
      if (Math.hypot(next.targetX - next.x, next.targetZ - next.z) < 1.2 || next.stateTimer <= 0) {
        next.mode = 'search';
        next.stateTimer = 5.5;
      }
    } else if (next.mode === 'search') {
      next.stateTimer -= dt;
      // Check hiding spot if Caretaker suspects player hid there
      if (next.checkingHidingSpotId) {
        const spot = hidingSpots.find((s) => s.id === next.checkingHidingSpotId);
        if (spot) {
          next.targetX = spot.exitX;
          next.targetZ = spot.exitZ;
          if (Math.hypot(spot.exitX - next.x, spot.exitZ - next.z) < 1.6) {
            if (player.hidingSpotId === spot.id) {
              pulledFromHiding = true;
              next.mode = 'attack_windup';
              next.attackWindup = 0;
              startedWindup = true;
            }
            next.checkingHidingSpotId = null;
          }
        }
      }
      if (next.stateTimer <= 0) {
        next.mode = 'patrol';
        next.checkingHidingSpotId = null;
      }
    }

    // Trigger attack windup if close enough in chase
    if (next.mode === 'chase' && dist <= 1.95 && !player.hidingSpotId && !graceActive) {
      next.mode = 'attack_windup';
      next.attackWindup = 0;
      startedWindup = true;
    }

    // Occasional unpredictable distant stalk sighting while patrolling
    next.stalkTimer -= dt;
    if (next.mode === 'patrol' && next.stalkTimer <= 0 && !graceActive && dist > 10 && dist < 24) {
      if (hasLineOfSight(next.x, next.z, player.x, player.z, doors)) {
        next.mode = 'stalk';
        next.stateTimer = 6.5;
        next.stalkVisible = false;
      } else {
        next.stalkTimer = 10;
      }
    }

    // Move along path toward target
    if (next.mode === 'patrol' || next.mode === 'investigate' || next.mode === 'search' || next.mode === 'chase') {
      if (next.mode === 'patrol') {
        const wp = next.patrolRoute[next.waypointIndex % next.patrolRoute.length];
        next.targetX = wp.x;
        next.targetZ = wp.z;
        if (Math.hypot(wp.x - next.x, wp.z - next.z) < 1.1) {
          next.waypointIndex = (next.waypointIndex + 1) % next.patrolRoute.length;
        }
      }

      const speed =
        next.mode === 'chase'
          ? profile.chaseSpeed
          : next.mode === 'investigate' || next.mode === 'search'
            ? profile.investigateSpeed
            : profile.patrolSpeed;

      const path = findPathBFS(next.x, next.z, next.targetX, next.targetZ, doors, true, false);
      const stepTarget = path.length > 0 ? path[0] : { x: next.targetX, z: next.targetZ };

      const mx = stepTarget.x - next.x;
      const mz = stepTarget.z - next.z;
      const mDist = Math.hypot(mx, mz);

      if (mDist > 0.05) {
        const stepLen = Math.min(mDist, speed * dt);
        const nx = next.x + (mx / mDist) * stepLen;
        const nz = next.z + (mz / mDist) * stepLen;
        const resolved = resolveCircleMapCollision(nx, nz, 0.42, doors, true);
        next.x = resolved.x;
        next.z = resolved.z;

        // Smooth yaw turn toward movement direction
        const desiredYaw = Math.atan2(mx, mz);
        const diff = normalizeAngle(desiredYaw - next.yaw);
        next.yaw = normalizeAngle(next.yaw + diff * Math.min(1, dt * 7.5));

        const prevHalf = Math.floor(next.stridePhase / Math.PI);
        next.stridePhase += stepLen * 2.15;
        const currHalf = Math.floor(next.stridePhase / Math.PI);
        if (currHalf !== prevHalf) {
          footstepTriggered = true;
        }
      } else if (next.mode === 'patrol') {
        next.waypointIndex = (next.waypointIndex + 1) % next.patrolRoute.length;
      }
    }
  }

  return {
    state: next,
    dealtDamage,
    startedChase,
    startedWindup,
    pulledFromHiding,
    footstepTriggered,
    vanishedStalk,
  };
}

export function getCaretakerZoneLabel(zone: ZoneId): string {
  switch (zone) {
    case 'reception':
      return 'Reception';
    case 'ward':
      return 'Patient Ward';
    case 'theatre':
      return 'Operating Theatre';
    case 'security':
      return 'Security Control';
    case 'basement':
      return 'Basement';
    case 'archive':
      return 'Underground Archive';
    case 'secret':
      return 'Chamber 0';
  }
}
