import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { VenueDetailDto } from '../../../../core/models/venue.model';
import { CitiesService } from '../../../../core/services/cities.service';
import { VenuesService } from '../../../../core/services/venues.service';
import { EVENT_MANAGEMENT_CONTEXT } from '../../event-management.context';
import { ProposedVenues } from './proposed-venues';

const WAITING = { id: 'v1', name: 'Salsa Academy', type: 'SCHOOL', address: 'Via Roma 1, Milano', status: 'PENDING', cityId: 1 } as VenueDetailDto;
const OUT = { id: 'v2', name: 'Tropical', type: 'CLUB', address: 'Via Po 2, Milano', status: 'ACTIVE', cityId: 1 } as VenueDetailDto;

describe('ProposedVenues', () => {
  let fixture: ComponentFixture<ProposedVenues>;
  const cancelProposal = vi.fn();

  const render = async (venues: VenueDetailDto[]) => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: EVENT_MANAGEMENT_CONTEXT, useValue: { basePath: '/le-tue-segnalazioni' } },
        { provide: CitiesService, useValue: { getUpcomingOrNone: () => of([{ id: 2, name: 'Bari', isActive: false }]) } },
        { provide: VenuesService, useValue: { getMyProposals: () => of(venues), cancelProposal } },
      ],
    });
    fixture = TestBed.createComponent(ProposedVenues);
    await fixture.whenStable();
  };
  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  const withdrawButton = () =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('article button');
  const confirm = async () => {
    const instance = fixture.componentInstance as unknown as { withdraw(): void };
    instance.withdraw();
    await fixture.whenStable();
  };

  beforeEach(() => cancelProposal.mockReset());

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

  it('tells the waiting ones from those out, only the waiting ones corrected or taken back', async () => {
    await render([WAITING, OUT]);
    const edits = [...(fixture.nativeElement as HTMLElement).querySelectorAll('a[href$="/modifica"]')];
    expect(edits.map((a) => a.getAttribute('href'))).toEqual(['/le-tue-segnalazioni/locale/v1/modifica']);
    expect(text()).toContain('In attesa');
    expect(text()).toContain('Pubblicato');
    expect((fixture.nativeElement as HTMLElement).querySelector('a[href="/luogo/v2"]')).not.toBeNull();
    const withdrawals = [...(fixture.nativeElement as HTMLElement).querySelectorAll('article button')].filter((b) => b.textContent?.includes('Ritira'));
    expect(withdrawals.map((b) => b.textContent?.trim())).toEqual(['Ritira Salsa Academy']);
  });

  it('takes one back after asking, and drops it from the list', async () => {
    cancelProposal.mockReturnValue(of(undefined));
    await render([WAITING, OUT]);
    withdrawButton()!.click();
    await confirm();
    expect(cancelProposal).toHaveBeenCalledWith('v1');
    expect(text()).not.toContain('Salsa Academy');
    expect(text()).toContain('Tropical');
  });

  it('keeps it and says why when it has nights (409)', async () => {
    cancelProposal.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409 })));
    await render([WAITING]);
    withdrawButton()!.click();
    await confirm();
    expect(text()).toContain('Salsa Academy');
    expect(text()).toContain('una serata in programma');
  });

  it('says a waiting one is out only once its city opens (D21)', async () => {
    await render([{ ...WAITING, cityId: 2 }]);
    expect(text()).toContain('Bari è in arrivo: compare sulla mappa');
  });

  it('says nothing of the city when it is open', async () => {
    await render([WAITING]);
    expect(text()).not.toContain('è in arrivo');
  });

  it('says so when there are none yet', async () => {
    await render([]);
    expect(text()).toContain('Nessun locale segnalato');
  });
});
