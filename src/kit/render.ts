import type { ColorSlot, Kit, KitPart } from './types';

export const ARTBOARD = 512;
export const EXPORT_SIZE = 512;

const SIZE = ARTBOARD;

export function slotColor(kit: Kit, slot: ColorSlot): string {
  return slot === 'primary' ? kit.primary : slot === 'secondary' ? kit.secondary : kit.accent;
}

function hexToRgb(hex: string): [number, number, number] {
  let h = hex.replace('#', '').trim();
  if (h.length === 3) {
    h = h
      .split('')
      .map((c) => c + c)
      .join('');
  }
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return [128, 128, 128];
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function rgbToHex(r: number, g: number, b: number): string {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}

function mix(a: string, b: string, t = 0.5): string {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  return rgbToHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}

function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastText(background: string): string {
  return luminance(background) > 0.42 ? '#0f1218' : '#ffffff';
}

const PATTERN_BLEND = new Set(['stripes', 'pinstripes', 'hoops', 'sash', 'halves', 'quarters', 'checks', 'diagonal']);
const SHORTS_PATTERN = new Set(['stripes', 'pinstripes', 'hoops', 'quarters', 'checks', 'gradient', 'diagonal']);

/** Paints the team pattern over the whole 512x512 artboard. Caller clips to the garment. */
function paintPattern(ctx: CanvasRenderingContext2D, kit: Kit) {
  const { primary, secondary, accent, pattern } = kit;
  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, SIZE, SIZE);

  switch (pattern) {
    case 'solid':
      break;
    case 'stripes': {
      ctx.fillStyle = secondary;
      const w = 44;
      for (let x = 0; x < SIZE; x += w * 2) ctx.fillRect(x, 0, w, SIZE);
      break;
    }
    case 'pinstripes': {
      ctx.fillStyle = secondary;
      for (let x = 14; x < SIZE; x += 26) ctx.fillRect(x, 0, 6, SIZE);
      break;
    }
    case 'hoops': {
      ctx.fillStyle = secondary;
      const h = 52;
      for (let y = 0; y < SIZE; y += h * 2) ctx.fillRect(0, y + 12, SIZE, h);
      break;
    }
    case 'sash': {
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(38, 0);
      ctx.lineTo(88, 0);
      ctx.lineTo(402, SIZE);
      ctx.lineTo(352, SIZE);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.moveTo(88, 0);
      ctx.lineTo(212, 0);
      ctx.lineTo(478, SIZE);
      ctx.lineTo(402, SIZE);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'halves':
      ctx.fillStyle = secondary;
      ctx.fillRect(0, 0, SIZE / 2, SIZE);
      break;
    case 'quarters':
      ctx.fillStyle = secondary;
      ctx.fillRect(0, 0, SIZE / 2, SIZE / 2);
      ctx.fillRect(SIZE / 2, SIZE / 2, SIZE / 2, SIZE / 2);
      break;
    case 'checks': {
      ctx.fillStyle = secondary;
      const c = 64;
      for (let y = 0; y < SIZE; y += c) {
        for (let x = 0; x < SIZE; x += c) {
          if ((Math.round(x / c) + Math.round(y / c)) % 2 === 0) ctx.fillRect(x, y, c, c);
        }
      }
      break;
    }
    case 'gradient': {
      const g = ctx.createLinearGradient(0, 0, 0, SIZE);
      g.addColorStop(0, secondary);
      g.addColorStop(0.55, mix(secondary, primary, 0.6));
      g.addColorStop(1, primary);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, SIZE, SIZE);
      break;
    }
    case 'diagonal': {
      ctx.save();
      ctx.translate(SIZE / 2, SIZE / 2);
      ctx.rotate(-Math.PI / 4);
      ctx.fillStyle = secondary;
      for (let x = -SIZE * 1.5; x < SIZE * 1.5; x += 84) ctx.fillRect(x, -SIZE, 40, SIZE * 2);
      ctx.restore();
      break;
    }
    case 'yoke': {
      ctx.fillStyle = secondary;
      ctx.fillRect(0, 0, SIZE, 134);
      ctx.fillStyle = accent;
      ctx.fillRect(0, 134, SIZE, 12);
      break;
    }
  }
}

function fitFont(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, startSize: number, weight: string): number {
  let size = startSize;
  while (size > 10) {
    ctx.font = `${weight} ${size}px "Arial Black", Impact, Arial, sans-serif`;
    if (ctx.measureText(text).width <= maxWidth) break;
    size -= 2;
  }
  return size;
}

/** Draws text centred at (x, y) with a contrasting outline so it stays readable on any pattern. */
function drawOutlinedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  startSize: number,
  weight: string,
  fill: string,
  outline: string,
  outlineWidth = 5,
) {
  const trimmed = text.trim();
  if (!trimmed) return;
  fitFont(ctx, trimmed, maxWidth, startSize, weight);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = outlineWidth;
  ctx.strokeStyle = outline;
  ctx.strokeText(trimmed, x, y, maxWidth);
  ctx.fillStyle = fill;
  ctx.fillText(trimmed, x, y, maxWidth);
}

function shirtPath(): Path2D {
  const cx = 256;
  const torso = 104;
  const p = new Path2D();
  p.moveTo(cx - 42, 64);
  p.quadraticCurveTo(cx, 120, cx + 42, 64); // neckline
  p.lineTo(cx + torso, 76); // right shoulder
  p.lineTo(cx + torso + 100, 180); // right cuff outer
  p.lineTo(cx + torso + 46, 238); // right cuff inner
  p.lineTo(cx + torso, 176); // right armpit
  p.lineTo(cx + torso, 472); // right side
  p.quadraticCurveTo(cx, 494, cx - torso, 472); // hem
  p.lineTo(cx - torso, 176); // left side
  p.lineTo(cx - torso - 46, 238); // left cuff inner
  p.lineTo(cx - torso - 100, 180); // left cuff outer
  p.lineTo(cx - torso, 76); // left shoulder
  p.closePath();
  return p;
}

function drawShirt(ctx: CanvasRenderingContext2D, kit: Kit) {
  const cx = 256;
  const torso = 104;
  const path = shirtPath();

  ctx.save();
  ctx.clip(path);
  paintPattern(ctx, kit);

  if (kit.sleeveMode !== 'primary') {
    ctx.fillStyle = slotColor(kit, kit.sleeveMode);
    const sleeves: [number, number][][] = [
      [
        [cx + torso, 76],
        [cx + torso + 100, 180],
        [cx + torso + 46, 238],
        [cx + torso, 176],
      ],
      [
        [cx - torso, 76],
        [cx - torso - 100, 180],
        [cx - torso - 46, 238],
        [cx - torso, 176],
      ],
    ];
    for (const poly of sleeves) {
      ctx.beginPath();
      ctx.moveTo(poly[0][0], poly[0][1]);
      for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i][0], poly[i][1]);
      ctx.closePath();
      ctx.fill();
    }
  }

  const trim = slotColor(kit, kit.collarMode);
  // Collar band along the neckline.
  ctx.strokeStyle = trim;
  ctx.lineWidth = 30;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(cx - 44, 62);
  ctx.quadraticCurveTo(cx, 122, cx + 44, 62);
  ctx.stroke();
  // Sleeve cuffs.
  ctx.lineWidth = 30;
  ctx.beginPath();
  ctx.moveTo(cx + torso + 100, 180);
  ctx.lineTo(cx + torso + 46, 238);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - torso - 100, 180);
  ctx.lineTo(cx - torso - 46, 238);
  ctx.stroke();
  // Hem band.
  ctx.lineWidth = 26;
  ctx.beginPath();
  ctx.moveTo(cx - torso, 472);
  ctx.quadraticCurveTo(cx, 494, cx + torso, 472);
  ctx.stroke();
  ctx.restore();

  // Outline of the garment silhouette for definition.
  ctx.save();
  ctx.strokeStyle = 'rgba(8, 10, 16, 0.35)';
  ctx.lineWidth = 4;
  ctx.stroke(path);
  ctx.restore();

  const chestBg = PATTERN_BLEND.has(kit.pattern) ? mix(kit.primary, kit.secondary) : kit.primary;
  const textMain = contrastText(chestBg);
  const textOutline = textMain === '#ffffff' ? 'rgba(10, 14, 22, 0.55)' : 'rgba(255, 255, 255, 0.65)';

  drawOutlinedText(ctx, kit.sponsor, cx, 268, 186, 44, '900', textMain, textOutline, 6);
  drawOutlinedText(ctx, kit.team, cx, 448, 180, 26, '800', textMain, textOutline, 4);

  if (kit.number.trim()) {
    const numColor = contrastText(slotColor(kit, kit.sleeveMode === 'primary' ? 'primary' : kit.sleeveMode));
    drawOutlinedText(
      ctx,
      kit.number,
      cx + 62,
      140,
      62,
      38,
      '900',
      numColor,
      numColor === '#ffffff' ? 'rgba(10, 14, 22, 0.5)' : 'rgba(255, 255, 255, 0.5)',
      4,
    );
  }
}

function shortsPath(): Path2D {
  const cx = 256;
  const p = new Path2D();
  p.moveTo(cx - 102, 64);
  p.lineTo(cx + 102, 64);
  p.lineTo(cx + 128, 466);
  p.lineTo(cx + 26, 466);
  p.lineTo(cx + 10, 214);
  p.quadraticCurveTo(cx, 192, cx - 10, 214);
  p.lineTo(cx - 26, 466);
  p.lineTo(cx - 128, 466);
  p.closePath();
  return p;
}

function drawShorts(ctx: CanvasRenderingContext2D, kit: Kit) {
  const cx = 256;
  const path = shortsPath();

  ctx.save();
  ctx.clip(path);
  if (kit.shortsMode === 'primary' && SHORTS_PATTERN.has(kit.pattern)) {
    paintPattern(ctx, kit);
  } else {
    ctx.fillStyle = slotColor(kit, kit.shortsMode);
    ctx.fillRect(0, 0, SIZE, SIZE);
  }

  const accent = kit.accent;
  // Side stripes.
  ctx.strokeStyle = accent;
  ctx.lineWidth = 24;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(cx + 102, 64);
  ctx.lineTo(cx + 128, 466);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 102, 64);
  ctx.lineTo(cx - 128, 466);
  ctx.stroke();
  // Waistband.
  ctx.fillStyle = accent;
  ctx.fillRect(0, 52, SIZE, 36);
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = 'rgba(8, 10, 16, 0.35)';
  ctx.lineWidth = 4;
  ctx.stroke(path);
  ctx.restore();

  const base = slotColor(kit, kit.shortsMode);
  const bg = kit.shortsMode === 'primary' && SHORTS_PATTERN.has(kit.pattern) ? mix(kit.primary, kit.secondary) : base;
  const textMain = contrastText(bg) === '#ffffff' ? '#ffffff' : '#0f1218';
  const outline = textMain === '#ffffff' ? 'rgba(10, 14, 22, 0.45)' : 'rgba(255, 255, 255, 0.55)';
  drawOutlinedText(ctx, kit.number || '9', cx + 62, 360, 66, 52, '900', textMain, outline, 5);
}

function socksPath(): Path2D {
  const cx = 256;
  const p = new Path2D();
  p.moveTo(cx - 64, 84);
  p.lineTo(cx + 64, 84);
  p.lineTo(cx + 58, 396);
  p.quadraticCurveTo(cx + 58, 458, cx, 458);
  p.quadraticCurveTo(cx - 58, 458, cx - 58, 396);
  p.closePath();
  return p;
}

function drawSocks(ctx: CanvasRenderingContext2D, kit: Kit) {
  const path = socksPath();

  ctx.save();
  ctx.clip(path);
  if (kit.socksMode === 'primary' && SHORTS_PATTERN.has(kit.pattern)) {
    paintPattern(ctx, kit);
  } else {
    ctx.fillStyle = slotColor(kit, kit.socksMode);
    ctx.fillRect(0, 0, SIZE, SIZE);
  }

  ctx.fillStyle = kit.accent;
  ctx.fillRect(0, 76, SIZE, 46); // turnover band
  ctx.fillRect(0, 214, SIZE, 26);
  ctx.fillRect(0, 262, SIZE, 14);
  ctx.fillRect(0, 400, SIZE, 44); // toe
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = 'rgba(8, 10, 16, 0.35)';
  ctx.lineWidth = 4;
  ctx.stroke(path);
  ctx.restore();
}

/** Draws one kit part on a 2D context. `size` is the CSS pixel size of the target canvas. */
export function drawKitPart(ctx: CanvasRenderingContext2D, part: KitPart, kit: Kit, size = ARTBOARD) {
  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.scale(size / ARTBOARD, size / ARTBOARD);
  if (part === 'shirt') drawShirt(ctx, kit);
  else if (part === 'shorts') drawShorts(ctx, kit);
  else drawSocks(ctx, kit);
  ctx.restore();
}

/** Renders a kit part to a standalone canvas (used for PNG export). */
export function renderKitCanvas(part: KitPart, kit: Kit, size = EXPORT_SIZE): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  drawKitPart(ctx, part, kit, size);
  return canvas;
}

export function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'kit'
  );
}

export function downloadKitPart(kit: Kit, part: KitPart, size = EXPORT_SIZE) {
  const canvas = renderKitCanvas(part, kit, size);
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slugify(`${kit.name}-${kit.team}`)}-${part}-${size}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, 'image/png');
}
