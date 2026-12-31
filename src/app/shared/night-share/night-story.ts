/** The picture «Condividi» makes of a night, for the Instagram stories (canvas «Condividi una serata», card A,
 * «Locandina»): its flyer whole over itself blurred, «Io ci vado!» on its corner for who goes, then when, what
 * and where, and the site. Without a flyer, the date in its place. Always in the dark look; no Angular in here:
 * NightShare loads the flyer, StorySheet owns the canvas. */

import { spansDays } from '../../core/config/event-types';
import { EventCardDto } from '../../core/models/event.model';
import { BODY_FONT, DISPLAY_FONT, drawLockup } from '../../core/utils/brand-canvas';
import { capitalize, nightLongDate, nightSpanLabel } from '../../core/utils/event-filters';
import { addressTown, formatClock } from '../../core/utils/event-format';
import { STORY_HEIGHT, STORY_WIDTH, clipped, drawFlyerBackdrop, fitSize, fitted, sourceSize, wrapped } from '../../core/utils/story-canvas';

/** What the card and its sheet need of a night: a card's, or a night's page's. */
export type SharedNight = Pick<EventCardDto, 'id' | 'slug' | 'title' | 'startAt' | 'endAt' | 'eventType' | 'venueName' | 'address' | 'flyerUrl'>;

export interface NightStoryData {
  /** "Giovedì 31 dicembre · 22:30"; a congress's days, "29 nov – 3 dic". */
  when: string;
  title: string;
  /** "Ahynama Club · Segrate"; a night named after its venue, just the town. */
  where: string;
  /** In place of a missing flyer: "Giovedì", "31", "dicembre". */
  date: { weekday: string; day: string; month: string };
  going: boolean;
}

export function nightStoryData(night: SharedNight, going: boolean): NightStoryData {
  const date = capitalize(nightLongDate(night));
  const [weekday, day, month] = date.split(' ');
  const same = night.venueName?.trim().toLowerCase() === night.title.trim().toLowerCase();
  return {
    when: spansDays(night.eventType) ? nightSpanLabel(night) : `${date} · ${formatClock(night.startAt)}`,
    title: night.title.trim(),
    where: [same ? null : night.venueName, addressTown(night.address)].filter(Boolean).join(' · '),
    date: { weekday, day, month },
    going,
  };
}

/** The fonts drawNightStory uses, for loadFonts before drawing. */
export const NIGHT_STORY_FONTS = [
  `800 40px ${DISPLAY_FONT}`,
  `600 40px ${BODY_FONT}`,
  `700 40px ${BODY_FONT}`,
  `800 40px ${BODY_FONT}`,
];

const BONE = '#fdf2ec';
const SOFT = '#f0dfe2';
const ROSE = '#ff4d6d';
const ROSE_LINK = '#ff9fb3';
const GOLD = '#ffd166';
const INK = '#1b1819';

type Ctx = CanvasRenderingContext2D;

const CENTER = STORY_WIDTH / 2;
const INNER = STORY_WIDTH - 2 * 72;

/** The words stand on the site's line, the last above what Instagram covers, and grow up from it. */
const SITE_Y = 1577;
const WHERE_Y = 1494;
const TITLE_SIZE = 93;
/** Under this the title goes on two lines rather than smaller. */
const TITLE_MIN = 75;
const TITLE_TWO_LINES = 78;
const TITLE_LEAST = 57;
const TITLE_LEADING = 1.06;

/** The flyer's box: its top, how large at most, and the room under it (the pill hangs into it, by PILL_HANG;
 * lower off a square flyer, whose words run to the edge). */
const FLYER_TOP = 366;
const FLYER_WIDTH = 756;
const FLYER_HEIGHT = 786;
const FLYER_GAP = 118;
const PILL_HANG = 84;
const SQUARE_PILL_HANG = 120;
const RADIUS = 48;

/** Draws the whole card; `flyer` null draws the date in its place. */
export function drawNightStory(ctx: Ctx, data: NightStoryData, flyer: CanvasImageSource | null): void {
  const size = flyer ? sourceSize(flyer) : null;
  if (!flyer || !size || !drawFlyerBackdrop(ctx, { width: STORY_WIDTH, height: STORY_HEIGHT }, flyer)) drawGlow(ctx);
  drawLockup(ctx, CENTER, 320, 72, { text: BONE, accent: ROSE, bars: INK });

  const wordsTop = drawWords(ctx, data);

  // Whole, in its own proportions: it's the venue's picture, not ours to crop.
  const ratio = size ? size.width / size.height : 210 / 262;
  const hang = ratio >= 0.96 ? SQUARE_PILL_HANG : PILL_HANG;
  const room = Math.min(FLYER_HEIGHT, wordsTop - FLYER_GAP - (data.going ? hang - PILL_HANG : 0) - FLYER_TOP);
  const width = Math.min(FLYER_WIDTH, room * ratio);
  const height = width / ratio;
  const x = CENTER - width / 2;
  const y = FLYER_TOP + (room - height) / 2;
  drawBox(ctx, x, y, width, height);
  if (flyer && size) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, RADIUS);
    ctx.clip();
    ctx.drawImage(flyer, x, y, width, height);
    ctx.restore();
  } else {
    drawDate(ctx, data.date, y, width, height);
  }
  if (data.going) drawPill(ctx, x + width + 102, y + height + hang);
}

/** When, the title (one line, or two) and where, over the site; returns where they start. */
function drawWords(ctx: Ctx, data: NightStoryData): number {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = ROSE_LINK;
  ctx.font = `800 48px ${BODY_FONT}`;
  ctx.fillText('ballastasera.it', CENTER, SITE_Y);

  let y = WHERE_Y;
  if (data.where) {
    ctx.fillStyle = SOFT;
    ctx.font = fitted(ctx, data.where, 600, 44, INNER, BODY_FONT);
    ctx.fillText(data.where, CENTER, y);
    y -= 72;
  }

  const { lines, size } = titleLines(ctx, data.title);
  ctx.fillStyle = BONE;
  ctx.font = `800 ${size}px ${DISPLAY_FONT}`;
  for (const line of [...lines].reverse()) {
    ctx.fillText(clipped(ctx, line, INNER), CENTER, y);
    y -= size * TITLE_LEADING;
  }

  y -= 8;
  ctx.fillStyle = GOLD;
  ctx.font = fitted(ctx, data.when, 700, 44, INNER, BODY_FONT);
  ctx.fillText(data.when, CENTER, y);
  ctx.textAlign = 'left';
  return y - 44;
}

/** The title on one line if it needn't shrink much, else on two, smaller if it takes that; what still
 * doesn't fit stays on the second, cut short where it's drawn. */
function titleLines(ctx: Ctx, title: string): { lines: string[]; size: number } {
  const one = fitSize(ctx, title, 800, TITLE_SIZE, INNER, DISPLAY_FONT);
  if (one >= TITLE_MIN) return { lines: [title], size: one };
  for (let size = TITLE_TWO_LINES; ; size -= 3) {
    ctx.font = `800 ${size}px ${DISPLAY_FONT}`;
    const lines = wrapped(ctx, title, INNER);
    if (lines.length <= 2 && lines.every((line) => ctx.measureText(line).width <= INNER)) return { lines, size };
    if (size <= TITLE_LEAST) return { lines: lines.length > 2 ? [lines[0], lines.slice(1).join(' ')] : lines, size };
  }
}

/** The flyer's shadow (and, without one, the rose tile the date goes on). */
function drawBox(ctx: Ctx, x: number, y: number, width: number, height: number): void {
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
  ctx.shadowBlur = 132;
  ctx.shadowOffsetY = 54;
  ctx.fillStyle = ROSE;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, RADIUS);
  ctx.fill();
  ctx.restore();
}

function drawDate(ctx: Ctx, { weekday, day, month }: NightStoryData['date'], y: number, width: number, height: number): void {
  const middle = y + height / 2;
  const k = height / FLYER_HEIGHT;
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = fitted(ctx, weekday, 700, 58 * k, width - 60, BODY_FONT);
  ctx.fillText(weekday, CENTER, middle - 215 * k);
  ctx.font = `800 ${354 * k}px ${DISPLAY_FONT}`;
  ctx.fillText(day, CENTER, middle + 12 * k);
  ctx.font = fitted(ctx, month, 700, 58 * k, width - 60, BODY_FONT);
  ctx.fillText(month, CENTER, middle + 215 * k);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

/** «✓ Io ci vado!», slightly turned, its bottom right corner at (right, bottom) before the turn. */
function drawPill(ctx: Ctx, right: number, bottom: number): void {
  const text = 'Io ci vado!';
  const check = 58;
  const gap = 20;
  const height = 108;
  ctx.save();
  ctx.font = `800 51px ${DISPLAY_FONT}`;
  const textWidth = ctx.measureText(text).width;
  const width = 48 + check + gap + textWidth + 48;
  ctx.translate(right - width / 2, bottom - height / 2);
  ctx.rotate((-5 * Math.PI) / 180);
  ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
  ctx.shadowBlur = 54;
  ctx.shadowOffsetY = 18;
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.roundRect(-width / 2, -height / 2, width, height, height / 2);
  ctx.fill();
  ctx.shadowColor = 'transparent';

  // The row's ✓, drawn in a 24×24 box.
  const left = -width / 2 + 48;
  const k = check / 24;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.4 * k;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(left + 6 * k, (12.5 - 12) * k);
  ctx.lineTo(left + 10 * k, (16.5 - 12) * k);
  ctx.lineTo(left + 18 * k, (8 - 12) * k);
  ctx.stroke();

  ctx.fillStyle = INK;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, left + check + gap, 3);
  ctx.restore();
}

/** Without a flyer: the app's dark ground, a rose light in its corner. */
function drawGlow(ctx: Ctx): void {
  const ground = ctx.createLinearGradient(0, 0, 0, STORY_HEIGHT);
  ground.addColorStop(0, '#2b2025');
  ground.addColorStop(1, '#171314');
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, STORY_WIDTH, STORY_HEIGHT);
  const light = ctx.createRadialGradient(STORY_WIDTH, 0, 0, STORY_WIDTH, 0, 1320);
  light.addColorStop(0, 'rgba(255, 77, 109, 0.34)');
  light.addColorStop(1, 'rgba(255, 77, 109, 0)');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, STORY_WIDTH, STORY_HEIGHT);
}
