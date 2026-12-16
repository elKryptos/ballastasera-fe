import { TestBed } from '@angular/core/testing';
import { EventSubmitterDto } from '../../core/models/event.model';
import { CommunityMark } from './community-mark';

describe('CommunityMark', () => {
  const render = async (submitter: Partial<EventSubmitterDto>) => {
    const fixture = TestBed.createComponent(CommunityMark);
    fixture.componentRef.setInput('submitter', { userId: 'u1', displayName: 'Lucia', avatarUrl: null, profilePublic: true, ...submitter });
    await fixture.whenStable();
    return (fixture.nativeElement as HTMLElement).textContent?.trim();
  };

  it('credits them by their username', async () => {
    expect(await render({ username: 'lucia' })).toBe('Segnalata da @lucia');
  });

  it('by their name until they pick one', async () => {
    expect(await render({ username: null })).toBe('Segnalata da Lucia');
  });
});
