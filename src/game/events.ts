import type { ActiveHorrorEvent, HorrorEventType, ZoneId } from './types';

export interface HorrorDirectorState {
  nextEventAt: number;
  triggered: HorrorEventType[];
  wheelchairSpotIndex: number;
  activeEvent: ActiveHorrorEvent | null;
  blackoutStage: number; // 0..4
  elevatorArrived: boolean;
}

const INTERCOM_LINES = [
  'INTERCOM: "Attention Ward B... Subject 09 is out of bed. Remain still."',
  'INTERCOM: "Dr. Vance to Operating Theatre... the lights are failing again."',
  'INTERCOM: "Do not answer the knocks at Reception. The building is closed."',
];

export function createHorrorDirector(): HorrorDirectorState {
  return {
    nextEventAt: 14,
    triggered: [],
    wheelchairSpotIndex: 0,
    activeEvent: null,
    blackoutStage: 0,
    elevatorArrived: false,
  };
}

export interface HorrorDirectorTick {
  state: HorrorDirectorState;
  firedEvent: ActiveHorrorEvent | null;
}

/**
 * Pure psychological horror event director.
 * Fires carefully spaced environmental scares based on player zone and time,
 * avoiding repetitive spam.
 */
export function stepHorrorDirector(
  prev: HorrorDirectorState,
  elapsedSeconds: number,
  playerZone: ZoneId,
  powerRestored: boolean,
  rngValue: number
): HorrorDirectorTick {
  const next: HorrorDirectorState = {
    ...prev,
    triggered: [...prev.triggered],
  };

  // Clear expired active event
  if (next.activeEvent && elapsedSeconds >= next.activeEvent.startedAt + next.activeEvent.duration) {
    next.activeEvent = null;
    next.blackoutStage = 0;
  }

  // Update cascade blackout stage while active
  if (next.activeEvent?.type === 'corridor_blackout') {
    const progress = (elapsedSeconds - next.activeEvent.startedAt) / next.activeEvent.duration;
    next.blackoutStage = Math.min(4, Math.floor(progress * 5) + 1);
  }

  if (next.activeEvent || elapsedSeconds < next.nextEventAt) {
    return { state: next, firedEvent: null };
  }

  // Pick a context-appropriate horror event that hasn't fired recently
  const candidates: HorrorEventType[] = [];

  if ((playerZone === 'reception' || playerZone === 'theatre') && !next.triggered.includes('frosted_shadow')) {
    candidates.push('frosted_shadow');
  }
  if (playerZone === 'basement' && !next.elevatorArrived && !powerRestored) {
    candidates.push('ghost_elevator');
  }
  if (!next.triggered.includes('intercom_voice')) {
    candidates.push('intercom_voice');
  }
  if (!next.triggered.includes('distant_door_open')) {
    candidates.push('distant_door_open');
  }
  if (!next.triggered.includes('corridor_blackout')) {
    candidates.push('corridor_blackout');
  }
  if (playerZone !== 'ward' || next.triggered.length >= 2) {
    candidates.push('wheelchair_move');
  }
  candidates.push('distant_figure');

  const pickIndex = Math.floor(rngValue * candidates.length) % candidates.length;
  const type = candidates[pickIndex];

  let event: ActiveHorrorEvent;
  switch (type) {
    case 'frosted_shadow':
      event = {
        type,
        startedAt: elapsedSeconds,
        duration: 4.5,
        subtitle: 'A tall silhouette glides past the frosted observation glass...',
      };
      break;
    case 'intercom_voice':
      event = {
        type,
        startedAt: elapsedSeconds,
        duration: 5.2,
        subtitle: INTERCOM_LINES[Math.floor(rngValue * INTERCOM_LINES.length) % INTERCOM_LINES.length],
      };
      break;
    case 'distant_door_open':
      event = {
        type,
        startedAt: elapsedSeconds,
        duration: 4.0,
        targetId: 'door_ward_main',
        subtitle: 'A heavy ward door creaks open down the corridor...',
      };
      break;
    case 'corridor_blackout':
      event = {
        type,
        startedAt: elapsedSeconds,
        duration: 6.5,
        subtitle: 'Fluorescent ballasts snap out one by one down the hall...',
      };
      next.blackoutStage = 1;
      break;
    case 'ghost_elevator':
      event = {
        type,
        startedAt: elapsedSeconds,
        duration: 5.5,
        subtitle: 'The unpowered basement elevator chimes and slides half-open...',
      };
      next.elevatorArrived = true;
      break;
    case 'wheelchair_move':
      next.wheelchairSpotIndex = (next.wheelchairSpotIndex + 1) % 4;
      event = {
        type,
        startedAt: elapsedSeconds,
        duration: 3.5,
        subtitle: 'Rubber wheels scrape faintly somewhere behind you...',
      };
      break;
    case 'distant_figure':
    default:
      event = {
        type: 'distant_figure',
        startedAt: elapsedSeconds,
        duration: 4.2,
        subtitle: 'Something stands motionless at the far end of the hallway.',
      };
      break;
  }

  if (!next.triggered.includes(type)) {
    next.triggered.push(type);
  }
  next.activeEvent = event;
  next.nextEventAt = elapsedSeconds + 24 + rngValue * 18;

  return { state: next, firedEvent: event };
}
