import { danceStyleColor, inDanceStyleOrder } from './dance-styles';

const style = (slug: string, id = 0) => ({ id, slug, name: slug });

describe('dance styles', () => {
  it('puts the most danced first and a style it does not list last', () => {
    const slugs = [
      'nuovo-stile',
      'cha-cha-cha',
      'merengue',
      'salsa',
      'reggaeton',
      'bachata',
      'rueda-de-casino',
      'kizomba',
    ];
    expect(inDanceStyleOrder(slugs.map(style)).map((s) => s.slug)).toEqual([
      'salsa',
      'bachata',
      'kizomba',
      'reggaeton',
      'rueda-de-casino',
      'merengue',
      'cha-cha-cha',
      'nuovo-stile',
    ]);
  });

  it('gives each listed style its colour, none to the others', () => {
    expect(danceStyleColor(style('rueda-de-casino'))).toBe('var(--ev-style-rueda-de-casino)');
    expect(danceStyleColor(style('nuovo-stile'))).toBeUndefined();
  });
});
