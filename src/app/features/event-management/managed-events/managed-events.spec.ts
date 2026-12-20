import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NEVER, Observable, of, throwError } from 'rxjs';
import { EventManagementTab } from '../../../core/models/event.model';
import { CitiesService } from '../../../core/services/cities.service';
import { EventManagementService } from '../../../core/services/event-management.service';
import { FeatureFlagService } from '../../../core/services/feature-flag.service';
import { OrganizersService } from '../../../core/services/organizers.service';
import { EVENT_MANAGEMENT_CONTEXT } from '../event-management.context';
import { ManagedEvents } from './managed-events';

/** Its protected side, as the template reaches it. */
type Page = { counts(): Partial<Record<EventManagementTab, number>>; selectTab(tab: EventManagementTab): void; loadMore(): void; hasMore(): boolean; loadFailed(): boolean };

const TOTALS: Record<EventManagementTab, number> = { UPCOMING: 5, TO_REVIEW: 2, PAST: 9, CANCELLED: 1 };

describe('ManagedEvents', () => {
  const list = vi.fn();

  const open = async (flag: boolean): Promise<Page> => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: EVENT_MANAGEMENT_CONTEXT,
          useValue: { scope: 'organizer', basePath: '/serate-pubblicate', title: 'Serate', listLabel: 'Serate', back: { url: '/', label: 'Home' } },
        },
        { provide: EventManagementService, useValue: { list } },
        { provide: CitiesService, useValue: { getCities: () => of([]) } },
        { provide: OrganizersService, useValue: { ensureMine: () => of(null), myOrganizer: () => null } },
        { provide: FeatureFlagService, useValue: { isEnabled: () => flag } },
      ],
    });
    const fixture = TestBed.createComponent(ManagedEvents);
    await fixture.whenStable();
    return fixture.componentInstance as unknown as Page;
  };
  const answer = (tab: EventManagementTab): Observable<unknown> =>
    of({ content: [], page: { number: 0, totalPages: 1, totalElements: TOTALS[tab] } });
  const asked = () => list.mock.calls.map((call) => call[1] as EventManagementTab);

  beforeEach(() => {
    list.mockReset();
    list.mockImplementation((_scope, tab: EventManagementTab) => answer(tab));
  });

  it('asks once per tab, the open one counted by its own list', async () => {
    const page = await open(true);
    expect(asked().sort()).toEqual(['CANCELLED', 'PAST', 'TO_REVIEW', 'UPCOMING']);
    expect(page.counts()).toEqual(TOTALS);
  });

  it('never asks for TO_REVIEW with communitySubmissions off', async () => {
    await open(false);
    expect(asked()).not.toContain('TO_REVIEW');
  });

  it('asks for the same page again after «Carica altre» failed', async () => {
    let fails = false;
    list.mockImplementation((_scope, tab: EventManagementTab, page: number, size: number) =>
      size === 1
        ? answer(tab)
        : fails
          ? throwError(() => new Error('no'))
          : of({ content: [], page: { number: page, totalPages: 3, totalElements: 50 } }),
    );
    const page = await open(true);
    fails = true;
    page.loadMore();
    expect(page.loadFailed()).toBe(true);
    expect(page.hasMore()).toBe(true);
    expect(page.counts().UPCOMING).toBe(50);

    fails = false;
    page.loadMore();
    expect(list.mock.lastCall?.[2]).toBe(1);
    expect(page.loadFailed()).toBe(false);
  });

  it('still counts a tab left before its list was in', async () => {
    list.mockImplementation((_scope, tab: EventManagementTab, _page: number, size: number) =>
      tab === 'UPCOMING' && size > 1 ? NEVER : answer(tab),
    );
    const page = await open(true);
    page.selectTab('PAST');
    expect(page.counts()).toEqual(TOTALS);
  });
});
