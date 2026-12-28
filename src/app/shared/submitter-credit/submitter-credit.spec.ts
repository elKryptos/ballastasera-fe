import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EventSubmitterDto } from '../../core/models/event.model';
import { SubmitterCredit } from './submitter-credit';

const LUCIA: EventSubmitterDto = {
  userId: 'u1', username: 'lucia', displayName: 'Lucia', avatarUrl: null, profilePublic: true,
};

describe('SubmitterCredit', () => {
  let fixture: ComponentFixture<SubmitterCredit>;

  const render = async (submitter: EventSubmitterDto) => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    fixture = TestBed.createComponent(SubmitterCredit);
    fixture.componentRef.setInput('submitter', submitter);
    await fixture.whenStable();
  };
  const el = () => fixture.nativeElement as HTMLElement;
  const text = () => el().textContent?.replace(/\s+/g, ' ');

  it('opens their profile by their username', async () => {
    await render(LUCIA);
    expect(el().querySelector('a')?.getAttribute('href')).toBe('/@lucia');
    expect(text()).toContain('Grazie a @lucia per la segnalazione');
  });

  it('opens /persona/:id until they pick a username, by their name', async () => {
    await render({ ...LUCIA, username: null });
    expect(el().querySelector('a')?.getAttribute('href')).toBe('/persona/u1');
    expect(text()).toContain('Grazie a Lucia per la segnalazione');
  });

  it('shows a private one without a link', async () => {
    await render({ ...LUCIA, profilePublic: false });
    expect(el().querySelector('a')).toBeNull();
    expect(text()).toContain('Grazie a @lucia per la segnalazione · Profilo privato');
  });
});
