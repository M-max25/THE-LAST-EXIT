import * as THREE from 'three';
import { TILE_SIZE, WALL_HEIGHT } from './hospitalMap';
import { ITEM_DEFS } from './itemsAndLore';
import type { HospitalTextureSet } from './textures';
import type { CaretakerState, DoorDef, HidingSpotDef, PropDef, WorldItemInstance } from './types';

export interface CaretakerRig {
  root: THREE.Group;
  torso: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
}

/**
 * Builds THE CARETAKER — 2.55m tall unnaturally proportioned entity in a soiled hospital orderly uniform.
 * Composite 14-part THREE.Group with bottom-center pivot grounded at y=0 and contact shadow disc.
 */
export function createCaretakerModel(textures: HospitalTextureSet): CaretakerRig {
  const root = new THREE.Group();

  const coatMat = new THREE.MeshStandardMaterial({
    color: 0x7c7a6e,
    roughness: 0.88,
    metalness: 0.04,
  });
  const pantMat = new THREE.MeshStandardMaterial({
    color: 0x26292c,
    roughness: 0.9,
    metalness: 0.05,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x161618,
    roughness: 0.52,
    metalness: 0.15,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xc9c6bc,
    roughness: 0.62,
    metalness: 0.02,
  });
  const eyeSocketMat = new THREE.MeshStandardMaterial({
    color: 0x090a0c,
    roughness: 0.95,
    metalness: 0,
  });
  const badgeMat = new THREE.MeshStandardMaterial({
    color: 0xb8964b,
    roughness: 0.3,
    metalness: 0.82,
  });

  // Ground contact shadow disc
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.68, 16),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.015;
  root.add(shadowDisc);

  // Legs (unnaturally long: 1.18m)
  const makeLeg = (xOff: number) => {
    const leg = new THREE.Group();
    leg.position.set(xOff, 1.18, 0);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.072, 0.62, 8), pantMat);
    thigh.position.y = -0.31;
    thigh.castShadow = true;
    leg.add(thigh);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.055, 0.56, 8), pantMat);
    shin.position.y = -0.88;
    shin.castShadow = true;
    leg.add(shin);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.28), bootMat);
    boot.position.set(0, -1.12, 0.06);
    boot.castShadow = true;
    leg.add(boot);

    return leg;
  };

  const leftLeg = makeLeg(-0.16);
  const rightLeg = makeLeg(0.16);
  root.add(leftLeg, rightLeg);

  // Elongated hunched torso
  const torso = new THREE.Group();
  torso.position.set(0, 1.18, 0);
  root.add(torso);

  const coatSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.31, 0.56, 10), coatMat);
  coatSkirt.position.y = 0.08;
  coatSkirt.castShadow = true;
  torso.add(coatSkirt);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.78, 0.27), coatMat);
  chest.position.set(0, 0.64, 0.02);
  chest.rotation.x = 0.08;
  chest.castShadow = true;
  torso.add(chest);

  // Hospital coat lapels + brass orderly badge
  const lapelL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.42, 0.04), pantMat);
  lapelL.position.set(-0.08, 0.74, 0.16);
  lapelL.rotation.z = 0.12;
  const lapelR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.42, 0.04), pantMat);
  lapelR.position.set(0.08, 0.74, 0.16);
  lapelR.rotation.z = -0.12;
  const badge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.02), badgeMat);
  badge.position.set(0.15, 0.78, 0.17);
  torso.add(lapelL, lapelR, badge);

  // Thin crooked neck + pale expressionless oval head
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.04, 0.06);
  torso.add(headGroup);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 0.18, 8), skinMat);
  neck.position.y = 0.06;
  headGroup.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.165, 12, 12), skinMat);
  head.scale.set(0.84, 1.24, 0.92);
  head.position.set(0, 0.28, 0.02);
  head.castShadow = true;
  headGroup.add(head);

  // Hollow dark sunken eye sockets
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), eyeSocketMat);
  eyeL.scale.set(1.1, 1.35, 0.5);
  eyeL.position.set(-0.055, 0.3, 0.145);
  const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), eyeSocketMat);
  eyeR.scale.set(1.1, 1.35, 0.5);
  eyeR.position.set(0.055, 0.3, 0.145);
  // Subtle eerie faint pinpoint glint deep inside eyes
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xb0b8b0 });
  const glintL = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.012), glintMat);
  glintL.position.set(-0.055, 0.3, 0.165);
  const glintR = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.012), glintMat);
  glintR.position.set(0.055, 0.3, 0.165);
  headGroup.add(eyeL, eyeR, glintL, glintR);

  // Unnaturally long spindly arms reaching nearly to the knees
  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.33, 0.94, 0.03);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.052, 0.58, 8), coatMat);
    upper.position.y = -0.29;
    upper.castShadow = true;
    arm.add(upper);

    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.038, 0.56, 8), coatMat);
    lower.position.set(0, -0.84, 0.05);
    lower.rotation.x = -0.14;
    lower.castShadow = true;
    arm.add(lower);

    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.08), skinMat);
    hand.position.set(0, -1.16, 0.09);
    arm.add(hand);

    return arm;
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  torso.add(leftArm, rightArm);

  return { root, torso, headGroup, leftArm, rightArm, leftLeg, rightLeg };
}

export function animateCaretakerModel(rig: CaretakerRig, ai: CaretakerState, time: number): void {
  rig.root.position.set(ai.x, 0, ai.z);
  rig.root.rotation.y = ai.yaw;

  const isMoving = ai.mode === 'patrol' || ai.mode === 'investigate' || ai.mode === 'search' || ai.mode === 'chase';
  const swing = isMoving ? Math.sin(ai.stridePhase) : 0;
  const amp = ai.mode === 'chase' ? 0.52 : 0.34;

  rig.leftLeg.rotation.x = swing * amp;
  rig.rightLeg.rotation.x = -swing * amp;

  // Unsettling gait bob & slight hunch sway
  rig.torso.position.y = 1.18 + Math.abs(swing) * 0.045;
  rig.torso.rotation.z = swing * 0.055;
  rig.torso.rotation.x = ai.mode === 'chase' ? 0.16 : 0.07;

  // Spasmodic head tilt
  const snap = Math.sin(time * 1.7) > 0.92 ? 0.38 : 0;
  rig.headGroup.rotation.z = ai.headTilt + snap;
  rig.headGroup.rotation.x = Math.sin(time * 0.9) * 0.07;

  if (ai.mode === 'attack_windup') {
    const raise = -Math.min(1, ai.attackWindup / 0.45) * 1.75;
    rig.leftArm.rotation.x = raise;
    rig.rightArm.rotation.x = raise * 1.05;
    rig.leftArm.rotation.z = -0.22;
    rig.rightArm.rotation.z = 0.22;
  } else if (ai.mode === 'chase') {
    rig.leftArm.rotation.x = -0.85 + swing * 0.28;
    rig.rightArm.rotation.x = -0.95 - swing * 0.28;
    rig.leftArm.rotation.z = -0.08;
    rig.rightArm.rotation.z = 0.08;
  } else {
    rig.leftArm.rotation.x = -swing * amp * 0.7;
    rig.rightArm.rotation.x = swing * amp * 0.7;
    rig.leftArm.rotation.z = -0.04;
    rig.rightArm.rotation.z = 0.04;
  }
}

export interface DoorVisual {
  def: DoorDef;
  group: THREE.Group;
  pivot: THREE.Group;
  handle: THREE.Mesh;
  statusLight: THREE.Mesh;
  hitProxy: THREE.Mesh;
}

export function createDoorMesh(def: DoorDef, textures: HospitalTextureSet): DoorVisual {
  const group = new THREE.Group();
  const cx = (def.gridX + 0.5) * TILE_SIZE;
  const cz = def.isExit ? def.gridZ * TILE_SIZE - 0.12 : (def.gridZ + 0.5) * TILE_SIZE;
  group.position.set(cx, 0, cz);

  if (def.orientation === 'ew') {
    group.rotation.y = Math.PI / 2;
  }

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x2c3032,
    roughness: 0.65,
    metalness: 0.35,
  });

  // Solid architectural jambs + lintel framing the doorway
  const jambGeo = new THREE.BoxGeometry(0.18, WALL_HEIGHT, 0.34);
  const jambL = new THREE.Mesh(jambGeo, frameMat);
  jambL.position.set(-TILE_SIZE / 2 + 0.09, WALL_HEIGHT / 2, 0);
  const jambR = new THREE.Mesh(jambGeo, frameMat);
  jambR.position.set(TILE_SIZE / 2 - 0.09, WALL_HEIGHT / 2, 0);
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE, WALL_HEIGHT - 2.45, 0.36), frameMat);
  lintel.position.set(0, 2.45 + (WALL_HEIGHT - 2.45) / 2, 0);
  group.add(jambL, jambR, lintel);

  // Hinged door leaf pivoted at left jamb
  const pivot = new THREE.Group();
  const leafWidth = TILE_SIZE - 0.36;
  pivot.position.set(-leafWidth / 2, 0, 0);
  group.add(pivot);

  const leafTex = def.isExit
    ? textures.doorExit
    : def.zone === 'security' || def.zone === 'basement' || def.zone === 'archive'
      ? textures.doorMetal
      : textures.doorWood;

  const leafMat = new THREE.MeshStandardMaterial({
    map: leafTex,
    color: 0xffffff,
    roughness: def.isExit ? 0.55 : 0.72,
    metalness: def.isExit || def.zone === 'archive' ? 0.38 : 0.12,
  });

  const leaf = new THREE.Mesh(new THREE.BoxGeometry(leafWidth, 2.42, 0.12), leafMat);
  leaf.position.set(leafWidth / 2, 1.21, 0);
  leaf.castShadow = true;
  leaf.receiveShadow = true;
  pivot.add(leaf);

  // Metallic lever handle (rotates during cinematic opening & interaction!)
  const handleMat = new THREE.MeshStandardMaterial({
    color: 0xc2b280,
    roughness: 0.28,
    metalness: 0.85,
  });
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.22), handleMat);
  handle.position.set(leafWidth - 0.24, 1.06, 0);
  pivot.add(handle);

  // Small lock status bulb above lintel
  const statusMat = new THREE.MeshStandardMaterial({
    color: def.locked ? 0xef4444 : 0x22c55e,
    emissive: def.locked ? 0x991b1b : 0x15803d,
    emissiveIntensity: 1.2,
    roughness: 0.25,
  });
  const statusLight = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.08), statusMat);
  statusLight.position.set(0, 2.58, 0.19);
  group.add(statusLight);

  // Invisible raycast proxy on interactable layer
  const hitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(leafWidth + 0.2, 2.5, 0.5),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitProxy.position.set(leafWidth / 2, 1.25, 0);
  hitProxy.userData = { interactType: 'door', id: def.id };
  pivot.add(hitProxy);

  return { def, group, pivot, handle, statusLight, hitProxy };
}

export interface PropVisual {
  def: PropDef;
  group: THREE.Group;
  hitProxy?: THREE.Mesh;
  extra?: {
    shadowPlane?: THREE.Mesh;
    elevatorLeft?: THREE.Mesh;
    elevatorRight?: THREE.Mesh;
    elevatorLight?: THREE.Mesh;
    exitBulbs?: THREE.Mesh[];
    cctvScreenMat?: THREE.MeshBasicMaterial;
  };
}

export function createPropMesh(def: PropDef, textures: HospitalTextureSet): PropVisual {
  const group = new THREE.Group();
  group.position.set(def.x, 0, def.z);
  group.rotation.y = def.rotationY;

  const steelMat = new THREE.MeshStandardMaterial({ color: 0x7a8286, roughness: 0.34, metalness: 0.78 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x2d3236, roughness: 0.48, metalness: 0.65 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x4b3c30, roughness: 0.82, metalness: 0.04 });
  const mattressMat = new THREE.MeshStandardMaterial({ color: 0x969184, roughness: 0.92, metalness: 0.02 });
  const rustMat = new THREE.MeshStandardMaterial({ color: 0x5c3626, roughness: 0.85, metalness: 0.28 });

  let hitProxy: THREE.Mesh | undefined;
  const extra: PropVisual['extra'] = {};

  switch (def.kind) {
    case 'reception_desk': {
      const counter = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.02, 1.0), woodMat);
      counter.position.y = 0.51;
      counter.castShadow = true;
      counter.receiveShadow = true;
      const top = new THREE.Mesh(new THREE.BoxGeometry(3.55, 0.08, 1.12), darkMetalMat);
      top.position.y = 1.04;
      const monitor = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.38), darkMetalMat);
      monitor.position.set(0.95, 1.26, 0);
      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.36, 0.26),
        new THREE.MeshStandardMaterial({ color: 0x1c4a38, emissive: 0x22c55e, emissiveIntensity: 1.3 })
      );
      screen.position.set(0.95, 1.26, 0.195);
      // Warm glowing vintage hospital desk lamp
      const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.06, 10), darkMetalMat);
      lampBase.position.set(-1.15, 1.11, 0.12);
      const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.36, 6), steelMat);
      lampStem.position.set(-1.15, 1.3, 0.12);
      const lampShade = new THREE.Mesh(
        new THREE.ConeGeometry(0.16, 0.14, 12),
        new THREE.MeshStandardMaterial({ color: 0xd97706, emissive: 0xf59e0b, emissiveIntensity: 1.5, roughness: 0.3 })
      );
      lampShade.position.set(-1.15, 1.48, 0.12);
      const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.06, 10), steelMat);
      bell.position.set(-0.35, 1.11, 0.28);
      group.add(counter, top, monitor, screen, lampBase, lampStem, lampShade, bell);
      break;
    }

    case 'bed': {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.12, 2.1), steelMat);
      frame.position.y = 0.58;
      const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.18, 2.0), mattressMat);
      mattress.position.y = 0.72;
      const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.1, 0.38), mattressMat);
      pillow.position.set(0, 0.84, -0.72);
      const headboard = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.72, 0.06), steelMat);
      headboard.position.set(0, 0.9, -1.04);
      const footboard = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.45, 0.06), steelMat);
      footboard.position.set(0, 0.75, 1.04);
      for (const lx of [-0.52, 0.52]) {
        for (const lz of [-0.98, 0.98]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.58, 6), darkMetalMat);
          leg.position.set(lx, 0.29, lz);
          group.add(leg);
        }
      }
      group.add(frame, mattress, pillow, headboard, footboard);
      break;
    }

    case 'operating_table': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.48, 0.65, 12), darkMetalMat);
      base.position.y = 0.325;
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.1, 2.2), steelMat);
      top.position.y = 0.88;
      const pad = new THREE.Mesh(
        new THREE.BoxGeometry(0.86, 0.06, 2.08),
        new THREE.MeshStandardMaterial({ color: 0x2a3b37, roughness: 0.68, metalness: 0.08 })
      );
      pad.position.y = 0.95;
      const tray = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.04, 0.32), steelMat);
      tray.position.set(0.68, 0.9, -0.3);
      group.add(base, top, pad, tray);
      break;
    }

    case 'surgical_lamp': {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 8), darkMetalMat);
      stem.position.y = WALL_HEIGHT - 0.45;
      const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.48, 0.22, 14), steelMat);
      dome.position.y = WALL_HEIGHT - 0.95;
      const glow = new THREE.Mesh(
        new THREE.CircleGeometry(0.42, 14),
        new THREE.MeshStandardMaterial({ color: 0xe6f2ec, emissive: 0xbfe0d2, emissiveIntensity: 1.3 })
      );
      glow.rotation.x = Math.PI / 2;
      glow.position.y = WALL_HEIGHT - 1.07;
      group.add(stem, dome, glow);
      break;
    }

    case 'wheelchair': {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.06, 0.54), darkMetalMat);
      seat.position.y = 0.54;
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.58, 0.06), darkMetalMat);
      back.position.set(0, 0.84, -0.25);
      const wheelGeo = new THREE.TorusGeometry(0.32, 0.03, 8, 16);
      const wheelL = new THREE.Mesh(wheelGeo, steelMat);
      wheelL.rotation.y = Math.PI / 2;
      wheelL.position.set(-0.32, 0.34, -0.02);
      const wheelR = new THREE.Mesh(wheelGeo, steelMat);
      wheelR.rotation.y = Math.PI / 2;
      wheelR.position.set(0.32, 0.34, -0.02);
      const armL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.48), steelMat);
      armL.position.set(-0.29, 0.72, 0);
      const armR = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.48), steelMat);
      armR.position.set(0.29, 0.72, 0);
      group.add(seat, back, wheelL, wheelR, armL, armR);
      break;
    }

    case 'filing_cabinet': {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.55, 0.78), darkMetalMat);
      body.position.y = 0.775;
      group.add(body);
      for (let i = 0; i < 4; i++) {
        const handle = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.04), steelMat);
        handle.position.set(0, 0.25 + i * 0.36, 0.41);
        group.add(handle);
      }
      break;
    }

    case 'security_console': {
      const desk = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.9, 0.95), darkMetalMat);
      desk.position.y = 0.45;
      group.add(desk);
      const screenMat = new THREE.MeshBasicMaterial({ color: 0x163228 });
      extra.cctvScreenMat = screenMat;
      for (let i = -1; i <= 1; i++) {
        const crt = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.52, 0.48), darkMetalMat);
        crt.position.set(i * 0.78, 1.18, -0.08);
        const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.4), screenMat);
        scr.position.set(i * 0.78, 1.18, 0.17);
        group.add(crt, scr);
      }
      hitProxy = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.8, 1.2), new THREE.MeshBasicMaterial({ visible: false }));
      hitProxy.position.y = 0.9;
      hitProxy.userData = { interactType: 'cctv', id: def.id, label: def.label };
      group.add(hitProxy);
      break;
    }

    case 'breaker_panel': {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.24, 0.24), rustMat);
      box.position.y = 1.48;
      const border = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.1, 0.04), darkMetalMat);
      border.position.set(0, 1.48, 0.12);
      const lever = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.14), steelMat);
      lever.position.set(0.24, 1.5, 0.18);
      const warn = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.08, 0.04),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 1.1 })
      );
      warn.position.set(-0.2, 1.82, 0.15);
      group.add(box, border, lever, warn);
      hitProxy = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.5, 0.6), new THREE.MeshBasicMaterial({ visible: false }));
      hitProxy.position.y = 1.48;
      hitProxy.userData = { interactType: 'breaker', id: def.id, label: def.label };
      group.add(hitProxy);
      break;
    }

    case 'exit_console': {
      const pedestal = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.35, 0.45), darkMetalMat);
      pedestal.position.y = 0.675;
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.42, 0.12), steelMat);
      panel.position.set(0, 1.46, 0.05);
      panel.rotation.x = -0.35;
      group.add(pedestal, panel);

      const bulbs: THREE.Mesh[] = [];
      for (let i = 0; i < 5; i++) {
        const bulb = new THREE.Mesh(
          new THREE.SphereGeometry(0.045, 8, 8),
          new THREE.MeshStandardMaterial({
            color: 0xef4444,
            emissive: 0x7f1d1d,
            emissiveIntensity: 1.4,
            roughness: 0.25,
          })
        );
        bulb.position.set(-0.28 + i * 0.14, 1.54, 0.13);
        group.add(bulb);
        bulbs.push(bulb);
      }
      extra.exitBulbs = bulbs;

      hitProxy = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.8, 0.9), new THREE.MeshBasicMaterial({ visible: false }));
      hitProxy.position.y = 0.9;
      hitProxy.userData = { interactType: 'exit_console', id: def.id, label: def.label };
      group.add(hitProxy);
      break;
    }

    case 'elevator': {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.75, 0.26), darkMetalMat);
      frame.position.y = 1.375;
      const interior = new THREE.Mesh(
        new THREE.BoxGeometry(1.85, 2.45, 0.14),
        new THREE.MeshStandardMaterial({ color: 0x160c0c, roughness: 0.9 })
      );
      interior.position.set(0, 1.24, 0.03);
      const doorL = new THREE.Mesh(new THREE.BoxGeometry(0.92, 2.4, 0.08), steelMat);
      doorL.position.set(-0.46, 1.22, 0.13);
      const doorR = new THREE.Mesh(new THREE.BoxGeometry(0.92, 2.4, 0.08), steelMat);
      doorR.position.set(0.46, 1.22, 0.13);
      const indicator = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.14, 0.06),
        new THREE.MeshStandardMaterial({ color: 0x3f1010, emissive: 0x991b1b, emissiveIntensity: 0.2 })
      );
      indicator.position.set(0, 2.6, 0.16);
      extra.elevatorLeft = doorL;
      extra.elevatorRight = doorR;
      extra.elevatorLight = indicator;
      group.add(frame, interior, doorL, doorR, indicator);
      break;
    }

    case 'frosted_glass': {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.4, 0.12), darkMetalMat);
      frame.position.y = 1.2;
      const pane = new THREE.Mesh(
        new THREE.PlaneGeometry(1.96, 1.55),
        new THREE.MeshStandardMaterial({
          map: textures.frostedGlass,
          color: 0xffffff,
          transparent: true,
          opacity: 0.72,
          roughness: 0.25,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      pane.position.set(0, 1.48, 0.07);
      // Hidden silhouette plane that glides behind glass during frosted_shadow horror event!
      const shadowPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(0.62, 1.45),
        new THREE.MeshBasicMaterial({ color: 0x050608, transparent: true, opacity: 0.0, side: THREE.DoubleSide })
      );
      shadowPlane.position.set(-0.8, 1.44, -0.08);
      extra.shadowPlane = shadowPlane;
      group.add(frame, pane, shadowPlane);
      break;
    }

    case 'intercom': {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.2), darkMetalMat);
      box.position.set(-0.2, 1.14, -0.15);
      const speaker = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.02, 0.1), steelMat);
      speaker.position.set(-0.2, 1.21, -0.15);
      group.add(box, speaker);
      break;
    }

    case 'secret_terminal': {
      const desk = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.96, 0.8), darkMetalMat);
      desk.position.y = 0.48;
      const mon = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.62, 0.44), darkMetalMat);
      mon.position.set(0, 1.28, 0);
      const scr = new THREE.Mesh(
        new THREE.PlaneGeometry(0.7, 0.48),
        new THREE.MeshStandardMaterial({ color: 0x450a0a, emissive: 0xdc2626, emissiveIntensity: 1.25 })
      );
      scr.position.set(0, 1.28, 0.23);
      group.add(desk, mon, scr);
      hitProxy = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.8, 1.1), new THREE.MeshBasicMaterial({ visible: false }));
      hitProxy.position.y = 0.9;
      hitProxy.userData = { interactType: 'secret_terminal', id: def.id, label: def.label };
      group.add(hitProxy);
      break;
    }

    case 'iv_stand': {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 1.85, 6), steelMat);
      pole.position.y = 0.925;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.06, 6), darkMetalMat);
      base.position.y = 0.03;
      const hook = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.025, 0.025), steelMat);
      hook.position.y = 1.84;
      group.add(pole, base, hook);
      break;
    }

    case 'gurney': {
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.08, 1.95), steelMat);
      top.position.y = 0.84;
      const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.07, 1.86), mattressMat);
      sheet.position.y = 0.9;
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.04, 1.75), darkMetalMat);
      shelf.position.y = 0.32;
      for (const lx of [-0.32, 0.32]) {
        for (const lz of [-0.84, 0.84]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.82, 6), steelMat);
          leg.position.set(lx, 0.43, lz);
          const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 8), darkMetalMat);
          wheel.rotation.z = Math.PI / 2;
          wheel.position.set(lx, 0.055, lz);
          group.add(leg, wheel);
        }
      }
      group.add(top, sheet, shelf);
      break;
    }

    case 'chair': {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.06, 0.5), woodMat);
      seat.position.y = 0.48;
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.52, 0.05), woodMat);
      back.position.set(0, 0.74, -0.23);
      for (const lx of [-0.22, 0.22]) {
        for (const lz of [-0.21, 0.21]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.48, 0.045), darkMetalMat);
          leg.position.set(lx, 0.24, lz);
          group.add(leg);
        }
      }
      group.add(seat, back);
      break;
    }

    case 'crate':
    default: {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.86, 0.92), woodMat);
      crate.position.y = 0.43;
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 0.95), rustMat);
      band.position.y = 0.43;
      group.add(crate, band);
      break;
    }
  }

  return { def, group, hitProxy, extra };
}

export function createHidingSpotMesh(
  spot: HidingSpotDef,
  textures: HospitalTextureSet
): { group: THREE.Group; hitProxy: THREE.Mesh } {
  const group = new THREE.Group();
  group.position.set(spot.x, 0, spot.z);

  if (spot.kind === 'locker') {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.84, 2.08, 0.72),
      new THREE.MeshStandardMaterial({
        map: textures.lockerMetal,
        color: 0xffffff,
        roughness: 0.58,
        metalness: 0.45,
      })
    );
    body.position.y = 1.04;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);
  }

  const hitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 2.1, 1.1),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitProxy.position.y = 1.0;
  hitProxy.userData = { interactType: 'hide', id: spot.id, label: spot.label };
  group.add(hitProxy);

  return { group, hitProxy };
}

export function createWorldItemMesh(
  inst: WorldItemInstance
): { group: THREE.Group; hitProxy: THREE.Mesh } {
  const def = ITEM_DEFS[inst.itemId];
  const group = new THREE.Group();
  group.position.set(inst.x, inst.y, inst.z);

  const accent = new THREE.Color(def?.accentColor ?? '#eab308');
  const mat = new THREE.MeshStandardMaterial({
    color: accent,
    emissive: accent,
    emissiveIntensity: 0.32,
    roughness: 0.35,
    metalness: def?.category === 'key' || def?.category === 'component' ? 0.65 : 0.12,
  });

  if (def?.category === 'document') {
    const paper = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.02, 0.4),
      new THREE.MeshStandardMaterial({ color: 0xe5dec9, emissive: 0x3b3629, emissiveIntensity: 0.3, roughness: 0.9 })
    );
    group.add(paper);
  } else if (def?.category === 'recording') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.16), new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.5 }));
    const label = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.065, 0.1), mat);
    group.add(body, label);
  } else if (inst.itemId === 'comp_valve_wheel') {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.035, 8, 14), mat);
    rim.rotation.x = Math.PI / 2;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.03, 0.03), mat);
    group.add(rim, bar);
  } else if (def?.category === 'key') {
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.018, 6, 10), mat);
    bow.rotation.x = Math.PI / 2;
    bow.position.x = -0.07;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.025, 0.035), mat);
    blade.position.x = 0.04;
    group.add(bow, blade);
  } else {
    // Component box / battery / bandage
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.18), mat);
    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.04, 0.2),
      new THREE.MeshStandardMaterial({ color: 0x26292d, roughness: 0.4, metalness: 0.7 })
    );
    cap.position.y = 0.06;
    group.add(box, cap);
  }

  // Subtle floor pedestal crate if item isn't sitting on a desk/table
  const hitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(0.65, 0.65, 0.65),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitProxy.userData = { interactType: 'item', id: inst.id, itemId: inst.itemId };
  group.add(hitProxy);

  return { group, hitProxy };
}
