import { linkParts } from './linked-text';

describe('linkParts', () => {
  it('links a bare www. address with its https://', () => {
    expect(linkParts('sul sito www.club.it entro sabato')).toEqual([
      { text: 'sul sito ' },
      { text: 'www.club.it', href: 'https://www.club.it' },
      { text: ' entro sabato' },
    ]);
  });

  // Built from their codes: typed in, they'd be as invisible here as in the text they came from.
  it.each([
    ['word joiner', 0x2060],
    ['zero-width space', 0x200b],
    ['byte order mark', 0xfeff],
  ])('ends an address at a %s pasted after it', (_name, code) => {
    const invisible = String.fromCharCode(code);
    const link = linkParts(`registrarsi su www.mctimeclub.it${invisible} almeno 48 ore prima`).find((part) => part.href);
    expect(link).toEqual({ text: 'www.mctimeclub.it', href: 'https://www.mctimeclub.it' });
  });
});
