import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EventCardDto } from '../../../../core/models/event.model';
import { EventManagementScope } from '../../../../core/services/event-management.service';
import { ManagedEventCard } from './managed-event-card';

const NIGHT = {
  id: 'e1', title: 'Salsa al Tropical', startAt: '2026-12-18T21:00:00Z', endAt: null, venueName: 'Tropical',
  address: 'Via Po 2', status: 'PENDING', organizerName: 'Tropical', organizerClaimed: true, goingCount: 0,
  likesCount: 0, seriesId: null, venuePending: true,
  submittedBy: { userId: 'u1', username: null, displayName: 'Lucia', avatarUrl: null, profilePublic: true },
} as unknown as EventCardDto;

describe('ManagedEventCard', () => {
  let fixture: ComponentFixture<ManagedEventCard>;

  const render = async (variant: EventManagementScope, event: EventCardDto = NIGHT) => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    fixture = TestBed.createComponent(ManagedEventCard);
    fixture.componentRef.setInput('event', event);
    fixture.componentRef.setInput('link', '/admin/serate/e1');
    fixture.componentRef.setInput('variant', variant);
    fixture.componentRef.setInput('now', Date.parse('2026-12-16T12:00:00Z'));
    await fixture.whenStable();
  };
  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

  it.each(['admin', 'organizer'] as const)('tells the %s who sent a night to review, and its new venue', async (variant) => {
    await render(variant);
    expect(text()).toContain('Segnalata da Lucia');
    expect(text()).toContain('Locale nuovo');
  });

  it('keeps that off a published night', async () => {
    await render('admin', { ...NIGHT, status: 'PUBLISHED' });
    expect(text()).not.toContain('Segnalata da');
  });

  it("says who proposed a night that never had an organizer, not that it was deleted", async () => {
    await render('admin', { ...NIGHT, status: 'PUBLISHED', organizerName: null });
    expect(text()).toContain('Segnalata da Lucia');
    expect(text()).not.toContain('eliminato');
  });

  it('names the proposer once on a night to review without an organizer', async () => {
    await render('admin', { ...NIGHT, organizerName: null });
    expect(text()).toContain('Senza organizzatore');
    expect(text().match(/Segnalata da/g)).toHaveLength(1);
  });

  it.each(['admin', 'organizer', 'submitter'] as const)("wears its weekday's colour for the %s", async (variant) => {
    await render(variant);
    // 18/12/2026 is a Friday.
    const card = (fixture.nativeElement as HTMLElement).querySelector('a')!;
    expect(card.style.getPropertyValue('--day')).toBe('var(--ev-day-5)');
  });

  it('shows whoever proposed it where it stands, not who sent it', async () => {
    await render('submitter');
    expect(text()).toContain('In revisione');
    expect(text()).not.toContain('Segnalata da');
  });
});
