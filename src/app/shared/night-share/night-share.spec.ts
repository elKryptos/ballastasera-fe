import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { StorySheet } from '../story-sheet/story-sheet';
import { NightShare } from './night-share';
import { SharedNight } from './night-story';

const NIGHT: SharedNight = {
  id: 'e1',
  slug: 'latin-night',
  title: 'Latin Night',
  startAt: '2026-12-30T21:00:00Z',
  endAt: null,
  eventType: 'CLUB',
  venueName: 'Zoo Club',
  address: 'Via Panfilo Castaldi 8, 20092, Cinisello Balsamo, Lombardy, Italy',
  flyerUrl: 'https://example.com/f1.jpg',
};

describe('NightShare', () => {
  let asked: string[];
  let works: boolean;

  beforeEach(() => {
    asked = [];
    works = true;
    vi.stubGlobal('fetch', (url: string) => {
      asked.push(url);
      return works ? Promise.resolve(new Response('flyer')) : Promise.reject(new Error('no'));
    });
    vi.stubGlobal('createImageBitmap', () => Promise.resolve({ width: 4, height: 5 }));
    // jsdom has no fonts to load.
    Object.defineProperty(document, 'fonts', { configurable: true, value: { load: () => Promise.resolve([]) } });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    Reflect.deleteProperty(document, 'fonts');
  });

  function share() {
    const fixture = TestBed.createComponent(NightShare);
    fixture.componentRef.setInput('night', NIGHT);
    fixture.detectChanges();
    const sheet = fixture.debugElement.query(By.directive(StorySheet)).componentInstance as StorySheet;
    return { fixture, sheet };
  }

  it("shares the night's own page, in a file named after it", () => {
    const { sheet } = share();
    expect(sheet.link()).toBe(`${location.origin}/evento/e1`);
    expect(sheet.fileName()).toBe('ballastasera-latin-night.jpg');
    expect(sheet.subtitle()).toBe('Latin Night · Zoo Club');
  });

  it('downloads a flyer once, however many times its card is drawn; another one, anew', async () => {
    const { fixture, sheet } = share();
    await sheet.prepare()();
    fixture.componentRef.setInput('going', true);
    fixture.detectChanges();
    await sheet.prepare()();
    expect(asked).toEqual(['https://example.com/f1.jpg']);

    fixture.componentRef.setInput('night', { ...NIGHT, id: 'e2', flyerUrl: 'https://example.com/f2.jpg' });
    fixture.detectChanges();
    await sheet.prepare()();
    expect(asked).toEqual(['https://example.com/f1.jpg', 'https://example.com/f2.jpg']);
  });

  it('says «Io ci vado!» for who goes, but not once the night is over', () => {
    vi.useFakeTimers({ toFake: ['Date'], now: Date.parse('2026-12-30T22:00:00Z') });
    try {
      const { fixture, sheet } = share();
      expect(sheet.label()).not.toContain('Io ci vado!');
      fixture.componentRef.setInput('going', true);
      fixture.detectChanges();
      expect(sheet.label()).toContain('Io ci vado!');

      vi.setSystemTime(Date.parse('2026-12-31T12:00:00Z'));
      fixture.componentRef.setInput('night', { ...NIGHT });
      fixture.detectChanges();
      expect(sheet.label()).not.toContain('Io ci vado!');
    } finally {
      vi.useRealTimers();
    }
  });

  it('asks again for one it could not have', async () => {
    const { sheet } = share();
    works = false;
    await sheet.prepare()();
    works = true;
    await sheet.prepare()();
    expect(asked).toHaveLength(2);
  });
});
