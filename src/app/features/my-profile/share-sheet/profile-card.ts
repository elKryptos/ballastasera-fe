/** The picture "Condividi" makes of a dancer's profile, for the Instagram stories (canvas 4's
 * "Condividi il tuo profilo"): the brand, the face (or the initial on its colour), the name, role and
 * city, the styles at their level and the link to the profile. Drawn on a canvas, always in the dark
 * look; no Angular in here: ShareSheet loads the photo, StorySheet owns the canvas and the share. */

import { BODY_FONT, DISPLAY_FONT, drawLockup } from '../../../core/utils/brand-canvas';
import { STORY_HEIGHT, STORY_WIDTH, drawCovering, fitted, sourceSize } from '../../../core/utils/story-canvas';

/** The fonts drawProfileCard uses, for loadFonts before drawing. */
export const PROFILE_CARD_FONTS = [`800 40px ${DISPLAY_FONT}`, `500 40px ${BODY_FONT}`, `800 40px ${BODY_FONT}`];

/** The app's dark colours (styles.css), and the dance levels' (--ev-level-N). */
const GROUND = '#0f0d0e';
const RINGS = ['#2b1e25', '#241b20', '#1e171b'];
const BONE = '#f5eeea';
const SOFT = '#c2b8b4';
const MUTED = '#b0a6a2';
const ROSE = '#ff4f7b';
const ROSE_LINK = '#ff7a9c';
const INK = '#1b1819';
export const LEVEL_COLORS = ['#4ade80', '#9be15d', '#f5c04a', '#ffa62b'];

export interface ProfileCardStyle {
  /** "Salsa · Avanzato". */
  label: string;
  /** Its level's colour (LEVEL_COLORS). */
  color: string;
}

export interface ProfileCardData {
  name: string;
  initial: string;
  /** The person's colour behind the initial, and the initial's. */
  tone: { bg: string; fg: string };
  /** "Leader · Milano", or empty. */
  line: string;
  styles: ProfileCardStyle[];
  /** "ballastasera.it/@kryptos". */
  link: string;
}

type Ctx = CanvasRenderingContext2D;

const CENTER = STORY_WIDTH / 2;
const AVATAR_Y = 720;
const AVATAR_RADIUS = 220;

/** Draws the whole card; `photo` null draws the initial instead. */
export function drawProfileCard(ctx: Ctx, data: ProfileCardData, photo: CanvasImageSource | null): void {
  ctx.fillStyle = GROUND;
  ctx.fillRect(0, 0, STORY_WIDTH, STORY_HEIGHT);
  drawRings(ctx);
  drawLockup(ctx, CENTER, 330, 92, { text: BONE, accent: ROSE, bars: INK });
  drawAvatar(ctx, data, photo);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = BONE;
  ctx.font = fitted(ctx, data.name, 800, 100, STORY_WIDTH - 160, DISPLAY_FONT);
  ctx.fillText(data.name, CENTER, AVATAR_Y + AVATAR_RADIUS + 150);

  let y = AVATAR_Y + AVATAR_RADIUS + 225;
  if (data.line) {
    ctx.fillStyle = SOFT;
    ctx.font = fitted(ctx, data.line, 500, 46, STORY_WIDTH - 160, BODY_FONT);
    ctx.fillText(data.line, CENTER, y);
    y += 70;
  }
  drawStyles(ctx, data.styles, y);

  ctx.textAlign = 'center';
  ctx.fillStyle = MUTED;
  ctx.font = `500 40px ${BODY_FONT}`;
  ctx.fillText('Ci vediamo in pista', CENTER, 1500);
  ctx.fillStyle = ROSE_LINK;
  ctx.font = fitted(ctx, data.link, 800, 54, STORY_WIDTH - 160, BODY_FONT);
  ctx.fillText(data.link, CENTER, 1575);
}

/** Rings round the face, as on the profile's band. */
function drawRings(ctx: Ctx): void {
  ctx.lineWidth = 6;
  [360, 500, 640].forEach((radius, index) => {
    ctx.strokeStyle = RINGS[index];
    ctx.beginPath();
    ctx.arc(CENTER, AVATAR_Y, radius, 0, Math.PI * 2);
    ctx.stroke();
  });
}

function drawAvatar(ctx: Ctx, data: ProfileCardData, photo: CanvasImageSource | null): void {
  const size = photo && sourceSize(photo);
  ctx.save();
  ctx.beginPath();
  ctx.arc(CENTER, AVATAR_Y, AVATAR_RADIUS, 0, Math.PI * 2);
  ctx.clip();
  if (photo && size) {
    drawCovering(ctx, photo, size, CENTER - AVATAR_RADIUS, AVATAR_Y - AVATAR_RADIUS, AVATAR_RADIUS * 2, AVATAR_RADIUS * 2);
  } else {
    ctx.fillStyle = data.tone.bg;
    ctx.fillRect(CENTER - AVATAR_RADIUS, AVATAR_Y - AVATAR_RADIUS, AVATAR_RADIUS * 2, AVATAR_RADIUS * 2);
    ctx.fillStyle = data.tone.fg;
    ctx.font = `800 ${AVATAR_RADIUS}px ${DISPLAY_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(data.initial, CENTER, AVATAR_Y + AVATAR_RADIUS * 0.06);
  }
  ctx.restore();
  ctx.lineWidth = 16;
  ctx.strokeStyle = ROSE;
  ctx.beginPath();
  ctx.arc(CENTER, AVATAR_Y, AVATAR_RADIUS + 8, 0, Math.PI * 2);
  ctx.stroke();
}

/** The styles as chips in their level's colour, centred, wrapping to a second row (no more). */
function drawStyles(ctx: Ctx, styles: ProfileCardStyle[], top: number): void {
  const height = 80;
  const gap = 18;
  const padding = 30;
  const maxWidth = STORY_WIDTH - 160;
  ctx.font = `800 38px ${BODY_FONT}`;
  const rows: { style: ProfileCardStyle; width: number }[][] = [[]];
  let rowWidth = 0;
  for (const style of styles) {
    const width = ctx.measureText(style.label).width + padding * 2;
    if (rowWidth + width > maxWidth && rows[rows.length - 1].length) {
      if (rows.length === 2) break;
      rows.push([]);
      rowWidth = 0;
    }
    rows[rows.length - 1].push({ style, width });
    rowWidth += width + gap;
  }
  rows.forEach((row, index) => {
    const total = row.reduce((sum, chip) => sum + chip.width, 0) + gap * (row.length - 1);
    let x = CENTER - total / 2;
    const y = top + index * (height + gap);
    for (const { style, width } of row) {
      ctx.fillStyle = `${style.color}29`;
      ctx.beginPath();
      ctx.roundRect(x, y, width, height, 22);
      ctx.fill();
      ctx.fillStyle = style.color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(style.label, x + width / 2, y + height / 2 + 2);
      x += width + gap;
    }
  });
}
