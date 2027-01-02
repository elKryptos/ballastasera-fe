import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { VenueAdminDto } from '../../../../core/models/venue.model';
import { AdminService } from '../../../../core/services/admin.service';
import { PendingVenueCard } from './pending-venue-card';

const VENUE = {
  id: 'v1', name: 'Salsa Academy', type: 'SCHOOL', cityName: 'Milano', address: 'Via Roma 1', instagram: 'salsa_academy',
  updatedAt: '2026-12-28T10:00:00Z', status: 'PENDING', createdBy: { displayName: 'Lucia' },
} as unknown as VenueAdminDto;

describe('PendingVenueCard', () => {
  let fixture: ComponentFixture<PendingVenueCard>;
  let reviewed: number;
  const admin = { approveVenue: vi.fn(), deleteVenue: vi.fn(), getVenue: vi.fn() };

  beforeEach(async () => {
    admin.approveVenue.mockReset();
    admin.deleteVenue.mockReset();
    admin.getVenue.mockReset();
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: AdminService, useValue: admin }] });
    fixture = TestBed.createComponent(PendingVenueCard);
    fixture.componentRef.setInput('venue', VENUE);
    reviewed = 0;
    fixture.componentInstance.reviewed.subscribe(() => reviewed++);
    await fixture.whenStable();
  });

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

  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  const page = () => fixture.componentInstance as unknown as { approve(): void; delete(): void };

  it('shows what it is, where, and who sent it', () => {
    expect(text()).toContain('Scuola · Milano');
    expect(text()).toContain('@salsa_academy');
    expect(text()).toContain('Segnalato da Lucia');
    expect((fixture.nativeElement as HTMLElement).querySelector('a[href="/admin/update-venue/v1"]')).not.toBeNull();
  });

  it('approves it, and the list lets it go', async () => {
    admin.approveVenue.mockReturnValue(of({ ...VENUE, status: 'ACTIVE' }));
    page().approve();
    await fixture.whenStable();
    expect(admin.approveVenue).toHaveBeenCalledWith('v1', '2026-12-28T10:00:00Z');
    expect(reviewed).toBe(1);
  });

  it('shows one corrected meanwhile as it is now, instead of approving it', async () => {
    const fresh = { ...VENUE, address: 'Via Verdi 9', updatedAt: '2026-12-28T11:00:00Z' };
    admin.approveVenue.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 409, error: { errors: { code: 'VENUE_CHANGED' } } })),
    );
    admin.getVenue.mockReturnValue(of(fresh));
    const changed: VenueAdminDto[] = [];
    fixture.componentInstance.changed.subscribe((venue) => changed.push(venue));
    page().approve();
    await fixture.whenStable();
    expect(changed).toEqual([fresh]);
    expect(reviewed).toBe(0);
    expect(text()).toContain('ora vedi i dati nuovi');
  });

  it('keeps one with nights and says what to do (409)', async () => {
    admin.deleteVenue.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409 })));
    page().delete();
    await fixture.whenStable();
    expect(reviewed).toBe(0);
    expect((fixture.componentInstance as unknown as { deleting: { error(): string } }).deleting.error()).toContain('«Da rivedere»');
  });

  it('asks afresh when opened again after a refusal', async () => {
    admin.deleteVenue.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409 })));
    const card = fixture.nativeElement as HTMLElement;
    const tap = async (label: string, within: string) => {
      [...card.querySelectorAll<HTMLButtonElement>(`${within} button`)].find((b) => b.textContent?.trim() === label)!.click();
      await fixture.whenStable();
    };
    await tap('Elimina Salsa Academy', 'footer');
    await tap('Elimina il locale', 'dialog[open]');
    expect(card.querySelector('dialog[open] [role="alert"]')?.textContent).toContain('«Da rivedere»');

    await tap('Torna indietro', 'dialog[open]');
    expect(card.querySelector('dialog[open]')).toBeNull();
    await tap('Elimina Salsa Academy', 'footer');
    expect(card.querySelector('dialog[open]')).not.toBeNull();
    expect(card.querySelector('[role="alert"]')).toBeNull();
  });
});
