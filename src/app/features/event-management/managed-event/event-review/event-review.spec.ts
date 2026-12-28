import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { EventDetailDto } from '../../../../core/models/event.model';
import { EventManagementService } from '../../../../core/services/event-management.service';
import { EVENT_MANAGEMENT_CONTEXT } from '../../event-management.context';
import { EventReview } from './event-review';

const NIGHT = {
  id: 'e1',
  status: 'PENDING',
  updatedAt: '2026-12-28T09:00:00Z',
  submittedBy: { userId: 'u1', username: 'lucia', displayName: 'Lucia', avatarUrl: null, profilePublic: true },
  venue: { id: 'v1', name: 'Salsa Academy', address: 'Via Roma 1', status: 'PENDING', updatedAt: '2026-12-28T10:00:00Z' },
} as unknown as EventDetailDto;

describe('EventReview', () => {
  let fixture: ComponentFixture<EventReview>;
  const updateStatus = vi.fn();
  const getManaged = vi.fn();

  const render = async (event: EventDetailDto) => {
    TestBed.configureTestingModule({
      providers: [
        { provide: EVENT_MANAGEMENT_CONTEXT, useValue: { scope: 'admin' } },
        { provide: EventManagementService, useValue: { updateStatus, getManaged } },
      ],
    });
    fixture = TestBed.createComponent(EventReview);
    fixture.componentRef.setInput('event', event);
    await fixture.whenStable();
  };
  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  const publish = async () => {
    (fixture.nativeElement as HTMLElement).querySelector('button')!.click();
    await fixture.whenStable();
  };

  beforeEach(() => updateStatus.mockReset());

  it('says who sent it and that its new venue goes out with it', async () => {
    await render(NIGHT);
    expect(text()).toContain('Segnalata da @lucia');
    expect(text()).toContain('Locale nuovo: Salsa Academy');
  });

  it('says nothing of the venue when it is out already', async () => {
    await render({ ...NIGHT, venue: { ...NIGHT.venue!, status: 'ACTIVE' } });
    expect(text()).not.toContain('Locale nuovo');
  });

  it('publishes it and hands the page the night as it is now', async () => {
    const published = { ...NIGHT, status: 'PUBLISHED' } as EventDetailDto;
    updateStatus.mockReturnValue(of(published));
    await render(NIGHT);
    const emitted: EventDetailDto[] = [];
    fixture.componentInstance.published.subscribe((event) => emitted.push(event));
    await publish();
    expect(updateStatus).toHaveBeenCalledWith('admin', 'e1', 'PUBLISHED', {
      updatedAt: '2026-12-28T09:00:00Z',
      venueUpdatedAt: '2026-12-28T10:00:00Z',
    });
    expect(emitted).toEqual([published]);
  });

  it('shows the night again when its venue was corrected meanwhile, instead of publishing it', async () => {
    const fresh = { ...NIGHT, venue: { ...NIGHT.venue!, address: 'Via Verdi 9' } };
    updateStatus.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 409, error: { errors: { code: 'VENUE_CHANGED' } } })),
    );
    getManaged.mockReturnValue(of(fresh));
    await render(NIGHT);
    const changed: EventDetailDto[] = [];
    fixture.componentInstance.changed.subscribe((event) => changed.push(event));
    await publish();
    expect(getManaged).toHaveBeenCalledWith('admin', 'e1');
    expect(changed).toEqual([fresh]);
    expect(text()).toContain('ora vedi i dati nuovi');
  });

  it('shows the night again when its author changed it meanwhile, instead of publishing it', async () => {
    const fresh = { ...NIGHT, title: 'Un altro titolo', updatedAt: '2026-12-28T11:00:00Z' };
    updateStatus.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 409, error: { errors: { code: 'EVENT_CHANGED' } } })),
    );
    getManaged.mockReturnValue(of(fresh));
    await render(NIGHT);
    const changed: EventDetailDto[] = [];
    fixture.componentInstance.changed.subscribe((event) => changed.push(event));
    await publish();
    expect(changed).toEqual([fresh]);
    expect(text()).toContain('La serata è stata modificata');
  });

  it('says why when its city is not open yet (D21)', async () => {
    updateStatus.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 409, error: { errors: { code: 'CITY_NOT_ACTIVE' } } })),
    );
    await render(NIGHT);
    await publish();
    expect(text()).toContain('non è ancora attiva');
  });
});
