import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  DIFFICULTY_PROFILES,
  createInitialCaretaker,
  stepCaretakerAI,
} from './ai';
import { HorrorAudioEngine } from './audio';
import { createHorrorDirector, stepHorrorDirector, type HorrorDirectorState } from './events';
import {
  CCTV_CAMERAS,
  HIDING_SPOTS,
  INITIAL_DOORS,
  MAP_COLS,
  MAP_GRID,
  MAP_ROWS,
  PLAYER_SPAWN,
  STATIC_PROPS,
  TILE_SIZE,
  WALL_HEIGHT,
  WHEELCHAIR_SPOTS,
  ZONE_NAMES,
  getCell,
  getFloorMaterialAt,
  getZoneAt,
  isWallCell,
  resolveCircleMapCollision,
} from './hospitalMap';
import {
  ESCAPE_COMPONENT_IDS,
  ITEM_DEFS,
  evaluateMainExitEnding,
  generateWorldItems,
  isBreakerSolved,
} from './itemsAndLore';
import {
  animateCaretakerModel,
  createCaretakerModel,
  createDoorMesh,
  createHidingSpotMesh,
  createPropMesh,
  createWorldItemMesh,
  type CaretakerRig,
  type DoorVisual,
  type PropVisual,
} from './sceneModels';
import {
  DEFAULT_SETTINGS,
  loadCheckpoint,
  saveCheckpoint,
} from './storage';
import { createHospitalTextures, type HospitalTextureSet } from './textures';
import type {
  CaretakerState,
  CheckpointData,
  DoorState,
  EndingType,
  GameScreen,
  GameSettings,
  HudSnapshot,
  PlayPhase,
  WorldItemInstance,
  ZoneId,
} from './types';

// Pre-allocated scratch helpers (zero GC inside animation loop)
const _vFwd = new THREE.Vector3();
const _vRight = new THREE.Vector3();
const _vTarget = new THREE.Vector3();
const _rayOrigin = new THREE.Vector2(0, 0);

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

interface CeilingLightFixture {
  x: number;
  z: number;
  zone: ZoneId;
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  phase: number;
  orderIndex: number;
}

export class HospitalEngine {
  private container: HTMLElement;
  private onHudUpdate: (hud: HudSnapshot) => void;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private cctvCamera: THREE.PerspectiveCamera;
  private textures: HospitalTextureSet;
  private audio: HorrorAudioEngine;

  // Dynamic lights
  private hemiLight: THREE.HemisphereLight;
  private flashlight: THREE.SpotLight;
  private flashlightTarget: THREE.Object3D;
  private zoneLightPool: THREE.PointLight[] = [];
  private ceilingFixtures: CeilingLightFixture[] = [];

  // Actors & world visuals
  private caretakerRig: CaretakerRig;
  private distantFigureMesh: THREE.Group;
  private doorVisuals = new Map<string, DoorVisual>();
  private propVisuals = new Map<string, PropVisual>();
  private itemVisuals = new Map<string, { group: THREE.Group; hitProxy: THREE.Mesh }>();
  private dustInstanced: THREE.InstancedMesh;
  private dustPositions: Float32Array;
  private interactableMeshes: THREE.Object3D[] = [];
  private raycaster = new THREE.Raycaster();

  // Simulation state
  private screen: GameScreen = 'title';
  private phase: PlayPhase = 'explore';
  private settings: GameSettings = { ...DEFAULT_SETTINGS };
  private seed = 1994;
  private elapsedSeconds = 0;
  private titleTime = 0;

  // Player state
  private playerX = PLAYER_SPAWN.x;
  private playerZ = PLAYER_SPAWN.z;
  private playerYaw = PLAYER_SPAWN.yaw;
  private playerPitch = 0;
  private eyeHeight = 1.62;
  private health = 100;
  private maxHealth = 100;
  private stamina = 100;
  private battery = 100;
  private flashlightOn = true;
  private crouching = false;
  private hidingSpotId: string | null = null;
  private walkBobPhase = 0;
  private cameraTrauma = 0;
  private damageFlash = 0;
  private invulnTimer = 0;
  private recentNoise = 0;
  private noiseOriginX = PLAYER_SPAWN.x;
  private noiseOriginZ = PLAYER_SPAWN.z;

  // World & progression state
  private doors: DoorState[] = [];
  private worldItems: WorldItemInstance[] = [];
  private inventory: string[] = [];
  private installedComponents: string[] = [];
  private discoveredDocuments: string[] = [];
  private discoveredRecordings: string[] = [];
  private powerRestored = false;
  private archiveUnlocked = false;
  private secretUnlocked = false;
  private breakerSwitches: boolean[] = [false, true, false, false];
  private caretaker: CaretakerState;
  private director: HorrorDirectorState;
  private ending: EndingType | null = null;

  // Cinematic opening state
  private cinematicTimer = 0;
  private cinematicKnocksPlayed = 0;

  // CCTV state
  private activeCctvIndex = 0;
  private cctvStaticTimer = 0;
  private cctvSignalLost = false;
  private cctvAnomalyActive = false;

  // UI feedback
  private activePrompt: { text: string; action: () => void } | null = null;
  private activeNoteId: string | null = null;
  private toastText: string | null = null;
  private toastTimer = 0;
  private subtitleText: string | null = null;
  private subtitleTimer = 0;
  private muted = false;
  private pointerLocked = false;
  private isDraggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private threatIntensity = 0;

  // Input tracking
  private keysHeld = new Set<string>();
  private frameId = 0;
  private disposed = false;
  private lastTimeMs = performance.now();
  private hudEmitAccum = 0;

  constructor(container: HTMLElement, onHudUpdate: (hud: HudSnapshot) => void, settings: GameSettings) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.settings = { ...settings };
    this.isSoftwareGl = detectSoftwareWebGL();
    this.audio = new HorrorAudioEngine();
    this.audio.setVolume(this.settings.volume);

    // Renderer setup (follows Three.js + software WebGL guard)
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = this.settings.brightness;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('data-testid', 'horror-webgl-canvas');
    container.appendChild(this.renderer.domElement);

    // Scene & volumetric fog
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x070a0e);
    this.scene.fog = new THREE.FogExp2(0x070a0e, 0.056);

    // Mandatory procedural RoomEnvironment for realistic metallic glints (subdued for horror)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.32;
    pmrem.dispose();

    // Cameras
    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(72, aspect, 0.08, 56);
    this.cctvCamera = new THREE.PerspectiveCamera(64, 16 / 9, 0.1, 48);

    // Textures
    this.textures = createHospitalTextures(this.renderer);

    // Cool moonlight / hospital gloom ambient fill (warm flashlight contrasts against cool ambient)
    this.hemiLight = new THREE.HemisphereLight(0x526878, 0x161a1e, 0.68);
    this.scene.add(this.hemiLight);

    // Player flashlight SpotLight (calibrated for Three.js r160+ physical attenuation)
    this.flashlight = new THREE.SpotLight(0xfff0d4, 34, 26, Math.PI / 4.1, 0.56, 1.25);
    this.flashlight.castShadow = !this.isSoftwareGl;
    if (!this.isSoftwareGl) {
      this.flashlight.shadow.mapSize.set(1024, 1024);
      this.flashlight.shadow.bias = -0.0005;
      this.flashlight.shadow.camera.near = 0.2;
      this.flashlight.shadow.camera.far = 26;
    }
    this.flashlightTarget = new THREE.Object3D();
    this.scene.add(this.flashlight, this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;

    // Pooled 4 dynamic overhead PointLights
    for (let i = 0; i < 4; i++) {
      const pl = new THREE.PointLight(0xd9e8dc, 9.5, 17, 1.35);
      pl.position.set(0, WALL_HEIGHT - 0.35, 0);
      this.scene.add(pl);
      this.zoneLightPool.push(pl);
    }

    // Build static hospital architecture, props, hiding spots, dust motes
    this.buildHospitalGeometry();
    this.buildStaticPropsAndHiding();
    const dust = this.createDustParticles();
    this.dustInstanced = dust.mesh;
    this.dustPositions = dust.positions;
    this.scene.add(this.dustInstanced);

    // Build Caretaker & Distant Figure phantom
    this.caretakerRig = createCaretakerModel(this.textures);
    this.scene.add(this.caretakerRig.root);

    this.distantFigureMesh = createCaretakerModel(this.textures).root;
    this.distantFigureMesh.visible = false;
    this.scene.add(this.distantFigureMesh);

    // Initialize simulation data
    this.caretaker = createInitialCaretaker(this.seed);
    this.director = createHorrorDirector();
    this.resetWorldData(this.seed);

    // Pre-warm shaders on GPU
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    // Draw the initial Title frame immediately so first paint is never blank
    this.updateTitleBackdrop(0.016);
    this.renderer.render(this.scene, this.camera);
    this.emitHud();
    this.scheduleNextFrame();
  }

  private buildHospitalGeometry(): void {
    // Group floor tiles by material and walls by dominant neighboring zone
    const wallBuckets: Record<ZoneId, Array<{ col: number; row: number }>> = {
      reception: [],
      ward: [],
      theatre: [],
      security: [],
      basement: [],
      archive: [],
      secret: [],
    };
    const floorBuckets: Record<string, Array<{ col: number; row: number }>> = {
      tile: [],
      concrete: [],
      metal: [],
      carpet: [],
    };
    const openCells: Array<{ col: number; row: number; zone: ZoneId }> = [];

    for (let r = 0; r < MAP_ROWS; r++) {
      for (let c = 0; c < MAP_COLS; c++) {
        const ch = getCell(c, r);
        if (ch === '#') {
          // Determine neighboring room zone for appropriate wall texture
          let zone: ZoneId = 'reception';
          const neighbors = [
            getCell(c + 1, r),
            getCell(c - 1, r),
            getCell(c, r + 1),
            getCell(c, r - 1),
          ];
          if (neighbors.includes('O')) zone = 'theatre';
          else if (neighbors.includes('W')) zone = 'ward';
          else if (neighbors.includes('B')) zone = 'basement';
          else if (neighbors.includes('A')) zone = 'archive';
          else if (neighbors.includes('S')) zone = 'security';
          else if (neighbors.includes('X')) zone = 'secret';
          wallBuckets[zone].push({ col: c, row: r });
        } else {
          const wx = (c + 0.5) * TILE_SIZE;
          const wz = (r + 0.5) * TILE_SIZE;
          const mat = getFloorMaterialAt(wx, wz);
          floorBuckets[mat].push({ col: c, row: r });
          openCells.push({ col: c, row: r, zone: getZoneAt(wx, wz) });
        }
      }
    }

    const dummy = new THREE.Object3D();

    // Instanced walls per zone
    const wallGeo = new THREE.BoxGeometry(TILE_SIZE, WALL_HEIGHT, TILE_SIZE);
    const wallMapByZone: Record<ZoneId, THREE.CanvasTexture> = {
      reception: this.textures.wallReception,
      ward: this.textures.wallWard,
      theatre: this.textures.wallTheatre,
      security: this.textures.wallSecurity,
      basement: this.textures.wallBasement,
      archive: this.textures.wallArchive,
      secret: this.textures.wallBasement,
    };

    for (const [zone, cells] of Object.entries(wallBuckets) as Array<[ZoneId, Array<{ col: number; row: number }>]>) {
      if (cells.length === 0) continue;
      const mat = new THREE.MeshStandardMaterial({
        map: wallMapByZone[zone],
        bumpMap: this.textures.wallBump,
        bumpScale: 0.04,
        color: 0xffffff,
        roughness: zone === 'theatre' ? 0.48 : 0.84,
        metalness: zone === 'secret' ? 0.25 : 0.05,
      });
      const inst = new THREE.InstancedMesh(wallGeo, mat, cells.length);
      inst.receiveShadow = true;
      inst.castShadow = !this.isSoftwareGl;
      cells.forEach((cell, idx) => {
        dummy.position.set((cell.col + 0.5) * TILE_SIZE, WALL_HEIGHT / 2, (cell.row + 0.5) * TILE_SIZE);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        inst.setMatrixAt(idx, dummy.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      this.scene.add(inst);
    }

    // Instanced floors per material
    const floorGeo = new THREE.PlaneGeometry(TILE_SIZE, TILE_SIZE);
    const floorTexByMat: Record<string, { map: THREE.CanvasTexture; roughness: number; metalness: number }> = {
      tile: { map: this.textures.floorTile, roughness: 0.45, metalness: 0.08 },
      concrete: { map: this.textures.floorConcrete, roughness: 0.88, metalness: 0.04 },
      metal: { map: this.textures.floorMetal, roughness: 0.42, metalness: 0.68 },
      carpet: { map: this.textures.floorCarpet, roughness: 0.96, metalness: 0.0 },
    };

    for (const [matKey, cells] of Object.entries(floorBuckets)) {
      if (cells.length === 0) continue;
      const cfg = floorTexByMat[matKey];
      const mat = new THREE.MeshStandardMaterial({
        map: cfg.map,
        bumpMap: this.textures.floorBump,
        bumpScale: 0.03,
        color: 0xffffff,
        roughness: cfg.roughness,
        metalness: cfg.metalness,
      });
      const inst = new THREE.InstancedMesh(floorGeo, mat, cells.length);
      inst.receiveShadow = true;
      cells.forEach((cell, idx) => {
        dummy.position.set((cell.col + 0.5) * TILE_SIZE, 0, (cell.row + 0.5) * TILE_SIZE);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        inst.setMatrixAt(idx, dummy.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      this.scene.add(inst);
    }

    // Instanced Ceiling
    const ceilingMat = new THREE.MeshStandardMaterial({
      map: this.textures.ceilingTile,
      color: 0xffffff,
      roughness: 0.9,
      metalness: 0.04,
    });
    const ceilingInst = new THREE.InstancedMesh(floorGeo, ceilingMat, openCells.length);
    openCells.forEach((cell, idx) => {
      dummy.position.set((cell.col + 0.5) * TILE_SIZE, WALL_HEIGHT, (cell.row + 0.5) * TILE_SIZE);
      dummy.rotation.set(Math.PI / 2, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      ceilingInst.setMatrixAt(idx, dummy.matrix);
    });
    ceilingInst.instanceMatrix.needsUpdate = true;
    ceilingInst.computeBoundingSphere();
    this.scene.add(ceilingInst);

    // Overhead fluorescent strip fixtures placed rhythmically across corridors & rooms
    const fixtureCoords: Array<{ col: number; row: number; zone: ZoneId }> = [
      { col: 11, row: 19, zone: 'reception' },
      { col: 11, row: 15, zone: 'reception' },
      { col: 11, row: 10, zone: 'reception' },
      { col: 18, row: 19, zone: 'reception' },
      { col: 4, row: 14, zone: 'ward' },
      { col: 4, row: 18, zone: 'ward' },
      { col: 4, row: 8, zone: 'theatre' },
      { col: 20, row: 14, zone: 'security' },
      { col: 20, row: 9, zone: 'basement' },
      { col: 20, row: 3, zone: 'basement' },
      { col: 11, row: 3, zone: 'archive' },
      { col: 3, row: 3, zone: 'secret' },
    ];

    const housingMat = new THREE.MeshStandardMaterial({ color: 0x26292c, roughness: 0.5, metalness: 0.6 });
    const housingGeo = new THREE.BoxGeometry(1.25, 0.08, 0.28);
    const tubeGeo = new THREE.BoxGeometry(1.12, 0.05, 0.14);

    fixtureCoords.forEach((fc, idx) => {
      const fx = (fc.col + 0.5) * TILE_SIZE;
      const fz = (fc.row + 0.5) * TILE_SIZE;
      const housing = new THREE.Mesh(housingGeo, housingMat);
      housing.position.set(fx, WALL_HEIGHT - 0.05, fz);
      this.scene.add(housing);

      const tubeMat = new THREE.MeshStandardMaterial({
        color: 0xdbeee4,
        emissive: 0xbce3d2,
        emissiveIntensity: 1.4,
        roughness: 0.2,
      });
      const tube = new THREE.Mesh(tubeGeo, tubeMat);
      tube.position.set(fx, WALL_HEIGHT - 0.1, fz);
      this.scene.add(tube);

      this.ceilingFixtures.push({
        x: fx,
        z: fz,
        zone: fc.zone,
        mesh: tube,
        mat: tubeMat,
        phase: idx * 2.17,
        orderIndex: idx,
      });
    });

    // Overhead rusty pipes in Basement tunnels for strong environmental identity
    const pipeMat = new THREE.MeshStandardMaterial({ color: 0x4f3529, roughness: 0.72, metalness: 0.55 });
    const pipeGeo = new THREE.CylinderGeometry(0.09, 0.09, 18, 8);
    for (const px of [18.2 * TILE_SIZE, 22.8 * TILE_SIZE]) {
      const pipe = new THREE.Mesh(pipeGeo, pipeMat);
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(px, WALL_HEIGHT - 0.22, 5.5 * TILE_SIZE);
      this.scene.add(pipe);
    }

    // Illuminated red EXIT sign above South Main Exit double doors
    const exitSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.26, 0.12),
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xdc2626,
        emissiveIntensity: 1.8,
        roughness: 0.3,
      })
    );
    exitSign.position.set(11.5 * TILE_SIZE, 2.86, 20.85 * TILE_SIZE);
    this.scene.add(exitSign);

    // Overhead hanging hospital wayfinding sign in Reception corridor
    const signCanvas = document.createElement('canvas');
    signCanvas.width = 512;
    signCanvas.height = 96;
    const sCtx = signCanvas.getContext('2d')!;
    sCtx.fillStyle = '#151b1a';
    sCtx.fillRect(0, 0, 512, 96);
    sCtx.strokeStyle = '#5c6662';
    sCtx.lineWidth = 4;
    sCtx.strokeRect(4, 4, 504, 88);
    sCtx.fillStyle = '#e5e0d4';
    sCtx.font = 'bold 20px monospace';
    sCtx.textAlign = 'center';
    sCtx.fillText('< WARD B   |   ARCHIVE ^   |   SECURITY >', 256, 55);
    const signTex = new THREE.CanvasTexture(signCanvas);
    signTex.colorSpace = THREE.SRGBColorSpace;
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.52, 0.08),
      new THREE.MeshStandardMaterial({
        map: signTex,
        emissiveMap: signTex,
        emissive: 0xbcd4c8,
        emissiveIntensity: 0.48,
        roughness: 0.4,
      })
    );
    signBoard.position.set(11.5 * TILE_SIZE, 2.75, 14.2 * TILE_SIZE);
    const rodGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.55, 6);
    const rodL = new THREE.Mesh(rodGeo, housingMat);
    rodL.position.set(11.5 * TILE_SIZE - 1.2, 3.18, 14.2 * TILE_SIZE);
    const rodR = new THREE.Mesh(rodGeo, housingMat);
    rodR.position.set(11.5 * TILE_SIZE + 1.2, 3.18, 14.2 * TILE_SIZE);
    this.scene.add(signBoard, rodL, rodR);
  }

  private buildStaticPropsAndHiding(): void {
    // Doors
    for (const def of INITIAL_DOORS) {
      const vis = createDoorMesh(def, this.textures);
      this.scene.add(vis.group);
      this.doorVisuals.set(def.id, vis);
      this.interactableMeshes.push(vis.hitProxy);
    }

    // Props
    for (const p of STATIC_PROPS) {
      const vis = createPropMesh(p, this.textures);
      this.scene.add(vis.group);
      this.propVisuals.set(p.id, vis);
      if (vis.hitProxy) {
        this.interactableMeshes.push(vis.hitProxy);
      }
    }

    // Hiding Spots
    for (const spot of HIDING_SPOTS) {
      const { group, hitProxy } = createHidingSpotMesh(spot, this.textures);
      this.scene.add(group);
      this.interactableMeshes.push(hitProxy);
    }
  }

  private createDustParticles(): { mesh: THREE.InstancedMesh; positions: Float32Array } {
    const count = 90;
    const geo = new THREE.PlaneGeometry(0.035, 0.035);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xbcc5be,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.frustumCulled = false;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (2 + Math.random() * (MAP_COLS - 4)) * TILE_SIZE;
      positions[i * 3 + 1] = 0.4 + Math.random() * 2.6;
      positions[i * 3 + 2] = (2 + Math.random() * (MAP_ROWS - 4)) * TILE_SIZE;
    }
    return { mesh, positions };
  }

  private rebuildWorldItemMeshes(): void {
    // Clean old item meshes from scene & interactables
    for (const vis of this.itemVisuals.values()) {
      this.scene.remove(vis.group);
      const idx = this.interactableMeshes.indexOf(vis.hitProxy);
      if (idx >= 0) this.interactableMeshes.splice(idx, 1);
    }
    this.itemVisuals.clear();

    for (const inst of this.worldItems) {
      if (inst.collected) continue;
      const vis = createWorldItemMesh(inst);
      this.scene.add(vis.group);
      this.itemVisuals.set(inst.id, vis);
      this.interactableMeshes.push(vis.hitProxy);
    }
  }

  private resetWorldData(seed: number): void {
    this.seed = seed;
    this.elapsedSeconds = 0;
    this.playerX = PLAYER_SPAWN.x;
    this.playerZ = PLAYER_SPAWN.z;
    this.playerYaw = PLAYER_SPAWN.yaw;
    this.playerPitch = 0;
    this.eyeHeight = 1.62;
    this.health = 100;
    this.stamina = 100;
    this.battery = 100;
    this.flashlightOn = true;
    this.crouching = false;
    this.hidingSpotId = null;
    this.inventory = [];
    this.installedComponents = [];
    this.discoveredDocuments = [];
    this.discoveredRecordings = [];
    this.powerRestored = false;
    this.archiveUnlocked = false;
    this.secretUnlocked = false;
    this.breakerSwitches = [false, true, false, false];
    this.ending = null;
    this.activeNoteId = null;
    this.cameraTrauma = 0;
    this.damageFlash = 0;
    this.invulnTimer = 0;
    this.threatIntensity = 0;

    this.doors = INITIAL_DOORS.map((d) => ({ ...d, isOpen: false, openProgress: 0 }));
    this.worldItems = generateWorldItems(seed);
    this.caretaker = createInitialCaretaker(seed);
    this.director = createHorrorDirector();

    this.rebuildWorldItemMeshes();
    this.syncExitConsoleBulbs();
  }

  // ---- PUBLIC CONTROL API FOR REACT SHELL ----

  public startNewGame(skipCinematic = false, fromUserGesture = true): void {
    if (fromUserGesture) {
      this.audio.unlock();
      this.audio.setPaused(false);
    }
    const nextSeed = skipCinematic ? 1994 : Math.floor(Date.now() % 99999) + 100;
    this.resetWorldData(nextSeed);
    this.keysHeld.clear();
    this.screen = 'playing';
    this.phase = skipCinematic ? 'explore' : 'cinematic';
    this.cinematicTimer = 0;
    this.cinematicKnocksPlayed = 0;
    document.body.dataset.state = 'playing';
    if (skipCinematic) {
      this.showToast('Find 5 Escape Components to unlock the Main Exit.', 5.0);
    }
    this.emitHud();
  }

  public continueFromCheckpoint(): boolean {
    const cp = loadCheckpoint();
    if (!cp) return false;
    this.audio.unlock();
    this.audio.setPaused(false);
    this.resetWorldData(cp.seed);

    this.elapsedSeconds = cp.elapsedSeconds;
    this.playerX = cp.playerX;
    this.playerZ = cp.playerZ;
    this.playerYaw = cp.playerYaw;
    this.health = cp.health;
    this.stamina = cp.stamina;
    this.battery = cp.battery;
    this.flashlightOn = cp.flashlightOn;
    this.inventory = [...cp.inventory];
    this.installedComponents = [...cp.installedComponents];
    this.discoveredDocuments = [...cp.discoveredDocuments];
    this.discoveredRecordings = [...cp.discoveredRecordings];
    this.powerRestored = cp.powerRestored;
    this.archiveUnlocked = cp.archiveUnlocked;
    this.secretUnlocked = cp.secretUnlocked;
    if (cp.powerRestored) this.breakerSwitches = [true, false, true, true];

    for (const item of this.worldItems) {
      if (cp.collectedWorldItemIds.includes(item.id)) {
        item.collected = true;
      }
    }
    this.rebuildWorldItemMeshes();

    for (const d of this.doors) {
      if (cp.unlockedDoorIds.includes(d.id)) d.locked = false;
      if (cp.openDoorIds.includes(d.id)) {
        d.isOpen = true;
        d.openProgress = 1;
      }
    }
    this.caretaker.x = cp.caretakerX;
    this.caretaker.z = cp.caretakerZ;
    this.syncExitConsoleBulbs();

    this.keysHeld.clear();
    this.screen = 'playing';
    this.phase = 'explore';
    document.body.dataset.state = 'playing';
    this.showToast('Checkpoint restored.', 3.2);
    this.emitHud();
    return true;
  }

  public saveCurrentCheckpoint(): boolean {
    const data: CheckpointData = {
      version: 1,
      savedAt: Date.now(),
      seed: this.seed,
      difficulty: this.settings.difficulty,
      elapsedSeconds: this.elapsedSeconds,
      playerX: this.playerX,
      playerZ: this.playerZ,
      playerYaw: this.playerYaw,
      health: this.health,
      stamina: this.stamina,
      battery: this.battery,
      flashlightOn: this.flashlightOn,
      inventory: [...this.inventory],
      installedComponents: [...this.installedComponents],
      collectedWorldItemIds: this.worldItems.filter((w) => w.collected).map((w) => w.id),
      unlockedDoorIds: this.doors.filter((d) => !d.locked).map((d) => d.id),
      openDoorIds: this.doors.filter((d) => d.isOpen).map((d) => d.id),
      powerRestored: this.powerRestored,
      archiveUnlocked: this.archiveUnlocked,
      secretUnlocked: this.secretUnlocked,
      discoveredDocuments: [...this.discoveredDocuments],
      discoveredRecordings: [...this.discoveredRecordings],
      caretakerX: this.caretaker.x,
      caretakerZ: this.caretaker.z,
    };
    const ok = saveCheckpoint(data);
    if (ok) this.showToast('Checkpoint saved to facility ledger.', 3.0);
    this.emitHud();
    return ok;
  }

  public skipCinematic(): void {
    if (this.screen === 'playing' && this.phase === 'cinematic') {
      this.phase = 'explore';
      this.playerX = PLAYER_SPAWN.x;
      this.playerZ = PLAYER_SPAWN.z;
      this.playerYaw = PLAYER_SPAWN.yaw;
      this.playerPitch = 0;
      this.eyeHeight = 1.62;
      this.showToast('Find 5 Escape Components to unlock the Main Exit.', 5.0);
      this.emitHud();
    }
  }

  public setPaused(paused: boolean): void {
    if (this.screen === 'title' || this.screen === 'gameover') return;
    if (paused) {
      this.screen = 'paused';
      document.body.dataset.state = 'paused';
      this.keysHeld.clear();
      this.exitPointerLock();
      this.audio.setPaused(true);
    } else {
      this.screen = 'playing';
      document.body.dataset.state = 'playing';
      this.audio.setPaused(false);
    }
    this.emitHud();
  }

  public returnToTitle(): void {
    this.exitPointerLock();
    this.keysHeld.clear();
    this.screen = 'title';
    this.phase = 'explore';
    this.ending = null;
    document.body.dataset.state = 'title';
    this.audio.setPaused(true);
    this.emitHud();
  }

  public updateSettings(next: GameSettings): void {
    this.settings = { ...next };
    this.audio.setVolume(this.settings.volume);
    this.renderer.toneMappingExposure = this.settings.brightness;
    this.emitHud();
  }

  public toggleMute(): void {
    this.muted = !this.muted;
    this.audio.setMuted(this.muted);
    this.emitHud();
  }

  public toggleInventory(): void {
    if (this.screen !== 'playing' || this.phase === 'cinematic') return;
    if (this.phase === 'inventory' || this.phase === 'note') {
      this.phase = 'explore';
      this.activeNoteId = null;
    } else {
      this.phase = 'inventory';
      this.exitPointerLock();
      this.keysHeld.clear();
    }
    this.emitHud();
  }

  public closeSubModal(): void {
    if (this.screen !== 'playing') return;
    this.phase = 'explore';
    this.activeNoteId = null;
    this.emitHud();
  }

  public useConsumable(itemId: string): void {
    const idx = this.inventory.indexOf(itemId);
    if (idx < 0) return;
    if (itemId === 'battery_cell') {
      this.inventory.splice(idx, 1);
      this.battery = Math.min(100, this.battery + 45);
      this.audio.playPickup();
      this.showToast('Flashlight batteries replaced (+45%).', 3.0);
    } else if (itemId === 'medical_bandage') {
      this.inventory.splice(idx, 1);
      this.health = Math.min(this.maxHealth, this.health + 45);
      this.audio.playPickup();
      this.showToast('Wounds bandaged (+45 Health).', 3.0);
    }
    this.emitHud();
  }

  public playRecording(noteId: string): void {
    const def = ITEM_DEFS[noteId];
    if (!def || (!def.transcript && !def.clueText)) return;
    this.audio.unlock();
    if (def.transcript) {
      this.audio.playIntercomChime();
    }
    this.activeNoteId = noteId;
    this.phase = 'note';
    this.emitHud();
  }

  public selectCctvCamera(idx: number): void {
    this.activeCctvIndex = Math.max(0, Math.min(CCTV_CAMERAS.length - 1, idx));
    this.audio.playFlashlightClick();
    // Occasional eerie camera static burst or anomaly when switching feeds
    this.cctvSignalLost = Math.random() < 0.14;
    this.cctvStaticTimer = this.cctvSignalLost ? 1.8 : 0;
    this.cctvAnomalyActive = !this.cctvSignalLost && Math.random() < 0.35;
    this.emitHud();
  }

  public getCctvStatus(): {
    index: number;
    signalLost: boolean;
    anomalyActive: boolean;
    archiveUnlocked: boolean;
    powerRestored: boolean;
  } {
    return {
      index: this.activeCctvIndex,
      signalLost: this.cctvSignalLost,
      anomalyActive: this.cctvAnomalyActive,
      archiveUnlocked: this.archiveUnlocked,
      powerRestored: this.powerRestored,
    };
  }

  public triggerArchiveRemoteUnlock(): void {
    if (!this.powerRestored) {
      this.showToast('Main Substation offline. Restore Basement Circuit Breakers first.', 4.0);
      this.audio.playBreakerClunk(false);
      this.emitHud();
      return;
    }
    this.archiveUnlocked = true;
    for (const d of this.doors) {
      if (d.requiresSecurityUnlock) {
        d.locked = false;
        d.isOpen = true;
      }
    }
    this.audio.playBreakerClunk(true);
    this.audio.playDoorCreak(0.7);
    this.emitNoise(this.playerX, this.playerZ, 0.9);
    this.showToast('Underground Archive Blast Doors unlocked!', 4.2);
    this.saveCurrentCheckpoint();
    this.emitHud();
  }

  public toggleBreakerSwitch(index: number): void {
    if (index < 0 || index >= this.breakerSwitches.length) return;
    if (!this.inventory.includes('breaker_fuse') && !this.powerRestored) {
      this.showToast('Substation Relay Fuse missing! Search Basement tunnels.', 3.8);
      this.audio.playBreakerClunk(false);
      this.emitHud();
      return;
    }
    this.breakerSwitches[index] = !this.breakerSwitches[index];
    const solved = isBreakerSolved(this.breakerSwitches);
    this.audio.playBreakerClunk(solved);
    this.emitNoise(this.playerX, this.playerZ, 0.95);

    if (solved && !this.powerRestored) {
      this.powerRestored = true;
      this.showToast('Facility Power Restored! Security Archive Override now online.', 4.8);
      this.saveCurrentCheckpoint();
    }
    this.emitHud();
  }

  public requestPointerLock(): void {
    if (this.screen === 'playing' && this.phase === 'explore') {
      this.audio.unlock();
      try {
        this.renderer.domElement.requestPointerLock?.();
      } catch {
        // Fallback drag-look works seamlessly if PointerLock blocked
      }
    }
  }

  private exitPointerLock(): void {
    try {
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
    } catch {
      // Ignore
    }
  }

  private showToast(msg: string, duration = 3.5): void {
    this.toastText = msg;
    this.toastTimer = duration;
  }

  private showSubtitle(msg: string, duration = 4.5): void {
    this.subtitleText = msg;
    this.subtitleTimer = duration;
  }

  private emitNoise(x: number, z: number, level: number): void {
    if (level >= this.recentNoise) {
      this.recentNoise = level;
      this.noiseOriginX = x;
      this.noiseOriginZ = z;
    }
  }

  private syncExitConsoleBulbs(): void {
    const consoleProp = this.propVisuals.get('prop_exit_console');
    const bulbs = consoleProp?.extra?.exitBulbs;
    if (!bulbs) return;
    for (let i = 0; i < bulbs.length; i++) {
      const mat = bulbs[i].material as THREE.MeshStandardMaterial;
      const installed = i < this.installedComponents.length;
      mat.color.setHex(installed ? 0x22c55e : 0xef4444);
      mat.emissive.setHex(installed ? 0x15803d : 0x7f1d1d);
    }
    const exitDoor = this.doors.find((d) => d.isExit);
    if (exitDoor) {
      exitDoor.locked = this.installedComponents.length < ESCAPE_COMPONENT_IDS.length;
    }
  }

  // ---- INTERACTION SYSTEM ----

  private updateInteractionTarget(): void {
    if (this.screen !== 'playing' || this.phase !== 'explore') {
      this.activePrompt = null;
      return;
    }

    if (this.hidingSpotId) {
      this.activePrompt = {
        text: '[E / C] Exit Hiding Spot',
        action: () => this.leaveHidingSpot(),
      };
      return;
    }

    this.raycaster.setFromCamera(_rayOrigin, this.camera);
    this.raycaster.far = 3.2;
    const hits = this.raycaster.intersectObjects(this.interactableMeshes, false);
    if (hits.length === 0) {
      this.activePrompt = null;
      return;
    }

    const hit = hits[0].object;
    const data = hit.userData as { interactType?: string; id?: string; itemId?: string; label?: string };

    if (data.interactType === 'item' && data.id && data.itemId) {
      const def = ITEM_DEFS[data.itemId];
      if (!def) return;
      this.activePrompt = {
        text: `[E] Pick up ${def.name}`,
        action: () => this.collectWorldItem(data.id!),
      };
    } else if (data.interactType === 'door' && data.id) {
      const door = this.doors.find((d) => d.id === data.id);
      if (!door) return;
      if (door.isExit) {
        const ready = this.installedComponents.length >= ESCAPE_COMPONENT_IDS.length;
        this.activePrompt = {
          text: ready
            ? '[E] Open Main Hospital Exit — ESCAPE'
            : `Main Exit Sealed (${this.installedComponents.length}/5 Components Installed)`,
          action: () => this.interactWithDoor(door),
        };
      } else if (door.locked) {
        const reqName = door.requiredItemId ? ITEM_DEFS[door.requiredItemId]?.name : null;
        const hint = door.isSecret
          ? this.inventory.includes('archive_cipher')
            ? '[E] Unlock Hidden Observation Panel'
            : 'Locked — Hidden mechanism inside Archive'
          : door.requiresSecurityUnlock
            ? 'Sealed — Requires Power & Security Room Override'
            : reqName && this.inventory.includes(door.requiredItemId!)
              ? `[E] Unlock ${door.label} (${reqName})`
              : `Locked — Requires ${reqName ?? 'Access Override'}`;
        this.activePrompt = { text: hint, action: () => this.interactWithDoor(door) };
      } else {
        this.activePrompt = {
          text: `[E] ${door.isOpen ? 'Close' : 'Open'} ${door.label}`,
          action: () => this.interactWithDoor(door),
        };
      }
    } else if (data.interactType === 'hide' && data.id) {
      const spot = HIDING_SPOTS.find((s) => s.id === data.id);
      if (!spot) return;
      this.activePrompt = {
        text: `[E] Hide in ${spot.label}`,
        action: () => this.enterHidingSpot(spot.id),
      };
    } else if (data.interactType === 'cctv') {
      this.activePrompt = {
        text: '[E] Access CCTV Security Terminal',
        action: () => {
          this.phase = 'cctv';
          this.exitPointerLock();
          this.keysHeld.clear();
          this.audio.playFlashlightClick();
          this.emitHud();
        },
      };
    } else if (data.interactType === 'breaker') {
      this.activePrompt = {
        text: this.powerRestored
          ? '[E] Inspect Circuit Breaker Panel (Power Online)'
          : '[E] Operate Basement Circuit Breaker Panel',
        action: () => {
          this.phase = 'breaker';
          this.exitPointerLock();
          this.keysHeld.clear();
          this.audio.playFlashlightClick();
          this.emitHud();
        },
      };
    } else if (data.interactType === 'exit_console') {
      const carriedComponents = ESCAPE_COMPONENT_IDS.filter(
        (id) => this.inventory.includes(id) && !this.installedComponents.includes(id)
      );
      this.activePrompt = {
        text:
          carriedComponents.length > 0
            ? `[E] Install ${ITEM_DEFS[carriedComponents[0]].name} (${this.installedComponents.length}/5)`
            : `Main Exit Console (${this.installedComponents.length}/5 Components Installed)`,
        action: () => this.interactExitConsole(),
      };
    } else if (data.interactType === 'secret_terminal') {
      this.activePrompt = {
        text: '[E] Activate Observation Chamber 0 Terminal',
        action: () => this.triggerEnding('loop'),
      };
    }
  }

  private collectWorldItem(worldId: string): void {
    const inst = this.worldItems.find((w) => w.id === worldId && !w.collected);
    if (!inst) return;
    inst.collected = true;
    const vis = this.itemVisuals.get(worldId);
    if (vis) {
      this.scene.remove(vis.group);
      const idx = this.interactableMeshes.indexOf(vis.hitProxy);
      if (idx >= 0) this.interactableMeshes.splice(idx, 1);
      this.itemVisuals.delete(worldId);
    }

    const def = ITEM_DEFS[inst.itemId];
    this.audio.playPickup();

    if (def.category === 'document') {
      if (!this.discoveredDocuments.includes(def.id)) {
        this.discoveredDocuments.push(def.id);
      }
      this.activeNoteId = def.id;
      this.phase = 'note';
      this.exitPointerLock();
      this.keysHeld.clear();
    } else if (def.category === 'recording') {
      if (!this.discoveredRecordings.includes(def.id)) {
        this.discoveredRecordings.push(def.id);
      }
      this.audio.playIntercomChime();
      this.activeNoteId = def.id;
      this.phase = 'note';
      this.exitPointerLock();
      this.keysHeld.clear();
      this.saveCurrentCheckpoint();
    } else {
      this.inventory.push(def.id);
      this.showToast(`Acquired: ${def.name}`, 3.5);
      if (def.category === 'component' || def.category === 'key') {
        this.saveCurrentCheckpoint();
      }
    }
    this.emitHud();
  }

  private interactWithDoor(door: DoorState): void {
    if (door.isExit) {
      const ending = evaluateMainExitEnding(this.installedComponents, this.discoveredRecordings);
      if (ending) {
        this.triggerEnding(ending);
      } else {
        this.audio.playBreakerClunk(false);
        this.showToast(
          `Main Exit sealed. Install all 5 components at the Exit Console (${this.installedComponents.length}/5).`,
          4.0
        );
      }
      this.emitHud();
      return;
    }

    if (door.locked) {
      if (door.isSecret) {
        if (this.inventory.includes('archive_cipher')) {
          door.locked = false;
          door.isOpen = true;
          this.secretUnlocked = true;
          this.audio.playDoorCreak(1.0);
          this.showToast('Hidden Observation Panel slides open...', 4.0);
          this.saveCurrentCheckpoint();
        } else {
          this.audio.playBreakerClunk(false);
          this.showToast('A concealed iron latch sits flush in the archive wall.', 3.2);
        }
      } else if (door.requiresSecurityUnlock) {
        this.audio.playBreakerClunk(false);
        this.showToast('Blast Door locked electronically. Use the Security Room CCTV terminal.', 4.0);
      } else if (door.requiredItemId && this.inventory.includes(door.requiredItemId)) {
        door.locked = false;
        door.isOpen = true;
        this.audio.playDoorCreak(1.0);
        this.emitNoise(this.playerX, this.playerZ, 0.72);
        this.showToast(`Unlocked ${door.label}.`, 3.0);
        this.saveCurrentCheckpoint();
      } else {
        this.audio.playBreakerClunk(false);
        const req = door.requiredItemId ? ITEM_DEFS[door.requiredItemId]?.name : 'a key';
        this.showToast(`Locked. Requires ${req}.`, 3.2);
      }
    } else {
      door.isOpen = !door.isOpen;
      this.audio.playDoorCreak(1.0);
      this.emitNoise(this.playerX, this.playerZ, 0.65);
    }
    this.emitHud();
  }

  private interactExitConsole(): void {
    const carried = ESCAPE_COMPONENT_IDS.filter(
      (id) => this.inventory.includes(id) && !this.installedComponents.includes(id)
    );
    if (carried.length === 0) {
      this.audio.playBreakerClunk(false);
      this.showToast(
        `Main Exit Console: ${this.installedComponents.length}/5 components installed. Search all hospital wings.`,
        4.0
      );
      this.emitHud();
      return;
    }

    const compId = carried[0];
    this.installedComponents.push(compId);
    const invIdx = this.inventory.indexOf(compId);
    if (invIdx >= 0) this.inventory.splice(invIdx, 1);
    this.syncExitConsoleBulbs();
    this.audio.playBreakerClunk(true);
    this.emitNoise(this.playerX, this.playerZ, 0.88);

    if (this.installedComponents.length >= ESCAPE_COMPONENT_IDS.length) {
      this.showToast('All 5 components installed! Main Exit Doors unlocked — LEAVE NOW!', 5.5);
    } else {
      this.showToast(
        `Installed ${ITEM_DEFS[compId].name} (${this.installedComponents.length}/5).`,
        3.5
      );
    }
    this.saveCurrentCheckpoint();
    this.emitHud();
  }

  private enterHidingSpot(spotId: string): void {
    const spot = HIDING_SPOTS.find((s) => s.id === spotId);
    if (!spot) return;
    this.hidingSpotId = spot.id;
    this.playerX = spot.x;
    this.playerZ = spot.z;
    this.playerYaw = spot.facingYaw;
    this.playerPitch = 0;
    this.crouching = true;
    this.audio.playDoorCreak(0.5);
    this.showToast(`Hiding inside ${spot.label}. Turn off flashlight [F] to stay unseen.`, 3.5);
    this.emitHud();
  }

  private leaveHidingSpot(): void {
    if (!this.hidingSpotId) return;
    const spot = HIDING_SPOTS.find((s) => s.id === this.hidingSpotId);
    this.hidingSpotId = null;
    if (spot) {
      this.playerX = spot.exitX;
      this.playerZ = spot.exitZ;
    }
    this.crouching = false;
    this.audio.playDoorCreak(0.45);
    this.emitHud();
  }

  private triggerEnding(ending: EndingType): void {
    this.ending = ending;
    this.screen = 'gameover';
    document.body.dataset.state = 'gameover';
    this.exitPointerLock();
    this.keysHeld.clear();
    if (ending === 'caught') {
      this.audio.playScareSting(true);
    } else {
      this.audio.playIntercomChime();
    }
    this.emitHud();
  }

  // ---- MAIN SIMULATION & RENDER LOOP ----

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTimeMs) / 1000;
    this.lastTimeMs = now;
    const totalDt = Math.min(Math.max(rawDt, 0.001), 0.16);

    if (this.screen === 'title') {
      this.updateTitleBackdrop(totalDt);
    } else if (this.screen === 'playing') {
      // Sub-step physics at <= 0.05s so movement stays real-time on software WebGL with zero wall tunneling
      let remaining = totalDt;
      while (remaining > 0.0001) {
        const step = Math.min(remaining, 0.05);
        this.updatePlaying(step);
        remaining -= step;
      }
    }

    // Choose live camera (CCTV security camera feed vs First-Person player camera)
    if (this.screen === 'playing' && this.phase === 'cctv') {
      this.updateCctvCamera(Math.min(totalDt, 0.05));
      this.renderer.render(this.scene, this.cctvCamera);
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    this.scheduleNextFrame();
  };

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = window.requestAnimationFrame(this.tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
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

  private updateTitleBackdrop(dt: number): void {
    this.titleTime += dt;
    // Dramatic diagonal horror camera framing Reception Desk, hanging sign, and The Caretaker on the right 2/3
    const camX = 10.6 * TILE_SIZE + Math.sin(this.titleTime * 0.25) * 0.7;
    const camZ = 18.2 * TILE_SIZE + Math.cos(this.titleTime * 0.18) * 0.45;
    this.camera.position.set(camX, 1.52 + Math.sin(this.titleTime * 0.7) * 0.03, camZ);
    this.camera.lookAt(12.4 * TILE_SIZE, 1.38, 12.6 * TILE_SIZE);

    // Warm flashlight beam sweeping across Reception Desk & distant Caretaker silhouette
    this.flashlight.intensity = 32;
    this.flashlight.position.set(camX + 0.4, 1.48, camZ);
    this.flashlightTarget.position.set(12.2 * TILE_SIZE, 1.3, 12.2 * TILE_SIZE);

    this.updateLightingAndDust(dt, 11.8 * TILE_SIZE, 15.0 * TILE_SIZE, false);
    // The Caretaker looming eerily beneath the flickering corridor light ahead-right
    this.caretaker.x = 12.3 * TILE_SIZE + Math.sin(this.titleTime * 0.28) * 0.65;
    this.caretaker.z = 11.8 * TILE_SIZE;
    this.caretaker.yaw = Math.sin(this.titleTime * 0.28) * 0.25;
    this.caretaker.headTilt = Math.sin(this.titleTime * 2.4) * 0.22;
    this.caretaker.stridePhase += dt * 1.1;
    animateCaretakerModel(this.caretakerRig, this.caretaker, this.titleTime);
  }

  private updatePlaying(dt: number): void {
    if (this.phase === 'cinematic') {
      this.updateCinematicOpening(dt);
      return;
    }

    this.elapsedSeconds += dt;
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastText = null;
    }
    if (this.subtitleTimer > 0) {
      this.subtitleTimer -= dt;
      if (this.subtitleTimer <= 0) this.subtitleText = null;
    }
    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 1.8);
    if (this.cameraTrauma > 0) this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 1.6);

    const profile = DIFFICULTY_PROFILES[this.settings.difficulty];
    const canMove = this.phase === 'explore' && !this.hidingSpotId;

    // Player movement & stamina
    let moveForward = 0;
    let moveRight = 0;
    if (canMove) {
      if (this.keysHeld.has('ArrowUp') || this.keysHeld.has('KeyW')) moveForward += 1;
      if (this.keysHeld.has('ArrowDown') || this.keysHeld.has('KeyS')) moveForward -= 1;
      if (this.keysHeld.has('ArrowRight') || this.keysHeld.has('KeyD')) moveRight += 1;
      if (this.keysHeld.has('ArrowLeft') || this.keysHeld.has('KeyA')) moveRight -= 1;
      // Optional keyboard turn Q / E-free? Keep Q/Z or ArrowLeft/Right as strafe per standard FPS
    }

    const moving = moveForward !== 0 || moveRight !== 0;
    const wantsRun =
      canMove &&
      moving &&
      !this.crouching &&
      (this.keysHeld.has('ShiftLeft') || this.keysHeld.has('ShiftRight')) &&
      this.stamina > 6;

    if (wantsRun) {
      this.stamina = Math.max(0, this.stamina - dt * 22);
    } else {
      this.stamina = Math.min(100, this.stamina + dt * (moving ? 9 : 16));
    }

    const baseSpeed = this.crouching ? 1.85 : wantsRun ? 5.15 : 3.25;
    if (moving) {
      const len = Math.hypot(moveForward, moveRight);
      const nf = moveForward / len;
      const nr = moveRight / len;

      // Forward direction from playerYaw (0 = -Z)
      const sinY = Math.sin(this.playerYaw);
      const cosY = Math.cos(this.playerYaw);
      const vx = (-sinY * nf + cosY * nr) * baseSpeed * dt;
      const vz = (-cosY * nf - sinY * nr) * baseSpeed * dt;

      const resolved = resolveCircleMapCollision(
        this.playerX + vx,
        this.playerZ + vz,
        0.38,
        this.doors,
        false
      );
      const actualDist = Math.hypot(resolved.x - this.playerX, resolved.z - this.playerZ);
      this.playerX = resolved.x;
      this.playerZ = resolved.z;

      // Gait-synced camera bob & material footsteps
      const prevStep = Math.floor(this.walkBobPhase / Math.PI);
      this.walkBobPhase += actualDist * (wantsRun ? 2.45 : 2.1);
      const currStep = Math.floor(this.walkBobPhase / Math.PI);
      if (currStep !== prevStep) {
        const mat = getFloorMaterialAt(this.playerX, this.playerZ);
        const vol = this.crouching ? 0.35 : wantsRun ? 1.15 : 0.72;
        this.audio.playFootstep(mat, vol, 1.0);
      }

      const moveNoise = this.crouching ? 0.08 : wantsRun ? 0.92 : 0.28;
      this.emitNoise(this.playerX, this.playerZ, moveNoise);
    }

    // Flashlight battery drain & low-battery flicker
    if (this.flashlightOn && this.battery > 0) {
      this.battery = Math.max(0, this.battery - dt * 0.55 * profile.batteryDrainMultiplier);
      if (this.battery <= 0) {
        this.flashlightOn = false;
        this.audio.playFlashlightClick();
        this.showToast('Flashlight battery depleted! Find AA Batteries.', 4.0);
      }
    }

    // Smooth crouch eye height & sprint FOV kick
    const targetEye = this.hidingSpotId ? 1.05 : this.crouching ? 0.96 : 1.62;
    this.eyeHeight = THREE.MathUtils.damp(this.eyeHeight, targetEye, 10, dt);
    const targetFov = wantsRun ? 77 : this.crouching ? 68 : 72;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 8, dt);
      this.camera.updateProjectionMatrix();
    }

    // Camera position + subtle bob + trauma shake
    const bobY = moving ? Math.sin(this.walkBobPhase * 2) * (wantsRun ? 0.055 : 0.032) : Math.sin(this.elapsedSeconds * 1.4) * 0.008;
    const shakeAmt = this.cameraTrauma * this.cameraTrauma * 0.09;
    const shakeX = (Math.random() - 0.5) * shakeAmt;
    const shakeY = (Math.random() - 0.5) * shakeAmt;

    this.camera.position.set(this.playerX, this.eyeHeight + bobY, this.playerZ);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.set(this.playerPitch + shakeY, this.playerYaw + shakeX, 0);

    // Flashlight beam alignment & low-battery stutter
    this.camera.getWorldDirection(_vFwd);
    _vRight.crossVectors(_vFwd, THREE.Object3D.DEFAULT_UP).normalize();
    this.flashlight.position
      .copy(this.camera.position)
      .addScaledVector(_vRight, 0.16)
      .addScaledVector(_vFwd, 0.12);
    this.flashlight.position.y -= 0.12;
    this.flashlightTarget.position.copy(this.camera.position).addScaledVector(_vFwd, 8);

    let flashIntensity = 0;
    if (this.flashlightOn && this.battery > 0) {
      const lowFlicker =
        this.battery < 18 && Math.sin(this.elapsedSeconds * 37) > 0.45 ? 0.2 : 1.0;
      flashIntensity = 36 * lowFlicker;
    }
    this.flashlight.intensity = flashIntensity;

    // Animate doors smoothly
    for (const d of this.doors) {
      const targetOpen = d.isOpen ? 1 : 0;
      d.openProgress = THREE.MathUtils.damp(d.openProgress, targetOpen, 6.5, dt);
      const vis = this.doorVisuals.get(d.id);
      if (vis) {
        vis.pivot.rotation.y = -d.openProgress * (Math.PI * 0.54);
        const sMat = vis.statusLight.material as THREE.MeshStandardMaterial;
        sMat.color.setHex(d.locked ? 0xef4444 : 0x22c55e);
        sMat.emissive.setHex(d.locked ? 0x991b1b : 0x15803d);
      }
    }

    // Gently bob collectible items
    for (const [id, vis] of this.itemVisuals) {
      vis.group.rotation.y += dt * 0.9;
      const inst = this.worldItems.find((w) => w.id === id);
      if (inst) {
        vis.group.position.y = inst.y + Math.sin(this.elapsedSeconds * 2.2 + inst.x) * 0.03;
      }
    }

    // Step Caretaker AI
    const aiRes = stepCaretakerAI(
      this.caretaker,
      {
        x: this.playerX,
        z: this.playerZ,
        yaw: this.playerYaw,
        crouching: this.crouching,
        running: wantsRun,
        hidingSpotId: this.hidingSpotId,
        flashlightOn: this.flashlightOn,
        noiseLevel: this.recentNoise,
        noiseOriginX: this.noiseOriginX,
        noiseOriginZ: this.noiseOriginZ,
        elapsedSeconds: this.elapsedSeconds,
      },
      this.doors,
      HIDING_SPOTS,
      this.settings.difficulty,
      dt
    );
    this.caretaker = aiRes.state;
    this.recentNoise = Math.max(0, this.recentNoise - dt * 1.8);

    animateCaretakerModel(this.caretakerRig, this.caretaker, this.elapsedSeconds);

    if (aiRes.footstepTriggered && this.caretaker.distanceToPlayer < 22) {
      const distFactor = Math.max(0.08, 1 - this.caretaker.distanceToPlayer / 22);
      const mat = getFloorMaterialAt(this.caretaker.x, this.caretaker.z);
      this.audio.playFootstep(mat, 1.35, distFactor);
    }
    if (aiRes.startedChase) {
      this.audio.playScareSting(false);
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.55);
      this.showSubtitle('THE CARETAKER HAS SPOTTED YOU.', 3.2);
    }
    if (aiRes.pulledFromHiding) {
      this.leaveHidingSpot();
      this.audio.playScareSting(true);
      this.cameraTrauma = 0.9;
      this.showSubtitle('He found your hiding place!', 3.2);
    }
    if (aiRes.startedWindup) {
      this.audio.playScareSting(true);
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.45);
    }
    if (aiRes.dealtDamage > 0 && this.invulnTimer <= 0) {
      this.health = Math.max(0, this.health - aiRes.dealtDamage);
      this.damageFlash = 1.0;
      this.cameraTrauma = 1.0;
      this.invulnTimer = 1.6;
      this.stamina = Math.min(100, this.stamina + 35); // adrenaline burst to flee
      if (this.health <= 0) {
        this.triggerEnding('caught');
        return;
      }
    }

    // Proximity threat distortion (0..1)
    const rawThreat = Math.max(0, 1 - (this.caretaker.distanceToPlayer - 2.2) / 14);
    const modeBoost = this.caretaker.mode === 'chase' || this.caretaker.mode === 'attack_windup' ? 0.25 : 0;
    this.threatIntensity = THREE.MathUtils.damp(
      this.threatIntensity,
      Math.min(1, rawThreat + modeBoost),
      5,
      dt
    );

    // Step Psychological Horror Director
    const playerZone = getZoneAt(this.playerX, this.playerZ);
    const dirTick = stepHorrorDirector(
      this.director,
      this.elapsedSeconds,
      playerZone,
      this.powerRestored,
      Math.random()
    );
    this.director = dirTick.state;
    if (dirTick.firedEvent) {
      this.handleHorrorEventFired(dirTick.firedEvent);
    }
    this.updateActiveHorrorVisuals(dt);

    // Dynamic lighting, dust, and audio atmosphere
    const emergency =
      this.director.activeEvent?.type === 'corridor_blackout' ||
      this.director.activeEvent?.type === 'ghost_elevator' ||
      this.threatIntensity > 0.72;
    const flicker = this.updateLightingAndDust(dt, this.playerX, this.playerZ, emergency);
    this.audio.updateAtmosphere(dt, this.threatIntensity, this.powerRestored, flicker);

    // Raycast interactable target
    this.updateInteractionTarget();

    // Throttled HUD updates (~10Hz)
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.1) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private updateCinematicOpening(dt: number): void {
    this.cinematicTimer += dt;
    const t = this.cinematicTimer;

    // Door used for the dramatic handle turn
    const wardDoor = this.doorVisuals.get('door_ward_main');
    const doorWorldX = (7 + 0.5) * TILE_SIZE;
    const doorWorldZ = (14 + 0.5) * TILE_SIZE;

    if (t < 1.5) {
      // Lying on cold floor looking up at flickering fluorescent light
      this.camera.position.set(10.0 * TILE_SIZE, 0.34, 14.5 * TILE_SIZE);
      this.camera.lookAt(10.0 * TILE_SIZE, WALL_HEIGHT, 14.5 * TILE_SIZE);
    } else if (t < 3.2) {
      // Slowly rise and pan toward the locked ward door
      const k = (t - 1.5) / 1.7;
      const smooth = k * k * (3 - 2 * k);
      this.camera.position.set(
        THREE.MathUtils.lerp(10.0 * TILE_SIZE, 9.2 * TILE_SIZE, smooth),
        THREE.MathUtils.lerp(0.34, 1.48, smooth),
        14.5 * TILE_SIZE
      );
      _vTarget.set(
        THREE.MathUtils.lerp(10.0 * TILE_SIZE, doorWorldX, smooth),
        THREE.MathUtils.lerp(WALL_HEIGHT, 1.15, smooth),
        doorWorldZ
      );
      this.camera.lookAt(_vTarget);
    } else if (t < 5.0) {
      // Three slow knocks + door handle moves downward by itself
      this.camera.position.set(9.0 * TILE_SIZE, 1.48, 14.5 * TILE_SIZE);
      this.camera.lookAt(doorWorldX, 1.1, doorWorldZ);

      const knockTimes = [3.3, 3.85, 4.4];
      while (
        this.cinematicKnocksPlayed < knockTimes.length &&
        t >= knockTimes[this.cinematicKnocksPlayed]
      ) {
        this.audio.playKnock(0.45);
        this.cinematicKnocksPlayed++;
      }
      if (wardDoor && t > 4.2) {
        const handleTurn = Math.sin(Math.min(1, (t - 4.2) / 0.7) * Math.PI) * 0.55;
        wardDoor.handle.rotation.z = -handleTurn;
      }
    } else if (t < 7.0) {
      // Title card overlay in React ("THE LAST EXIT / You were never supposed to wake up.")
      if (wardDoor) wardDoor.handle.rotation.z = 0;
    } else {
      this.skipCinematic();
      return;
    }

    this.flashlight.intensity = 18;
    this.flashlight.position.copy(this.camera.position);
    this.camera.getWorldDirection(_vFwd);
    this.flashlightTarget.position.copy(this.camera.position).addScaledVector(_vFwd, 6);
    this.updateLightingAndDust(dt, this.camera.position.x, this.camera.position.z, false);

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.08) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private handleHorrorEventFired(ev: NonNullable<HorrorDirectorState['activeEvent']>): void {
    if (ev.subtitle) this.showSubtitle(ev.subtitle, ev.duration);

    switch (ev.type) {
      case 'intercom_voice':
        this.audio.playIntercomChime();
        break;
      case 'distant_door_open': {
        const door = this.doors.find((d) => d.id === (ev.targetId ?? 'door_ward_main'));
        if (door && !door.locked) {
          door.isOpen = true;
          this.audio.playDoorCreak(0.75);
        }
        break;
      }
      case 'ghost_elevator':
        this.audio.playElevatorDing();
        break;
      case 'wheelchair_move': {
        const wc = this.propVisuals.get('prop_ward_wheelchair');
        const spot = WHEELCHAIR_SPOTS[this.director.wheelchairSpotIndex % WHEELCHAIR_SPOTS.length];
        if (wc && spot) {
          wc.group.position.set(spot.x, 0, spot.z);
          wc.group.rotation.y = spot.rotY;
        }
        this.audio.playWindGust();
        break;
      }
      case 'corridor_blackout':
        this.audio.playBreakerClunk(false);
        break;
      case 'distant_figure': {
        this.distantFigureMesh.visible = true;
        // Position phantom down the corridor ahead of the player
        const fwdX = -Math.sin(this.playerYaw);
        const fwdZ = -Math.cos(this.playerYaw);
        const fx = this.playerX + fwdX * 11;
        const fz = this.playerZ + fwdZ * 11;
        const gCol = Math.max(1, Math.min(MAP_COLS - 2, Math.floor(fx / TILE_SIZE)));
        const gRow = Math.max(1, Math.min(MAP_ROWS - 2, Math.floor(fz / TILE_SIZE)));
        if (!isWallCell(gCol, gRow)) {
          this.distantFigureMesh.position.set((gCol + 0.5) * TILE_SIZE, 0, (gRow + 0.5) * TILE_SIZE);
          this.distantFigureMesh.lookAt(this.playerX, 0, this.playerZ);
        } else {
          this.distantFigureMesh.position.set(11.5 * TILE_SIZE, 0, 9.5 * TILE_SIZE);
        }
        this.audio.playScareSting(false);
        break;
      }
      case 'frosted_shadow':
        this.audio.playWindGust();
        break;
    }
  }

  private updateActiveHorrorVisuals(dt: number): void {
    const ev = this.director.activeEvent;

    // Frosted Glass gliding shadow
    for (const id of ['prop_reception_frosted', 'prop_op_frosted']) {
      const p = this.propVisuals.get(id);
      const sp = p?.extra?.shadowPlane;
      if (!sp) continue;
      const mat = sp.material as THREE.MeshBasicMaterial;
      if (ev?.type === 'frosted_shadow') {
        const prog = (this.elapsedSeconds - ev.startedAt) / ev.duration;
        sp.position.x = THREE.MathUtils.lerp(-0.9, 0.9, prog);
        mat.opacity = Math.sin(prog * Math.PI) * 0.78;
      } else {
        mat.opacity = THREE.MathUtils.damp(mat.opacity, 0, 8, dt);
      }
    }

    // Ghost Elevator doors slide half-open with red indicator
    const elev = this.propVisuals.get('prop_basement_elevator');
    if (elev?.extra?.elevatorLeft && elev.extra.elevatorRight && elev.extra.elevatorLight) {
      const targetOpen = this.director.elevatorArrived ? 0.42 : 0;
      elev.extra.elevatorLeft.position.x = THREE.MathUtils.damp(
        elev.extra.elevatorLeft.position.x,
        -0.46 - targetOpen,
        3.5,
        dt
      );
      elev.extra.elevatorRight.position.x = THREE.MathUtils.damp(
        elev.extra.elevatorRight.position.x,
        0.46 + targetOpen,
        3.5,
        dt
      );
      const lMat = elev.extra.elevatorLight.material as THREE.MeshStandardMaterial;
      lMat.emissiveIntensity = this.director.elevatorArrived
        ? 1.2 + Math.sin(this.elapsedSeconds * 12) * 0.5
        : 0.15;
    }

    // Distant phantom figure vanishes once event ends or player approaches
    if (this.distantFigureMesh.visible) {
      const distFig = Math.hypot(
        this.distantFigureMesh.position.x - this.playerX,
        this.distantFigureMesh.position.z - this.playerZ
      );
      if (ev?.type !== 'distant_figure' || distFig < 5.2) {
        this.distantFigureMesh.visible = false;
      }
    }
  }

  private updateCctvCamera(dt: number): void {
    const camDef = CCTV_CAMERAS[this.activeCctvIndex] ?? CCTV_CAMERAS[0];
    // Subtle authentic security camera pan sweep
    const pan = Math.sin(this.elapsedSeconds * 0.45) * 1.6;
    this.cctvCamera.position.set(camDef.x, camDef.y, camDef.z);
    this.cctvCamera.lookAt(camDef.lookX + pan, camDef.lookY, camDef.lookZ);

    if (this.cctvStaticTimer > 0) {
      this.cctvStaticTimer -= dt;
      if (this.cctvStaticTimer <= 0) {
        this.cctvSignalLost = false;
      }
    }

    // Keep lighting focused near the viewed CCTV camera so the live feed is clearly lit!
    this.updateLightingAndDust(dt, camDef.lookX, camDef.lookZ, false);
  }

  private updateLightingAndDust(
    dt: number,
    focusX: number,
    focusZ: number,
    emergency: boolean
  ): number {
    const t = this.screen === 'title' ? this.titleTime : this.elapsedSeconds;

    // Sort fixtures by distance to focus point and assign the 4 pooled PointLights
    const sorted = [...this.ceilingFixtures].sort((a, b) => {
      const da = (a.x - focusX) ** 2 + (a.z - focusZ) ** 2;
      const db = (b.x - focusX) ** 2 + (b.z - focusZ) ** 2;
      return da - db;
    });

    let maxFlicker = 0;
    const blackoutStage = this.director.blackoutStage;

    for (let i = 0; i < this.ceilingFixtures.length; i++) {
      const fx = this.ceilingFixtures[i];
      const darkZone = fx.zone === 'basement' || fx.zone === 'archive';
      const powerFactor = this.powerRestored ? 1.0 : darkZone ? 0.16 : 0.68;

      const wave =
        Math.sin(t * 9.5 + fx.phase) * Math.sin(t * 23.1 + fx.phase * 1.7);
      const stutter = wave > 0.78 ? 0.18 : 1.0;
      const blackedOut = blackoutStage > 0 && fx.orderIndex % 4 < blackoutStage;

      if (blackedOut) {
        fx.mat.emissive.setHex(0x991b1b);
        fx.mat.emissiveIntensity = 0.45;
      } else if (emergency) {
        fx.mat.emissive.setHex(0xdc2626);
        fx.mat.emissiveIntensity = 0.8 + Math.sin(t * 6 + fx.phase) * 0.45;
      } else {
        fx.mat.emissive.setHex(fx.zone === 'theatre' ? 0x99e0c8 : 0xcfe0d6);
        fx.mat.emissiveIntensity = 1.25 * powerFactor * stutter;
      }

      if (stutter < 0.5) maxFlicker = 1;
    }

    for (let i = 0; i < this.zoneLightPool.length; i++) {
      const pl = this.zoneLightPool[i];
      const fx = sorted[i];
      if (!fx) continue;
      pl.position.set(fx.x, WALL_HEIGHT - 0.35, fx.z);
      if (emergency || (blackoutStage > 0 && fx.orderIndex % 4 < blackoutStage)) {
        pl.color.setHex(0xdc2626);
        pl.intensity = 10.5 + Math.sin(t * 7 + i) * 3.0;
      } else {
        const darkZone = fx.zone === 'basement' || fx.zone === 'archive';
        pl.color.setHex(fx.zone === 'theatre' ? 0xa7f3d0 : 0xd6e2d8);
        pl.intensity =
          (this.powerRestored ? 13.5 : darkZone ? 1.4 : 9.2) *
          (fx.mat.emissiveIntensity > 0.5 ? 1 : 0.28);
      }
    }

    // Update floating dust motes
    const dummy = new THREE.Object3D();
    const count = this.dustPositions.length / 3;
    for (let i = 0; i < count; i++) {
      this.dustPositions[i * 3 + 1] += Math.sin(t * 0.6 + i) * dt * 0.06;
      dummy.position.set(
        this.dustPositions[i * 3],
        this.dustPositions[i * 3 + 1],
        this.dustPositions[i * 3 + 2]
      );
      dummy.lookAt(this.camera.position);
      dummy.updateMatrix();
      this.dustInstanced.setMatrixAt(i, dummy.matrix);
    }
    this.dustInstanced.instanceMatrix.needsUpdate = true;

    return maxFlicker;
  }

  // ---- INPUT & WINDOW LISTENERS ----

  private bindEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('blur', this.handleFocusLoss);
    document.addEventListener('visibilitychange', this.handleFocusLoss);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private handlePointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.emitHud();
  };

  private handleFocusLoss = (): void => {
    this.keysHeld.clear();
    this.isDraggingLook = false;
  };

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.render(
      this.scene,
      this.screen === 'playing' && this.phase === 'cctv' ? this.cctvCamera : this.camera
    );
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (e.target !== this.renderer.domElement) return;
    if (this.screen === 'playing' && this.phase === 'cinematic') {
      this.skipCinematic();
      return;
    }
    if (this.screen === 'playing' && this.phase === 'explore') {
      this.audio.unlock();
      if (!this.pointerLocked) {
        this.isDraggingLook = true;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
        this.requestPointerLock();
      }
    }
  };

  private handleMouseUp = (): void => {
    this.isDraggingLook = false;
  };

  private handleMouseMove = (e: MouseEvent): void => {
    if (this.screen !== 'playing' || this.phase !== 'explore') return;

    let dx = 0;
    let dy = 0;
    if (this.pointerLocked) {
      dx = e.movementX;
      dy = e.movementY;
    } else if (this.isDraggingLook) {
      dx = e.clientX - this.lastPointerX;
      dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    } else {
      return;
    }

    const sens = 0.0024 * this.settings.sensitivity;
    this.playerYaw -= dx * sens;
    this.playerPitch = Math.max(-1.15, Math.min(1.15, this.playerPitch - dy * sens));
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    // Allow Enter/Space on Title to start immediately
    if (this.screen === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
      const activeTag = (document.activeElement as HTMLElement | null)?.tagName;
      if (activeTag !== 'BUTTON' && activeTag !== 'INPUT') {
        e.preventDefault();
        this.startNewGame(false);
        return;
      }
    }

    if (this.screen === 'playing' && this.phase === 'cinematic') {
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') {
        e.preventDefault();
        this.skipCinematic();
      }
      return;
    }

    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (this.screen === 'playing') {
        e.preventDefault();
        if (this.phase !== 'explore') {
          this.closeSubModal();
        } else {
          this.setPaused(true);
        }
        return;
      } else if (this.screen === 'paused') {
        e.preventDefault();
        this.setPaused(false);
        return;
      }
    }

    if (this.screen !== 'playing') return;

    if (e.code === 'KeyI' || e.code === 'Tab') {
      e.preventDefault();
      this.toggleInventory();
      return;
    }

    if (e.code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (this.phase !== 'explore') return;

    // Prevent browser scroll on arrow keys
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }

    const isFresh = !this.keysHeld.has(e.code);
    this.keysHeld.add(e.code);

    if (!isFresh) return;

    if (e.code === 'KeyF') {
      this.audio.unlock();
      if (this.battery > 0) {
        this.flashlightOn = !this.flashlightOn;
        this.audio.playFlashlightClick();
        this.emitHud();
      } else {
        this.showToast('Flashlight battery is dead!', 2.5);
        this.emitHud();
      }
    } else if (e.code === 'KeyC') {
      if (this.hidingSpotId) {
        this.leaveHidingSpot();
      } else {
        this.crouching = !this.crouching;
        this.emitHud();
      }
    } else if (e.code === 'KeyE') {
      this.audio.unlock();
      if (this.activePrompt) {
        this.activePrompt.action();
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
  };

  // ---- HUD SNAPSHOT ----

  private emitHud(): void {
    const zone = getZoneAt(this.playerX, this.playerZ);
    const stealthState = this.hidingSpotId
      ? 'hidden'
      : this.caretaker.mode === 'chase' || this.caretaker.mode === 'attack_windup'
        ? 'hunted'
        : this.crouching && !this.flashlightOn
          ? 'quiet'
          : 'exposed';

    const compCollectedCount =
      this.installedComponents.length +
      ESCAPE_COMPONENT_IDS.filter(
        (id) => this.inventory.includes(id) && !this.installedComponents.includes(id)
      ).length;

    let cinematicStep = 0;
    if (this.cinematicTimer >= 5.0) cinematicStep = 3;
    else if (this.cinematicTimer >= 3.2) cinematicStep = 2;
    else if (this.cinematicTimer >= 1.5) cinematicStep = 1;

    this.onHudUpdate({
      screen: this.screen,
      phase: this.phase,
      zone,
      zoneName: ZONE_NAMES[zone],
      health: Math.round(this.health),
      maxHealth: this.maxHealth,
      stamina: Math.round(this.stamina),
      battery: Math.round(this.battery),
      flashlightOn: this.flashlightOn,
      crouching: this.crouching,
      hiding: this.hidingSpotId !== null,
      running:
        (this.keysHeld.has('ShiftLeft') || this.keysHeld.has('ShiftRight')) &&
        this.stamina > 6 &&
        !this.crouching,
      stealthState,
      componentsInstalled: this.installedComponents.length,
      componentsCollected: compCollectedCount,
      totalComponents: ESCAPE_COMPONENT_IDS.length,
      recordingsFound: this.discoveredRecordings.length,
      documentsFound: this.discoveredDocuments.length,
      powerRestored: this.powerRestored,
      archiveUnlocked: this.archiveUnlocked,
      secretUnlocked: this.secretUnlocked,
      emergencyLighting:
        this.director.activeEvent?.type === 'corridor_blackout' ||
        this.threatIntensity > 0.72,
      promptText: this.activePrompt?.text ?? null,
      subtitle: this.subtitleText,
      toast: this.toastText,
      threatIntensity: this.threatIntensity,
      damageFlash: this.damageFlash,
      cinematicStep,
      cinematicProgress: Math.min(1, this.cinematicTimer / 7.0),
      elapsedSeconds: Math.floor(this.elapsedSeconds),
      pointerLocked: this.pointerLocked,
      caretakerMode: this.caretaker.mode,
      activeNoteId: this.activeNoteId,
      ending: this.ending,
      breakerSwitches: [...this.breakerSwitches],
      inventory: [...this.inventory],
      installedComponents: [...this.installedComponents],
      discoveredDocuments: [...this.discoveredDocuments],
      discoveredRecordings: [...this.discoveredRecordings],
      hasCheckpoint: loadCheckpoint() !== null,
      muted: this.muted,
    });
  }

  public dispose(): void {
    this.disposed = true;
    window.cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('blur', this.handleFocusLoss);
    document.removeEventListener('visibilitychange', this.handleFocusLoss);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);

    this.audio.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
