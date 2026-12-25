import * as THREE from 'three';

export interface HospitalTextureSet {
  wallReception: THREE.CanvasTexture;
  wallWard: THREE.CanvasTexture;
  wallTheatre: THREE.CanvasTexture;
  wallBasement: THREE.CanvasTexture;
  wallArchive: THREE.CanvasTexture;
  wallSecurity: THREE.CanvasTexture;
  wallBump: THREE.CanvasTexture;
  floorTile: THREE.CanvasTexture;
  floorConcrete: THREE.CanvasTexture;
  floorMetal: THREE.CanvasTexture;
  floorCarpet: THREE.CanvasTexture;
  floorBump: THREE.CanvasTexture;
  ceilingTile: THREE.CanvasTexture;
  doorWood: THREE.CanvasTexture;
  doorMetal: THREE.CanvasTexture;
  doorExit: THREE.CanvasTexture;
  lockerMetal: THREE.CanvasTexture;
  frostedGlass: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function makePixelCanvas(size: number, draw: (ctx: CanvasRenderingContext2D, s: number) => void): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  draw(ctx, size);
  return c;
}

function hash2d(x: number, y: number, seed = 13): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  // Crisp PS1/PS2 high-resolution pixel-art texture filtering
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = Math.min(8, maxAniso);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

function drawGrimyWall(
  ctx: CanvasRenderingContext2D,
  s: number,
  topHex: [number, number, number],
  bottomHex: [number, number, number],
  stripeHex: [number, number, number],
  seed: number,
  tiles = false
) {
  const wainscotY = Math.floor(s * 0.62);
  for (let y = 0; y < s; y += 2) {
    for (let x = 0; x < s; x += 2) {
      const n = hash2d(x, y, seed);
      const damp = Math.sin(x * 0.08 + seed) * 0.5 + 0.5;
      const leak = y > s * 0.78 ? (y - s * 0.78) / (s * 0.22) : 0;
      const topGrime = y < s * 0.14 ? (1 - y / (s * 0.14)) * 0.45 : 0;

      let base = y < wainscotY ? topHex : bottomHex;
      if (Math.abs(y - wainscotY) <= 3) base = stripeHex;

      let shade = 0.84 + n * 0.22 - leak * 0.34 - topGrime * 0.28;
      if (damp > 0.76 && n > 0.42 && y > s * 0.45) {
        shade -= 0.18;
      }

      // Grout lines for clinical tiles
      if (tiles && (x % 16 === 0 || y % 16 === 0)) {
        shade *= 0.58;
      }

      // Vertical water stain streaks
      const streak = hash2d(Math.floor(x / 4), 1, seed + 9);
      if (streak > 0.88 && y > s * 0.18 && y < s * (0.45 + streak * 0.5)) {
        shade *= 0.72;
      }

      const r = Math.max(0, Math.min(255, Math.round(base[0] * shade)));
      const g = Math.max(0, Math.min(255, Math.round(base[1] * shade)));
      const b = Math.max(0, Math.min(255, Math.round(base[2] * shade)));
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }
  // Baseboard shadow trim
  ctx.fillStyle = 'rgba(12, 13, 15, 0.72)';
  ctx.fillRect(0, s - 8, s, 8);
}

function drawCheckeredHospitalFloor(ctx: CanvasRenderingContext2D, s: number) {
  const tile = s / 4;
  for (let y = 0; y < s; y += 2) {
    for (let x = 0; x < s; x += 2) {
      const tx = Math.floor(x / tile);
      const ty = Math.floor(y / tile);
      const dark = (tx + ty) % 2 === 0;
      const n = hash2d(x, y, 42);
      const scuff = hash2d(Math.floor(x / 6), Math.floor(y / 6), 99) > 0.84 ? 0.74 : 1;
      const grout = x % tile < 2 || y % tile < 2 ? 0.52 : 1;

      const base = dark ? [46, 51, 50] : [86, 89, 82];
      const shade = (0.86 + n * 0.18) * scuff * grout;
      ctx.fillStyle = `rgb(${Math.round(base[0] * shade)},${Math.round(base[1] * shade)},${Math.round(base[2] * shade)})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }
}

function drawConcreteFloor(ctx: CanvasRenderingContext2D, s: number) {
  for (let y = 0; y < s; y += 2) {
    for (let x = 0; x < s; x += 2) {
      const n = hash2d(x, y, 71);
      const patch = hash2d(Math.floor(x / 12), Math.floor(y / 12), 77);
      const seam = x === 0 || y === 0 || x === s / 2 || y === s / 2 ? 0.65 : 1;
      const v = Math.round((46 + n * 24 + (patch > 0.75 ? -10 : 0)) * seam);
      ctx.fillStyle = `rgb(${v},${v + 2},${v + 1})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }
}

function drawMetalGrateFloor(ctx: CanvasRenderingContext2D, s: number) {
  for (let y = 0; y < s; y += 2) {
    for (let x = 0; x < s; x += 2) {
      const bar = x % 16 < 4 || y % 16 < 4;
      const diamond = (x + y) % 8 < 2;
      const rust = hash2d(Math.floor(x / 8), Math.floor(y / 8), 111) > 0.72;
      const n = hash2d(x, y, 55);
      let r = bar ? 66 : 24;
      let g = bar ? 70 : 26;
      let b = bar ? 74 : 28;
      if (bar && diamond) {
        r += 14;
        g += 14;
        b += 14;
      }
      if (bar && rust) {
        r += 22;
        g -= 4;
        b -= 12;
      }
      const f = 0.88 + n * 0.2;
      ctx.fillStyle = `rgb(${Math.min(255, Math.round(r * f))},${Math.min(255, Math.round(g * f))},${Math.min(255, Math.round(b * f))})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }
}

function drawCarpetFloor(ctx: CanvasRenderingContext2D, s: number) {
  for (let y = 0; y < s; y += 2) {
    for (let x = 0; x < s; x += 2) {
      const n = hash2d(x, y, 123);
      const weave = (x + y) % 4 === 0 ? 0.9 : 1.05;
      const r = Math.round((32 + n * 14) * weave);
      const g = Math.round((38 + n * 16) * weave);
      const b = Math.round((46 + n * 18) * weave);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }
}

function drawDoorTexture(
  ctx: CanvasRenderingContext2D,
  s: number,
  body: [number, number, number],
  frame: [number, number, number],
  hasWindow: boolean,
  isExit: boolean
) {
  for (let y = 0; y < s; y += 2) {
    for (let x = 0; x < s; x += 2) {
      const n = hash2d(x, y, isExit ? 303 : 202);
      const border = x < 8 || x >= s - 8 || y < 8 || y >= s - 8;
      const panelInset = x > 18 && x < s - 18 && y > s * 0.54 && y < s - 18;
      const base = border ? frame : body;
      let shade = 0.85 + n * 0.22;
      if (panelInset) shade *= 0.84;
      ctx.fillStyle = `rgb(${Math.round(base[0] * shade)},${Math.round(base[1] * shade)},${Math.round(base[2] * shade)})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }

  if (hasWindow) {
    // Wired frosted observation glass in upper door half
    const wx = 24;
    const wy = 18;
    const ww = s - 48;
    const wh = 42;
    ctx.fillStyle = '#1d2428';
    ctx.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
    ctx.fillStyle = '#566466';
    ctx.fillRect(wx, wy, ww, wh);
    ctx.strokeStyle = 'rgba(20, 26, 28, 0.55)';
    ctx.lineWidth = 1;
    for (let i = -wh; i < ww; i += 10) {
      ctx.beginPath();
      ctx.moveTo(wx + i, wy);
      ctx.lineTo(wx + i + wh, wy + wh);
      ctx.stroke();
    }
  }

  if (isExit) {
    // Industrial red/black warning stripe & EXIT stencil
    ctx.fillStyle = '#7f1d1d';
    ctx.fillRect(14, 22, s - 28, 22);
    ctx.fillStyle = '#e5e0d5';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('EXIT', s / 2, 38);
    // Hazard stripes along lower rail
    for (let i = 10; i < s - 10; i += 12) {
      ctx.fillStyle = (i / 12) % 2 === 0 ? '#991b1b' : '#1c1917';
      ctx.fillRect(i, s - 24, 6, 10);
    }
  }
}

export function createHospitalTextures(renderer: THREE.WebGLRenderer): HospitalTextureSet {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const wallReception = configureTexture(
    makePixelCanvas(128, (ctx, s) =>
      drawGrimyWall(ctx, s, [118, 114, 102], [68, 72, 68], [48, 52, 49], 11, false)
    ),
    true,
    maxAniso
  );
  const wallWard = configureTexture(
    makePixelCanvas(128, (ctx, s) =>
      drawGrimyWall(ctx, s, [96, 108, 99], [56, 68, 63], [38, 46, 44], 23, false)
    ),
    true,
    maxAniso
  );
  const wallTheatre = configureTexture(
    makePixelCanvas(128, (ctx, s) =>
      drawGrimyWall(ctx, s, [78, 104, 96], [52, 76, 70], [34, 48, 45], 37, true)
    ),
    true,
    maxAniso
  );
  const wallBasement = configureTexture(
    makePixelCanvas(128, (ctx, s) =>
      drawGrimyWall(ctx, s, [66, 64, 60], [52, 48, 44], [74, 52, 38], 53, false)
    ),
    true,
    maxAniso
  );
  const wallArchive = configureTexture(
    makePixelCanvas(128, (ctx, s) =>
      drawGrimyWall(ctx, s, [76, 72, 64], [48, 46, 42], [64, 56, 46], 67, false)
    ),
    true,
    maxAniso
  );
  const wallSecurity = configureTexture(
    makePixelCanvas(128, (ctx, s) =>
      drawGrimyWall(ctx, s, [64, 70, 78], [42, 46, 54], [32, 36, 42], 83, false)
    ),
    true,
    maxAniso
  );

  // Grayscale micro-relief bump map (linear color space)
  const wallBump = configureTexture(
    makePixelCanvas(128, (ctx, s) => {
      for (let y = 0; y < s; y += 2) {
        for (let x = 0; x < s; x += 2) {
          const v = Math.round(95 + hash2d(x, y, 211) * 110);
          ctx.fillStyle = `rgb(${v},${v},${v})`;
          ctx.fillRect(x, y, 2, 2);
        }
      }
    }),
    false,
    maxAniso
  );

  const floorTile = configureTexture(makePixelCanvas(128, drawCheckeredHospitalFloor), true, maxAniso, 1, 1);
  const floorConcrete = configureTexture(makePixelCanvas(128, drawConcreteFloor), true, maxAniso, 1, 1);
  const floorMetal = configureTexture(makePixelCanvas(128, drawMetalGrateFloor), true, maxAniso, 1, 1);
  const floorCarpet = configureTexture(makePixelCanvas(128, drawCarpetFloor), true, maxAniso, 1, 1);

  const floorBump = configureTexture(
    makePixelCanvas(128, (ctx, s) => {
      const tile = s / 4;
      for (let y = 0; y < s; y += 2) {
        for (let x = 0; x < s; x += 2) {
          const grout = x % tile < 2 || y % tile < 2;
          const v = grout ? 35 : Math.round(140 + hash2d(x, y, 307) * 70);
          ctx.fillStyle = `rgb(${v},${v},${v})`;
          ctx.fillRect(x, y, 2, 2);
        }
      }
    }),
    false,
    maxAniso
  );

  const ceilingTile = configureTexture(
    makePixelCanvas(128, (ctx, s) => {
      for (let y = 0; y < s; y += 2) {
        for (let x = 0; x < s; x += 2) {
          const grid = x % 32 < 2 || y % 32 < 2;
          const n = hash2d(x, y, 409);
          const v = grid ? 28 : Math.round(52 + n * 18);
          ctx.fillStyle = `rgb(${v},${v + 2},${v})`;
          ctx.fillRect(x, y, 2, 2);
        }
      }
    }),
    true,
    maxAniso
  );

  const doorWood = configureTexture(
    makePixelCanvas(128, (ctx, s) => drawDoorTexture(ctx, s, [96, 86, 72], [58, 52, 44], true, false)),
    true,
    maxAniso
  );
  const doorMetal = configureTexture(
    makePixelCanvas(128, (ctx, s) => drawDoorTexture(ctx, s, [68, 76, 78], [42, 46, 48], true, false)),
    true,
    maxAniso
  );
  const doorExit = configureTexture(
    makePixelCanvas(128, (ctx, s) => drawDoorTexture(ctx, s, [58, 62, 66], [34, 36, 38], false, true)),
    true,
    maxAniso
  );

  const lockerMetal = configureTexture(
    makePixelCanvas(128, (ctx, s) => {
      for (let y = 0; y < s; y += 2) {
        for (let x = 0; x < s; x += 2) {
          const n = hash2d(x, y, 501);
          const vent = x > 24 && x < s - 24 && y > 18 && y < 44 && y % 6 < 2;
          const v = vent ? 14 : Math.round(68 + n * 18);
          ctx.fillStyle = `rgb(${v},${v + 5},${v + 4})`;
          ctx.fillRect(x, y, 2, 2);
        }
      }
    }),
    true,
    maxAniso
  );

  const frostedGlass = configureTexture(
    makePixelCanvas(128, (ctx, s) => {
      for (let y = 0; y < s; y += 2) {
        for (let x = 0; x < s; x += 2) {
          const n = hash2d(x, y, 601);
          const v = Math.round(135 + n * 42);
          ctx.fillStyle = `rgb(${v - 10},${v},${v + 4})`;
          ctx.fillRect(x, y, 2, 2);
        }
      }
      ctx.strokeStyle = 'rgba(30, 38, 40, 0.45)';
      ctx.lineWidth = 2;
      ctx.strokeRect(2, 2, s - 4, s - 4);
    }),
    true,
    maxAniso
  );

  const contactShadow = configureTexture(
    makePixelCanvas(64, (ctx, s) => {
      const grad = ctx.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2);
      grad.addColorStop(0, 'rgba(0,0,0,0.75)');
      grad.addColorStop(0.65, 'rgba(0,0,0,0.32)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, s, s);
    }),
    true,
    maxAniso
  );

  const all = [
    wallReception,
    wallWard,
    wallTheatre,
    wallBasement,
    wallArchive,
    wallSecurity,
    wallBump,
    floorTile,
    floorConcrete,
    floorMetal,
    floorCarpet,
    floorBump,
    ceilingTile,
    doorWood,
    doorMetal,
    doorExit,
    lockerMetal,
    frostedGlass,
    contactShadow,
  ];

  return {
    wallReception,
    wallWard,
    wallTheatre,
    wallBasement,
    wallArchive,
    wallSecurity,
    wallBump,
    floorTile,
    floorConcrete,
    floorMetal,
    floorCarpet,
    floorBump,
    ceilingTile,
    doorWood,
    doorMetal,
    doorExit,
    lockerMetal,
    frostedGlass,
    contactShadow,
    dispose: () => {
      for (const t of all) t.dispose();
    },
  };
}
