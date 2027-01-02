import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { EventDetailDto } from '../../../core/models/event.model';
import { CitiesService } from '../../../core/services/cities.service';
import { EventManagementService } from '../../../core/services/event-management.service';
import { EventsService } from '../../../core/services/events.service';
import { EVENT_MANAGEMENT_CONTEXT } from '../event-management.context';
import { ManagedEvent } from './managed-event';

const NIGHT = {
  id: 'e1',
  title: 'Salsa Point',
  status: 'PENDING',
  flyerStatus: 'PROCESSING',
  flyerUrl: null,
  updatedAt: '2026-12-28T10:00:00Z',
} as unknown as EventDetailDto;

/** The flyer being converted: the page asks again every three seconds. */
describe('ManagedEvent, while its flyer is converted', () => {
  let fixture: ComponentFixture<ManagedEvent>;
  const getEventDetail = vi.fn();

  const afterAPoll = async (fresh: Partial<EventDetailDto>) => {
    getEventDetail.mockReturnValue(of({ ...NIGHT, ...fresh }));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: 'e1' }) } } },
        { provide: EVENT_MANAGEMENT_CONTEXT, useValue: { scope: 'admin', basePath: '/admin/serate', listLabel: 'Serate' } },
        { provide: EventManagementService, useValue: { getManaged: () => of(NIGHT) } },
        { provide: EventsService, useValue: { getEventDetail } },
      ],
    });
    TestBed.overrideComponent(ManagedEvent, { set: { template: '{{ event()?.title }}|{{ event()?.updatedAt }}', imports: [] } });
    fixture = TestBed.createComponent(ManagedEvent);
    TestBed.tick();
    await vi.advanceTimersByTimeAsync(3000);
    fixture.detectChanges();
    expect(getEventDetail).toHaveBeenCalledTimes(1);
    return (fixture.nativeElement as HTMLElement).textContent;
  };

  beforeEach(() => {
    vi.useFakeTimers();
    getEventDetail.mockReset();
  });
  afterEach(() => vi.useRealTimers());

  it('takes the whole night, so what is on screen is the version «Pubblica» sends', async () => {
    const shown = await afterAPoll({ title: 'Un altro titolo', flyerStatus: 'READY', updatedAt: '2026-12-28T10:05:00Z' });
    expect(shown).toBe('Un altro titolo|2026-12-28T10:05:00Z');
  });

  it('drops a read older than what is on screen', async () => {
    const shown = await afterAPoll({ title: 'Quello di prima', updatedAt: '2026-12-28T09:59:00Z' });
    expect(shown).toBe('Salsa Point|2026-12-28T10:00:00Z');
  });
});

/** Where the form leads once a proposed night is sent. */
describe('ManagedEvent, a proposed night waiting', () => {
  const startAt = new Date(Date.now() + 7 * 86_400_000).toISOString();
  const WAITING = {
    ...NIGHT, flyerStatus: null, startAt, endAt: null, cityName: 'Bari', address: 'Via Roma 1', eventType: 'EVENT',
    danceStyles: ['Salsa'], free: true, price: null, organizer: null, venue: null, goingCount: 0, likesCount: 0,
  } as unknown as EventDetailDto;

  const shown = async (event: EventDetailDto, upcoming: unknown[]) => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: 'e1' }) } } },
        {
          provide: EVENT_MANAGEMENT_CONTEXT,
          useValue: { scope: 'submitter', basePath: '/le-tue-segnalazioni', listLabel: 'Le tue segnalazioni' },
        },
        { provide: EventManagementService, useValue: { getManaged: () => of(event) } },
        { provide: EventsService, useValue: {} },
        { provide: CitiesService, useValue: { getUpcomingOrNone: () => of(upcoming) } },
      ],
    });
    const fixture = TestBed.createComponent(ManagedEvent);
    await fixture.whenStable();
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  };

  it('says it waits for its city to open, not just for the approval (D21)', async () => {
    const text = await shown(WAITING, [{ id: 2, name: 'Bari', isActive: false }]);
    expect(text).toContain('Bari è in arrivo');
    expect(text).toContain('Visibile quando apriamo Bari');
    expect(text).not.toContain("Visibile dopo l'approvazione");
  });

  it('only waits for the approval in an open city', async () => {
    const text = await shown({ ...WAITING, cityName: 'Milano' }, [{ id: 2, name: 'Bari', isActive: false }]);
    expect(text).not.toContain('è in arrivo');
    expect(text).toContain("Visibile dopo l'approvazione");
  });
});

/** Taking the flyer off, asked first in a sheet. */
describe('ManagedEvent, its flyer taken off', () => {
  // jsdom's <dialog> has no showModal: the open attribute is enough here (as in night-card.spec).
  const { showModal, close } = HTMLDialogElement.prototype;
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
      this.removeAttribute('open');
    };
  });
  afterAll(() => Object.assign(HTMLDialogElement.prototype, { showModal, close }));

  it('asks afresh when opened again after a refusal', async () => {
    const night = {
      ...NIGHT, status: 'PUBLISHED', flyerStatus: 'READY', flyerUrl: '/flyer.webp', endAt: null, cityName: 'Milano',
      startAt: new Date(Date.now() + 7 * 86_400_000).toISOString(), address: 'Via Roma 1', eventType: 'EVENT',
      danceStyles: ['Salsa'], free: true, price: null, organizer: null, venue: null, goingCount: 0, likesCount: 0,
    } as unknown as EventDetailDto;
    const deleteFlyer = () => throwError(() => new HttpErrorResponse({ status: 404 }));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: 'e1' }) } } },
        { provide: EVENT_MANAGEMENT_CONTEXT, useValue: { scope: 'admin', basePath: '/admin/serate', listLabel: 'Serate' } },
        { provide: EventManagementService, useValue: { getManaged: () => of(night), deleteFlyer } },
        { provide: EventsService, useValue: {} },
        { provide: CitiesService, useValue: { getUpcomingOrNone: () => of([]) } },
      ],
    });
    const fixture = TestBed.createComponent(ManagedEvent);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    const tap = async (label: string, within: string) => {
      [...page.querySelectorAll<HTMLButtonElement>(`${within} button`)].find((b) => b.textContent?.trim() === label)!.click();
      await fixture.whenStable();
    };
    await tap('Togli il flyer', 'app-flyer-cover');
    await tap('Togli il flyer', 'dialog[open]');
    expect(page.querySelector('dialog[open] [role="alert"]')?.textContent).toContain('non esiste più');

    await tap('Torna indietro', 'dialog[open]');
    expect(page.querySelector('dialog[open]')).toBeNull();
    await tap('Togli il flyer', 'app-flyer-cover');
    expect(page.querySelector('dialog[open]')).not.toBeNull();
    expect(page.querySelector('dialog[open] [role="alert"]')).toBeNull();
  });
});
