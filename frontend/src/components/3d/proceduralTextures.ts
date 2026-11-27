import { CanvasTexture, RepeatWrapping, SRGBColorSpace, type Texture } from 'three';

export interface PbrTextureSet {
  map: Texture;
  bumpMap?: Texture;
  roughnessMap?: Texture;
}

const textureCache = new Map<string, Texture>();

function createCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
  if (typeof document === 'undefined') {
    throw new Error('Canvas unavailable outside browser environment');
  }
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return [canvas, canvas.getContext('2d')];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor: boolean
): CanvasTexture {
  const texture = new CanvasTexture(canvas);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.anisotropy = 4;
  if (isColor) {
    texture.colorSpace = SRGBColorSpace;
  }
  texture.needsUpdate = true;
  return texture;
}

function cachedTexture(key: string, factory: () => Texture): Texture | null {
  if (typeof document === 'undefined') return null;
  const existing = textureCache.get(key);
  if (existing) return existing;
  try {
    const created = factory();
    textureCache.set(key, created);
    return created;
  } catch {
    return null;
  }
}

/** Seamless 2x2 twill 3K carbon fiber albedo + bump + roughness maps. */
export function getCarbonTextures(repeat = 4): Partial<PbrTextureSet> {
  const map = cachedTexture(`carbon-map-${repeat}`, () => {
    const size = 128;
    const [canvas, ctx] = createCanvas(size);
    if (ctx) {
      ctx.fillStyle = '#1b2329';
      ctx.fillRect(0, 0, size, size);
      const cell = 16;
      for (let y = 0; y < size; y += cell) {
        for (let x = 0; x < size; x += cell) {
          const phase = ((x / cell + y / cell) % 4 + 4) % 4;
          const horizontal = phase < 2;
          const grad = horizontal
            ? ctx.createLinearGradient(x, y, x + cell, y)
            : ctx.createLinearGradient(x, y, x, y + cell);
          if (horizontal) {
            grad.addColorStop(0, '#141b20');
            grad.addColorStop(0.5, '#39464f');
            grad.addColorStop(1, '#182026');
          } else {
            grad.addColorStop(0, '#11181d');
            grad.addColorStop(0.5, '#2b363e');
            grad.addColorStop(1, '#141c22');
          }
          ctx.fillStyle = grad;
          ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
          ctx.strokeStyle = 'rgba(255,255,255,0.06)';
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 0.5, y + 0.5, cell - 1, cell - 1);
        }
      }
    }
    return finalizeTexture(canvas, repeat, repeat, true);
  });

  const bumpMap = cachedTexture(`carbon-bump-${repeat}`, () => {
    const size = 128;
    const [canvas, ctx] = createCanvas(size);
    if (ctx) {
      ctx.fillStyle = '#606060';
      ctx.fillRect(0, 0, size, size);
      const cell = 16;
      for (let y = 0; y < size; y += cell) {
        for (let x = 0; x < size; x += cell) {
          const phase = ((x / cell + y / cell) % 4 + 4) % 4;
          const grad =
            phase < 2
              ? ctx.createLinearGradient(x, y, x + cell, y)
              : ctx.createLinearGradient(x, y, x, y + cell);
          grad.addColorStop(0, '#383838');
          grad.addColorStop(0.5, '#e0e0e0');
          grad.addColorStop(1, '#383838');
          ctx.fillStyle = grad;
          ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
        }
      }
    }
    return finalizeTexture(canvas, repeat, repeat, false);
  });

  return {
    map: map ?? undefined,
    bumpMap: bumpMap ?? undefined,
  };
}

/** Fine directional brushed anodized aluminum bump/roughness texture. */
export function getBrushedMetalTextures(repeat = 2): Partial<PbrTextureSet> {
  const bumpMap = cachedTexture(`brushed-metal-${repeat}`, () => {
    const size = 128;
    const [canvas, ctx] = createCanvas(size);
    if (ctx) {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, size, size);
      for (let y = 0; y < size; y += 1) {
        const lum = 108 + Math.round(Math.sin(y * 1.7) * 14 + ((y * 37) % 23));
        ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
        ctx.fillRect(0, y, size, 1);
      }
    }
    return finalizeTexture(canvas, repeat, repeat, false);
  });
  return { bumpMap: bumpMap ?? undefined };
}

/** PCB solder mask with subtle etched copper traces, vias, and pads. */
export function getPcbTextures(repeat = 2): Partial<PbrTextureSet> {
  const map = cachedTexture(`pcb-map-${repeat}`, () => {
    const size = 256;
    const [canvas, ctx] = createCanvas(size);
    if (ctx) {
      ctx.fillStyle = '#18543d';
      ctx.fillRect(0, 0, size, size);

      // Subtle fiberglass substrate grid
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
      ctx.lineWidth = 1;
      for (let i = 0; i < size; i += 8) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, size);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(size, i);
        ctx.stroke();
      }

      // Etched 45-degree PCB copper traces under solder mask
      ctx.strokeStyle = '#247555';
      ctx.lineWidth = 3;
      const tracks = [
        [
          [16, 20],
          [78, 20],
          [110, 52],
          [228, 52],
        ],
        [
          [24, 92],
          [96, 92],
          [134, 130],
          [238, 130],
        ],
        [
          [14, 174],
          [88, 174],
          [122, 208],
          [220, 208],
        ],
        [
          [56, 12],
          [56, 76],
          [82, 102],
          [82, 240],
        ],
        [
          [176, 16],
          [176, 104],
          [202, 130],
          [202, 242],
        ],
      ];
      for (const track of tracks) {
        ctx.beginPath();
        track.forEach(([tx, ty], index) => {
          if (index === 0) ctx.moveTo(tx, ty);
          else ctx.lineTo(tx, ty);
        });
        ctx.stroke();
      }

      // ENIG gold vias
      const vias = [
        [78, 20],
        [110, 52],
        [96, 92],
        [134, 130],
        [88, 174],
        [122, 208],
        [56, 76],
        [176, 104],
        [202, 196],
        [44, 224],
      ];
      for (const [vx, vy] of vias) {
        ctx.fillStyle = '#d1a84b';
        ctx.beginPath();
        ctx.arc(vx, vy, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0e2d20';
        ctx.beginPath();
        ctx.arc(vx, vy, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    return finalizeTexture(canvas, repeat, repeat, true);
  });

  const bumpMap = cachedTexture(`pcb-bump-${repeat}`, () => {
    const size = 256;
    const [canvas, ctx] = createCanvas(size);
    if (ctx) {
      ctx.fillStyle = '#707070';
      ctx.fillRect(0, 0, size, size);
      ctx.strokeStyle = '#c8c8c8';
      ctx.lineWidth = 3;
      for (let i = 20; i < size; i += 44) {
        ctx.beginPath();
        ctx.moveTo(16, i);
        ctx.lineTo(96, i);
        ctx.lineTo(126, i + 26);
        ctx.lineTo(232, i + 26);
        ctx.stroke();
      }
    }
    return finalizeTexture(canvas, repeat, repeat, false);
  });

  return { map: map ?? undefined, bumpMap: bumpMap ?? undefined };
}

/** Anti-static ESD workbench cutting mat with subtle technical grid. */
export function getWorkbenchMatTextures(): Partial<PbrTextureSet> {
  const map = cachedTexture('workbench-esd-mat', () => {
    const size = 512;
    const [canvas, ctx] = createCanvas(size);
    if (ctx) {
      ctx.fillStyle = '#183c42';
      ctx.fillRect(0, 0, size, size);

      // Subtle matte rubber speckle
      for (let i = 0; i < 1800; i += 1) {
        const x = (i * 197) % size;
        const y = (i * 353) % size;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.05)';
        ctx.fillRect(x, y, 2, 2);
      }

      // Fine minor grid
      ctx.strokeStyle = 'rgba(130, 198, 200, 0.09)';
      ctx.lineWidth = 1;
      for (let p = 0; p < size; p += 32) {
        ctx.beginPath();
        ctx.moveTo(p, 0);
        ctx.lineTo(p, size);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, p);
        ctx.lineTo(size, p);
        ctx.stroke();
      }

      // Major crosshairs
      ctx.strokeStyle = 'rgba(155, 224, 226, 0.22)';
      ctx.lineWidth = 1.5;
      for (let p = 0; p < size; p += 128) {
        ctx.beginPath();
        ctx.moveTo(p, 0);
        ctx.lineTo(p, size);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, p);
        ctx.lineTo(size, p);
        ctx.stroke();
      }
    }
    return finalizeTexture(canvas, 3, 2, true);
  });
  return { map: map ?? undefined };
}

/** Realistic radial motion-blur texture for spinning propellers. */
export function getRotorBlurTexture(): Texture | null {
  return cachedTexture('rotor-blur-disc', () => {
    const size = 256;
    const [canvas, ctx] = createCanvas(size);
    if (ctx) {
      const c = size / 2;
      ctx.clearRect(0, 0, size, size);

      // Base translucent radial swept disc
      const radial = ctx.createRadialGradient(c, c, size * 0.08, c, c, size * 0.49);
      radial.addColorStop(0, 'rgba(220, 232, 238, 0.05)');
      radial.addColorStop(0.22, 'rgba(180, 204, 214, 0.22)');
      radial.addColorStop(0.76, 'rgba(210, 226, 234, 0.28)');
      radial.addColorStop(0.92, 'rgba(244, 178, 68, 0.44)');
      radial.addColorStop(1, 'rgba(244, 178, 68, 0)');
      ctx.fillStyle = radial;
      ctx.beginPath();
      ctx.arc(c, c, size * 0.49, 0, Math.PI * 2);
      ctx.fill();

      // Opposite swept motion streaks
      for (let blade = 0; blade < 2; blade += 1) {
        const start = blade * Math.PI;
        for (let step = 0; step < 18; step += 1) {
          const alpha = ((18 - step) / 18) * 0.14;
          const a0 = start + step * 0.06;
          const a1 = a0 + 0.09;
          ctx.fillStyle = `rgba(235, 245, 250, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(c, c);
          ctx.arc(c, c, size * 0.47, a0, a1);
          ctx.closePath();
          ctx.fill();
        }
      }
    }
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.needsUpdate = true;
    return texture;
  });
}

/** Organic turf / airfield grass texture with subtle mowing stripes & speckle. */
export function getAirfieldGrassTextures(): Partial<PbrTextureSet> {
  const map = cachedTexture('airfield-grass-map', () => {
    const size = 256;
    const [canvas, ctx] = createCanvas(size);
    if (ctx) {
      ctx.fillStyle = '#4c764b';
      ctx.fillRect(0, 0, size, size);

      // Subtle mowed turf bands
      ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
      ctx.fillRect(0, 0, size / 2, size);

      // Grass blade organic grain
      for (let i = 0; i < 4200; i += 1) {
        const x = (i * 131 + (i % 17) * 19) % size;
        const y = (i * 271 + (i % 23) * 11) % size;
        const h = 2 + (i % 4);
        ctx.fillStyle =
          i % 3 === 0
            ? 'rgba(116, 158, 92, 0.28)'
            : i % 3 === 1
              ? 'rgba(42, 74, 44, 0.25)'
              : 'rgba(138, 162, 95, 0.16)';
        ctx.fillRect(x, y, 1.5, h);
      }
    }
    return finalizeTexture(canvas, 14, 14, true);
  });

  const bumpMap = cachedTexture('airfield-grass-bump', () => {
    const size = 128;
    const [canvas, ctx] = createCanvas(size);
    if (ctx) {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 2200; i += 1) {
        const x = (i * 73) % size;
        const y = (i * 149) % size;
        const lum = 80 + ((i * 29) % 110);
        ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
        ctx.fillRect(x, y, 2, 2);
      }
    }
    return finalizeTexture(canvas, 14, 14, false);
  });

  return { map: map ?? undefined, bumpMap: bumpMap ?? undefined };
}

/** Weathered concrete helipad texture with expansion seams & aggregate grain. */
export function getConcreteTextures(repeat = 2): Partial<PbrTextureSet> {
  const map = cachedTexture(`concrete-map-${repeat}`, () => {
    const size = 256;
    const [canvas, ctx] = createCanvas(size);
    if (ctx) {
      ctx.fillStyle = '#5c666b';
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 3600; i += 1) {
        const x = (i * 157) % size;
        const y = (i * 283) % size;
        const delta = (i % 2 === 0 ? 1 : -1) * (6 + (i % 14));
        const v = 92 + delta;
        ctx.fillStyle = `rgba(${v},${v + 4},${v + 7},0.35)`;
        ctx.fillRect(x, y, 2, 2);
      }
      ctx.strokeStyle = 'rgba(28, 35, 39, 0.32)';
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, size - 2, size - 2);
    }
    return finalizeTexture(canvas, repeat, repeat, true);
  });
  return { map: map ?? undefined };
}

/** Furrowed dark agricultural soil texture for farmland ground & access road. */
export function getFarmlandSoilTextures(repeatX = 12, repeatY = 8): Partial<PbrTextureSet> {
  const map = cachedTexture(`soil-map-${repeatX}-${repeatY}`, () => {
    const size = 256;
    const [canvas, ctx] = createCanvas(size);
    if (ctx) {
      ctx.fillStyle = '#796240';
      ctx.fillRect(0, 0, size, size);

      // Subtle tilled furrows
      for (let y = 0; y < size; y += 16) {
        const grad = ctx.createLinearGradient(0, y, 0, y + 16);
        grad.addColorStop(0, 'rgba(48, 35, 18, 0.28)');
        grad.addColorStop(0.5, 'rgba(150, 125, 86, 0.16)');
        grad.addColorStop(1, 'rgba(48, 35, 18, 0.28)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, y, size, 16);
      }

      // Clods & organic gravel speckle
      for (let i = 0; i < 3000; i += 1) {
        const x = (i * 163) % size;
        const y = (i * 251) % size;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(62, 46, 26, 0.25)' : 'rgba(168, 144, 102, 0.22)';
        ctx.fillRect(x, y, 2 + (i % 2), 2);
      }
    }
    return finalizeTexture(canvas, repeatX, repeatY, true);
  });
  return { map: map ?? undefined };
}

/** Warm butcher-block oak/birch laboratory workbench wood texture. */
export function getWoodWorkbenchTextures(): Partial<PbrTextureSet> {
  const map = cachedTexture('wood-workbench-map', () => {
    const size = 512;
    const [canvas, ctx] = createCanvas(size);
    if (ctx) {
      ctx.fillStyle = '#c8a679';
      ctx.fillRect(0, 0, size, size);

      // Horizontal laminated butcher-block planks
      const plankH = 64;
      for (let row = 0; row < size / plankH; row += 1) {
        const y0 = row * plankH;
        const shade = ((row * 37) % 18) - 9;
        ctx.fillStyle = `rgb(${198 + shade}, ${163 + Math.round(shade * 0.8)}, ${118 + Math.round(shade * 0.6)})`;
        ctx.fillRect(0, y0, size, plankH);

        // Subtle plank glue seam
        ctx.fillStyle = 'rgba(84, 58, 30, 0.22)';
        ctx.fillRect(0, y0, size, 2);

        // Organic wood grain fibers
        for (let f = 0; f < 16; f += 1) {
          const fy = y0 + 4 + ((f * 13 + row * 7) % (plankH - 6));
          ctx.strokeStyle =
            f % 2 === 0 ? 'rgba(116, 82, 44, 0.14)' : 'rgba(232, 204, 162, 0.14)';
          ctx.lineWidth = 1 + (f % 2);
          ctx.beginPath();
          ctx.moveTo(0, fy);
          ctx.bezierCurveTo(
            size * 0.33,
            fy + Math.sin(row + f) * 3.5,
            size * 0.66,
            fy - Math.cos(row + f) * 3.5,
            size,
            fy
          );
          ctx.stroke();
        }
      }
    }
    return finalizeTexture(canvas, 3, 2, true);
  });

  const bumpMap = cachedTexture('wood-workbench-bump', () => {
    const size = 256;
    const [canvas, ctx] = createCanvas(size);
    if (ctx) {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, size, size);
      for (let y = 0; y < size; y += 32) {
        ctx.fillStyle = '#555555';
        ctx.fillRect(0, y, size, 1.5);
      }
      for (let i = 0; i < 64; i += 1) {
        const y = (i * 19) % size;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
        ctx.fillRect(0, y, size, 2);
      }
    }
    return finalizeTexture(canvas, 3, 2, false);
  });

  return { map: map ?? undefined, bumpMap: bumpMap ?? undefined };
}
