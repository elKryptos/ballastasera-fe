/** What the pictures made to be shared are drawn with: the admin's Instagram posts
 * (features/admin/social-posts), a night's card (shared/night-share) and a dancer's (features/my-profile). */

/** A story's frame. Instagram's own buttons cover about the top 250 and the bottom 330: nothing
 * that matters is drawn there. */
export const STORY_WIDTH = 1080;
export const STORY_HEIGHT = 1920;

type Ctx = CanvasRenderingContext2D;

/** The fonts in, before drawing with them: a canvas doesn't redraw by itself when they come. Goes on without
 * those that can't be had. */
export async function loadFonts(fonts: readonly string[]): Promise<void> {
  await Promise.all(fonts.map((font) => document.fonts.load(font))).catch(() => undefined);
}

/** The flyer at `url`, to draw on a canvas that will be exported; null if it can't be had. Through fetch,
 * not an <img>: the site's own <img>s cache the flyers without CORS headers, and a canvas that drew one of
 * those can't be exported any more. `no-store` asks the API again, with them. */
export async function loadFlyer(url: string, signal?: AbortSignal): Promise<ImageBitmap | null> {
  try {
    const response = await fetch(url, { mode: 'cors', cache: 'no-store', signal });
    return response.ok ? await createImageBitmap(await response.blob()) : null;
  } catch {
    return null;
  }
}

/** The night's ink, and the veil of it over a blurred flyer. */
const INK = '#1a0e2e';
const VEIL: readonly (readonly [number, string])[] = [
  [0, 'rgba(26, 14, 46, 0.66)'],
  [0.45, 'rgba(26, 14, 46, 0.58)'],
  [1, 'rgba(26, 14, 46, 0.92)'],
];
/** How many pixels across a flyer is shrunk to, to blur it. */
const BLUR_PIXELS = 24;

/** The flyer blown up past the frame, blurred and under a dark veil: the picture takes its colours, and the
 * words on it read as on a plain one. False, nothing drawn, if the flyer has no size yet. */
export function drawFlyerBackdrop(ctx: Ctx, { width, height }: { width: number; height: number }, flyer: CanvasImageSource): boolean {
  const size = sourceSize(flyer);
  if (!size) return false;
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, width, height);
  // Blurred by shrinking it to a few pixels and blowing it back up, which
  // every browser does; a canvas's own filter, where there is one, smooths
  // the seams the enlargement leaves. Past the frame on every side, so the
  // blur doesn't fade its edges.
  const tiny = ctx.canvas.ownerDocument.createElement('canvas');
  tiny.width = BLUR_PIXELS;
  tiny.height = Math.round((BLUR_PIXELS * height) / width);
  const tinyCtx = tiny.getContext('2d');
  if (tinyCtx) {
    drawCovering(tinyCtx, flyer, size, 0, 0, tiny.width, tiny.height);
    const bleed = 120;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.filter = 'blur(24px) saturate(1.3)';
    ctx.drawImage(tiny, -bleed, -bleed, width + 2 * bleed, height + 2 * bleed);
    ctx.restore();
  }
  const veil = ctx.createLinearGradient(0, 0, 0, height);
  for (const [at, colour] of VEIL) veil.addColorStop(at, colour);
  ctx.fillStyle = veil;
  ctx.fillRect(0, 0, width, height);
  return true;
}

/** `source` as CSS's object-fit: cover: filling the box, what spills
 * cropped, centred. */
export function drawCovering(
  ctx: Ctx,
  source: CanvasImageSource,
  size: { width: number; height: number },
  x: number,
  y: number,
  width: number,
  height: number,
): void {
  const zoom = Math.max(width / size.width, height / size.height);
  const drawn = { width: size.width * zoom, height: size.height * zoom };
  ctx.drawImage(source, x + (width - drawn.width) / 2, y + (height - drawn.height) / 2, drawn.width, drawn.height);
}

export function sourceSize(source: CanvasImageSource): { width: number; height: number } | null {
  const { width, height } = source as { width?: unknown; height?: unknown };
  return typeof width === 'number' && typeof height === 'number' && width > 0 && height > 0 ? { width, height } : null;
}

/** `text` in lines no wider than `maxWidth`, in the context's current font. */
export function wrapped(ctx: Ctx, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const longer = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(longer).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = longer;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** `size`, or as much smaller as it takes for `text` to fit on one line. Measured again at the size found:
 * the title's font is drawn wider, for its size, the smaller it is (its optical size). */
export function fitSize(ctx: Ctx, text: string, weight: number, size: number, maxWidth: number, family: string): number {
  ctx.font = `${weight} ${size}px ${family}`;
  const width = ctx.measureText(text).width;
  if (width <= maxWidth) return size;
  let fit = Math.floor((size * maxWidth) / width);
  for (; fit > 1; fit--) {
    ctx.font = `${weight} ${fit}px ${family}`;
    if (ctx.measureText(text).width <= maxWidth) break;
  }
  return fit;
}

/** The font that does it. */
export function fitted(ctx: Ctx, text: string, weight: number, size: number, maxWidth: number, family: string): string {
  return `${weight} ${fitSize(ctx, text, weight, size, maxWidth, family)}px ${family}`;
}

/** `text` cut short with an ellipsis where it's wider than `maxWidth`, in
 * the context's current font. */
export function clipped(ctx: Ctx, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let end = text.length;
  while (end > 1 && ctx.measureText(`${text.slice(0, end).trimEnd()}…`).width > maxWidth) end--;
  return `${text.slice(0, end).trimEnd()}…`;
}
