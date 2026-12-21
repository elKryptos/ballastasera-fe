import { DanceStyleDto } from '../models/dance-style.model';

/** How the styles line up when picking a night's, what's danced most first, each in its colour
 * (--ev-style-<slug> in styles.css, dark and light). By slug, as the backend names them; one added
 * later and not listed here goes last, in the form's sky blue. */
const DANCE_STYLE_ORDER = [
  'salsa',
  'bachata',
  'kizomba',
  'reggaeton',
  'rueda-de-casino',
  'merengue',
  'cha-cha-cha',
];

const rank = (style: DanceStyleDto): number => {
  const at = DANCE_STYLE_ORDER.indexOf(style.slug);
  return at === -1 ? DANCE_STYLE_ORDER.length : at;
};

export function inDanceStyleOrder(styles: DanceStyleDto[]): DanceStyleDto[] {
  return [...styles].sort((a, b) => rank(a) - rank(b));
}

/** The style's colour, or undefined for one without its own. */
export function danceStyleColor(style: DanceStyleDto): string | undefined {
  return DANCE_STYLE_ORDER.includes(style.slug) ? `var(--ev-style-${style.slug})` : undefined;
}

/** The same colour from a style's name, as a night's card lists them ("Rueda de casino"); one without its
 * own in the form's sky blue (--ev-pick). */
export function danceStyleNameColor(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return DANCE_STYLE_ORDER.includes(slug) ? `var(--ev-style-${slug})` : 'var(--ev-pick)';
}
