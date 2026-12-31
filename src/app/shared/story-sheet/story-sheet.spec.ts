import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ToastService } from '../../core/services/toast.service';
import { PaintStory, StorySheet } from './story-sheet';

const LINK = 'https://ballastasera.it/evento/e1';

describe('StorySheet', () => {
  let toasts: string[];
  /** What the phone was asked, in order. */
  let calls: string[];
  let shared: ShareData | null;
  let clipboard: () => Promise<void>;
  const { showModal, close } = HTMLDialogElement.prototype;
  const { getContext, toBlob } = HTMLCanvasElement.prototype;

  beforeEach(() => {
    toasts = [];
    calls = [];
    shared = null;
    clipboard = () => Promise.resolve();
    HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
      this.removeAttribute('open');
    };
    // jsdom draws nothing.
    HTMLCanvasElement.prototype.getContext = (() => ({ clearRect: () => undefined })) as never;
    HTMLCanvasElement.prototype.toBlob = (done, type) => done(new Blob(['card'], { type }));
    vi.stubGlobal('navigator', {
      canShare: () => true,
      share: (data: ShareData) => {
        calls.push('share');
        shared = data;
        return Promise.resolve();
      },
      clipboard: {
        writeText: (text: string) => {
          calls.push(`copy ${text}`);
          return clipboard();
        },
      },
    });
    TestBed.configureTestingModule({
      providers: [{ provide: ToastService, useValue: { show: (message: string) => toasts.push(message) } }],
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    Object.assign(HTMLDialogElement.prototype, { showModal, close });
    Object.assign(HTMLCanvasElement.prototype, { getContext, toBlob });
  });

  async function sheet(phone: boolean, inputs: Record<string, unknown> = {}) {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: phone && query === '(pointer: coarse)' }));
    const fixture = TestBed.createComponent(StorySheet);
    set(fixture, {
      title: 'Condividi la serata',
      label: 'Capodanno Latino',
      link: LINK,
      shareTitle: 'Capodanno Latino',
      fileName: 'ballastasera-e1.jpg',
      sendLink: true,
      prepare: () => Promise.resolve<PaintStory>(() => undefined),
      open: true,
      ...inputs,
    });
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const buttons = () => [...el.querySelectorAll<HTMLButtonElement>('.footer button')];
    /** The card drawn, its button there to press. */
    const ready = () =>
      vi.waitFor(() => {
        fixture.detectChanges();
        expect(buttons()[0].disabled).toBe(false);
      });
    return { fixture, el, buttons, ready, labels: () => buttons().map((button) => button.textContent!.trim()) };
  }

  function set(fixture: ComponentFixture<StorySheet>, inputs: Record<string, unknown>) {
    Object.entries(inputs).forEach(([name, value]) => fixture.componentRef.setInput(name, value));
    fixture.detectChanges();
  }

  it('on a phone copies the link, then hands over the picture alone', async () => {
    const { buttons, labels, ready } = await sheet(true);
    await ready();
    expect(labels()).toEqual(['Condividi nelle storie', 'Invia il link', 'Copia il link']);
    buttons()[0].click();
    await vi.waitFor(() => expect(calls).toEqual([`copy ${LINK}`, 'share']));
    expect(shared).toEqual({ files: [expect.any(File)] });
    expect(shared!.files![0].name).toBe('ballastasera-e1.jpg');
    expect(shared!.files![0].type).toBe('image/jpeg');
    expect(toasts).toEqual([]);
  });

  it('shares the picture all the same, and says so, if the link could not be copied', async () => {
    const { buttons, ready } = await sheet(true);
    await ready();
    clipboard = () => Promise.reject(new Error('no'));
    buttons()[0].click();
    await vi.waitFor(() => expect(shared).not.toBeNull());
    expect(toasts).toEqual(['Non siamo riusciti a copiare il link.']);
  });

  it.each([
    ['NotAllowedError', ['Il telefono non ha aperto la condivisione. Riprova.']],
    ['AbortError', []],
  ])('says it when the phone refused to share, not when it was dismissed (%s)', async (name, said) => {
    const { buttons, ready } = await sheet(true);
    await ready();
    let asked = false;
    navigator.share = () => {
      asked = true;
      return Promise.reject(new DOMException('no', name));
    };
    buttons()[0].click();
    await vi.waitFor(() => expect(asked).toBe(true));
    await new Promise((resolve) => setTimeout(resolve));
    expect(toasts).toEqual(said);
  });

  it('sends the link alone', async () => {
    const { buttons } = await sheet(true);
    buttons()[1].click();
    await vi.waitFor(() => expect(shared).toEqual({ title: 'Capodanno Latino', url: LINK }));
  });

  it("on a computer offers the download, whatever its own share panel takes", async () => {
    const { labels, el } = await sheet(false);
    expect(labels()).toEqual(['Scarica la card', 'Copia il link']);
    expect(el.textContent).not.toContain('Il link si copia da solo');
  });

  it("for a profile shares the picture with its address, as it did, and copies nothing by itself", async () => {
    const { buttons, labels, ready } = await sheet(true, { sendLink: false, fileName: 'ballastasera-kryptos.png' });
    await ready();
    expect(labels()).toEqual(['Condividi nelle storie', 'Copia il link']);
    buttons()[0].click();
    await vi.waitFor(() => expect(shared).toEqual({ files: [expect.any(File)], title: 'Capodanno Latino', url: LINK }));
    expect(calls).toEqual(['share']);
    expect(shared!.files![0].type).toBe('image/png');
  });

  it("waits for the card, and never draws a late one over another night's", async () => {
    const drawn: string[] = [];
    let late!: (paint: PaintStory) => void;
    const { fixture, buttons, ready } = await sheet(true, { prepare: () => new Promise<PaintStory>((resolve) => (late = resolve)) });
    fixture.detectChanges();
    expect(buttons()[0].disabled).toBe(true);

    set(fixture, { prepare: () => Promise.resolve<PaintStory>(() => drawn.push('second')) });
    await vi.waitFor(() => expect(drawn).toEqual(['second']));
    late(() => drawn.push('first'));
    await ready();
    expect(drawn).toEqual(['second']);
  });

  it('says it when the card could not be drawn', async () => {
    const { buttons, ready } = await sheet(true, { prepare: () => Promise.reject(new Error('no')) });
    await ready();
    buttons()[0].click();
    expect(toasts).toEqual(["Non siamo riusciti a preparare l'immagine. Riprova tra poco."]);
    expect(shared).toBeNull();
  });

  it('draws it again when it could not be, so the next tap shares it', async () => {
    let works = false;
    const { buttons, ready } = await sheet(true, {
      prepare: () => (works ? Promise.resolve<PaintStory>(() => undefined) : Promise.reject(new Error('no'))),
    });
    await ready();
    works = true;
    buttons()[0].click();
    expect(toasts).toHaveLength(1);
    await ready();
    buttons()[0].click();
    await vi.waitFor(() => expect(shared).toEqual({ files: [expect.any(File)] }));
    expect(toasts).toHaveLength(1);
  });
});
