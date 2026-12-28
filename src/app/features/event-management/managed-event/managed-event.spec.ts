import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { EventDetailDto } from '../../../core/models/event.model';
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
