import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EventSubmitterDto } from '../../../core/models/event.model';
import { SubmitterChip } from './submitter-chip';

const LUCIA: EventSubmitterDto = {
  userId: 'u1', username: 'lucia', displayName: 'Lucia', avatarUrl: null, profilePublic: true,
};

describe('SubmitterChip', () => {
  let fixture: ComponentFixture<SubmitterChip>;

  const render = async (submitter: EventSubmitterDto, withOrganizer = true) => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    fixture = TestBed.createComponent(SubmitterChip);
    fixture.componentRef.setInput('submitter', submitter);
    fixture.componentRef.setInput('withOrganizer', withOrganizer);
    await fixture.whenStable();
  };
  const el = () => fixture.nativeElement as HTMLElement;

  it('opens their profile by their username', async () => {
    await render(LUCIA);
    expect(el().querySelector('a')?.getAttribute('href')).toBe('/@lucia');
    expect(el().textContent).toContain('Segnalata da @lucia');
  });

  it('opens /persona/:id until they pick a username, by their name', async () => {
    await render({ ...LUCIA, username: null });
    expect(el().querySelector('a')?.getAttribute('href')).toBe('/persona/u1');
    expect(el().textContent).toContain('Segnalata da Lucia');
  });

  it('shows a private one without a link', async () => {
    await render({ ...LUCIA, profilePublic: false });
    expect(el().querySelector('a')).toBeNull();
    expect(el().textContent).toContain('Profilo privato');
  });

  it('says «Creata da» where the night has no organizer', async () => {
    await render(LUCIA, false);
    expect(el().textContent).toContain('Creata da @lucia');
  });
});
